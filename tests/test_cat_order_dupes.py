import os,subprocess,time
from playwright.sync_api import sync_playwright
DIR=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
srv=subprocess.Popen(['python3','-m','http.server','8798','-d',DIR],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
R=[];ok=lambda n,c:R.append((n,bool(c)))
SEED="""()=>{localStorage.setItem('dalili_db_v1',JSON.stringify({cats:[
{id:'c1',name:'محلات',icon:'🏪',color:'#2563eb'},{id:'c2',name:'صنايعي',icon:'🛠️',color:'#16a34a'},{id:'c3',name:'أطباء',icon:'🩺',color:'#dc2626'},
{id:'s1',name:'كهربائي',icon:'⚡',color:'#16a34a',parent:'c2'},{id:'s2',name:'سباك',icon:'🔧',color:'#16a34a',parent:'c2'},{id:'s3',name:'نجار',icon:'🪚',color:'#16a34a',parent:'c2'}],items:[],trash:[]}))}"""
try:
 with sync_playwright() as p:
  b=p.chromium.launch();c=b.new_context(viewport={'width':1280,'height':800});pg=c.new_page();err=[]
  pg.on('pageerror',lambda e:err.append(str(e)));pg.on('dialog',lambda d:(msgs.append(d.message),d.accept()))
  msgs=[]
  pg.goto('http://localhost:8798/index.html');pg.evaluate(SEED);pg.reload();pg.wait_for_timeout(700)
  tops=pg.evaluate("[...document.querySelectorAll('#nav .grp > .rowx .n, #nav .grp > .rowx .nm')].map(x=>x.innerText.trim())")
  names=pg.evaluate("topCats().map(c=>c.name)");ok('tops alphabetical',names==sorted(names,key=lambda x:x.replace('أ','ا')) and names[0]=='أطباء');print(names)
  ok('subs alphabetical',pg.evaluate("subsOf('c2').map(c=>c.name)")==['سباك','كهربائي','نجار'])
  ok('stem سباكة~سباك',pg.evaluate("similar('سباكة','سباك')"))
  ok('stem سباكين~سباك',pg.evaluate("similar('سبّاكين','سباك')"))
  ok('syn مواسيرجي~سباك',pg.evaluate("similar('مواسيرجي','سباك')"))
  ok('syn كهرباء~كهربائي',pg.evaluate("similar('كهرباء','كهربائي')"))
  ok('different not similar',not pg.evaluate("similar('سباك','نجار')") and not pg.evaluate("similar('صيدلية','مدرسة')"))
  ok('catsSorted order',pg.evaluate("catsSorted().map(c=>c.id)")[:4]==['c3','c2','s2','s1'])
  pg.evaluate("openCat()");pg.fill('#cName','سباكة');pg.wait_for_timeout(200)
  ok('live suggestion shown',pg.locator('#cSug .sg').count()>=1 and 'سباك' in pg.inner_text('#cSug'))
  pg.fill('#cName','نجارة');ok('suggest نجار',('نجار' in pg.inner_text('#cSug')))
  pg.fill('#cName','صيدليات');ok('no suggestion unrelated',pg.locator('#cSug').is_hidden())
  # cross-level: create top-level "سباكة" -> should match sub سباك and, on accept, reuse it
  pg.fill('#cName','سباكة');pg.click('#cSug [data-use]');pg.wait_for_timeout(300)
  n=pg.evaluate("S.cats.length");ok('use existing no new cat',n==6)
  ok('active is the existing sub',pg.evaluate("active")=='s2')
  # submit similar name in a different parent -> confirm prompt, accept = reuse
  msgs.clear();pg.evaluate("openCat()");pg.fill('#cName','كهرباء');pg.click('#cSave');pg.wait_for_timeout(300)
  ok('confirm shown cross-level',any('مشابه' in m and 'صنايعي › كهربائي' in m for m in msgs));ok('still 6 cats',pg.evaluate("S.cats.length")==6)
  # org tool cross-level pairs
  pg.evaluate("S.cats.push({id:'x9',name:'سباكة',icon:'🔧',color:'#2563eb'});save()")
  ok('org pairs cross level',pg.evaluate("similarPairs().some(([a,b])=>[a.id,b.id].sort().join()==['s2','x9'].sort().join())"))
  ok('no errors',not err);print(err[:3]);b.close()
finally: srv.terminate()
print('passed',sum(c for _,c in R),'failed',[n for n,c in R if not c])
