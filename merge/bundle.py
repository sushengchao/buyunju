from pathlib import Path
import json,base64,re,zipfile
web=Path('web')
out=Path('output/release-3.1')
out.mkdir(exist_ok=True,parents=True)
def read(path):return (web/path).read_text('utf-8')
def encoded(data):return base64.b64encode(data).decode()
def uri(path):
 p=web/path
 return 'data:image/'+('svg+xml' if p.suffix=='.svg' else p.suffix[1:])+';base64,'+encoded(p.read_bytes())
html=read('index.html').replace('<link rel="manifest" href="manifest.webmanifest">','')
def style(m):
 path=Path(m[2])
 def inner(match):
  url=match[1]
  if url.startswith('data:'):return match[0]
  return "url('"+uri(path.parent/url)+"')"
 return '<style'+m[1]+'>'+re.sub(r"""url\(['"]?([^'")]+)['"]?\)""",inner,read(path))+'</style>'
html=re.sub('<link([^>]*) rel="stylesheet" href="([^"]+)">',style,html)
html=re.sub(r'((?:src|href)=")(?:\./)?(assets/[^"]+\.(?:webp|svg|png))"',lambda m:m[1]+uri(m[2])+'"',html)
def inline(src):return '<script>\n'+src.replace('</script','<\\/script')+'\n</script>'
html=re.sub('<script src="([^"]+)"></script>',lambda m:inline(read(m[1])),html)
images={p.stem.upper():uri(p.relative_to(web)) for p in (web/'assets/zodiac').glob('*.webp')}
html=html.replace('<body>','<body>'+inline('window.starImages='+json.dumps(images)+';window.starLandscape='+json.dumps(uri('assets/celestial-landscape.webp'))+';'),1)
assets=['ort.wasm.min.js','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm','room.onnx','migan.onnx','metric.onnx','instance.onnx']
pack=[read('assets/'+name) if i<2 else encoded((web/'assets'/name).read_bytes()) for i,name in enumerate(assets)]
html=html.replace('</body></html>',inline('window.visionPack='+json.dumps(pack)+';')+'</body></html>')
assert 'window.visionPack=[' in html
(out/'卜运居-离线网页版.html').write_text(html,encoding='utf-8')
with zipfile.ZipFile(out/'卜运居-Web部署包.zip','w',zipfile.ZIP_DEFLATED) as z:
 for f in web.rglob('*'):
  if f.is_file() and 'model' not in f.parts and f.name not in ('tf.js','coco.js'):z.write(f,f.relative_to(web))
with zipfile.ZipFile(out/'卜运居-GPU工作站.zip','w',zipfile.ZIP_DEFLATED) as z:
 for name in ['README.md','start.cmd','server.py','trainer.py','fit.cl','requirements.txt','mobile.py','mobile.cmd','dense.py','raylight.py','trace.cl']:
  z.write(Path('gpu')/name,'gpu/'+name)
print('Web packaged')
