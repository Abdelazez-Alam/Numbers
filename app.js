// لا يعمل التطبيق داخل إطار في موقع آخر، لمنع خداع النقر على أزرار الحذف والتعديل
if(top!==self){
 document.body.textContent='التطبيق لا يعمل داخل موقع آخر. افتحه مباشرة من عنوانه.';
 document.body.style.cssText='font:700 18px system-ui,sans-serif;padding:40px;text-align:center';
 throw new Error('framed');
}
const KEY='dalili_db_v1',IMG_KEY='dalili_img_rev';
const COLORS=['#2563eb','#e11d48','#059669','#d97706','#7c3aed','#0891b2','#db2777','#65a30d'];
const EMOJIS=['🛠️','⚡','🚿','🪚','🔨','🎨','❄️','🔧','🧱','🪟','🔑','🚚','🛒','🍽️','☕','💊','🏥','🏫','🚗','🧺','💈','📱','🏋️','🍰','🌸','📚','🏠','🌿'];
const $=s=>document.querySelector(s);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
let S={cats:[],items:[],trash:[]},active='all',q='',pickEmoji=EMOJIS[0],editId=null,page=1,tmpImg,tmpGal=[],galDirty=false;
// seen: آخر نص قُرئ من التخزين · base: آخر حالة سليمة للرجوع إليها · damaged: نص تعذّرت قراءته
let seen=null,base=null,damaged=null;
let filtOpen=false,areaF='',rateF=0,formRate=0,editCatId=null,pickColor=COLORS[0];
const TRASH_DAYS=30,IMG=new Map();

/* settings store */
const PKEY='dalili_settings_v1';
const VER='2026.12.20.2';
// نقاط ربط لوحة الإدارة (admin.js يملؤها): سجل النشاط، النسخ التلقائية، التحديد الجماعي
const ADM={selMode:false,sel:new Set(),only:null,ids:[],log(){},snap(){},bar(){},track(){},toggle(){},open(){},importFlow:null};
let P={theme:'auto',accent:'#f5a524',fs:'m',view:'grid',sort:'new',anim:'on',cc:'20',ps:24,remind:true,lb:0,since:0,snz:0,open:[]};
try{Object.assign(P,JSON.parse(localStorage.getItem(PKEY)||'{}'))}catch(e){}
if(!/^#[0-9a-f]{6}$/i.test(P.accent))P.accent='#f5a524';
if(!/^\d{1,4}$/.test(String(P.cc)))P.cc='20';
P.cc=String(P.cc);
if(![12,24,48,96].includes(+P.ps))P.ps=24;P.ps=+P.ps;
const saveP=()=>{try{localStorage.setItem(PKEY,JSON.stringify(P))}catch(e){}};
for(const k of['lb','since','snz'])P[k]=Number.isFinite(+P[k])&&+P[k]>0?+P[k]:0;
P.remind=P.remind!==false;P.open=Array.isArray(P.open)?P.open.filter(v=>typeof v==='string'&&/^[\w-]{1,40}$/.test(v)).slice(0,200):[];
if(!P.since){P.since=Date.now();saveP()}
function applyP(){
 const d=document.documentElement,dark=P.theme==='dark'||(P.theme==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);
 d.dataset.theme=dark?'dark':'light';d.dataset.fs=P.fs;d.dataset.anim=P.anim;d.style.setProperty('--acc',P.accent);
 document.querySelector('meta[name=theme-color]').content=dark?'#121a30':'#14213d';
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',applyP);
applyP();

/* storage */
/* images (IndexedDB) */
const okImg=v=>typeof v==='string'&&v.length<320000&&/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(v);
const MAXG=10,baseId=k=>String(k).split('~')[0];
const gkeys=id=>[...IMG.keys()].filter(k=>k.startsWith(id+'~')).sort((a,b)=>a.split('~')[1]-b.split('~')[1]);
const galOf=id=>gkeys(id).map(k=>IMG.get(k));
const setGal=(id,arr)=>{gkeys(id).forEach(k=>{IMG.delete(k);idb.del(k)});arr.slice(0,MAXG).forEach((v,n)=>{IMG.set(id+'~'+n,v);idb.put(id+'~'+n,v)})};
const idb={db:null,
 open(){return new Promise(r=>{try{const q=indexedDB.open('dalili_img',1);q.onupgradeneeded=()=>q.result.createObjectStore('img');q.onsuccess=()=>{this.db=q.result;r()};q.onerror=()=>r()}catch(e){r()}})},
 all(){return new Promise(r=>{if(!this.db)return r([]);const o=[];try{const c=this.db.transaction('img').objectStore('img').openCursor();c.onsuccess=()=>{const u=c.result;if(u){o.push([u.key,u.value]);u.continue()}else r(o)};c.onerror=()=>r(o)}catch(e){r(o)}})},
 write(fn,fail){try{const t=this.db.transaction('img','readwrite');t.oncomplete=()=>{try{localStorage.setItem(IMG_KEY,uid())}catch(e){}};if(fail)t.onabort=fail;fn(t.objectStore('img'))}catch(e){fail&&fail()}},
 put(k,v){this.write(s=>s.put(v,k),()=>toast('تعذّر حفظ الصورة، وستختفي عند إعادة فتح الصفحة',null,true))},
 del(k){this.write(s=>s.delete(k))},
 clear(){this.write(s=>s.clear())}};
function setImgs(o){
 IMG.clear();idb.clear();
 if(o&&typeof o==='object'){const ids=new Set([...S.items,...S.trash].map(i=>i.id));for(const[k,v]of Object.entries(o)){const n=k.split('~')[1];if(ids.has(baseId(k))&&(n===undefined||(/^\d{1,2}$/.test(n)&&+n<MAXG))&&okImg(v)){IMG.set(k,v);idb.put(k,v)}}}
}
const exportData=()=>{const imgs={},live=new Set([...S.items,...S.trash].map(i=>i.id));IMG.forEach((v,k)=>live.has(baseId(k))&&(imgs[k]=v));return{...S,imgs}};

/* trash */
function trashItem(it){
 S.items=S.items.filter(i=>i.id!==it.id);
 const c=catOf(it.cat),p=c.parent&&S.cats.find(x=>x.id===c.parent);
 S.trash.unshift({...it,at:Date.now(),cn:c.name,ci:c.icon,cc:c.color,...(p?{cpn:p.name}:{})});
}
const dropImgs=ids=>ids.forEach(id=>{gkeys(id).forEach(k=>{IMG.delete(k);idb.del(k)});IMG.delete(id);idb.del(id)});
function purgeTrash(){
 sync();
 const lim=Date.now()-TRASH_DAYS*864e5,old=S.trash.filter(t=>t.at<lim);
 if(old.length){S.trash=S.trash.filter(t=>t.at>=lim);if(save())dropImgs(old.map(t=>t.id))}
}
function restoreItem(id){
 sync();
 const t=S.trash.find(x=>x.id===id);if(!t){render();return}
 const n=nk(t.name),ps=(t.phones||[]).map(p=>phKey(p)).filter(Boolean);
 const d=S.items.find(i=>nk(i.name)===n||(i.phones||[]).some(p=>ps.includes(phKey(p))));
 if(d){toast(`لا يمكن الاستعادة: الاسم أو الرقم مسجّل في “${d.name}”`);return}
 if(!S.cats.some(c=>c.id===t.cat)){
  let pid='';
  if(t.cpn){let p=S.cats.find(c=>!c.parent&&ckey(c.name)===ckey(t.cpn));if(!p){p={id:uid(),name:t.cpn,icon:'📌',color:t.cc||COLORS[S.cats.length%COLORS.length]};S.cats.push(p)}pid=p.id}
  S.cats.push({id:t.cat,name:t.cn||'تصنيف',icon:t.ci||'📌',color:t.cc||COLORS[S.cats.length%COLORS.length],...(pid?{parent:pid}:{})});
 }
 const{at,cn,ci,cc,cpn,...it}=t;S.items.unshift(it);S.trash=S.trash.filter(x=>x.id!==id);
 const ok=save();render();if(ok)toast('تمت الاستعادة')
}
function purgeItem(id){
 const t=S.trash.find(x=>x.id===id);if(!t||!confirm(`حذف “${t.name}” نهائيًا؟ لا يمكن التراجع.`))return;
 sync();if(!S.trash.some(x=>x.id===id)){render();return}
 S.trash=S.trash.filter(x=>x.id!==id);const ok=save();if(ok)dropImgs([id]);render();if(ok)toast('تم الحذف نهائيًا')
}
function emptyTrash(){
 if(!S.trash.length||!confirm(`حذف ${S.trash.length} سجل نهائيًا؟ لا يمكن التراجع.`))return;
 const ids=new Set(S.trash.map(t=>t.id));sync();
 const gone=S.trash.filter(t=>ids.has(t.id)).map(t=>t.id);S.trash=S.trash.filter(t=>!ids.has(t.id));
 const ok=save();if(ok)dropImgs(gone);render();if(ok)toast('تم تفريغ المحذوفات')
}
function pager(total){
 const ps=P.ps,pages=Math.ceil(total/ps);if(pages<=1)return '';
 const nums=[];for(let i=1;i<=pages;i++){if(i===1||i===pages||Math.abs(i-page)<=1)nums.push(i);else if(nums[nums.length-1]!=='…')nums.push('…')}
 return `<div class="pager"><button data-pg="${page-1}" ${page<2?'disabled':''} aria-label="السابق">›</button>`+
  nums.map(n=>n==='…'?'<span>…</span>':`<button data-pg="${n}" class="${n===page?'on':''}">${n}</button>`).join('')+
  `<button data-pg="${page+1}" ${page>=pages?'disabled':''} aria-label="التالي">‹</button><small>${(page-1)*ps+1}–${Math.min(page*ps,total)} من ${total}</small></div>`;
}
function renderTrash(){
 const total=S.trash.length,ps=P.ps,pages=Math.max(1,Math.ceil(total/ps));if(page>pages)page=pages;
 const view=S.trash.slice((page-1)*ps,page*ps);
 let h=`<div class="top"><h2>🗑️ المحذوفات</h2><span>${total} سجل · تُحذف نهائيًا بعد ${TRASH_DAYS} يومًا</span></div><div class="chips">${total?'<button class="chip" data-empty>تفريغ المحذوفات</button>':''}</div>`;
 if(!total)h+='<div class="empty"><div class="big">✨</div><h3>المحذوفات فارغة</h3><p>السجلات التي تحذفها تنتظر هنا لتستعيدها عند الحاجة.</p></div>';
 else h+=`<div class="grid ${P.view==='list'?'list':''}">`+view.map((it,i)=>{
  const left=Math.max(0,TRASH_DAYS-Math.floor((Date.now()-it.at)/864e5));
  return `<article class="card gone" style="--c:${esc(it.cc||'#64748b')};animation-delay:${Math.min(i,14)*55}ms">
   <div class="ch"><div class="av">${IMG.has(it.id)?`<img src="${IMG.get(it.id)}" alt="">`:esc(it.ci||'📌')}</div><div><h3>${esc(it.name)}</h3>${it.job?`<span class="job">${esc(it.job)}</span>`:''}</div></div>
   ${(it.phones||[]).map(p=>`<div class="row ph"><span>${esc(p)}</span><i>📞</i></div>`).join('')}
   <div class="left">⏳ يُحذف نهائيًا بعد ${left} يوم · ${esc(it.ci||'')} ${esc(it.cn||'')}</div>
   <div class="act"><button class="rs" data-restore="${esc(it.id)}">↩ استعادة</button><button class="pg" data-purge="${esc(it.id)}">حذف نهائي</button></div>
  </article>`}).join('')+'</div>'+pager(total);
 $('#content').innerHTML=h;
}

const SAFE=/^[\w-]{1,40}$/,okId=v=>typeof v==='string'&&SAFE.test(v),str=(v,n)=>typeof v==='string'?v.slice(0,n):'';
const RES=['all','fav','trash'];
const fbUrl=v=>{v=String(v||'').trim().slice(0,300);if(!v)return'';if(!/^https?:\/\//i.test(v))v='https://'+v.replace(/^\/+/,'');try{const u=new URL(v),h=u.hostname.toLowerCase();if(!/^https?:$/.test(u.protocol)||!(h==='fb.com'||h==='fb.me'||h==='facebook.com'||h.endsWith('.facebook.com')))return'';u.protocol='https:';u.username=u.password='';const r=u.href;return r.length<=300?r:''}catch(e){return''}};
function clean(d){
 if(!d||!Array.isArray(d.cats)||!Array.isArray(d.items))throw new Error('bad data');
 const ids=new Set(),seen=new Set(),icon=v=>str(v,8).replace(/[<>&"'`]/g,'')||'📌',col=(v,i)=>/^#[0-9a-f]{6}$/i.test(v)?v:COLORS[i%COLORS.length];
 const phs=x=>(Array.isArray(x.phones)?x.phones:[x.phone]).filter(p=>typeof p==='string').map(p=>lat(p.trim()).slice(0,30)).filter(Boolean).slice(0,PH_MAX);
 const fields=x=>({id:x.id,cat:x.cat,name:str(x.name,60)||'بدون اسم',...(str(x.job,40).trim()?{job:str(x.job,40).trim()}:{}),phones:phs(x),addr:str(x.addr,120),note:str(x.note,300),fav:x.fav?1:0,...(str(x.area,40).trim()?{area:str(x.area,40).trim()}:{}),...(Number.isFinite(x.last)&&x.last>0?{last:Math.floor(x.last)}:{}),...(Number.isInteger(x.rate)&&x.rate>=1&&x.rate<=5?{rate:x.rate}:{}),...(x.pin?{pin:1}:{}),...(fbUrl(x.fb)?{fb:fbUrl(x.fb)}:{}),...(Number.isInteger(x.cnt)&&x.cnt>0?{cnt:Math.min(x.cnt,1e6)}:{})});
 const rc=d.cats.filter(c=>c&&okId(c.id)&&!RES.includes(c.id)&&!ids.has(c.id)&&ids.add(c.id)).slice(0,200);
 ids.clear();rc.forEach(c=>ids.add(c.id));
 // مستويان فقط: للتصنيف الفرعي أب رئيسي موجود، وأي علاقة أخرى تُهمل
 const pr=new Map(rc.map(c=>[c.id,okId(c.parent)?c.parent:'']));
 const isTop=id=>{const q=pr.get(id);return !q||q===id||!pr.has(q)};
 const cats=rc.map((c,i)=>{const p=pr.get(c.id);return{id:c.id,name:str(c.name,30)||'تصنيف',icon:icon(c.icon),color:col(c.color,i),...(p&&p!==c.id&&pr.has(p)&&isTop(p)?{parent:p}:{})}});
 const items=d.items.filter(x=>x&&okId(x.id)&&ids.has(x.cat)&&!seen.has(x.id)&&seen.add(x.id)).slice(0,20000).map(fields);
 const trash=(Array.isArray(d.trash)?d.trash:[]).filter(x=>x&&okId(x.id)&&okId(x.cat)&&!RES.includes(x.cat)&&!seen.has(x.id)&&seen.add(x.id)).slice(0,5000)
  .map(x=>({...fields(x),at:Number.isFinite(x.at)?x.at:Date.now(),cn:str(x.cn,30),ci:icon(x.ci),cc:col(x.cc,0),...(str(x.cpn,30)?{cpn:str(x.cpn,30)}:{})}));
 return{cats,items,trash};
}
function demo(){
 const mk=(n,ic,i,extra={})=>({id:uid()+i,name:n,icon:ic,color:COLORS[i%COLORS.length],...extra});
 const top=[['صنايعي','🛠️'],['سوبر ماركت','🛒'],['مطاعم','🍽️'],['كافيهات','☕'],['صيدليات','💊']].map((c,i)=>mk(c[0],c[1],i));
 const subs=[['كهربائي','⚡'],['سباك','🚿'],['نجار','🪚']].map((c,i)=>mk(c[0],c[1],10+i,{color:top[0].color,parent:top[0].id}));
 const cats=[...top,...subs];
 const c=n=>cats.find(x=>x.name===n).id;
 const items=[
  {name:'أحمد حسن',cat:c('كهربائي'),phone:'01012345678',addr:'شارع التحرير، بجوار المسجد',note:'متاح طوال الأسبوع',fav:1},
  {name:'محمود سعيد',cat:c('سباك'),phone:'01123456789',addr:'حي الزهور',note:'',fav:0},
  {name:'سيد علي',cat:c('نجار'),phone:'01234567890',addr:'المنطقة الصناعية',note:'يعمل أبواب ومطابخ',fav:0},
  {name:'سوبر ماركت النور',cat:c('سوبر ماركت'),phone:'0223456789',addr:'ميدان الساعة',note:'توصيل مجاني للطلبات الكبيرة',fav:0},
  {name:'مطعم الأصيل',cat:c('مطاعم'),phone:'01098765432',addr:'شارع النيل',note:'',fav:1},
  {name:'كافيه ركن البن',cat:c('كافيهات'),phone:'01511122233',addr:'الدور الأول، مول السلام',note:'',fav:0}
 ].map(({phone,...x})=>({...x,phones:[phone],id:uid()}));
 return{cats,items,trash:[]};
}
// يقرأ التخزين إن تغيّر (من هذا التبويب أو غيره) قبل أي تعديل
function sync(){
 let r;try{r=localStorage.getItem(KEY)}catch(e){return false}
 if(r===null||r===seen)return false;
 seen=r;
 try{S=clean(JSON.parse(r));base=r;damaged=null}catch(e){damaged=r}
 return true;
}
function load(){
 sync();
 if(base!==null)return;
 if(damaged!==null){base=JSON.stringify(S);return}
 S=demo();base=JSON.stringify(S);save();
}
// عند الفشل تعود البيانات لآخر حالة محفوظة حتى لا تعرض الشاشة ما لم يُحفظ
function save(){
 if(damaged===null)try{const r=JSON.stringify(S),prev=base;localStorage.setItem(KEY,r);seen=base=r;try{if(prev&&prev!==r)ADM.log(prev,S)}catch(e){}return true}catch(e){}
 if(base!==null)S=clean(JSON.parse(base));
 toast(damaged===null?'تعذّر الحفظ: مساحة المتصفح ممتلئة أو التخزين محظور. لم يُطبَّق آخر تغيير.':'الحفظ متوقف لأن البيانات المخزنة تالفة. راجع التنبيه أعلى الصفحة.',null,true);
 return false;
}
// استبدال كل البيانات بطلب صريح من المستخدم (استيراد، مسح، بيانات تجريبية)
function replaceAll(next){
 try{ADM.snap('قبل الاستبدال')}catch(e){}
 const was=damaged;damaged=null;S=next;
 if(save())return true;
 damaged=was;return false;
}

/* arabic-aware normalising */
const SKIP=/[\u064B-\u065F\u0670\u0640]/;
const MAP={'أ':'ا','إ':'ا','آ':'ا','ى':'ي','ة':'ه','ؤ':'و','ئ':'ي'};
const lat=s=>String(s||'').replace(/[٠-٩۰-۹]/g,d=>d.charCodeAt(0)&15);
function normMap(s){
 let n='',map=[];
 [...String(s||'')].forEach((ch,i)=>{
  if(SKIP.test(ch))return;
  ch=lat(ch);
  n+=(MAP[ch]||ch).toLowerCase();map.push(i);
 });
 return{n,map};
}
const norm=s=>normMap(s).n;
// للبحث فقط: يوحّد الحروف المتقاربة في اللهجة (ث/ت، ذ/د، ظ/ض، ص/س، ط/ت) فتطابق «سباك» و«صباك» و«تلمبة» و«طلمبة»
const dia=s=>s.replace(/ث/g,'ت').replace(/ذ/g,'د').replace(/ظ/g,'ض').replace(/ص/g,'س').replace(/ط/g,'ت');
const SYNG=[];
function lev(a,b){
 const m=a.length,n=b.length;let p=Array.from({length:n+1},(_,i)=>i);
 for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}
 return p[n];
}
const catOf=id=>S.cats.find(c=>c.id===id)||{name:'',icon:'📌',color:'#64748b'};
const byName=(a,b)=>a.name.localeCompare(b.name,'ar',{numeric:true});
const subsOf=id=>S.cats.filter(c=>c.parent===id).sort(byName);
const topCats=()=>S.cats.filter(c=>!c.parent).sort(byName);
const catsSorted=()=>topCats().flatMap(c=>[c,...subsOf(c.id)]);
const catIds=id=>{const c=S.cats.find(x=>x.id===id);return c&&!c.parent?[id,...subsOf(id).map(x=>x.id)]:[id]};
const catCount=id=>{const s=new Set(catIds(id));return S.items.filter(i=>s.has(i.cat)).length};
const catPath=c=>{const p=c.parent&&S.cats.find(x=>x.id===c.parent);return p?p.name+' › '+c.name:c.name};
function search(text){
 const toks=dia(norm(text)).split(/\s+/).filter(Boolean),pm=new Map(S.cats.map(c=>[c.id,dia(norm(catPath(c)))]));
 return S.items.map(it=>{
  const f=[[dia(norm(it.name)),5],[dia(norm(it.job)),4],[pm.get(it.cat)||'',3],[dia(norm(it.addr)),2],[dia(norm(it.area)),2],[dia(norm(it.note)),1]];
  const pk=(it.phones||[]).map(p=>[p.replace(/\D/g,''),phKey(p)]);
  let score=0;
  for(const t of toks){
   let hit=0;
   for(const[v,w]of f)if(v.includes(t))hit=Math.max(hit,w);
   // مرادفات المهن العامية: كهربجي ≈ كهربائي، مواسيرجي ≈ سباك...
   if(!hit&&t.length>=3)for(const g of SYNG)if(g.some(w=>w.includes(t)||(w.length>=3&&t.includes(w)))){for(const w of g)for(const[v,x]of f)if(v.includes(w))hit=Math.max(hit,x-1)}
   // الرقم: يُقارن بصيغته كما كُتبت وبصيغته الدولية، فيطابق +20 و010 و0020 معًا
   const td=/^[\d+]+$/.test(t)?t.replace(/\D/g,''):'';
   const tk=td.length>=4?phKey(t):'';
   if(!hit&&td.length>=4&&pk.some(([d,k])=>d.includes(td)||k.includes(td)||(tk&&k.includes(tk))))hit=3;
   if(!hit&&t.length>=4)for(const[v,w]of f)if(v.split(/\s+/).some(x=>x.length>=3&&lev(x,t)<=1))hit=Math.max(hit,w/2);
   if(!hit)return null;score+=hit;
  }
  return{it,score};
 }).filter(Boolean).sort((a,b)=>b.score-a.score).map(x=>x.it);
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function hl(text){
 text=String(text||'');if(!q.trim())return esc(text);
 const{n:n0,map}=normMap(text),n=dia(n0),rg=[];
 dia(norm(q)).split(/\s+/).filter(Boolean).forEach(t=>{let i=n.indexOf(t);while(i>-1){rg.push([map[i],map[i+t.length-1]+1]);i=n.indexOf(t,i+t.length)}});
 if(!rg.length)return esc(text);
 rg.sort((a,b)=>a[0]-b[0]);
 const m=[rg[0]];for(const r of rg.slice(1)){const l=m[m.length-1];r[0]<=l[1]?l[1]=Math.max(l[1],r[1]):m.push(r)}
 let o='',p=0;for(const[a,b]of m){o+=esc(text.slice(p,a))+'<mark>'+esc(text.slice(a,b))+'</mark>';p=b}
 return o+esc(text.slice(p));
}

/* render */
function renderNav(){
 renderNav.i=0;
 const row=(id,ic,nm,ct,col,cls='',del=false)=>`<button class="nav-i ${cls} ${active===id&&!q?'on':''}" data-id="${id}" style="--c:${col||'#eef2f8'};animation-delay:${renderNav.i++*45}ms"><span class="ic">${esc(ic)}</span><span class="nm">${esc(nm)}</span><span class="ct">${ct}</span>${del?`<span class="edt" data-edcat="${id}" title="تعديل التصنيف" role="button" aria-label="تعديل التصنيف">✏️</span><span class="del" data-del="${id}" title="حذف التصنيف" role="button" aria-label="حذف التصنيف">✕</span>`:''}</button>`;
 const grp=c=>{
  const subs=subsOf(c.id),open=subs.length&&P.open.includes(c.id);
  const head=`<div class="rowx">${subs.length?`<button class="chev" data-chev="${c.id}" aria-expanded="${!!open}" aria-label="${open?'طيّ':'توسيع'} ${esc(c.name)}">${open?'▾':'◂'}</button>`:'<span class="chev sp"></span>'}${row(c.id,c.icon,c.name,catCount(c.id),c.color+'33','',true)}</div>`;
  return `<div class="grp">${head}${open?`<div class="subs">${subs.map(x=>row(x.id,x.icon,x.name,S.items.filter(i=>i.cat===x.id).length,x.color+'33','sub',true)).join('')}</div>`:''}</div>`;
 };
 $('#nav').innerHTML=row('all','🗂️','الكل',S.items.length)+row('fav','⭐','المفضلة',S.items.filter(i=>i.fav).length)+row('trash','🗑️','المحذوفات',S.trash.length)+'<div class="sep"></div>'+topCats().map(grp).join('');
}
function openTree(id){const c=S.cats.find(x=>x.id===id);if(!c)return;const k=c.parent||(subsOf(id).length?id:'');if(k&&!P.open.includes(k)){P.open.push(k);saveP()}}
const backupDue=()=>P.remind&&S.items.length>0&&damaged===null&&Date.now()>P.snz&&Date.now()-(P.lb||P.since)>7*864e5;
function renderTips(){
 const t=[],nj=S.items.filter(i=>i.job).length;
 if(nj)t.push(`<div class="err tip"><span>🏷️ ${nj} سجل بمهنة نصية قديمة. حوّلها إلى تصنيفات فرعية موحّدة لتجنب التكرار.</span><div><button type="button" data-tip="org">تحويل الآن</button></div></div>`);
 if(backupDue()){const d=Math.floor((Date.now()-(P.lb||P.since))/864e5);t.push(`<div class="err tip"><span>💾 ${P.lb?`مرّ ${d} يومًا على آخر نسخة احتياطية.`:'لم تحفظ نسخة احتياطية بعد.'} بياناتك على هذا الجهاز فقط.</span><div><button type="button" data-tip="bk">تنزيل نسخة الآن</button><button type="button" data-tip="snz">لاحقًا</button></div></div>`)}
 $('#tips').innerHTML=t.join('');$('#tips').hidden=!t.length;
}
$('#tips').onclick=e=>{const a=e.target.closest('[data-tip]')?.dataset.tip;if(a==='org')openOrg();else if(a==='bk')$('#exp').click();else if(a==='snz'){P.snz=Date.now()+3*864e5;saveP();render()}};
/* شريط التصنيفات الأفقي: تنقّل بلمسة واحدة */
function pillsHTML(){
 const c=catOf(active),top=['all','fav'].includes(active)?active:(c.parent||active),on=k=>!q.trim()&&k===top?' on':'';
 return `<div class="pills" role="tablist" aria-label="التصنيفات"><button type="button" class="pill${on('all')}" data-cat="all">🏠 الكل<small>${S.items.length}</small></button><button type="button" class="pill${on('fav')}" data-cat="fav">⭐ المفضلة<small>${S.items.filter(i=>i.fav).length}</small></button>`+
  topCats().map(x=>`<button type="button" class="pill${on(x.id)}" data-cat="${x.id}">${esc(x.icon)} ${esc(x.name)}<small>${catCount(x.id)}</small></button>`).join('')+'</div>';
}
/* الأهم: المثبّت يدويًا (حتى 6) ثم الأكثر تواصلًا تلقائيًا */
function pinnedList(){
 const L=(a,b)=>(a||'').localeCompare(b||'','ar');
 const man=S.items.filter(i=>i.pin).sort((a,b)=>(b.last||0)-(a.last||0)||L(a.name,b.name)).slice(0,6);
 const auto=S.items.filter(i=>!i.pin&&(i.cnt||0)>=2).sort((a,b)=>(b.cnt||0)-(a.cnt||0)||(b.last||0)-(a.last||0)).slice(0,6-man.length);
 return[...man.map(i=>[i,1]),...auto.map(i=>[i,0])];
}
function pinnedHTML(hide){
 if(hide||active!=='all')return'';
 const pn=pinnedList();if(!pn.length)return'';
 return `<section class="pinned" aria-label="الأهم"><div class="top"><h2>📌 الأهم</h2><span>المثبّتة والأكثر تواصلًا</span></div><div class="pgrid">`+pn.map(([it,m])=>{
  const c=catOf(it.cat),p0=it.phones[0]||'',ph=p0.replace(/[^\d+]/g,''),wa=phKey(p0);
  return `<div class="pc" data-id="${it.id}" style="--c:${c.color}"><button type="button" class="pin${m?' on':''}" data-pin="${it.id}" title="${m?'إلغاء التثبيت':'تثبيت'}" aria-label="${m?'إلغاء التثبيت':'تثبيت'}">${m?'📌':'🔥'}</button>
   <button type="button" class="pn" data-edit="${it.id}"><span class="pav">${IMG.has(it.id)?`<img src="${IMG.get(it.id)}" alt="">`:esc(c.icon)}</span><b>${esc(it.name)}</b><small>${esc(catPath(c))}</small></button>
   <div class="pa">${ph?`<a class="pcall" href="tel:${ph}" aria-label="اتصال بـ ${esc(it.name)}">📞 اتصال</a>`:''}${wa?`<a class="pwa" href="https://wa.me/${wa}" target="_blank" rel="noopener noreferrer" aria-label="واتساب ${esc(it.name)}">💬</a>`:''}</div></div>`}).join('')+'</div></section>';
}
function togglePin(id){
 sync();const it=S.items.find(i=>i.id===id);if(!it)return render();
 if(it.pin)delete it.pin;
 else{if(S.items.filter(i=>i.pin).length>=6){toast('الحد الأقصى 6 أرقام مثبتة. ألغِ تثبيت رقم أولًا',null,true);return}it.pin=1}
 if(save())toast(it.pin?'تم التثبيت في «الأهم»':'أُلغي التثبيت');render();
}
function renderList(){
 if(active==='trash'&&!q.trim()){renderTrash();return}
 ADM.track(active+'|'+q);
 let list,title,sub='';
 const L=(a,b)=>(a||'').localeCompare(b||'','ar');
 if(q.trim()){list=search(q);title='نتائج البحث';sub=`“${esc(q.trim())}”`}
 else if(active==='all'){list=S.items;title='كل السجلات'}
 else if(active==='fav'){list=S.items.filter(i=>i.fav);title='المفضلة'}
 else{const c=catOf(active),ids=new Set(catIds(active));list=S.items.filter(i=>ids.has(i.cat));title=c.icon+' '+catPath(c)}
 if(ADM.only){list=S.items.filter(i=>ADM.only.has(i.id));title='🎯 السجلات المحددة';sub='';if(!list.length)ADM.only=null}
 const base=list,areas=[...new Map(base.filter(i=>i.area).map(i=>[ckey(i.area),i.area])).values()].sort(L);
 if(areaF)list=list.filter(i=>i.area&&ckey(i.area)===ckey(areaF));
 if(rateF)list=list.filter(i=>(i.rate||0)>=rateF);
 if(!q.trim()){
  if(P.sort==='name')list=[...list].sort((a,b)=>L(a.name,b.name));
  else if(P.sort==='job'){const pm=new Map(S.cats.map(c=>[c.id,catPath(c)]));list=[...list].sort((a,b)=>L(pm.get(a.cat),pm.get(b.cat))||L(a.name,b.name))}
  else if(P.sort==='rate')list=[...list].sort((a,b)=>(b.rate||0)-(a.rate||0)||L(a.name,b.name));
  else if(P.sort==='last')list=[...list].sort((a,b)=>(b.last||0)-(a.last||0)||L(a.name,b.name));
  else if(P.sort==='old')list=[...list].reverse();
 }

 ADM.ids=list.map(i=>i.id);
 const total=list.length,pages=Math.max(1,Math.ceil(total/P.ps));if(page>pages)page=pages;
 const view=list.slice((page-1)*P.ps,page*P.ps);
 let h=pillsHTML()+pinnedHTML(q.trim()||areaF||rateF||ADM.selMode||ADM.only||page>1)+(ADM.only?`<div class="err tip"><span>🎯 يُعرض ${list.length} سجل محدد فقط.</span><div><button type="button" class="sbtn" data-onlyclear>عرض الكل</button></div></div>`:'')+`<div class="top"><h2>${active!=='all'&&!q.trim()&&active!=='fav'?esc(title):title}</h2><span>${sub} ${list.length} سجل</span></div>`;
 let chips='';
 if(!q.trim()&&!RES.includes(active)){
  const c=catOf(active),par=c.parent&&S.cats.find(x=>x.id===c.parent),top=par||c;
  chips='<div class="chips">'+(par?`<button class="chip" data-cat="${par.id}">↑ ${esc(par.icon)} ${esc(par.name)}</button>`:'')+
   subsOf(top.id).map(x=>`<button class="chip ${x.id===active?'on':''}" data-cat="${x.id}">${esc(x.icon)} ${esc(x.name)}<small>${S.items.filter(i=>i.cat===x.id).length}</small></button>`).join('')+
   `<button class="chip add" data-addsub="${top.id}">＋ تصنيف فرعي</button><button class="chip add" data-editcat="${active}">✏️ تعديل هذا التصنيف</button></div>`;
 }
 h+=chips||'<div style="height:18px"></div>';
 if(base.length){
  const ao=[...new Set([...areas,...(areaF?[areaF]:[])])];
  const nf=(areaF?1:0)+(rateF?1:0);
  h+=`<div class="fbar"><button type="button" class="chip ${ADM.selMode?'on':''}" data-seltog>☑️ تحديد</button><button type="button" class="chip ${nf||filtOpen?'on':''}" data-ftog aria-expanded="${filtOpen}">🎚️ تصفية${nf?' ('+nf+')':''}</button>${nf?'<button type="button" class="chip" data-clearf>✕ إلغاء الفلاتر</button>':''}</div>${filtOpen?`<div class="filters">${ao.length?`<label>📍 المنطقة<select class="sin" id="areaSel"><option value="">الكل</option>${ao.map(a=>`<option value="${esc(a)}" ${areaF&&ckey(a)===ckey(areaF)?'selected':''}>${esc(a)} (${base.filter(i=>i.area&&ckey(i.area)===ckey(a)).length})</option>`).join('')}</select></label>`:''}<label>⭐ التقييم<select class="sin" id="rateSel">${[[0,'الكل'],[3,'3 نجوم فأكثر'],[4,'4 نجوم فأكثر'],[5,'5 نجوم']].map(([v,l])=>`<option value="${v}" ${rateF===v?'selected':''}>${l}</option>`).join('')}</select></label></div>`:''}`;
 }
 const showCat=q.trim()||active==='all'||active==='fav';
 if(!list.length){
  h+=q.trim()?`<div class="empty"><div class="big">🔎</div><h3>لا توجد نتائج</h3><p>جرّب كلمة أقصر أو ابحث بجزء من الاسم أو الرقم.</p></div>`
   :`<div class="empty"><div class="big">📭</div><h3>لا يوجد سجلات هنا بعد</h3><p>أضف أول صنايعي أو محل في هذا التصنيف.</p><button class="btn pri" data-add>＋ إضافة سجل</button></div>`;
 }else h+=`<div class="grid ${P.view==='list'?'list':P.view==='min'?'list min':''}${ADM.selMode?' selm':''}">`+view.map((it,i)=>{
  const c=catOf(it.cat),p0=it.phones[0]||'',ph=p0.replace(/[^\d+]/g,''),wa=phKey(p0),rt=it.rate||0;
  const pill=it.job||(!showCat&&c.parent&&active!==it.cat?c.name:'');
  return `<div class="swp" data-id="${it.id}"><div class="swbg">${ph?`<a class="swb c" href="tel:${ph}" aria-label="اتصال">📞</a>`:''}<button class="swb d" data-rm="${it.id}" aria-label="حذف">🗑️</button></div><article class="card${ADM.sel.has(it.id)?' sel':''}" data-id="${it.id}" style="--c:${c.color};animation-delay:${Math.min(i,14)*55}ms">
   ${ADM.selMode?`<label class="selbox"><input type="checkbox" data-sel="${it.id}" ${ADM.sel.has(it.id)?'checked':''} aria-label="تحديد ${esc(it.name)}"></label>`:''}
   <button class="fav ${it.fav?'on':''}" data-fav="${it.id}" aria-label="مفضلة" aria-pressed="${it.fav?'true':'false'}">${it.fav?'★':'☆'}</button>
   <div class="ch"><div class="av">${IMG.has(it.id)?`<img src="${IMG.get(it.id)}" alt="">`:esc(c.icon)}</div><div><h3>${hl(it.name)}</h3>${pill?`<span class="job">${hl(pill)}</span>`:''}</div></div>
   ${it.phones.map(p=>{const t=p.replace(/[^\d+]/g,'');const inner=`<span>${hl(p)}</span><i>📞</i>`;return t?`<a class="row ph" href="tel:${t}">${inner}</a>`:`<div class="row ph">${inner}</div>`}).join('')}
   ${it.area||it.addr?`<div class="row"><i>📍</i><span>${[it.area&&hl(it.area),it.addr&&hl(it.addr)].filter(Boolean).join(' · ')}</span></div>`:''}
   ${it.fb&&fbUrl(it.fb)?`<a class="row fbl" href="${esc(fbUrl(it.fb))}" target="_blank" rel="noopener noreferrer"><i>📘</i><span>صفحة الفيسبوك</span></a>`:''}
   ${it.note?`<div class="row note"><i>📝</i><span>${hl(it.note)}</span></div>`:''}
   ${(n=>n?`<button type="button" class="gbtn" data-gal="${it.id}">🖼 عرض الصور (${n})</button>`:'')(gkeys(it.id).length)}
   ${showCat?`<div class="cb">${esc(c.icon)} ${esc(catPath(c))}</div>`:''}
   <div class="meta ${rt||it.last?'':'e'}"><span class="stars ${rt?'':'z'}">${[1,2,3,4,5].map(n=>`<button type="button" class="st ${n<=rt?'on':''}" data-rate="${n}" data-id="${it.id}" aria-label="تقييم ${n} من 5">★</button>`).join('')}</span>${it.last?`<small>آخر تواصل: ${ago(it.last)}</small>`:''}</div>
   <div class="act">${ph?`<a class="call" href="tel:${ph}">اتصال</a>`:''}${wa?`<a class="wa" href="https://wa.me/${wa}" target="_blank" rel="noopener noreferrer">واتساب</a>`:''}
    <button class="ico more" data-more="${it.id}" aria-label="المزيد">⋯</button><button class="ico${it.pin?' on':''}" data-pin="${it.id}" title="${it.pin?'إلغاء التثبيت':'تثبيت في الأهم'}" aria-label="تثبيت">📌</button><button class="ico" data-share="${it.id}" title="مشاركة" aria-label="مشاركة">📤</button><button class="ico" data-edit="${it.id}" title="تعديل">✏️</button><button class="ico rm" data-rm="${it.id}" title="حذف">🗑️</button></div>
  </article></div>`}).join('')+'</div>'+pager(total);
 $('#content').innerHTML=h;
}
const render=()=>{
 if(!['all','fav','trash'].includes(active)&&!S.cats.some(c=>c.id===active))active='all';
 renderNav();renderList();renderTips();renderBn();$('#sbox').classList.toggle('has',!!q);$('#dmg').hidden=damaged===null;ADM.bar();
};

/* events */
function deleteCat(id){
 const c=catOf(id),kids=subsOf(id),all=[id,...kids.map(k=>k.id)];
 const own=S.items.filter(i=>i.cat===id).length,tot=S.items.filter(i=>all.includes(i.cat)).length;
 let keep=false;
 if(kids.length){
  if(!confirm(`“${c.name}” يحتوي ${kids.length} تصنيفًا فرعيًا.\nموافق = حذف الكل (${tot} سجل تُنقل إلى المحذوفات).\nإلغاء = خيار آخر.`)){
   if(!confirm(`الإبقاء على التصنيفات الفرعية ونقلها إلى المستوى الرئيسي، وحذف “${c.name}”${own?` ونقل ${own} سجل مباشر إلى المحذوفات`:''} فقط؟`))return;
   keep=true;
  }
 }else if(!confirm(`حذف تصنيف “${c.name}”${own?` ونقل ${own} سجل إلى المحذوفات`:''}؟`))return;
 sync();if(!S.cats.some(x=>x.id===id)){render();return}
 ADM.snap('قبل حذف تصنيف');
 const kill=new Set(keep?[id]:all);
 if(keep)subsOf(id).forEach(k=>delete k.parent);
 const n=S.items.filter(i=>kill.has(i.cat)).length;
 S.items.filter(i=>kill.has(i.cat)).forEach(trashItem);
 S.cats=S.cats.filter(x=>!kill.has(x.id));
 const ok=save();render();if(ok)toast(n?'حُذف التصنيف ونُقلت سجلاته إلى المحذوفات':'تم حذف التصنيف');
}
function shareItem(it){
 const text=[it.name,catPath(catOf(it.cat)),...(it.phones||[]),it.area,it.addr,it.fb,it.note].filter(Boolean).join('\n');
 if(navigator.share)navigator.share({title:it.name,text}).catch(()=>{});
 else(navigator.clipboard?navigator.clipboard.writeText(text):Promise.reject()).then(()=>toast('نُسخت بيانات السجل'),()=>toast('تعذّر النسخ',null,true));
}
$('#nav').onclick=e=>{
 const d=e.target.closest('[data-del]');
 if(d){e.stopPropagation();deleteCat(d.dataset.del);return}
 const ed=e.target.closest('[data-edcat]');
 if(ed){e.stopPropagation();document.body.classList.remove('open');openCat('',ed.dataset.edcat);return}
 const ch=e.target.closest('[data-chev]');
 if(ch){const id=ch.dataset.chev;P.open=P.open.includes(id)?P.open.filter(x=>x!==id):[...P.open,id];saveP();render();return}
 const b=e.target.closest('.nav-i');if(!b)return;
 active=b.dataset.id;openTree(active);page=1;q='';$('#q').value='';document.body.classList.remove('open');render();$('#content').scrollTop=0;
};
$('#content').onclick=e=>{
 if(ADM.selMode){const cd=e.target.closest('.card');if(cd){e.preventDefault();ADM.toggle(cd.dataset.id);return}}
 const gb=e.target.closest('[data-gal]');if(gb){openGal(gb.dataset.gal);return}
 const im=e.target.closest('.av img');
 if(im){const cd=im.closest('.card');$('#lbImg').src=im.src;$('#lbName').textContent=cd.querySelector('h3').textContent;$('#lbJob').textContent=cd.querySelector('.job')?.textContent||'';$('#dPic').showModal();return}
 // الضغط على اتصال أو واتساب أو الرقم يسجّل «آخر تواصل»
 const lk=e.target.closest('a.call,a.wa,a.row.ph,a.swb,a.pcall,a.pwa');
 if(lk){const id=lk.closest('[data-id]')?.dataset.id;if(id){sync();const it=S.items.find(i=>i.id===id);if(it){it.last=Date.now();it.cnt=(it.cnt||0)+1;if(save())setTimeout(render,700)}}return}
 const t=e.target.closest('button');if(!t)return;
 const D=t.dataset;
 if(D.pg){page=+D.pg;render();$('#content').scrollTop=0}
 else if(D.restore)restoreItem(D.restore)
 else if(D.purge)purgeItem(D.purge)
 else if(D.empty!==undefined)emptyTrash()
 else if(D.cat){active=D.cat;openTree(D.cat);page=1;render();$('#content').scrollTop=0}
 else if(D.addsub)openCat(D.addsub)
 else if(D.editcat)openCat('',D.editcat)
 else if(D.pin)togglePin(D.pin)
 else if(D.onlyclear!==undefined){ADM.only=null;ADM.sel.clear();ADM.selMode=false;render()}
 else if(D.seltog!==undefined){ADM.selMode=!ADM.selMode;if(!ADM.selMode)ADM.sel.clear();render()}
 else if(D.ftog!==undefined){filtOpen=!filtOpen;render()}
 else if(D.clearf!==undefined){areaF='';rateF=0;page=1;render()}
 else if(D.add!==undefined)openItem();
 else if(D.fav){sync();const it=S.items.find(i=>i.id===D.fav);if(it){it.fav=it.fav?0:1;save()}render()}
 else if(D.rate){sync();const it=S.items.find(i=>i.id===D.id);if(it){const n=+D.rate;it.rate=it.rate===n?0:n;save()}render()}
 else if(D.share){const it=S.items.find(i=>i.id===D.share);if(it)shareItem(it)}
 else if(D.more)openAct(D.more)
 else if(D.edit)openItem(D.edit);
 else if(D.rm){sync();const it=S.items.find(i=>i.id===D.rm);if(!it){render();return}trashItem(it);const ok=save();render();if(ok)toast('نُقل إلى المحذوفات',()=>restoreItem(it.id))}
};
let tm;$('#q').oninput=e=>{clearTimeout(tm);tm=setTimeout(()=>{q=e.target.value;page=1;render()},60)};
{const SR=window.SpeechRecognition||window.webkitSpeechRecognition,mic=$('#mic');
if(SR){mic.hidden=false;let rec=null;
 mic.onclick=()=>{if(rec){rec.stop();return}
  const r=new SR();r.lang='ar-EG';r.interimResults=false;r.maxAlternatives=1;rec=r;
  r.onstart=()=>mic.classList.add('on');
  r.onend=()=>{rec=null;mic.classList.remove('on')};
  r.onerror=e=>{if(e.error==='not-allowed'||e.error==='service-not-allowed')toast('اسمح باستخدام الميكروفون من إعدادات المتصفح',0,1);else if(e.error==='network')toast('البحث الصوتي يحتاج اتصالًا بالإنترنت',0,1)};
  r.onresult=e=>{const t=e.results[0][0].transcript.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[.،]+$/,'').trim().slice(0,60);if(!t)return;$('#q').value=t;q=t;page=1;render()};
  try{r.start()}catch{rec=null}}}}
$('#clr').onclick=()=>{q='';page=1;$('#q').value='';render();$('#q').focus()};
document.addEventListener('keydown',e=>{if(e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){e.preventDefault();$('#q').focus()}});
$('#burger').onclick=()=>document.body.classList.add('open');
$('#shade').onclick=()=>document.body.classList.remove('open');
$('#lbImg').onclick=()=>$('#dPic').close();
document.querySelectorAll('dialog').forEach(d=>{d.addEventListener('click',e=>{if((e.target===d&&!d.hasAttribute('data-dirty'))||e.target.hasAttribute('data-close'))d.close()})});

/* item dialog */
function openItem(id){
 sync();const it=id?S.items.find(i=>i.id===id):{};
 if(!it){render();return}
 editId=id||null;
 if(!S.cats.length){toast('أضف تصنيفًا أولًا');openCat();return}
 $('#tItem').textContent=id?'تعديل السجل':'إضافة جديدة';
 fillCats();
 $('#iCat').value=it.cat||(S.cats.some(c=>c.id===active)?active:topCats()[0].id);
 $('#iName').value=it.name||'';drawPhones(it.phones||[]);$('#iArea').value=it.area||'';fillAreas();formRate=it.rate||0;drawStars();$('#iAddr').value=it.addr||'';$('#iFb').value=it.fb||'';$('#iNote').value=it.note||'';checkDup();tmpImg=undefined;drawPic();tmpGal=editId?galOf(editId):[];galDirty=false;drawGal();
 $('#dItem').removeAttribute('data-dirty');$('#dItem').showModal();$('#iName').focus();
}
// قائمة التصنيف مجمّعة: كل تصنيف رئيسي له فروعه تحته
function fillCats(){
 const o=c=>`<option value="${c.id}">${esc(c.icon)} ${esc(c.name)}</option>`;
 $('#iCat').innerHTML=topCats().map(c=>{const s=subsOf(c.id);return s.length?`<optgroup label="${esc(c.icon+' '+c.name)}"><option value="${c.id}">${esc(c.icon)} ${esc(c.name)} (عام)</option>${s.map(o).join('')}</optgroup>`:o(c)}).join('');
}
const formErr=m=>{const er=$('#iErr');er.innerHTML=`<span>⚠️ ${m}</span>`;er.hidden=false};
const areaList=()=>[...new Set(S.items.map(i=>i.area).filter(Boolean))];
const fillAreas=()=>{$('#areaList').innerHTML=areaList().sort((a,b)=>a.localeCompare(b,'ar')).map(a=>`<option value="${esc(a)}">`).join('')};
// المنطقة: تُوحَّد مع المسجّلة سابقًا (المعادي/المعاديّ) وتُقترح المتشابهة، منعًا للتكرار
function areaVal(){
 const a=$('#iArea').value.trim().slice(0,40);if(!a)return '';
 const all=areaList(),ex=all.find(x=>ckey(x)===ckey(a));if(ex)return ex;
 const sm=all.find(x=>similar(x,a));
 if(sm&&confirm(`يوجد اسم منطقة مشابه: “${sm}”.\nموافق = استخدامه، إلغاء = إبقاء “${a}”.`))return sm;
 return a;
}
function drawStars(){$('#iStars').innerHTML=[1,2,3,4,5].map(n=>`<button type="button" class="st ${n<=formRate?'on':''}" data-fr="${n}" aria-label="${n} من 5">★</button>`).join('')+(formRate?'<button type="button" class="sbtn" data-fr="0">مسح</button>':'')}
$('#iStars').onclick=e=>{const b=e.target.closest('[data-fr]');if(!b)return;const n=+b.dataset.fr;formRate=formRate===n?0:n;drawStars()};
$('#content').addEventListener('change',e=>{
 if(e.target.id==='areaSel'){areaF=e.target.value;page=1;render()}
 else if(e.target.id==='rateSel'){rateF=+e.target.value;page=1;render()}
});
$('#addItem').onclick=()=>openItem();
$('#newCatIn').onclick=()=>{const c=catOf($('#iCat').value);openCat(c.parent||c.id)};
$('#fItem').onsubmit=e=>{
 sync();
 if(editId&&!S.items.some(i=>i.id===editId)){
  e.preventDefault();if(tmpImg===undefined)tmpImg=IMG.get(editId);galDirty=tmpGal.length>0;editId=null;$('#tItem').textContent='إضافة جديدة';render();
  formErr('حُذف هذا السجل من تبويب آخر. اضغط «حفظ» مرة أخرى لإضافته كسجل جديد.');return}
 if(!S.cats.some(c=>c.id===$('#iCat').value)){
  e.preventDefault();fillCats();render();formErr('حُذف التصنيف المختار من تبويب آخر. راجع التصنيف ثم احفظ.');return}
 if(!$('#iName').value.trim()){e.preventDefault();formErr('اكتب اسمًا للسجل');$('#iName').focus();return}
 if($('#iFb').value.trim()&&!fbUrl($('#iFb').value)){e.preventDefault();formErr('الرابط لازم يكون صفحة فيسبوك (facebook.com أو fb.com)');$('#iFb').focus();return}
 const d=checkDup();if(d){e.preventDefault();shakeErr(d);return}
 const v={name:$('#iName').value.trim(),cat:$('#iCat').value,phones:uniqPh(readPhones()),area:areaVal(),rate:formRate,addr:$('#iAddr').value.trim(),fb:fbUrl($('#iFb').value),note:$('#iNote').value.trim()};
 const sid=editId||uid();
 if(editId)Object.assign(S.items.find(i=>i.id===editId),v);
 else S.items.unshift({...v,id:sid,fav:0});
 if(!save()){e.preventDefault();render();return}
 toast(editId?'تم تحديث السجل':'تمت الإضافة');
 if(tmpImg!==undefined){if(tmpImg){IMG.set(sid,tmpImg);idb.put(sid,tmpImg)}else{IMG.delete(sid);idb.del(sid)}}
 if(galDirty)setGal(sid,tmpGal);
 active=v.cat;openTree(v.cat);page=1;q='';$('#q').value='';render();
};

/* duplicate guard + job autocomplete */
const nk=s=>norm(s).replace(/\s+/g,' ').trim();
// الرقم كاملًا بصيغة دولية موحدة: 010… و+2010… و002010… رقم واحد
const phKey=v=>{
 const s=lat(v).replace(/[^\d+]/g,''),cc=P.cc;let d=s.replace(/\+/g,'');
 if(d.length<6)return '';
 if(!s.startsWith('+')){
  if(d.startsWith('00'))d=d.slice(2);
  else if(d[0]==='0')return cc+d.slice(1);
  else if(!(d.startsWith(cc)&&d.length>=cc.length+8))return cc+d;
 }
 return d.startsWith(cc+'0')?cc+d.slice(cc.length+1):d;
};
/* أرقام متعددة للسجل الواحد */
const PH_MAX=8;
const phInputs=()=>[...document.querySelectorAll('#phones .ph-in')];
const readPhones=()=>phInputs().map(i=>lat(i.value.trim())).filter(Boolean);
const uniqPh=a=>{const s=new Set();return a.filter(p=>{const k=phKey(p)||p;if(s.has(k))return false;s.add(k);return true}).slice(0,PH_MAX)};
function phRow(v=''){const d=document.createElement('div');d.className='phr';d.innerHTML=`<input class="ph-in" type="tel" inputmode="tel" dir="ltr" maxlength="30" placeholder="01xxxxxxxxx" aria-label="رقم الهاتف" value="${esc(v)}"><button type="button" class="x phx" aria-label="حذف الرقم">✕</button>`;return d}
function syncPh(){$('#addPh').hidden=phInputs().length>=PH_MAX}
function drawPhones(list){const b=$('#phones');b.innerHTML='';(list.length?list:['']).forEach(v=>b.appendChild(phRow(v)));syncPh()}
$('#addPh').onclick=()=>{const r=phRow();$('#phones').appendChild(r);syncPh();r.querySelector('input').focus()};
$('#phones').addEventListener('click',e=>{const b=e.target.closest('.phx');if(!b)return;const row=b.parentElement;if($('#phones').children.length>1)row.remove();else row.querySelector('input').value='';syncPh();checkDup()});
function dup(){
 const name=nk($('#iName').value),ins=phInputs(),pk=ins.map(i=>phKey(i.value));
 for(const it of S.items){
  if(it.id===editId)continue;
  if(name&&nk(it.name)===name)return{f:$('#iName'),it,msg:'هذا الاسم مسجّل بالفعل'};
  const k=pk.findIndex(x=>x&&(it.phones||[]).some(p=>phKey(p)===x));
  if(k>-1)return{f:ins[k],it,msg:'هذا الرقم مسجّل بالفعل'};
 }
 return null;
}
function checkDup(){
 const d=dup(),er=$('#iErr');
 $('#iName').classList.toggle('bad',d?.f===$('#iName'));phInputs().forEach(i=>i.classList.toggle('bad',d?.f===i));
 if(d){const c=catOf(d.it.cat);er.innerHTML=`<span>⚠️ ${d.msg}: <b>${esc(d.it.name)}</b> (${esc(c.icon)} ${esc(c.name)})</span><button type="button" data-goto="${esc(d.it.id)}">فتح السجل</button>`}
 er.hidden=!d;return d;
}
function shakeErr(d){const e=$('#iErr');e.style.animation='none';void e.offsetWidth;e.style.animation='';d.f.focus()}
$('#iName').addEventListener('input',checkDup);$('#phones').addEventListener('input',checkDup);
$('#iErr').onclick=e=>{const b=e.target.closest('[data-goto]');if(b){const id=b.dataset.goto;$('#dItem').close();openItem(id)}};

// مفتاح موحّد لمقارنة أسماء التصنيفات: بلا تشكيل ولا «ال» ولا مسافات
const ckey=s=>nk(s).replace(/(^|\s)ال/g,'$1').replace(/\s+/g,'');
// متشابهان بفارق حرف أو حرفين (لا متطابقان): سبّاك/سباكة، كهربائي/كهربجي
// جذر مبسّط: يحذف اللواحق الشائعة (ة/ي/ين/ون/ات) فيتطابق سباك/سباكة/سباكين
const stem=k=>{for(const f of['ين','ون','ات','ي','ه'])if(k.length-f.length>=3&&k.endsWith(f))return k.slice(0,-f.length);return k};
// مرادفات مهن شائعة لا يلتقطها فارق الحروف
const SYN=new Map();
[['سباك','سباكة','مواسيرجي','فني سباكة'],['كهربائي','كهرباء','كهربجي','فني كهرباء'],['نقاش','دهان','نقاشة','دهانات'],['نجار','نجارة'],['حداد','حدادة'],
 ['ميكانيكي','ميكانيكا','ميكانيكي سيارات'],['تكييف','مكيفات','فني تكييف','مكيف'],['مبيض','محارة','مبيض محارة','محار'],['ألومنيوم','المونيوم','ألوميتال'],
 ['منجد','تنجيد'],['سمكري','سمكرة'],['دش','ستلايت','فني دش'],['غسالات','فني غسالات','صيانة غسالات']].forEach((g,i)=>{SYNG[i]=g.map(w=>dia(norm(w)));g.forEach(w=>SYN.set(ckey(w),i))});
function similar(a,b){
 const x=ckey(a),y=ckey(b),n=Math.min(x.length,y.length),m=Math.max(x.length,y.length);
 if(x===y)return false;
 if(SYN.has(x)&&SYN.get(x)===SYN.get(y))return true;
 if(n>=3&&stem(x)===stem(y))return true;
 return n>=4&&lev(x,y)<=(m>=8?2:1);
}
// أقرب تصنيفات لاسم يُكتب الآن في كل المستويات (تطابق/تشابه/احتواء)
function catMatches(name,skipId){
 const k=ckey(name);if(k.length<2)return[];
 return catsSorted().filter(c=>c.id!==skipId&&(ckey(c.name)===k||similar(c.name,name)||(k.length>=3&&(ckey(c.name).includes(k)||k.includes(ckey(c.name))&&ckey(c.name).length>=3)))).slice(0,3);
}

/* picture picker */
function drawPic(){
 const src=tmpImg!==undefined?tmpImg:(editId&&IMG.get(editId))||null;
 $('#picPrev').innerHTML=src?`<img src="${src}" alt="">`:'📷';$('#picRm').hidden=!src;
}
$('#picBtn').onclick=()=>$('#picFile').click();
$('#picPrev').onclick=()=>$('#picFile').click();
$('#picRm').onclick=()=>{tmpImg=null;drawPic()};
$('#picFile').onchange=e=>{
 const f=e.target.files[0];e.target.value='';
 if(!f||!/^image\//.test(f.type)||f.size>15e6){f&&toast('اختر ملف صورة أصغر من 15MB');return}
 const fr=new FileReader();
 fr.onerror=()=>toast('تعذّر قراءة الصورة');
 fr.onload=()=>{
  const im=new Image();im.onerror=()=>toast('تعذّر قراءة الصورة');
  im.onload=()=>{
   const n=480,c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d'),m=Math.min(im.width,im.height);
   x.fillStyle='#fff';x.fillRect(0,0,n,n);x.drawImage(im,(im.width-m)/2,(im.height-m)/2,m,m,0,0,n,n);
   tmpImg=c.toDataURL('image/jpeg',.8);drawPic();$('#dItem').setAttribute('data-dirty','');
  };
  im.src=fr.result;
 };
 fr.readAsDataURL(f);
};

/* category dialog */
/* extra photos gallery (menu, previous work…) */
function drawGal(){
 $('#galGrid').innerHTML=tmpGal.map((v,n)=>`<div class="gt"><img src="${v}" alt=""><button type="button" data-gdel="${n}" aria-label="حذف الصورة">✕</button></div>`).join('');
 $('#galAdd').hidden=tmpGal.length>=MAXG;$('#galN').textContent=tmpGal.length?`(${tmpGal.length}/${MAXG})`:'';
}
const shrink=f=>new Promise((ok,no)=>{const fr=new FileReader();fr.onerror=no;fr.onload=()=>{const im=new Image();im.onerror=no;im.onload=()=>{
 let sc=Math.min(1,1400/Math.max(im.width,im.height)),q=.78;
 for(let t=0;t<9;t++){const c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.width*sc));c.height=Math.max(1,Math.round(im.height*sc));const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);const u=c.toDataURL('image/jpeg',q);if(u.length<300000)return ok(u);if(q>.52)q-=.09;else sc*=.82}
 no()};im.src=fr.result};fr.readAsDataURL(f)});
$('#galAdd').onclick=()=>$('#galFile').click();
$('#galFile').onchange=async e=>{
 const fs=[...e.target.files];e.target.value='';let bad=0;
 for(const f of fs){
  if(tmpGal.length>=MAXG){toast('الحد الأقصى '+MAXG+' صور لكل سجل');break}
  if(!/^image\//.test(f.type)||f.size>25e6){bad++;continue}
  try{tmpGal.push(await shrink(f));galDirty=true;drawGal();$('#dItem').setAttribute('data-dirty','')}catch(_){bad++}
 }
 if(bad)toast('تعذّرت إضافة '+bad+' صورة');
};
$('#galGrid').onclick=e=>{const b=e.target.closest('[data-gdel]');if(b){tmpGal.splice(+b.dataset.gdel,1);galDirty=true;drawGal();$('#dItem').setAttribute('data-dirty','')}};
let gList=[],gI=0;
function showG(){
 if(!gList.length)return;gI=(gI+gList.length)%gList.length;
 $('#gImg').src=gList[gI];$('#gCnt').textContent=(gI+1)+' / '+gList.length;
 $('#gDots').innerHTML=gList.map((_,n)=>`<i class="${n===gI?'on':''}"></i>`).join('');
}
function openGal(id){
 gList=galOf(id);if(!gList.length)return;
 const it=S.items.find(i=>i.id===id)||S.trash.find(i=>i.id===id);
 $('#gName').textContent=it?it.name:'';gI=0;showG();$('#dGal').showModal();
}
$('#gPrev').onclick=()=>{gI--;showG()};$('#gNext').onclick=()=>{gI++;showG()};
$('#gImg').onclick=()=>{gI++;showG()};
$('#dGal').addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){gI++;showG()}else if(e.key==='ArrowRight'){gI--;showG()}});
{let tx=null;const g=$('#dGal');
 g.addEventListener('touchstart',e=>{tx=e.touches[0].clientX},{passive:true});
 g.addEventListener('touchend',e=>{if(tx===null)return;const d=e.changedTouches[0].clientX-tx;tx=null;if(Math.abs(d)>50){gI+=d<0?1:-1;showG()}},{passive:true})}
function drawColors(){$('#cCols').innerHTML=COLORS.map(c=>`<button type="button" style="--c:${c}" class="${c===pickColor?'on':''}" data-col="${c}" aria-label="لون"></button>`).join('')}
const syncColW=()=>{$('#cColW').hidden=!!$('#cPar').value};
function openCat(par='',edit=''){
 if(typeof par!=='string')par='';
 const c=edit?S.cats.find(x=>x.id===edit):null;
 editCatId=c?c.id:null;
 pickEmoji=c?c.icon:EMOJIS[0];pickColor=c?c.color:COLORS[topCats().length%COLORS.length];
 $('#tCat').textContent=c?'تعديل التصنيف':'تصنيف جديد';$('#cSave').textContent=c?'حفظ التعديل':'إضافة التصنيف';
 $('#cName').value=c?c.name:'';drawEmojis();drawColors();
 // تصنيف له فروع يبقى رئيسيًا (مستويان فقط)
 const opts=c&&subsOf(c.id).length?[]:topCats().filter(x=>!c||x.id!==c.id);
 $('#cPar').innerHTML='<option value="">— تصنيف رئيسي —</option>'+opts.map(x=>`<option value="${x.id}">${esc(x.icon)} ${esc(x.name)}</option>`).join('');
 $('#cPar').value=c?(c.parent||''):(opts.some(x=>x.id===par)?par:'');
 drawSug();syncColW();$('#dCat').removeAttribute('data-dirty');$('#dCat').showModal();$('#cName').focus();
}
function drawEmojis(){
 $('#emojis').innerHTML=EMOJIS.map(e=>`<button type="button" class="${e===pickEmoji?'on':''}" data-e="${e}">${e}</button>`).join('');
}
$('#emojis').onclick=e=>{const b=e.target.closest('[data-e]');if(b){pickEmoji=b.dataset.e;drawEmojis()}};
$('#cCols').onclick=e=>{const b=e.target.closest('[data-col]');if(b){pickColor=b.dataset.col;drawColors()}};
$('#cPar').onchange=syncColW;
$('#addCat').onclick=()=>openCat();
$('#fCat').onsubmit=e=>{
 const name=$('#cName').value.trim();
 if(!name){e.preventDefault();toast('اكتب اسم التصنيف',null,true);return}
 sync();
 const pv=$('#cPar').value,pc=pv&&S.cats.find(c=>c.id===pv&&!c.parent),par=pc?pc.id:'';
 if(editCatId){
  const c=S.cats.find(x=>x.id===editCatId);
  if(!c){e.preventDefault();toast('حُذف هذا التصنيف من تبويب آخر',null,true);render();return}
  if(par&&(par===c.id||subsOf(c.id).length)){e.preventDefault();toast('لا يمكن جعل تصنيف له فروع تصنيفًا فرعيًا',null,true);return}
  const dc=S.cats.find(x=>x.id!==c.id&&(x.parent||'')===par&&ckey(x.name)===ckey(name));
  if(dc){e.preventDefault();toast(`يوجد تصنيف بنفس الاسم: “${dc.name}”. لدمجهما استخدم «تنظيم التصنيفات» من الإعدادات`,null,true);return}
  const sm=S.cats.find(x=>x.id!==c.id&&x.id!==c.parent&&x.parent!==c.id&&(ckey(x.name)===ckey(name)||similar(x.name,name)));
  if(sm&&!confirm(`يوجد تصنيف مشابه: “${catPath(sm)}”.\nموافق = متابعة الحفظ بهذا الاسم.\nإلغاء = تعديل الاسم (أو ادمجهما من «تنظيم التصنيفات»).`)){e.preventDefault();return}
  c.name=name.slice(0,30);c.icon=pickEmoji;
  if(par)c.parent=par;else delete c.parent;
  c.color=pc?pc.color:pickColor;
  subsOf(c.id).forEach(k=>{k.color=c.color});
  S.trash.forEach(t=>{if(t.cat===c.id){t.cn=c.name;t.ci=c.icon;t.cc=c.color}});
  if(!save()){e.preventDefault();render();return}
  toast('تم تعديل التصنيف');openTree(c.id);render();return;
 }
 let ex=S.cats.find(c=>(c.parent||'')===par&&ckey(c.name)===ckey(name));
 if(!ex){const sm=S.cats.find(c=>c.id!==par&&(ckey(c.name)===ckey(name)||similar(c.name,name)));if(sm&&confirm(`يوجد تصنيف مشابه: “${catPath(sm)}”.\nموافق = استخدامه بدل إنشاء تصنيف مكرر.\nإلغاء = إنشاء “${name}” كتصنيف مستقل.`))ex=sm}
 const c=ex||{id:uid(),name,icon:pickEmoji,color:pc?pc.color:pickColor,...(par?{parent:par}:{})};
 if(!ex){
  if(S.cats.length>=200){e.preventDefault();toast('وصلت للحد الأقصى للتصنيفات (200)',null,true);return}
  S.cats.push(c);if(!save()){e.preventDefault();render();return}
 }
 toast(ex?'هذا التصنيف موجود بالفعل':'تمت إضافة التصنيف');
 afterCat(c);
};
function afterCat(c){
 if($('#dItem').open){fillCats();$('#iCat').value=c.id;openTree(c.id);render()}
 else{active=c.id;openTree(c.id);q='';$('#q').value='';render()}
}
// اقتراحات حية أثناء كتابة اسم التصنيف
function drawSug(){
 const box=$('#cSug'),v=$('#cName').value.trim(),m=v?catMatches(v,editCatId):[];
 box.hidden=!m.length;
 box.innerHTML=m.length?'<small>تصنيفات قريبة موجودة، هل تقصد أحدها؟</small>'+m.map(c=>`<div class="sg"><span>${esc(c.icon)} ${esc(catPath(c))}</span>${editCatId?'':`<button type="button" class="sbtn" data-use="${c.id}">استخدمه</button>`}</div>`).join(''):'';
}
$('#cName').addEventListener('input',drawSug);
$('#cSug').addEventListener('click',e=>{
 const b=e.target.closest('[data-use]');if(!b)return;
 const c=S.cats.find(x=>x.id===b.dataset.use);if(!c)return;
 $('#dCat').close();toast('تم اختيار التصنيف الموجود');afterCat(c);
});

/* backup */
function download(name,text,type='application/json'){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
async function gz(text){return new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()}
async function gunzip(buf){
 const rd=new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(),parts=[];let n=0;
 for(;;){const{done,value}=await rd.read();if(done)break;n+=value.length;if(n>2e8){rd.cancel();throw new Error('big')}parts.push(value)}
 return new TextDecoder().decode(await new Blob(parts).arrayBuffer());
}
// نسخة مضغوطة gzip إن دعمها المتصفح (أصغر بكثير)، وإلا JSON عادي
async function backupFile(name){
 const j=JSON.stringify(exportData());
 if(window.CompressionStream){try{return{name:name+'.json.gz',data:await gz(j),type:'application/gzip'}}catch(e){}}
 return{name:name+'.json',data:j,type:'application/json'};
}
$('#exp').onclick=async()=>{
 const f=await backupFile('dalili-backup');download(f.name,f.data,f.type);
 P.lb=Date.now();saveP();render();
 toast(`تم تصدير النسخة الاحتياطية (${Math.max(1,Math.round((f.data.byteLength??f.data.length)/1024))} KB)`);
};
$('#imp').onclick=()=>$('#file').click();
$('#file').onchange=e=>{
 const f=e.target.files[0];if(!f)return;const r=new FileReader();
 r.onload=async()=>{try{
  const u=new Uint8Array(r.result),raw=JSON.parse(u[0]===0x1f&&u[1]===0x8b?await gunzip(r.result):new TextDecoder().decode(u)),d=clean(raw);
  if(ADM.importFlow){ADM.importFlow(d,raw);return}
  sync();const cur=S.items.length,curC=S.cats.length;
  if(!confirm(`سيتم استبدال ${cur} سجل و${curC} تصنيف حاليًا بـ${d.items.length} سجل و${d.cats.length} تصنيف من الملف.\n\nستُنزَّل أولًا نسخة من بياناتك الحالية. متابعة؟`))return;
  if(cur||curC){const b=await backupFile('dalili-before-import');download(b.name,b.data,b.type)}
  const ok=replaceAll(d);if(ok){active='all';page=1;setImgs(raw.imgs)}render();if(ok)toast('تم الاستيراد')}
  catch(_){toast('الملف غير صالح')}};
 r.readAsArrayBuffer(f);e.target.value='';
};
function toast(m,undo,fail,inDlg,label){document.querySelectorAll('.toast').forEach(t=>t.remove());const t=document.createElement('div'),ms=undo?5500:fail?7000:2400;t.className=fail?'toast fail':'toast';t.textContent=m;
 t.setAttribute('role',fail?'alert':'status');
 if(fail){t.style.animationDuration=ms+'ms'}
 if(undo){t.classList.add('act');t.style.animationDuration='5.5s';const b=document.createElement('button');b.textContent=label||'تراجع';b.onclick=()=>{t.remove();undo()};t.appendChild(b)}
 // رسالة الفشل تظهر داخل النافذة المفتوحة حتى لا تختفي خلفها
 (((fail||inDlg)&&[...document.querySelectorAll('dialog[open]')].pop())||document.body).appendChild(t);setTimeout(()=>t.remove(),ms)}

/* آخر تواصل · جهات الاتصال · تنظيم التصنيفات */
function ago(t){
 const m=Math.floor((Date.now()-t)/6e4);if(m<1)return 'الآن';if(m<60)return `منذ ${m} دقيقة`;
 const h=Math.floor(m/60);if(h<24)return h===1?'منذ ساعة':h===2?'منذ ساعتين':`منذ ${h} ساعات`;
 const d=Math.floor(h/24);if(d<30)return d===1?'أمس':d===2?'منذ يومين':d<=10?`منذ ${d} أيام`:`منذ ${d} يومًا`;
 const mo=Math.floor(d/30);if(mo<12)return mo===1?'منذ شهر':mo===2?'منذ شهرين':mo<=10?`منذ ${mo} أشهر`:`منذ ${mo} شهرًا`;
 return 'منذ أكثر من سنة';
}
const vq=s=>String(s||'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\;');
const vcf=items=>items.map(it=>{const c=catOf(it.cat);return['BEGIN:VCARD','VERSION:3.0',`FN:${vq(it.name)}`,`N:${vq(it.name)};;;;`,...(it.phones||[]).map(p=>`TEL;TYPE=CELL:${p.replace(/[^\d+]/g,'')}`),c.name?`ORG:${vq(catPath(c).replace(' › ',' - '))}`:'',(it.addr||it.area)?`ADR;TYPE=WORK:;;${vq(it.addr)};${vq(it.area)};;;`:'',it.note?`NOTE:${vq(it.note)}`:'','END:VCARD'].filter(Boolean).join('\r\n')}).join('\r\n')+'\r\n';

let orgGroups=[];
// مهن نصية قديمة: تُجمَّع بحسب التصنيف الرئيسي، وتُدمج المتشابهة (سبّاك/سباك/السباك)
function jobGroups(){
 const by=new Map();
 S.items.forEach(i=>{
  if(!i.job)return;const c=S.cats.find(x=>x.id===i.cat);if(!c)return;
  const top=c.parent||c.id,k=top+'|'+i.job,o=by.get(k)||{top,job:i.job,ids:[]};o.ids.push(i.id);by.set(k,o);
 });
 const gs=[];
 [...by.values()].sort((a,b)=>b.ids.length-a.ids.length).forEach(o=>{
  const g=gs.find(g=>g.top===o.top&&(ckey(g.name)===ckey(o.job)||similar(g.name,o.job)));
  if(g){g.ids.push(...o.ids);g.vars.add(o.job)}else gs.push({top:o.top,name:o.job,ids:[...o.ids],vars:new Set([o.job])});
 });
 return gs;
}
function similarPairs(){
 const o=[],L=catsSorted();
 for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){
  const a=L[i],b=L[j];
  if(a.parent===b.id||b.parent===a.id)continue;
  if(ckey(a.name)===ckey(b.name)||similar(a.name,b.name))o.push([a,b]);
 }
 return o;
}
function mergeCats(fromId,intoId){
 sync();
 const f=S.cats.find(c=>c.id===fromId),t=S.cats.find(c=>c.id===intoId);
 if(!f||!t||f===t){toast('اختر تصنيفين مختلفين',null,false,true);return false}
 if(t.parent===f.id){toast('لا يمكن دمج تصنيف في أحد فروعه',null,false,true);return false}
 ADM.snap('قبل دمج التصنيفات');
 const kids=subsOf(f.id);
 if(kids.length&&t.parent){toast('لا يمكن دمج تصنيف له فروع داخل تصنيف فرعي',null,false,true);return false}
 S.items.forEach(i=>{if(i.cat===f.id)i.cat=t.id});
 S.trash.forEach(i=>{if(i.cat===f.id){i.cat=t.id;i.cn=t.name;i.ci=t.icon;i.cc=t.color}});
 kids.forEach(k=>{k.parent=t.id});
 S.cats=S.cats.filter(c=>c!==f);
 const ok=save();render();return ok;
}
function drawOrg(){
 orgGroups=jobGroups();const pairs=similarPairs();
 const opts=catsSorted().map(c=>`<option value="${c.id}">${esc(c.icon)} ${esc(catPath(c))}</option>`).join('');
 $('#orgBody').innerHTML=
 `<section class="sec"><h4>مهن نصية قديمة ← تصنيفات فرعية</h4><div class="sbox">${orgGroups.length?orgGroups.map((g,i)=>{const t=catOf(g.top);return `<div class="orow"><span>${esc(t.icon)} ${esc(t.name)} ›</span><input class="sin" data-gi="${i}" maxlength="30" value="${esc(g.name)}" aria-label="اسم التصنيف الفرعي"><small>${g.ids.length} سجل${g.vars.size>1?' · يُدمج: '+[...g.vars].map(esc).join('، '):''}</small></div>`}).join('')+'<div class="sbtns"><button type="button" class="sbtn" data-org="apply">تحويل الكل</button></div>':'<div class="srow"><small>لا توجد مهن نصية قديمة ✅</small></div>'}</div></section>
 <section class="sec"><h4>تصنيفات متشابهة قد تكون مكررة</h4><div class="sbox">${pairs.length?pairs.map(([a,b])=>`<div class="orow"><span>${esc(catPath(a))} ≈ ${esc(catPath(b))}</span><div class="sbtns" style="padding:0"><button type="button" class="sbtn" data-org="merge" data-from="${a.id}" data-into="${b.id}">دمج في «${esc(b.name)}»</button><button type="button" class="sbtn" data-org="merge" data-from="${b.id}" data-into="${a.id}">دمج في «${esc(a.name)}»</button></div></div>`).join(''):'<div class="srow"><small>لا توجد تصنيفات متشابهة ✅</small></div>'}</div></section>
 <section class="sec"><h4>دمج يدوي</h4><div class="sbox"><div class="orow"><select class="sin" id="mFrom" aria-label="التصنيف المراد دمجه">${opts}</select><span>←</span><select class="sin" id="mInto" aria-label="التصنيف الذي سيُدمج فيه">${opts}</select><button type="button" class="sbtn" data-org="manual">دمج</button><small>تنتقل كل السجلات والفروع إلى الثاني ويُحذف الأول.</small></div></div></section>`;
}
function openOrg(){drawOrg();if(!$('#dOrg').open)$('#dOrg').showModal()}
function applyJobs(){
 sync();
 const names=[...document.querySelectorAll('#orgBody [data-gi]')].map(i=>i.value.trim().slice(0,30));
 let made=0,moved=0,skip=0;
 orgGroups.forEach((g,gi)=>{
  const top=S.cats.find(c=>c.id===g.top&&!c.parent),nm=names[gi];if(!top)return;
  let target=null;
  if(nm&&ckey(nm)!==ckey(top.name)){
   let sub=S.cats.find(c=>c.parent===top.id&&(ckey(c.name)===ckey(nm)||similar(c.name,nm)));
   if(!sub){if(S.cats.length>=200){skip+=g.ids.length;return}sub={id:uid(),name:nm,icon:top.icon,color:top.color,parent:top.id};S.cats.push(sub);made++}
   target=sub.id;
  }
  g.ids.forEach(id=>{const it=S.items.find(x=>x.id===id);if(it&&it.job){if(target)it.cat=target;delete it.job;moved++}});
 });
 const ok=save();render();drawOrg();
 if(ok)toast(`حُوّل ${moved} سجل${made?` وأُنشئ ${made} تصنيف فرعي`:''}${skip?` · تعذّر ${skip} (حد التصنيفات)`:''}`,null,false,true);
}
function doMerge(f,t){
 const a=S.cats.find(c=>c.id===f),b=S.cats.find(c=>c.id===t);
 if(!a||!b||a===b){toast('اختر تصنيفين مختلفين',null,false,true);return}
 if(!confirm(`دمج “${catPath(a)}” في “${catPath(b)}”؟\nتنتقل كل السجلات ويُحذف “${a.name}”.`))return;
 const ok=mergeCats(f,t);drawOrg();if(ok)toast('تم الدمج',null,false,true);
}
$('#orgBody').addEventListener('click',e=>{
 const b=e.target.closest('[data-org]');if(!b)return;const a=b.dataset.org;
 if(a==='apply')applyJobs();
 else if(a==='merge')doMerge(b.dataset.from,b.dataset.into);
 else if(a==='manual')doMerge($('#mFrom').value,$('#mInto').value);
});

/* واجهة الهاتف: شريط سفلي، ورقة التصنيفات، قائمة الإجراءات، سحب البطاقات */
// لا تُغلق نافذة الإضافة أو التصنيف بالنقر على الخلفية بعد أن كتبت فيها شيئًا
['#dItem','#dCat'].forEach(id=>$(id).addEventListener('input',e=>e.currentTarget.setAttribute('data-dirty','')));
function renderBn(){
 document.querySelectorAll('#bnav [data-bn]').forEach(b=>{
  const k=b.dataset.bn,on=!q&&((k==='all'&&active==='all')||(k==='fav'&&active==='fav')||(k==='cats'&&!RES.includes(active)));
  b.classList.toggle('on',on);on?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current');
 });
}
{let ly=0;const c=$('#content'),bn=$('#bnav');c.addEventListener('scroll',()=>{const y=c.scrollTop,d=y-ly;if(Math.abs(d)<10)return;bn.classList.toggle('hide',d>0&&y>140);ly=y},{passive:true})}
$('#bnav').onclick=e=>{
 const b=e.target.closest('[data-bn]');if(!b)return;const k=b.dataset.bn;
 if(k==='all'||k==='fav'){active=k;page=1;q='';$('#q').value='';render();$('#content').scrollTop=0}
 else if(k==='add')openItem();
 else if(k==='cats')document.body.classList.add('open');
 else if(k==='set')$('#gear').click();
};
$('#addCat2').onclick=()=>{document.body.classList.remove('open');openCat()};
// سحب مقبض الورقة لأسفل يغلقها
(()=>{
 const a=document.querySelector('aside'),g=$('#grab');let y0=null,dy=0;
 g.addEventListener('touchstart',e=>{y0=e.touches[0].clientY;dy=0;a.style.transition='none'},{passive:true});
 g.addEventListener('touchmove',e=>{if(y0===null)return;dy=Math.max(0,e.touches[0].clientY-y0);a.style.transform=`translateY(${dy}px)`},{passive:true});
 const end=()=>{if(y0===null)return;a.style.transition='';a.style.transform='';if(dy>90)document.body.classList.remove('open');y0=null};
 g.addEventListener('touchend',end);g.addEventListener('touchcancel',end);
 g.addEventListener('click',()=>document.body.classList.remove('open'));
})();
function openAct(id){
 const it=S.items.find(i=>i.id===id);if(!it)return;
 $('#asBody').innerHTML=`<div class="ash"><b>${esc(it.name)}</b><small>${esc(catPath(catOf(it.cat)))}</small></div>
 <div class="asr" role="group" aria-label="التقييم">${[1,2,3,4,5].map(n=>`<button type="button" class="${n<=(it.rate||0)?'on':''}" data-ac="rate" data-n="${n}" data-id="${it.id}" aria-label="تقييم ${n} من 5">★</button>`).join('')}</div>
 <button type="button" data-ac="edit" data-id="${it.id}">✏️ تعديل</button>
 <button type="button" data-ac="fav" data-id="${it.id}">${it.fav?'★ إزالة من المفضلة':'☆ إضافة للمفضلة'}</button>
 <button type="button" data-ac="pin" data-id="${it.id}">${it.pin?'📌 إلغاء التثبيت من «الأهم»':'📌 تثبيت في «الأهم»'}</button>
 <button type="button" data-ac="share" data-id="${it.id}">📤 مشاركة</button>
 <button type="button" class="dg" data-ac="rm" data-id="${it.id}">🗑️ حذف</button>`;
 $('#dAct').showModal();
}
$('#asBody').onclick=e=>{
 const b=e.target.closest('[data-ac]');if(!b)return;const id=b.dataset.id,a=b.dataset.ac;$('#dAct').close();
 if(a==='edit')openItem(id);
 else if(a==='pin')togglePin(id)
 else if(a==='rate'){sync();const it=S.items.find(i=>i.id===id);if(it){const n=+b.dataset.n;it.rate=it.rate===n?0:n;save()}render()}
 else if(a==='share'){const it=S.items.find(i=>i.id===id);if(it)shareItem(it)}
 else if(a==='fav'){sync();const it=S.items.find(i=>i.id===id);if(it){it.fav=it.fav?0:1;save()}render()}
 else if(a==='rm'){sync();const it=S.items.find(i=>i.id===id);if(!it){render();return}trashItem(it);const ok=save();render();if(ok)toast('نُقل إلى المحذوفات',()=>restoreItem(it.id))}
};
// سحب البطاقة جانبًا يكشف اتصال وحذف (للمس فقط)
(()=>{
 let cd=null,x0=0,y0=0,base=0,dx=0,mode='',open=null,W=0;
 const move=(el,v,anim)=>{el.style.transition=anim?'transform .25s cubic-bezier(.2,.8,.2,1)':'none';el.style.transform=v?`translateX(${v}px)`:''};
 const root=$('#content');
 root.addEventListener('touchstart',e=>{
  if(ADM.selMode)return;
  const c=e.target.closest('.swp>.card');
  if(open&&c!==open){move(open,0,true);open=null}
  if(!c||e.touches.length!==1){cd=null;return}
  cd=c;x0=e.touches[0].clientX;y0=e.touches[0].clientY;mode='';dx=0;
  W=62*(c.previousElementSibling?.children.length||0);base=open===c?-W:0;
 },{passive:true});
 root.addEventListener('touchmove',e=>{
  if(!cd||!W)return;const t=e.touches[0],ax=t.clientX-x0,ay=t.clientY-y0;
  if(!mode){if(Math.abs(ax)>10&&Math.abs(ax)>Math.abs(ay)*1.4)mode='x';else if(Math.abs(ay)>10)mode='y';else return}
  if(mode!=='x')return;
  dx=Math.max(-W-14,Math.min(0,base+ax));move(cd,dx,false);
 },{passive:true});
 const end=()=>{if(!cd)return;if(mode==='x'){const o=dx<-W/2;move(cd,o?-W:0,true);open=o?cd:null}cd=null;mode=''};
 root.addEventListener('touchend',end);root.addEventListener('touchcancel',end);
})();

/* settings ui */
const SEG=(k,o)=>`<div class="seg" data-k="${k}">`+o.map(([v,l])=>`<button type="button" data-v="${v}" class="${P[k]===v?'on':''}">${l}</button>`).join('')+'</div>';
const ROW=(t,d,c)=>`<div class="srow"><div><b>${t}</b><small>${d}</small></div>${c}</div>`;
const ACCS=['#f5a524','#2dd4bf','#fb7185','#38bdf8','#a3e635','#a78bfa'];
function drawSet(){
 let kb='';try{kb=((localStorage.getItem(KEY)||'').length*2/1024).toFixed(1)}catch(e){}
 $('#setBody').innerHTML=`
 <section class="sec"><h4>التطبيق</h4><div class="sbox">
  ${installBox()}
  ${ROW('الإصدار','دليلي '+VER,'')}
  ${ROW('العمل بدون إنترنت',offlineReady?'جاهز: يفتح التطبيق حتى مع انقطاع الشبكة':canSW?'جارٍ التجهيز، أو تعذّر. أعد فتح الصفحة وأنت متصل':'يتطلب فتح التطبيق من رابط https',`<span>${offlineReady?'✅':'—'}</span>`)}
  ${ROW('حماية البيانات',persisted?'المتصفح لن يمسح بياناتك تلقائيًا لتوفير المساحة':'قد يمسح المتصفح البيانات عند ضيق المساحة. صدّر نسخة بانتظام',persisted?'<span>✅</span>':navigator.storage?.persist?'<button type="button" class="sbtn" data-act="keep">طلب الحماية</button>':'')}
 </div></section>
 <section class="sec"><h4>المظهر</h4><div class="sbox">
  ${ROW('السمة','فاتح أو داكن أو حسب جهازك',SEG('theme',[['light','☀️ فاتح'],['dark','🌙 داكن'],['auto','🖥️ تلقائي']]))}
  ${ROW('لون التمييز','يُطبَّق على الأزرار والبحث',`<div class="sw">${ACCS.map(c=>`<button type="button" style="--c:${c}" class="${P.accent===c?'on':''}" data-acc="${c}" aria-label="${c}"></button>`).join('')}</div>`)}
  ${ROW('حجم الخط','حجم محتوى البطاقات',SEG('fs',[['s','صغير'],['m','متوسط'],['l','كبير']]))}
  ${ROW('الحركات','تأثيرات الانتقال والظهور',`<button type="button" class="tog ${P.anim==='on'?'on':''}" data-tog role="switch" aria-checked="${P.anim==='on'}"></button>`)}
 </div></section>
 <section class="sec"><h4>العرض</h4><div class="sbox">
  ${ROW('شكل السجلات','بطاقات متجاورة أو قائمة طويلة',SEG('view',[['grid','▦ بطاقات'],['list','☰ قائمة'],['min','▤ مضغوط']]))}
  ${ROW('الترتيب','ترتيب السجلات خارج البحث',`<select class="sin" data-sel="sort">${[['new','الأحدث أولًا'],['old','الأقدم أولًا'],['name','الاسم (أ-ي)'],['job','التصنيف'],['rate','الأعلى تقييمًا'],['last','آخر تواصل']].map(([v,l])=>`<option value="${v}" ${P.sort===v?'selected':''}>${l}</option>`).join('')}</select>`)}
   ${ROW('عدد السجلات في الصفحة','يُقسَّم العرض إلى صفحات',`<select class="sin" data-sel="ps">${[12,24,48,96].map(v=>`<option value="${v}" ${P.ps===v?'selected':''}>${v}</option>`).join('')}</select>`)}
 </div></section>
 <section class="sec"><h4>التواصل</h4><div class="sbox">
  ${ROW('رمز الدولة للواتساب','مصر 20 · السعودية 966 · الإمارات 971',`<input class="sin" id="ccIn" dir="ltr" inputmode="numeric" maxlength="4" size="4" value="${esc(P.cc)}">`)}
 </div></section>
 <section class="sec"><h4>البيانات</h4><div class="sbox">
  <div class="stat"><div><b>${S.items.length}</b><small>سجل</small></div><div><b>${S.cats.length}</b><small>تصنيف</small></div><div><b>${S.trash.length}</b><small>محذوف</small></div><div><b>${kb}</b><small>KB مستخدمة</small></div></div>
  ${ROW('تذكير النسخ الاحتياطي',`آخر نسخة: ${P.lb?ago(P.lb):'لم تُحفظ بعد'} · تنبيه أسبوعي`,`<button type="button" class="tog ${P.remind?'on':''}" data-remind role="switch" aria-checked="${P.remind}"></button>`)}
  <div class="sbtns"><button type="button" class="sbtn" data-act="exp">⬇ تصدير نسخة</button><button type="button" class="sbtn" data-act="imp">⬆ استيراد نسخة</button><button type="button" class="sbtn" data-act="admin">🛡️ لوحة الإدارة</button><button type="button" class="sbtn" data-act="org">🧹 تنظيم التصنيفات</button><button type="button" class="sbtn" data-act="vcf">📇 تصدير جهات الاتصال</button></div>
  <div class="sbtns" style="padding-top:0"><button type="button" class="sbtn" data-act="reset">↺ استعادة البيانات التجريبية</button><button type="button" class="sbtn dng" data-act="wipe">🗑️ حذف كل البيانات</button></div>
 </div></section>`;
}
$('#gear').onclick=()=>{diag=null;drawSet();$('#dSet').showModal()};
$('#setBody').addEventListener('click',e=>{
 const t=e.target.closest('button');if(!t)return;
 const seg=t.closest('.seg');
 if(seg){P[seg.dataset.k]=t.dataset.v}
 else if(t.dataset.acc){P.accent=t.dataset.acc}
 else if(t.hasAttribute('data-tog')){P.anim=P.anim==='on'?'off':'on'}
 else if(t.hasAttribute('data-remind')){P.remind=!P.remind}
 else if(t.dataset.act){
  const a=t.dataset.act;
  if(a==='exp')return $('#exp').click();
  if(a==='install')return install();
  if(a==='copy')return copyDiag();
  if(a==='keep')return keepData(true);
  if(a==='imp')return $('#imp').click();
  if(a==='admin'){$('#dSet').close();return ADM.open()}
  if(a==='org'){$('#dSet').close();return openOrg()}
  if(a==='vcf'){if(!S.items.length)return toast('لا توجد سجلات للتصدير',null,false,true);download('dalili-contacts.vcf',vcf(S.items),'text/vcard;charset=utf-8');return toast('تم تصدير جهات الاتصال',null,false,true)}
  const swap=(next,msg)=>{const ok=replaceAll(next);if(ok){IMG.clear();idb.clear();active='all';page=1}render();drawSet();if(ok)toast(msg)};
  if(a==='wipe'&&confirm('سيتم حذف كل السجلات والتصنيفات نهائيًا. متابعة؟'))swap({cats:[],items:[],trash:[]},'تم حذف كل البيانات');
  if(a==='reset'&&confirm('سيتم استبدال بياناتك بالبيانات التجريبية. متابعة؟'))swap(demo(),'تمت الاستعادة');
  return;
 }else return;
 page=1;saveP();applyP();drawSet();render();
});
$('#setBody').addEventListener('change',e=>{if(e.target.dataset.sel){const k=e.target.dataset.sel;P[k]=k==='ps'?+e.target.value:e.target.value;page=1;saveP();render()}});
$('#setBody').addEventListener('input',e=>{if(e.target.id==='ccIn'){P.cc=e.target.value.replace(/\D/g,'')||'20';saveP();render()}});

$('#dmg').onclick=e=>{
 const a=e.target.dataset.dmg;
 if(a==='get'){const l=document.createElement('a');l.href=URL.createObjectURL(new Blob([damaged],{type:'text/plain'}));l.download='dalili-damaged-data.txt';l.click();URL.revokeObjectURL(l.href)}
 if(a==='new'&&confirm('ستُمسح البيانات التالفة نهائيًا. هل نزّلت نسخة منها؟ متابعة؟')){if(replaceAll({...demo(),items:[]})){IMG.clear();idb.clear()}render()}
};

/* مزامنة التبويبات المفتوحة */
const redraw=()=>{render();if($('#dSet').open)drawSet()};
let imgTm;
function reloadImgs(){
 clearTimeout(imgTm);
 imgTm=setTimeout(()=>idb.db&&idb.all().then(a=>{IMG.clear();a.forEach(([k,v])=>okImg(v)&&IMG.set(k,v));redraw()}),100);
}
addEventListener('storage',e=>{
 if(e.key===IMG_KEY)reloadImgs();
 else if(e.key===KEY||e.key===null){sync();redraw()}
});
addEventListener('pageshow',e=>{if(e.persisted){sync();redraw();reloadImgs()}});

/* تطبيق قابل للتثبيت (PWA) */
const canSW='serviceWorker' in navigator&&window.isSecureContext&&/^https?:$/.test(location.protocol);
const isApp=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
// Edge على أندرويد ينشئ اختصارًا لا تطبيقًا، فنوجّه المستخدم إلى Chrome
const isEdgeAndroid=/EdgA\//.test(navigator.userAgent);
const chromeLink=()=>`intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end`;
let installEv=null,installed=false,diag=null,swError='',offlineReady=false,persisted=false;
function installBox(){
 if(isApp()||installed)return `<div class="ins"><b>✅ التطبيق مثبّت</b><small>${isApp()?'أنت تستخدمه الآن':'افتحه من أيقونته على الشاشة الرئيسية أو قائمة التطبيقات'}</small></div>`;
 if(isEdgeAndroid&&canSW)return `<div class="ins"><a class="btn pri" href="${esc(chromeLink())}">📲 افتح في Chrome للتثبيت</a><small>Edge على أندرويد ينشئ اختصارًا فقط. قبل الانتقال صدّر بياناتك، ثم استوردها في التطبيق المثبّت.</small><small>إن لم يفتح Chrome، انسخ رابط الصفحة والصقه فيه.</small></div>`;
 const hint=installEv?'جاهز للتثبيت':isIOS?'على آيفون: افتح الرابط في Safari، ثم زر المشاركة، ثم «إضافة إلى الشاشة الرئيسية»':'المتصفح لم يسمح بالتثبيت بعد. اضغط الزر لفحص السبب';
 return `<div class="ins">${isIOS?'':'<button type="button" class="btn pri" data-act="install">📲 تثبيت التطبيق</button>'}<small>${hint}</small>${installEv?'':diagBox()}</div>`;
}
function diagBox(){
 if(!diag)return '';
 if(diag==='run')return '<div class="how" role="status">⏳ جارٍ الفحص…</div>';
 const bad=diag.filter(c=>!c.ok);
 return `<div class="how" role="status">${diag.map(c=>`<div>${c.ok?'✅':'❌'} <b>${c.name}</b>${c.ok?'':`<p>${c.fix}</p>`}</div>`).join('')}
 ${bad.length?'':'<p>ملفات التطبيق سليمة. احذف أي اختصار أو تثبيت سابق له، ثم أغلق الصفحة وافتحها، والمسها وانتظر 30 ثانية قبل الضغط. إن استمر الرفض فالسبب من المتصفح أو الجهاز.</p>'}
 <button type="button" class="sbtn" data-act="copy">نسخ نتيجة الفحص</button></div>`;
}
// يفحص ما يشترطه المتصفح للتثبيت. الطلبات بلا ملفات ارتباط، كما يراها خادم خارجي
async function diagnose(){
 const out=[],add=(ok,name,fix='')=>out.push({ok,name,fix});
 const get=u=>{const x=new URL(u,location.href);x.searchParams.set('diag',Date.now());return fetch(x,{credentials:'omit',cache:'no-store'})};
 const why=r=>r.status===401||r.status===403?'الموقع محمي بكلمة مرور أو خاص. اجعله عامًا من إعدادات الاستضافة':r.status===404?'الملف غير موجود على الاستضافة. ارفع كل الملفات والمجلدات':`الاستضافة أعادت الخطأ ${r.status}`;
 if(!canSW){add(false,'الرابط آمن (https)','فتحت التطبيق من ملف أو من رابط http. ارفعه على استضافة وافتحه برابط يبدأ بـ https');return out}
 add(true,'الرابط آمن (https)');
 const ua=navigator.userAgent;
 if(/FBAN|FBAV|FB_IAB|Instagram|; wv\)/.test(ua))add(false,'المتصفح','الصفحة مفتوحة داخل تطبيق آخر. افتح الرابط في Google Chrome');
 else if(/android/i.test(ua)&&/Firefox|OPR|MiuiBrowser|HuaweiBrowser|UCBrowser/.test(ua))add(false,'المتصفح','جرّب Google Chrome، فالتثبيت يختلف في المتصفحات الأخرى');
 let icons=[];
 try{
  const link=document.querySelector('link[rel=manifest]').href,r=await get(link);
  if(!r.ok)add(false,'ملف التطبيق manifest.webmanifest',why(r));
  else try{const m=await r.json();icons=m.icons.map(i=>({...i,url:new URL(i.src,link).href}));add(true,'ملف التطبيق manifest.webmanifest')}
  catch(e){add(false,'ملف التطبيق manifest.webmanifest','الرابط يعيد صفحة بدل الملف. تأكد من رفعه ومن أن الموقع غير محمي')}
 }catch(e){add(false,'ملف التطبيق manifest.webmanifest','تعذّر طلبه. تأكد من الاتصال بالإنترنت ومن أن الموقع عام')}
 for(const i of icons){
  const name='الأيقونة '+esc(i.src);
  try{const r=await get(i.url);if(!r.ok){add(false,name,why(r));continue}
   const img=await createImageBitmap(await r.blob());add(i.sizes===img.width+'x'+img.height,name,'مقاس الصورة لا يطابق المطلوب')}
  catch(e){add(false,name,'ليست صورة صالحة. ارفع مجلد icons كما هو')}
 }
 try{
  const r=await get('sw.js');
  if(!r.ok)add(false,'العمل بدون إنترنت sw.js',why(r));
  else{const reg=await navigator.serviceWorker.getRegistration();add(!!(reg&&reg.active),'العمل بدون إنترنت sw.js',swError?esc(swError):'لم يكتمل التجهيز. تأكد من رفع كل الملفات، ثم أعد فتح الصفحة وأنت متصل')}
 }catch(e){add(false,'العمل بدون إنترنت sw.js','تعذّر طلبه. تأكد من الاتصال بالإنترنت')}
 return out;
}
function copyDiag(){
 if(!Array.isArray(diag))return;
 const t=[location.href,navigator.userAgent,...diag.map(c=>(c.ok?'OK ':'FAIL ')+c.name+(c.ok?'':' - '+c.fix))].join('\n');
 (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast('نُسخت النتيجة'),()=>toast('تعذّر النسخ. صوّر الشاشة بدلًا من ذلك',null,true));
}
function pwaUI(){$('#inst').hidden=!installEv||isApp()||isEdgeAndroid;if($('#dSet').open)drawSet()}
function install(){
 const ev=installEv;
 if(!ev){
  if(diag==='run')return;
  diag='run';drawSet();diagnose().then(r=>{diag=r;if($('#dSet').open)drawSet()});return}
 installEv=null;ev.prompt();ev.userChoice.finally(pwaUI);
}
function keepData(asked){
 navigator.storage?.persist?.().then(ok=>{persisted=ok;pwaUI();if(asked&&!ok)toast('لم يمنح المتصفح الحماية الآن. ثبّت التطبيق ثم أعد المحاولة',null,true)}).catch(()=>{});
}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEv=e;installed=false;diag=null;pwaUI()});
addEventListener('appinstalled',()=>{installEv=null;installed=true;keepData();pwaUI();toast('تم تثبيت التطبيق')});
$('#inst').onclick=install;
navigator.storage?.persisted?.().then(v=>{persisted=v;if(!v&&isApp())keepData();else pwaUI()}).catch(()=>{});
if(canSW){
 navigator.serviceWorker.register('sw.js').catch(e=>{swError=String(e.message||e)});
 navigator.serviceWorker.ready.then(()=>{offlineReady=true;pwaUI()});
 {const had=!!navigator.serviceWorker.controller;let shown=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!had||shown)return;shown=true;toast('يوجد إصدار جديد من التطبيق',()=>location.reload(),0,0,'تحديث')})}
}

load();render();
{const a=new URLSearchParams(location.search).get('a');
 if(a){history.replaceState(null,'',location.pathname);
  if(a==='fav'){active='fav';page=1;q='';render()}
  else if(a==='add')setTimeout(()=>$('#addItem').click(),250)
  else if(a==='search')$('#q').focus()}}
idb.open().then(()=>idb.all()).then(a=>{
 // صور السجلات المحذوفة نهائيًا من زمن سابق تُحذف من التخزين
 const live=new Set([...S.items,...S.trash].map(i=>i.id));
 a.forEach(([k,v])=>{if(!live.has(baseId(k)))idb.del(k);else okImg(v)&&IMG.set(k,v)});
 purgeTrash();render()});

$('#ver').textContent='الإصدار '+VER;
