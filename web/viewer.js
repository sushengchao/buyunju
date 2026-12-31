function createViewer(state){
 const T=THREE,el=$('#modelView'),canvas=$('#roomCanvas'),video=$('#modelVideo')
 const engine=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true})
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(38,1,1,18000)
 const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),0)
 const sun=new T.DirectionalLight(0xffefd9,2.25)
 scene.add(new T.HemisphereLight(0xfffaf4,0xd8d3cc,2.15),sun)
 sun.position.set(480,950,510);sun.castShadow=true
 const fill=new T.DirectionalLight(0xe1f0ff,.7);fill.position.set(-500,450,-690);scene.add(fill)
 engine.shadowMap.enabled=true;engine.shadowMap.type=T.PCFSoftShadowMap
 sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.0004;sun.shadow.normalBias=.6
 engine.setPixelRatio(Math.min(2,window.devicePixelRatio||1));engine.setClearColor(0,0)
 const ring=new T.Mesh(new T.RingGeometry(.075,.092,42).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xbaffdc,side:T.DoubleSide}))
 ring.visible=false;scene.add(ring)
 let sceneData,angle=-.47,tilt=.7,zoom=1,ground=0,drag=null,stream=null,xr=null,pending=false,ended=false
 let offsetX=0,offsetY=0,focus=-1,seeThrough=false,previewItem=false
 const pointers=new Map()
 const info=text=>{if(!ended)$('#modelHint').textContent=text}
 function updateParts(){
  const {parts}=sceneData
  for(const {a,o,idx} of parts){
   setPartTransform(a,o)
   a.visible=(!previewItem||state.ids.includes(o.id))&&(focus<0||focus===idx)
  }
 }
 function refresh(){
  if(sceneData){scene.remove(sceneData.root);disposeInterior(sceneData.root)}
  sceneData=buildInterior(state.model);scene.add(sceneData.root)
  const {w,h}=sceneData.dims
  const spread=Math.max(w,h,500)*1.14
  Object.assign(sun.shadow.camera,{left:-spread,right:spread,top:spread,bottom:-spread,near:5,far:spread*5})
  sun.shadow.camera.updateProjectionMatrix();sun.position.set(.45*spread,1.65*spread,.74*spread)
  updateParts();draw()
 }
 function draw(){
  if(ended||xr||!sceneData)return
  previewItem=!!stream&&state.ids.length===1
  updateParts()
  const {root,dims,walls,parts}=sceneData
  root.scale.setScalar(1);root.visible=true;root.position.set(0,0,0)
  root.traverse(o=>{
   if(o.userData.zone!=null)o.visible=focus<0||focus===o.userData.zone
   if(o.userData.floor!=null)o.visible=!previewItem
  })
  const z=state.model.rooms[state.model.active],r=z.r,local=focus>=0
  let size=local?r:dims,cx=local?z.x-dims.x-dims.w/2+r.w/2:0,cz=local?z.y-dims.y-dims.h/2+r.h/2:0
  ground=local?65:Math.min(80,Math.max(size.w,size.h)*.12)
  if(previewItem){
   const obj=r.items.find(o=>state.ids.includes(o.id))
   if(obj){
    const b=box(obj);cx=z.x-dims.x-dims.w/2+b.x+b.w/2;cz=z.y-dims.y-dims.h/2+b.y+b.h/2
    ground=(obj.elevation||modelHeights[obj.type])/2
    size={w:Math.max(2*ground,b.w)*1.25,h:Math.max(2*ground,b.h)*1.25}
   }
  }
  const sn=Math.sin(angle),cs=Math.cos(angle),wide=size.w*Math.abs(cs)+size.h*Math.abs(sn)
  const distance=Math.max(wide*1.82/cam.aspect,Math.max(size.w,size.h)*(local||state.model.rooms.length===1?2.16:1.91),previewItem?170:550)/zoom
  cam.position.set(cx+sn*Math.cos(tilt)*distance,ground+Math.sin(tilt)*distance,cz+cs*Math.cos(tilt)*distance)
  cam.lookAt(cx,ground,cz)
  cam.clearViewOffset()
  if(stream)cam.setViewOffset(canvas.width,canvas.height,-offsetX*canvas.width,-offsetY*canvas.height,canvas.width,canvas.height)
  cam.updateMatrixWorld()
  for(const {a,s,idx} of walls){
   const near=[-cs,sn,cs,-sn][s]
   a.visible=!previewItem&&!seeThrough&&near<.06&&tilt<1.38
   if(!local&&state.model.rooms.length>1&&a.visible)a.scale.y=.42
   else a.scale.y=1
  }
  for(const {a,o} of parts){
   let edge=a.getObjectByName('selection')
   if(!edge&&state.ids.includes(o.id)&&!stream){
    const b=new T.Box3(new T.Vector3(-o.w/2,1,-o.h/2),new T.Vector3(o.w/2,(o.elevation||modelHeights[o.type])+1,o.h/2))
    edge=new T.Box3Helper(b,0x108562);edge.name='selection';a.add(edge)
   }
   if(edge)edge.visible=state.ids.includes(o.id)&&!stream
  }
  engine.render(scene,cam)
 }
 function resize(){
  if(ended||xr)return
  const w=el.clientWidth,h=el.clientHeight
  if(!w||!h)return
  engine.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();draw()
 }
 const observer=new ResizeObserver(resize);observer.observe(el)
 function cast(e){
  const b=canvas.getBoundingClientRect()
  ray.setFromCamera({x:(e.clientX-b.left)/b.width*2-1,y:1-(e.clientY-b.top)/b.height*2},cam)
  return ray.ray.intersectPlane(plane,new T.Vector3())
 }
 const pinchDistance=()=>{const [p,q]=[...pointers.values()];return Math.hypot(p.x-q.x,p.y-q.y)}
 canvas.onpointerdown=e=>{
  if(xr)return
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  if(pointers.size>1){
   if(drag?.before&&(drag.dx||drag.dy))state.remember(drag.before)
   drag={pinch:pinchDistance(),zoom};return
  }
  const at=cast(e)
  const hit=!stream&&ray.intersectObjects(sceneData.parts.filter(p=>p.a.visible).map(p=>p.a),true)
   .find(h=>h.object.name!=='contact'&&h.object.name!=='selection')
  let node=hit?.object
  while(node&&!node.userData.item)node=node.parent
  const part=node&&sceneData.parts.find(p=>p.a===node)
  if(part){
   if(part.idx!==state.model.active){state.model.active=part.idx;state.ids=[]}
   const id=part.o.id,exists=state.ids.includes(id),many=state.multi||e.shiftKey
   if(!exists)state.ids=many?[...state.ids,id]:[id]
   else if(many){state.ids=state.ids.filter(x=>x!==id);state.sync();draw();return}
   state.sync();draw()
  }
  drag={x:e.clientX,y:e.clientY,angle,tilt,offsetX,offsetY,at,part,dx:0,dy:0,before:part?clone(state.model):null}
 }
 canvas.onpointermove=e=>{
  if(!drag||!pointers.has(e.pointerId))return
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  if(drag.pinch){
   if(pointers.size>1){zoom=clamp(drag.zoom*pinchDistance()/drag.pinch,.38,3.6);draw()}
   return
  }
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(drag.part&&drag.at){
   const at=cast(e);if(!at)return
   const x=Math.round((at.x-drag.at.x)/5)*5,y=Math.round((at.z-drag.at.z)/5)*5,r=state.model.rooms[state.model.active].r
   if(groupMove(r,state.ids,x-drag.dx,y-drag.dy)){
    drag.dx=x;drag.dy=y;updateParts()
    info('移动 '+state.ids.length+' 件 · 横向 '+x+' cm　纵向 '+y+' cm')
   }else info('位置被占用、超出房间或包含锁定件')
  }else if(stream){offsetX=drag.offsetX+dx/el.clientWidth;offsetY=drag.offsetY+dy/el.clientHeight}
  else{angle=drag.angle-dx*.009;tilt=clamp(drag.tilt+dy*.007,.12,1.565)}
  draw()
 }
 function release(e){
  pointers.delete(e.pointerId)
  if(drag?.before&&(drag.dx||drag.dy)){state.remember(drag.before);state.sync()}
  drag=null
 }
 canvas.onpointerup=canvas.onpointercancel=release
 canvas.onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0015),.38,3.6);draw()}
 function stopCamera(){
  stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null
  el.classList.remove('live');offsetX=offsetY=0;previewItem=false
  if(!ended){updateParts();draw();info('拖家具移动，拖空白旋转，滚轮或双指缩放。');state.sync()}
 }
 async function camera(){
  if(stream){stopCamera();return}
  if(pending||xr)return
  if(!navigator.mediaDevices?.getUserMedia)return info('这里不能启动相机。请在安卓应用或 HTTPS 网页使用。')
  pending=true;info('正在请求后置相机，仅在本次预览中使用。')
  try{
   const live=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
   if(ended||document.hidden){live.getTracks().forEach(t=>t.stop());return}
   stream=live;video.srcObject=live;await video.play()
   if(ended||!stream)return
   el.classList.add('live');previewItem=!!state.ids.length
   angle=0;tilt=previewItem?.23:.66;zoom=.86
   updateParts();draw();state.sync();info('相机叠加 · 拖动对齐，双指缩放。没有空间追踪，比例需手动调整。')
  }catch{stopCamera();info('无法启动相机，请检查相机权限和设备占用。仍可离线查看三维模型。')}
  finally{pending=false}
 }
 async function tracked(){
  if(pending||xr||ended)return
  if(!navigator.xr)return info('当前不支持空间追踪，可选相机叠加。')
  if(stream)stopCamera()
  pending=true
  try{
   const session=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['hit-test'],optionalFeatures:['local-floor']})
   if(ended){await session.end();return}
   xr=session
   let source,placed=false
   session.addEventListener('end',()=>{
    source?.cancel();xr=null
    if(ended)return
    engine.setAnimationLoop(null);engine.xr.enabled=false;ring.visible=false
    cam.near=1;cam.far=18000;refresh();resize();state.sync()
   },{once:true})
   engine.xr.enabled=true;engine.xr.setReferenceSpaceType('local')
   await engine.xr.setSession(session)
   const viewer=await session.requestReferenceSpace('viewer')
   source=await session.requestHitTestSource({space:viewer,entityTypes:['plane']})
   const {root,parts,walls,dims}=sceneData
   const target=state.ids.length===1?parts.find(p=>p.o.id===state.ids[0]):null
   const origin=new T.Vector3()
   root.traverse(o=>{if(o.name==='selection')o.visible=false;if(o.userData.floor!=null)o.visible=!target})
   for(const p of parts)p.a.visible=target?p===target:true
   if(target){target.a.getWorldPosition(origin);for(const w of walls)w.a.visible=false}
   else root.traverse(o=>{if(o.userData.zone!=null)o.visible=true})
   const k=target?.01:.58/Math.max(dims.w,dims.h)
   root.scale.setScalar(k);root.visible=false
   cam.near=.01;cam.far=60;cam.updateProjectionMatrix()
   session.addEventListener('select',()=>{
    if(!ring.visible)return
    root.position.copy(ring.position).addScaledVector(origin,-k);root.visible=true;placed=true
   })
   engine.setAnimationLoop((time,frame)=>{
    if(!frame||ended)return
    const hit=frame.getHitTestResults(source)[0],pose=hit?.getPose(engine.xr.getReferenceSpace())
    ring.visible=false
    if(pose){
     const matrix=new T.Matrix4().fromArray(pose.transform.matrix)
     if(matrix.elements[5]>.8){ring.position.setFromMatrixPosition(matrix);ring.visible=true}
    }
    if(!placed)root.visible=false
    engine.render(scene,cam)
   })
  }catch{
   if(xr)await xr.end().catch(()=>{})
   info('未能开启平面追踪，可选择相机叠加。')
  }finally{pending=false}
 }
 const hidden=()=>{if(document.hidden&&stream)stopCamera()}
 document.addEventListener('visibilitychange',hidden)
 function dispose(){
  ended=true;observer.disconnect();document.removeEventListener('visibilitychange',hidden)
  stopCamera();engine.setAnimationLoop(null);xr?.end().catch(()=>{})
  if(sceneData)disposeInterior(sceneData.root)
  ring.geometry.dispose();ring.material.dispose();sun.shadow.dispose()
  engine.dispose();engine.forceContextLoss()
 }
 function action(a){
  if(a==='camera')return camera()
  if(a==='tracked')return tracked()
  if(a==='reset'){angle=-.47;tilt=.7;zoom=1;offsetX=offsetY=0;focus=-1;seeThrough=false}
  if(a==='top'){angle=0;tilt=1.565;zoom=1}
  if(a==='turn')angle+=Math.PI/4
  if(a==='near')zoom=Math.min(3.6,zoom*1.18)
  if(a==='far')zoom=Math.max(.38,zoom/1.18)
  if(a==='wall')seeThrough=!seeThrough
  if(a==='focus'){focus=state.model.active;zoom=1;angle=.35;tilt=.68}
  updateParts();draw()
 }
 function compare(){
  if(stream||xr)return
  const saved=state.model,ids=state.ids
  const layer=$('#toneCanvas')
  layer.width=canvas.width;layer.height=canvas.height
  try{
   state.ids=[];state.model=clone(state.original);state.model.active=saved.active
   refresh()
   layer.getContext('2d').drawImage(canvas,0,0)
  }finally{
   state.model=saved;state.ids=ids;refresh()
  }
 }
 resize();refresh()
 return {dispose,refresh,draw,action,compare,stopCamera,live:()=>!!stream,focus:()=>focus}
}
