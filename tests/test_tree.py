import subprocess,time,json
from playwright.sync_api import sync_playwright
import os;DIR=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
srv=subprocess.Popen(['python3','-m','http.server','8781','-d',DIR],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
ok=0;bad=[]
def check(n,c):
    global ok
    if c: ok+=1
    else: bad.append(n);print('FAIL',n)
U='http://localhost:8781/index.html'
try:
 with sync_playwright() as p:
  b=p.chromium.launch();ctx=b.new_context(accept_downloads=True,viewport={'width':1200,'height':900});pg=ctx.new_page()
  errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
  dl=[]
  pg.on('dialog',lambda d:(dl.append(d.message),d.accept()))
  pg.goto(U);pg.wait_for_timeout(600)
  # 1 tree nav
  check('top has chevron',pg.locator('[data-chev]').count()==1)
  pg.click('#nav .nav-i:has-text("صنايعي")');pg.wait_for_timeout(200)
  check('subs shown',pg.locator('#nav .nav-i.sub').count()==3)
  check('parent lists 3 items',pg.locator('article.card').count()==3)
  pg.click('#nav .nav-i.sub:has-text("سباك")');pg.wait_for_timeout(200)
  check('sub lists 1',pg.locator('article.card').count()==1)
  check('breadcrumb title','صنايعي › سباك' in pg.locator('.top h2').inner_text())
  pg.click('[data-chev]');pg.wait_for_timeout(100)
  check('collapse',pg.locator('#nav .nav-i.sub').count()==0)
  pg.click('[data-chev]');pg.wait_for_timeout(100)
  # 2 item form grouped select + create sub from form with similar name
  pg.click('#addItem');pg.wait_for_timeout(150)
  check('optgroup',pg.locator('#iCat optgroup').count()==1)
  pg.click('#newCatIn');pg.fill('#cName','سباكة');pg.click('#fCat button[type=submit]');pg.wait_for_timeout(250)
  check('similar prompt shown',any('مشابه' in m for m in dl))
  check('reused existing (no new sub)',pg.locator('#iCat option',has_text='سباك').count()==1 and 'سباك' in pg.locator('#iCat option:checked').inner_text())
  pg.click('#newCatIn');pg.fill('#cName','دهان');pg.click('#fCat button[type=submit]');pg.wait_for_timeout(250)
  check('new sub created and selected','دهان' in pg.locator('#iCat option:checked').inner_text())
  pg.fill('#iName','عم دهان');pg.locator('#phones .ph-in').nth(0).fill('01577700001');pg.click('#fItem button[type=submit]');pg.wait_for_timeout(250)
  check('saved under sub',pg.locator('article.card',has_text='عم دهان').count()==1)
  # exact (with tashkeel/ال) duplicate sub reuse
  pg.click('#addCat');pg.select_option('#cPar',label=None) if False else None
  pg.locator('#cPar').select_option(index=1);pg.fill('#cName','الدهّان');pg.click('#fCat button[type=submit]');pg.wait_for_timeout(250)
  # 3 rating + last contact
  card=pg.locator('article.card',has_text='عم دهان')
  card.locator('[data-rate="4"]').click();pg.wait_for_timeout(200)
  check('rating 4',pg.locator('article.card',has_text='عم دهان').locator('.st.on').count()==4)
  pg.evaluate("document.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault()},true)")
  pg.locator('article.card',has_text='عم دهان').locator('a.call').click();pg.wait_for_timeout(1000)
  check('last contact shown','آخر تواصل' in pg.locator('article.card',has_text='عم دهان').inner_text())
  # 4 share
  pg.evaluate("navigator.share=async d=>{window.__s=d}")
  pg.locator('article.card',has_text='عم دهان').locator('[data-share]').click();pg.wait_for_timeout(200)
  s=pg.evaluate("window.__s")
  check('share text',s and 'عم دهان' in s['text'] and '01577700001' in s['text'] and 'صنايعي › دهان' in s['text'])
  # 5 vcard
  pg.click('#gear');pg.wait_for_timeout(200)
  with pg.expect_download() as d:pg.click('[data-act=vcf]')
  v=open(d.value.path(),encoding='utf-8').read()
  check('vcf content','BEGIN:VCARD' in v and 'TEL;TYPE=CELL:01577700001' in v and 'FN:عم دهان' in v)
  # sort options
  pg.select_option('[data-sel=sort]','rate');pg.keyboard.press('Escape');pg.wait_for_timeout(200)
  pg.click('#nav .nav-i[data-id=all]');pg.wait_for_timeout(200)
  check('sort by rating first',pg.locator('article.card').first.inner_text().find('عم دهان')>=0)
  # 6 delete parent with kids -> two confirms path: first accept = delete all
  dl.clear()
  pg.click('#nav .nav-i:has-text("صنايعي")');pg.wait_for_timeout(150)
  pg.locator('#nav .nav-i:has-text("صنايعي")').first.hover();pg.locator('#nav [data-id]:has-text("صنايعي") .del').first.click(force=True);pg.wait_for_timeout(300)
  check('parent delete prompt mentions subs',any('تصنيفًا فرعيًا' in m for m in dl))
  check('all moved to trash',pg.locator('#nav .nav-i[data-id=trash] .ct').inner_text()=='4')
  # restore recreates parent+sub
  pg.click('#nav .nav-i[data-id=trash]');pg.wait_for_timeout(200)
  pg.locator('article.card',has_text='عم دهان').locator('[data-restore]').click();pg.wait_for_timeout(300)
  pg.click('#nav .nav-i:has-text("صنايعي")');pg.wait_for_timeout(200)
  check('restored under recreated parent',pg.locator('#nav .nav-i.sub:has-text("دهان")').count()==1)
  # 7 legacy jobs migration + similar merge + clean() hardening via localStorage
  legacy={'cats':[{'id':'c1','name':'صنايعي','icon':'🛠️','color':'#2563eb'},{'id':'c2','name':'ورش','icon':'🏭','color':'#e11d48','parent':'c2'},{'id':'c3','name':'x','icon':'x','color':'#e11d48','parent':'c4'},{'id':'c4','name':'y','icon':'y','color':'#e11d48','parent':'c3'},{'id':'c5','name':'سباك','icon':'🚿','color':'#2563eb','parent':'c1'},{'id':'c6','name':'سبّاك','icon':'🚿','color':'#2563eb','parent':'c1'},{'id':'c7','name':'z','icon':'z','color':'#2563eb','parent':'c5'}],
   'items':[{'id':'a1','cat':'c1','name':'ع1','job':'كهربائي','phone':'01000000001'},{'id':'a2','cat':'c1','name':'ع2','job':'كهربائى','phone':'01000000002'},{'id':'a3','cat':'c1','name':'ع3','job':'الكهربائي','phone':'01000000003'},{'id':'a4','cat':'c1','name':'ع4','job':'نجار','phone':'01000000004'}],'trash':[]}
  pg.evaluate("d=>localStorage.setItem('dalili_db_v1',JSON.stringify(d))",legacy);pg.reload();pg.wait_for_timeout(600)
  cats=pg.evaluate("JSON.parse(localStorage.getItem('dalili_db_v1')||'{}')")
  st=pg.evaluate("(()=>{try{return JSON.stringify(S.cats.map(c=>[c.id,c.parent||'']))}catch(e){return ''}})()")
  check('banner for legacy',pg.locator('#tips .tip',has_text='مهنة نصية').count()==1)
  # hardening: c2 self-parent -> top; c3/c4 cycle -> both top; c7 under sub -> top
  cp=dict(json.loads(pg.evaluate("localStorage.getItem('dalili_db_v1')") or '{}').get('cats',[]) and [(c['id'],c.get('parent','')) for c in json.loads(pg.evaluate("localStorage.getItem('dalili_db_v1')"))['cats']])
  # storage not yet re-saved; read via UI nav instead
  pg.click('#gear');pg.click('[data-act=org]');pg.wait_for_timeout(300)
  rows=pg.locator('#orgBody [data-gi]')
  check('2 job groups (variants merged)',rows.count()==2)
  txt=pg.locator('#orgBody').inner_text()
  check('variants listed','يُدمج' in txt)
  check('similar pair detected','≈' in txt)
  pg.click('[data-org=apply]');pg.wait_for_timeout(400)
  pg.keyboard.press('Escape');pg.wait_for_timeout(200)
  pg.click('#nav .nav-i:has-text("صنايعي")');pg.wait_for_timeout(200)
  names=pg.locator('#nav .nav-i.sub .nm').all_inner_texts()
  check('subs created',any('كهربائ' in n for n in names) and any('نجار' in n for n in names))
  check('one electrician sub',sum('كهربائ' in n for n in names)==1)
  check('banner gone',pg.locator('#tips .tip',has_text='مهنة نصية').count()==0)
  # merge similar سباك/سبّاك
  pg.click('#gear');pg.click('[data-act=org]');pg.wait_for_timeout(300)
  btn=pg.locator('[data-org=merge]').first;btn.click();pg.wait_for_timeout(400)
  check('pair gone after merge',pg.locator('#orgBody').inner_text().count('≈')==0)
  pg.keyboard.press('Escape')
  # 8 backup reminder
  pg.evaluate("localStorage.setItem('dalili_settings_v1',JSON.stringify({since:Date.now()-9*864e5,lb:0}))");pg.reload();pg.wait_for_timeout(500)
  check('backup banner',pg.locator('#tips .tip',has_text='نسخة احتياطية').count()==1)
  with pg.expect_download() as d2:pg.click('[data-tip=bk]')
  pg.wait_for_timeout(300)
  check('banner cleared after export',pg.locator('#tips .tip',has_text='نسخة احتياطية').count()==0)
  check('no errors',not errs)
  if errs:print(errs[:5])
  b.close()
finally: srv.terminate()
print('passed',ok,'failed',len(bad),bad)
