import subprocess,time,os
from playwright.sync_api import sync_playwright
DIR=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
srv=subprocess.Popen(['python3','-m','http.server','8780','-d',DIR],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
ok=0;bad=[]
def check(n,c):
    global ok
    if c: ok+=1
    else: bad.append(n);print('FAIL',n)
try:
  with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1200,'height':800})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8780/index.html');pg.wait_for_timeout(600)
    f=lambda a:pg.evaluate("a=>fbUrl(a)",a)
    check('plain','https://www.facebook.com/abc' in f('facebook.com/abc') or f('facebook.com/abc')=='https://facebook.com/abc')
    check('m.fb',f('m.facebook.com/x').startswith('https://m.facebook.com/'))
    check('fb.me',f('https://fb.me/x')=='https://fb.me/x')
    check('evil',f('https://evil.com/facebook.com')=='')
    check('evil2',f('https://facebook.com.evil.com/x')=='')
    check('js',f('javascript:alert(1)')=='')
    check('http->https',f('http://facebook.com/x').startswith('https://'))
    def add(name,ph,fb):
        pg.click('#addItem');pg.wait_for_timeout(120);pg.fill('#iName',name);pg.locator('#phones .ph-in').nth(0).fill(ph);pg.fill('#iFb',fb);pg.click('#fItem button[type=submit]');pg.wait_for_timeout(400)
    add('مطعم الفيسبوك','01188776655','evil.com/x')
    check('rejected stays open',pg.evaluate("document.getElementById('dItem').open"))
    pg.fill('#iFb','facebook.com/myrest');pg.click('#fItem button[type=submit]');pg.wait_for_timeout(500)
    check('saved',pg.evaluate("S.items[0].fb")=='https://facebook.com/myrest')
    check('link shown',pg.locator('a.fbl').count()==1 and pg.get_attribute('a.fbl','rel')=='noopener noreferrer')
    pg.click('.card [data-edit]');pg.wait_for_timeout(200)
    check('edit prefilled',pg.input_value('#iFb')=='https://facebook.com/myrest')
    check('clean drops bad',pg.evaluate("clean({cats:[{id:'c',name:'x',icon:'a',color:'#fff'}],items:[{id:'i',cat:'c',name:'n',phones:['0100'],fb:'javascript:1'}]}).items[0].fb")is None)
    check('no errors',not errs)
    b.close()
finally: srv.terminate()
print('passed',ok,'failed',bad)
