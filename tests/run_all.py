"""يشغّل كل الاختبارات تسلسليًا. الاستخدام: python3 tests/run_all.py  (يحتاج: pip install playwright && playwright install chromium)"""
import glob,os,re,subprocess,sys,tempfile
here=os.path.dirname(os.path.abspath(__file__));fails=0
with tempfile.TemporaryDirectory() as tmp:
    os.makedirs(os.path.join(tmp,'shots'))
    for f in sorted(glob.glob(os.path.join(here,'test_*.py'))):
        r=subprocess.run([sys.executable,f],cwd=tmp,capture_output=True,text=True,timeout=600)
        last=(r.stdout.strip().splitlines() or [''])[-1]
        m=re.search(r'passed (\d+) failed (\d+|\[.*\])',last)
        bad=r.returncode!=0 or not m or m.group(2) not in('0','[]')
        print(('FAIL ' if bad else 'ok   ')+os.path.basename(f)+'  '+last);fails+=bad
        if bad:print(r.stdout[-1500:],r.stderr[-1500:])
sys.exit(1 if fails else 0)
