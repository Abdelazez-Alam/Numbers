import subprocess,time,os,base64
from playwright.sync_api import sync_playwright
DIR=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
srv=subprocess.Popen(['python3','-m','http.server','8778','-d',DIR],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(1);ok=0;bad=[]
def check(n,c):
    global ok
    if c: ok+=1
    else: bad.append(n);print('FAIL',n)
try:
  with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1200,'height':800})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8778/index.html');pg.wait_for_timeout(600)
    def jpg(i):
        d=pg.evaluate("i=>{const c=document.createElement('canvas');c.width=900;c.height=1200;const x=c.getContext('2d');for(let k=0;k<400;k++){x.fillStyle=`hsl(${(k*37+i*90)%360},70%,50%)`;x.fillRect(Math.random()*900,Math.random()*1200,80,80)}return c.toDataURL('image/jpeg',.95)}",i)
        return base64.b64decode(d.split(',')[1])
    fs=[{'name':f'm{i}.jpg','mimeType':'image/jpeg','buffer':jpg(i)} for i in range(3)]
    pg.click('#addItem');pg.wait_for_timeout(150);pg.fill('#iName','مطعم الشرق')
    pg.locator('#phones .ph-in').nth(0).fill('01199887766')
    pg.set_input_files('#galFile',fs);pg.wait_for_timeout(1500)
    check('3 thumbs',pg.locator('#galGrid .gt').count()==3)
    pg.click('#fItem button[type=submit]');pg.wait_for_timeout(600)
    check('badge',pg.locator('.gbtn').first.inner_text().find('(3)')>0)
    keys=pg.evaluate("[...IMG.keys()]");check('3 keys',len([k for k in keys if '~' in k])==3)
    check('size ok',pg.evaluate("[...IMG.values()].every(okImg)"))
    pg.click('.gbtn');pg.wait_for_timeout(300)
    check('viewer open',pg.evaluate("document.getElementById('dGal').open"))
    check('cnt 1/3',pg.inner_text('#gCnt').strip()=='1 / 3')
    pg.click('#gNext');check('cnt 2/3',pg.inner_text('#gCnt').strip()=='2 / 3')
    pg.click('#gPrev');pg.click('#gPrev');check('wrap 3/3',pg.inner_text('#gCnt').strip()=='3 / 3')
    pg.keyboard.press('Escape');pg.wait_for_timeout(200)
    # export contains gallery
    check('export imgs',pg.evaluate("Object.keys(exportData().imgs).filter(k=>k.includes('~')).length")==3)
    # edit: remove one
    pg.click('.card [data-edit]');pg.wait_for_timeout(200)
    check('edit shows 3',pg.locator('#galGrid .gt').count()==3)
    pg.click('#galGrid [data-gdel="0"]');pg.click('#fItem button[type=submit]');pg.wait_for_timeout(500)
    check('now 2',pg.evaluate("[...IMG.keys()].filter(k=>k.includes('~')).length")==2)
    # persists after reload
    pg.reload();pg.wait_for_timeout(900)
    check('persist',pg.evaluate("[...IMG.keys()].filter(k=>k.includes('~')).length")==2)
    # import roundtrip
    pg.evaluate("window.__d=JSON.parse(JSON.stringify(exportData()))")
    pg.evaluate("setImgs({})");check('cleared',pg.evaluate("IMG.size")==0)
    pg.evaluate("setImgs(window.__d.imgs)");check('restored',pg.evaluate("[...IMG.keys()].filter(k=>k.includes('~')).length")==2)
    # delete → trash → purge removes gallery
    pg.evaluate("const id=S.items[0].id;trashItem(S.items[0]);save();dropImgs([id]);");
    check('dropped',pg.evaluate("IMG.size")==0)
    check('no errors',not errs)
    b.close()
finally: srv.terminate()
print('passed',ok,'failed',bad)
