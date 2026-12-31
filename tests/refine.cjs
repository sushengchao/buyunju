const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage()
  await p.goto(process.argv[2],{waitUntil:'networkidle'})
  const check=await p.evaluate(()=>{
   const n=96,r={w:600,h:600,ceiling:280}
   function photo(color,x,z,a,depth=3){
    const source=makeCanvas(320,240),c=source.getContext('2d')
    c.fillStyle=color;c.fillRect(0,0,320,240)
    return {videoFrame:true,source,items:[],eye:[x,z],viewAngle:a,scale:1,fov:68,
     depth:{width:n,height:n,data:new Float32Array(n*n).fill(depth)},seg:{n,labels:new Uint8Array(n*n)}}
   }
   const obj=makeObj('table')
   function side(a,color){
    const v=photo(color,300-200*Math.sin(rad(a)),300+200*Math.cos(rad(a)),a,2)
    const pixels=[]
    for(let j=16;j<80;j++)for(let i=16;i<80;i++)if(j<29||i<24||i>=72){
     pixels.push(j*n+i);v.seg.labels[j*n+i]=15
    }
    v.items=[{pixels,kind:'table',bounds:[16,16,64,64].map(x=>x/n),bearing:a,pct:90,modelId:obj.id}]
    return v
   }
   const views=[side(0,'red'),side(90,'blue'),side(180,'green'),side(270,'yellow')]
   const scan=bestScans(views,[{o:obj}]).get(obj.id),mesh=buildScanPart(obj,scan)
   const ray=(x,y)=>new THREE.Raycaster(new THREE.Vector3(x,y,200),new THREE.Vector3(0,0,-1)).intersectObject(mesh).length
   const gap=ray(0,12),support=ray(obj.w*.45,12),top=ray(0,42)
   const a=photo('#aa1122',300,300,0),b=photo('#1155bb',334,300,0)
   for(let i=36;i<60;i++)for(let j=36;j<60;j++)a.seg.labels[j*n+i]=19
   const real=revealBackground(a,[a,b],r)
   const color=Array.from(real.source.getContext('2d').getImageData(160,120,1,1).data)
   b.depth.data.fill(1.2)
   const hidden=revealBackground(a,[a,b],r)
   const same=revealBackground(a,[a,{...b,eye:a.eye}],r)
   return {hull:mesh.userData.carved,gap,support,top,real:real.recovered,color,hidden:hidden.recovered,same:same.recovered}
  })
  console.log(check)
  assert(check.hull===4&&check.gap===0&&check.top>0&&check.support>0)
  assert(check.real>0&&check.hidden===0&&check.same===0)
  assert.deepEqual(check.color,[17,85,187,255])
  console.log('PASS four-view reconstruction, visible leg gaps, depth-tested background and no-baseline rejection')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
