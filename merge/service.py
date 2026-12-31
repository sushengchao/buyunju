from pathlib import Path
import os,shutil,subprocess,zipfile,sys,re
dst=Path('output/service-3.1')
Path('output/release-3.1').mkdir(exist_ok=True,parents=True)
classes=dst/'classes'
lib=dst/'lib'
lib.mkdir(exist_ok=True,parents=True)
log=Path('tmp/mvn30.log').read_bytes()
s=log.decode('utf-16' if log[:2]==b'\xff\xfe' else 'utf-8',errors='replace')
cp=[line.split(' -classpath ')[1].split(' -')[0] for line in s.splitlines() if ' -classpath ' in line][-1]
paths=[Path.home()/'.m2/repository'/item.split('\\repository\\')[-1] for item in cp.split(';') if '.jar' in item]
paths.append(Path.home()/'.m2/repository/com/h2database/h2/1.4.197/h2-1.4.197.jar')
assert len(paths)>40
for path in paths:
 if 'lombok' not in path.name:shutil.copyfile(path,lib/path.name)
for source in Path('service').glob('buyunju_*/target/classes'):
 shutil.copytree(source,classes,dirs_exist_ok=True,ignore=shutil.ignore_patterns('web'))
cp=f"{classes};{lib}/*"
if 'export' in sys.argv:
 subprocess.run(['javac','-encoding','UTF-8','-cp',cp,'-d','tmp','merge/Export.java'],check=True)
 subprocess.run(['java','-cp',cp+';tmp','com.sugeladi.buyunju.fortune.Export'],check=True)
else:
 shutil.copytree('web',classes/'web',dirs_exist_ok=True,ignore=shutil.ignore_patterns('model','tf.js','coco.js'))
 shutil.copyfile('merge/使用说明.txt',dst/'使用说明.txt')
 prefix='@echo off\ncd /d "%~dp0"\nif exist "%JAVA_HOME%\\bin\\java.exe" set "PATH=%JAVA_HOME%\\bin;%PATH%"\n'
 java='java -Dfile.encoding=UTF-8 -cp "classes;lib/*" com.sugeladi.buyunju.'
 (dst/'start.sh').write_bytes(b'#!/bin/sh\nset -eu\ncd "$(dirname "$0")"\nexec java -Dfile.encoding=UTF-8 -cp "classes:lib/*" com.sugeladi.buyunju.LocalLauncher\n')
 (dst/'start.cmd').write_text(prefix+'echo http://127.0.0.1:8096/\n'+java+'LocalLauncher\npause\n')
 (dst/'create-account.cmd').write_text(prefix+java+'auth.PasswordHashes create-local\npause\n')
 if 'zip' in sys.argv:
  with zipfile.ZipFile('output/release-3.1/卜运居-Web服务版.zip','w',zipfile.ZIP_DEFLATED) as z:
   for p in dst.rglob('*'):
    if p.is_file() and p.relative_to(dst).parts[0] in ('classes','lib','start.cmd','create-account.cmd','start.sh','使用说明.txt'):z.write(p,p.relative_to(dst))
print(len(paths),'libraries')
