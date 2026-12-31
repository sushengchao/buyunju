// Relative depth alignment using corresponding rays in overlapping views.
// Project the capture onto fixed wall planes only after removing furniture.
// Keep the inpainted pixels in the capture session, never in saved plans.
async function emptyCapture(v,token,batch,views,r){
 if(v.wallImage)return v.wallImage
 const {mask,source,count,recovered}=revealBackground(v,views,r)
 v.restoreStats={count,recovered}
 if(count===recovered)return v.wallImage=source
 const {rgba,width,height}=await segmentRoom(source,token,'fill',mask,batch)
 if(batch.closed||token!==job)return
 const patch=makeCanvas(width,height),ctx=patch.getContext('2d')
 ctx.putImageData(new ImageData(rgba,width,height),0,0)
 ctx.globalCompositeOperation='destination-in';ctx.drawImage(mask,0,0,width,height)
 ctx.globalCompositeOperation='destination-over';ctx.drawImage(source,0,0,width,height)
 if(v.videoFrame){
  restoreSurfaces(v,patch,mask,v.items.filter(o=>o.modelId).map(obj=>({obj})))
  regularizeWall(v,r,mask,patch)
 }
 v.wallImage=patch
 return patch
}
function photoWalls(views,r){
 const T=THREE,group=new T.Group(),H=r.ceiling||270
 const sources=views.map(v=>{
  const c=v.wallImage,a=rad(v.viewAngle)
  return {eye:v.eye,v,w:c.width,h:c.height,f:focal(v)*c.width/v.source.width,sn:Math.sin(a),cs:Math.cos(a),
   pixels:c.getContext('2d').getImageData(0,0,c.width,c.height).data}
 })
 const base=new T.Color(r.wallFinish?.color||'#f7e7d1').convertLinearToSRGB()
 for(let side=0;side<4;side++){
  const length=side%2?r.h:r.w,W=clamp(Math.round(length*1.7),512,1792),B=clamp(Math.round(W*H/length),340,850)
  const canvas=makeCanvas(W,B),ctx=canvas.getContext('2d'),frame=ctx.createImageData(W,B),d=frame.data
  for(let i=0;i<W;i++){
   const a=(i+.5)*length/W
   const options=[]
   for(const src of sources){
    const x=[a,r.w,r.w-a,0][side]-src.eye[0],z=[0,a,r.h,r.h-a][side]-src.eye[1]
    const [X,Y,Z]=viewLocal(src.v,x,0,z),[dx,dy,dz]=viewLocal(src.v,0,1,0)
    if(Z+H*Math.abs(dz)<1)continue
    options.push({src,X,Y,Z,dx,dy,dz,cy:cameraHeight(src.v)})
   }
   for(let j=0;j<B;j++){
    const y=H*(1-(j+.5)/B),p=4*(j*W+i)
    let red=0,green=0,blue=0,sum=0
    for(const {src,X,Y,Z,dx,dy,dz,cy} of options){
     const depth=Z+(y-cy)*dz
     if(depth<1)continue
     const u=.5+(X+(y-cy)*dx)*src.f/depth/src.w
     if(u<=0||u>=1)continue
     const offset=Math.floor(u*src.w),edge=Math.max(.001,Math.min(u,1-u))
     const weight=edge*edge*edge*edge*edge/Math.max(120,depth)
     const t=src.h*.5-(Y+(y-cy)*dy)*src.f/depth,border=Math.min(t,src.h-t)
     const k=4*(clamp(Math.floor(t),0,src.h-1)*src.w+offset)
     const coverage=weight*clamp(1+border/(src.h*.05),0,1)
     red+=src.pixels[k]*coverage;green+=src.pixels[k+1]*coverage;blue+=src.pixels[k+2]*coverage
     sum+=coverage
    }
    d[p]=sum?red/sum:base.r*255;d[p+1]=sum?green/sum:base.g*255;d[p+2]=sum?blue/sum:base.b*255;d[p+3]=255
   }
  }
  ctx.putImageData(frame,0,0)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const mat=new T.MeshStandardMaterial({map,roughness:.94,emissiveMap:map,emissive:0x979797})
  const wall=new T.Mesh(new T.PlaneGeometry(length,H),mat)
  wall.position.set([0,r.w/2,0,-r.w/2][side],H/2,[-r.h/2,0,r.h/2,0][side])
  wall.rotation.y=-side*Math.PI/2;wall.receiveShadow=true
  const trim=new T.Mesh(new T.BoxGeometry(length,7,2.6),new T.MeshStandardMaterial({color:0x755339,roughness:.72}))
  trim.position.set(0,-H/2+3.5,1.3);trim.receiveShadow=true;wall.add(trim)
  group.add(wall)
 }
 return group
}
async function prepareWalls(state,views,r,data,scene,update){
 const batch=state.batch={closed:false,pending:true},token=job
 const label=$('#wallState')
 try{
  for(const [i,v] of views.entries()){
   label.textContent='AI 补全墙面　'+(i+1)+' / '+views.length
   await emptyCapture(v,token,batch,views,r)
   if(batch.closed||job!==token)return
  }
  const group=photoWalls(views,r)
  scene.add(group);data.photoWalls=group
  const status=$('#revealResult')
  if(status){
   const total=views.reduce((sum,v)=>sum+(v.restoreStats?.count||0),0)
   const seen=views.reduce((sum,v)=>sum+(v.restoreStats?.recovered||0),0)
   status.textContent=seen?'遮挡区约 '+(100*seen/total).toFixed(1)+'% 由其他机位补回，余下由 AI 估算':total?'遮挡区由 AI 估算':'无需补图'
  }
  const show=real=>{
   group.visible=real;data.walls.forEach(({a})=>a.visible=!real)
   label.textContent=real?'实拍墙面 · 含 AI 补全':'简化墙面'
   update()
  }
  show(true)
  label.disabled=false;label.onclick=()=>show(!group.visible)
 }catch(e){
  if(!batch.closed){console.warn(e);label.textContent='墙面补图未完成 · 已使用简化墙面';if($('#revealResult'))$('#revealResult').textContent='补图未完成'}
 }finally{batch.pending=false;batch.release?.()}
}
// Estimate one scale per camera in log space, with a soft floor-height anchor.
// Compare masks along the same camera rays, including across the 360° seam.
function overlapScan(a,b){
 if(a.v===b.v)return 0
 const delta=rad(yawDelta(a.v.yaw,b.v.yaw)),c=Math.cos(delta),s=Math.sin(delta)
 const n=a.v.seg.n,m=b.v.seg.n,fa=focal(a.v),fb=focal(b.v)
 const lookup=b.occupancy??=new Set(b.o.pixels)
 let hits=0,count=0
 for(const p of a.o.pixels){
  const u=((p%n+.5)/n-.5)*a.v.source.width/fa,t=(((p/n|0)+.5)/n-.5)*a.v.source.height/fa
  const z=c-u*s
  count++
  if(z<.25)continue
  const x=Math.floor((.5+(u*c+s)/z*fb/b.v.source.width)*m),y=Math.floor((.5+t/z*fb/b.v.source.height)*m)
  if(x>=0&&x<m&&y>=0&&y<m&&lookup.has(y*m+x))hits++
 }
 return hits/count
}
function mergeScanGroups(groups){
 const seat=k=>['chair','bench','sofa'].includes(k)
 for(let i=0;i<groups.length;i++){
  const a=groups[i]
  if(!catalog[a.main.o.kind])continue
  for(let j=groups.length-1;j>i;j--){
   const b=groups[j],p=a.main,q=b.main
   if(!catalog[q.o.kind]||p.o.kind!==q.o.kind&&!(seat(p.o.kind)&&seat(q.o.kind)))continue
   if(Math.abs(yawDelta(p.bearing,q.bearing))>36)continue
   if(!a.views.some(x=>b.views.some(y=>Math.max(overlapScan(x,y),overlapScan(y,x))>.54)))continue
   a.views.push(...b.views);groups.splice(j,1)
  }
 }
}
function alignViews(shots){
 if(shots[0].ar)return arTrajectory(shots)
 const edges=[],anchors=[],logs=[]
 for(const v of shots){
  const ground=[],{labels,n}=v.seg
  for(let y=Math.ceil(n*.69);y<n;y+=4)for(let x=2;x<n;x+=5){
   if(![3,28].includes(labels[y*n+x]))continue
   const t=(y+.5)/n,z=depthAt(v,(x+.5)/n,t)
   if(z)ground.push(z*(t-.5)*v.source.height/focal(v))
  }
  const h=ground.length>=12?depthMedian(ground):0
  anchors.push(h?Math.log(clamp(1.42/h,.36,1.85)):null)
 }
 const middle=depthMedian(anchors.filter(x=>x!=null))??0
 if(shots[0].videoFrame){
  shots.forEach((v,i)=>{
   v.scale=Math.exp(clamp(anchors[i]??middle,middle-.4,middle+.4))
   v.eyeHeight=1.42
  })
  return positionVideo(shots)
 }
 for(const v of shots)logs.push(anchors[logs.length]??middle)
 for(let i=0;i<shots.length;i++)for(let j=i+1;j<shots.length;j++){
  const a=shots[i],b=shots[j],delta=yawDelta(b.yaw,a.yaw),ratios=[]
  if(Math.abs(delta)>(a.fov+b.fov)/2-3)continue
  for(let angle=-a.fov/2+1;angle<a.fov/2-1;angle+=2){
   if(Math.abs(angle-delta)>=b.fov/2-1)continue
   for(let t=-.32;t<=.32;t+=.055){
    function radius(v,d){
     const c=Math.cos(rad(d)),f=focal(v)
     const x=.5+Math.tan(rad(d))*f/v.source.width,y=.5+t*f/(c*v.source.height)
     return y>.03&&y<.97?depthAt(v,x,y)/c:0
    }
    const p=radius(a,angle),q=radius(b,angle-delta)
    if(p&&q)ratios.push(Math.log(p/q))
   }
  }
  if(ratios.length<18)continue
  const ratio=depthMedian(ratios),mad=depthMedian(ratios.map(x=>Math.abs(x-ratio)))
  if(mad<.26)edges.push({i,j,ratio,w:clamp(.12/(mad+.02),.35,2.4)})
 }
 for(let k=0;k<16;k++){
  const sums=anchors.map(a=>(a??middle)*(a==null?.22:1.6)),weights=anchors.map(a=>a==null?.22:1.6)
  for(const {i,j,ratio,w} of edges){
   sums[i]+=(logs[j]-ratio)*w;sums[j]+=(logs[i]+ratio)*w;weights[i]+=w;weights[j]+=w
  }
  logs.forEach((x,i)=>logs[i]=clamp(sums[i]/weights[i],middle-.48,middle+.48))
 }
 shots.forEach((v,i)=>{v.scale=clamp(Math.exp(logs[i]),.34,1.95);v.eyeHeight=1.42})
 return edges.length
}
function scanSources(s){
 return s.origin==='tour'?activeTour(s)?.shots||[]:s.origin==='review'&&review?.photo&&review.seg?[review]:[]
}
function bestScans(views,parts){
 const result=new Map()
 for(const v of views)for(const o of v.items){
  if(!o.modelId||!o.pixels||!v.depth)continue
  if(!parts.some(p=>p.o.id===o.modelId&&p.o.type===o.kind))continue
  const [x,y,w,h]=o.bounds
  if(x<.008||x+w>.992||y<.008||y+h>.992||o.pixels.length<280||o.pct<54)continue
  const slender=v.videoFrame&&['table','desk','chair','bench'].includes(o.kind)&&views.some(q=>
   q!==v&&q.items.some(b=>b.modelId===o.modelId&&b.pct>=50&&Math.abs(Math.abs(yawDelta(b.bearing,o.bearing))-90)<32))
  if(o.pixels.length<w*h*v.seg.n**2*(slender?.21:.41)||o.kind==='table'&&!slender&&h*v.source.height<w*v.source.width*.35)continue
  const weight=o.pct*o.pixels.length
  if((result.get(o.modelId)?.weight||0)<weight)result.set(o.modelId,{o,v,weight})
 }
 for(const scan of result.values())if(scan.v.videoFrame){fuseObjectDepth(scan,views);denseSurface(scan,views)}
 return attachReverseViews(result,views)
}
// Remove narrow bridges to nearby objects before extruding an upholstered seat.
function cleanUpholstery(cells,n,x,y,w,h){
 const radius=clamp(Math.round(Math.min(w,h)*.055),1,4)
 const inner=new Uint8Array(n*n)
 for(let j=y+radius;j<y+h-radius;j++)for(let i=x+radius;i<x+w-radius;i++){
  const p=j*n+i
  let full=true
  for(let a=-radius;full&&a<=radius;a++)for(let b=-radius;b<=radius;b++){
   if(!cells[p+a*n+b]){full=false;break}
  }
  if(full)inner[p]=1
 }
 let best=[]
 for(let i=0;i<inner.length;i++){
  if(!inner[i])continue
  const queue=[i];inner[i]=0
  for(let j=0;j<queue.length;j++)for(const delta of [1,-1,n,-n]){
   const p=queue[j]+delta
   if(inner[p]){queue.push(p);inner[p]=0}
  }
  if(queue.length>best.length)best=queue
 }
 const result=new Uint8Array(n*n)
 for(const p of best)for(let a=-radius;a<=radius;a++)for(let b=-radius;b<=radius;b++)result[p+a*n+b]=1
 if(result.reduce((s,q)=>s+q,0)<.63*cells.reduce((s,q)=>s+q,0))return
 for(let i=0;i<n*n;i++)if(!result[i]&&Math.floor(i/n)<y+h*.88)cells[i]=0
}
// Build a solid per instance. A shared vertex grid retains holes between legs.
// The visible face uses measured relief. The return surface and rim are inferred.
function buildScanPart(obj,scan){
 const hull=carveInstance(obj,scan)||fitUpholstery(obj,scan)
 if(hull)return hull
 const T=THREE,{o,v}=scan,{n}=v.seg
 const shape=completeSeat(v,o),cells=new Uint8Array(n*n)
 for(const p of shape.pixels){
  const label=v.seg.labels[p]
  if(![0,3,5,8,14,28,58].includes(label))cells[p]=1
 }
 const [x,y,w,h]=o.bounds.map(t=>Math.round(t*n))
 const center=surfaceDepth(v,o)
 if(!center||!w||!h)return
 const H=obj.elevation||modelHeights[obj.type],D=obj.h,W=obj.w
 const seat=['sofa','chair','bed'].includes(o.kind)
 if(seat)cleanUpholstery(cells,n,x,y,w,h)
 const bottom=[0,0]
 for(const p of shape.pixels){
  const half=p%n<x+w/2?0:1
  bottom[half]=Math.max(bottom[half],(p/n|0)+1-y)
 }
 const slope=seat?clamp((bottom[1]-bottom[0])/h,-.31,.31):0
 const theta=rad(yawDelta(v.viewAngle||0,Number.isFinite(o.bearing)?Math.round(o.bearing/90)*90:0))
 const across=clamp(Math.sin(theta)+((x+w/2)/n-.5)*v.source.width/focal(v),-.55,.55)
 const face=[],back=[],rim=[],points=[],tex=[],slots=new Map()
 const valid=(i,j)=>i>=x&&i<x+w&&j>=y&&j<y+h&&cells[j*n+i]
 const profile=sideProfiles(scan)
 const verts=new Map()
 function vertex(i,j){
  const key=j*(n+1)+i
  if(slots.has(key))return slots.get(key)
  const u=(i-x)/w,t=(j-y)/h,z=(depthAt(v,i/n,j/n)||center)+(scan.correction?.[key]||0)
  const relief=clamp((center-z)*100*(v.scale||1)/D,-.36,.36)
  const thick=['sofa','chair'].includes(o.kind)?.32+.54*clamp((t-.24)*4,0,1):o.kind==='table'&&t>.47?.16:.71
  let front=D*(clamp(thick+relief*.32,.14,1)-.5)
  const edgeFall=Math.pow(Math.abs(2*u-1),5)
  const curved=seat?D*(.055*edgeFall+.07*Math.max(0,1-t*6)+.025*Math.cos(t*Math.PI*2)):0
  let rear=Math.min(front-.04*D,observedBackZ(scan,u,t,D)??(o.kind==='table'&&t>.47?front-D*.14:-D*.5+curved))
  const slice=profile(t)
  if(slice){
   front=front*.24+D*slice[1]*.76
   rear=Math.min(front-.04*D,rear*.35+D*slice[0]*.65)
  }
  const k=points.length/3
  const correction=Math.max(0,slope*(slope>0?1-u:-u))
  const X=(u-.5)*W-across*front*Math.sin(u*Math.PI)*.7
  const Y=Math.max(0,1-t-correction*clamp(t*1.4,0,1))*H
  points.push(X,Y,front,X,Y,rear)
  tex.push(u,1-t,u,1-t)
  slots.set(key,k);verts.set(k,[i,j])
  return k
 }
 function edge(a,b){rim.push(a,a+1,b,b,a+1,b+1)}
 for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
  if(!valid(i,j))continue
  const a=vertex(i,j),b=vertex(i+1,j),c=vertex(i+1,j+1),d=vertex(i,j+1)
  face.push(a,d,c,a,c,b);back.push(a+1,b+1,c+1,a+1,c+1,d+1)
  if(!valid(i-1,j))edge(a,d)
  if(!valid(i,j+1))edge(d,c)
  if(!valid(i+1,j))edge(c,b)
  if(!valid(i,j-1))edge(b,a)
 }
 if(face.length<150)return
 // Smooth depth discontinuities and the stair-stepped perimeter.
 for(let pass=0;pass<3;pass++){
  const old=points.slice()
  for(const [k,[i,j]] of verts){
   const ids=[[-1,0],[1,0],[0,-1],[0,1]].map(([a,b])=>slots.get((j+b)*(n+1)+i+a)).filter(p=>p!=null)
   for(let c=0;c<6;c++){
    if(c%3!==2&&(ids.length===4||i===x||i===x+w||j===y||j===y+h))continue
    const avg=ids.reduce((s,p)=>s+old[p*3+c],0)/ids.length
    points[k*3+c]+=(avg-old[k*3+c])*.62
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
 g.setIndex([...face,...back,...rim])
 g.addGroup(0,face.length,0);g.addGroup(face.length,back.length+rim.length,1)
 g.computeVertexNormals()
 const {width:A,height:B}=v.source
 const crop=makeCanvas(Math.ceil(A*w/n),Math.ceil(B*h/n)),ctx=crop.getContext('2d')
 ctx.fillStyle=obj.finish?.color||'#998570';ctx.fillRect(0,0,crop.width,crop.height)
 const cut=silhouette(v,shape),cg=cut.getContext('2d')
 cg.globalCompositeOperation='source-in';cg.drawImage(v.source,0,0)
 ctx.drawImage(cut,x*A/n,y*B/n,w*A/n,h*B/n,0,0,crop.width,crop.height)
 const map=new T.CanvasTexture(crop);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const surface=scanMaterial(map,obj,0x838383)
 return completeGeometry(g,obj,scan,face.length,back.length,rim.length,surface)
}
function addScanParts(data,s){
 const all=lastTour?.groups&&s.origin==='tour'&&new Set(data.parts.map(p=>p.idx)).size>1
 const scans=bestScans(all?lastTour.groups.flatMap(q=>q.shots):scanSources(s),data.parts)
 let count=0
 for(const {a,o} of data.parts){
  const sample=scans.get(o.id)
  if(!sample||['mirror','plant'].includes(o.type))continue
  const mesh=buildScanPart(o,sample)
  if(!mesh)continue
  for(const child of a.children)if(child.name!=='contact')child.visible=false
  a.add(mesh);count++
 }
 return count
}

