const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
 try{
 const p=await browser.newPage({viewport:{width:844,height:390}})
 p.on('pageerror',console.error)
 await p.goto(process.argv[2])
 await p.evaluate(()=>act('spin'));await p.evaluate(()=>act('spinStart'))
 await p.waitForFunction(()=>sweep?.tick)
 const motion=await p.evaluate(()=>{
  const s=sweep,stream=s.stream,frame=makeCanvas(960,540),g=frame.getContext('2d')
  // Repeatable textured frame replaces only the lens; use actual capture code.
  for(let i=0;i<960;i+=20){g.fillStyle=i%40?'#c9d6cf':'#576b61';g.fillRect(i,0,20,540)}
  Object.assign(frame,{videoWidth:960,videoHeight:540,readyState:4});s.video=frame
  clearInterval(s.tick);s.fov=null;s.frames=[];s.sensor=null;s.yaw=0
  for(let i=0;i<=360&&s===sweep;i+=4){window.sweepHeading(i%360);sweepTick(s)}
  return [s.frames.length,s.count,stream.active,!!document.querySelector('#spinProgress'),sweep?.live]
 })
 console.log(motion)
 assert.deepEqual(motion,[8,8,false,true,false])
 await p.evaluate(()=>act('spinCancel'))
 assert(await p.evaluate(()=>!sweep&&!lastTour))
 console.log('PASS automatic capture, closure, cancellation')
 }finally{await browser.close()}
})()
