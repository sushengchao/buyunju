"""Check the exact archives users receive, without opening a user database."""
from pathlib import Path
import zipfile,hashlib,json,re,collections,shutil,urllib.request
root=Path('output/release-3.1')
a,b,c,g=[zipfile.ZipFile(root/p) for p in ('卜运居-Web部署包.zip','卜运居-Web服务版.zip','Buyunju-3.1-Android.apk','卜运居-GPU工作站.zip')]
for z in [a,b,c,g]:assert z.testzip() is None,z.filename
assert not any(n.startswith('data/') or n.endswith(('.mv.db','.p12','.local','.jks','.env')) for z in (a,b,c,g) for n in z.namelist())
assert set(a.namelist())=={n[7:] for n in c.namelist() if n.startswith('assets/')}=={n[12:] for n in b.namelist() if n.startswith('classes/web/')}
for n in a.namelist():
 assert a.read(n)==b.read('classes/web/'+n)==c.read('assets/'+n)==(Path('web')/n).read_bytes(),n
assert 'classes/com/sugeladi/buyunju/LocalLauncher.class' in b.namelist()
assert 'create-account.cmd' in b.namelist() and 'start.cmd' in b.namelist() and 'start.sh' in b.namelist()
assert b'8096' in g.read('gpu/server.py')
assert 'classes.dex' in c.namelist()
print(len(a.namelist()),'identical resources in Web, service and APK')
z=zipfile.ZipFile('output/app/栖衡-Web部署包.zip')
assert not set(z.namelist())-set(a.namelist())
w=a.read('index.html').decode()
ids=lambda s:re.findall(r' id="([^"]+)"',s)
ii=ids(w)
assert len(set(ii))==len(ii)
assert not set(ids(z.read('index.html').decode()))-set(ii)
assert not set(re.findall(r'<script src="([^"]+)"',z.read('index.html').decode()))-set(re.findall(r'<script src="([^"]+)"',w))
s=Path('stars')
assert all((s/'assets'/n).is_file() for n in ['astro-worker.js','orbits.js','romance.js','spreads.js','transits.js'])
assert all('href="#'+route+'"' in w for route in ['transits','synastry','romance','spread','tarot-journal'])
removed=set(ids((s/'index.html').read_text('utf8')))-set(ii)
assert removed=={'tools-link','fortune-link','profile-link','history-link'}
assert all((Path('service')/f.relative_to('E:/work/buyunju')).exists() for f in Path('E:/work/buyunju').glob('buyunju_*/src/main/**/*.java'))
assert len(ii)>400
print('Original',len(z.namelist()),'space assets,',sum(f.is_file() for f in s.rglob('*')),'star source files,',len(ii),'unique DOM IDs, replaced navigation',sorted(removed))
for n in ['index.html','portal.css','app.js','assets/stars.js','portal.js','sw.js']:
 with urllib.request.urlopen('http://127.0.0.1:8096/'+n) as resp:
  assert resp.read()==a.read(n)
  assert resp.headers.get('X-Content-Type-Options')=='nosniff'
with urllib.request.urlopen('http://127.0.0.1:8096/api/v1/assistant/chat') as r:
 assert 'no-store' in r.headers.get('Cache-Control','')
 assert not r.headers.get('Access-Control-Allow-Origin')
print('live service static version matches, API cache policy passed')
logs=Path('tmp')
pairs=re.findall(r'^([a-z-]+) (\d+)\s*$',(logs/'depth31.log').read_text('utf8')+'\n'+(logs/'room31.log').read_text('utf8'),re.M)
assert len(pairs)==22 and all(x=='0' for _,x in pairs)
for name,match in [('apk31final.log','Signature valid: true / v2: true / v3: true'),('final31-java.log','Tests run: 62, Failures: 0, Errors: 0, Skipped: 0'),('star31.log','pass 25'),('check31.log','PASS simulated Android'),('check31.log','PASS desktop'),('paired31.log','PASS QR pairing'),('run_gpu31.log','PASS neural weights'),('offchecked.log','PASS service worker'),('live31.log','offline/online [0,[]]'),('online31.log','assistant 1'),('standalone31.log','assistant 1')]:
 assert match in (logs/name).read_text('utf8',errors='replace'),name
print('verified logs for',', '.join(k for k,v in pairs))
for name,title in [('desk','网页首页'),('phone','手机首页'),('space','手机家居工作室')]:
 shutil.copyfile(logs/('31-'+name+'.png'),root/(title+'.png'))
files=sorted(f for f in root.iterdir() if f.suffix in ('.apk','.html','.zip'))
(root/'SHA256SUMS.txt').write_text(''.join(hashlib.sha256(p.read_bytes()).hexdigest()+'  '+p.name+'\n' for p in files),'utf8')
print('checked artifacts:',len(files))
