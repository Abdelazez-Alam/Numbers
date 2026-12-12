import subprocess,time,json,gzip
from playwright.sync_api import sync_playwright
import os;DIR=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
srv=subprocess.Popen(['python3','-m','http.server','8782','-d',DIR],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
ok=0;bad=[]
def check(n,c):
    global ok
    if c: ok+=1
    else: bad.append(n);print('FAIL',n)
try:
 with sync_playwright() as p:
  b=p.chromium.launch();ctx=b.new_context(accept_downloads=True,viewport={'width':1200,'height':900});pg=ctx.new_page()
  errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
  dl=[];pg.on('dialog',lambda d:(dl.append(d.message),d.accept()))
  pg.goto('http://localhost:8782/index.html');pg.wait_for_timeout(600)
  # 1 edit category: rename sub, icon
  pg.click('#nav .nav-i:has-text("صنايعي")');pg.wait_for_timeout(150)
  pg.click('#nav .nav-i.sub:has-text("نجار")');pg.wait_for_timeout(150)
  pg.click('[data-editcat]');pg.wait_for_timeout(150)
  check('dialog prefilled',pg.input_value('#cName')=='نجار' and pg.locator('#tCat').inner_text()=='تعديل التصنيف')
  check('color hidden for sub',pg.locator('#cColW').is_hidden())
  pg.fill('#cName','نجار موبيليا');pg.click('#emojis [data-e="🔨"]');pg.click('#fCat button[type=submit]');pg.wait_for_timeout(250)
  check('renamed in nav',pg.locator('#nav .nav-i.sub:has-text("نجار موبيليا")').count()==1)
  # conflict
  pg.click('[data-editcat]');pg.fill('#cName','الكهربائي');pg.click('#fCat button[type=submit]');pg.wait_for_timeout(250)
  check('conflict blocked',pg.locator('#dCat').is_visible() and 'بنفس الاسم' in pg.locator('#dCat .toast').inner_text())
  pg.keyboard.press('Escape');pg.wait_for_timeout(100)
  # move sub to top-level
  pg.click('[data-editcat]');pg.select_option('#cPar','');pg.wait_for_timeout(100)
  check('color shown for top',pg.locator('#cColW').is_visible())
  pg.click('#cCols [data-col="#e11d48"]');pg.click('#fCat button[type=submit]');pg.wait_for_timeout(250)
  check('now top level',pg.locator('#nav .rowx .nav-i:has-text("نجار موبيليا")').count()==1)
  # parent with kids cannot become sub
  pg.click('#nav .nav-i:has-text("صنايعي")');pg.wait_for_timeout(150)
  pg.click('[data-editcat]');pg.wait_for_timeout(100)
  check('parent select only top option for parent with kids',pg.locator('#cPar option').count()==1)
  pg.keyboard.press('Escape')
  # 2 area: add items, unify variants
  def add(name,ph,area,rate=0,cat=None):
      pg.click('#addItem');pg.wait_for_timeout(120);pg.fill('#iName',name)
      pg.locator('#phones .ph-in').nth(0).fill(ph);pg.fill('#iArea',area)
      if rate:pg.click(f'#iStars [data-fr="{rate}"]')
      pg.click('#fItem button[type=submit]');pg.wait_for_timeout(250)
  pg.click('#nav .nav-i[data-id=all]')
  add('ا1','01600000001','المعادي',5)
  add('ا2','01600000002','المعاديّ',2)       # same normalized -> reuse
  add('ا3','01600000003','فيصل',4)
  areas=pg.evaluate("[...new Set(S.items.map(i=>i.area).filter(Boolean))]")
  check('variants unified',sorted(areas)==['المعادي','فيصل'])
  check('rating saved from form',pg.evaluate("S.items.find(i=>i.name==='ا1').rate")==5)
  pg.click('#nav .nav-i[data-id=all]');pg.wait_for_timeout(200)
  (pg.click('[data-ftog]') if not pg.locator('#areaSel').is_visible() else 0);pg.wait_for_timeout(150);pg.select_option('#areaSel',label='المعادي (2)');pg.wait_for_timeout(200)
  check('area filter',pg.locator('article.card').count()==2)
  pg.select_option('#rateSel','4');pg.wait_for_timeout(200)
  check('area+rating filter',pg.locator('article.card').count()==1 and 'ا1' in pg.locator('article.card').inner_text())
  pg.click('[data-clearf]');pg.wait_for_timeout(200)
  check('filters cleared',pg.locator('article.card').count()>=9)
  pg.fill('#q','فيصل');pg.wait_for_timeout(300)
  check('search by area',pg.locator('article.card',has_text='ا3').count()==1)
  pg.fill('#q','');pg.wait_for_timeout(200)
  # similar area prompt
  dl.clear();add('ا4','01600000004','معادى')   # normalizes ى->ي, drops ال? 'معادي' vs 'المعادي' -> ckey equal
  check('ال/ى variant reused',pg.evaluate("S.items.find(i=>i.name==='ا4').area")=='المعادي')
  # 3 gzip backup
  pg.click('#gear');pg.wait_for_timeout(200)
  with pg.expect_download() as d:pg.click('[data-act=exp]')
  path=d.value.path();raw=open(path,'rb').read()
  check('gz name',d.value.suggested_filename=='dalili-backup.json.gz')
  check('gz magic',raw[:2]==b'\x1f\x8b')
  data=json.loads(gzip.decompress(raw))
  check('gz content',len(data['items'])>=9 and any(i.get('area')=='فيصل' for i in data['items']))
  plain=len(json.dumps(data).encode());check('smaller than plain',len(raw)<plain)
  pg.keyboard.press('Escape')
  # import gz after wiping
  pg.click('#gear');pg.click('[data-act=wipe]');pg.wait_for_timeout(300);pg.keyboard.press('Escape')
  check('wiped',pg.evaluate("S.items.length")==0)
  pg.set_input_files('#file',path);pg.wait_for_timeout(500);pg.click('#iReplace');pg.wait_for_timeout(800)
  check('import gz restores',pg.evaluate("S.items.length")==len(data['items']))
  # import plain json still works
  open('/tmp/plain.json','w',encoding='utf-8').write(json.dumps(data))
  pg.click('#gear');pg.click('[data-act=wipe]');pg.wait_for_timeout(300);pg.keyboard.press('Escape')
  pg.set_input_files('#file','/tmp/plain.json');pg.wait_for_timeout(500);pg.click('#iReplace');pg.wait_for_timeout(800)
  check('import plain restores',pg.evaluate("S.items.length")==len(data['items']))
  # bad file
  open('/tmp/bad.gz','wb').write(b'\x1f\x8bgarbage');pg.set_input_files('#file','/tmp/bad.gz');pg.wait_for_timeout(500)
  check('bad gz rejected',pg.evaluate("S.items.length")==len(data['items']) and 'غير صالح' in pg.locator('.toast').inner_text())
  check('no errors',not errs)
  if errs:print(errs[:5])
  b.close()
finally: srv.terminate()
print('passed',ok,'failed',len(bad),bad)
