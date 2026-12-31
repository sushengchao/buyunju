// Only scalar swatches are serialised. Pixels belong to the live photo / sweep.
function extraPanel(s,title,body){
 s.extra?.dispose()
 if(s.viewer.live())s.viewer.stopCamera()
 const panel=document.createElement('section')
 panel.className='tourPanel'
 panel.innerHTML='<div class="spread"><h2>'+title+'</h2>'+btn('finishExtra','返回三维编辑','button pale')+'</div>'+body
 popup.append(panel);popup.classList.add('tourOpen');popup.scrollTop=0
 const state=s.extra={panel,dispose(){
  if(s.extra!==state)return
  state.cleanup?.();panel.remove();popup.classList.remove('tourOpen');s.extra=null
 }}
 panel.querySelector('button').onclick=()=>state.dispose()
 return state
}
// The frame boundaries bisect the overlap. Two adjacent views share an azimuth
// even where their depth estimates disagree.
function tourMesh(shots){
 const T=THREE,scene=new T.Scene()
 shots.forEach((v,i)=>{
  const before=shots[(i+shots.length-1)%shots.length],after=shots[(i+1)%shots.length]
  const left=-Math.min(v.fov/2,wrapAngle(v.yaw-before.yaw)/2+.12),right=Math.min(v.fov/2,wrapAngle(after.yaw-v.yaw)/2+.12)
  const positions=[],uv=[],faces=[],cols=90,rows=84
  const tangent=Math.tan(rad(v.fov/2))
  for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
   const angle=left+(right-left)*x/cols,u=.5+.5*Math.tan(rad(angle))/tangent,t=y/rows
   const z=(depthAt(v,u,t)||4)*v.scale
   positions.push(...sweepPoint(v,u,t,z));uv.push(u,1-t)
   if(x&&y){
    const p=y*(cols+1)+x
    faces.push(p-cols-2,p-1,p,p-cols-2,p,p-cols-1)
   }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(faces)
  const map=new T.CanvasTexture(v.source);map.colorSpace=T.SRGBColorSpace
  scene.add(new T.Mesh(geometry,new T.MeshBasicMaterial({map,side:T.DoubleSide})))
 })
 return scene
}
function showDepthTour(s){
 const {shots}=lastTour
 const state=extraPanel(s,'实景环视 · 原始布局','<canvas id="depthView"></canvas><div id="tourViews"></div>'+
 '<div class="spread"><span id="azimuth"></span><label>微移视点 <input id="parallax" type="range" min="-8" max="8" value="0"></label></div>'+
 '<p class="sm">拖动画面环顾，点缩略图跳转。根据实拍深度生成的网格保留原始摆位，接缝、遮挡边缘和未拍区域可能有缺口。调整家具后可在三维编辑中选择实景重绘。</p>'+
 ((!native||window.BuyunjuFiles)?'<button id="meshDownload" class="button pale">导出实景网格 GLB（包含环拍照片）</button>':''))
 const canvas=$('#depthView'),T=THREE,cam=new T.PerspectiveCamera(52,1,.04,50)
 let engine
 try{engine=new T.WebGLRenderer({canvas,antialias:true})}catch{state.dispose();error('当前无法创建实景视图。');return}
 const scene=tourMesh(shots)
 if((!native||window.BuyunjuFiles))$('#meshDownload').onclick=async e=>{
  const button=e.currentTarget
  button.disabled=true
  try{
   const data=await new T.GLTFExporter().parseAsync(scene,{binary:true})
   if(s.extra!==state)return
   const url=URL.createObjectURL(new Blob([data],{type:'model/gltf-binary'}))
   const a=document.createElement('a');a.href=url;a.download='卜运居-实景网格.glb';window.saveLink(a)
   setTimeout(()=>URL.revokeObjectURL(url),30000)
  }catch{button.textContent='导出未完成，点击重试（含照片）'}
  finally{button.disabled=false}
 }
 engine.setClearColor(0x1c302a);engine.setPixelRatio(Math.min(2,devicePixelRatio))
 let yaw=shots[0].yaw,pitch=0,drag
 const half=Math.min(...shots.map(v=>Math.atan(Math.tan(rad(v.fov/2))*v.source.height/v.source.width)*180/Math.PI))
 function draw(){
  if(state!==s.extra)return
  const W=canvas.clientWidth,H=canvas.clientHeight
  engine.setSize(W,H,false);cam.aspect=W/H
  cam.fov=Math.min(half*1.56,64,110/cam.aspect);cam.updateProjectionMatrix()
  pitch=clamp(pitch,-half*.33,half*.33)
  const lateral=Number($('#parallax').value)/100
  cam.position.set(lateral*Math.cos(rad(yaw)),0,lateral*Math.sin(rad(yaw)))
  cam.rotation.set(rad(pitch),-rad(yaw),0,'YXZ')
  engine.render(scene,cam)
  $('#azimuth').textContent=Math.round(wrapAngle(yaw))%360+'° · 原景'
  const distances=shots.map(v=>Math.abs(yawDelta(v.yaw,yaw)))
  Array.from($('#tourViews').children).forEach((b,i)=>b.classList.toggle('current',i===distances.indexOf(Math.min(...distances))))
 }
 for(const v of shots){
  const b=document.createElement('button'),thumb=makeCanvas(128,78)
  b.title=Math.round(v.yaw)+'°';b.setAttribute('aria-label',b.title)
  thumb.getContext('2d').drawImage(v.source,0,0,128,78);b.append(thumb);$('#tourViews').append(b)
  b.onclick=()=>{yaw=v.yaw;pitch=0;draw()}
 }
 canvas.onpointerdown=e=>{drag=e;canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{
  if(!drag)return
  yaw+=(drag.clientX-e.clientX)*cam.fov/canvas.clientHeight
  pitch+=(e.clientY-drag.clientY)*cam.fov/canvas.clientHeight;drag=e;draw()
 }
 canvas.onlostpointercapture=()=>drag=null
 $('#parallax').oninput=draw
 const observer=new ResizeObserver(draw);observer.observe(canvas);draw()
 state.cleanup=()=>{observer.disconnect();disposeInterior(scene);engine.dispose();engine.forceContextLoss()}
}
const fabricBank=new Map()
function sampleFinish(v,item,label){
 if(!v.seg||!v.source)return
 const {n,labels}=v.seg,inside=new Uint8Array(n*n),side=new Uint16Array(n*n)
 if(item?.pixels){for(const i of item.pixels)inside[i]=1}
 else if(label!==undefined){for(let i=0;i<labels.length;i++)inside[i]=labels[i]===label}
 else return
 // Largest interior square avoids seams between furniture and its background.
 let best=0,p=0
 for(let i=0;i<inside.length;i++)if(inside[i]){
  side[i]=i<n||!(i%n)?1:1+Math.min(side[i-1],side[i-n],side[i-n-1])
  if(side[i]>best){best=side[i];p=i}
 }
 if(best<3)return
 const size=Math.max(1,best-2),u=(p%n-best+2)/n,y=((p/n|0)-best+2)/n
 const tile=makeCanvas(64,64),g=tile.getContext('2d',{willReadFrequently:true}),{width:w,height:h}=v.source
 g.drawImage(v.source,u*w,y*h,w*size/n,h*size/n,0,0,64,64)
 const data=g.getImageData(0,0,64,64),d=data.data,rgb=[0,0,0]
 let grain=0
 for(let i=0;i<d.length;i+=4){
  for(let j=0;j<3;j++)rgb[j]+=d[i+j]/4096
  if(i%256)grain+=Math.abs(d[i+1]-d[i-3])/4096
 }
 const color='#'+rgb.map(c=>Math.round(c).toString(16).padStart(2,'0')).join('')
 // Compress broad lighting variation before repeating a swatch.
 const blur=makeCanvas(96,96).getContext('2d')
 blur.fillStyle=color;blur.fillRect(0,0,96,96)
 blur.filter='blur(3px)';blur.drawImage(tile,16,16)
 const smooth=blur.getImageData(16,16,64,64).data
 for(let i=0;i<d.length;i+=4)for(let j=0;j<3;j++){
  const p=i+j,detail=clamp(d[p]-smooth[p],-15,15)
  d[p]=rgb[j]+detail*(label===0?.22:.7)+clamp((smooth[p]-rgb[j])*(label===0?.035:.12),-8,8)
 }
 g.putImageData(data,0,0)
 const id=Math.random().toString(36).slice(2)
 fabricBank.set(id,tile)
 if(fabricBank.size>160)fabricBank.delete(fabricBank.keys().next().value)
 return {id,color,roughness:Math.min(.98,.68+grain*.022)}
}
function sampledMaterial(f,repeat=3){
 const tile=fabricBank.get(f.id)
 if(!tile)return new THREE.MeshStandardMaterial({color:f.color,roughness:f.roughness})
 const map=new THREE.CanvasTexture(tile)
 map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.MirroredRepeatWrapping
 map.repeat.set(repeat,repeat)
 return new THREE.MeshStandardMaterial({map,roughness:f.roughness})
}
function shellFinishes(r,shots){
 for(const [key,k] of [['wallFinish',0],['floorFinish',3]]){
  const ranked=shots.map(v=>[v,v.seg?.labels.reduce((s,l)=>s+(l===k),0)||0]).sort((a,b)=>b[1]-a[1])
  if(ranked[0][1])r[key]=sampleFinish(ranked[0][0],null,k)
 }
}
function sweepPoint(v,u,t,z,angle=v.yaw){
 const a=rad(angle),f=focal(v),x=(u-.5)*v.source.width*z/f
 const y=(.5-t)*v.source.height*z/f
 if(v.pitch||v.roll){
  const m=angle===v.viewAngle&&v.basis?v.basis:angle===v.yaw&&v.rawBasis?v.rawBasis:viewMatrix(angle,v.pitch,v.roll)
  return [x*m[0]+y*m[4]-z*m[8],x*m[1]+y*m[5]-z*m[9],x*m[2]+y*m[6]-z*m[10]]
 }
 return [x*Math.cos(a)+z*Math.sin(a),y,x*Math.sin(a)-z*Math.cos(a)]
}
function turnFloor(x,y,a){
 return [x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]
}
function fuseTour(shots,registered=null,region=null,partition=false){
 const points=[],ceilings=[],angles=new Set()
 const connections=registered??alignViews(shots)
 for(const v of shots){
  if(v.videoFrame)v.rawBasis=viewMatrix(v.yaw,v.pitch,v.roll)
  for(let i=0;i<360;i++)if(Math.abs(yawDelta(i+.5,v.yaw))<=v.fov/2)angles.add(i)
  const {n,labels}=v.seg,cloud=[],tops=[]
  for(let j=1;j<n;j+=4)for(let i=1;i<n;i+=4){
   const u=(i+.5)/n,t=(j+.5)/n,z=depthAt(v,u,t)
   if(!z)continue
   const pt=sweepPoint(v,u,t,z),k=labels[j*n+i]
   if(k===5&&pt[1]>.3)tops.push(pt[1])
   if([0,3,5,14,28,58].includes(k)||!v.videoFrame&&k===8)cloud.push(pt)
  }
  const [cx,cz]=v.origin||[0,0]
  for(const [x,,y] of cloud)points.push([(x*v.scale+cx)*100,(y*v.scale+cz)*100])
  if(tops.length>15)ceilings.push(100*(v.eyeHeight+depthMedian(tops)*v.scale))
 }
 if(!region&&points.length<80)throw Error('depth')
 let best=region
 // Robust minimum-area enclosing rectangle for the editable plan.
 for(let a=0;!region&&a<90;a+=5){
  const xs=[],ys=[]
  for(const pt of points){
   const [x,y]=turnFloor(...pt,rad(a));xs.push(x);ys.push(y)
  }
  const edges=vs=>{
   const reach=partition&&shots.length>=6?2200:650
   vs.sort((a,b)=>a-b)
   return [clamp(vs[Math.floor(vs.length*.018)],-reach,-140),clamp(vs[Math.floor(vs.length*.982)],140,reach)]
  }
  const [l,r]=edges(xs),[t,b]=edges(ys),area=(r-l)*(b-t)
  if(!best||best.area>area)best={l,t,w:r-l,h:b-t,a,area}
 }
 const r=template(4),groups=[]
 const route=shots[0].route
 if(route&&!region){
  const eyes=shots.map(v=>turnFloor(...v.origin,rad(best.a)))
  const right=Math.max(best.l+best.w,...eyes.map(p=>100*p[0]+65)),bottom=Math.max(best.t+best.h,...eyes.map(p=>100*p[1]+65))
  best.l=Math.min(best.l,...eyes.map(p=>100*p[0]-65));best.t=Math.min(best.t,...eyes.map(p=>100*p[1]-65))
  best.w=right-best.l;best.h=bottom-best.t
  if(partition&&shots.length>=6){
   const whole=stitchRooms(shots,connections,best)
   if(whole)return whole
  }
  if(Math.max(best.w,best.h)>1500)throw Error('tracking')
 }
 Object.assign(r,{w:Math.round(best.w),h:Math.round(best.h),unseen:['door','win'],name:route?'走拍房间':'环拍房间',ceiling:Math.round(clamp(depthMedian(ceilings)||270,230,460))})
 if(region){
  r.portals=region.portals
  r.door=region.portals[0].edge;r.unseen=['win']
 }
 shellFinishes(r,shots)
 for(const v of shots){
  v.viewAngle=v.yaw+best.a
  if(v.videoFrame)v.basis=viewMatrix(v.viewAngle,v.pitch,v.roll)
  const [ox,oz]=turnFloor(...(v.origin||[0,0]),rad(best.a))
  v.eye=[ox*100-best.l,oz*100-best.t]
  const pairCache=new Map()
  if(route){uniteSeating(v);splitInstances(v);v.instanceMap=null}
  for(const o of v.items){
   if(o.pct<32||o.pixels.length<v.seg.n**2*.004)continue
   const z=surfaceDepth(v,o)*v.scale*100
   if(!z)continue
   const [x,y,w,h]=o.bounds,u=x+w/2
   const [X,,Z]=sweepPoint(v,u,y+h/2,z,v.viewAngle)
   const clipped=x<.012||x+w>.988
   const weight=o.pixels.length*o.pct*(clipped?.32:1)
   const obs={v,o,x:X+v.eye[0],y:Z+v.eye[1],weight,clipped,w:w*v.source.width*z/focal(v),h:h*v.source.height*z/focal(v),bearing:Math.atan2(X,-Z)*180/Math.PI}
   if(region&&(obs.x< -15||obs.y< -15||obs.x>r.w+15||obs.y>r.h+15))continue
   o.bearing=obs.bearing
   const radius=clamp((catalog[o.kind]?.[1]||100)*.68,50,140)
   const match=groups.filter(g=>g.main.o.kind===o.kind&&!g.views.some(q=>q.v===v)).map(g=>{
    const q=g.main
    const distance=Math.hypot(obs.x-q.x,obs.y-q.y)
    const votes=route?instanceVotes(obs,q,pairCache):0
    return {g,distance,votes,delta:Math.abs(yawDelta(obs.bearing,q.bearing)),edge:clipped||q.clipped,same:route&&videoIdentity(obs,q)}
   }).filter(p=>p.votes>=0&&(p.same||p.distance<radius*(p.edge?1.42:1)&&p.delta<(p.edge?32:17))).sort((a,b)=>b.votes-a.votes||a.distance-b.distance)[0]
   if(match){
    const g=match.g;g.views.push(obs)
    if(weight>g.main.weight)g.main=obs
   }else groups.push({main:obs,views:[obs]})
  }
 }
 groups.sort((a,b)=>b.main.weight-a.main.weight)
 if(route)mergeVideoGroups(groups)
 else mergeScanGroups(groups)
 const sideFor=q=>{const ds=[q.y,r.w-q.x,r.h-q.y,q.x];return ds.indexOf(Math.min(...ds))}
 for(const {main:q} of groups){
  const k=q.o.kind
  if(!r.unseen.includes(k))continue
  const side=sideFor(q),length=side%2?r.h:r.w
  const len=Math.round(clamp(q.w,75,k==='door'?115:225)),start=clamp(Math.round((side%2?q.y:q.x)-len/2),0,length-len)
  const e=[side,start,len]
  if(modelOpenings(r).some(([,p])=>intersect(wallBox(r,p,1),wallBox(r,e,1))))continue
  r[k]=e;r.unseen=r.unseen.filter(t=>t!==k)
 }
 let missing=0
 for(const {main:q,views} of groups){
  if(route&&q.o.kind==='chair'&&views.some(p=>p.o.joinedSeat)&&views.filter(p=>!p.clipped&&p.w>130).length>=2){
   for(const p of views)if(p.o.kind==='chair')p.o.kind='sofa'
  }
  const k=q.o.kind
  if(!catalog[k]||views.length===1&&(q.o.pct<56||q.clipped&&q.o.bounds[2]<.19||q.o.pixels.length<q.v.seg.n**2*.009))continue
  if(k==='bench'&&q.h<30||k==='cabinet'&&q.h<65)continue
  const partial=q.clipped&&views.every(p=>p.clipped)
  if(partial&&q.o.pct<75){
   // Require three substantial views, a verified feature link and no
   // contradictory tracks. Never turn a single cropped edge into a cabinet.
   if(!route||!['shelf','cabinet'].includes(k)||q.o.pct<56)continue
   const evidence=views.filter(p=>p!==q&&p.o.pct>=45&&p.o.pixels.length>.06*p.v.seg.n**2)
    .map(p=>instanceVotes(q,p,new Map(),true))
   if(evidence.length<2||!evidence.includes(1)||evidence.includes(-1))continue
  }
  if(k==='bench'&&q.v.items.some(p=>['sofa','chair'].includes(p.kind)&&hitArea(p.bounds,q.o.bounds)>.48*markArea(q.o.bounds)))continue
  const obj=makeObj(k,0,0,Math.round(wrapAngle(q.bearing)/90)%4)
  if(!q.clipped)obj.w=Math.round(clamp(q.w,obj.w*.62,obj.w*1.45))
  obj.elevation=Math.min(r.ceiling-5,Math.round(clamp(q.h,modelHeights[k]*.65,modelHeights[k]*1.38)))
  obj.finish=sampleFinish(q.v,q.o)
  if(route)obj.opticGuess=inferOptic(k,views)
  const b=box(obj)
  const px=route?depthMedian(views.map(p=>p.x+Math.sin(rad(p.bearing))*obj.h*.38)):q.x
  const py=route?depthMedian(views.map(p=>p.y-Math.cos(rad(p.bearing))*obj.h*.38)):q.y
  if(!placeNearest(r,obj,px-b.w/2,py-b.h/2)){missing++;continue}
  for(const view of views){view.o.modelId=obj.id;view.o.partial=partial}
 }
 const coverage=angles.size
 if(route){
  route.network=shots.reduce((a,v)=>a+v.items.filter(o=>o.network&&o.modelId).length,0)
  route.failed=shots.filter(v=>v.instanceFailed).length
 }
 return {kind:'tour',real:true,style:0,active:0,rooms:[{x:0,y:0,r}],unplaced:missing,coverage,connections,route,
  note:(route?.failed?'部分机位实例网络不可用，已用语义轮廓估算。':'')+(route?'走拍定位 '+route.kept+' / '+route.selected+' 帧 · '+(route.links?route.links+' 组跨帧校正 · ':'')+(route.closed?(route.ar?'接近起点':'已校正回环'):'未确认回到起点')+'。'+(shots[0].captureNote||'')+(route.kept<route.selected?'部分画面未能定位，请放慢转身速度。':''):shots.length+' 个视角 · 约 '+coverage+'° 覆盖。')+(coverage<355?'未拍区域按矩形补齐。':'')+'尺寸、轮廓和朝向为估算，门窗各保留一个主要位置。原样模式取自照片局部纹理。'}
}
