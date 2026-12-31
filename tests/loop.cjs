// Known circular path with independently rendered, textured walls and exact depth.
// No motion sensors or learned depth in this test: it isolates tracking and closure.
const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 const p=await browser.newPage();await p.goto(process.argv[2])
 const stats=await p.evaluate(()=>{
  const w=320,h=192,source=makeCanvas(w,h),g=source.getContext('2d')
  source.videoWidth=w;source.videoHeight=h
  const pixels=g.createImageData(w,h),d=pixels.data
  const s={frames:[]},f=w/2/Math.tan(rad(34)),last=150
  const wall=(theta,u)=>{
   const dx=u*Math.cos(theta)+Math.sin(theta),dz=u*Math.sin(theta)-Math.cos(theta)
   const a=.65*Math.sin(theta),b=-.65*Math.cos(theta)
   const x=(Math.sign(dx)*3-a)/dx,z=(Math.sign(dz)*3-b)/dz
   return x<z?[x,b+dz*x,dx>0?1:2]:[z,a+dx*z,dz>0?3:4]
  }
  for(let i=0;i<=last;i++){
   const theta=2*Math.PI*i/last
   for(let x=0;x<w;x++){
    const [depth,l,side]=wall(theta,(x+.5-w/2)/f)
    for(let y=0;y<h;y++){
     const a=Math.floor(l*11),b=Math.floor((y+.5-h/2)*depth/f*11)
     let q=Math.imul(a+749*b+side*14533,0x4ad659c3)
     q=Math.imul(q^(q>>>15),0x6c50b47c)
     const j=4*(y*w+x)
     d[j]=d[j+1]=d[j+2]=25+((q>>>18)%205);d[j+3]=255
    }
   }
   g.putImageData(pixels,0,0);movieFrames(s,source,i/5)
   if(s.frames.length===maxVideoViews)break
  }
  if(s.bridge&&s.frames.length<maxVideoViews)s.frames.push(s.bridge)
  for(const v of s.frames){
   const a=2*Math.PI*v.time*5/last
   const data=new Float32Array(w*h)
   for(let x=0;x<w;x++){
    const depth=wall(a,(x+.5-w/2)/f)[0]
    for(let y=0;y<h;y++)data[y*w+x]=depth
   }
   v.depth={width:w,height:h,data};v.scale=1
  }
  const end=s.frames.at(-1)?.time
  positionVideo(s.frames)
  const err=s.frames.map(v=>{
   const a=2*Math.PI*v.time*5/last
   return Math.hypot(v.origin[0]-.65*Math.sin(a),v.origin[1]-.65*(1-Math.cos(a)))
  })
  return {end,...s.frames[0].route,peakError:Math.max(...err)}
 })
 console.log(stats)
 assert(stats.end>=29&&stats.closed&&stats.kept>=14&&stats.peakError<.45)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
