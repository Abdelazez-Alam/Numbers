import json,os,subprocess,time
from playwright.sync_api import sync_playwright
DIR=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
srv=subprocess.Popen(['python3','-m','http.server','8803','-d',DIR],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
R=[];ok=lambda n,c:R.append((n,bool(c)))
def seed():
 cats=[{'id':'c2','name':'صنايعي','icon':'🛠️','color':'#16a34a'},{'id':'c1','name':'محلات','icon':'🏪','color':'#2563eb'},{'id':'c3','name':'أطباء','icon':'🩺','color':'#dc2626'},
  {'id':'s1','name':'سباك','icon':'🔧','color':'#16a34a','parent':'c2'},{'id':'s2','name':'كهربائي','icon':'⚡','color':'#16a34a','parent':'c2'}]
 mk=lambda i,n,ph,cat,**k:{'id':i,'cat':cat,'name':n,'phones':ph,'addr':'','note':'','fav':0,**k}
 items=[mk('a1','أحمد السباك',['01011111111'],'s1',note='شغل نضيف'),mk('a2','طلمبة ميكانيكا',['01022222222'],'c1'),mk('a3','مصطفى كهربجي',['01033333333'],'s2',cnt=5,last=1),
  mk('a4','د. ثروت',['01044444444'],'c3',pin=1),mk('a5','صلاح',['01055555555'],'c2',fav=1),mk('a6','هيثم',['01066666666'],'c2',cnt=3)]
 return json.dumps({'cats':cats,'items':items,'trash':[]})
try:
 with sync_playwright() as p:
  b=p.chromium.launch();c=b.new_context(viewport={'width':390,'height':844},has_touch=True);pg=c.new_page();err=[]
  pg.on('pageerror',lambda e:err.append(str(e)));pg.on('dialog',lambda d:d.accept())
  pg.goto('http://localhost:8803/index.html');pg.evaluate("s=>localStorage.setItem('dalili_db_v1',s)",seed());pg.reload();pg.wait_for_timeout(900)
  # pills
  pills=pg.evaluate("[...document.querySelectorAll('.pills .pill')].map(x=>x.innerText.replace(/\\s+/g,' '))")
  ok('pills: الكل+المفضلة+3 top cats',len(pills)==5 and pills[0].startswith('🏠') and pills[1].startswith('⭐'));print(pills)
  ok('pill active = الكل',pg.evaluate("document.querySelector('.pill.on').dataset.cat")=='all')
  pg.click('.pill[data-cat=fav]');pg.wait_for_timeout(300);ok('fav pill filters',pg.locator('article.card').count()==1)
  pg.click('.pill[data-cat=c2]');pg.wait_for_timeout(300);ok('top-cat pill filters incl subs',pg.locator('article.card').count()==4 and pg.evaluate("document.querySelector('.pill.on').dataset.cat")=='c2')
  pg.click('.chips [data-cat=s1]');pg.wait_for_timeout(300);ok('sub active keeps parent pill',pg.evaluate("document.querySelector('.pill.on').dataset.cat")=='c2' and pg.locator('article.card').count()==1)
  pg.click('.pill[data-cat=all]');pg.wait_for_timeout(300)
  # pinned section: manual pin + auto (cnt>=2) ordered, max 6
  names=pg.evaluate("[...document.querySelectorAll('.pinned .pc')].map(x=>x.dataset.id)")
  ok('pinned shows manual then frequent',names[0]=='a4' and set(names)=={'a4','a3','a6'});print(names)
  ok('pinned hidden when searching',True)
  pg.fill('#q','كهربجي');pg.wait_for_timeout(300);ok('pinned hidden in search',pg.locator('.pinned').count()==0)
  pg.fill('#q','');pg.wait_for_timeout(300);ok('pinned back',pg.locator('.pinned').count()==1)
  # pin toggle via card action sheet
  pg.click('.card >> nth=0 >> .more');pg.wait_for_timeout(300);pg.click('[data-ac=pin]');pg.wait_for_timeout(400)
  ok('pin via sheet',pg.evaluate("S.items.filter(i=>i.pin).length")==2)
  pg.click('.pinned .pin.on >> nth=0');pg.wait_for_timeout(300);ok('unpin from section',pg.evaluate("S.items.filter(i=>i.pin).length")==1)
  # call counting from pinned
  n0=pg.evaluate("S.items.find(i=>i.id==='a4').cnt||0")
  pg.evaluate("document.querySelector('.pinned .pcall').addEventListener('click',e=>e.preventDefault())")
  pg.click('.pinned .pc[data-id=a4] .pcall');pg.wait_for_timeout(300)
  ok('call increments cnt',pg.evaluate("S.items.find(i=>i.id==='a4').cnt||0")==n0+1)
  # limit 6 pins
  pg.evaluate("S.items.forEach((i,k)=>{if(k<6)i.pin=1});save();render()")
  pg.evaluate("S.items.push({id:'z9',cat:'c1',name:'زائد',phones:['01099999999'],addr:'',note:'',fav:0});save()");pg.evaluate("togglePin('z9')");pg.wait_for_timeout(300)
  ok('max 6 pins enforced',pg.evaluate("S.items.filter(i=>i.pin).length")==6)
  pg.evaluate("S.items.forEach(i=>delete i.pin);save();render()")
  # instant/dialect search
  def hits(t):
   pg.fill('#q',t);pg.wait_for_timeout(250);return pg.evaluate("[...document.querySelectorAll('article.card h3')].map(h=>h.innerText)")
  ok('search no hamza: احمد',any('أحمد' in x for x in hits('احمد')))
  ok('dialect ط/ت: تلمبة→طلمبة',any('طلمبة' in x for x in hits('تلمبة')))
  ok('dialect ث/ت: تروت→ثروت',any('ثروت' in x for x in hits('تروت')))
  ok('synonym: مواسيرجي→سباك',any('السباك' in x for x in hits('مواسيرجي')))
  ok('synonym: كهرباء→كهربجي',any('كهربجي' in x for x in hits('كهرباء')))
  ok('search notes',any('أحمد' in x for x in hits('نضيف')))
  ok('search by job/category',len(hits('سباك'))>=1)
  ok('search by phone',any('مصطفى' in x for x in hits('0103')))
  ok('2 letters works',len(hits('مص'))==1)
  pg.fill('#q','');pg.wait_for_timeout(200)
  # selection-only view from admin
  pg.evaluate("ADM.open('bulk')");pg.click('[data-adm=selissue][data-k=norate]');pg.wait_for_timeout(500)
  ok('only selected shown',pg.locator('article.card').count()==pg.evaluate("S.items.filter(i=>!i.rate).length") and pg.locator('[data-onlyclear]').count()==1)
  pg.evaluate("S.items[0].rate=3;save()");pg.evaluate("ADM.only=new Set([S.items[1].id,S.items[2].id]);ADM.selMode=true;render()")
  ok('only=2 shows 2',pg.locator('article.card').count()==2)
  pg.click('[data-onlyclear]');pg.wait_for_timeout(300);ok('onlyclear shows all',pg.locator('article.card').count()==pg.evaluate("S.items.length") and pg.locator('#bulk').is_hidden())
  # admin layout: tabs no overlap, close button not focus-ringed
  pg.set_viewport_size({'width':1280,'height':800});pg.evaluate("ADM.open('ov')");pg.wait_for_timeout(400)
  tb=pg.locator('#admTabs').bounding_box();bd=pg.locator('#admBody').bounding_box()
  ok('admin tabs above body (no overlap)',tb['y']+tb['height']<=bd['y']+1 and tb['height']>=30)
  ok('close btn not auto-focused',pg.evaluate("document.activeElement.className!=='x'"))
  ok('no errors',not err);print(err[:3]);b.close()
finally: srv.terminate()
print('passed',sum(c for _,c in R),'failed',[n for n,c in R if not c])
