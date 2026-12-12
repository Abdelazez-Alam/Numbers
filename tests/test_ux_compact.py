import os
import subprocess,time
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8795','-d',os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
R=[];ok=lambda n,c:R.append((n,bool(c)))
try:
 with sync_playwright() as p:
  b=p.chromium.launch();c=b.new_context(viewport={'width':390,'height':844},has_touch=True);pg=c.new_page();err=[]
  pg.on('pageerror',lambda e:err.append(str(e)))
  pg.goto('http://localhost:8795/index.html');pg.wait_for_timeout(800)
  # add many records to force scrolling
  pg.evaluate("""()=>{const d=JSON.parse(localStorage.getItem('dalili_db_v1'));for(let i=0;i<20;i++)d.items.push({id:'x'+i,cat:d.cats[0].id,name:'سجل '+i,phones:['0100000'+String(1000+i)],addr:'',note:'',fav:0});localStorage.setItem('dalili_db_v1',JSON.stringify(d))}""")
  pg.reload();pg.wait_for_timeout(900)
  vis=pg.evaluate("[...document.querySelectorAll('.card')].filter(c=>{const r=c.getBoundingClientRect();return r.top>=0&&r.bottom<=844}).length")
  ok('>=2 full cards per screen (pills+filters take space)',vis>=2);print('cards visible',vis)
  ok('unrated stars hidden',pg.evaluate("getComputedStyle(document.querySelector('.stars.z')).display")=='none')
  ok('filters collapsed',pg.locator('#rateSel').count()==0)
  pg.click('[data-ftog]');pg.wait_for_timeout(200);ok('filters open',pg.locator('#rateSel').is_visible())
  pg.select_option('#rateSel','4');pg.wait_for_timeout(200);ok('badge count',pg.locator('[data-ftog]').inner_text().find('(1)')>=0)
  pg.click('[data-clearf]');pg.wait_for_timeout(200)
  pg.evaluate("document.querySelector('#content').scrollTop=600");pg.wait_for_timeout(500)
  ok('bnav hides on scroll down',pg.evaluate("document.querySelector('#bnav').classList.contains('hide')"))
  pg.evaluate("document.querySelector('#content').scrollTop=300");pg.wait_for_timeout(500)
  ok('bnav shows on scroll up',not pg.evaluate("document.querySelector('#bnav').classList.contains('hide')"))
  pg.screenshot(path='home5.png')
  ok('no errors',not err);b.close()
finally: srv.terminate()
print('passed',sum(c for _,c in R),'failed',[n for n,c in R if not c])
