// Camera space is right, up, backward. Translations are metres until
// room fitting. A transform maps coordinates of camera B into camera A.
function solveMotion(H,r){
 for(let j=0;j<6;j++){
  let best=j
  for(let i=j+1;i<6;i++)if(Math.abs(H[i][j])>Math.abs(H[best][j]))best=i
  if(Math.abs(H[best][j])<1e-9)return
  ;[H[j],H[best]]=[H[best],H[j]];[r[j],r[best]]=[r[best],r[j]]
  const d=H[j][j]
  for(let k=j;k<6;k++)H[j][k]/=d
  r[j]/=d
  for(let i=0;i<6;i++)if(i!==j){
   const t=H[i][j]
   for(let k=j;k<6;k++)H[i][k]-=t*H[j][k]
   r[i]-=t*r[j]
  }
 }
 return r
}
function spatialPair(a,b,flat=null){
 const T=THREE,{pairs,yaw}=matchVideo(a,b)
 if(pairs.length<9)return
 function measure(v,p){
  if(v.seg){
   const {n,labels}=v.seg,k=labels[(p.t*n|0)*n+(p.u*n|0)]
   if(k===27||k===8||k===12)return
  }
  const d=depthAt(v,p.u,p.t)*v.scale
  if(!(d>.24&&d<10))return
  const f=focal(v),u=(p.u-.5)*v.source.width/f,t=(.5-p.t)*v.source.height/f
  return {point:new T.Vector3(u*d,t*d,-d),u,t,d}
 }
 const data=[]
 for(const {p,q} of pairs){
  const x=measure(a,p),y=measure(b,q)
  if(x&&y)data.push({x,y})
 }
 if(data.length<9)return
 const rotation=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-rad(flat?.deg??yaw))
 const offset=new T.Vector3(flat?.dx||0,0,flat?.dz||0)
 // Symmetric reprojection. The depth penalty is weaker than the image
 // term because monocular depth is uncertain and changes across frames.
 function evaluate(iter){
  const H=Array.from({length:6},()=>new Float64Array(6)),r=new Float64Array(6)
  const errors=[],inliers=[],inv=rotation.clone().invert()
  function row(p,g,error,w){
   const cross=new T.Vector3().crossVectors(p,g)
   const J=[g.x,g.y,g.z,cross.x,cross.y,cross.z]
   for(let i=0;i<6;i++){
    r[i]-=J[i]*error*w
    for(let j=0;j<6;j++)H[i][j]+=J[i]*J[j]*w
   }
  }
  for(const {x,y} of data){
   const p=y.point.clone().applyQuaternion(rotation).add(offset)
   const q=x.point.clone().sub(offset).applyQuaternion(inv)
   if(p.z>-.15||q.z>-.15)continue
   const du=-p.x/p.z-x.u,dt=-p.y/p.z-x.t,eu=-q.x/q.z-y.u,et=-q.y/q.z-y.t
   const loss=Math.hypot(du,dt,eu,et)*.707
   errors.push(loss)
   if(loss<.031)inliers.push(x)
   const s=iter<3?.068:iter<6?.03:.014
   const w=1/(1+(loss/s)**2)
   row(p,new T.Vector3(1,0,-p.x/p.z).multiplyScalar(-1/p.z),du,w)
   row(p,new T.Vector3(0,1,-p.y/p.z).multiplyScalar(-1/p.z),dt,w)
   row(x.point,new T.Vector3(1,0,-q.x/q.z).applyQuaternion(rotation).multiplyScalar(1/q.z),eu,w)
   row(x.point,new T.Vector3(0,1,-q.y/q.z).applyQuaternion(rotation).multiplyScalar(1/q.z),et,w)
   const z=(p.z+x.d)/x.d
   row(p,new T.Vector3(0,0,1/x.d),z,.045*w/(1+(z/.08)**2))
  }
  const median=depthMedian(errors)??1
  if(iter===10)return {inliers,median}
  for(let i=0;i<6;i++)H[i][i]+=.0005
  const step=solveMotion(H,r)
  if(!step)return
  const axis=new T.Vector3(...step.slice(3)),dist=new T.Vector3(...step.slice(0,3))
  const angle=axis.length(),inc=new T.Quaternion().setFromAxisAngle(axis.normalize(),Math.min(.17,angle))
  offset.applyQuaternion(inc).add(dist.clampLength(0,.42))
  rotation.premultiply(inc).normalize()
  return median
 }
 const initial=evaluate(0)
 for(let i=1;i<10;i++)evaluate(i)
 const {median,inliers}=evaluate(10)
 if(!Number.isFinite(median)||median>.036||inliers.length<Math.max(8,data.length*.53)||offset.length()>2.3)return
 const range=key=>Math.max(...inliers.map(q=>q[key]))-Math.min(...inliers.map(q=>q[key]))
 if(range('u')<.13||range('t')<.10)return
 const e=new T.Euler().setFromQuaternion(rotation,'YXZ')
 if(Math.abs(e.x)>.55||Math.abs(e.z)>.55||Math.abs(offset.y)>.58)return
 return {rotation,offset,median,initial,hits:inliers.length,deg:-e.y*180/Math.PI}
}
function anchorPose(from,to){
 const T=THREE
 const rotation=v=>new T.Quaternion().setFromEuler(new T.Euler(v.pitch||0,-rad(v.yaw),v.roll||0,'YXZ'))
 const position=v=>new T.Vector3(v.origin[0],v.eyeHeight??1.42,v.origin[1])
 const q=rotation(to).multiply(rotation(from).invert())
 return v=>{
  const p=position(v).sub(position(from)).applyQuaternion(q).add(position(to))
  const e=new T.Euler().setFromQuaternion(rotation(v).premultiply(q),'YXZ')
  return {origin:[p.x,p.z],eyeHeight:p.y,pitch:e.x,roll:e.z,yaw:wrapAngle(-e.y*180/Math.PI)}
 }
}
// Keep the existing trainer packet format. Reproject into a virtual
// level camera, transforming instance labels and colors with depth.
function levelTrainingFrame(v,w,h,f,owner,image,depth){
 const m=viewMatrix(0,v.pitch,v.roll),delta=cameraHeight(v)-142
 const src=depth.slice(),labels=owner.slice(),rgb=new Uint32Array(image.buffer,image.byteOffset,w*h),colors=rgb.slice()
 depth.fill(0);owner.fill(-1);rgb.fill(0)
 for(let p=0;p<src.length;p++){
  const d=src[p]
  if(!(d>0))continue
  const x=(p%w+.5-w/2)*d/f,y=(h/2-(p/w|0)-.5)*d/f
  const z=m[10]*d-m[2]*x-m[6]*y
  if(!(z>10))continue
  const i=Math.floor(w/2+(m[0]*x+m[4]*y-m[8]*d)*f/z)
  const j=Math.floor(h/2-(m[1]*x+m[5]*y-m[9]*d+delta)*f/z)
  if(i<0||j<0||i>=w||j>=h)continue
  const k=j*w+i
  if(depth[k]&&depth[k]<=z)continue
  depth[k]=z;owner[k]=labels[p];rgb[k]=colors[p]
 }
}
function cameraHeight(v){return (v.eyeHeight??1.42)*100}
function viewMatrix(yaw,pitch=0,roll=0){
 return new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch,-rad(yaw),roll,'YXZ')).elements
}
function viewLocal(v,x,y,z){
 const M=v.basis
 if(M)return [x*M[0]+y*M[1]+z*M[2],x*M[4]+y*M[5]+z*M[6],-x*M[8]-y*M[9]-z*M[10]]
 const a=rad(v.viewAngle??v.yaw??0)
 return [x*Math.cos(a)+z*Math.sin(a),y,x*Math.sin(a)-z*Math.cos(a)]
}
function projectView(v,x,y,z){
 const [a,b,d]=viewLocal(v,x,y,z),f=focal(v)
 return [.5+a*f/(d*v.source.width),.5-b*f/(d*v.source.height),d]
}
function trackPose(a,b,flat){
 const T=THREE,pose=spatialPair(a,b,flat)
 const full=pose&&(!flat||pose.initial>pose.median*1.12&&pose.initial-pose.median>.002)
 if(!flat&&!full)return
 let yaw=wrapAngle(a.yaw+(flat?.deg??pose.deg))
 let pitch=a.pitch||0,roll=a.roll||0,eyeHeight=a.eyeHeight??1.42
 let [x,z]=turnFloor(flat?.dx||0,flat?.dz||0,rad(a.yaw))
 if(full){
  const q=new T.Quaternion().setFromEuler(new T.Euler(pitch,-rad(a.yaw),roll,'YXZ'))
  const d=pose.offset.clone().applyQuaternion(q)
  const e=new T.Euler().setFromQuaternion(q.multiply(pose.rotation),'YXZ')
  if(Math.abs(e.x)<.92&&Math.abs(e.z)<.85&&eyeHeight+d.y>.45&&eyeHeight+d.y<2.55){
   x=d.x;z=d.z;yaw=wrapAngle(-e.y*180/Math.PI);pitch=e.x;roll=e.z;eyeHeight+=d.y
  }else return
 }
 return {yaw,origin:[a.origin[0]+x,a.origin[1]+z],pitch,roll,eyeHeight,
  inliers:full?pose.hits:flat.hits,spatial:!!full,reprojection:full?pose.median:null}
}

