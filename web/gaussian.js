// Centimetres, Y up. Splats live under either the room or one furniture
// transform. The three local tangent scales define a positive 3D covariance.
function gaussianSet(){
 return {position:[],rgb:[],axis:[],sigma:[],reference:[],opacity:[]}
}
function pushGaussian(g,x,y,z,nx,ny,nz,sx,sy,sz,c,d,opacity){
 g.position.push(x,y,z);g.axis.push(nx,ny,nz);g.sigma.push(sx,sy,sz)
 g.rgb.push(...c);g.reference.push(...d);g.opacity.push(opacity)
}
function scanPixels(canvas){
 const {width:w,height:h}=canvas
 const p=canvas.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data
 return (u,t)=>{
  const k=(clamp(Math.floor(t*h),0,h-1)*w+clamp(Math.floor(u*w),0,w-1))*4
  return [p[k]/255,p[k+1]/255,p[k+2]/255]
 }
}
// Local photometric refinement. At offsets of one initial sigma fit
// C=alpha*G*foreground+(1-alpha*G)*background, using the outer tap as the
// background estimate. Bounds keep uncertain boundaries from growing halos.
function fitFootprint(g,read,u,t,du,dt){
 if(u<2*du||u>1-2*du||t<2*dt||t>1-2*dt)return
 const i=g.opacity.length-1,k=3*i,alpha=g.opacity[i]
 const samples=[]
 for(let dir=0;dir<4;dir++){
  const dx=dir<2?(dir?du:-du):0,dy=dir>=2?(dir===2?dt:-dt):0
  const mid=read(u+dx,t+dy),outer=read(u+2*dx,t+2*dy)
  let num=0,den=0
  for(let q=0;q<3;q++){
   const diff=g.rgb[k+q]-outer[q]
   num+=(mid[q]-outer[q])*diff;den+=diff*diff
  }
  if(den>.002)samples.push([dir>>1,den,num])
 }
 if(!samples.length)return
 const scale=[1,1]
 let a=alpha
 for(let j=0;j<4;j++){
  let da=0,ds=[0,0]
  for(const [axis,p,q] of samples){
   const z=scale[axis],weight=Math.exp(-.5/(z*z))
   const derivative=clamp((a*weight*p-q)/(p+.02),-.45,.45)*weight
   da+=derivative;ds[axis]+=derivative*a/(z*z*z)
  }
  a=clamp(a-.14*da/samples.length,alpha*.7,Math.min(.96,alpha*1.25))
  for(let axis=0;axis<2;axis++)scale[axis]=clamp(scale[axis]-.21*ds[axis],.67,1.3)
 }
 g.opacity[i]=a;g.sigma[k]*=scale[0];g.sigma[k+1]*=scale[1]
}
// Assign measured samples to the room envelope. The depth prior allows relief
// on walls but prevents pieces of a moving object from becoming permanent.
function roomGaussians(views,r,budget){
 const result=gaussianSet(),cells=new Map(),W=r.w/2,D=r.h/2,H=r.ceiling||270
 const pitch=clamp(Math.sqrt((4*W*D+2*(W+D)*H)/budget),1.35,6)
 const perView=budget*2.3/views.length
 for(const v of views){
  const {n,labels}=v.seg,blocked=new Uint8Array(n*n)
  for(let p=0;p<labels.length;p++){
   const k=labels[p]
   if(catalog[sceneClasses[k]]||[18,29,39,57,65,66,85].includes(k))blocked[p]=1
  }
  for(const o of v.items)if(o.modelId)for(const p of completeSeat(v,o).pixels)blocked[p]=1
  const read=scanPixels(v.source),ratio=v.source.width/v.source.height
  const cols=Math.round(Math.sqrt(perView*ratio)),rows=Math.round(cols/ratio)
  const ox=v.eye[0]-W,oz=v.eye[1]-D,f=focal(v)
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const u=(i+.5)/cols,t=(j+.5)/rows,p=Math.floor(t*n)*n+Math.floor(u*n)
   if(blocked[p]||blocked[p-1]||blocked[p+1]||blocked[p+n]||blocked[p-n])continue
   const k=labels[p]
   if(![0,3,5,8,14,28,58,82].includes(k))continue
   const [ax,ay,az]=sweepPoint(v,u,t,1,v.viewAngle)
   const tx=((ax>0?W:-W)-ox)/ax,tz=((az>0?D:-D)-oz)/az
   let z=Math.min(tx,tz),normal=tx<tz?[-Math.sign(ax),0,0]:[0,0,-Math.sign(az)]
   if(k===3||k===28||k===5){
    if(k===5?ay<=.05:ay>=-.05)continue
    z=((k===5?H:0)-cameraHeight(v))/ay;normal=[0,k===5?-1:1,0]
   }
   if(!Number.isFinite(z)||z<25||z>1600)continue
   const measured=v.depth.data[Math.floor(t*v.depth.height)*v.depth.width+Math.floor(u*v.depth.width)]*100*v.scale
   if(!normal[1]&&measured>10)z-=clamp((z-measured)*.06,0,6)
   const x=ox+ax*z+normal[0]*.7,y=cameraHeight(v)+ay*z+normal[1]*.6,b=oz+az*z+normal[2]*.7
   if(Math.abs(x)>W||Math.abs(b)>D||y<0||y>H)continue
   const facing=Math.abs(ax*normal[0]+ay*normal[1]+az*normal[2])/Math.hypot(ax,ay,az)
   if(facing<.16)continue
   const size=clamp(z*v.source.width/(f*cols)*.77,pitch*.62,pitch*1.6)
   const weight=facing*Math.min(1,9*Math.min(u,t,1-u,1-t))/size
   const key=Math.round(x/pitch)+2048*(Math.round(b/pitch)+2048*Math.round(y/pitch))
   const prior=cells.get(key),color=read(u,t)
   if(prior&&prior.normal[1]===normal[1]){
    // Weighted least squares colour fit, rejecting inconsistent observations.
    const err=Math.hypot(...color.map((q,i)=>q-prior.color[i]))
    if(err<.19){
     const a=weight/(prior.weight+weight)
     for(let j=0;j<3;j++)prior.color[j]+=a*(color[j]-prior.color[j])
     prior.weight+=weight;continue
    }
    if(prior.weight>=weight)continue
   }
   const len=Math.hypot(ax,ay,az)
   cells.set(key,{x,y,b,normal,size,weight,color,dir:[-ax/len,-ay/len,-az/len],facing,read,u,t,du:.77/cols,dt:.77/rows})
  }
 }
 const stride=Math.max(1,cells.size/budget)
 let index=0,next=0
 for(const p of cells.values()){
  if(index++<next)continue
  next+=stride
  const s=p.size*Math.sqrt(stride),stretch=Math.min(1.7,1/p.facing)
  pushGaussian(result,p.x,p.y,p.b,...p.normal,s*stretch,s,s*.17,p.color,p.dir,p.normal[1]?.34:.68)
  fitFootprint(result,p.read,p.u,p.t,p.du,p.dt)
 }
 return result
}
// Fuse only front-visible, same-instance depths. One observation per
// camera per pixel even when a more distant surface projects there too.
function denseSurface(scan,views){
 const {v,o}=scan,n=v.seg.n,N=n*n
 if(!o.modelId||o.kind==='mirror')return
 const ref=new Float32Array(N),sum=new Float32Array(N),weights=new Float32Array(N)
 const candidates=views.filter(q=>q!==v&&q.depth&&q.items.some(p=>p.modelId===o.modelId)&&
  Math.abs(yawDelta(q.viewAngle,v.viewAngle))<50&&Math.hypot(q.eye[0]-v.eye[0],q.eye[1]-v.eye[1],cameraHeight(q)-cameraHeight(v))>=8)
  .sort((a,b)=>Math.abs(a.time-v.time)-Math.abs(b.time-v.time)).slice(0,5)
 if(!candidates.length)return
 for(const i of o.pixels)ref[i]=v.scale*depthAt(v,(i%n+.5)/n,((i/n|0)+.5)/n)
 for(const q of candidates){
  const m=q.seg.n,buffer=new Float32Array(N)
  const item=q.items.find(p=>p.modelId===o.modelId)
  for(const k of item.pixels){
   const u=(k%m+.5)/m,t=((k/m|0)+.5)/m,d=depthAt(q,u,t)*q.scale
   if(!(d>.2))continue
   const [x,y,z]=sweepPoint(q,u,t,d,q.viewAngle)
   const [a,b,h]=projectView(v,x+(q.eye[0]-v.eye[0])/100,y+(cameraHeight(q)-cameraHeight(v))/100,z+(q.eye[1]-v.eye[1])/100)
   if(!(h>.2&&a>=0&&b>=0&&a<1&&b<1))continue
   const j=(a*n|0)+n*(b*n|0)
   if(ref[j]&&(!buffer[j]||h<buffer[j]))buffer[j]=h
  }
  for(const j of o.pixels)if(buffer[j]){
   const error=buffer[j]-ref[j],limit=Math.min(.22,ref[j]*.085)
   if(Math.abs(error)>=limit)continue
   const w=(1-(error/limit)**2)**2
   weights[j]+=w;sum[j]+=error*w
  }
 }
 const stride=n+1,correction=scan.correction||new Float32Array(stride*stride)
 let supported=0
 for(const j of o.pixels){
  if(weights[j]<.1)continue
  supported++
  const k=j+(j/n|0)
  correction[k]=(correction[k]+sum[j]/v.scale)/(1+weights[j])
 }
 if(supported){scan.correction=correction;scan.denseSupport=supported}
}
// Depth corrections in the front camera's optical coordinates. Only matches
// inside both instance masks vote. Remove the per-frame depth bias before
// diffusing the residual over the neighbouring vertices of the same piece.
function fuseObjectDepth(scan,views){
 const {v,o}=scan
 if(!v.features)return
 const n=v.seg.n,width=n+1,front=new Set(o.pixels),theta=rad(v.viewAngle)
 const sum=new Float32Array(width*width),votes=new Float32Array(sum.length)
 let hits=0
 const candidates=views.filter(b=>b!==v&&b.features&&Math.abs(yawDelta(b.viewAngle,v.viewAngle))<48)
  .sort((a,b)=>Math.abs(a.time-v.time)-Math.abs(b.time-v.time)).slice(0,6)
 for(const b of candidates){
  const item=b.items.find(q=>q.modelId===o.modelId)
  if(!item)continue
  const other=new Set(item.pixels),valid=[]
  for(const {p,q} of matchVideo(v,b).pairs){
   if(!front.has(Math.floor(p.t*n)*n+Math.floor(p.u*n))||
      !other.has(Math.floor(q.t*b.seg.n)*b.seg.n+Math.floor(q.u*b.seg.n)))continue
   const aDepth=depthAt(v,p.u,p.t)*v.scale,bDepth=depthAt(b,q.u,q.t)*b.scale
   if(aDepth<=.2||bDepth<=.2)continue
   const [x,y,z]=sweepPoint(b,q.u,q.t,bDepth,b.viewAngle)
   const dx=x+(b.eye[0]-v.eye[0])/100,dz=z+(b.eye[1]-v.eye[1])/100
   const [u,t,projected]=projectView(v,dx,y+(b.eyeHeight??1.42)-(v.eyeHeight??1.42),dz)
   if(Math.hypot(u-p.u,t-p.t)>.06||Math.abs(projected-aDepth)>.45)continue
   valid.push({x:Math.round(p.u*n),y:Math.round(p.t*n),delta:projected-aDepth})
  }
  if(valid.length<3)continue
  const bias=depthMedian(valid.map(q=>q.delta))
  for(const pt of valid){
   const error=pt.delta-bias
   if(Math.abs(error)>.18)continue
   hits++
   for(let y=Math.max(0,pt.y-10);y<=Math.min(n,pt.y+10);y++)for(let x=Math.max(0,pt.x-10);x<=Math.min(n,pt.x+10);x++){
    const weight=Math.exp(-((pt.x-x)**2+(pt.y-y)**2)/60),p=x+width*y
    sum[p]+=weight*error;votes[p]+=weight
   }
  }
 }
 if(!hits)return
 for(let i=0;i<sum.length;i++)sum[i]/=(1+votes[i])*v.scale
 scan.correction=sum;scan.support=hits
}
// Side silhouettes restrict how far the seat or back can extend at each
// height. Reject partial observations and interpolate only adjacent valid rows.
function sideProfiles(scan){
 const profiles=[]
 for(const [sample,flip] of [[scan.left,false],[scan.right,true]]){
  if(!sample)continue
  const {v,o}=sample,n=v.seg.n,[x,y,w,h]=o.bounds.map(a=>Math.round(a*n))
  const lo=new Float32Array(h).fill(1),hi=new Float32Array(h)
  for(const p of completeSeat(v,o).pixels){
   const row=(p/n|0)-y,u=(p%n-x+.5)/w,b=flip?1-u:u
   if(row<0||row>=h||u<0||u>1)continue
   lo[row]=Math.min(lo[row],b);hi[row]=Math.max(hi[row],b)
  }
  profiles.push({lo,hi,h})
 }
 return t=>{
  let back=0,front=1,valid=false
  for(const {lo,hi,h} of profiles){
   const row=clamp(Math.floor(t*h),0,h-1)
   let start=1,end=0
   for(let j=Math.max(0,row-2);j<=Math.min(h-1,row+2);j++){
    start=Math.min(start,lo[j]);end=Math.max(end,hi[j])
   }
   if(end-start<.12)continue
   valid=true;back=Math.max(back,start-.025);front=Math.min(front,end+.025)
  }
  return valid&&front-back>.1?[back-.5,front-.5]:null
 }
}
// Sample the observed sides in instance-local coordinates. Surface derivatives
// orient the ellipsoids. Unseen regions retain the filled underlying solid.
function furnitureGaussians(mesh,budget){
 const T=THREE,g=gaussianSet(),geo=mesh.geometry
 const pos=geo.attributes.position,uv=geo.attributes.uv,index=geo.index.array
 const A=new T.Vector3(),B=A.clone(),C=A.clone(),N=A.clone()
 const sides=mesh.userData.captureFaces
 const batches=geo.groups.filter(b=>sides[b.materialIndex])
 let total=0
 function area(k){
  A.fromBufferAttribute(pos,index[k])
  B.fromBufferAttribute(pos,index[k+1]).sub(A)
  C.fromBufferAttribute(pos,index[k+2]).sub(A)
  return N.crossVectors(B,C).length()*.5
 }
 for(const group of batches)for(let i=group.start;i<group.start+group.count;i+=3)total+=area(i)
 if(total<10)return g
 const step=Math.max(.45,total/budget),scale=Math.sqrt(step)
 let acc=0,seed=839
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(const {start,count,materialIndex:k} of batches){
  const read=scanPixels((mesh.captureMaterial||mesh.material)[k].map.image),d=sides[k]
  for(let i=start;i<start+count;i+=3){
   const surface=area(i)
   if(surface<1e-6)continue
   acc+=surface
   N.normalize()
   if(N.x*d[0]+N.y*d[1]+N.z*d[2]<0)N.negate()
   while(acc>=step){
    acc-=step
    const f=Math.sqrt(rand()),b=f*rand(),c=f-b,a=1-f
    const interp=v=>a*v[index[i]*2]+b*v[index[i+1]*2]+c*v[index[i+2]*2]
    const u=interp(uv.array),t=1-interp(uv.array.subarray(1)),color=read(u,t)
    pushGaussian(g,A.x+b*B.x+c*C.x+N.x*.24,A.y+b*B.y+c*C.y+N.y*.24,A.z+b*B.z+c*C.z+N.z*.24,
      N.x,N.y,N.z,scale*.83,scale*.72,scale*.19,color,d,.78)
    const source=(mesh.captureMaterial||mesh.material)[k].map.image
    fitFootprint(g,read,u,t,1.2/source.width,1.2/source.height)
   }
  }
 }
 return g
}

// A clipped object cannot supply a closed outline. Rasterise its approximate
// solid along the observation ray, retaining only the nearest visible surface
// and pixels belonging to this instance. Never wrap a crop around the back.
function partialGaussians(part,sample,budget,orientation){
 const {o,v}=sample,{a}=part,T=THREE,g=gaussianSet()
 const yaw=rad(o.bearing-orientation*90),tilt=Math.atan((o.bounds[1]+o.bounds[3]*.5-.5)*v.source.height/focal(v))
 const d=new T.Vector3(-Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),Math.cos(yaw)*Math.cos(tilt))
 const right=new T.Vector3(d.z,0,-d.x).normalize(),up=d.clone().cross(right)
 const N=Math.max(24,Math.floor(Math.sqrt(budget))),depth=new Float32Array(N*N).fill(-Infinity)
 const points=new Float32Array(N*N*6)
 let l=Infinity,r=-Infinity,top=-Infinity,bottom=Infinity
 const pieces=[]
 for(const child of a.children){
  if(!child.isMesh||!child.visible||child.name==='contact')continue
  child.updateMatrix()
  const geo=child.geometry,pos=geo.attributes.position,vertices=[]
  for(let j=0;j<pos.count;j++){
   const p=new T.Vector3().fromBufferAttribute(pos,j).applyMatrix4(child.matrix)
   const x=p.dot(right),y=p.dot(up)
   l=Math.min(l,x);r=Math.max(r,x);top=Math.max(top,y);bottom=Math.min(bottom,y)
   vertices.push({x,y,z:p.dot(d),p})
  }
  pieces.push({vertices,index:geo.index?.array||vertices.map((_,i)=>i)})
 }
 if(!(r>l&&top>bottom))return g
 const W=(r-l)/N,H=(top-bottom)/N
 for(const {vertices,index} of pieces){
  for(const q of vertices){q.x=(q.x-l)/W;q.y=(top-q.y)/H}
  for(let i=0;i<index.length;i+=3){
   const A=vertices[index[i]],B=vertices[index[i+1]],C=vertices[index[i+2]]
   const bx=B.x-A.x,by=B.y-A.y,cx=C.x-A.x,cy=C.y-A.y,det=bx*cy-by*cx
   if(Math.abs(det)<1e-6)continue
   const normal=B.p.clone().sub(A.p).cross(C.p.clone().sub(A.p)).normalize()
   if(normal.dot(d)<=0)continue
   const x0=Math.floor(Math.min(A.x,B.x,C.x)),x1=Math.min(N,Math.max(A.x,B.x,C.x))
   const y0=Math.floor(Math.min(A.y,B.y,C.y)),y1=Math.min(N,Math.max(A.y,B.y,C.y))
   for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const u=x+.5-A.x,t=y+.5-A.y,b=(u*cy-t*cx)/det,c=(t*bx-u*by)/det
    if(b<0||c<0||b+c>1)continue
    const z=A.z+b*(B.z-A.z)+c*(C.z-A.z),k=x+y*N
    if(z<=depth[k])continue
    depth[k]=z
    const pos=A.p.clone().multiplyScalar(1-b-c).addScaledVector(B.p,b).addScaledVector(C.p,c)
    pos.addScaledVector(normal,.3).toArray(points,k*6)
    normal.toArray(points,k*6+3)
   }
  }
 }
 const read=scanPixels(v.source),mask=new Set(o.pixels),n=v.seg.n,ref=d.toArray()
 const [x,y,w,h]=o.bounds
 for(let k=0;k<depth.length;k++){
  if(!isFinite(depth[k]))continue
  const u=x+(k%N+.5)*w/N,t=y+((k/N|0)+.5)*h/N
  if(!mask.has(Math.floor(t*n)*n+Math.floor(u*n)))continue
  const i=k*6
  pushGaussian(g,points[i],points[i+1],points[i+2],points[i+3],points[i+4],points[i+5],
    W*.86,H*.86,Math.min(W,H)*.17,read(u,t),ref,.68)
 }
 return g
}
// EWA projection of R diag(sigma²) Rᵀ with the perspective Jacobian.
// Use the framebuffer height so supersampled exports keep the same footprint.
function gaussianMaterial(net,limit){
 const T=THREE
 const confidence=Object.fromEntries(Object.entries(radianceUniforms(net.confidence)).map(([key,value])=>['confidence_'+key,value]))
 const appearance=Object.fromEntries(Object.entries(radianceUniforms(net.color)).map(([key,value])=>['appearance_'+key,value]))
 return new T.ShaderMaterial({
  transparent:true,depthTest:true,depthWrite:false,
  uniforms:{...bounceUniforms(),relight:{value:0},...radianceUniforms(net.color),...confidence,...appearance,appearance:{value:0},neural:{value:Number(net.active)},pointMax:{value:limit},pixelH:{value:720},sunRay:{value:new T.Vector3()},power:{value:1},
    spatialW:{value:Array.from({length:8},()=>new T.Vector3())},shadeMap:{value:null},shadeMatrix:{value:new T.Matrix4()},shadeStep:{value:0},surfaceRoughness:{value:.85}},
  vertexShader:`
   #include <packing>
   ${bounceGLSL}
   attribute vec3 rgb,axis,sigma,reference,diffuseBase,lobe;
   uniform float relight;
   attribute float opacity;
   uniform mat4 shadeMatrix;
   uniform sampler2D shadeMap;
   uniform float shadeStep,surfaceRoughness;
   uniform vec3 appearance_rgbW[8],appearance_viewW[8],appearance_outW[8],spatialW[8];
   uniform float appearance_biasW[8],appearance;
   uniform vec3 rgbW[8],viewW[8],outW[8],sunRay;
   uniform vec3 confidence_rgbW[8],confidence_viewW[8],confidence_outW[8];
   uniform float confidence_biasW[8];
   uniform float biasW[8],neural,pixelH,pointMax,power;
   varying vec3 conic,tone;
   varying float widthPx,alpha;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*p;
    float z=max(.01,-p.z);
    vec3 n=normalize(axis);
    vec3 t=normalize(cross(abs(n.y)>.95?vec3(0.,0.,1.):vec3(0.,1.,0.),n));
    mat3 basis=mat3(modelViewMatrix)*mat3(t*sigma.x,cross(n,t)*sigma.y,n*sigma.z);
    float f=.5*pixelH*projectionMatrix[1][1]/z;
    vec3 jx=(vec3(1.,0.,p.x/z)*basis)*f;
    vec3 jy=(vec3(0.,1.,p.y/z)*basis)*f;
    float a=dot(jx,jx)+.28,b=dot(jx,jy),c=dot(jy,jy)+.28;
    float det=max(.00001,a*c-b*b);
    conic=vec3(c,-2.*b,a)/det;
    float major=.5*(a+c+sqrt((a-c)*(a-c)+4.*b*b));
    widthPx=clamp(5.5*sqrt(major),2.,pointMax);
    gl_PointSize=widthPx;
    vec3 view=normalize((-p.xyz)*mat3(modelViewMatrix));
    alpha=opacity*smoothstep(.015,.38,dot(n,view));
    vec3 residual=vec3(0.);
    if(neural>.5){
     float uncertainty=0.;
     for(int i=0;i<8;i++){
      float base=dot(rgbW[i],rgb)+biasW[i];
      residual+=outW[i]*(tanh(base+dot(viewW[i],view))-tanh(base+dot(viewW[i],reference)));
      float bias=dot(confidence_rgbW[i],rgb)+confidence_biasW[i];
      float shift=dot(confidence_viewW[i],abs(view-reference));
      uncertainty+=confidence_outW[i].r*(tanh(bias+shift)-tanh(bias));
      if(appearance>.5){
       float s=dot(appearance_rgbW[i],rgb)+dot(spatialW[i],position*.005)+appearance_biasW[i];
       residual+=appearance_outW[i]*tanh(s+dot(appearance_viewW[i],view));
      }
     }
     alpha*=1.-clamp(uncertainty,0.,.48);
    }
    vec3 color=clamp(rgb+clamp(residual,vec3(-.08),vec3(.08)),0.,1.);
    vec3 worldN=normalize(mat3(modelMatrix)*n);
    float incidence=max(0.,dot(worldN,sunRay));
    vec4 world=modelMatrix*vec4(position,1.);
    float visibility=1.;
    if(shadeStep>0.){
     vec4 q=shadeMatrix*(world+vec4(worldN*.9,0.));
     vec3 uv=q.xyz/q.w;
     if(all(greaterThan(uv,vec3(.0)))&&all(lessThan(uv,vec3(1.)))){
      for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
       float z=unpackRGBAToDepth(texture2D(shadeMap,uv.xy+vec2(float(x),float(y))*shadeStep));
       visibility-=step(z+.0009,uv.z)*.1111;
      }
     }
    }
    float gain=.69+.08*power+visibility*power*(.12+.21*incidence);
    vec3 h=normalize(sunRay+normalize(cameraPosition-world.xyz));
    float gloss=1.-surfaceRoughness;
    float shine=pow(max(0.,dot(h,worldN)),8.+100.*gloss)*gloss*.23*incidence*visibility*power;
    tone=mix(color/12.92,pow((color+.055)/1.055,vec3(2.4)),step(vec3(.04045),color))*gain+vec3(shine);
    vec3 indirect=indirectAt(world.xyz);
    tone+=tone*indirect;
    if(relight>.5){
     float rough=clamp(lobe.x,.2,.98);
     vec3 eye=normalize(cameraPosition-world.xyz);
     float nv=max(.04,dot(eye,worldN)),nh=max(0.,dot(h,worldN));
     float a2=rough*rough*rough*rough;
     float d=1.+(a2-1.)*nh*nh;
     float distribution=a2/(3.141593*d*d);
     float smith=.5/max(.0001,incidence*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(incidence*incidence*(1.-a2)+a2));
     float f0=clamp(lobe.y,.006,.24);
     float fresnel=f0+(1.-f0)*pow(1.-clamp(dot(eye,h),0.,1.),5.);
     float spec=min(.95,distribution*smith*fresnel*incidence*visibility*power);
     vec3 light=vec3(.60+.08*power)+indirect+vec3(1.,.955,.89)*power*visibility*(.10+.35*incidence);
     vec3 lit=clamp(diffuseBase+clamp(residual,-.06,.06),0.,1.)*light*(1.-fresnel)+vec3(spec);
     tone=mix(tone,lit,.68+.23*lobe.z);
    }
   }`,
  fragmentShader:`
   varying vec3 conic,tone;
   varying float widthPx,alpha;
   void main(){
    vec2 d=(gl_PointCoord-.5)*vec2(widthPx,-widthPx);
    float q=dot(conic,vec3(d.x*d.x,d.x*d.y,d.y*d.y));
    float k=alpha*exp(-.5*q);
    if(k<.012||q>7.56)discard;
    gl_FragColor=vec4(tone,k);
    #include <colorspace_fragment>
   }`
 })
}
function gaussianCloud(g,material){
 const T=THREE,geo=new T.BufferGeometry(),count=g.opacity.length
 for(const key of Object.keys(g))geo.setAttribute(key,new T.Float32BufferAttribute(g[key],key==='opacity'?1:3))
 geo.setAttribute("diffuseBase",new T.BufferAttribute(new Float32Array(count*3),3))
 geo.setAttribute("lobe",new T.BufferAttribute(new Float32Array(count*3),3))
 const order=new (count>65535?Uint32Array:Uint16Array)(count),depth=new Uint16Array(count)
 const buckets=new Uint32Array(2048),pos=geo.attributes.position.array
 geo.setIndex(new T.BufferAttribute(order,1).setUsage(T.DynamicDrawUsage))
 const points=new T.Points(geo,material)
 points.name='高斯表面';points.raycast=()=>{}
 const transform=new T.Matrix4(),prev=new T.Vector3(2,2,2),viewport=new T.Vector4()
 points.onBeforeRender=(renderer,scene,cam)=>{
  const shadow=material.lightSource?.shadow
  if(shadow?.map){
   material.uniforms.shadeMap.value=shadow.map.texture
   material.uniforms.shadeMatrix.value.copy(shadow.matrix)
   material.uniforms.shadeStep.value=1.45/shadow.mapSize.x
  }
  material.uniforms.surfaceRoughness.value=points.userData.roughness??.85
  material.uniformsNeedUpdate=true
  material.uniforms.pixelH.value=renderer.getCurrentViewport(viewport).w
  const m=transform.multiplyMatrices(cam.matrixWorldInverse,points.matrixWorld).elements
  if(!points.userData.resort&&Math.abs(prev.x-m[2])+Math.abs(prev.y-m[6])+Math.abs(prev.z-m[10])<.001)return
  points.userData.resort=false
  prev.set(m[2],m[6],m[10]);buckets.fill(0)
  for(let i=0;i<count;i++){
   const j=3*i,k=clamp(Math.round(1024+pos[j]*m[2]+pos[j+1]*m[6]+pos[j+2]*m[10]),0,2047)
   depth[i]=k;buckets[k]++
  }
  let offset=0
  for(let i=0;i<buckets.length;i++){const n=buckets[i];buckets[i]=offset;offset+=n}
  for(let i=0;i<count;i++)order[buckets[depth[i]]++]=i
  geo.index.needsUpdate=true
 }
 return points
}
async function buildGaussianScene(state,s,views,data,scene,engine,r,update){
 const control=$('#splatSwitch'),info=$('#splatInfo'),toggle=$('#neuralSwitch')
 const valid=()=>s.extra===state
 const yieldFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
 if(!control)return
 const clouds=[]
 let material
 try{
  await yieldFrame()
  if(!valid())return
  const mobile=innerWidth<760||native
  const net=views[0].radiance??=fitScanLighting(views)
  const gl=engine.getContext()
  const limit=Math.min(88,gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1])
  if(limit<8||!engine.capabilities.isWebGL2)throw Error('WebGL2')
  material=gaussianMaterial(net,limit)
  const attach=(parent,g,owner)=>{
   if(!g.opacity.length)return
   const cloud=gaussianCloud(g,material)
   cloud.userData.owner=owner
   cloud.userData.roughness=r.items.find(o=>o.id===owner)?.finish?.roughness
   clouds.push(cloud);parent.add(cloud)
  }
  info.textContent='正在融合墙面、地面和门窗…'
  attach(scene,roomGaussians(views,r,mobile?39000:92000),'')
  const samples=new Map()
  for(const v of views)for(const o of v.items){
   if(!o.modelId||!Number.isFinite(o.bearing)||o.pct<45||o.pixels.length<180)continue
   const weight=o.pixels.length*o.pct
   if(weight>(samples.get(o.modelId)?.weight||0))samples.set(o.modelId,{o,v,weight})
  }
  const eligible=data.parts.filter(p=>samples.has(p.o.id))
  let partial=0
  const budget=Math.min(mobile?9000:24000,Math.floor((mobile?34000:94000)/Math.max(1,eligible.length)))
  for(const [i,{a,o}] of eligible.entries()){
   await yieldFrame()
   if(!valid())break
   info.textContent='正在重建家具　'+(i+1)+' / '+eligible.length
   const mesh=a.getObjectByName('实拍轮廓')
   const orientation=s.original.rooms[s.model.active||0].r.items.find(x=>x.id===o.id)?.r||0
   const surface=mesh?furnitureGaussians(mesh,budget):partialGaussians({o,a},samples.get(o.id),budget,orientation)
   if(!mesh&&surface.opacity.length)partial++
   attach(a,surface,o.id)
  }
  if(!valid()||!clouds.length)throw Error('empty')
  const count=()=>clouds.reduce((a,p)=>a+p.geometry.attributes.position.count,0)
  const api=state.gaussians={clouds,net,enabled:true,material,prepare(light){
   Object.assign(material.uniforms,light.bounce.uniforms)
   material.lightSource=light.sun
   material.uniforms.sunRay.value.copy(light.sun.position).normalize()
   material.uniforms.power.value=light.sun.intensity/1.9
  }}
  control.disabled=false
  function sync(){
   for(const p of clouds)p.visible=api.enabled
   control.textContent='3D 高斯 · '+(api.enabled?'开':'关')
   control.setAttribute('aria-pressed',String(api.enabled))
   toggle.disabled=!api.enabled||!net.active
   toggle.textContent=net.active?'神经融合 · '+(api.enabled&&material.uniforms.neural.value?'开':'关'):'原始取色'
   toggle.setAttribute('aria-pressed',String(!!(api.enabled&&material.uniforms.neural.value)))
   info.textContent=count().toLocaleString('zh-CN')+' 个高斯点　·　'+clouds.filter(c=>c.userData.owner).length+' / '+r.items.length+' 件有高斯表面'+(partial?'（含 '+partial+' 件局部取样）':'')+'　·　'+(net.active?net.training+' 组训练 · 机位 '+(net.held+1)+' 留出 '+net.validation+' 组验证，拟合'+[net.color.active?'颜色':'',net.confidence.active?'透明度':''].filter(Boolean).join('与'):'视角样本不足或拟合未改善，使用原始颜色')
   update()
  }
  control.onclick=()=>{api.enabled=!api.enabled;sync()}
  api.sync=sync
  toggle.onclick=()=>{material.uniforms.neural.value=1-material.uniforms.neural.value;sync()}
  if((!native||window.BuyunjuFiles)){
   const save=document.createElement('button')
   save.id='saveSplats';save.textContent='导出高斯 PLY（含实拍）'
   save.onclick=async()=>{
    if(state.cancelRefine||state.stopGPU){save.disabled=true;await state.buildSplats;await state.gpuTask;save.disabled=false}
    if(!valid())return
    const link=document.createElement('a')
    const url=URL.createObjectURL(gaussianPLY(clouds,r.items))
    link.href=url;link.download='卜运居-高斯空间.ply';window.saveLink(link)
    setTimeout(()=>URL.revokeObjectURL(url),30000)
   }
   info.after(save)
  }
  sync()
  await refineScan(state,s,api,views,update)
  if(valid())for(const cloud of clouds)cloud.userData.resort=true
 }catch(e){
  for(const p of clouds){p.removeFromParent();p.geometry.dispose()}
  material?.dispose()
  if(valid()){
   console.warn('高斯表面',e)
   control.textContent='三维网格';info.textContent='高斯表面不可用，已保留三维网格与机位融合。'
   toggle.textContent='原始取色';$('#refineResult').textContent='设备不支持高斯精修'
  }
 }
}

// Binary degree-zero Gaussian PLY, metres and Y up. Preserve separate owners
// through an optional integer field. The browser's view networks stay private.
function gaussianPLY(clouds,items){
 const T=THREE,fields='x y z nx ny nz f_dc_0 f_dc_1 f_dc_2 opacity scale_0 scale_1 scale_2 rot_0 rot_1 rot_2 rot_3'.split(' ')
 const count=clouds.reduce((n,c)=>n+c.geometry.attributes.position.count,0)
 const header=['ply','format binary_little_endian 1.0','comment Qiheng metres Y-up, object_id 0 is room',
  'element vertex '+count,...fields.map(f=>'property float '+f),'property int object_id','end_header',''].join('\n')
 const buffer=new ArrayBuffer(count*72),view=new DataView(buffer)
 const p=new T.Vector3(),n=p.clone(),t=p.clone(),b=p.clone(),frame=new T.Matrix4(),q=new T.Quaternion()
 let offset=0
 const write=v=>{view.setFloat32(offset,v,true);offset+=4}
 for(const cloud of clouds){
  cloud.updateWorldMatrix(true,false)
  const attrs=cloud.geometry.attributes,m=cloud.matrixWorld
  const id=items.findIndex(o=>o.id===cloud.userData.owner)+1
  for(let i=0;i<attrs.position.count;i++){
   p.fromBufferAttribute(attrs.position,i).applyMatrix4(m).multiplyScalar(.01)
   n.fromBufferAttribute(attrs.axis,i).normalize()
   if(Math.abs(n.y)>.95)t.set(0,0,1);else t.set(0,1,0)
   t.cross(n).normalize().transformDirection(m);n.transformDirection(m)
   b.crossVectors(n,t);q.setFromRotationMatrix(frame.makeBasis(t,b,n)).normalize()
   write(p.x);write(p.y);write(p.z);write(n.x);write(n.y);write(n.z)
   for(let k=0;k<3;k++)write((attrs.rgb.array[i*3+k]-.5)/.28209479177387814)
   const a=attrs.opacity.getX(i)
   write(Math.log(a/(1-a)))
   for(let k=0;k<3;k++)write(Math.log(attrs.sigma.array[i*3+k]*.01))
   write(q.w);write(q.x);write(q.y);write(q.z)
   view.setInt32(offset,id,true);offset+=4
  }
 }
 return new Blob([header,buffer],{type:'application/octet-stream'})
}
