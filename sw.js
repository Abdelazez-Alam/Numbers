// دليلي – العمل بدون إنترنت
// الصفحة تُجلب من الشبكة أولًا (فتصل التحديثات تلقائيًا) وتُخدم من النسخة المحفوظة عند انقطاعها أو بطئها.
// غيّر رقم الإصدار فقط إذا تغيّرت قائمة FILES أو الأيقونات.
const SHELL='dalili-shell-v1',FONTS='dalili-fonts-v1',WAIT=3000;
const FONT_CSS='https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap';
const FONT_HOSTS=['fonts.googleapis.com','fonts.gstatic.com'];
const PAGE=new URL('./',self.location).href;
const FILES=['manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','icons/apple-touch-icon.png','icons/favicon-48.png'].map(f=>new URL(f,PAGE).href);

async function fresh(url){
 const r=await fetch(url,{cache:'no-cache'});
 if(!r.ok||r.redirected)throw new Error('bad response: '+url);
 return r;
}
const store=async(url,res)=>(await caches.open(SHELL)).put(url,res);

// حفظ الخط من أول زيارة (محاولة فقط، ولا توقف التثبيت عند الفشل)
async function cacheFonts(){
 const c=await caches.open(FONTS),signal=AbortSignal.timeout(8000),res=await fetch(FONT_CSS,{signal});
 if(!res.ok)return;
 const css=await res.clone().text();
 await c.put(FONT_CSS,res);
 await Promise.all([...css.matchAll(/url\(([^)]+)\)/g)].map(async m=>{
  const u=m[1].replace(/["']/g,''),f=await fetch(u,{signal});if(f.ok)await c.put(u,f);
 }));
}

self.addEventListener('install',e=>e.waitUntil((async()=>{
 await Promise.all([PAGE,...FILES].map(async u=>store(u,await fresh(u))));
 await cacheFonts().catch(()=>{});
 await self.skipWaiting();
})()));

self.addEventListener('activate',e=>e.waitUntil((async()=>{
 // نحذف إصدارات هذا التطبيق القديمة فقط، فقد تشترك تطبيقات أخرى في النطاق نفسه
 for(const k of await caches.keys())if(k.startsWith('dalili-')&&k!==SHELL&&k!==FONTS)await caches.delete(k);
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
async function fontFirst(req){
 const c=await caches.open(FONTS),hit=await c.match(req.url,{ignoreVary:true});
 if(hit)return hit;
 const res=await fetch(req);
 if(res.ok)await c.put(req.url,res.clone()).catch(()=>{});
 return res;
}

self.addEventListener('fetch',e=>{
 const req=e.request;if(req.method!=='GET')return;
 const u=new URL(req.url),url=u.origin+u.pathname;
 if(u.searchParams.has('diag'))return; // فحص التثبيت يذهب للشبكة مباشرة
 if(FONT_HOSTS.includes(u.hostname))e.respondWith(fontFirst(req));
 else if(req.mode==='navigate'){if(url===PAGE||url===PAGE+'index.html')e.respondWith(networkFirst(e,PAGE,WAIT))}
 else if(FILES.includes(url))e.respondWith(networkFirst(e,url,WAIT));
});
