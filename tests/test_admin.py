import json,os,subprocess,time
from playwright.sync_api import sync_playwright
DIR=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
srv=subprocess.Popen(['python3','-m','http.server','8800','-d',DIR],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
R=[];ok=lambda n,c:R.append((n,bool(c)))
def seed():
 cats=[{'id':'c2','name':'صنايعي','icon':'🛠️','color':'#16a34a'},{'id':'c1','name':'محلات','icon':'🏪','color':'#2563eb'},{'id':'e1','name':'فاضي','icon':'📌','color':'#999999'}]
 mk=lambda i,n,ph,cat,area='':{'id':i,'cat':cat,'name':n,'phones':ph,'addr':'','note':'','fav':0,**({'area':area} if area else {})}
 items=[mk('a1','أحمد السباك',['01011111111'],'c2','المعادي'),mk('a2','احمد سباك',['01011111111','01022222222'],'c2','المعادى'),
  mk('a3','مصطفى',['01033333333'],'c2','المعادي'),mk('a4','بلا رقم',['12'],'c1'),mk('a5','محل',['01044444444'],'c1','فيصل')]
 return json.dumps({'cats':cats,'items':items,'trash':[]})
try:
 with sync_playwright() as p:
  b=p.chromium.launch();c=b.new_context(viewport={'width':1280,'height':800},accept_downloads=True);pg=c.new_page();err=[]
  pg.on('pageerror',lambda e:err.append(str(e)));pg.on('dialog',lambda d:d.accept())
  pg.goto('http://localhost:8800/index.html');pg.evaluate("s=>localStorage.setItem('dalili_db_v1',s)",seed());pg.reload();pg.wait_for_timeout(900)
  # version visible in sidebar + settings + admin
  ok('version in sidebar',pg.inner_text('#ver').strip().startswith('الإصدار 20'))
  pg.click('#gear');pg.click('[data-act=admin]');pg.wait_for_timeout(500)
  ok('admin opens',pg.locator('#dAdm').evaluate('d=>d.open'))
  ok('admin shows version','الإصدار' in pg.inner_text('#admVer'))
  t=pg.inner_text('#admBody');ok('overview counts',('5' in t) and 'سجلات بلا رقم صالح' in t)
  ok('tiles 6',pg.locator('.tile').count()==6)
  # health
  pg.click('[data-adm-tab=health]');pg.wait_for_timeout(300);h=pg.inner_text('#admBody')
  ok('dup phone group',pg.locator('[data-adm=mergeitems]').count()==1)
  ok('area cluster',pg.locator('[data-adm=unifyarea]').count()==2)
  ok('empty cat listed','فاضي' in h)
  # unify area
  pg.click('[data-adm=unifyarea] >> nth=0');pg.wait_for_timeout(400)
  ok('area unified',pg.evaluate("new Set(S.items.filter(i=>i.area&&i.area.startsWith('المعاد')).map(i=>i.area)).size")==1)
  # merge duplicate items
  pg.click('[data-adm=mergeitems]');pg.wait_for_timeout(500)
  ok('items merged',pg.evaluate("S.items.length")==4 and pg.evaluate("S.trash.length")==1)
  ok('phones unioned',pg.evaluate("S.items.find(i=>i.id==='a1').phones.length")==2)
  ok('dup gone',pg.locator('[data-adm=mergeitems]').count()==0)
  # delete empty cats
  pg.click('[data-adm=delempty]');pg.wait_for_timeout(400);ok('empty cat deleted',pg.evaluate("S.cats.length")==2)
  # activity log recorded automatically
  pg.click('[data-adm-tab=log]');pg.wait_for_timeout(300);lg=pg.inner_text('#admBody')
  ok('log has merge+delete','حذف (إلى المحذوفات)' in lg and 'حذف تصنيف' in lg and 'تعديل' in lg)
  # auto snapshots exist
  pg.click('[data-adm-tab=bk]');pg.wait_for_timeout(700)
  ok('snapshots listed',pg.locator('[data-adm=snaprestore]').count()>=1)
  n0=pg.evaluate("S.items.length")
  pg.click('[data-adm=snaprestore] >> nth=-1');pg.wait_for_timeout(900)
  ok('restore oldest snapshot',pg.evaluate("S.items.length")>=n0)
  pg.keyboard.press('Escape')
  # bulk selection
  pg.click('[data-seltog]');pg.wait_for_timeout(300)
  ok('select mode bar',pg.locator('#bulk').is_visible() and pg.locator('.selbox').count()>=1)
  pg.click('.card >> nth=0');pg.click('.card >> nth=1');pg.wait_for_timeout(200)
  ok('2 selected','2 محدد' in pg.inner_text('#bulk'))
  pg.click('[data-b=move]');pg.wait_for_timeout(300);pg.select_option('#bCat','c1');pg.click('#fBulk .pri');pg.wait_for_timeout(500)
  ok('bulk move',pg.evaluate("S.items.filter(i=>i.cat==='c1').length")>=3 and not pg.locator('#bulk').is_visible())
  ok('undo toast','تراجع' in pg.inner_text('.toast'))
  pg.click('.toast button');pg.wait_for_timeout(500)
  ok('bulk undo',pg.evaluate("S.items.filter(i=>i.cat==='c1').length")==2)
  # select issue: no valid phone -> bulk delete
  pg.click('#gear');pg.click('[data-act=admin]');pg.click('[data-adm-tab=bulk]');pg.click('[data-adm=selissue][data-k=nophone]');pg.wait_for_timeout(500)
  ok('issue selected','1 محدد' in pg.inner_text('#bulk'))
  pg.click('[data-b=del]');pg.wait_for_timeout(500)
  ok('bulk delete',pg.evaluate("S.items.some(i=>i.id==='a4')")==False and pg.evaluate("S.trash.some(t=>t.id==='a4')"))
  # import preview + merge
  data=json.dumps({'cats':[{'id':'c2','name':'صنايعي','icon':'🛠️','color':'#16a34a'},{'id':'n9','name':'جديد','icon':'🆕','color':'#111111'}],
   'items':[{'id':'z1','cat':'n9','name':'سجل جديد','phones':['01077777777'],'addr':'','note':'','fav':0},{'id':'z2','cat':'c2','name':'مكرر','phones':['01033333333'],'addr':'','note':'','fav':0}],'trash':[]})
  open('/tmp/imp_merge.json','w',encoding='utf-8').write(data)
  before=pg.evaluate("S.items.length")
  pg.set_input_files('#file','/tmp/imp_merge.json');pg.wait_for_timeout(600)
  ok('import preview shown',pg.locator('#dImp').evaluate('d=>d.open') and 'جديد' in pg.inner_text('#impBody'))
  pg.click('#iMerge');pg.wait_for_timeout(600)
  ok('merge adds only new',pg.evaluate("S.items.length")==before+1 and pg.evaluate("S.items.some(i=>i.name==='سجل جديد')") and pg.evaluate("S.cats.some(c=>c.name==='جديد')"))
  ok('merge skips phone dup',pg.evaluate("!S.items.some(i=>i.name==='مكرر')"))
  ok('no errors',not err);print(err[:3]);b.close()
finally: srv.terminate()
print('passed',sum(c for _,c in R),'failed',[n for n,c in R if not c])
