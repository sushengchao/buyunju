// Ray intersections with the estimated room shell. All lengths in cm.
function shellPoint(v,r,u,t){
 const [dx,dy,dz]=sweepPoint(v,u,t,1,v.viewAngle),[x,z]=v.eye
 const a=Math.abs(dx)<1e-6?Infinity:((dx>0?r.w:0)-x)/dx
 const b=Math.abs(dz)<1e-6?Infinity:((dz>0?r.h:0)-z)/dz
 const c=Math.abs(dy)<1e-6?Infinity:((dy>0?(r.ceiling||270):0)-cameraHeight(v))/dy
 const d=Math.min(a,b,c)
 return {x:x+dx*d,y:cameraHeight(v)+dy*d,z:z+dz*d,d,plane:d!==c?0:dy<0?1:2}
}
function backgroundSource(v){
 if(v.background)return v.background
 const {n,labels}=v.seg,mask=makeCanvas(n,n),ctx=mask.getContext('2d',{willReadFrequently:true})
 for(let p=0;p<labels.length;p++){
  const k=labels[p]
  if(catalog[sceneClasses[k]]||[18,29,39,57,65,66,85].includes(k))ctx.fillRect(p%n-2,(p/n|0)-2,5,6)
 }
 for(const o of v.items)if(o.modelId)for(const p of completeSeat(v,o).pixels)ctx.fillRect(p%n-2,(p/n|0)-2,5,6)
 const raw=ctx.getImageData(0,0,n,n).data,holes=new Uint8Array(n*n)
 for(let i=0;i<holes.length;i++)holes[i]=raw[4*i+3]
 const a=rad(v.viewAngle)
 return v.background={mask,holes,cs:Math.cos(a),sn:Math.sin(a),fx:focal(v)/v.source.width,fy:focal(v)/v.source.height}
}
// Inverse warp only onto surfaces that were actually seen by another camera.
// The depth test rejects nearer objects even where segmentation missed them.
function revealBackground(v,views,r){
 const {n}=v.seg,{holes,mask}=backgroundSource(v)
 const cameras=views.filter(q=>q!==v&&Math.abs(yawDelta(q.viewAngle,v.viewAngle))<108)
  .map(q=>({q,b:backgroundSource(q),travel:Math.hypot(q.eye[0]-v.eye[0],q.eye[1]-v.eye[1])}))
  .filter(q=>q.travel>8).sort((a,b)=>b.travel-a.travel).slice(0,7)
 const owner=new Uint8Array(n*n),count=holes.reduce((a,b)=>a+!!b,0)
 let recovered=0
 if(!cameras.length||!count)return {mask,source:v.source,recovered,count}
 for(let p=0;p<holes.length;p++){
  if(!holes[p])continue
  const point=shellPoint(v,r,(p%n+.5)/n,((p/n|0)+.5)/n)
  let best=0
  for(let i=0;i<cameras.length;i++){
   const {q,b}=cameras[i],x=point.x-q.eye[0],z=point.z-q.eye[1]
   const [u,t,d]=projectView(q,x,point.y-cameraHeight(q),z)
   if(d<18)continue
   const edge=Math.min(u,t,1-u,1-t)
   if(edge<.025)continue
   const m=q.seg.n,k=Math.floor(t*m)*m+Math.floor(u*m)
   if(b.holes[k])continue
   const label=q.seg.labels[k]
   if(point.plane===1?![3,28].includes(label):point.plane===2?label!==5:![0,8,14,58,82].includes(label))continue
   const depth=q.depth.data[Math.floor(t*q.depth.height)*q.depth.width+Math.floor(u*q.depth.width)]*100*q.scale
   const diff=Math.abs(depth-d)
   if(!(depth>0)||diff>Math.max(18,d*.19))continue
   const score=Math.min(1,edge*6)/(1+diff*.09)
   if(score>best){owner[p]=i+1;best=score}
  }
 }
 for(let p=0;p<owner.length;p++){
  if(!owner[p])continue
  if(!owner[p-1]&&!owner[p+1]&&!owner[p-n]&&!owner[p+n])owner[p]=0
  else recovered++
 }
 if(!recovered)return {mask,source:v.source,recovered,count}
 const {width:w,height:h}=v.source,source=makeCanvas(w,h),ctx=source.getContext('2d',{willReadFrequently:true})
 ctx.drawImage(v.source,0,0)
 const out=ctx.getImageData(0,0,w,h),pixels=out.data
 const remaining=makeCanvas(n,n),g=remaining.getContext('2d')
 g.drawImage(mask,0,0)
 for(let p=0;p<owner.length;p++)if(owner[p])g.clearRect(p%n,p/n|0,1,1)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const p=Math.floor(j*n/h)*n+Math.floor(i*n/w),idx=owner[p]
  if(!idx)continue
  const a=cameras[idx-1],{q,b}=a
  a.read??=scanPixels(q.source)
  const pt=shellPoint(v,r,(i+.5)/w,(j+.5)/h),x=pt.x-q.eye[0],z=pt.z-q.eye[1]
  const [u,t]=projectView(q,x,pt.y-cameraHeight(q),z)
  const rgb=a.read(u,t)
  for(let c=0;c<3;c++)pixels[4*(i+w*j)+c]=rgb[c]*255
 }
 ctx.putImageData(out,0,0)
 return {mask:remaining,source,recovered,count}
}

// A flat wall occasionally acquires the colour of a removed sofa. Only
// constrain neural fills below an observed low-variance patch of the wall.
// Never overwrite the pixels restored from an independent observation.
function regularizeWall(v,r,mask,plate){
 const {n,labels}=v.seg
 const pending=mask.getContext('2d').getImageData(0,0,n,n).data
 const ctx=plate.getContext('2d'),W=plate.width,H=plate.height
 const frame=ctx.getImageData(0,0,W,H),rgb=frame.data
 const fill=new Uint8Array(n*n)
 for(let i=0;i<fill.length;i++)fill[i]=pending[i*4+3]
 const estimate=[]
 for(let x=2;x<n-2;x++){
  let y=0
  while(y<n){
   while(y<n&&!fill[y*n+x])y++
   const first=y
   while(y<n&&fill[y*n+x])y++
   if(first<10||y-first<4)continue
   const mean=[0,0,0],sq=[0,0,0]
   let count=0
   for(let j=first-10;j<=first-3;j++)for(let i=x-2;i<=x+2;i++){
    const p=j*n+i
    if(labels[p]!==0||v.background.holes[p])continue
    const k=4*(Math.floor((j+.5)*H/n)*W+Math.floor((i+.5)*W/n))
    count++
    for(let c=0;c<3;c++){const a=rgb[k+c];mean[c]+=a;sq[c]+=a*a}
   }
   if(count<34)continue
   for(let c=0;c<3;c++)mean[c]/=count
   if(sq.some((s,c)=>s/count-mean[c]*mean[c]>92))continue
   for(let j=first;j<y;j++){
    if(shellPoint(v,r,(x+.5)/n,(j+.5)/n).plane!==0)continue
    estimate[j*n+x]=mean
   }
  }
 }
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const p=Math.floor(j*n/H)*n+Math.floor(i*n/W)
  if(!estimate[p])continue
  const k=4*(j*W+i)
  for(let c=0;c<3;c++){
   let col=0,count=0
   for(let a=-4;a<=4;a++)if(estimate[p+a]){col+=estimate[p+a][c];count++}
   const base=col/count
   rgb[k+c]=base+18*Math.tanh((rgb[k+c]-base)/30)
  }
 }
 ctx.putImageData(frame,0,0)
}
