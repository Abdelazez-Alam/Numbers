/* لوحة الإدارة المحلية: إحصاءات · تحديد جماعي · صحة البيانات · نسخ تلقائية · سجل نشاط · استيراد بمعاينة
   تُحمَّل بعد app.js وتستعمل متغيراته العامة (S, P, save, sync, ...). كل شيء هنا محلي على جهازك. */
const LOGK='dalili_log_v1',SNAP_KEEP=5,LOG_KEEP=100;
const fmtT=t=>new Date(t).toLocaleString('ar-EG',{dateStyle:'medium',timeStyle:'short'});
const validPh=i=>(i.phones||[]).some(p=>String(p).replace(/\D/g,'').length>=7);

/* ───── سجل النشاط: يُستنتج تلقائيًا من الفرق بين حالتين عند كل حفظ ───── */
const getLog=()=>{try{const a=JSON.parse(localStorage.getItem(LOGK)||'[]');return Array.isArray(a)?a.filter(x=>x&&typeof x.m==='string'&&Number.isFinite(x.t)):[]}catch(e){return[]}};
const setLog=a=>{try{localStorage.setItem(LOGK,JSON.stringify(a.slice(-LOG_KEEP)))}catch(e){}};
const nmList=arr=>arr.length>20?`${arr.length} عنصرًا`:arr.length<=3?arr.map(x=>x.name).join('، '):arr.slice(0,2).map(x=>x.name).join('، ')+` و${arr.length-2} آخرين`;
ADM.log=(prevStr,next)=>{
 let a;try{a=JSON.parse(prevStr)}catch(e){return}
 if(!a||!Array.isArray(a.items))return;
 const A=new Map(a.items.map(i=>[i.id,i])),AT=new Map((a.trash||[]).map(i=>[i.id,i]));
 const N=new Map(next.items.map(i=>[i.id,i])),NT=new Map(next.trash.map(i=>[i.id,i]));
 const add=[],del=[],rest=[],kill=[],edit=[],call=[],fav=[],rate=[],pin=[];
 N.forEach((i,id)=>{
  if(!A.has(id)){(AT.has(id)?rest:add).push(i);return}
  const o=A.get(id);if(JSON.stringify(o)===JSON.stringify(i))return;
  const ks=[...new Set([...Object.keys(o),...Object.keys(i)])].filter(k=>JSON.stringify(o[k])!==JSON.stringify(i[k]));
  if(ks.every(k=>k==='last'||k==='cnt'))call.push(i);else if(ks.every(k=>k==='pin'))pin.push(i);else if(ks.every(k=>k==='fav'))fav.push(i);else if(ks.every(k=>k==='rate'))rate.push(i);else edit.push(i);
 });
 A.forEach((o,id)=>{if(!N.has(id))(NT.has(id)?del:kill).push(o)});
 AT.forEach((o,id)=>{if(!NT.has(id)&&!N.has(id))kill.push(o)});
 const CA=new Map((a.cats||[]).map(c=>[c.id,c])),CN=new Map(next.cats.map(c=>[c.id,c])),cadd=[],cdel=[],cren=[],cmov=[];
 CN.forEach((c,id)=>{const o=CA.get(id);if(!o)cadd.push(c);else if(o.name!==c.name)cren.push({name:o.name+' ← '+c.name});else if((o.parent||'')!==(c.parent||''))cmov.push(c)});
 CA.forEach((c,id)=>{if(!CN.has(id))cdel.push(c)});
 const out=[],now=Date.now(),p=(ic,t,arr)=>arr.length&&out.push({t:now,m:`${ic} ${t}: ${nmList(arr)}`});
 p('➕','إضافة',add);p('✏️','تعديل',edit);p('🗑️','حذف (إلى المحذوفات)',del);p('♻️','استرجاع',rest);p('❌','حذف نهائي',kill);
 p('📞','تواصل',call);p('📌','تثبيت/إلغاء تثبيت',pin);p('⭐','مفضلة',fav);p('🌟','تقييم',rate);
 p('📁','تصنيف جديد',cadd);p('🏷️','إعادة تسمية تصنيف',cren);p('↔️','نقل تصنيف',cmov);p('🧹','حذف تصنيف',cdel);
 if(out.length)setLog([...getLog(),...out]);
};

/* ───── نسخ تلقائية داخل المتصفح (آخر 5) ───── */
const snapDB={db:null,
 open(){return new Promise(r=>{try{const q=indexedDB.open('dalili_snap',1);q.onupgradeneeded=()=>q.result.createObjectStore('snaps',{keyPath:'id'});q.onsuccess=()=>{this.db=q.result;r()};q.onerror=()=>r()}catch(e){r()}})},
 tx(mode,fn){return new Promise(r=>{if(!this.db)return r([]);try{const t=this.db.transaction('snaps',mode),s=t.objectStore('snaps');let out=[];fn(s,v=>out=v);t.oncomplete=()=>r(out);t.onabort=t.onerror=()=>r(out)}catch(e){r([])}})},
 all(){return this.tx('readonly',(s,set)=>{s.getAll().onsuccess=e=>set(e.target.result||[])}).then(a=>a.sort((x,y)=>y.t-x.t))},
 put(rec){return this.tx('readwrite',s=>s.put(rec))},
 del(id){return this.tx('readwrite',s=>s.delete(id))}};
const hashS=s=>{let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return s.length+':'+h};
let snapQ=snapDB.open();
// يلتقط الحالة المحفوظة فورًا (قبل أي تعديل) ثم يضغطها ويخزنها دون تعطيل الواجهة
ADM.snap=(reason,onlyIfOld)=>{
 const str=typeof base==='string'?base:null;if(!str)return snapQ;
 snapQ=snapQ.then(async()=>{try{
  const d=JSON.parse(str);if(!d.items.length&&!d.cats.length)return;
  const all=await snapDB.all(),h=hashS(str);
  if(all[0]&&(all[0].h===h||(onlyIfOld&&Date.now()-all[0].t<864e5)))return;
  let z=false,data=str;
  if(window.CompressionStream){try{data=await gz(str);z=true}catch(e){}}
  await snapDB.put({id:uid(),t:Date.now(),reason,h,items:d.items.length,cats:d.cats.length,trash:(d.trash||[]).length,z,data,size:z?data.byteLength:str.length});
  for(const old of all.slice(SNAP_KEEP-1))await snapDB.del(old.id);
 }catch(e){}});
 return snapQ;
};
async function restoreSnap(id){
 const r=(await snapDB.all()).find(x=>x.id===id);if(!r)return;
 if(!confirm(`استرجاع نسخة ${fmtT(r.t)} (${r.items} سجل، ${r.cats} تصنيف)؟\nتُستبدل بياناتك الحالية، وتُحفظ نسخة منها أولًا. الصور لا تتأثر.`))return;
 try{
  const d=clean(JSON.parse(r.z?await gunzip(r.data):r.data));
  sync();ADM.snap('قبل الاسترجاع');
  if(replaceAll(d)){active='all';page=1;render();toast('تم استرجاع النسخة',null,false,true)}
 }catch(e){toast('تعذّر قراءة هذه النسخة',null,true,true)}
 drawAdmin();
}

/* ───── التحديد الجماعي ───── */
let selKey='';
ADM.track=k=>{if(k!==selKey){selKey=k;ADM.sel.clear();ADM.only=null}};
ADM.toggle=id=>{
 ADM.sel.has(id)?ADM.sel.delete(id):ADM.sel.add(id);
 const c=document.querySelector(`.card[data-id="${CSS.escape(id)}"]`);
 if(c){c.classList.toggle('sel',ADM.sel.has(id));const i=c.querySelector('.selbox input');if(i)i.checked=ADM.sel.has(id)}
 ADM.bar();
};
ADM.bar=()=>{
 const b=$('#bulk');document.body.classList.toggle('selm',ADM.selMode);
 b.hidden=!ADM.selMode;if(!ADM.selMode)return;
 const n=ADM.sel.size,d=n?'':' disabled';
 b.innerHTML=`<b>${n} محدد</b><button type="button" data-b="all">الكل (${ADM.ids.length})</button><button type="button" data-b="none"${d}>إلغاء التحديد</button>
 <button type="button" data-b="move"${d}>📁 نقل</button><button type="button" data-b="area"${d}>📍 منطقة</button><button type="button" data-b="fav"${d}>⭐ مفضلة</button><button type="button" class="dng" data-b="del"${d}>🗑️ حذف</button><button type="button" data-b="exit">✕ إنهاء</button>`;
};
function setSel(on){ADM.selMode=on;if(!on){ADM.sel.clear();ADM.only=null}render()}
// يطبّق تعديلًا على السجلات المحددة: نسخة تلقائية قبله، وزر «تراجع» بعده
function bulkApply(label,fn){
 sync();
 const its=[...ADM.sel].map(id=>S.items.find(i=>i.id===id)).filter(Boolean);if(!its.length)return false;
 const prev=base;ADM.snap('قبل '+label);
 fn(its);
 if(!save()){render();return false}
 ADM.sel.clear();ADM.only=null;ADM.selMode=false;render();
 toast(`${label}: ${its.length} سجل`,()=>{try{if(replaceAll(clean(JSON.parse(prev))))render()}catch(e){}});
 return true;
}
$('#bulk').addEventListener('click',e=>{
 const k=e.target.closest('[data-b]')?.dataset.b;if(!k)return;
 if(k==='exit')return setSel(false);
 if(k==='all'){ADM.ids.forEach(id=>ADM.sel.add(id));render();return}
 if(k==='none'){ADM.sel.clear();render();return}
 if(!ADM.sel.size)return;
 if(k==='fav'){sync();const its=[...ADM.sel].map(id=>S.items.find(i=>i.id===id)).filter(Boolean),all=its.every(i=>i.fav);bulkApply(all?'إزالة من المفضلة':'إضافة للمفضلة',a=>a.forEach(i=>{i.fav=all?0:1}))}
 else if(k==='del'){if(confirm(`نقل ${ADM.sel.size} سجل إلى المحذوفات؟ (يمكن استرجاعها)`))bulkApply('حذف',a=>a.forEach(trashItem))}
 else if(k==='move'||k==='area')openBulk(k);
});
let bulkMode='';
function openBulk(mode){
 bulkMode=mode;fillAreas();
 $('#bTitle').textContent=mode==='move'?`نقل ${ADM.sel.size} سجل إلى تصنيف`:`تحديد منطقة لـ ${ADM.sel.size} سجل`;
 $('#bCatW').hidden=mode!=='move';$('#bAreaW').hidden=mode!=='area';
 $('#bCat').innerHTML=catsSorted().map(c=>`<option value="${esc(c.id)}">${esc(c.icon)} ${esc(catPath(c))}</option>`).join('');
 $('#bArea').value='';$('#dBulk').showModal();
}
$('#fBulk').onsubmit=e=>{
 if(bulkMode==='move'){
  const to=$('#bCat').value;if(!S.cats.some(c=>c.id===to)){e.preventDefault();return}
  bulkApply('نقل إلى «'+catOf(to).name+'»',a=>a.forEach(i=>{i.cat=to;delete i.job}));
 }else{
  const v=$('#bArea').value.trim().slice(0,40),ex=areaList().find(x=>ckey(x)===ckey(v))||v;
  bulkApply(ex?'تحديد المنطقة «'+ex+'»':'مسح المنطقة',a=>a.forEach(i=>{if(ex)i.area=ex;else delete i.area}));
 }
};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&ADM.selMode&&!document.querySelector('dialog[open]'))setSel(false)});

/* ───── لوحة الإدارة ───── */
let admTab='ov',admCache={};
const TABS=[['ov','📊 نظرة عامة'],['bulk','☑️ تحرير جماعي'],['health','🩺 صحة البيانات'],['bk','💾 النسخ'],['log','🕘 النشاط']];
ADM.open=(tab)=>{if(tab)admTab=tab;drawAdmin();if(!$('#dAdm').open)$('#dAdm').showModal()};
function emptyCats(){return S.cats.filter(c=>!subsOf(c.id).length&&!S.items.some(i=>i.cat===c.id))}
function dupGroups(){
 const m=new Map();
 S.items.forEach(i=>(i.phones||[]).forEach(p=>{const k=phKey(p);if(!k)return;const a=m.get(k)||[];if(!a.includes(i))a.push(i);m.set(k,a)}));
 const seen=new Set(),out=[];
 m.forEach(a=>{if(a.length<2)return;const k=a.map(i=>i.id).sort().join();if(seen.has(k))return;seen.add(k);out.push(a)});
 return out;
}
function areaClusters(){
 const cnt=new Map();S.items.forEach(i=>{if(i.area)cnt.set(i.area,(cnt.get(i.area)||0)+1)});
 const vs=[...cnt.keys()],par=vs.map((_,i)=>i),f=i=>par[i]===i?i:(par[i]=f(par[i]));
 for(let i=0;i<vs.length;i++)for(let j=i+1;j<vs.length;j++)if(ckey(vs[i])===ckey(vs[j])||similar(vs[i],vs[j]))par[f(i)]=f(j);
 const g=new Map();vs.forEach((v,i)=>{const r=f(i);g.set(r,[...(g.get(r)||[]),{v,n:cnt.get(v)}])});
 return [...g.values()].filter(a=>a.length>1);
}
function drawAdmin(){
 $('#admVer').textContent='الإصدار '+VER;
 $('#admTabs').innerHTML=TABS.map(([k,t])=>`<button type="button" role="tab" aria-selected="${k===admTab}" class="${k===admTab?'on':''}" data-adm-tab="${k}">${t}</button>`).join('');
 const body=$('#admBody');
 if(admTab==='ov')body.innerHTML=ovHTML(),fillOv();
 else if(admTab==='bulk')body.innerHTML=bulkHTML();
 else if(admTab==='health')body.innerHTML=healthHTML();
 else if(admTab==='bk')body.innerHTML=bkHTML(),fillBk();
 else body.innerHTML=logHTML();
}
function ovHTML(){
 const it=S.items,ph=it.reduce((n,i)=>n+(i.phones||[]).length,0),cnt=new Map();
 it.forEach(i=>cnt.set(i.cat,(cnt.get(i.cat)||0)+1));
 const top=[...cnt].map(([id,n])=>[catPath(catOf(id)),n]).sort((a,b)=>b[1]-a[1]).slice(0,6),mx=top[0]?top[0][1]:1;
 let kb='';try{kb=((localStorage.getItem(KEY)||'').length*2/1024).toFixed(1)}catch(e){}
 const noPh=it.filter(i=>!validPh(i)).length,noArea=it.filter(i=>!i.area).length,noRate=it.filter(i=>!i.rate).length;
 const dg=dupGroups().length,sp=similarPairs().length,ec=emptyCats().length;
 const iss=(n,t,btn)=>`<div class="orow"><span>${n?'⚠️':'✅'} ${t}: <b>${n}</b></span>${n&&btn?btn:''}</div>`;
 return `<div class="tiles">${[[it.length,'سجل'],[S.cats.length,'تصنيف'],[ph,'رقم'],[it.filter(i=>i.fav).length,'مفضلة'],[it.length-noRate,'مقيّم'],[S.trash.length,'محذوف']].map(([n,t])=>`<div class="tile"><b>${n}</b><small>${t}</small></div>`).join('')}</div>
 <section class="sec"><h4>أكثر التصنيفات استخدامًا</h4><div class="sbox" style="padding:10px 14px">${top.length?top.map(([t,n])=>`<div class="bar"><span>${esc(t)}</span><div class="t"><i style="width:${Math.max(4,Math.round(n/mx*100))}%"></i></div><b>${n}</b></div>`).join(''):'<p class="mut">لا توجد سجلات بعد.</p>'}</div></section>
 <section class="sec"><h4>جودة البيانات</h4><div class="sbox">
  ${iss(noPh,'سجلات بلا رقم صالح',`<button type="button" class="sbtn" data-adm="selissue" data-k="nophone">تحديدها</button>`)}
  ${iss(noArea,'سجلات بلا منطقة',`<button type="button" class="sbtn" data-adm="selissue" data-k="noarea">تحديدها</button>`)}
  ${iss(dg,'مجموعات أرقام مكررة',`<button type="button" class="sbtn" data-adm-tab="health">معالجتها</button>`)}
  ${iss(sp,'أزواج تصنيفات متشابهة',`<button type="button" class="sbtn" data-adm-tab="health">معالجتها</button>`)}
  ${iss(ec,'تصنيفات فارغة',`<button type="button" class="sbtn" data-adm-tab="health">معالجتها</button>`)}
 </div></section>
 <section class="sec"><h4>التخزين والنسخ</h4><div class="sbox">
  ${ROW('بيانات التطبيق',`${kb} KB في المتصفح · ${IMG.size} صورة`,'')}
  ${ROW('المساحة المتاحة','<span id="admQuota">…</span>','')}
  ${ROW('آخر نسخة احتياطية (ملف)',P.lb?ago(P.lb):'لم تُصدَّر بعد','<button type="button" class="sbtn" data-adm="exp">⬇ تصدير الآن</button>')}
  ${ROW('آخر نسخة تلقائية','<span id="admSnap">…</span>','')}
  ${ROW('الإصدار','دليلي '+VER,'')}
 </div></section>`;
}
async function fillOv(){
 try{const e=await navigator.storage.estimate(),q=$('#admQuota');if(q)q.textContent=`مستخدم ${(e.usage/1048576).toFixed(1)} MB من ${Math.round(e.quota/1048576)} MB`}catch(e){const q=$('#admQuota');if(q)q.textContent='غير معروفة'}
 const s=(await snapDB.all())[0],el=$('#admSnap');if(el)el.textContent=s?`${ago(s.t)} (${esc(s.reason)})`:'لا توجد بعد';
}
function bulkHTML(){
 return `<p class="mut">اختر سجلات من القائمة ثم عدّلها دفعة واحدة: نقل لتصنيف، أو تحديد منطقة، أو مفضلة، أو حذف. تُحفظ نسخة تلقائية قبل كل عملية ويظهر زر «تراجع».</p>
 <section class="sec"><h4>ابدأ التحديد</h4><div class="sbox"><div class="sbtns"><button type="button" class="sbtn" data-adm="startsel">☑️ تحديد في القائمة الحالية</button></div></div></section>
 <section class="sec"><h4>حدّد سجلات بمشكلة معيّنة</h4><div class="sbox"><div class="sbtns">
  <button type="button" class="sbtn" data-adm="selissue" data-k="nophone">بلا رقم صالح (${S.items.filter(i=>!validPh(i)).length})</button>
  <button type="button" class="sbtn" data-adm="selissue" data-k="noarea">بلا منطقة (${S.items.filter(i=>!i.area).length})</button>
  <button type="button" class="sbtn" data-adm="selissue" data-k="norate">بلا تقييم (${S.items.filter(i=>!i.rate).length})</button></div></div></section>
 <section class="sec"><h4>على مستوى التصنيفات</h4><div class="sbox"><div class="sbtns"><button type="button" class="sbtn" data-adm="org">🧹 تنظيم ودمج التصنيفات</button></div></div></section>`;
}
function healthHTML(){
 const dg=dupGroups(),pairs=similarPairs(),ac=areaClusters(),ec=emptyCats();
 admCache={dg,pairs,ac};
 const none='<p class="mut" style="padding:10px 0">✅ لا شيء هنا.</p>';
 return `<section class="sec"><h4>أرقام مكررة بين سجلات (${dg.length})</h4><div class="sbox">${dg.length?dg.map((g,gi)=>`<div class="orow"><span>${g.map(i=>esc(i.name)).join(' ⟷ ')}</span><small>${esc(g[0].phones[0]||'')}</small><div class="sbtns" style="padding:0"><button type="button" class="sbtn" data-adm="mergeitems" data-g="${gi}">دمج في «${esc(g[0].name)}»</button></div></div>`).join(''):none}</div></section>
 <section class="sec"><h4>تصنيفات متشابهة (${pairs.length})</h4><div class="sbox">${pairs.length?pairs.map(([a,b],pi)=>`<div class="orow"><span>${esc(catPath(a))} ≈ ${esc(catPath(b))}</span><div class="sbtns" style="padding:0"><button type="button" class="sbtn" data-adm="mergecat" data-p="${pi}" data-d="0">ادمج الأول في الثاني</button><button type="button" class="sbtn" data-adm="mergecat" data-p="${pi}" data-d="1">ادمج الثاني في الأول</button></div></div>`).join(''):none}</div></section>
 <section class="sec"><h4>مناطق مكتوبة بصيغ مختلفة (${ac.length})</h4><div class="sbox">${ac.length?ac.map((g,ci)=>`<div class="orow"><span>${g.map(x=>`${esc(x.v)} (${x.n})`).join(' · ')}</span><div class="sbtns" style="padding:0">${g.map((x,vi)=>`<button type="button" class="sbtn" data-adm="unifyarea" data-c="${ci}" data-v="${vi}">وحّد على «${esc(x.v)}»</button>`).join('')}</div></div>`).join(''):none}</div></section>
 <section class="sec"><h4>تصنيفات فارغة (${ec.length})</h4><div class="sbox">${ec.length?`<div class="orow"><span>${ec.map(c=>esc(c.icon+' '+catPath(c))).join('، ')}</span><div class="sbtns" style="padding:0"><button type="button" class="sbtn dng" data-adm="delempty">حذف الفارغة</button></div></div>`:none}</div></section>`;
}
function mergeItems(g){
 sync();const prev=base;
 const its=g.map(x=>S.items.find(i=>i.id===x.id)).filter(Boolean);if(its.length<2)return;
 ADM.snap('قبل دمج السجلات');
 const keep=its[0];
 its.slice(1).forEach(o=>{
  const ks=new Set((keep.phones||[]).map(phKey));
  (o.phones||[]).forEach(p=>{if(keep.phones.length<8&&!ks.has(phKey(p))){keep.phones.push(p);ks.add(phKey(p))}});
  if(!keep.area&&o.area)keep.area=o.area;if(!keep.addr&&o.addr)keep.addr=o.addr;
  if(o.note&&o.note!==keep.note)keep.note=[keep.note,o.note].filter(Boolean).join(' · ').slice(0,500);
  if(o.fav)keep.fav=1;if(o.pin)keep.pin=1;keep.cnt=(keep.cnt||0)+(o.cnt||0);if(!keep.cnt)delete keep.cnt;if((o.rate||0)>(keep.rate||0))keep.rate=o.rate;if((o.last||0)>(keep.last||0))keep.last=o.last;
  if(!IMG.has(keep.id)&&IMG.has(o.id)){IMG.set(keep.id,IMG.get(o.id));idb.put(keep.id,IMG.get(o.id))}
  {const g0=galOf(keep.id),g=[...g0,...galOf(o.id)].slice(0,MAXG);if(g.length>g0.length)setGal(keep.id,g)}
  trashItem(o);
 });
 if(!save()){render();return}
 render();drawAdmin();
 toast(`دُمج ${its.length} سجلات في «${keep.name}»`,()=>{try{if(replaceAll(clean(JSON.parse(prev)))){render();drawAdmin()}}catch(e){}},false,true);
}
function admAction(a,d){
 if(a==='exp')return $('#exp').click();
 if(a==='org'){$('#dAdm').close();return openOrg()}
 if(a==='startsel'){$('#dAdm').close();setSel(true);return}
 if(a==='selissue'){
  const f={nophone:i=>!validPh(i),noarea:i=>!i.area,norate:i=>!i.rate}[d.k];if(!f)return;
  active='all';q='';$('#q').value='';page=1;areaF='';rateF=0;ADM.selMode=true;ADM.track('all|');ADM.sel.clear();
  const hit=S.items.filter(f);hit.forEach(i=>ADM.sel.add(i.id));ADM.only=new Set(hit.map(i=>i.id));
  $('#dAdm').close();render();toast(hit.length?`يُعرض ${hit.length} سجل محدد فقط. اختر العملية من الشريط السفلي`:'لا توجد سجلات بهذه المشكلة');if(!hit.length)setSel(false);return;
 }
 if(a==='mergeitems'){const g=admCache.dg&&admCache.dg[+d.g];if(g)mergeItems(g);return}
 if(a==='mergecat'){
  const p=admCache.pairs&&admCache.pairs[+d.p];if(!p)return;
  const [from,into]=+d.d?[p[1],p[0]]:[p[0],p[1]];
  if(!confirm(`دمج “${catPath(from)}” في “${catPath(into)}”؟\nتنتقل كل السجلات ويُحذف “${from.name}”.`))return;
  if(mergeCats(from.id,into.id)){toast('تم الدمج',null,false,true)}drawAdmin();return;
 }
 if(a==='unifyarea'){
  const g=admCache.ac&&admCache.ac[+d.c],to=g&&g[+d.v];if(!to)return;
  sync();const vs=new Set(g.map(x=>x.v));ADM.snap('قبل توحيد المناطق');
  let n=0;S.items.forEach(i=>{if(i.area&&vs.has(i.area)&&i.area!==to.v){i.area=to.v;n++}});
  if(save()){render();toast(`وُحّدت المنطقة في ${n} سجل`,null,false,true)}drawAdmin();return;
 }
 if(a==='delempty'){
  sync();const ec=emptyCats();if(!ec.length)return;
  if(!confirm(`حذف ${ec.length} تصنيف فارغ؟\n${ec.map(c=>catPath(c)).join('، ')}`))return;
  ADM.snap('قبل حذف التصنيفات الفارغة');
  const kill=new Set(ec.map(c=>c.id));S.cats=S.cats.filter(c=>!kill.has(c.id));
  if(save()){render();toast('حُذفت التصنيفات الفارغة',null,false,true)}drawAdmin();return;
 }
 if(a==='snapnow'){ADM.snap('يدوية').then(()=>{toast('حُفظت نسخة داخل المتصفح',null,false,true);drawAdmin()});return}
 if(a==='snapdel'){snapDB.del(d.id).then(drawAdmin);return}
 if(a==='snaprestore')return restoreSnap(d.id);
 if(a==='clearlog'){if(confirm('مسح سجل النشاط؟')){setLog([]);drawAdmin()}}
}
function bkHTML(){
 return `<p class="mut">يحتفظ التطبيق تلقائيًا بآخر ${SNAP_KEEP} نسخ داخل المتصفح (نسخة يومية، ونسخة قبل كل دمج أو حذف جماعي أو استيراد). لا تغني عن تصدير ملف، فمسح بيانات الموقع يمحوها أيضًا. الصور لا تُنسخ هنا.</p>
 <div class="sbtns"><button type="button" class="sbtn" data-adm="snapnow">💾 أنشئ نسخة الآن</button><button type="button" class="sbtn" data-adm="exp">⬇ تصدير ملف</button></div>
 <div class="sbox" id="admSnaps"><p class="mut" style="padding:10px 0">جارٍ التحميل…</p></div>`;
}
async function fillBk(){
 const a=await snapDB.all(),el=$('#admSnaps');if(!el)return;
 el.innerHTML=a.length?a.map(r=>`<div class="orow"><span>🕑 ${fmtT(r.t)} · ${esc(r.reason)}</span><small>${r.items} سجل · ${r.cats} تصنيف · ${Math.max(1,Math.round(r.size/1024))} KB</small><div class="sbtns" style="padding:0"><button type="button" class="sbtn" data-adm="snaprestore" data-id="${esc(r.id)}">↩ استرجاع</button><button type="button" class="sbtn dng" data-adm="snapdel" data-id="${esc(r.id)}">حذف</button></div></div>`).join(''):'<p class="mut" style="padding:10px 0">لا توجد نسخ تلقائية بعد. تُنشأ أول نسخة عند أول عملية حذف أو دمج، أو يوميًا.</p>';
}
function logHTML(){
 const a=getLog().slice().reverse();
 return `<p class="mut">آخر ${LOG_KEEP} تغيير على بياناتك (محفوظ على جهازك فقط).</p>${a.length?`<div class="sbox">${a.map(x=>`<div class="orow"><span>${esc(x.m)}</span><small>${fmtT(x.t)} · ${ago(x.t)}</small></div>`).join('')}</div><div class="sbtns"><button type="button" class="sbtn dng" data-adm="clearlog">مسح السجل</button></div>`:'<p class="mut">لا يوجد نشاط مسجّل بعد.</p>'}`;
}
$('#dAdm').addEventListener('click',e=>{
 const t=e.target.closest('[data-adm-tab]');if(t){admTab=t.dataset.admTab;drawAdmin();return}
 const b=e.target.closest('[data-adm]');if(b)admAction(b.dataset.adm,b.dataset);
});

/* ───── استيراد بمعاينة الفروق: دمج أو استبدال ───── */
let impPending=null;
ADM.importFlow=(d,raw)=>{
 sync();
 const ids=new Set(S.items.map(i=>i.id)),pk=new Set(S.items.flatMap(i=>(i.phones||[]).map(phKey)).filter(Boolean));
 const same=d.items.filter(i=>ids.has(i.id)),rest=d.items.filter(i=>!ids.has(i.id));
 const dup=rest.filter(i=>(i.phones||[]).some(p=>pk.has(phKey(p)))),fresh=rest.filter(i=>!dup.includes(i));
 const fid=new Set(d.items.map(i=>i.id)),missing=S.items.filter(i=>!fid.has(i.id)).length;
 const newCats=d.cats.filter(c=>!S.cats.some(x=>x.id===c.id||((x.parent||'')===(c.parent||'')&&ckey(x.name)===ckey(c.name)))).length;
 impPending={d,raw,fresh};
 $('#impBody').innerHTML=`<div class="tiles"><div class="tile"><b>${fresh.length}</b><small>جديد</small></div><div class="tile"><b>${dup.length}</b><small>رقمه موجود</small></div><div class="tile"><b>${same.length}</b><small>موجود بالفعل</small></div></div>
 <p class="mut">الملف: ${d.items.length} سجل و${d.cats.length} تصنيف (${newCats} تصنيف جديد).<br>الحالي: ${S.items.length} سجل و${S.cats.length} تصنيف، منها ${missing} سجل غير موجود في الملف.</p>
 <p><b>دمج:</b> يضيف السجلات الجديدة والتصنيفات الجديدة فقط ولا يلمس الحالي.<br><b>استبدال:</b> يستبدل كل شيء بمحتوى الملف.</p>`;
 $('#iMerge').textContent=`دمج (إضافة ${fresh.length})`;$('#iMerge').disabled=!fresh.length&&!newCats;
 $('#dImp').showModal();
};
function mergeImport(){
 sync();const {d,raw}=impPending,prev=base;ADM.snap('قبل الاستيراد');
 const catMap=new Map();let skipped=0;
 d.cats.filter(c=>!c.parent).forEach(c=>{
  const ex=S.cats.find(x=>!x.parent&&ckey(x.name)===ckey(c.name));
  if(ex)catMap.set(c.id,ex.id);else if(S.cats.length<200&&!S.cats.some(x=>x.id===c.id)){S.cats.push({...c});catMap.set(c.id,c.id)}else skipped++;
 });
 d.cats.filter(c=>c.parent).forEach(c=>{
  const pid=catMap.get(c.parent);if(!pid){skipped++;return}
  const ex=S.cats.find(x=>x.parent===pid&&ckey(x.name)===ckey(c.name));
  if(ex)catMap.set(c.id,ex.id);else if(S.cats.length<200&&!S.cats.some(x=>x.id===c.id)){S.cats.push({...c,parent:pid});catMap.set(c.id,c.id)}else skipped++;
 });
 const ids=new Set(S.items.map(i=>i.id)),pk=new Set(S.items.flatMap(i=>(i.phones||[]).map(phKey)).filter(Boolean));let added=0;
 d.items.forEach(i=>{
  if(ids.has(i.id)||(i.phones||[]).some(p=>pk.has(phKey(p)))||S.items.length>=20000)return;
  const cat=catMap.get(i.cat)||(S.cats.some(c=>c.id===i.cat)?i.cat:null);if(!cat){skipped++;return}
  S.items.push({...i,cat});ids.add(i.id);(i.phones||[]).forEach(p=>pk.add(phKey(p)));added++;
  const im=raw&&raw.imgs&&raw.imgs[i.id];if(okImg(im)){IMG.set(i.id,im);idb.put(i.id,im)}
  if(raw&&raw.imgs)for(let n=0;n<MAXG;n++){const k=i.id+'~'+n,g=raw.imgs[k];if(okImg(g)){IMG.set(k,g);idb.put(k,g)}}
 });
 if(!save()){render();return}
 active='all';page=1;render();
 toast(`دُمج ${added} سجل${skipped?` · تعذّر ${skipped}`:''}`,()=>{try{if(replaceAll(clean(JSON.parse(prev))))render()}catch(e){}});
}
$('#iMerge').onclick=()=>{$('#dImp').close();if(impPending)mergeImport();impPending=null};
$('#iReplace').onclick=async()=>{
 const p=impPending;impPending=null;$('#dImp').close();if(!p)return;
 sync();
 if(!confirm(`استبدال ${S.items.length} سجل و${S.cats.length} تصنيف حاليًا بمحتوى الملف؟\nستُنزَّل أولًا نسخة من بياناتك الحالية.`))return;
 if(S.items.length||S.cats.length){const b=await backupFile('dalili-before-import');download(b.name,b.data,b.type)}
 ADM.snap('قبل الاستيراد');
 const ok=replaceAll(p.d);if(ok){active='all';page=1;setImgs(p.raw.imgs)}render();if(ok)toast('تم الاستيراد');
};
$('#iCancel').onclick=()=>{impPending=null;$('#dImp').close()};

/* نسخة يومية تلقائية بعد فتح التطبيق، وتنظيف سجل النشاط */
setTimeout(()=>ADM.snap('يومية',true),4000);
