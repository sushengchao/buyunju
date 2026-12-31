// Make a repeatable video with true camera translation through a measured
// depth mesh. The original panorama and inference cache stay in tmp/.
const {chromium}=require('playwright'),fs=require('fs')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage();p.on('pageerror',console.error)
 await p.goto(process.argv[2])
 await p.locator('#movieFile').setInputFiles('tmp/vision/lythwood_lounge.jpg')
 const records=Array.from({length:8},(_,i)=>JSON.parse(fs.readFileSync('tmp/capture'+i+'.json')))
 const url=await p.evaluate(async records=>{
  const image=new Image();image.src=URL.createObjectURL(document.querySelector('#movieFile').files[0]);await image.decode()
  const views=splitPanorama(image)
  const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
  views.forEach((v,i)=>{
   const rec=records[i]
   v.depth={data:new Float32Array(bytes(rec.depth).buffer),width:rec.size,height:rec.size};v.scale=.55
  })
  const scene=tourMesh(views),cam=new THREE.PerspectiveCamera(46,800/540,.025,40)
  const renderer=new THREE.WebGLRenderer({preserveDrawingBuffer:true,antialias:true})
  renderer.setSize(800,540)
  const stream=renderer.domElement.captureStream(15),recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:4500000})
  const chunks=[],ready=new Promise(resolve=>recorder.onstop=resolve)
  recorder.ondataavailable=e=>chunks.push(e.data)
  recorder.start()
  for(let i=0;i<76;i++){
   const t=i/75
   cam.rotation.set(0,-rad(48*t-14),0)
   cam.position.set(-.48+t*.96,0,-.16*Math.sin(t*Math.PI))
   renderer.render(scene,cam)
   await new Promise(resolve=>setTimeout(resolve,70))
  }
  recorder.stop();await ready
  return new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(new Blob(chunks))})
 },records)
 fs.writeFileSync('tmp/vision/walk.webm',Buffer.from(url.split(',')[1],'base64'))
 console.log('Recorded offline test clip',url.length)
 }finally{await b.close()}
})()
