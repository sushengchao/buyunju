// Feed the same moving scene through getUserMedia without touching a camera.
const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await browser.newPage({viewport:{width:390,height:844}})
 await p.goto(process.argv[2])
 await p.locator('#movieFile').setInputFiles('output/app/走拍试用片段-合成客厅.webm')
 await p.evaluate(async()=>{
  const video=document.createElement('video')
  video.src=URL.createObjectURL(document.querySelector('#movieFile').files[0])
  video.muted=true;video.loop=true;video.playbackRate=.6
  await video.play()
  window.feed=video.captureStream()
  navigator.mediaDevices.getUserMedia=async()=>feed
  act('film');act('filmStart')
 })
 await p.waitForFunction(()=>sweep?.frames.length>=2&&document.querySelector('#movieHint')?.textContent.includes('方向'))
 const status=await p.evaluate(()=>({text:document.querySelector('#movieHint').textContent,done:headingGuide(sweep).done,
  overflow:popup.scrollWidth>popup.clientWidth+1}))
 assert(status.done>0&&!status.overflow)
 await p.locator('#popup').screenshot({path:'output/app/手机走拍方向提示.png'})
 await p.locator('[data-do=spinCancel]').click()
 assert(await p.evaluate(()=>!sweep&&feed.getVideoTracks().every(t=>t.readyState==='ended')))
 console.log('PASS live guide, camera release',status)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
