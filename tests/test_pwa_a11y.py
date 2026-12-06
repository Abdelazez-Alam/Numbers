import os,subprocess,time
from playwright.sync_api import sync_playwright
DIR=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
srv=subprocess.Popen(['python3','-m','http.server','8797','-d',DIR],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
R=[];ok=lambda n,c:R.append((n,bool(c)))
try:
 with sync_playwright() as p:
  b=p.chromium.launch();c=b.new_context(viewport={'width':390,'height':844});pg=c.new_page();err=[]
  pg.on('pageerror',lambda e:err.append(str(e)));pg.on('console',lambda m:m.type=='error' and err.append(m.text))
  pg.goto('http://localhost:8797/index.html');pg.wait_for_timeout(1500)
  ok('csp has no inline-script hash',"script-src 'self'" in pg.content() and 'sha256' not in pg.content())
  ok('default theme auto',pg.evaluate("JSON.parse(localStorage.getItem('dalili_settings_v1')||'{}').theme||'auto'")=='auto')
  ok('dialogs labelled',pg.evaluate("[...document.querySelectorAll('dialog:not(.lb)')].every(d=>d.getAttribute('aria-label'))"))
  ok('fav aria-pressed',pg.evaluate("document.querySelector('.fav').hasAttribute('aria-pressed')"))
  ok('bnav aria-current',pg.evaluate("!!document.querySelector('#bnav [aria-current=page]')"))
  pg.evaluate("document.querySelector('#bnav [data-bn]:last-child, #bnav button:last-child')?.click()");pg.wait_for_timeout(500)
  ok('version row in settings',pg.evaluate("document.querySelector('#setBody')?.innerText.includes('الإصدار')"))
  pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
  pg.evaluate("document.body.dispatchEvent(new Event('x'))")
  ok('sw caches split files',pg.evaluate("(async()=>{await navigator.serviceWorker.ready;const k=await caches.keys();const c=await caches.open(k.find(x=>x.startsWith('dalili-')));const u=(await c.keys()).map(r=>r.url);return u.some(x=>x.endsWith('style.css'))&&u.some(x=>x.endsWith('app.js'))})()"))
  ok('no errors',not err);print(err[:3]);b.close()
finally: srv.terminate()
print('passed',sum(c for _,c in R),'failed',[n for n,c in R if not c])
