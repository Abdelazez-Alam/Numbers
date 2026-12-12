// دليلي – العمل بدون إنترنت
// الصفحة تُجلب من الشبكة أولًا (فتصل التحديثات تلقائيًا) وتُخدم من النسخة المحفوظة عند انقطاعها أو بطئها.
// غيّر رقم الإصدار فقط إذا تغيّرت قائمة FILES أو الأيقونات.
const SHELL='dalili-shell-v3',WAIT=3000;
const PAGE=new URL('./',self.location).href;
const FILES=['style.css','app.js','admin.js','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','icons/apple-touch-icon.png','icons/favicon-48.png'].map(f=>new URL(f,PAGE).href);

async function fresh(url){
 const r=await fetch(url,{cache:'no-cache'});
 if(!r.ok||r.redirected)throw new Error('bad response: '+url);
 return r;
}
const store=async(url,res)=>(await caches.open(SHELL)).put(url,res);

self.addEventListener('install',e=>e.waitUntil((async()=>{
 await Promise.all([PAGE,...FILES].map(async u=>store(u,await fresh(u))));
  await self.skipWaiting();
})()));

self.addEventListener('activate',e=>e.waitUntil((async()=>{
 // نحذف إصدارات هذا التطبيق القديمة فقط، فقد تشترك تطبيقات أخرى في النطاق نفسه
 for(const k of await caches.keys())if(k.startsWith('dalili-')&&k!==SHELL)await caches.delete(k);
 await self.clients.claim();
})()));

// يطلب نسخة جديدة ويحفظها، ويعيد المحفوظة إن تأخرت الشبكة أو فشلت
function networkFirst(e,url,wait){
 const net=fresh(url),saved=net.then(r=>store(url,r.clone())).catch(()=>{});
 e.waitUntil(saved);
 return (async()=>{
  const old=await (await caches.open(SHELL)).match(url);
  if(!old)return net.catch(()=>fetch(e.request));
  return Promise.race([net.catch(()=>old),new Promise(r=>setTimeout(r,wait,old))]);
 })();
}
self.addEventListener('fetch',e=>{
 const req=e.request;if(req.method!=='GET')return;
 const u=new URL(req.url),url=u.origin+u.pathname;
 if(u.searchParams.has('diag'))return; // فحص التثبيت يذهب للشبكة مباشرة
 if(req.mode==='navigate'){if(url===PAGE||url===PAGE+'index.html')e.respondWith(networkFirst(e,PAGE,WAIT))}
 else if(FILES.includes(url))e.respondWith(networkFirst(e,url,WAIT));
});
