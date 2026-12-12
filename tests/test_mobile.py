import subprocess,time
from playwright.sync_api import sync_playwright
import os;DIR=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
srv=subprocess.Popen(['python3','-m','http.server','8783','-d',DIR],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
ok=0;bad=[]
def check(n,c):
    global ok
    if c: ok+=1
    else: bad.append(n);print('FAIL',n)
U='http://localhost:8783/index.html'
try:
 with sync_playwright() as p:
  b=p.chromium.launch()
  for (w,h) in [(390,844),(360,740)]:
   ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,has_touch=True,is_mobile=True,user_agent='Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/124 Mobile Safari/537.36')
   pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
   pg.on('dialog',lambda d:d.accept())
   pg.goto(U);pg.wait_for_timeout(900)
   tag=f'{w}'
   check(tag+' no h-overflow',pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"))
   check(tag+' bnav visible',pg.locator('#bnav').is_visible())
   check(tag+' header buttons hidden',all(pg.locator(s).is_hidden() for s in ['#addItem','#addCat','#gear','#burger']))
   check(tag+' sheet offscreen',pg.evaluate("document.querySelector('aside').getBoundingClientRect().top>=innerHeight-2"))
   box=pg.locator('.card').first.bounding_box();check(tag+' card fits',box['x']>=0 and box['x']+box['width']<=w+1)
   check(tag+' edit/share/rm hidden, more visible',pg.locator('.card .ico[data-edit]').first.is_hidden() and pg.locator('.card .more').first.is_visible())
   check(tag+' call button tall',pg.locator('.card a.call').first.bounding_box()['height']>=42)
   if w==390: pg.screenshot(path='shots/home.png')
   # categories sheet
   pg.click('#bnav [data-bn=cats]');pg.wait_for_timeout(600)
   top=pg.evaluate("document.querySelector('aside').getBoundingClientRect().top")
   check(tag+' sheet opens',top<h-200)
   check(tag+' edit pencils visible',pg.locator('#nav .edt').first.is_visible())
   if w==390: pg.screenshot(path='shots/sheet.png')
   pg.locator('#nav .nav-i:has-text("سوبر ماركت") .edt').click();pg.wait_for_timeout(500)
   check(tag+' edit dialog prefilled',pg.input_value('#cName')=='سوبر ماركت')
   box=pg.locator('#dCat').bounding_box();check(tag+' dialog is bottom sheet',abs(box['y']+box['height']-h)<3)
   pg.fill('#cName','سوبر ماركت ٢');pg.locator('#dCat').evaluate("d=>d.dispatchEvent(new Event('input',{bubbles:true}))")
   # backdrop click must not discard typed text
   pg.mouse.click(10,60);pg.wait_for_timeout(300)
   check(tag+' backdrop ignored when dirty',pg.locator('#dCat').is_visible())
   pg.click('#fCat button[type=submit]');pg.wait_for_timeout(400)
   check(tag+' renamed',pg.evaluate("S.cats.some(c=>c.name==='سوبر ماركت ٢')"))
   # FAB add sheet + sticky save
   pg.click('#bnav .fab');pg.wait_for_timeout(500)
   sv=pg.locator('#fItem button[type=submit]').bounding_box()
   check(tag+' save visible in viewport',sv['y']+sv['height']<=h+1 and sv['y']>0)
   if w==390: pg.screenshot(path='shots/add.png')
   pg.fill('#iName','اختبار موبايل');pg.locator('#phones .ph-in').nth(0).fill('01666600001')
   pg.click('#fItem button[type=submit]');pg.wait_for_timeout(500)
   check(tag+' item saved',pg.evaluate("S.items.some(i=>i.name==='اختبار موبايل')"))
   # action sheet
   c=pg.locator('article.card',has_text='اختبار موبايل');c.locator('.more').click();pg.wait_for_timeout(400)
   check(tag+' action sheet',pg.locator('#dAct').is_visible() and pg.locator('#asBody [data-ac]').count()==10)
   if w==390: pg.screenshot(path='shots/actions.png')
   pg.click('#asBody [data-ac=edit]');pg.wait_for_timeout(400)
   check(tag+' edit opens from sheet',pg.input_value('#iName')=='اختبار موبايل')
   pg.click('#fItem .btn.gh');pg.wait_for_timeout(300)
   # swipe reveal via CDP touch
   cdp=ctx.new_cdp_session(pg)
   card=pg.locator('article.card',has_text='اختبار موبايل');card.scroll_into_view_if_needed();bb=card.bounding_box()
   y=bb['y']+bb['height']/2;x0=bb['x']+bb['width']-30
   cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x0,'y':y}]})
   for i in range(1,9):cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x0-i*18,'y':y}]})
   cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});pg.wait_for_timeout(500)
   tx=pg.evaluate("(()=>{const c=[...document.querySelectorAll('article.card')].find(a=>a.innerText.includes('اختبار موبايل'));return new DOMMatrix(getComputedStyle(c).transform).m41})()")
   check(tag+f' swipe reveals actions (tx={tx:.0f})',tx<=-100)
   if w==390: pg.screenshot(path='shots/swipe.png')
   # delete via swipe button
   pg.locator('.swb.d').first.evaluate("b=>b.closest('.swp').dataset.id") 
   pg.evaluate("(()=>{const w=[...document.querySelectorAll('.swp')].find(s=>s.innerText.includes('اختبار موبايل'));w.querySelector('.swb.d').click()})()");pg.wait_for_timeout(400)
   check(tag+' swipe delete',not pg.evaluate("S.items.some(i=>i.name==='اختبار موبايل')"))
   # bottom nav fav/all highlight
   pg.click('#bnav [data-bn=fav]');pg.wait_for_timeout(300)
   check(tag+' fav tab on',pg.locator('#bnav [data-bn=fav].on').count()==1 and pg.evaluate("S.items.filter(i=>i.fav).length")==pg.locator('article.card').count())
   pg.click('#bnav [data-bn=set]');pg.wait_for_timeout(500)
   check(tag+' settings sheet',pg.locator('#dSet').is_visible())
   check(tag+' no errors',not errs)
   if errs:print(errs[:4])
   ctx.close()
  b.close()
finally: srv.terminate()
print('passed',ok,'failed',len(bad),bad)
