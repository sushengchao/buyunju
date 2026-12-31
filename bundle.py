from pathlib import Path
import json,base64,re,zipfile
web=Path('web')
out=Path('output/app')
out.mkdir(exist_ok=True,parents=True)
def read(path):return (web/path).read_text('utf-8')
def encoded(data):return base64.b64encode(data).decode()
html=read('index.html').replace('<link rel="manifest" href="manifest.webmanifest">','').replace('<link rel="stylesheet" href="style.css">','<style>'+read('style.css')+'</style>')
html=html.replace('<link rel="stylesheet" href="review.css">','<style>'+read('review.css')+'</style>')
html=html.replace('<link rel="stylesheet" href="stage.css">','<style>'+read('stage.css')+'</style>')
html=html.replace('<link rel="stylesheet" href="room.css">','<style>'+read('room.css')+'</style>')
html=html.replace('assets/icon.png','data:image/png;base64,'+encoded((web/'assets/icon.png').read_bytes()))
for src in ['assets/icons.js','engine.js','plan.js','inspector.js','studio.js','segment.js','blueprint.js','spatial.js','measure.js','staging.js','stage-ui.js','review.js','assets/three.min.js','assets/exporter.js','model.js','room-render.js','viewer.js','room-editor.js','sweep.js','fusion.js','repaint.js','reconstruct.js','walk.js','optics.js','raylight.js','bounce.js','assets/jsQR.js','station.js','gpu.js','lighting.js','residence.js','pose.js','tracking.js','coverage.js','video-scan.js','multiview.js','radiance.js','gaussian.js','hull.js','reveal.js','refine.js','app.js']:
 html=html.replace('<script src="'+src+'"></script>','<script>\n'+read(src).replace('</script','<\\/script')+'\n</script>')
assets=['ort.wasm.min.js', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm', 'room.onnx','migan.onnx','metric.onnx','instance.onnx']
pack=[read('assets/'+name) if i<2 else encoded((web/'assets'/name).read_bytes()) for i,name in enumerate(assets)]
js='window.visionPack='+json.dumps(pack).replace('</script','<\\/script')+';'
html=html.replace('</body>','<script>'+js+'</script></body>')
(out/'栖衡-离线网页版.html').write_text(html,encoding='utf-8')
with zipfile.ZipFile(out/'栖衡-Web部署包.zip','w',zipfile.ZIP_DEFLATED) as z:
 for f in web.rglob('*'):
  if f.is_file() and 'model' not in f.parts and f.name not in ('tf.js','coco.js'):z.write(f,f.relative_to(web))
with zipfile.ZipFile(out/'栖衡-本机GPU服务.zip','w',zipfile.ZIP_DEFLATED) as z:
 for name in ['README.md','start.cmd','server.py','trainer.py','fit.cl','requirements.txt','mobile.py','mobile.cmd','dense.py','raylight.py','trace.cl']:
  z.write(Path('gpu')/name,'gpu/'+name)

