// Private evaluation fixtures only. No photos or depth buffers in output/app.
const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const results={}
 try{
 for(const key of ['home','bed']){
  const p=await browser.newPage({viewport:{width:390,height:844}})
  const errors=[]
  p.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  p.on('console',m=>{if(m.type()==='warning'&&!m.text().includes('WebGL'))console.log(m.text().slice(0,150))})
  await p.goto(process.argv[2])
  const root='tmp/vision/evaluation/'+key
  if(process.env.CACHED_SCAN&&fs.existsSync(root+'.json'))await p.evaluate(records=>{
   let i=0;const original=segmentRoom
   const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
   segmentRoom=async (c,t,task,...rest)=>{if(task==='instance'||task==='fill')return original(c,t,task,...rest);const v=records[i++]
    return task==='depth'?{width:v.w,height:v.h,data:new Float32Array(bytes(v.depth).buffer)}:{n:192,labels:bytes(v.labels),scores:bytes(v.scores)}}
  },JSON.parse(fs.readFileSync(root+'.json')))
  await p.evaluate(()=>{
   const old=processTour
   processTour=async frames=>{window.ev=frames;console.warn('frames '+frames.length);return old(frames)}
   act('film');act('filmPick')
  })
  await p.locator('#movieFile').setInputFiles(root+'.webm')
  await p.waitForFunction(()=>!sweep,null,{timeout:480000})
  const stats=await p.evaluate(()=>{
   if(!lastTour)return {pairs:ev.slice(1).map((b,i)=>{const a=ev[i],m=matchVideo(a,b),z=spatialPair(a,b);return [a.time,b.time,a.scale,b.scale,m.pairs.length,m.flow,m.yaw,registerPair(a,b),z?.median,z?.offset.toArray()]}),error:popup.innerText.slice(-110)}
   const {shots,model}=lastTour,r=model.rooms[0].r
   const net=fitScanLighting(shots)
   const relative=n=>n.baseline?+(n.best/n.baseline).toFixed(5):null
   return {network:{training:net.training,validation:net.validation,held:net.held+1,colorRatio:relative(net.color),confidenceRatio:relative(net.confidence),active:net.active},masks:shots.map(v=>v.instances?.length),route:model.route,items:r.items.map(o=>o.type),coverage:model.coverage,room:[r.w,r.h],views:shots.map(v=>[+v.eyeHeight.toFixed(3),+(v.pitch*57.296).toFixed(1),+(v.roll*57.296).toFixed(1),v.items.filter(o=>o.split).length])}
  })
  console.log(key,stats)
  if(await p.evaluate(()=>!!window.ev?.at(-1).depth)&&!process.env.CACHED_SCAN){
   const count=await p.evaluate(()=>ev.length),list=[]
   for(let i=0;i<count;i++)list.push(await p.evaluate(i=>{
    const {seg,depth}=ev[i],enc=t=>{let s='';const d=new Uint8Array(t.buffer);for(let j=0;j<d.length;j+=8192)s+=String.fromCharCode(...d.subarray(j,j+8192));return btoa(s)}
    return {w:depth.width,h:depth.height,labels:enc(seg.labels),scores:enc(seg.scores),depth:enc(depth.data)}
   },i))
   fs.writeFileSync(root+'.json',JSON.stringify([...list,...list]))
  }
  if(stats.route){
   assert(!stats.route.failed)
   assert(stats.network.training>0)
   assert(stats.items.includes(key==='home'?'cabinet':'shelf'))
   const edited=await p.evaluate(()=>{
    const read=()=>workshop.model.rooms[0].r.items.map(o=>[o.x,o.y,o.r].join(','))
    const before=read()
    for(const dir of [0,1,2,3]){
     workshop.ids=[workshop.model.rooms[0].r.items[0].id]
     modelAction('nudge3',String(dir))
     const moved=read()
     if(moved[0]===before[0])continue
     modelAction('undo3')
     return moved.slice(1).join()===before.slice(1).join()&&read().join()===before.join()
    }
    return false
   })
   assert(edited)
   stats.edited=edited
   await p.evaluate(()=>act('look3'))
   if(stats.items.length){
    let seen=false
    for(const b of await p.locator('#tourViews button').all()){
     await b.click()
     if(await p.locator('#maskControls button').count()>=2){
      await p.locator('#maskControls button').nth(1).click()
      assert.match(await p.locator('#maskInfo').innerText(),/匹配机位/)
      if(key==='bed')assert.match(await p.locator('#maskInfo').innerText(),/边缘未拍全/)
      await p.screenshot({path:'tmp/'+key+'-mask24.png'})
      seen=true;break
     }
    }
    assert(seen)
   }
   await p.locator('#tourViews button').last().click()
   assert.match(await p.locator('#routeStats').innerText(),/侧倾/)
   await p.locator('#routeStats').scrollIntoViewIfNeeded()
   await p.screenshot({path:'tmp/'+key+'-screen24.png'})
   assert(await p.evaluate(()=>popup.scrollWidth<=popup.clientWidth+2))
   if(process.env.RENDER_HOME){
    await p.locator('#walkFromFrame').click()
    await p.waitForFunction(()=>workshop.extra?.gaussians,null,{timeout:90000})
    const measured=await p.evaluate(()=>{
     const {net,clouds}=workshop.extra.gaussians
     return {active:net.active,clouds:clouds.length,samples:net.samples,points:clouds.reduce((sum,c)=>sum+c.geometry.attributes.position.count,0)}
    })
    console.log(key,'render',measured)
    assert(measured.active&&measured.points>0&&measured.clouds>1)
    await p.locator('#neuralSwitch').click()
    assert.equal(await p.locator('#neuralSwitch').getAttribute('aria-pressed'),'false')
    await p.locator('#neuralSwitch').click()
    assert.equal(await p.locator('#neuralSwitch').getAttribute('aria-pressed'),'true')
    await p.waitForFunction(()=>!document.querySelector('#wallState').disabled,null,{timeout:150000})
    const statsWall=await p.evaluate(()=>lastTour.shots.map(v=>v.restoreStats?.count||0))
    assert(statsWall.some(n=>n>0))
    stats.render=measured
    await p.evaluate(()=>workshop.extra.dispose())
   }
  }
  results[key]=stats;await p.close()
  assert.deepEqual(errors,[])
 }
 fs.writeFileSync(process.env.RENDER_HOME?'tmp/render25.json':'tmp/home25.json',JSON.stringify(results))
 for(const q of Object.values(results))assert(q.route?.kept>=3)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
