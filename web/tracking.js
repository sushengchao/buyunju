// Planar fallback and full pose tracking in metres.
// Coordinates in camera space are right and back, so positive yaw turns right.
function videoFeatures(source){
 const w=320,h=Math.round(w*(source.videoHeight||source.height)/(source.videoWidth||source.width)),ctx=makeCanvas(w,h).getContext('2d',{willReadFrequently:true})
 ctx.drawImage(source,0,0,w,h)
 const pixels=ctx.getImageData(0,0,w,h).data,gray=new Uint8Array(w*h)
 for(let i=0;i<gray.length;i++)gray[i]=(pixels[4*i]+2*pixels[4*i+1]+pixels[4*i+2])>>2
 const points=[]
 let energy=0
 for(let top=9;top<h-10;top+=14)for(let left=9;left<w-10;left+=14){
  let best=0,x=0,y=0
  for(let j=top;j<Math.min(h-9,top+14);j++)for(let i=left;i<Math.min(w-9,left+14);i++){
   const p=j*w+i
   const dx=gray[p+1]-gray[p-1],dy=gray[p+w]-gray[p-w]
   energy+=Math.abs(dx)+Math.abs(dy)
   if(Math.abs(dx)+Math.abs(dy)<22)continue
   let a=0,b=0,c=0
   for(let k=-1;k<=1;k++)for(let t=-1;t<=1;t++){
    const q=p+k*w+t,g=gray[q+1]-gray[q-1],f=gray[q+w]-gray[q-w]
    a+=g*g;b+=g*f;c+=f*f
   }
   const score=(a*c-b*b)/(a+c+1)
   if(score>best){best=score;x=i;y=j}
  }
  if(best<420)continue
  const values=new Int8Array(64),raw=[]
  let sum=0,ss=0
  for(let b=-7;b<=7;b+=2)for(let a=-7;a<=7;a+=2){
   const p=(y+b)*w+x+a
   const q=(gray[p]+gray[p+1]+gray[p+w]+gray[p+w+1])*.25
   raw.push(q);sum+=q;ss+=q*q
  }
  const mu=sum/64,sd=Math.sqrt(ss/64-mu*mu)
  if(sd<6)continue
  for(let i=0;i<64;i++)values[i]=clamp(Math.round((raw[i]-mu)*36/sd),-127,127)
  points.push({u:(x+1)/w,t:(y+1)/h,values,score:best})
 }
 return {points:points.sort((a,b)=>b.score-a.score).slice(0,240),sharp:energy/(w*h)}
}
function matchVideo(a,b){
 const pairs=[],used=new Map()
 for(const p of a.features.points){
  let best=Infinity,next=Infinity,q
  for(const other of b.features.points){
   if(Math.abs(p.t-other.t)>.36)continue
   let d=0
   for(let i=0;i<64;i++){
    d+=(p.values[i]-other.values[i])**2
    if(d>next)break
   }
   if(d<best){next=best;best=d;q=other}
   else if(d<next)next=d
  }
  if(best>64000||best>.77*next||used.has(q)&&used.get(q).cost<best)continue
  const angle=(v,u)=>Math.atan((u-.5)*2*Math.tan(rad(v.fov/2)))*180/Math.PI
  used.set(q,{p,q,cost:best,shift:angle(a,p.u)-angle(b,q.u)})
 }
 for(const pair of used.values())pairs.push(pair)
 const middle=depthMedian(pairs.map(p=>p.shift))||0
 const vertical=depthMedian(pairs.map(p=>p.p.t-p.q.t))||0
 const stable=pairs.filter(p=>Math.abs(p.shift-middle)<13&&Math.abs((p.p.t-p.q.t)-vertical)<.105)
 const yaw=depthMedian(stable.map(p=>p.shift))||0
 const flow=depthMedian(stable.map(p=>Math.hypot(p.p.u-p.q.u,p.p.t-p.q.t)))||0
 return {pairs:stable,yaw,flow}
}
function registerPair(a,b){
 const {pairs,yaw}=matchVideo(a,b)
 if(pairs.length<6)return null
 const sensor=a.sensorYaw!=null&&b.sensorYaw!=null?yawDelta(b.sensorYaw,a.sensorYaw):null
 const at=(v,p)=>{
  const d=depthAt(v,p.u,p.t)*v.scale
  return [(p.u-.5)*v.source.width*d/focal(v),-d,(.5-p.t)*v.source.height*d/focal(v)]
 }
 // A reflection describes a virtual point behind the glass.
 const stable=(v,p)=>{
  if(!v.seg)return true
  const {labels,n}=v.seg,k=labels[Math.floor(p.t*n)*n+Math.floor(p.u*n)]
  return k!==27&&k!==8
 }
 const samples=pairs.filter(m=>stable(a,m.p)&&stable(b,m.q)).map(m=>({a:at(a,m.p),b:at(b,m.q)})).filter(p=>p.a[1]<-.24&&p.b[1]<-.24&&Math.abs(p.a[2]-p.b[2])<.55)
 if(samples.length<6)return null
 // Search over yaw, eliminating translation with a componentwise median.
 // Score reprojection as well as metric residual to reject depth outliers.
 let best
 const guess=sensor??yaw,range=sensor==null?26:4
 function score(deg){
  const theta=rad(deg),cs=Math.cos(theta),sn=Math.sin(theta)
  const offsets=samples.map(p=>[p.a[0]-cs*p.b[0]+sn*p.b[1],p.a[1]-sn*p.b[0]-cs*p.b[1]])
  const dx=depthMedian(offsets.map(d=>d[0])),dz=depthMedian(offsets.map(d=>d[1]))
  let loss=0,hits=0
  for(let i=0;i<samples.length;i++){
   const p=samples[i],x=dx-offsets[i][0],z=dz-offsets[i][1]
   const dist=Math.hypot(x,z)/Math.max(1.1,-p.a[1])
   const bearing=Math.abs(x*p.a[1]-z*p.a[0])/Math.max(.4,p.a[1]*p.a[1]+p.a[0]*p.a[0])
   loss+=Math.min(.35,bearing*2+dist*.56)
   if(dist<.2&&bearing<.052)hits++
  }
  loss=loss/samples.length+Math.abs(deg-guess)*(sensor==null?.00034:.01)
  if(!best||loss<best.loss)best={dx,dz,deg,hits,loss}
 }
 for(let i=-range;i<=range;i+=2)score(guess+i)
 const mid=best.deg
 for(let i=-1.5;i<1.6;i+=.25)score(mid+i)
 if(best.hits<Math.max(5,samples.length*.35)||Math.hypot(best.dx,best.dz)>2.3)return null
 if(Math.hypot(best.dx,best.dz)<.035)best.dx=best.dz=0
 return best
}
// Add independent links across overlapping views. Optimise yaw and horizontal
// translation jointly, fixing the first camera and respecting verified closure.
function refineRoute(views,edges,closed){
 const n=views.length
 if(n<6)return 0
 const direct=edges.length
 for(let j=2;j<n;j++){
  const b=views[j]
  let checked=0
  for(let i=j-2;i>=0&&checked<5;i--){
   const a=views[i],delta=yawDelta(b.yaw,a.yaw)
   if(Math.abs(delta)>42||Math.hypot(a.origin[0]-b.origin[0],a.origin[1]-b.origin[1])>2)continue
   if(edges.some(e=>e.i===i&&e.j===j))continue
   checked++
   if(Math.abs((a.pitch||0)-(b.pitch||0))>.05||Math.abs((a.roll||0)-(b.roll||0))>.05)continue
   const p=registerPair(a,b)
   if(!p||p.hits<15||p.loss>.09||Math.abs(yawDelta(p.deg,delta))>9)continue
   const [x,z]=turnFloor(p.dx,p.dz,rad(a.yaw))
   if(Math.hypot(a.origin[0]+x-b.origin[0],a.origin[1]+z-b.origin[1])>.42)continue
   edges.push({i,j,p})
  }
 }
 if(edges.length===direct)return 0
 const fixed=i=>!i||closed&&i===n-1
 for(let step=0;step<20;step++){
  const correction=views.map(()=>[0,0,0,0])
  for(const {i,j,p} of edges){
   const a=views[i],b=views[j],[dx,dz]=turnFloor(p.dx,p.dz,rad(a.yaw))
   const da=yawDelta(a.yaw+p.deg,b.yaw),x=a.origin[0]+dx-b.origin[0],z=a.origin[1]+dz-b.origin[1]
   const w=clamp(p.hits/32,.3,1.6)/(1+p.loss*6)/Math.max(1,Math.hypot(x,z,da*.035)/.13)
   for(const k of [i,j]){
    const c=correction[k],sign=k===i?-w:w
    c[0]+=sign*x;c[1]+=sign*z;c[2]+=sign*da;c[3]+=w
   }
  }
  for(const [i,[x,z,a,w]] of correction.entries()){
   if(fixed(i)||!w)continue
   const v=views[i],k=.58/w
   v.yaw=wrapAngle(v.yaw+k*a)
   v.origin=[v.origin[0]+x*k,v.origin[1]+z*k]
  }
 }
 return edges.length-direct
}
function positionVideo(shots){
 // The source frames are time ordered. Never invent a circular camera path.
 const accepted=[shots[0]],edges=[]
 Object.assign(shots[0],{yaw:0,origin:[0,0],eyeHeight:1.42,pitch:0,roll:0})
 for(let i=1;i<shots.length;i++){
  const b=shots[i]
  let candidate=null
  for(const a of accepted.slice(-3).reverse()){
   const pose=registerPair(a,b)
   candidate=trackPose(a,b,pose)
   if(!candidate)continue
   const [dx,dz]=turnFloor(candidate.origin[0]-a.origin[0],candidate.origin[1]-a.origin[1],-rad(a.yaw))
   edges.push({i:accepted.indexOf(a),j:accepted.length,p:{dx,dz,hits:candidate.inliers,loss:candidate.reprojection??pose?.loss??.1,deg:yawDelta(candidate.yaw,a.yaw)}})
   break
  }
  if(!candidate)continue
  Object.assign(b,candidate)
  accepted.push(b)
 }
 if(accepted.length<3||accepted.length<shots.length*.55)throw Error('tracking')
 const first=accepted[0],last=accepted.at(-1)
 let closed=false
 if(accepted.length>=6&&Math.abs(yawDelta(last.yaw,0))<34){
  const loop=registerPair(first,last)
  if(loop&&loop.hits>=12&&Math.hypot(loop.dx,loop.dz)<.8&&Math.hypot(last.origin[0],last.origin[1])<2.2){
   const da=yawDelta(loop.deg,last.yaw),dx=loop.dx-last.origin[0],dz=loop.dz-last.origin[1]
   accepted.forEach((v,i)=>{
    const t=i/(accepted.length-1)
    v.yaw=wrapAngle(v.yaw+t*da);v.origin[0]+=dx*t;v.origin[1]+=dz*t
   })
   closed=true
  }
 }
 const links=refineRoute(accepted,edges,closed)
 const spatial=accepted.filter(v=>v.spatial).length
 const extent=Math.max(...accepted.map(v=>Math.hypot(...v.origin,v.eyeHeight-first.eyeHeight)))
 if(extent<.075&&Math.max(...accepted.map(v=>Math.hypot(yawDelta(v.yaw,0),v.pitch*180/Math.PI)))<5)throw Error('tracking')
 // An unmatched tail has no reliable map coordinates. Guide the user
 // back to the final registered image, never draw a guessed trajectory.
 if(last!==shots.at(-1))last.lostAfter=true
 first.route={spatial,selected:shots.length,kept:accepted.length,closed,extent,links,bridges:accepted.filter(q=>q.bridged).length}
 shots.splice(0,shots.length,...accepted)
 return shots.length-1+Number(closed)+links
}
// Separate touching pieces only at a sustained range discontinuity.
// Narrow bridges require independent lobes. Retain every mask pixel once.
function splitInstances(v){
 const {n}=v.seg
 function split(o,level=0){
  if(o.network||level>=2||!['chair','cabinet','plant','table','desk'].includes(o.kind)||o.joinedSeat)return [o]
  const [l,t,w,h]=o.bounds.map(f=>Math.round(f*n))
  if(w<16||h<10||o.pixels.length<n*n*.012)return [o]
  const z=new Float32Array(w*h),counts=new Uint16Array(w)
  for(const p of o.pixels){
   const x=p%n-l,y=(p/n|0)-t
   counts[x]++
   z[y*w+x]=depthAt(v,(p%n+.5)/n,((p/n|0)+.5)/n)*v.scale
  }
  let best=null,left=0
  for(let x=1;x<w;x++){
   left+=counts[x-1]
   if(x<8||x>w-8||Math.min(left,o.pixels.length-left)<Math.max(.006*n*n,.18*o.pixels.length))continue
   const jump=[]
   let cross=0
   for(let row=0;row<h;row++){
    const p=row*w+x,a=z[p-3],b=z[p+2]
    if(z[p-1]&&z[p])cross++
    if(a&&b)jump.push((b-a)/Math.max(1.45,Math.min(a,b)))
   }
   const edge=depthMedian(jump)||0
   const narrow=cross<h*.14&&Math.min(...[counts[x-1],counts[x]])<.19*h&&
    Math.min(...[counts.slice(0,x),counts.slice(x)].map(a=>Math.max(...a)))>.54*h
   if(jump.length<h*(narrow?.08:.32)||Math.abs(edge)<(narrow?.075:.145)||
       jump.filter(d=>d*Math.sign(edge)>.06).length<jump.length*.76)continue
   let immediate=0
   for(let r=0;r<h;r++){
    const p=r*w+x
    if(z[p]&&z[p-1])immediate+=Math.abs(z[p]-z[p-1])/cross
   }
   const score=Math.abs(edge)*Math.sqrt(jump.length/h)+immediate+(narrow?.12:0)
   if(!best||score>best.score)best={x,score}
  }
  if(!best)return [o]
  const parts=[[],[]]
  for(const p of o.pixels)parts[Number(p%n>=l+best.x)].push(p)
  return parts.flatMap(pixels=>{
   let a=n,b=n,c=0,d=0
   for(const p of pixels){
    const x=p%n,y=p/n|0
    a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)
   }
   return split({...o,pixels:Int32Array.from(pixels),bounds:[a/n,b/n,(c-a+1)/n,(d-b+1)/n],split:true},level+1)
  })
 }
 v.items=v.items.flatMap(o=>split(o))
}
// Compare only points inside the candidate masks. A feature tracked onto
// another piece of the same class is negative evidence for identity.
function instanceVotes(a,b,cache,force=false){
 if(!a.v.features||!b.v.features||!force&&!a.o.split&&!b.o.split&&
  !a.v.items.some(o=>o!==a.o&&o.kind===a.o.kind)&&!b.v.items.some(o=>o!==b.o&&o.kind===b.o.kind))return 0
 if(!cache.has(b.v))cache.set(b.v,matchVideo(a.v,b.v).pairs)
 const locate=(v,p)=>{
  if(!v.instanceMap){
   const m=Array(v.seg.n**2)
   for(const o of v.items)for(const i of o.pixels)m[i]=o
   v.instanceMap=m
  }
  return v.instanceMap[(p.u*v.seg.n|0)+v.seg.n*(p.t*v.seg.n|0)]
 }
 let yes=0,no=0
 for(const {p,q} of cache.get(b.v)){
  const u=locate(a.v,p),v=locate(b.v,q)
  if(u===a.o&&v===b.o)yes++
  else if(u===a.o&&v?.kind===b.o.kind||v===b.o&&u?.kind===a.o.kind)no++
 }
 return yes>=3&&yes>no?1:no>=3&&no>2*yes?-1:0
}
function videoIdentity(a,b){
 const x=a.o,y=b.o
 if(!catalog[x.kind]||x.kind!==y.kind)return false
 const depth=catalog[x.kind][2]*.42
 const adjusted=q=>[q.x+Math.sin(rad(q.bearing))*depth,q.y-Math.cos(rad(q.bearing))*depth]
 const [ax,az]=adjusted(a),[bx,bz]=adjusted(b)
 const dist=Math.hypot(ax-bx,az-bz)
 if(dist>clamp(catalog[x.kind][1]*.52,34,98))return false
 if(Math.abs(yawDelta(a.bearing,b.bearing))<32)return true
 const color=q=>{
  if(q.o.tint)return q.o.tint
  const g=makeCanvas(48,48).getContext('2d')
  g.drawImage(q.v.source,0,0,48,48)
  const {n}=q.v.seg,d=g.getImageData(0,0,48,48).data,avg=[0,0,0]
  for(const p of q.o.pixels){
   const j=4*(Math.floor((p/n|0)*48/n)*48+Math.floor(p%n*48/n))
   for(let k=0;k<3;k++)avg[k]+=d[j+k]/q.o.pixels.length
  }
  return q.o.tint=avg
 }
 const ca=color(a),cb=color(b)
 return Math.hypot(...ca.map((v,i)=>v-cb[i]))<88
}
// One upholstered piece can split into adjoining chair and sofa regions.
// Reconcile only touching segments with overlapping extents and similar depth.
function uniteSeating(v){
 const {n}=v.seg
 const seats=v.items.filter(o=>!o.network&&['chair','sofa'].includes(o.kind))
 for(const a of seats){
  if(!v.items.includes(a))continue
  for(const b of seats){
   if(!v.items.includes(b)||a.kind===b.kind||a.pixels.length<b.pixels.length)continue
   if(hitArea(a.bounds,b.bounds)<.42*Math.min(markArea(a.bounds),markArea(b.bounds)))continue
   const d1=surfaceDepth(v,a),d2=surfaceDepth(v,b)
   if(!d1||!d2||Math.max(d1,d2)>Math.min(d1,d2)*1.35)continue
   const mask=new Set(a.pixels)
   let border=0
   for(const k of b.pixels)if(mask.has(k+n)||mask.has(k-n)||k%n&&mask.has(k-1)||k%n<n-1&&mask.has(k+1))border++
   if(border<6)continue
   const [x,y,w,h]=a.bounds,[l,t,u,z]=b.bounds
   const left=Math.min(x,l),top=Math.min(y,t)
   a.bounds=[left,top,Math.max(x+w,l+u)-left,Math.max(y+h,t+z)-top]
   a.pixels=Int32Array.from([...a.pixels,...b.pixels])
   a.joinedSeat=true
   v.items.splice(v.items.indexOf(b),1)
  }
 }
}
// Link fragments where an armchair is labelled as a sofa from another side.
// Require shared details on the object itself, never just on its background.
function mergeVideoGroups(groups){
 const cache=new Map(),masks=new Map(),seats=['chair','sofa','bench']
 function inside(obs,p){
  if(!masks.has(obs))masks.set(obs,new Set(obs.o.pixels))
  const n=obs.v.seg.n
  return masks.get(obs).has(Math.floor(p.u*n)+n*Math.floor(p.t*n))
 }
 function shared(a,b){
  if(!catalog[a.o.kind]||!catalog[b.o.kind])return false
  if(a.o.kind!==b.o.kind&&!(seats.includes(a.o.kind)&&seats.includes(b.o.kind)))return false
  if(Math.abs(yawDelta(a.bearing,b.bearing))>54||Math.hypot(a.x-b.x,a.y-b.y)>170)return false
  if(!cache.has(a.v))cache.set(a.v,new Map())
  const matches=cache.get(a.v)
  if(!matches.has(b.v))matches.set(b.v,matchVideo(a.v,b.v).pairs)
  let hits=0,seen=0
  for(const {p,q} of matches.get(b.v)){
   const first=inside(a,p),second=inside(b,q)
   if(first||second)seen++
   if(first&&second)hits++
  }
  return hits>=4&&hits>=.64*seen
 }
 for(let i=0;i<groups.length;i++){
  const root=groups[i]
  for(let j=groups.length-1;j>i;j--){
   const other=groups[j]
   if(root.views.some(a=>other.views.some(b=>a.v===b.v)))continue
   if(!root.views.some(a=>other.views.some(b=>shared(a,b))))continue
   root.views.push(...other.views)
   groups.splice(j,1)
  }
 }
}
