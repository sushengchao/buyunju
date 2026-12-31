// Instance coordinates are independent of the edited room transform.
// Intersect silhouettes in a metric voxel grid. Each observation estimates
// an orthographic projection in the item's bounding box; discard bad fits.
function carveInstance(obj,scan){
 if(!scan.left&&!scan.right)return
 const T=THREE,W=obj.w,H=obj.elevation||modelHeights[obj.type],D=obj.h
 const dense=scan.denseSupport>scan.o.pixels.length*.28
 const views=[],scale=(innerWidth<750||native)?(dense?54:46):(dense?80:66)
 const pitch=Math.max(W,H,D)/scale
 const [nx,ny,nz]=[W,H,D].map(d=>Math.max(16,Math.round(d/pitch)))
 const dx=W/nx,dy=H/ny,dz=D/nz
 for(const [index,s] of [scan,scan.rear,null,scan.left,scan.right].entries()){
  if(!s)continue
  const {o,v}=s,n=v.seg.n,[x,y,w,h]=o.bounds
  const angle=rad(yawDelta(o.bearing,scan.o.bearing)),sn=Math.sin(angle),cs=Math.cos(angle)
  if(!Number.isFinite(angle))return
  const span=Math.abs(cs)*W+Math.abs(sn)*D,range=Math.abs(sn)*W+Math.abs(cs)*D
  const mask=new Uint8Array(n*n)
  for(const p of o.pixels)mask[p]=1
  const depth=surfaceDepth(v,o)
  // A one-pixel margin absorbs segmentation quantisation near silhouettes.
  const edge=new Float32Array(n*n).fill(-Infinity)
  for(let k=0;k<mask.length;k++){
   if(!mask[k]&&!mask[k+n]&&!mask[k-n]&&!mask[k+1]&&!mask[k-1])continue
   const z=depthAt(v,(k%n+.5)/n,((k/n|0)+.5)/n)+(s.correction?.[k+(k/n|0)]||0)
   edge[k]=range*.49-(z&&depth?clamp((z-depth)*v.scale*100,-.04*range,.32*range):0)
  }
  views.push({index,s,n,x,y,w,h,cs,sn,span,edge,dir:[-sn,0,cs]})
 }
 const X=nx+2,Z=X*(ny+2),field=new Float32Array(Z*(nz+2)).fill(-Infinity)
 const axes=[1,X,Z],id=(x,y,z)=>1+x+(y+1)*X+(z+1)*Z
 let occupied=0
 for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const x=(i+.5)*dx-W/2,z=(k+.5)*dz-D/2,t=1-(j+.5)/ny
  let gap=Infinity
  for(const a of views){
   const u=.5+(a.cs*x+a.sn*z)/a.span
   const p=Math.floor((a.x+u*a.w)*a.n)+a.n*Math.floor((a.y+a.h*t)*a.n)
   gap=Math.min(gap,(a.edge[p]??-Infinity)-z*a.cs+x*a.sn)
   if(gap===-Infinity)break
  }
  field[id(i,j,k)]=gap
  if(gap>=0)occupied++
 }
 if(occupied<nx*ny*nz*.036)return
 // Shared vertices and two-pass fairing preserve through-holes and leg gaps.
 const verts=[],links=[],lookup=new Map(),faces=[],shifts=[]
 const key=(x,y,z)=>x+X*y+Z*z
 function vertex(x,y,z){
  const k=key(x,y,z)
  if(lookup.has(k))return lookup.get(k)
  const i=verts.length
  verts.push(new T.Vector3(x*dx-W/2,y*dy,z*dz-D/2));links.push(new Set());lookup.set(k,i);shifts.push([0,0,0,0,0,0])
  return i
 }
 for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const p=id(i,j,k)
  if(field[p]<0)continue
  for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
   const outside=field[p+axes[axis]*sign]
   if(outside>=0)continue
   const v=[i,j,k],u=(axis+1)%3,w=(axis+2)%3
   if(sign>0)v[axis]++
   const a=vertex(...v);v[u]++
   const b=vertex(...v);v[w]++
   const c=vertex(...v);v[u]--
   const d=vertex(...v)
   if(Number.isFinite(outside)){
    const shift=sign*clamp(field[p]/(field[p]-outside)-.5,-.44,.44)*[dx,dy,dz][axis]
    for(const i of [a,b,c,d]){shifts[i][axis]+=shift;shifts[i][axis+3]++}
   }
   for(const [l,h] of [[a,b],[b,c],[c,d],[d,a]]){links[l].add(h);links[h].add(l)}
   if(sign>0)faces.push([a,b,c],[a,c,d]);else faces.push([a,d,c],[a,c,b])
  }
 }
 for(const [i,v] of verts.entries()){
  const s=shifts[i]
  for(let a=0;a<3;a++)if(s[a+3])v.setComponent(a,v.getComponent(a)+s[a]/s[a+3])
 }
 for(const weight of [.54,.51,-.28,.46,.45,-.25]){
  const next=verts.map((v,i)=>{
   const q=new T.Vector3()
   for(const a of links[i])q.add(verts[a])
   q.multiplyScalar(1/links[i].size)
   return v.clone().lerp(q,weight)
  })
  for(let i=0;i<verts.length;i++)verts[i]=next[i]
 }
 const normals=verts.map(()=>new T.Vector3())
 for(const [a,b,c] of faces){
  const n=verts[b].clone().sub(verts[a]).cross(verts[c].clone().sub(verts[a]))
  normals[a].add(n);normals[b].add(n);normals[c].add(n)
 }
 normals.forEach(n=>n.normalize())
 const mats=[rearSurface(obj,scan),rearSurface(obj,scan.rear,false,scan),rearSurface(obj,null,true,scan)]
 const captureFaces={}
 for(const a of views){
  captureFaces[a.index]=a.dir
  if(a.index>=3)mats[a.index]=rearSurface(obj,a.s,true)
 }
 if(!mats[3]&&mats[4])mats[3]=mats[2]
 const pos=[],norm=[],uv=[],ids=mats.map(()=>[]),shared=new Map()
 const n=new T.Vector3()
 for(const f of faces){
  n.set(0,0,0)
  for(const j of f)n.add(normals[j])
  n.normalize()
  let source=null,quality=.26
  for(const a of views){
   const dot=n.z*a.cs-n.x*a.sn
   if(dot>quality){source=a;quality=dot}
  }
  const material=source?.index??(n.z<-.62?1:2)
  for(const j of f){
   const k=j*8+material
   if(!shared.has(k)){
    const p=verts[j]
    shared.set(k,pos.length/3);pos.push(p.x,p.y,p.z);norm.push(...normals[j].toArray())
    const u=source ? .5+(p.x*source.cs+p.z*source.sn)/source.span:.5+(material===1?-p.x/W:p.z/D)
    uv.push(clamp(u,0,1),clamp(p.y/H,0,1))
   }
   ids[material].push(shared.get(k))
  }
 }
 const geo=new T.BufferGeometry(),index=[]
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 for(const [i,list] of ids.entries())if(list.length){
  geo.addGroup(index.length,list.length,i)
  for(const j of list)index.push(j)
 }
 geo.setIndex(index)
 const mesh=new T.Mesh(geo,mats)
 mesh.name='实拍轮廓';mesh.castShadow=mesh.receiveShadow=true
 mesh.userData={captureFaces,matches:scan.support||0,carved:views.length,occupied,
  observedSides:Number(!!scan.left)+Number(!!scan.right),back:scan.rear?'反向取景与材质补全':'材质与几何估算'}
 return mesh
}

// A single oblique photograph cannot determine the sofa's hidden geometry.
// Estimate the seat/back break from measured depth. Keep the supporting
// pieces separate instead of stretching one mask across the whole thickness.
function fitUpholstery(obj,scan){
 const {v,o}=scan
 if(!v.videoFrame||!['sofa','chair'].includes(o.kind)||scan.rear||scan.left||scan.right)return
 const [x,y,w,h]=o.bounds,W=obj.w,D=obj.h,H=obj.elevation||modelHeights[obj.type],n=v.seg.n
 if(w*v.source.width<h*v.source.height*.8||o.pixels.length<600)return
 const bands=Array.from({length:12},()=>[]),left=[],right=[]
 for(let i=0;i<o.pixels.length;i+=3){
  const k=o.pixels[i],u=(k%n+.5)/n,t=((k/n|0)+.5)/n
  const z=depthAt(v,u,t)
  if(!z)continue
  const depth=(z+(scan.correction?.[(k/n|0)*(n+1)+k%n]||0))*100*v.scale
  const a=(u-x)/w,b=(t-y)/h
  if(a<.32)left.push(depth)
  if(a>.68)right.push(depth)
  if(a>.2&&a<.8)bands[clamp(Math.floor(b*12),0,11)].push(depth)
 }
 if(!left.length||!right.length)return
 const sn=clamp((depthMedian(right)-depthMedian(left))/(W*.6),-.54,.54),cs=Math.sqrt(1-sn*sn)
 let step=0,seat=.46
 for(let i=5;i<=8;i++){
  if(!bands[i-1].length||!bands[i].length)continue
  const gap=depthMedian(bands[i-1])-depthMedian(bands[i])
  if(gap>step){step=gap;seat=clamp(1-i/12,.4,.52)}
 }
 const frontHeight=H*seat,arm=clamp(W*.095,Math.min(8,W*.1),Math.min(19,W*.17))
 const T=THREE,positions=[],normals=[],uv=[],groups=[[],[],[]],vertices=[]
 const angle=Math.atan((y+h/2-.5)*v.source.height/focal(v))
 const up=clamp(Math.sin(angle),.08,.43),flat=Math.sqrt(1-up*up)
 const ray=new T.Vector3(-sn*flat,up,cs*flat)
 let minU=Infinity,maxU=-Infinity,minV=Infinity,maxV=-Infinity
 const pieces=[]
 function part(width,height,depth,cx,cy,cz,round,tilt=0,wood=false){
  const g=roundedBlock(width,height,depth,round)
  g.rotateX(tilt);g.translate(cx,cy,cz)
  const offset=vertices.length
  for(let i=0;i<g.attributes.position.count;i++){
   const p=new T.Vector3().fromBufferAttribute(g.attributes.position,i),normal=new T.Vector3().fromBufferAttribute(g.attributes.normal,i)
   const u=p.x*cs+p.z*sn,b=p.y*flat+up*(sn*p.x-cs*p.z)
   minU=Math.min(minU,u);maxU=Math.max(maxU,u);minV=Math.min(minV,b);maxV=Math.max(maxV,b)
   vertices.push({p,normal,u,b})
  }
  pieces.push({offset,index:g.index.array,wood})
  g.dispose()
 }
 const count=obj.type==='chair'?1:clamp(Math.round(W/68),2,4)
 const cushion=(W-2*arm)/count,lean=clamp(.09+step/Math.max(D,12)*.15,.09,.18)
 const leg=Math.min(H*.11,11)
 for(const i of [-1,1])for(const j of [-1,1])part(W*.051,leg+1,D*.083,i*W*.41,leg/2,j*D*.4,1.3,0,true)
 part(W,H*.19,D*.98,0,leg+H*.093,0,5)
 part(W*.985,H*.7,D*.165,0,H*.63,-D*.40,7,-.04)
 for(let i=0;i<count;i++){
  const cx=(i-(count-1)/2)*cushion
  part(cushion-.4,H*.18,D*.84,cx,frontHeight-H*.09,D*.074,Math.min(7,H*.085))
  part(cushion-.8,H*(1-seat+.055),D*.235,cx,H*(.47+seat*.5),-D*.235,9,-lean)
 }
 for(const i of [-1,1])part(arm,H*.43,D*.95,i*(W-arm)/2,H*.404,.01*D,Math.min(arm*.44,8))
 const verts=new Map()
 for(const {index,offset,wood} of pieces)for(let j=0;j<index.length;j+=3){
  const ids=[offset+index[j],offset+index[j+1],offset+index[j+2]]
  const dot=ids.reduce((s,k)=>s+vertices[k].normal.dot(ray),0)/3
  const type=wood?2:dot>.055?0:1
  for(const k of ids){
   const key=k*3+type,{p,normal,u,b}=vertices[k]
   if(!verts.has(key)){
    verts.set(key,positions.length/3)
    positions.push(...p.toArray());normals.push(...normal.toArray())
    if(type===0)uv.push((u-minU)/(maxU-minU),(b-minV)/(maxV-minV))
    else uv.push(Math.abs(normal.z)>.5?.5+p.x/W:.5+p.z/D,p.y/H)
   }
   groups[type].push(verts.get(key))
  }
 }
 const geo=new T.BufferGeometry(),index=[]
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 groups.forEach((list,i)=>{geo.addGroup(index.length,list.length,i);for(const k of list)index.push(k)})
 geo.setIndex(index)
 const face=rearSurface(obj,scan),sides=rearSurface(obj,null,true,scan)
 // Rectify the measured silhouette column by column. Texels above a sloping
 // backrest and below the near arm should not leak onto the upholstery.
 const atlas=face.map.image,ctx=atlas.getContext('2d'),lo=new Float32Array(n).fill(1),hi=new Float32Array(n)
 for(const p of o.pixels){
  const i=p%n,t=(p/n|0)/n
  lo[i]=Math.min(lo[i],t);hi[i]=Math.max(hi[i],t+1/n)
 }
 const A=v.source.width,B=v.source.height
 for(let j=0;j<atlas.width;j++){
  const u=x+(j+.5)*w/atlas.width,i=Math.floor(u*n)
  if(hi[i]-lo[i]<h*.23)continue
  const top=Math.max(y,lo[i]+.65/n),end=Math.min(y+h,hi[i]-.65/n)
  const crop=Math.max(1,(end-top)*B)
  ctx.drawImage(v.source,u*A-.5,top*B,1,crop,j,0,1,atlas.height)
 }
 // Keep the source's fine fabric contrast under oblique minification.
 const frame=ctx.getImageData(0,0,atlas.width,atlas.height),old=frame.data.slice()
 for(let j=2;j<atlas.height-2;j++)for(let i=2;i<atlas.width-2;i++){
  for(let c=0;c<3;c++){
   const p=4*(j*atlas.width+i)+c,s=8*atlas.width
   const smooth=(old[p-s]+old[p+s]+old[p-8]+old[p+8])*.25
   frame.data[p]=old[p]+clamp((old[p]-smooth)*.74,-15,15)
  }
 }
 ctx.putImageData(frame,0,0)
 sides.emissive.setHex(0x777777)
 const mesh=new T.Mesh(geo,[face,sides,new T.MeshStandardMaterial({color:0x543224,roughness:.62})])
 mesh.name='实拍轮廓';mesh.castShadow=mesh.receiveShadow=true
 mesh.userData={captureFaces:{0:ray.toArray()},matches:scan.support||0,fitted:true,observedSides:0,back:'材质与几何估算'}
 return mesh
}
