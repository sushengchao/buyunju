const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),{pathToFileURL}=require('url'),path=require('path')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
 try{
 const p=await browser.newPage({viewport:{width:1400,height:1090}}),errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 p.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,900));errors.push(m.text())}})
 const phone=process.env.TEST_ANDROID_LAYOUT,paired=!!process.env.TEST_PAIR
 if(phone){
  await p.setViewportSize({width:390,height:844})
  const base='https://appassets.androidplatform.net/'
  await p.route('**/*',async route=>{
   const url=route.request().url()
   if(!url.startsWith(base)){errors.push('Unexpected connection');return route.abort()}
   const file=path.resolve('web',new URL(url).pathname.slice(1))
   assert(file.startsWith(path.resolve('web')+path.sep))
   if(!fs.existsSync(file))return route.fulfill({status:204})
   await route.fulfill({path:file})
  })
  if(paired)await require('./paired.cjs')(p)
  await p.goto(base+'index.html')
  if(paired){
   await p.evaluate(()=>act('film'))
   await p.locator('#pairStart').click()
   await p.waitForFunction(()=>stationReady(),null,{timeout:14000})
   await p.locator('#popup').screenshot({path:'output/app/手机配对测试.png'})
  }
 }else await p.goto(process.argv[2]||pathToFileURL(path.resolve('output/app/栖衡-离线网页版.html')).href)
 const click=a=>p.locator('[data-do="'+a+'"]:visible').first().click()
 const snap=(name)=>p.locator('#popup').screenshot({path:'output/app/'+name+'.png'})
 await p.evaluate(()=>act('filmPick'))
 if(process.env.CACHED_SCAN&&fs.existsSync('tmp/vidcache.json')){
  await p.evaluate(records=>{
   const original=segmentRoom,bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
   let i=0
   segmentRoom=async (source,t,task,...rest)=>{
    if(task==='fill'||task==='instance')return original(source,t,task,...rest)
    const v=records[(i++)%records.length]
    return task==='depth'?{width:v.w,height:v.h,data:new Float32Array(bytes(v.depth).buffer)}:{n:192,labels:bytes(v.labels),scores:bytes(v.scores)}
   }
  },JSON.parse(fs.readFileSync('tmp/vidcache.json')))
 }
 await p.locator('#movieFile').setInputFiles('output/app/走拍试用片段-合成客厅.webm')
 await p.waitForFunction(()=>lastTour,null,{timeout:180000})


 if(!paired){
  await click('gaps3')
  await p.locator('#gapList button').last().click()
  assert(await p.evaluate(()=>lastTour.coverage.tasks.length>1&&document.querySelector('#gapHint').textContent.length>5))
  await p.locator('#gapList button').first().click()
  await p.evaluate(()=>{popup.scrollTop=0})
  await p.locator('#popup').screenshot({path:'output/app/'+(phone?'手机补拍指引':'走拍覆盖检查')+'.png',animations:'disabled'})
  await p.locator('#gapStart').click()
  await p.locator('#suppCancel').click()
  await p.locator('[data-do="finishExtra"]').click()
 }
 const button=name=>p.getByText(name,{exact:true}).click()
 if(!paired){
  await click('look3');await p.locator('#tourViews button').nth(3).click()
  await p.locator('#walkFromFrame').click()
 }
 await p.waitForFunction(()=>workshop.extra?.gaussians||document.querySelector('#splatSwitch')?.textContent==='三维网格',null,{timeout:80000})
 console.log(await p.evaluate(()=>[document.querySelector('#splatInfo').textContent,workshop.extra.gaussians?.net.active,workshop.model.rooms[0].r.items.map(o=>[o.type,o.x,o.y,o.w,o.h,o.r])]))
 assert(await p.evaluate(()=>workshop.extra.gaussians?.clouds.length>=2))
 await p.locator('#cameraFusion').click()
 await p.waitForFunction(()=>!document.querySelector('#wallState').disabled,null,{timeout:160000})
 const fit=await p.evaluate(async()=>{
  const state=workshop.extra
  await state.buildSplats
  return {quality:state.gaussians.refinement,restored:lastTour.shots.map(v=>v.restoreStats)}
 })
 console.log('refinement',fit)
 assert(fit.quality.pixels>100&&fit.quality.after<=fit.quality.before)
 assert(fit.restored.some(v=>v.recovered>0))
 if(paired){
  await p.waitForFunction(()=>workshop.extra.gpuDone||!stationReady(),null,{timeout:130000})
  console.log(await p.locator('#gpuStatus').textContent())
  assert(await p.evaluate(()=>workshop.extra.gpuDone))
  await p.locator('#litFrame').waitFor()
  const start=await p.evaluate(()=>workshop.extra.rayFrame.serial)
  await p.locator('#instanceStrip button').first().click()
  await button('右转 15°')
  await p.waitForFunction(n=>workshop.extra.rayFrame.serial>n,start)
  await p.locator('#gpuPanel summary').click()
  await p.locator('#gpuPanel').screenshot({path:'output/app/手机工作站结果.png'})
  assert(await p.evaluate(()=>popup.scrollWidth<=popup.clientWidth+1))
  await p.locator('#unpairGPU').click()
  assert(!await p.evaluate(()=>stationReady()))
  await click('finishExtra')
  assert.deepEqual(errors,[])
  console.log('PASS QR pairing, scan auto-training, new ray pass after rotation, unlink')
  return
 }
 if(phone){
  assert.equal(await p.locator('#gpuPanel').count(),0)
  assert.equal(await p.locator('#saveSplats').count(),0)
  await p.locator('#instanceStrip button').first().click()
  await button('右转 15°')
  await p.locator('#cameraFusion').click()
  await p.waitForTimeout(600)
  assert(await p.evaluate(()=>popup.scrollWidth<=popup.clientWidth+1&&workshop.extra.bounce.version>1))
  await p.locator('#walkCam').screenshot({path:'output/app/离线移动端转向.png'})
  await p.locator('#instanceStrip button').nth(3).click()
  await p.locator('#opticSelect').selectOption('2')
  await p.waitForTimeout(550)
  assert(await p.evaluate(()=>popup.scrollWidth<=popup.clientWidth+1&&workshop.model.rooms[0].r.items[3].optic===2))
  await p.locator('#opticSelect').selectOption('auto')
  await p.locator('#surfaceSwitch').click()
  await p.locator('#bounceSwitch').click()
  await click('finishExtra')
  assert.deepEqual(errors,[])
  console.log('PASS simulated APK origin, offline scan, layout, rotation, lights and no network')
  return
 }
 const gpu=!!process.env.QIHENG_TEST_TOKEN
 if(gpu){
  await p.locator('#gpuPanel summary').click()
  await p.locator('#gpuToken').fill(process.env.QIHENG_TEST_TOKEN)
  await p.locator('#gpuCheck').click()
  await p.waitForFunction(()=>!document.querySelector('#gpuCheck').disabled)
  assert.match(await p.locator('#gpuStatus').textContent(),/已连接/)
  await p.locator('#gpuSend').click()
  await p.waitForFunction(()=>!document.querySelector('#gpuCheck').disabled,null,{timeout:130000})
  console.log(await p.locator('#gpuStatus').textContent())
  const metrics=await p.evaluate(()=>workshop.extra.gaussians.gpu)
  console.log(metrics)
  assert(metrics?.some(item=>item.id>0&&item.after<item.before))
  assert(metrics.every(item=>item.after<=item.before))
  assert(metrics.some(item=>item.fitted>0))
  assert(metrics.some(item=>item.points>item.seedPoints))
  await p.waitForFunction(()=>workshop.extra.rayFrame&&!document.querySelector('#litFrame').hidden,null,{timeout:40000})
  assert.equal(await p.evaluate(()=>workshop.extra.rayFrame.bounces),2)
  console.log('rays',await p.evaluate(()=>workshop.extra.rayFrame))
  await p.locator('#raySwitch').click()
  assert(await p.locator('#litFrame').isHidden())
  await p.locator('#raySwitch').click()
  assert(await p.locator('#gpuToken').isHidden())
  await p.locator('#gpuPanel').screenshot({path:'output/app/本机GPU训练.png'})
  await p.locator('#gpuPanel summary').click()
 }
 await p.waitForTimeout(500)
 await snap('高斯漫游')
 const image=()=>p.locator('#walkCam').evaluate(c=>c.toDataURL('image/jpeg',.9))
 const getBounce=()=>p.evaluate(()=>workshop.extra.bounce.version)
 const version=await getBounce()
 assert(version>0)
 for(const key of ['#bounceSwitch','#surfaceSwitch']){
  const active=await image()
  await p.locator(key).click();await p.waitForTimeout(500)
  assert.notEqual(await image(),active)
  await p.locator(key).click();await p.waitForTimeout(500)
 }
 const before=await image()
 assert(await p.evaluate(()=>workshop.extra.gaussians.net.active))
 await p.locator('#neuralSwitch').click();await p.waitForTimeout(550)
 assert.notEqual(await image(),before)
 await p.locator('#neuralSwitch').click()
 await p.locator('#splatSwitch').click()
 await p.waitForTimeout(500)
 assert.notEqual(await image(),before)
 await p.locator('#splatSwitch').click()
 const matrices=()=>p.evaluate(()=>workshop.extra.gaussians.clouds.map(c=>c.matrixWorld.toArray()))
 const start=await matrices()
 if(gpu){
  await p.locator('#cameraFusion').click()
  await p.waitForTimeout(550)
  await p.locator('#litFrame').waitFor()
  await p.locator('#litFrame').screenshot({path:'output/app/GPU调整前.png'})
  await p.locator('#cameraFusion').click()
 }
 await p.locator('#instanceStrip button').first().click()
 await button('右转 15°');await p.waitForTimeout(550)
 assert(await getBounce()>version)
 console.log(await p.locator('#walkLine').textContent())
 await snap('高斯旋转')
 await p.locator('#cameraFusion').click()
 await p.waitForTimeout(600)
 await snap('旋转实拍融合')
 if(gpu){
  assert.match(await p.locator('#walkHUD').textContent(),/摆位重绘/)
  await p.locator('#litFrame').waitFor()
  await p.locator('#litFrame').screenshot({path:'output/app/GPU调整后.png'})
 }
 const relit=await image()
 await p.locator('#walkDirection').fill('-85')
 await p.waitForTimeout(500)
 assert.notEqual(await image(),relit)
 await p.locator('#walkDirection').fill('0')
 await p.locator('#cameraFusion').click()
 const rotated=await matrices()
 assert.equal(start.filter((v,i)=>JSON.stringify(v)!==JSON.stringify(rotated[i])).length,1)
 assert(await p.evaluate(()=>workshop.model.rooms[0].r.items[0].fine===15))
 const exportedPose=await p.evaluate(()=>{
  const r=workshop.model.rooms[0].r,o=r.items[0],b=box(o)
  return {x:b.x+b.w/2-r.w/2,z:b.y+b.h/2-r.h/2,angle:o.r*90+(o.fine||0)}
 })
 console.log('Exported pose',exportedPose)
 fs.writeFileSync('tmp/exportedPose.json',JSON.stringify(exportedPose))
 const dl=p.waitForEvent('download')
 await p.locator('#saveSplats').click()
 const file='output/app/走拍高斯房间.ply'
 await (await dl).saveAs(file)
 const buf=fs.readFileSync(file),offset=buf.indexOf('end_header\n')+11,header=buf.subarray(0,offset).toString()
 const count=Number(header.match(/element vertex (\d+)/)[1]),ids=new Set()
 assert.equal(offset+count*72,buf.length)
 for(let i=offset;i<buf.length;i+=72){
  ids.add(buf.readInt32LE(i+68))
  for(let j=0;j<17;j++)assert(Number.isFinite(buf.readFloatLE(i+j*4)))
  const norm=Math.hypot(...[52,56,60,64].map(k=>buf.readFloatLE(i+k)))
  assert(Math.abs(norm-1)<.0001)
 }
 assert.equal(ids.size,start.length)
 await button('对准家具');await p.waitForTimeout(550);await snap('高斯家具特写')
 await button('结束调整')
 await button('精细渲染')
 await p.locator('.walkStill canvas').waitFor({timeout:120000})
 if(gpu)assert(await p.evaluate(()=>workshop.extra.rayFrame?.still&&workshop.extra.rayFrame.bounces===4))
 const jpg=p.waitForEvent('download')
 await p.locator('.walkStill button').first().click()
 await (await jpg).saveAs('output/app/高斯旋转精细渲染.jpg')
 await button('继续漫游')
 await button('撤销移动');await p.waitForTimeout(600)
 assert.deepEqual(await matrices(),start)
 if(gpu){
  assert(await p.evaluate(()=>workshop.extra.rayFrame.tiles>0))
  await p.locator('#instanceStrip button').nth(3).click()
  await button('对准家具')
  for(const [tag,name] of [['0','原始'],['2','玻璃'],['1','镜面'],['3','钢'],['4','黄铜']]){
   const prior=await p.evaluate(()=>workshop.extra.rayFrame.serial)
   await p.locator('#opticSelect').selectOption(tag)
   await p.waitForFunction(prior=>workshop.extra.rayFrame.serial>prior&&!document.querySelector('#litFrame').hidden,prior,{timeout:35000})
   assert.equal(await p.evaluate(()=>workshop.model.rooms[0].r.items[3].optic),Number(tag))
   await p.locator('#litFrame').screenshot({path:'output/app/材质试摆-'+name+'.png'})
  }
  await p.locator('#opticSelect').selectOption('auto')
  await button('撤销移动')
  assert.equal(await p.locator('#opticSelect').inputValue(),'4')
  await button('结束调整')
 }
 await p.setViewportSize({width:390,height:844})
 await p.waitForTimeout(600)
 assert(await p.evaluate(()=>popup.scrollWidth<=popup.clientWidth+1))
 await snap('手机高斯预览')
 await click('finishExtra')
 await click('back3');await click('spinClear')
 assert.deepEqual(errors,[])
 console.log('PASS neural weights, Gaussian render, independent turn and undo, PLY, mobile layout')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
