{
const M=[
['أدوية',[['tramadol','ترامادول','Tramadol L.P. 200 mg'],['lyrica','ليريكا','Lyrica 150 mg'],['zonam','زونام','Zonam 3 mg'],['faverin','فافرين','Faverin 100 mg'],['propranolol','بروبرانولول','Propranolol 80 mg'],['xatral','زاترال','Xatral XL 10 mg'],['zerio','زيريو','تادالافيل 5 mg'],['agout','أجوت','Agout 80 mg'],['nexium','نكسيوم','Nexium 40 mg'],['destamin','ديستامين','ديسلوراتادين 5 mg'],['cortrief','كورتريف بخاخ أنف','Cortrief 64 mcg'],['uralyt','يورالايت حبيبات','Uralyt-U']]],
['مكملات',[['multivitamin','ملتي فيتامين','O.N.E. Multivitamin'],['omega','أوميغا','Omega 800'],['triflex','تراي فلكس','TriFlex'],['ginkgo','جنكة','Ginkgo Biloba 120 mg'],['ginseng','جنسنج أحمر','Korean Red Ginseng'],['redoxon','ريدوكسون فيتامين ج','Redoxon 1000 mg'],['hydralyte','هيدرالايت','Hydralyte']]],
['ماء',[['water','ماء','نوفا']]]];
const $=i=>document.getElementById(i),L='ar-u-ca-gregory-nu-latn',name={},ask={},bad={};
const OK='<svg viewBox="0 0 24 24"><path d="M5 13l4.5 4.5L19 7"/></svg>';
const tm=t=>new Date(t).toLocaleTimeString(L,{hour:'numeric',minute:'2-digit'}),key=t=>new Date(t).toDateString(),today=t=>key(t)===key(Date.now());
const full=t=>new Date(t).toLocaleDateString(L,{weekday:'long',day:'numeric',month:'long'});
const dayName=t=>{const y=new Date;y.setDate(y.getDate()-1);return today(t)?'اليوم':key(t)===key(y)?'أمس':full(t)};
let log=[],ready=false,timer;

/* Server: writes go one at a time, in order, and are retried with the same id, so a retry never doubles an entry. */
let queue=Promise.resolve(),pending=0,ver=0;
async function call(method,body,ms=10000,path='/api/log'){
 const r=await fetch(path,{method,headers:{'content-type':'application/json'},body:body&&JSON.stringify(body),keepalive:!!body&&!body.img,signal:AbortSignal.timeout(ms)});
 if(r.status===401){location.reload();throw Error('login')}
 if(!r.ok)throw Error(r.status);return r.json();
}
function send(method,body,path){
 pending++;ver++;
 const p=queue.then(async()=>{for(let i=0;;i++)try{return await call(method,body,body.img?30000:10000,path)}catch(e){if(i===2)throw e;await new Promise(r=>setTimeout(r,700*(i+1)))}});
 queue=p.catch(()=>{}).then(()=>{pending--;ver++;if(!pending)pull()});
 return p;
}
async function pull(){
 if(pending)return;const v=ver;
 try{const [rows,own]=await Promise.all([call('GET'),call('GET',null,10000,'/api/meds')]);if(v!==ver||dg)return;
  setMeds(own);
  log=rows.filter(e=>name[e.m]&&Number.isFinite(e.t));ready=true;say('');draw()}
 catch(e){if(v!==ver)return;ready=false;say('ما قدرت أفتح السجل. تأكد من الإنترنت، وبحاول مرة ثانية.');draw()}
}

const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const own=new Set(M.flatMap(([,a])=>a.map(x=>x[0])));
let edit=false,sec={};try{const o=JSON.parse(localStorage.sec||'{}');if(o&&typeof o==='object')sec=o}catch(e){}
let home={},meds=[],shape='',shots={};
function build(){
 for(const [,a] of M)for(const [id,n] of a)name[id]=n;
 for(const u of meds)if(!own.has(u.id))name[u.id]=u.n;
 const gone=new Set(meds.filter(u=>u.gone).map(u=>u.id));
 $('cards').innerHTML='<h2 id="grh" hidden>أخذتها آخر شي</h2><div class="g" id="gr"></div>'+M.map(([g,a],i)=>`<h2 id="g${i}">${g}</h2><div class="g" id="s${i}">`+[...a.filter(x=>!gone.has(x[0])).map(([id,n,e])=>[id,n,e,`img/${id}.jpg?2`]),...meds.filter(u=>!u.gone&&!own.has(u.id)&&u.g===i).map(u=>[u.id,u.n,u.e,u.p?shots[u.id]||'/api/photo?id='+u.id:''])].map(([id,n,e,src])=>`<section class="c" id="c-${id}"><div class="h">${src?`<img src="${src}" alt="" draggable="false" width="92" height="92">`:'<span class="ph"><svg viewBox="0 0 24 24"><rect x="2.5" y="8" width="19" height="8" rx="4"/><path d="M12 8v8"/></svg></span>'}<div><h3>${esc(n)}</h3><small dir="auto">${esc(e)}</small><p class="s"></p></div></div><div class="b"></div></section>`).join('')+'</div>').join('');
 home={};for(let i=0;i<M.length;i++)for(const c of $('s'+i).children)home[c.id.slice(2)]=i;
 for(const id in home)if(sec[id] in M)home[id]=sec[id];
}
function setMeds(l){const k=JSON.stringify(l);if(k!==shape){shape=k;meds=l;build()}}
build();
const say=t=>{$('msg').hidden=!t;$('msg').textContent=t};
const btn=(m,act,cls,txt)=>`<button class="${cls}" data-m="${m}" data-a="${act}"${ready?'':' disabled'}>${txt}</button>`;
function card(id){
 const c=$('c-'+id),w=id==='water',mine=log.filter(e=>e.m===id),tk=mine.filter(e=>e.s),td=tk.filter(e=>today(e.t)),last=mine[0]&&today(mine[0].t)?mine[0]:null;
 const st=!ready?'':td.length?'t':last&&!last.s?'f':'';
 c.className='c '+st+(ask[id]?' q':'');
 let s='',b;
 if(ready)s=td.length>1||(w&&td.length)?`اليوم ${td.length===1?'مرة وحدة':td.length===2?'مرتين':td.length+(td.length<11?' مرات':' مرة')}، آخرها ${tm(td[0].t)}`:st==='t'?(last&&!last.s?`وسجلت "ما أخذته" ${tm(last.t)}`:''):tk[0]?`آخر مرة ${dayName(tk[0].t)} ${tm(tk[0].t)}`:'ما انسجل من قبل';
 if(edit&&ask[id]!=='rm')b=`<div class="a">${btn(id,'rm','del','حذف')}</div>`;
 else if(ask[id]==='rm')b=`<p class="ask">تحذف ${esc(name[id])} من القائمة؟ سجله السابق يبقى.</p><div class="a">${btn(id,'rmyes','x','نعم، احذفه')}${btn(id,'cancel','y','لا')}</div>`;
 else if(ask[id])b=`<p class="ask">مسجل أنك أخذته ${dayName(tk[0].t)} ${tm(tk[0].t)}. أخذته مرة ثانية؟</p><div class="a">${btn(id,'yes','x','نعم، مرة ثانية')}${btn(id,'cancel','y','لا')}</div>`;
 else if(st==='t')b=`<div class="a"><div class="done">${OK}${w?'شربت':'أخذته'} ${tm(td[0].t)}</div>${w?btn(id,'take','x','شربت بعد')+btn(id,'undo','x','تراجع'):btn(id,'undo','x','تراجع')+btn(id,'take','x','جرعة ثانية')}</div>`;
 else if(st==='f')b=`<div class="a"><div class="done">${w?'ما شربت':'ما أخذته'} ${tm(last.t)}</div>${btn(id,'undo','x','تراجع')}${btn(id,'take','y',w?'شربت':'أخذته')}</div>`;
 else b=`<div class="a">${btn(id,'take','y',OK+(w?'شربت':'أخذته'))}${btn(id,'skip','x',w?'ما شربت':'ما أخذته')}</div>`;
 if(bad[id])b+=`<p class="err" role="alert">${bad[id]}</p>`;
 c.querySelector('.s').textContent=s;
 const box=c.querySelector('.b');if(box.dataset.h!==b){box.innerHTML=b;box.dataset.h=b}
}
function head(){
 $('day').textContent=full(Date.now());
 $('n').querySelector('b').textContent=ready?new Set(log.filter(e=>e.s&&e.m!=='water'&&today(e.t)).map(e=>e.m)).size:'–';
}
function list(){
 let d='',h='';
 for(const e of log){const k=key(e.t),w=e.m==='water';if(k!==d){h+=(d?'</div>':'')+`<h2>${dayName(e.t)}</h2><div class="d">`;d=k}
  h+=`<div class="r${e.s?'':' o'}"><i></i><b>${esc(name[e.m])}</b><time>${e.s?(w?'شربت':'أخذته'):(w?'ما شربت':'ما أخذته')} ${tm(e.t)}</time><button data-d="${e.id.replace(/[^\w-]/g,'')}">حذف</button></div>`}
 $('list').innerHTML=h?h+'</div>':'<h2>السجل فاضي</h2><p>اضغط على أول دواء من صفحة اليوم.</p>';
}
function draw(){head();for(const id in name)if($('c-'+id))card(id);arrange();if(!$('v2').hidden)list()}
function toast(t,undo){clearTimeout(timer);$('toast').textContent=t;if(undo){const b=document.createElement('button');b.textContent='تراجع';b.onclick=()=>{$('toast').hidden=true;typeof undo==='function'?undo():del(undo)};$('toast').append(b)}$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,5000)}

/* Order of the cards. Each phone keeps its own order; "latest on top" lifts what was taken in the last 24 hours. */
let order=[],hold=0,freeze=0,dg=null,hp=null,pt=0;
try{const o=JSON.parse(localStorage.order||'[]');if(Array.isArray(o))order=o}catch(e){}
const zoom=()=>$('cards').currentCSSZoom||+getComputedStyle($('cards')).zoom||1;
const calm=matchMedia('(prefers-reduced-motion:reduce)');
function flip(fn,skip){
 const a=[...document.querySelectorAll('.c')].filter(c=>c!==skip),r=a.map(c=>c.getBoundingClientRect()),z=zoom();fn();if(calm.matches)return;
 a.forEach((c,i)=>{const n=c.getBoundingClientRect(),x=(r[i].left-n.left)/z,y=(r[i].top-n.top)/z;if((x||y)&&n.width)c.animate([{transform:`translate(${x}px,${y}px)`},{transform:'none'}],{duration:220,easing:'ease-out'})});
}
const rank=id=>{const i=order.indexOf(id);return i<0?1e6:i};
const ids=box=>[...box.children].map(c=>c.id.slice(2));
function arrange(){
 if(dg||Date.now()<hold)return false;
 const all=Object.keys(home),base=all.slice().sort((a,b)=>rank(a)-rank(b)),top=[],seen={};
 if(ready&&!edit&&look.r==='1')for(const e of log)if(e.s&&Date.now()-e.t<864e5&&!seen[e.m]&&e.m in home){seen[e.m]=1;top.push(e.m)}
 const want=[['gr',top],...M.map((_,i)=>['s'+i,base.filter(id=>home[id]===i&&!seen[id])])];
 M.forEach((_,i)=>{const e=!Object.values(home).includes(i);for(const n of['g'+i,'s'+i])$(n).classList.toggle('mt',e);document.querySelector(`#jump a[href="#g${i}"]`).hidden=e});
 if(want.every(([b,l])=>ids($(b)).join()===l.join()))return false;
 flip(()=>{for(const [b,l] of want)$(b).append(...l.map(id=>$('c-'+id)));$('grh').hidden=!top.length});
 freeze=Date.now()+450;return true;
}
function toggle(){$('rec').setAttribute('aria-checked',look.r==='1')}

/* Press and hold a card (not its buttons), then drag it. */
function place(){
 const {c,x,y,ox,oy}=dg;c.style.transform='none';const r=c.getBoundingClientRect(),z=zoom();
 c.style.transform=`translate(${(x-ox-r.left)/z}px,${(y-oy-r.top)/z}px) scale(1.04)`;
}
function lift(){
 const {c,x,y}=hp;if(!ready)return;
 if(c.parentNode.id==='gr'){hp=null;return toast('هذا القسم يترتب لحاله. اضغط "تعديل" فوق عشان تحرك الدواء.')}
 const r=c.getBoundingClientRect();dg={c,x,y,ox:x-r.left,oy:y-r.top,cool:0};
 c.classList.add('up');document.body.classList.add('drag');if(navigator.vibrate)navigator.vibrate(25);place();requestAnimationFrame(tick);
}
function tick(){
 if(!dg)return;const {c,x,y}=dg,h=innerHeight,v=y<140?-(140-y)/5:y>h-170?(y-h+170)/5:0;
 if(v)scrollBy(0,Math.max(-20,Math.min(20,v)));
 if(Date.now()>dg.cool){
  const at=document.elementFromPoint(x,y),t=at?.closest('.c'),g=(t||at)?.closest('.g');
  if(g&&g.id[0]==='s'&&(t?t!==c:g!==c.parentNode)){
   const fwd=t&&t.parentNode===c.parentNode&&c.compareDocumentPosition(t)&Node.DOCUMENT_POSITION_FOLLOWING;
   dg.cool=Date.now()+(g===c.parentNode?260:420);
   c.style.transform='none';flip(()=>t?(fwd?t.after(c):t.before(c)):g.append(c),c);
  }
 }
 place();requestAnimationFrame(tick);
}
function drop(){
 clearTimeout(pt);hp=null;if(!dg)return;const {c}=dg,now=[],has=new Set;
 M.forEach((_,i)=>{for(const id of ids($('s'+i))){now.push(id);has.add(id);if(home[id]!==i)home[id]=sec[id]=i}});
 const full=Object.keys(home).sort((a,b)=>rank(a)-rank(b));
 order=full.map(id=>has.has(id)?now.shift():id);
 try{localStorage.order=JSON.stringify(order);localStorage.sec=JSON.stringify(sec)}catch(e){}
 c.classList.remove('up');c.style.transform='';document.body.classList.remove('drag');dg=null;freeze=Date.now()+350;draw();
}
$('cards').addEventListener('pointerdown',e=>{
 if(e.button||!e.isPrimary||dg||e.target.closest('button'))return;const c=e.target.closest('.c');if(!c)return;
 hp={c,x:e.clientX,y:e.clientY};clearTimeout(pt);pt=setTimeout(lift,380);
});
document.addEventListener('pointermove',e=>{
 if(dg){dg.x=e.clientX;dg.y=e.clientY}
 else if(hp&&Math.hypot(e.clientX-hp.x,e.clientY-hp.y)>10){clearTimeout(pt);hp=null}
});
for(const n of['pointerup','pointercancel'])document.addEventListener(n,drop);
document.addEventListener('touchmove',e=>{if(dg)e.preventDefault()},{passive:false});
$('cards').addEventListener('contextmenu',e=>{if(e.target.closest('.c'))e.preventDefault()});

function add(m,s){
 const t=Date.now(),e={id:t+'-'+Math.random().toString(36).slice(2,8),m,s,t};
 log=[e,...log];delete ask[m];delete bad[m];
 if(look.r==='1'&&s){hold=Date.now()+600;setTimeout(()=>{if(arrange())toast(name[m]+' طلع فوق',e.id)},620)}
 draw();
 send('POST',e).catch(()=>{log=log.filter(x=>x.id!==e.id);bad[m]=`ما انحفظ تسجيل ${tm(t)}. تأكد من الإنترنت وشوف السجل قبل ما تضغط مرة ثانية.`;draw()});
}
function del(id){
 const e=log.find(x=>x.id===id);if(!e)return;
 log=log.filter(x=>x.id!==id);delete bad[e.m];draw();
 send('DELETE',{id}).catch(()=>{if(!log.some(x=>x.id===id))log=[...log,e].sort((a,b)=>b.t-a.t);draw();toast('ما انحذف. تأكد من الإنترنت وجرب مرة ثانية.')});
}
let lock={};
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button');if(!b)return;const {m,a,d}=b.dataset;
 if(d){if(b.dataset.ok)del(d);else{b.dataset.ok=1;b.textContent='أكد الحذف'}return}
 if(!m||!ready||Date.now()<freeze)return; /* cards just moved: a late tap could hit another medicine */
 if(Date.now()-(lock[m]||0)<450)return;lock[m]=Date.now(); /* a shaky double tap counts once */
 if(a==='cancel'){delete ask[m];card(m)}
 else if(a==='undo'){const e=log.find(x=>x.m===m);if(e)del(e.id)}
 else if(a==='rm'){ask[m]='rm';card(m)}
 else if(a==='rmyes')remove(m);
 else if(a==='skip')add(m,0);
 else if(a==='yes')add(m,1);
 else{const l=log.find(x=>x.m===m&&x.s);if(m!=='water'&&l&&(today(l.t)||Date.now()-l.t<216e5)){ask[m]=1;card(m)}else add(m,1)}
});
const show=n=>{if(edit)setEdit(false);$('v1').hidden=n!==1;$('v2').hidden=n!==2;$('jump').hidden=n!==1;$('new').hidden=n!==1;$('b1').setAttribute('aria-pressed',n===1);$('b2').setAttribute('aria-pressed',n===2);if(n===2)list();scrollTo(0,0)};
$('b1').onclick=()=>show(1);$('b2').onclick=()=>show(2);
$('cp').onclick=async()=>{const x=[...log].reverse().map(e=>`${new Date(e.t).toLocaleDateString(L)} ${tm(e.t)} - ${name[e.m]}: ${e.s?'أخذه':'ما أخذه'}`).join('\n');try{await navigator.clipboard.writeText(x);toast('انتسخ السجل. الصقه في رسالة للطبيب.')}catch(e){toast('ما انتسخ. جرب مرة ثانية.')}};
/* Editing: every card shows a delete button in place of the dose buttons, so nothing is logged by mistake. */
function setEdit(v){edit=v;for(const k in ask)delete ask[k];document.body.classList.toggle('edit',v);$('ebar').hidden=!v;$('new').setAttribute('aria-pressed',v);draw();bin()}
function bin(){const l=meds.filter(u=>u.gone&&name[u.id]);$('eb').hidden=!l.length;$('eb').textContent=`المحذوفة (${l.length})`;
 $('bl').innerHTML=l.map(u=>`<div class="r"><b>${esc(name[u.id])}</b><button data-back="${u.id}">رجّعه</button></div>`).join('')||'<p>ما فيه أدوية محذوفة.</p>'}
function mark1(id,gone){return meds.some(u=>u.id===id)?meds.map(u=>u.id===id?{...u,gone}:u):[...meds,{id,n:'',e:'',g:0,gone,p:0}]}
function shift(id,gone,msg,undo){
 delete ask[id];setMeds(mark1(id,gone));draw();bin();toast(msg,undo);
 send(gone?'DELETE':'PUT',{id},'/api/meds').catch(()=>{setMeds(mark1(id,gone?0:1));draw();bin();toast('ما انحفظ التغيير. تأكد من الإنترنت وجرب مرة ثانية.')});
}
const back=id=>shift(id,0,'رجع '+name[id]),remove=id=>shift(id,1,'انحذف '+name[id],()=>back(id));
$('bl').onclick=e=>{const b=e.target.closest('[data-back]');if(b)back(b.dataset.back)};
$('eb').onclick=()=>{bin();$('bin').showModal()};$('bx').onclick=()=>$('bin').close();
$('new').onclick=()=>{if(!ready)return toast('انتظر لين يفتح السجل.');setEdit(!edit);if(edit)scrollTo(0,0)};
$('ed').onclick=()=>setEdit(false);
/* Add a medicine: the photo is shrunk on the phone before it is sent. */
let shot='',reading=false;
const D=$('dlg'),F=$('form'),say2=t=>{$('fe').hidden=!t;$('fe').textContent=t};
const clear=()=>{F.reset();shot='';$('pv').hidden=true;$('pt').hidden=false;say2('')};
$('ea').onclick=()=>{clear();D.showModal()};
$('no').onclick=()=>D.close();
$('ph').onchange=()=>{
 const f=$('ph').files[0];if(!f)return;const u=URL.createObjectURL(f),im=new Image;reading=true;say2('');
 im.onload=()=>{const k=Math.min(1,640/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.naturalWidth*k));c.height=Math.max(1,Math.round(im.naturalHeight*k));const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);shot=c.toDataURL('image/jpeg',.8);$('pv').src=shot;$('pv').hidden=false;$('pt').hidden=true;URL.revokeObjectURL(u);reading=false};
 im.onerror=()=>{reading=false;URL.revokeObjectURL(u);say2('ما قدرت أفتح الصورة. جرب صورة ثانية أو لقطة شاشة لها.')};
 im.src=u;
};
F.onsubmit=async ev=>{
 ev.preventDefault();if(reading)return say2('الصورة باقي تتجهز، ثواني.');
 const n=$('fn').value.trim();if(!n)return say2('اكتب اسم الدواء.');
 if(Object.keys(name).some(id=>$('c-'+id)&&name[id]===n))return say2('هذا الاسم موجود في القائمة. لو التركيز مختلف، اكتبه مع الاسم.');
 const u={id:'u'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),n,e:$('fs').value.trim(),g:+F.elements.g.value},img=shot;
 $('ok').disabled=true;$('ok').textContent='ينحفظ…';say2('');
 try{await send('POST',{...u,img:img.split(',')[1]||''},'/api/meds');
  if(img)shots[u.id]=img;setMeds([...meds.filter(x=>x.id!==u.id),{...u,gone:0,p:img?1:0}]);draw();D.close();$('c-'+u.id).scrollIntoView({block:'center'});toast('انضاف '+n)}
 catch(e){say2('ما انضاف. تأكد من الإنترنت وجرب مرة ثانية.')}
 $('ok').disabled=false;$('ok').textContent='إضافة';
};
$('jump').onclick=e=>{const a=e.target.closest('a');if(a){e.preventDefault();document.getElementById(a.getAttribute('href').slice(1)).scrollIntoView()}};
/* Direct link for a phone that should never be asked for the passcode */
$('lk').onclick=async()=>{try{$('lu').value=(await call('GET',null,10000,'/api/link')).url;$('ls').hidden=!navigator.share;$('ld2').showModal()}catch(e){toast('ما طلع الرابط. جرب مرة ثانية.')}};
$('ls').onclick=()=>navigator.share({url:$('lu').value}).catch(()=>{});
$('lc').onclick=async()=>{try{await navigator.clipboard.writeText($('lu').value);$('ld2').close();toast('انتسخ الرابط. أرسله للوالد.')}catch(e){$('lu').select()}};
$('lx').onclick=()=>$('ld2').close();
/* Display choices */
const K=$('look'),mark=()=>K.querySelectorAll('input').forEach(i=>i.checked=look[i.name]===i.value);
const keep=()=>{applyLook();try{localStorage.look=JSON.stringify(look)}catch(e){}};
$('shape').onclick=()=>{mark();K.showModal();if(!$('v1').hidden)$('g0').scrollIntoView()};
K.onchange=e=>{look[e.target.name]=e.target.value;keep()};
$('ld').onclick=()=>K.close();
$('lr').onclick=()=>{look={v:'cards',z:'2',h:'2',c:'auto',r:look.r};keep();mark()};
$('lo').onclick=()=>{order=[];sec={};try{localStorage.removeItem('order');localStorage.removeItem('sec')}catch(e){}build();draw();K.close();toast('رجع ترتيب الأدوية الأصلي')};
$('rec').onclick=()=>{look.r=look.r==='1'?'0':'1';keep();toggle();arrange();toast(look.r==='1'?'اشتغل: اللي تاخذه يطلع فوق':'انطفى: كل دواء يرجع مكانه')};
toggle();
draw();pull();
let cur=key(Date.now());
setInterval(()=>{if(key(Date.now())!==cur){cur=key(Date.now());draw()}if(!document.hidden)pull()},20000);
document.addEventListener('visibilitychange',()=>document.hidden||pull());
}
