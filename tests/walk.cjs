const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),{pathToFileURL}=require('url'),path=require('path')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await browser.newPage({viewport:{width:1400,height:1080}})
 p.setDefaultTimeout(30000)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,1000))}})
 await p.goto(process.argv[2]||pathToFileURL(path.resolve('output/app/栖衡-离线网页版.html')).href)
 const click=a=>p.locator('[data-do="'+a+'"]:visible').first().click()
 const snap=name=>p.locator('#popup').screenshot({path:'tmp/walk-'+name+'.png'})
 const button=t=>p.getByText(t,{exact:true}).first().click()
 const hash=()=>p.locator('#walkCam').evaluate(c=>c.toDataURL().slice(-4500))
 await click('space3');await click('walk3');await snap('demo')
 const before=await hash()
 await p.keyboard.down('w');await p.waitForTimeout(500);await p.keyboard.up('w')
 await p.waitForTimeout(200);assert.notEqual(before,await hash())
 await click('finishExtra');await click('close')
 console.log('Walk demo OK')
 if(process.env.CACHED_SCAN){
  const records=Array.from({length:8},(_,i)=>JSON.parse(fs.readFileSync('tmp/capture'+i+'.json')))
  await p.evaluate(records=>{
   const original=segmentRoom
   const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
   let i=0
   segmentRoom=async (source,t,task,...rest)=>{
    if(task==='fill')return original(source,t,task,...rest)
    const v=records[(i++)%8]
    return task==='depth'?{width:v.size,height:v.size,data:new Float32Array(bytes(v.depth).buffer)}:{n:192,labels:bytes(v.labels),scores:bytes(v.scores)}
   }
  },records)
 }
 await click('spin');await click('spinPano');await p.locator('#photo').setInputFiles('tmp/vision/lythwood_lounge.jpg')
 await p.waitForFunction(()=>workshop?.origin==='tour',null,{timeout:360000})
 console.log(await p.evaluate(()=>[lastTour.shots.map(v=>[v.viewAngle,+v.scale.toFixed(2)]),workshop.model.connections,workshop.model.rooms[0].r.items.length]))
 await click('walk3')
 await snap('first')
 console.log(await p.locator('#walkNote').textContent())
 await p.waitForFunction(()=>!document.querySelector('#wallState').disabled,null,{timeout:130000})
 await snap('walls')
 if(!process.env.CACHED_SCAN)await p.locator('#popup').screenshot({path:'output/app/环拍自由漫游.png'})
 await button('精细渲染')
 await p.locator('.walkStill canvas').waitFor({timeout:90000})
 const still=p.waitForEvent('download')
 await p.locator('.walkStill button').first().click()
 const pathStill=process.env.CACHED_SCAN?'tmp/still16.jpg':'output/app/室内精细渲染.jpg'
 await (await still).saveAs(pathStill)
 assert(fs.statSync(pathStill).size>20000)
 await button('继续漫游')
 const view=p.locator('#walkCam'),rect=await view.boundingBox()
 const shot=()=>view.evaluate(c=>c.toDataURL('image/jpeg',.7))
 const glossy=await shot()
 await p.locator('#walkGloss').fill('0');await p.waitForTimeout(400);assert.notEqual(await shot(),glossy)
 await p.locator('#walkGloss').fill('18')
 await p.locator('#walkSun').fill('0');await p.waitForTimeout(400);assert.notEqual(await shot(),glossy)
 await p.locator('#walkSun').fill('19')
 const old=await p.evaluate(()=>JSON.stringify(workshop.model))
 for(const [x,y] of [[.37,.54],[.78,.6],[.3,.6],[.5,.6],[.1,.7]]){
  await p.mouse.click(rect.x+rect.width*x,rect.y+rect.height*y)
  if(await p.getByText('结束调整',{exact:true}).count())break
 }
 for(const cmd of ['左移','右移','前移','后移']){
  await button(cmd)
  if(await p.getByText('撤销移动',{exact:true}).count())break
 }
 assert.notEqual(await p.evaluate(()=>JSON.stringify(workshop.model)),old)
 console.log('projectable',await p.evaluate(()=>lastTour.shots.map(v=>projectMoves(v,workshop)?.moves.length||0)))
 assert(await p.evaluate(()=>lastTour.shots.some(v=>projectMoves(v,workshop))))
 {
  await p.locator('#walkPreview canvas').waitFor({timeout:60000})
  await snap('auto')
  if(!process.env.CACHED_SCAN)await p.locator('#popup').screenshot({path:'output/app/移动后自动预览.png'})
 }
 await button('撤销移动')
 assert.equal(await p.evaluate(()=>JSON.stringify(workshop.model)),old)
 await button('结束调整')
 await p.mouse.move(rect.x+rect.width*.7,rect.y+rect.height*.6);await p.mouse.down()
 await p.mouse.move(rect.x+rect.width*.44,rect.y+rect.height*.56,{steps:4});await p.mouse.up()
 await snap('side')
 await button('回到起点')
 const download=p.waitForEvent('download')
 await button('导出轮廓 GLB（含照片局部）')
 const file=process.env.CACHED_SCAN?'tmp/walk.glb':'output/app/实拍轮廓模型.glb'
 await (await download).saveAs(file)
 const bytes=fs.readFileSync(file),meta=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString())
 assert(meta.nodes.some(n=>n.name==='实拍轮廓'))
 await p.setViewportSize({width:390,height:844});await snap('mobile')
 if(!process.env.CACHED_SCAN)await p.locator('#popup').screenshot({path:'output/app/手机室内漫游.png'})
 assert(await p.evaluate(()=>popup.scrollWidth<=popup.clientWidth+1))
 await click('finishExtra');await click('back3');await click('spinClear')
 assert.deepEqual(errors,[])
 console.log('PASS walk, geometry, disposal')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
