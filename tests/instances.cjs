const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 const page=await browser.newPage()
 await page.goto(process.argv[2],{waitUntil:'networkidle'})
 const stats=await page.evaluate(()=>{
  const n=64
  function pair(d){
   const pixels=[],data=new Float32Array(n*n)
   for(let y=11;y<53;y++)for(let x=8;x<56;x++){
    const k=y*n+x
    pixels.push(k);data[k]=x>=32?d:2
   }
   return {items:[{kind:'chair',pct:86,bounds:[8/n,11/n,48/n,42/n],pixels,modelId:2}],
    seg:{n},depth:{data,width:n,height:n},scale:1,source:{width:n,height:n},eye:[0,0],viewAngle:0,fov:70,eyeHeight:1.42}
  }
  const two=pair(3),one=pair(2)
  splitInstances(two);splitInstances(one)
  const ref=pair(2.04),second=pair(2),hidden=pair(3)
  hidden.depth.data.fill(3);second.eye=[10,0];hidden.eye=[20,0]
  const scan={v:ref,o:ref.items[0]},bad={...scan}
  denseSurface(scan,[ref,second,hidden]);denseSurface(bad,[ref,hidden])
  const corrected=2.04+scan.correction[30*65+40]
  const v={...one,viewAngle:57,pitch:.22,roll:-.19}
  v.basis=viewMatrix(v.viewAngle,v.pitch,v.roll)
  const p=sweepPoint(v,.24,.63,2.1,v.viewAngle)
  const project=projectView(v,...p)
  const from={origin:[1,2],yaw:35,pitch:.1,roll:.3,eyeHeight:1.3}
  const to={origin:[.1,-.4],yaw:53,pitch:.24,roll:-.21,eyeHeight:1.55}
  const result=anchorPose(from,to)(from)
  const owners=new Int16Array(100).fill(-1),depth=new Float32Array(100),img=new Uint8ClampedArray(400)
  depth[55]=200;owners[55]=3;img[220]=127
  levelTrainingFrame({eyeHeight:1.62},10,10,10,owners,img,depth)
  return {count:two.items.length,boxes:two.items.map(o=>o.bounds),same:one.items.length,
   unique:new Set(two.items.flatMap(o=>Array.from(o.pixels))).size,
   support:scan.denseSupport,rejected:!bad.denseSupport,corrected,
   error:Math.hypot(project[0]-.24,project[1]-.63,project[2]-2.1),
   align:Math.hypot(...['pitch','roll','yaw','eyeHeight'].map(k=>result[k]-to[k]),result.origin[0]-.1,result.origin[1]+.4),
   level:[depth[45],owners[45],img[180],owners[55]]}
 })
 console.log(stats)
 assert.equal(stats.count,2);assert.equal(stats.same,1);assert.equal(stats.unique,48*42)
 assert.equal(stats.boxes[1][0],.5)
 assert(stats.support>1000&&stats.rejected&&stats.corrected>2&&stats.corrected<2.03)
 assert(stats.error<1e-6&&stats.align<1e-6)
 assert.deepEqual(stats.level,[200,3,127,-1])
 console.log('PASS instance separation, dense fusion, occlusion, pose round-trip and trainer alignment')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

