const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),{pathToFileURL}=require('url'),path=require('path')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
 try{
 const p=await browser.newPage({viewport:{width:1400,height:1090}}),errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 p.on('console',m=>{if(m.type()!=='warning'||!m.text().includes('deprecated'))console.log(m.text().slice(0,140))})
 await p.goto(process.argv[2]||pathToFileURL(path.resolve('output/app/栖衡-离线网页版.html')).href)
 const click=a=>p.locator('[data-do="'+a+'"]:visible').first().click()
 const snap=(name)=>p.locator('#popup').screenshot({path:'output/app/'+name+'.png'})
 await click('spin');await click('film');await click('filmStart')
 await p.waitForFunction(()=>sweep?.tick)
 const stream=await p.evaluateHandle(()=>sweep.stream)
 await click('spinCancel');assert(await stream.evaluate(s=>!s.active))
 await click('film');await snap('走拍入口')
 await p.evaluate(()=>{
  const old=processTour
  processTour=async frames=>{console.log('keyframes '+JSON.stringify(frames.map(f=>+f.time.toFixed(2))));return old(frames)}
 })
 await click('filmPick')
 await p.locator('#movieFile').setInputFiles(fs.existsSync('tmp/vision/walk.webm')?'tmp/vision/walk.webm':'output/app/走拍试用片段-合成客厅.webm')
 await p.waitForFunction(()=>workshop?.origin==='tour'||document.querySelector('#formError')?.innerText,null,{timeout:350000})
 console.log(await p.evaluate(()=>[document.querySelector('#formError')?.innerText,lastTour?.model.route,lastTour?.shots.map(v=>[v.yaw.toFixed(2),...v.origin.map(q=>q.toFixed(2)),v.inliers]),lastTour?.model.rooms[0].r.items.map(o=>o.type)]))
 assert(await p.evaluate(()=>lastTour?.model.route?.kept>=3))
 await snap('视频建模')
 await click('look3')
 await p.locator('#routeObjects button').first().click()
 assert.equal(await p.locator('#routeObjects button.current').count(),1)
 await p.locator('#tourViews button').nth(1).click()
 await snap('视频扫描路径')
 await p.locator('#walkFromFrame').click()
 await p.waitForFunction(()=>!document.querySelector('#wallState').disabled,null,{timeout:150000})
 await snap('走拍漫游')
 const image=()=>p.locator('#walkCam').evaluate(c=>c.toDataURL('image/jpeg',.6))
 const original=await image()
 await p.locator('#cameraFusion').click()
 await p.waitForTimeout(350);assert.notEqual(await image(),original)
 await p.locator('#cameraFusion').click()
 await p.getByText('下一机位',{exact:true}).click()
 await p.waitForTimeout(450);await snap('走拍第二视角')
 await p.getByText('精细渲染',{exact:true}).click()
 await p.locator('.walkStill canvas').waitFor({timeout:90000})
 const still=p.waitForEvent('download')
 await p.locator('.walkStill button').first().click()
 await (await still).saveAs('output/app/走拍视角渲染.jpg')
 await p.getByText('继续漫游',{exact:true}).click()
 const move=await p.evaluate(()=>{
  const r=workshop.model.rooms[0].r
  const scans=bestScans(lastTour.shots,r.items.map(o=>({o})))
  for(const [i,o] of r.items.entries()){
   const v=scans.get(o.id)?.v
   if(!v)continue
   for(const [k,[dx,dy]] of [[-5,0],[0,-5],[0,5],[5,0]].entries()){
    if(groupMove(clone(r),[o.id],dx*5,dy*5))return [i,k,lastTour.shots.indexOf(v),o.id]
   }
  }
 })
 assert(move)
 const views=await p.evaluate(()=>lastTour.shots.length)
 for(let i=0;i<(move[2]-2+views)%views;i++)await p.getByText('下一机位',{exact:true}).click()
 await p.waitForTimeout(450)
 await snap('走拍移动家具前')
 await click('finishExtra')
 await click('pick3:'+move[0])
 for(let i=0;i<5;i++)await click('nudge3:'+move[1])
 assert.equal(await p.evaluate(()=>workshop.history.length),5)
 await p.evaluate(()=>{
  const original=captureMesh
  window.excluded=[]
  captureMesh=(v,r,changed)=>{excluded.push(...changed);return original(v,r,changed)}
 })
 await click('look3')
 await p.locator('#tourViews button').nth(move[2]).click()
 await p.locator('#walkFromFrame').click()
 await p.waitForFunction(id=>excluded.includes(id),move[3])
 await p.waitForFunction(()=>!document.querySelector('#wallState').disabled,null,{timeout:150000})
 await p.waitForFunction(()=>document.querySelector('#walkHUD').textContent.includes('摆位重绘'))
 await snap('走拍移动家具后')
 await p.locator('#walkCam').click({position:{x:430,y:310}})
 await p.setViewportSize({width:390,height:844})
 assert(await p.evaluate(()=>popup.scrollWidth<=popup.clientWidth+1))
 await click('finishExtra')
 for(let i=0;i<5;i++)await click('undo3')
 assert(await p.evaluate(()=>JSON.stringify(workshop.model)===JSON.stringify(workshop.original)))
 await click('back3');await click('spinClear')
 assert.deepEqual(errors,[])
 console.log('PASS video ingest, pose, route, reprojection, still')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
