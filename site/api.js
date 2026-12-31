// Gives the page its log from /api/log, refreshed every 20 s and when the page comes back into view.
{
  const call = async (method, body) => {
    const r = await fetch('/api/log', { method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(12000) });
    if (r.status === 401) location.reload();
    if (!r.ok) throw Error(r.status);
    return r.json();
  };
  let ver = 0, pull = () => {};
  const write = async (method, body) => { ver++; try { await call(method, body); } finally { ver++; pull(); } };
  const query = {
    orderBy() { return this; }, limit() { return this; },
    onSnapshot(ok, bad) {
      pull = async () => {
        const v = ver;
        try { const rows = await call('GET'); if (v === ver) ok({ metadata: { fromCache: false }, docs: rows.map(({ id, ...d }) => ({ id, data: () => d })) }); }
        catch (e) { if (v === ver) bad(e); }
      };
      pull(); setInterval(() => document.hidden || pull(), 20000);
      document.addEventListener('visibilitychange', () => document.hidden || pull());
    },
  };
  const db = { collection: () => query, doc: p => ({ set: d => write('POST', { id: p.slice(4), ...d }), delete: () => write('DELETE', { id: p.slice(4) }) }) };
  window.claude = { use: async () => db };
}
