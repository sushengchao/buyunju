from pathlib import Path
import re,json,shutil,subprocess
w=Path('web')
s=Path('stars')
def read(p):return p.read_text('utf-8')
def write(p,v):p.write_text(v,'utf-8')
def dumps(data):return json.dumps(data,separators=(',',':'),ensure_ascii=False)
def get(p):return read(Path('merge')/p)
star=read(s/'index.html')
space=get('space.html')
for f in (s/'assets').rglob('*'):
 if f.suffix in ('.webp','.svg'):
  dst=w/f.relative_to(s)
  dst.parent.mkdir(exist_ok=True,parents=True)
  shutil.copyfile(f,dst)
css='\n'.join(read(s/url) for url in re.findall(r'<link rel="stylesheet" href="([^"]+)"',star))
write(w/'assets/star.css',css)
action=star.split('<div class="header-actions">')[1].split('</div>')[0]
assistant=re.search(r'<button type="button" id="assistant-open".*?</button>',star,re.S)[0]
shell=(get('portal.html')+get('dialogs.html')).replace('<!--actions-->',assistant+action)
cosmos=star.split('</header>',1)[1].split('</body>')[0].replace('<main>','<main id="cosmos" hidden>')
head=space.split('<body>')[0].replace('#f8f8f3','#101328').replace('栖衡，在平面图上试摆家具，查看空间建议，记录改变。','卜运居 4.0，星座问答、家居风水、周易卜卦与生活手记。').replace('栖衡 · 家居布局助手','卜运居').replace('<link rel="stylesheet"', '<link media="not all" data-skin="space" rel="stylesheet"')
head=head.replace('</head>','<link data-skin="stars" rel="stylesheet" href="assets/star.css"><link rel="stylesheet" href="portal.css"><link rel="stylesheet" href="yi.css"></head>')
habitat=space.split('<body>')[1].split('<script')[0]
habitat=re.sub('<button class="brand".*?</button>','',habitat)
scripts=space[space.index('<script'):space.index('</body>')]
write(w/'index.html',head+'<body>'+shell+cosmos+'<section id="habitat" hidden>'+habitat+'</section>'+scripts+"""
<script src="assets/skydata.js"></script>
<script src="local.js"></script>
<script src="portal.js"></script>
<script src="yi-texts.js"></script>
<script src="yi-core.js"></script>
<script src="yi.js"></script>
<script src="assets/stars.js"></script>
</body></html>""")
write(w/'portal.css',get('portal.css')+'\n'+get('theme.css')+'\n'+get('home.css'))
write(w/'portal.js',get('portal.js')+'\n;'+get('library.js')+'\n;'+get('native.js'))
write(w/'local.js',get('local.js'))
p=Path('service/buyunju_service/src/main')
data={}
for name in ('daily','monthly','weekly'):
 data[name]=[line.split('\t') for line in read(p/f'resources/fortune/{name}.tsv').splitlines() if line.strip() and not line.startswith('#')]
src=read(p/'java/com/sugeladi/buyunju/fortune/FortuneColumnContent.java')
data['columns']=[[a,b,re.findall(r'new Section\("([^"]+)", "([^"]+)"\)',sections)] for a,b,sections in re.findall(r'[A-Z_]+\("(\w+)", "(.+?)",\s+(.*?\))\)[,;]',src,re.S)]
assert len(data['columns'])>=4
for col in data['columns']:assert len(col[2])>=6
pairs=Path('tmp/pairs.json')
if pairs.exists():
 data['pairs']=json.loads(read(pairs))
else:
 data['pairs']=json.loads(read(w/'assets/skydata.js').removeprefix('window.skyBook=').strip().removesuffix(';'))['pairs']
write(w/'assets/skydata.js','window.skyBook='+dumps(data)+';')
subprocess.run(['node','merge/stars.cjs'],check=True)
sw=get('sw.js')
urls=['./portal.css','./portal.js','./local.js','./assets/star.css','./assets/stars.js','./assets/skydata.js']+['./'+f.relative_to(w).as_posix() for f in (s/'assets').rglob('*') if f.suffix in ('.webp','.svg') for f in [w/f.relative_to(s)]]
import hashlib
urls.extend(['./yi-texts.js','./yi-core.js','./yi.js','./yi.css'])
v=hashlib.sha256()
v.update(sw.encode('utf8'))
for f in sorted(w.rglob('*')):
 if f.is_file() and f.name not in ('tf.js','coco.js','sw.js') and 'model' not in f.parts:v.update(f.read_bytes())
sw=sw.replace('qiheng-v2-50','buyunju-v4-'+v.hexdigest()[:12]).replace("v.startsWith('qiheng-v')","(v.startsWith('qiheng-v')||v.startsWith('buyunju-v3-')||v.startsWith('buyunju-v4-'))").replace("self.addEventListener('install'","urls.push(..."+dumps(urls)+")\nself.addEventListener('install'")
write(w/'sw.js',sw)


