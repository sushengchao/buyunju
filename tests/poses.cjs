// UW RGB-D Scenes v2, scene 02. Reference file is read only after reconstruction.
const {chromium}=require('playwright'),fs=require('fs'),assert=require('assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 const p=await browser.newPage();await p.goto(process.argv[2])
 const root='tmp/vision/evaluation/'
 const files=Array.from({length:25},(_,i)=>root+'uw-'+String(i*10).padStart(5,'0')+'-color.png')
 await p.locator('#movieFile').setInputFiles(files[0])
 await p.evaluate(()=>{window.frames24=[]})
 for(const [i,file] of files.entries()){
  const rgb=fs.readFileSync(file).toString('base64'),d=fs.readFileSync(file.replace('color.png','depth.bin')).toString('base64')
  await p.evaluate(async({i,rgb,d})=>{
   const image=new Image();image.src='data:image/png;base64,'+rgb;await image.decode()
   const source=makeCanvas(640,480);source.getContext('2d').drawImage(image,0,0)
   const raw=new Uint16Array(Uint8Array.from(atob(d),v=>v.charCodeAt()).buffer)
   window.frames24.push({source,index:i*10,scale:1,eyeHeight:1.42,videoFrame:true,fov:360/Math.PI*Math.atan(320/525),
    features:videoFeatures(source),depth:{data:Float32Array.from(raw,n=>n/10000),width:640,height:480}})
  },{i,rgb,d})
 }
 if(process.env.UW_MONO){
  const cache='tmp/vision/evaluation/predicted-'
  for(let i=0;i<25;i++){
   const name=cache+i+'.bin'
   if(!fs.existsSync(name)){
    const data=await p.evaluate(async i=>{
     const v=frames24[i],m=await segmentRoom(v.source,job,'depth',null,window.batch24??={})
     const d=new Uint8Array(m.data.buffer)
     let s=''
     for(let j=0;j<d.length;j+=8192)s+=String.fromCharCode(...d.subarray(j,j+8192))
     return [m.width,m.height,btoa(s)]
    },i)
    fs.writeFileSync(name,JSON.stringify(data))
   }
   await p.evaluate(({i,m})=>{
    const v=frames24[i]
    v.depth={width:m[0],height:m[1],data:new Float32Array(Uint8Array.from(atob(m[2]),x=>x.charCodeAt(0)).buffer)}
    v.fov=68
   },{i,m:JSON.parse(fs.readFileSync(name))})
  }
  await p.evaluate(()=>window.batch24?.release?.())
 }
 const result=await p.evaluate(()=>{
  const fit=flat=>{
   const original=trackPose
   if(flat)trackPose=(a,b,pose)=>{
    if(!pose)return
    const [x,z]=turnFloor(pose.dx,pose.dz,rad(a.yaw))
    return {origin:[a.origin[0]+x,a.origin[1]+z],yaw:wrapAngle(a.yaw+pose.deg),inliers:pose.hits}
   }
   const frames=window.frames24.map(v=>({...v}))
   try{positionVideo(frames)}finally{trackPose=original}
   return frames.map(v=>({id:v.index,xyz:[v.origin[0],1.42-v.eyeHeight,-v.origin[1]],q:new THREE.Quaternion().setFromEuler(new THREE.Euler(v.pitch||0,-rad(v.yaw),v.roll||0,'YXZ')).toArray(),spatial:v.spatial}))
  }
  return [fit(true),fit(false)]
 })
 const ref=fs.readFileSync(root+'uw.pose','utf8').trim().split(/\r?\n/).map(l=>l.trim().split(/\s+/).map(Number))
 const report=result.map(frames=>{
  const rms=arr=>Math.sqrt(arr.reduce((s,x)=>s+x*x,0)/arr.length)
  const e=frames.map(({id,xyz,q})=>{
   const [w,x,y,z,...t]=ref[id]
   const dot=Math.abs(w*q[3]+x*q[0]-y*q[1]-z*q[2])/Math.hypot(w,x,y,z)
   return {id,meters:Math.hypot(...xyz.map((v,k)=>v-t[k])),deg:Math.acos(Math.min(1,dot))*360/Math.PI}
  })
  return {frames:e.length,full:frames.filter(f=>f.spatial).length,translation:rms(e.map(v=>v.meters)),angle:rms(e.map(v=>v.deg)),last:e.at(-1),end:frames.at(-1)}
 })
 console.log(report)
 fs.writeFileSync(process.env.UW_MONO?'tmp/mono24.json':'tmp/pose24.json',JSON.stringify({report,result}))
 assert(report[1].full>5&&report[1].frames===25)
 assert(report[1].translation<report[0].translation&&report[1].angle<report[0].angle)
 assert(report[1].translation<(process.env.UW_MONO?.32:.05))
 assert(report[1].angle<(process.env.UW_MONO?5:2))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
