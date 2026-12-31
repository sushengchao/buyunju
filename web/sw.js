const version='buyunju-v4-476155193707'
const urls=['./','./index.html','./style.css','./app.js','./plan.js','./engine.js','./inspector.js','./studio.js','./manifest.webmanifest','./assets/icons.js','./assets/icon.png','./assets/small.png','./segment.js','./blueprint.js','./spatial.js','./review.js','./review.css','./assets/ort.wasm.min.js','./assets/ort-wasm-simd-threaded.mjs','./assets/ort-wasm-simd-threaded.wasm','./assets/room.onnx','./assets/migan.onnx','./assets/metric.onnx','./assets/instance.onnx','./measure.js','./staging.js','./stage-ui.js']
urls.push('./residence.js','./pose.js','./tracking.js','./coverage.js','./video-scan.js','./multiview.js','./gaussian.js','./hull.js','./reveal.js','./refine.js','./radiance.js','./reconstruct.js','./walk.js','./optics.js','./raylight.js','./bounce.js','./assets/jsQR.js','./station.js','./gpu.js','./lighting.js','./sweep.js','./fusion.js','./repaint.js','./stage.css','./room.css','./assets/three.min.js','./assets/exporter.js','./model.js','./room-render.js','./viewer.js','./room-editor.js')
urls.push(...["./portal.css","./portal.js","./local.js","./assets/star.css","./assets/stars.js","./assets/skydata.js","./assets/celestial-landscape.webp","./assets/orbit.webp","./assets/star.svg","./assets/stars.svg","./assets/zodiac/aquarius.webp","./assets/zodiac/aries.webp","./assets/zodiac/cancer.webp","./assets/zodiac/capricorn.webp","./assets/zodiac/gemini.webp","./assets/zodiac/leo.webp","./assets/zodiac/libra.webp","./assets/zodiac/pisces.webp","./assets/zodiac/sagittarius.webp","./assets/zodiac/scorpio.webp","./assets/zodiac/taurus.webp","./assets/zodiac/virgo.webp","./yi-texts.js","./yi-core.js","./yi.js","./yi.css"])
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(cache=>cache.addAll(urls.map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(v=>(v.startsWith('qiheng-v')||v.startsWith('buyunju-v3-')||v.startsWith('buyunju-v4-'))&&v!==version).map(v=>caches.delete(v)))).then(()=>self.clients.claim())))
const staticPages=new Set(urls.map(path=>new URL(path,self.registration.scope).href))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET')return
 const url=new URL(req.url)
 if(url.origin!==location.origin||url.pathname.includes('/api/'))return
 url.hash='';if(req.mode==='navigate')url.search=''
 if(!staticPages.has(url.href))return
 event.respondWith(caches.open(version).then(cache=>cache.match(url.href)).then(hit=>hit||fetch(req)))
})

