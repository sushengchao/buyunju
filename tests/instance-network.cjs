const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage(),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(process.argv[2],{waitUntil:'networkidle'})
 const root='tmp/vision/evaluation/',frames=[]
 for(const id of [0,60,120,180,240]){
  const src=fs.readFileSync(root+'uw-'+String(id).padStart(5,'0')+'-color.png').toString('base64')
  const result=await p.evaluate(async src=>{
   const image=new Image();image.src='data:image/png;base64,'+src;await image.decode()
   const seg=await segmentRoom(image,job,'detect'),instances=(await segmentRoom(image,job,'instance')).items
   const fused=fuseMasks({seg,instances}),seen=new Set()
   for(const o of fused)for(const k of o.pixels){
    if(k<0||k>=192**2||seen.has(k))throw Error('mask overlap or outside')
    seen.add(k)
   }
   return {detections:instances.map(o=>o.kind),accepted:fused.filter(o=>o.network).map(o=>o.kind),semantic:fused.filter(o=>!o.network).map(o=>o.kind)}
  },src)
  console.log(id,result)
  assert(result.accepted.length>0)
  frames.push({id,...result})
 }
 assert(frames.some(f=>f.accepted.length>=2))
 assert.deepEqual(errors,[])
 fs.writeFileSync('tmp/instance25.json',JSON.stringify(frames))
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
