"""Integrity and upgrade checks for all 4.0 deliveries. Run in the project root."""
import hashlib,os,re,subprocess,zipfile
from pathlib import Path
from html.parser import HTMLParser
from collections import Counter

release=Path('output/release-4.0')
old=Path('output/release-3.1')
apk=release/'Buyunju-4.0-Android.apk'
jdk=Path(os.environ.get('QIHENG_JDK',r'E:\dev_all\idea\IntelliJ IDEA 2026.2.1\jbr'))/'bin'
jar=Path('tmp/tooling/apksig.jar')
subprocess.run([jdk/'javac','-encoding','UTF-8','-cp',jar,'-d','tmp','tests/VerifyUpgrade.java'],check=True)
subprocess.run([jdk/'java','-cp','tmp'+os.pathsep+str(jar),'VerifyUpgrade',old/'Buyunju-3.1-Android.apk',apk],check=True)
info=subprocess.check_output(['tmp/tooling/aapt2.exe','dump','badging',apk]).decode('utf-8',errors='replace')
print(info.splitlines()[0])
assert "name='cn.qiheng.space' versionCode='21' versionName='4.0.0'" in info
assert "minSdkVersion:'26'" in info and "targetSdkVersion:'35'" in info
class Shell(HTMLParser):
    def __init__(self,data):
        super().__init__()
        self.ids=[]
        self.feed(data.decode())
    def handle_starttag(self,tag,attrs):
        if 'id' in dict(attrs):
            self.ids.append(dict(attrs)['id'])
with (zipfile.ZipFile(release/'卜运居-Web部署包.zip') as web,zipfile.ZipFile(apk) as native,
      zipfile.ZipFile(release/'卜运居-Web服务版.zip') as service,zipfile.ZipFile(release/'卜运居-GPU工作站.zip') as gpu,
      zipfile.ZipFile(old/'卜运居-Web部署包.zip') as previous):
    for z in (web,native,service,gpu):
        assert z.testzip() is None
        assert not any(p.endswith(('.p12','.local','.jks','.mv.db','.h2.db','.key','.log')) for p in z.namelist())
    files=set(web.namelist())
    assert not (set(previous.namelist())-files),set(previous.namelist())-files
    for f in sorted(files):
        assert web.read(f)==Path('web',f).read_bytes()==native.read('assets/'+f)==service.read('classes/web/'+f), f
    assert 'classes.dex' in native.namelist()
    assert any(f.endswith('/AssistantController$YiPreview.class') for f in service.namelist())
    current=Shell(web.read('index.html')).ids
    legacy=Shell(previous.read('index.html')).ids
    print('PASS',len(files),'identical Web/APK/service files.',len(legacy),'old DOM ids,',len(current),'current.')
    missing=set(legacy)-set(current)
    duplicates={k:v for k,v in Counter(current).items() if v>1}
    print('Missing original IDs:',sorted(missing),'duplicate IDs:',duplicates)
    assert not missing and not duplicates
    for f in ('yi-core.js','yi.js','yi.css','yi-texts.js'):
        assert f in files and f.encode() in web.read('sw.js')
    print('PASS archives, original assets and cache coverage')
html=(release/'卜运居-离线网页版.html').read_bytes().replace(b'\r\n',b'\n')
for js in ['yi.js','yi-texts.js','yi-core.js','portal.js']:
    assert Path('web',js).read_bytes().replace(b'\r\n',b'\n').replace(b'</script',b'<\\/script') in html,js
print('PASS standalone scripts')
packages=sorted(p for p in release.iterdir() if p.suffix in {'.apk','.zip','.html'})
assert len(packages)==5
def digest(path):
    h=hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda:f.read(1<<20),b''):h.update(chunk)
    return h.hexdigest()
(release/'SHA256SUMS.txt').write_text(''.join(digest(p)+'  '+p.name+'\n' for p in packages),encoding='utf-8')
print('PASS SHA256 checksums for five bundles')
