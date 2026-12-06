import os
import subprocess,time
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8796','-d',os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
R=[];ok=lambda n,c:R.append((n,bool(c)))
try:
 with sync_playwright() as p:
  b=p.chromium.launch();c=b.new_context(viewport={'width':390,'height':844},has_touch=True);pg=c.new_page();err=[]
  pg.on('pageerror',lambda e:err.append(str(e)))
  pg.goto('http://localhost:8796/index.html');pg.wait_for_timeout(800)
  pg.click('.card .more >> nth=0');pg.wait_for_timeout(400)
  ok('rate row in sheet',pg.locator('.asr button').count()==5)
  pg.click('.asr button >> nth=3');pg.wait_for_timeout(400)
  ok('rated 4',pg.evaluate("JSON.parse(localStorage.getItem('dalili_db_v1')).items.some(i=>i.rate===4)"))
  ok('stars shown on card',pg.locator('.stars:not(.z)').count()>=1)
  pg.click('.card .more >> nth=0');pg.wait_for_timeout(400);pg.click('.asr button >> nth=3');pg.wait_for_timeout(400)
  ok('toggle clears',pg.evaluate("!JSON.parse(localStorage.getItem('dalili_db_v1')).items.some(i=>i.rate===4)"))
  n0=pg.evaluate("document.querySelector('.card').getBoundingClientRect().height")
  pg.evaluate("(()=>{const s=JSON.parse(localStorage.getItem('dalili_settings_v1')||'{}');s.view='min';localStorage.setItem('dalili_settings_v1',JSON.stringify(s))})()")
  pg.reload();pg.wait_for_timeout(800)
  n1=pg.evaluate("document.querySelector('.card').getBoundingClientRect().height")
  vis=pg.evaluate("[...document.querySelectorAll('.card')].filter(c=>{const r=c.getBoundingClientRect();return r.top>=0&&r.bottom<=844}).length")
  print('card h',n0,'->',n1,'visible',vis);ok('min shorter',n1<n0-30);ok('min >=4 cards',vis>=4)
  ok('min has no wa',pg.evaluate("getComputedStyle(document.querySelector('.card .wa')).display")=='none')
  pg.screenshot(path='min.png')
  pg.click('#bnav button >> nth=-1') if False else None
  ok('no errors',not err);b.close()
finally: srv.terminate()
print('passed',sum(c for _,c in R),'failed',[n for n,c in R if not c])
