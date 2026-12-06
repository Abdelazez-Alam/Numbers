import subprocess,time,sys
from playwright.sync_api import sync_playwright
import os;DIR=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
srv=subprocess.Popen(['python3','-m','http.server','8777','-d',DIR],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(1)
ok=0;bad=[]
def check(name,cond):
    global ok
    if cond: ok+=1
    else: bad.append(name); print('FAIL',name)
try:
  with sync_playwright() as p:
    b=p.chromium.launch()
    pg=b.new_page(viewport={'width':1200,'height':800})
    errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.goto('http://localhost:8777/index.html'); pg.wait_for_timeout(600)
    def add(name,phones):
        pg.click('#addItem'); pg.wait_for_timeout(150)
        pg.fill('#iName',name)
        inputs=pg.locator('#phones .ph-in')
        for _ in range(inputs.count()-1): pass
        # clear rows to exactly len(phones)
        while pg.locator('#phones .ph-in').count()>1: pg.click('#phones .phx >> nth=-1')
        pg.locator('#phones .ph-in').nth(0).fill(phones[0] if phones else '')
        for ph in phones[1:]:
            pg.click('#addPh'); pg.locator('#phones .ph-in').last.fill(ph)
        pg.click('#fItem button[type=submit]'); pg.wait_for_timeout(200)
    # 1) add with two numbers
    add('اختبار واحد',['01055501234','0224567890'])
    card=pg.locator('article.card',has_text='اختبار واحد')
    check('card exists',card.count()==1)
    check('two phone rows',card.locator('.row.ph').count()==2)
    check('call link primary',card.locator('a.call').get_attribute('href')=='tel:01055501234')
    check('wa primary 201012',card.locator('a.wa').get_attribute('href')=='https://wa.me/201055501234')
    # 2) duplicate of first number in international form -> refused, dialog stays
    pg.click('#addItem'); pg.fill('#iName','اختبار اثنين')
    pg.locator('#phones .ph-in').nth(0).fill('0020 10 55501234'); pg.wait_for_timeout(100)
    check('dup intl blocks (msg)',pg.locator('#iErr').is_visible() and 'مسجّل' in pg.locator('#iErr').inner_text())
    check('dup marks input 0',pg.locator('#phones .ph-in').nth(0).get_attribute('class').find('bad')>=0)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    # 3) second number of an existing record used in another record -> dup on second input
    pg.click('#addItem'); pg.fill('#iName','اختبار ثلاثة')
    pg.locator('#phones .ph-in').nth(0).fill('01199999999')
    pg.click('#addPh'); pg.locator('#phones .ph-in').last.fill('+20 224567890')
    pg.wait_for_timeout(100)
    check('dup on 2nd input',pg.locator('#phones .ph-in').nth(1).get_attribute('class').find('bad')>=0)
    check('first input not bad',pg.locator('#phones .ph-in').nth(0).get_attribute('class').find('bad')<0)
    pg.locator('#phones .ph-in').last.fill('01188888888'); pg.wait_for_timeout(100)
    check('clears when fixed',pg.locator('#iErr').is_hidden())
    pg.click('#fItem button[type=submit]'); pg.wait_for_timeout(200)
    check('third saved',pg.locator('article.card',has_text='اختبار ثلاثة').count()==1)
    # 4) WhatsApp for 0020 and +20 forms
    add('اختبار أربعة',['0020225555555'])
    c4=pg.locator('article.card',has_text='اختبار أربعة')
    check('wa from 0020',c4.locator('a.wa').get_attribute('href')=='https://wa.me/20225555555')
    # 5) search variants
    def search(t):
        pg.fill('#q',t); pg.wait_for_timeout(400)
        return [x.inner_text() for x in pg.locator('article.card').all()]
    check('search +20 prefix', any('اختبار واحد' in s for s in search('+201055')))
    check('search 0020 for landline', any('اختبار أربعة' in s for s in search('0020225')))
    check('search 2nd number', any('اختبار واحد' in s for s in search('0224567')))
    check('search 3-digit no phone match', not any('اختبار واحد' in s for s in search('010')))
    pg.fill('#q',''); pg.wait_for_timeout(300)
    # 6) edit: remove second number
    card=pg.locator('article.card',has_text='اختبار واحد')
    card.locator('button[data-edit]').click(); pg.wait_for_timeout(150)
    pg.click('#phones .phx >> nth=-1'); pg.wait_for_timeout(50)
    check('edit shows one input',pg.locator('#phones .ph-in').count()==1)
    pg.click('#fItem button[type=submit]'); pg.wait_for_timeout(200)
    check('after edit one phone',pg.locator('article.card',has_text='اختبار واحد').locator('.row.ph').count()==1)
    # 7) persist + reload keeps phones
    pg.reload(); pg.wait_for_timeout(600)
    check('reload keeps phones',pg.locator('article.card',has_text='اختبار ثلاثة').locator('.row.ph').count()==2)
    check('demo phones migrated',pg.locator('article.card',has_text='أحمد حسن').locator('.row.ph').count()==1)
    # 8) image orphan pruned on load
    pg.evaluate("""()=>new Promise(r=>{const q=indexedDB.open('dalili_img',1);q.onsuccess=()=>{const t=q.result.transaction('img','readwrite');t.objectStore('img').put('data:image/jpeg;base64,AAAA','ORPHAN123');t.oncomplete=()=>r()}})""")
    pg.reload(); pg.wait_for_timeout(800)
    left=pg.evaluate("""()=>new Promise(r=>{const q=indexedDB.open('dalili_img',1);q.onsuccess=()=>{const g=q.result.transaction('img').objectStore('img').get('ORPHAN123');g.onsuccess=()=>r(g.result===undefined)}})""")
    check('orphan image pruned',left)
    check('no page errors',not errs)
    if errs: print(errs[:5])
    b.close()
finally:
    srv.terminate()
print('passed',ok,'failed',len(bad),bad)
