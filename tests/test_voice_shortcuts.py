import os
import subprocess,time
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8791','-d',os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
R=[];ok=lambda n,c:R.append((n,bool(c)))
MOCK="""window.SpeechRecognition=window.webkitSpeechRecognition=function(){this.start=()=>{this.onstart&&this.onstart();setTimeout(()=>{this.onresult({results:[[{transcript:'كهربائي ٠١٠١٢.'}]]});this.onend()},50)}};"""
try:
 with sync_playwright() as p:
  b=p.chromium.launch()
  for mock in (0,1):
   for w,h in((390,844),(1280,800)):
    c=b.new_context(viewport={'width':w,'height':h},has_touch=w<500);pg=c.new_page();err=[]
    pg.on('pageerror',lambda e:err.append(str(e)));pg.on('console',lambda m:m.type=='error' and err.append(m.text))
    if mock:pg.add_init_script(MOCK)
    pg.goto('http://localhost:8791/index.html');pg.wait_for_timeout(700)
    vis=pg.locator('#mic').is_visible()
    ok(f'mic visible={mock} {w}',vis or not mock)
    if mock:
     pg.click('#mic');pg.wait_for_timeout(300)
     ok(f'voice fills q {w}',pg.input_value('#q')=='كهربائي 01012')
     bx=pg.locator('#mic').bounding_box();cb=pg.locator('#clr').bounding_box()
     ok(f'mic/clr no overlap {w}',abs(bx['x']-cb['x'])>=30)
    ok(f'no err {w} {mock}',not err);c.close()
  c=b.new_context(viewport={'width':390,'height':844});pg=c.new_page()
  pg.goto('http://localhost:8791/index.html?a=fav');pg.wait_for_timeout(600)
  ok('fav shortcut',pg.evaluate("document.querySelector('#content h2, #content h1')?.innerText.includes('المفضلة')") and 'a=' not in pg.url)
  pg.goto('http://localhost:8791/index.html?a=add');pg.wait_for_timeout(900)
  ok('add shortcut',pg.evaluate("[...document.querySelectorAll('dialog')].some(d=>d.open)"))
  pg.goto('http://localhost:8791/index.html?a=search');pg.wait_for_timeout(500)
  ok('search shortcut',pg.evaluate("document.activeElement.id==='q'"))
  b.close()
finally: srv.terminate()
print('passed',sum(c for _,c in R),'failed',[n for n,c in R if not c])
