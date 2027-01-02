// Everything on the site, pictures included, sits behind one passcode.
// Needs in Cloudflare Pages: D1 binding "DB" and secret "PIN" (6 characters or more).
const enc = new TextEncoder();
const YEAR = 31536000;
const head = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'same-origin', 'x-frame-options': 'DENY' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...head, 'content-type': 'application/json' } });
const page = (body, status) => new Response(`<!DOCTYPE html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>دخول</title><style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b4a57;color:#0c2b32;font:18px/1.6 Tahoma,sans-serif;padding:20px}form,body>p{width:min(360px,100%);background:#fff;border-radius:26px;padding:28px 22px;text-align:center}h1{margin:0 0 4px;font-size:27px}input,button{width:100%;font:inherit;min-height:60px;border-radius:16px;margin-top:14px;padding:8px 14px;text-align:center}input{border:2px solid #b9cfd0;font-size:24px}button{border:0;background:#0b7285;color:#fff;font-weight:700;font-size:20px}[role=alert]{color:#b3261e;font-weight:700;margin:12px 0 0}</style><body>${body}</body></html>`, { status, headers: { ...head, 'content-type': 'text/html; charset=utf-8' } });
const login = (msg = '', status = 401) => page(`<form method="post" action="/login"><h1>سجل أدويتي</h1><label for="pin">اكتب رمز الدخول</label><input id="pin" name="pin" type="password" autocomplete="current-password" required autofocus><button>دخول</button><p role="alert">${msg}</p></form>`, status);

async function mac(pin, text) {
  const k = await crypto.subtle.importKey('raw', enc.encode(pin), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('');
}
const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < b.length; i++) d |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i); return d === 0; };

async function signedIn(req, pin) {
  const m = /(?:^|;\s*)s=(\d+)\.([0-9a-f]{64})/.exec(req.headers.get('cookie') || '');
  return !!m && Number(m[1]) > Date.now() && same(m[2], await mac(pin, 'session:' + m[1]));
}

// Runs once per server instance, not on every tap.
// Only a flag is shared: a promise made in one request can't be awaited in another.
let tables = false;
const setup = db => db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS log(id TEXT PRIMARY KEY, m TEXT NOT NULL, s INTEGER NOT NULL, t INTEGER NOT NULL)'),
  db.prepare('CREATE TABLE IF NOT EXISTS meds(id TEXT PRIMARY KEY, n TEXT NOT NULL, e TEXT NOT NULL, g INTEGER NOT NULL, img TEXT NOT NULL, gone INTEGER NOT NULL DEFAULT 0, t INTEGER NOT NULL)'),
  db.prepare('CREATE TABLE IF NOT EXISTS tries(ip TEXT NOT NULL, t INTEGER NOT NULL)'),
]);
// Arabic and Persian digits count as the same digits.
const digits = x => x.trim().replace(/[٠-٩]/g, c => c.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, c => c.charCodeAt(0) - 0x6f0);

export async function onRequest({ request, env, next }) {
  const url = new URL(request.url), now = Date.now(), pin = String(env.PIN || '');
  if (!env.DB || pin.length < 6) return page('<p>الموقع باقي له إعداد في Cloudflare: ‏DB و PIN</p>', 503);
  if (!tables) { await setup(env.DB); tables = true; }

  if (url.pathname === '/login' && request.method === 'POST') {
    const ip = request.headers.get('cf-connecting-ip') || '-';
    await env.DB.prepare('DELETE FROM tries WHERE t < ?').bind(now - 36e5).run();
    const n = await env.DB.prepare('SELECT COUNT(*) a, COALESCE(SUM(ip = ?),0) b FROM tries').bind(ip).first();
    if (n.b >= 8 || n.a >= 60) return login('محاولات كثيرة. جرب بعد ساعة.', 429);
    const given = String((await request.formData()).get('pin') || '');
    if (!same(await mac(pin, 'pin:' + digits(given)), await mac(pin, 'pin:' + digits(pin)))) {
      await env.DB.prepare('INSERT INTO tries VALUES(?,?)').bind(ip, now).run();
      return login('الرمز غلط');
    }
    const exp = now + YEAR * 1000;
    return new Response(null, { status: 303, headers: { ...head, location: '/', 'set-cookie': `s=${exp}.${await mac(pin, 'session:' + exp)}; Path=/; Max-Age=${YEAR}; HttpOnly; Secure; SameSite=Lax` } });
  }
  // Direct link: /in/<key> opens the page with no passcode. The key comes from PIN, so changing PIN cancels old links.
  const key = /^\/in\/([0-9a-f]{64})$/.exec(url.pathname);
  if (key && same(key[1], await mac(pin, 'link'))) {
    const r = await next(new Request(new URL('/', url), { headers: { accept: 'text/html' } })), exp = now + YEAR * 1000, res = new Response(r.body, r);
    for (const k in head) res.headers.set(k, head[k]);
    res.headers.append('set-cookie', `s=${exp}.${await mac(pin, 'session:' + exp)}; Path=/; Max-Age=${YEAR}; HttpOnly; Secure; SameSite=Lax`);
    return res;
  }
  if (!(await signedIn(request, pin))) return url.pathname.startsWith('/api/') ? json({ error: 'login' }, 401) : login();

  if (url.pathname === '/api/link') return json({ url: url.origin + '/in/' + await mac(pin, 'link') });
  if (url.pathname === '/api/photo') {
    const r = await env.DB.prepare('SELECT img FROM meds WHERE id=?').bind(url.searchParams.get('id') || '').first();
    if (!r || !r.img) return json({ error: 'none' }, 404);
    return new Response(Uint8Array.from(atob(r.img), c => c.charCodeAt(0)), { headers: { ...head, 'content-type': 'image/jpeg', 'x-content-type-options': 'nosniff', 'cache-control': 'private, max-age=2592000' } });
  }
  if (url.pathname === '/api/meds') {
    // Removed medicines are still listed (gone = 1), so old log entries keep their name.
    // The page's built-in medicines get a row here, with an empty name, only once they are removed.
    if (request.method === 'GET') return json((await env.DB.prepare("SELECT id,n,e,g,gone,img<>'' p FROM meds ORDER BY t").all()).results);
    let b; try { b = await request.json(); } catch { return json({ error: 'bad' }, 400); }
    if (!b || !/^[a-z0-9]{2,30}$/.test(b.id || '')) return json({ error: 'bad' }, 400);
    if (request.method === 'DELETE') { await env.DB.prepare("INSERT INTO meds(id,n,e,g,img,gone,t) VALUES(?,'','',0,'',1,?) ON CONFLICT(id) DO UPDATE SET gone=1").bind(b.id, now).run(); return json({ ok: 1 }); }
    if (request.method === 'PUT') { await env.DB.prepare('UPDATE meds SET gone=0 WHERE id=?').bind(b.id).run(); return json({ ok: 1 }); }
    const n = String(b.n || '').trim(), e = String(b.e || '').trim(), img = String(b.img || '');
    if (request.method === 'POST' && n && n.length <= 60 && e.length <= 60 && (b.g === 0 || b.g === 1) && img.length <= 400000 && /^(\/9j\/[A-Za-z0-9+/]+=*)?$/.test(img)) {
      await env.DB.prepare('INSERT OR IGNORE INTO meds(id,n,e,g,img,t) VALUES(?,?,?,?,?,?)').bind(b.id, n, e, b.g, img, now).run();
      return json({ ok: 1 });
    }
    return json({ error: 'bad' }, 400);
  }
  if (url.pathname === '/api/log') {
    if (request.method === 'GET') return json((await env.DB.prepare('SELECT id,m,s,t FROM log ORDER BY t DESC LIMIT 1000').all()).results);
    let b; try { b = await request.json(); } catch { return json({ error: 'bad' }, 400); }
    if (!b || !/^[\w-]{5,40}$/.test(b.id || '')) return json({ error: 'bad' }, 400);
    if (request.method === 'DELETE') { await env.DB.prepare('DELETE FROM log WHERE id=?').bind(b.id).run(); return json({ ok: 1 }); }
    if (request.method === 'POST' && /^[a-z0-9]{2,30}$/.test(b.m || '') && (b.s === 0 || b.s === 1) && Number.isInteger(b.t)) {
      await env.DB.prepare('INSERT OR IGNORE INTO log VALUES(?,?,?,?)').bind(b.id, b.m, b.s, b.t).run();
      return json({ ok: 1 });
    }
    return json({ error: 'bad' }, 400);
  }
  const r = await next();
  const res = new Response(r.body, r);
  for (const k in head) res.headers.set(k, head[k]);
  if (url.pathname.startsWith('/img/')) res.headers.set('cache-control', 'private, max-age=2592000');
  return res;
}
