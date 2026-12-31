// A compact angular radiance residual. Train on this scan only. Each example
// is a pair of corresponding patches; no pixels or weights leave the session.
function radiancePairs(views){
 const pairs=[]
 function frame(v){
  const w=320,h=Math.round(w*v.source.height/v.source.width)
  const g=makeCanvas(w,h).getContext('2d',{willReadFrequently:true})
  g.drawImage(v.source,0,0,w,h)
  const pixels=g.getImageData(0,0,w,h).data,n=v.seg.n,ids=new Array(n*n)
  for(const o of v.items)if(o.modelId)for(const p of o.pixels)ids[p]=o.modelId
  return p=>{
   const x=Math.floor(p.u*w),y=Math.floor(p.t*h)
   if(x<3||y<3||x>=w-3||y>=h-3)return
   const c=[0,0,0]
   for(let j=y-3;j<=y+3;j++)for(let i=x-3;i<=x+3;i++){
    const k=4*(i+w*j)
    for(let u=0;u<3;u++)c[u]+=pixels[k+u]/12495
   }
   const i=Math.floor(p.t*n)*n+Math.floor(p.u*n)
   const ray=sweepPoint(v,p.u,p.t,1,v.viewAngle)
   const len=Math.hypot(...ray)
   const d=depthAt(v,p.u,p.t)*v.scale
   if(!(d>.16))return
   return {tag:ids[i]||v.seg.labels[i],c,dir:ray.map(q=>-q/len),xyz:[ray[0]*d+v.eye[0]/100,ray[1]*d+(v.eyeHeight??1.42)-1.42,ray[2]*d+v.eye[1]/100]}
  }
 }
 const readers=views.map(frame)
 for(let i=0;i<views.length;i++){
  const v=views[i],read=readers[i]
  // Sample both sides of a viewpoint, with wider baselines where possible.
  for(const j of [i-1,i-2,i+1]){
   const prev=views[j],last=readers[j]
   if(!v.features||!prev?.features||Math.abs(yawDelta(v.viewAngle,prev.viewAngle))>57)continue
   // Add low-texture regions by reprojecting sampled depth into the next
   // camera. Reject hidden points and mismatched semantic regions.
   const observations=matchVideo(prev,v).pairs
   const start=pairs.length
   for(let row=1;row<14;row++)for(let col=1;col<21;col++){
    const p={u:col/21,t:row/14},a=last(p)
    if(!a)continue
    const x=a.xyz[0]-v.eye[0]/100,z=a.xyz[2]-v.eye[1]/100
    const [u,t,depth]=projectView(v,x,a.xyz[1]+1.42-(v.eyeHeight??1.42),z)
    if(depth<.3)continue
    if(u<.025||u>.975||t<.03||t>.97||Math.abs(depthAt(v,u,t)*v.scale-depth)>depth*.06)continue
    observations.push({p,q:{u,t},projected:true})
   }
   for(const {p,q,projected} of observations){
    if(pairs.length-start>=200)break
    const a=last(p),b=read(q)
    if(!a||!b||a.tag!==b.tag)continue
    const distance=(x,y)=>Math.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2])
    if(distance(a.c,b.c)>(projected?.14:.32)||distance(a.xyz,b.xyz)>.55||distance(a.dir,b.dir)<.018)continue
    pairs.push({source:j,targetView:i,c:a.c,from:a.dir,to:b.dir,target:b.c.map((x,k)=>x-a.c[k])})
   }
  }

 }
 return pairs
}
// 6 inputs (sRGB, direction), 8 tanh units, 3 outputs. Subtract the value at
// the capture direction, preserving the original colour at that direction.
function trainRadiance(pairs,absolute=false,validation=null){
 // The optional render residual also uses the original instance-local XYZ.
 const n=8,weights=new Float32Array(n*(absolute?13:10)),grad=new Float32Array(weights.length)
 const m=grad.slice(),var2=grad.slice()
 let seed=383
 for(let i=0;i<weights.length;i++)weights[i]=((seed=seed*16807%2147483647)/2147483647-.5)*(i%10>=7?.025:1.7)
 const hiddenA=new Float32Array(n),hiddenB=new Float32Array(n)
 function loss(sample,backward){
  const {c,from,to,target}=sample
  const e=[-target[0],-target[1],-target[2]]
  for(let j=0;j<n;j++){
   const i=j*10
   let common=weights[i+6]+weights[i]*c[0]+weights[i+1]*c[1]+weights[i+2]*c[2]
   if(absolute)for(let k=0;k<3;k++)common+=sample.xyz[k]*weights[80+j*3+k]
   const forward=d=>Math.tanh(common+weights[i+3]*d[0]+weights[i+4]*d[1]+weights[i+5]*d[2])
   const a=hiddenA[j]=absolute?0:forward(from),b=hiddenB[j]=forward(to)
   for(let k=0;k<3;k++)e[k]+=(b-a)*weights[i+7+k]
  }
  if(backward)for(let j=0;j<n;j++){
   const i=j*10,a=hiddenA[j],b=hiddenB[j]
   let adj=0
   for(let k=0;k<3;k++){
    adj+=e[k]*weights[i+7+k]
    grad[i+7+k]+=e[k]*(b-a)
   }
   const da=absolute?0:adj*(a*a-1),db=adj*(1-b*b)
   grad[i+6]+=da+db
   for(let k=0;k<3;k++){
    grad[i+k]+=c[k]*(da+db)
    grad[i+3+k]+=from[k]*da+to[k]*db
    if(absolute)grad[80+j*3+k]+=sample.xyz[k]*db
   }
  }
  return e[0]**2+e[1]**2+e[2]**2
 }
 const check=validation||pairs.filter((_,i)=>i%5===0),train=validation?pairs:pairs.filter((_,i)=>i%5)
 const baseline=check.reduce((s,p)=>s+p.target.reduce((t,x)=>t+x*x,0),0)
 let best=baseline,net=new Float32Array(weights.length)
 if(train.length>=12&&baseline>1e-7&&(!absolute||check.length>=32)){
  for(let step=1;step<=(absolute?80:42);step++){
   grad.fill(0)
   for(const p of train)loss(p,true)
   for(let k=0;k<weights.length;k++){
    const g=grad[k]/train.length
    m[k]=.9*m[k]+.1*g
    var2[k]=.999*var2[k]+.001*g*g
    weights[k]-=(absolute?.0025:.012)*m[k]/(1-.9**step)/(Math.sqrt(var2[k]/(1-.999**step))+1e-7)
   }
   const score=check.reduce((s,p)=>s+loss(p,false),0)
   if(score<best){best=score;net.set(weights)}
  }
 }
 return {weights:net,samples:pairs.length,active:best<baseline*.997,baseline,best}
}
// A second small network predicts view-dependent loss of confidence from
// observed colour disagreement. It can be useful even for diffuse scenes
// whose signed colour residuals cancel out. Validate the two fits separately.
function fitScanLighting(views){
 const samples=radiancePairs(views)
 // A whole camera is kept out of both ends of the training pairs.
 const held=views.length>>1
 const check=samples.filter(p=>p.targetView===held)
 const training=samples.filter(p=>p.targetView!==held&&p.source!==held)
 const driftSample=p=>{
  const drift=Math.min(.5,2.5*Math.hypot(...p.target))
  return {c:p.c,from:[0,0,0],to:p.to.map((v,i)=>Math.abs(v-p.from[i])),target:[drift,drift,drift]}
 }
 const valid=check.length>=16&&training.length>=24
 const fit=convert=>{
  const net=trainRadiance(valid?training.map(convert):[],false,check.map(convert))
  if(!net.active)net.weights.fill(0)
  return net
 }
 const color=fit(p=>p),confidence=fit(driftSample)
 return {held,training:training.length,validation:check.length,samples:samples.length,active:color.active||confidence.active,color,confidence}
}
function radianceUniforms(net){
 const vec=(j,k)=>new THREE.Vector3().fromArray(net.weights,j*10+k)
 const list=k=>Array.from({length:8},(_,j)=>vec(j,k))
 return {rgbW:{value:list(0)},viewW:{value:list(3)},biasW:{value:Array.from({length:8},(_,j)=>net.weights[10*j+6])},
  outW:{value:list(7)}}
}
