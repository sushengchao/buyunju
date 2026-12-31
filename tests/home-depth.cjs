const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:390,height:844}}),errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e)})
 p.on('console',m=>{if(m.type()==='warning')console.log(m.text().slice(0,185))})
 await p.goto(process.argv[2],{waitUntil:'networkidle'})
 const data=await p.evaluate(async()=>{
  const canvas=makeCanvas(320,240),g=canvas.getContext('2d')
  const shots=[]
  for(const [i,z] of [0,-.45,-.95,-1.6,-2.35,-2.9,-3.4,-4].entries()){
   const depth=i<=2?2+z:2.25
   g.fillStyle=i<4?'#995542':'#337755';g.fillRect(0,0,320,240)
   const mm=new Uint16Array(192*192).fill(Math.round(depth*1000))
   let binary=''
   for(const x of new Uint8Array(mm.buffer))binary+=String.fromCharCode(x)
   shots.push(JSON.stringify({jpeg:canvas.toDataURL('image/jpeg').split(',')[1],mm:btoa(binary),time:i,
    w:320,h:240,center:[160,120],f:[240,240],position:[0,1.44,z],rotation:[0,0,0,1]}))
  }
  let n=192,seen=0
  window.QihengDepth={take:i=>shots[i],clear:()=>{shots.length=0}}
  const original=segmentRoom
  segmentRoom=async (src,t,task,...rest)=>{
   if(task==='instance')return {items:[]}
   if(task!=='detect')throw Error('unexpected inference '+task)
   const labels=new Uint8Array(n*n),scores=new Uint8Array(n*n).fill(90),i=seen++
   if(i<=2){
    const half=Math.round(192*.75*.45/(2-i*.45))
    for(let j=21;j<176;j++)labels.fill(14,j*n+96-half,j*n+96+half)
   }
   return {labels,n,scores}
  }
  await receiveDepthScan(8);segmentRoom=original
  if(!lastTour)return {failure:popup.innerText.slice(-150)}
  const {model,groups,shots:views}=lastTour
  const plain=views.map(v=>({...v,items:[]}))
  const negative=roomPartitions(plain,{l:-180,w:360,t:-600,h:740,a:0})
  const jump=views.map(v=>({...v}));jump[4].ar={...jump[4].ar,position:[10,0,0]}
  let rejected=false
  try{arTrajectory(jump)}catch{rejected=true}
  return {negative:!!negative,rejected,rooms:model.rooms.map(z=>[z.x,z.y,z.r.w,z.r.h,z.r.portals]),
   count:groups?.map(g=>g.shots.length),route:model.route,mm:views[0].depth.data[20],released:!shots.length}
 })
 console.log(JSON.stringify(data))
 assert.deepEqual(data.count,[4,4]);assert.equal(data.mm,2);assert(data.released&&data.route.ar&&data.rejected&&!data.negative)
 assert.equal(data.rooms[0][1],data.rooms[1][1]+data.rooms[1][3])
 assert.equal(data.rooms[0][4][0].dest,1)
 await p.evaluate(()=>modelAction('homeMap3'))
 await p.locator('#homeMap').waitFor({timeout:5000})
 await p.locator('#popup').screenshot({path:'output/app/模拟双房间走拍.png'})
 await p.locator('#homeRooms button').nth(1).click()
 await p.evaluate(()=>modelAction('look3'))
 assert.match(await p.locator('#routeStats').innerText(),/ARCore/)
 assert.equal(await p.locator('#tourViews button').count(),4)
 assert(await p.evaluate(()=>scanSources(workshop)[0].time===4&&popup.scrollWidth<=popup.clientWidth+1))
 await p.evaluate(()=>{workshop.extra.dispose();act('walk3')})
 await p.getByText('前往房间 1',{exact:true}).click({timeout:10000})
 assert.equal(await p.evaluate(()=>workshop.model.active),0)
 await p.locator('#walkCam').focus()
 await p.keyboard.down('s')
 try{await p.waitForFunction(()=>workshop.model.active===1,null,{timeout:10000})}
 finally{await p.keyboard.up('s')}
 assert.equal(await p.evaluate(()=>scanSources(workshop)[0].time),4)
 assert.deepEqual(errors,[])
 console.log('PASS depth packet, metric trajectory, crossing, adjacency, view switch, invalid-pose rejection')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
