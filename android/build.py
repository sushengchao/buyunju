"""Build an offline test APK with AAPT2, javac, D8 and apksig."""
import os, subprocess, zipfile, secrets, struct
from pathlib import Path
os.chdir(Path(__file__).resolve().parent.parent)
tool=Path("tmp/tooling")
jdk=Path(os.environ.get('QIHENG_JDK',r'E:\dev_all\idea\IntelliJ IDEA 2026.2.1\jbr'))/'bin'
build=Path("tmp/apk")
out=Path('output/release-3.1')
out.mkdir(parents=True,exist_ok=True)
build.mkdir(parents=True,exist_ok=True)
platform=next(f for f in [tool/'sdk35.jar',tool/'sdk30.jar',tool/'sdk26.jar',tool/'android.jar',tool/'sdk14.jar'] if f.exists() and zipfile.is_zipfile(f))
def run(*args):subprocess.run(list(map(str,args)),check=True)
aapt=tool/'aapt2.exe'
import hashlib
core=tool/'arcore.aar'
assert hashlib.sha256(core.read_bytes()).hexdigest()=='219afa51796eb2ff12ce97706480ce5cf56d708eff68653ec0239536a722c265'
annotations=tool/'annotation.jar'
assert hashlib.sha256(annotations.read_bytes()).hexdigest()=='97dc45afefe3a1e421da42b8b6e9f90491477c45fc6178203e3a5e8a05ee8553'
with zipfile.ZipFile(core) as z:
 (tool/'arcore.jar').write_bytes(z.read('classes.jar'))
 for name in z.namelist():
  if name.startswith('res/') and not name.endswith('/'): z.extract(name,build/'sdk')
run(aapt,'compile','--dir',build/'sdk/res','-o',build/'core.zip')
run(aapt,'compile','--dir','android/res','-o',build/'resources.zip')
run(aapt,'link','-I',platform,'--manifest','android/AndroidManifest.xml','-o',build/'base.apk','--java',build,'--extra-packages','com.google.ar.core',build/'resources.zip',build/'core.zip')
run(jdk/'javac','-encoding','UTF-8','--release','8','-Xlint:-options','-classpath',os.pathsep.join(map(str,[platform,tool/'arcore.jar',annotations])),'-d',build,build/'com/google/ar/core/R.java','android/DepthScan.java','android/MainActivity.java','android/CaptureProvider.java','android/Workstation.java')
run(jdk/'java','-cp',tool/'r8.jar','com.android.tools.r8.D8','--min-api','26','--lib',platform,'--output',build,tool/'arcore.jar',annotations,*list(build.glob('com/google/ar/core/R*.class')),*list(build.glob('cn/qiheng/space/*.class')))
with zipfile.ZipFile(build/'base.apk','a',zipfile.ZIP_DEFLATED) as z:
 with zipfile.ZipFile(core) as sdk:
  for f in sdk.namelist():
   if f.startswith('jni/') and f.endswith('.so'):z.writestr('lib/'+f[4:],sdk.read(f))
 z.write(build/'classes.dex','classes.dex')
 for f in Path('web').rglob('*'):
  if f.is_file() and 'model' not in f.parts and f.name not in ('tf.js','coco.js'):z.write(f,'assets/'+f.relative_to('web').as_posix())
run(jdk/'javac','-encoding','UTF-8','-cp',tool/'apksig.jar','-d',build,'android/Sign.java')
official=os.environ.get('BUYUNJU_KEYSTORE')
store=Path(official) if official else build/'trial.p12'
if official and (not store.is_file() or not os.environ.get('BUYUNJU_KEY_PASSWORD') or not os.environ.get('BUYUNJU_KEY_ALIAS')):
 raise RuntimeError('Provide the release PKCS12 file, key alias and password in the signing environment')
passfile=build/'trial.local'
if not store.exists():
 passfile.write_text(secrets.token_urlsafe(24))
 os.environ['QIHENG_SIGN_PASS']=passfile.read_text()
 run(jdk/'keytool','-genkeypair','-alias','trial','-keystore',store,'-storetype','PKCS12','-keyalg','RSA','-keysize','2048','-validity','3650','-dname','CN=QiHeng Local Test','-storepass:env','QIHENG_SIGN_PASS')
os.environ['QIHENG_SIGN_PASS']=os.environ['BUYUNJU_KEY_PASSWORD'] if official else passfile.read_text()
apk=out/'Buyunju-3.1-Android.apk'
run(jdk/'java','-cp',str(build)+os.pathsep+str(tool/'apksig.jar'),'Sign',store,build/'base.apk',apk,os.environ['BUYUNJU_KEY_ALIAS'] if official else 'trial')
with zipfile.ZipFile(apk) as z:
 assert z.testzip() is None
 entry=z.getinfo('resources.arsc')
 z.fp.seek(entry.header_offset+26)
 assert entry.compress_type==0 and (entry.header_offset+30+sum(struct.unpack('<HH',z.fp.read(4))))%4==0
 for f in Path('web').rglob('*'):
  if f.is_file() and 'model' not in f.parts and f.name not in ('tf.js','coco.js'):assert z.read('assets/'+f.relative_to('web').as_posix())==f.read_bytes()
print(apk,apk.stat().st_size)
