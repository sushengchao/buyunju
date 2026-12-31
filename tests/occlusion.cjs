const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 const p=await browser.newPage()
 await p.goto(process.argv[2])
 const res=await p.evaluate(()=>{
  const n=72,source=makeCanvas(n,n),out=makeCanvas(n,n)
  const g=source.getContext('2d'),ctx=out.getContext('2d')
  g.fillStyle='red';g.fillRect(0,0,n,n)
  ctx.fillStyle='blue';ctx.fillRect(0,0,n,n)
  const data=new Float32Array(n*n).fill(3),labels=new Uint8Array(n*n).fill(23)
  const pixels=[],common=new Uint8Array(n*n)
  for(let y=14;y<55;y++)for(let x=5;x<25;x++){
   const j=y*n+x
   pixels.push(j);common[j]=1
   data[j+35]=y<35?1:5
  }
  const obj={pixels,bounds:[5/n,14/n,20/n,41/n]},v={depth:{data,width:n,height:n},seg:{n,labels},source}
  foregroundMask(v,[{shape:obj,obj,ratio:1,to:[40/n,14/n,20/n,41/n],z:3}],out,common)
  const front=[...ctx.getImageData(50,22,1,1).data],back=[...ctx.getImageData(50,46,1,1).data]
  const q={v:{...v,yaw:359,fov:72},o:obj},r={v:{...v,yaw:1,fov:72},o:obj}
  return {front,back,match:overlapScan(q,r)}
 })
 console.log(res)
 assert.deepEqual(res.front,[255,0,0,255]);assert.deepEqual(res.back,[0,0,255,255]);assert(res.match>.8)
 console.log('PASS nearer object occludes, farther object stays behind, overlap through north seam',res)
 }finally{await browser.close()}
})()
