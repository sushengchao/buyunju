// Walk in the active room, storing edits in the same model as the plan viewer.
function openWalk(s,station=0,entry=null){
 s.original.active=s.model.active
 const views=scanSources(s),hasPhoto=views.length>0
 const walking=!!(s.model.route&&hasPhoto)
 const state=extraPanel(s,'自由漫游',
  '<div id="walkStage"><canvas id="walkCam" tabindex="0" aria-label="拖动环视，WASD 或方向键行走"></canvas>'+
  '<div id="walkHUD"></div><canvas id="walkMap" width="360" height="250" aria-label="点击平面图空位切换站位"></canvas>'+
  (views.length>1&&s.model.real?'<button id="wallState" disabled></button>':'')+
  (s.model.route&&s.model.real&&hasPhoto?'<button id="cameraFusion">实拍融合 · 开</button>':'')+
  '<div id="walkPad">'+['↑','←','↓','→'].map((q,i)=>'<button aria-label="'+['前进','左移','后退','右移'][i]+'" data-step="'+i+'">'+q+'</button>').join('')+'</div>'+
  '<button id="walkPreview" hidden></button></div>'+
  '<div id="walkLine" role="status"></div><div class="modelRow" id="walkTools"></div>'+
  (walking?'<div id="instanceStrip" aria-label="选择家具"></div>':'')+
  (walking&&s.model.real?'<div class="splatBar"><button id="splatSwitch" disabled>生成高斯表面…</button><button id="neuralSwitch" disabled>拟合中</button><span id="splatInfo" role="status"></span></div><div class="scanQuality"><span id="refineResult">正在准备多视角精修</span><span id="revealResult">正在查找可见背景</span></div>':'')+
  (walking&&s.model.real?gpuPanel():'')+
  '<div class="walkSettings"><label>视点高度　<input id="walkY" type="range" min="85" max="185" value="145"></label>'+
  '<label>日照　<input id="walkSun" type="range" min="0" max="38" value="19"></label>'+
  (walking?'<label>光源方向　<input id="walkDirection" type="range" min="-180" max="180" value="0"></label>':'')+
  '<label>地面反射　<input id="walkGloss" type="range" min="0" max="55" value="18"></label></div>'+
  '<p id="walkNote" class="sm"></p>')
 const T=THREE,canvas=$('#walkCam'),map=$('#walkMap'),g=map.getContext('2d'),line=$('#walkLine')
 const note=t=>line.textContent=t
 const preview=$('#walkPreview')
 let pendingPreview=0,photoTask=null
 function refreshPreview(){
  clearTimeout(pendingPreview)
  preview.hidden=true
  if(!hasPhoto||!changed)return
  const key=JSON.stringify(s.model)
  async function renderPreview(){
   if(state!==s.extra||JSON.stringify(s.model)!==key)return
   if(drag||photoTask||state.batch?.pending||views[0].busy){
    pendingPreview=setTimeout(renderPreview,300);return
   }
   const changes=views.map(v=>({v,...projectMoves(v,s)})).filter(q=>q.moves).sort((a,b)=>b.score-a.score)
   const choice=changes[0]
   if(!choice){
    note(projection?.repainted?'已按实拍深度重绘。转到未拍摄的角度时，将使用三维估算。':'可结束调整，选择「精细渲染」查看此站位。')
    return
   }
   const {v,moves}=choice
   preview.hidden=false;preview.disabled=true;preview.textContent='正在重绘实拍视角…'
   photoTask={}
   try{
    const result=await compositeMoves(v,moves,job,state,photoTask)
    if(!result||state!==s.extra||JSON.stringify(s.model)!==key)return
    s.quickPhoto={key,v,moves,result}
    preview.textContent='原机位 AI 预览　›'
    let image=result
    if(!s.model.real){
     image=makeCanvas(result.width,result.height)
     materialPreview({source:result,seg:repaintLabels(v,moves)},s.model.style,image)
    }
    const thumb=makeCanvas(260,144),ctx=thumb.getContext('2d')
    const scale=Math.min(260/result.width,144/result.height)
    ctx.drawImage(image,(260-result.width*scale)/2,0,result.width*scale,result.height*scale)
    preview.prepend(thumb);preview.disabled=false
    preview.onclick=()=>{state.dispose();openRepaint(s,true)}
   }catch(e){if(state===s.extra){preview.hidden=true;note('自动预览未完成，仍可继续漫游。')}}
   finally{photoTask.release?.();photoTask=null}
  }
  pendingPreview=setTimeout(renderPreview,650)
 }
 const r=s.model.rooms[s.model.active].r,w=r.w,h=r.h
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(66,1,2,4500)
 let engine
 try{engine=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})}
 catch{state.dispose();error('无法创建漫游视图，请尝试启用图形加速。');return}
 scene.background=new T.Color(0xd5e0da)
 engine.setPixelRatio(Math.min(1.65,devicePixelRatio))
 const data=buildInterior({...s.model,active:0,rooms:[{r,x:0,y:0}]})
 scene.add(data.root)
 const count=s.model.real?addScanParts(data,s):0
 const backs=data.parts.filter(p=>p.a.getObjectByName('实拍轮廓')?.userData.back?.startsWith('反向')).length
 const light=walkLights(scene,data,views,r,engine)
 if($('#bounceSwitch')){
  state.bounce=light.bounce;state.captureAngle=light.angle
  $('#lightStatus').textContent='间接光 · 3 次漫反射'
  $('#bounceSwitch').onclick=()=>{
   const on=light.bounce.active=!light.bounce.active
   $('#bounceSwitch').setAttribute('aria-pressed',String(on))
   $('#bounceSwitch').textContent='全局光照 · '+(on?'开':'关')
   $('#lightStatus').textContent=on?'间接光 · 3 次漫反射':'间接光已关闭'
   update()
  }
 }
 const optics=opticalPreview(data,scene,engine,state)
 const rays=rayPreview(state,s,cam,light,data,canvas)
 const projection=s.model.route&&s.model.real&&views.length?projectCapture(s,scene,engine,data,views,r,light):null
 if(projection)$('#cameraFusion').onclick=()=>{
  projection.active=!projection.active
  $('#cameraFusion').textContent='实拍融合 · '+(projection.active?'开':'关')
  update()
 }
 const ray=new T.Raycaster(),pad=16,ratio=Math.min(330/w,220/h),left=(360-ratio*w)/2,top=(250-ratio*h)/2
 let keys=new Set(),frame=0,last=0,dirty=false,selected=null,drag=null,changed=0,rendering=false
 let pos,yaw,pitch,roll=0
 const occupied=(x,y,roomPad=pad)=>x<roomPad||y<roomPad||x>w-roomPad||y>h-roomPad||
  r.items.some(o=>{const a=box(o);return x>a.x-roomPad&&x<a.x+a.w+roomPad&&y>a.y-roomPad&&y<a.y+a.h+roomPad})
 function nearest(x,y){
  if(!occupied(x,y))return {x,y}
  let best,dist=Infinity
  for(let j=pad;j<h-pad;j+=10)for(let i=pad;i<w-pad;i+=10){
   const d=(i-x)**2+(j-y)**2
   if(d<dist&&!occupied(i,j)){dist=d;best={x:i,y:j}}
  }
  return best
 }
 function reset(){
  const start=views[station]
  pos=nearest(start?.eye?.[0]??w/2,start?.eye?.[1]??h*.84)
  if(!pos)return
  yaw=rad(start?.viewAngle||0);roll=start?.roll||0;pitch=start?.videoFrame?(start.pitch||0):-.16
  if(projection)$('#walkY').value=Math.round(cameraHeight(start))
 }
 function positionParts(){for(const p of data.parts)setPartTransform(p.a,p.o)}
 positionParts();reset()
 if(entry){
  pos=nearest(...entry.at);yaw=entry.yaw;pitch=entry.pitch;roll=0
  $('#walkY').value=entry.height
 }
 function enterRoom(dest,direction){
  const other=s.model.rooms[dest].r,back=other.portals?.find(q=>q.dest===s.model.active)
  if(!back)return
  const at=portalPoint(other,back.edge,pad+18)
  const height=$('#walkY').value
  state.dispose();modelAction('zone3',String(dest))
  const candidates=scanSources(s)
  const distance=v=>Math.hypot(v.eye[0]-at[0],v.eye[1]-at[1])
  const closest=candidates.reduce((best,v,i)=>distance(v)<distance(candidates[best])?i:best,0)
  openWalk(s,closest,{at,yaw:direction,pitch,height})
 }
 if(!pos){disposeInterior(scene);light.dispose();engine.dispose();state.dispose();error('没有可站立的位置，请先在平面上腾出空地。');return}
 const drawMap=()=>{
  g.clearRect(0,0,360,250)
  g.save();g.translate(left,top);g.scale(ratio,ratio)
  g.fillStyle='#e7ebdd';g.fillRect(0,0,w,h)
  g.strokeStyle='#fbfbf4';g.lineWidth=4/ratio;g.strokeRect(0,0,w,h)
  for(const o of r.items){
   const b=box(o);g.fillStyle=o===selected?'#b97a39':'#84a194';g.fillRect(b.x,b.y,b.w,b.h)
   g.strokeStyle='#658c80';g.lineWidth=1/ratio;g.strokeRect(b.x,b.y,b.w,b.h)
   if(o===selected){
    g.save();g.translate(b.x+b.w/2,b.y+b.h/2);g.rotate(rad(o.r*90+(o.fine||0)))
    g.strokeStyle='#fff5dd';g.lineWidth=2/ratio;g.strokeRect(-o.w/2,-o.h/2,o.w,o.h)
    g.beginPath();g.moveTo(0,0);g.lineTo(0,o.h/2);g.stroke();g.restore()
   }
  }
  if(s.model.route&&views.length){
   g.strokeStyle='#b97431';g.lineWidth=2/ratio;g.beginPath()
   views.forEach(v=>v.segmentStart?g.moveTo(...v.eye):g.lineTo(...v.eye));g.stroke()
  }
  g.translate(pos.x,pos.y);g.rotate(yaw);g.scale(1/ratio,1/ratio)
  g.beginPath();g.moveTo(0,0);g.lineTo(-32,-52);g.lineTo(32,-52);g.closePath()
  g.fillStyle='#1a60486b';g.fill()
  g.beginPath();g.arc(0,0,8,0,Math.PI*2);g.fillStyle='#0c513d';g.fill()
  g.lineWidth=3;g.strokeStyle='white';g.stroke();g.restore()
 }
 function draw(){
  if(state!==s.extra||rendering)return
  cam.position.set(pos.x-w/2,Number($('#walkY').value),pos.y-h/2)
  cam.rotation.set(pitch,-yaw,roll,'YXZ')
  light.sun.intensity=Number($('#walkSun').value)/10
  if(walking){
   const a=light.angle+rad(Number($('#walkDirection').value))
   light.sun.position.set(Math.sin(a)*light.span,light.span*.83,-Math.cos(a)*light.span)
  }
  optics.sync(!!drag?.moving)
  state.gaussians?.prepare(light)
  light.draw(cam,Number($('#walkGloss').value)/100)
  projection?.draw(cam,!!drag?.moving)
  state.photoWeight=projection?.weight||0
  rays?.schedule()
  drawMap()
  $('#walkHUD').textContent=r.name+'　·　'+Math.round(wrapAngle(yaw*180/Math.PI))%360+'°　·　'+$('#walkY').value+' cm'
  if(projection){
   const source=projection.repainted?'摆位重绘':projection.weight>.1?'实拍融合':state.gaussians?.enabled?'高斯估算':'估算视图'
   $('#walkHUD').textContent=source+' · '+Math.round(wrapAngle(yaw*180/Math.PI))%360+'°'
  }
  dirty=false
 }
 function resize(){
  if(rendering)return
  const W=canvas.clientWidth,H=canvas.clientHeight
  if(!W||!H)return
  engine.setSize(W,H,false);cam.aspect=W/H;cam.fov=clamp(91/cam.aspect,52,75)
  if(projection){
   const v=views[station],half=Math.tan(rad(v.fov/2))
   const inset=half*Math.min(.89/cam.aspect,.9*v.source.height/v.source.width)
   cam.fov=clamp(Math.atan(inset)*360/Math.PI,28,68)
  }
  cam.updateProjectionMatrix();draw()
 }
 function animate(time){
  frame=0
  if(s.extra!==state||rendering)return
  const dt=clamp(time-last,8,75);last=time
  if(keys.size){
   const a=Number(keys.has(0))-Number(keys.has(2)),b=Number(keys.has(3))-Number(keys.has(1))
   const dx=(a*Math.sin(yaw)+b*Math.cos(yaw))*dt*.125,dy=(-a*Math.cos(yaw)+b*Math.sin(yaw))*dt*.125
   for(const {dest,edge:[side,start,width]} of r.portals||[]){
    const along=side%2?pos.y+dy:pos.x+dx
    const beyond=[pos.y+dy<pad,pos.x+dx>w-pad,pos.y+dy>h-pad,pos.x+dx<pad][side]
    if(beyond&&along>start+pad&&along<start+width-pad){enterRoom(dest,yaw);return}
   }
   if(!occupied(pos.x+dx,pos.y))pos.x+=dx
   if(!occupied(pos.x,pos.y+dy))pos.y+=dy
   dirty=true
  }
  if(dirty)draw()
  if(keys.size)frame=requestAnimationFrame(animate)
 }
 function update(){dirty=true;if(!frame)frame=requestAnimationFrame(animate)}
 const movement={KeyW:0,KeyA:1,KeyS:2,KeyD:3,ArrowUp:0,ArrowLeft:1,ArrowDown:2,ArrowRight:3}
 const key=e=>{
  if(rendering||['INPUT','SELECT'].includes(e.target.tagName)||e.ctrlKey||e.metaKey||e.altKey)return
  const i=movement[e.code]
  if(i==null)return
  e.preventDefault()
  if(e.type==='keydown'){keys.add(i);update()}else keys.delete(i)
 }
 const stop=()=>keys.clear()
 window.addEventListener('keydown',key);window.addEventListener('keyup',key);window.addEventListener('blur',stop)
 document.addEventListener('visibilitychange',stop)
 for(const b of state.panel.querySelectorAll('[data-step]')){
  const i=Number(b.dataset.step)
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(i);update()}
  b.onlostpointercapture=()=>keys.delete(i)
  b.onclick=e=>{if(e.detail===0){keys.add(i);update();setTimeout(()=>keys.delete(i),135)}}
 }
 map.onclick=e=>{
  const rect=map.getBoundingClientRect(),x=((e.clientX-rect.left)*360/rect.width-left)/ratio,y=((e.clientY-rect.top)*250/rect.height-top)/ratio
  if(occupied(x,y)){note('这里靠墙或被家具占用，请点浅色空地。');return}
  pos={x,y};note('已切换站位，拖动画面转身。');update()
 }
 const cast=e=>{
  const b=canvas.getBoundingClientRect()
  ray.setFromCamera({x:(e.clientX-b.left)/b.width*2-1,y:1-(e.clientY-b.top)/b.height*2},cam)
  return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),new T.Vector3())
 }
 function canMove(o,test){
  if(!canStand(r,test))return false
  const a=box(test)
  return !(pos.x>a.x-pad&&pos.x<a.x+a.w+pad&&pos.y>a.y-pad&&pos.y<a.y+a.h+pad)
 }
 function change(test,previous){
  if(!selected||selected.locked||!canMove(selected,test)){note('这个位置被占用、靠近门口或超出房间。');return false}
  if(previous){s.remember(previous);changed=Math.min(changed+1,s.history.length)}
  Object.assign(selected,test);positionParts();update()
  if(!drag){controls();refreshPreview()}
  note('已移动'+catalog[selected.type][0]+'，光影和遮挡已更新。')
  return true
 }
 function turn(degrees){
  const b=box(selected),angle=wrapAngle(selected.r*90+(selected.fine||0)+degrees)
  const r=Math.round(angle/90)%4,next={...selected,r}
  const fine=yawDelta(angle,r*90)
  if(fine)next.fine=fine
  else next.fine=undefined
  const size=box(next)
  next.x=Math.round(b.x+(b.w-size.w)/2);next.y=Math.round(b.y+(b.h-size.h)/2)
  let offset=0
  if(!canMove(selected,next)){
   let best=null
   for(let dx=-15;dx<=15;dx++)for(let dy=-15;dy<=15;dy++){
    const dist=dx*dx+dy*dy
    if(dist>225||best&&best.dist<=dist)continue
    const test={...next,x:next.x+dx,y:next.y+dy}
    if(canMove(selected,test))best={test,dist}
   }
   if(!best){note('旋转空间不足，请先把家具向空地移动。');return}
   Object.assign(next,best.test);offset=Math.round(Math.sqrt(best.dist))
  }
  change(next,clone(s.model))
  note(catalog[selected.type][0]+' 已'+(degrees>0?'右转':'左转')+Math.abs(degrees)+'°'+(offset?'，为避开相邻物体已挪动约 '+offset+' cm':'')+'。')
 }
 if(walking)for(const [i,o] of r.items.entries()){
  const b=document.createElement('button')
  b.textContent=catalog[o.type][0]+' '+(i+1)
  b.onclick=()=>{
   selected=o;controls();update()
   note('已选 '+b.textContent+' · '+hitDescription(o)+(o.locked?' · 已锁定':' · 浅棕色标出当前位置。'))
  }
  $('#instanceStrip').append(b)
 }
 function inspectItem(){
  const a=box(selected),cx=a.x+a.w/2,cy=a.y+a.h/2,H=selected.elevation||modelHeights[selected.type]
  const desired=Math.min(440,Math.max(135,selected.w/(1.65*Math.tan(rad(cam.fov/2))*cam.aspect),H/(1.5*Math.tan(rad(cam.fov/2))))+selected.h*.5)
  const angle=rad(selected.r*90+(selected.fine||0))
  let best
  for(let k=0;k<24;k++){
   const turn=angle+k*Math.PI/12
   for(let j=0;j<7;j++){
    const dist=desired*(1-.11*j)
    const x=cx-Math.sin(turn)*dist,y=cy+Math.cos(turn)*dist
    if(occupied(x,y))continue
    const blocked=r.items.some(o=>{
     if(o===selected)return false
     const b=box(o)
     for(let i=1;i<16;i++){
      const X=x+(cx-x)*i/16,Y=y+(cy-y)*i/16
      if(X>b.x&&X<b.x+b.w&&Y>b.y&&Y<b.y+b.h)return true
     }
     return false
    })
    const score=(blocked?50:0)+Math.min(k,24-k)+j*1.85
    if(!best||best.score>score)best={x,y,score,turn,dist}
   }
  }
  if(!best){note('附近空间不足，试试从小地图选择空位。');return}
  pos={x:best.x,y:best.y};yaw=best.turn
  pitch=Math.atan2(H*.5-Number($('#walkY').value),best.dist)
  note('已对准'+catalog[selected.type][0]+'，可微调角度查看不同侧面。')
  update()
 }
 function controls(){
  const tools=$('#walkTools');tools.replaceChildren()
  if(walking)Array.from($('#instanceStrip').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(selected===r.items[i])))
  const add=(text,fn,green=false)=>{
   const b=document.createElement('button')
   b.className='button '+(green?'green':'pale');b.textContent=text;b.onclick=fn;tools.append(b)
  }
  if(selected){
   const o=selected
   if(walking)add('对准家具',inspectItem)
   if(walking&&s.model.real)opticControl(o,tools,value=>{
    s.remember(clone(s.model));changed=Math.min(changed+1,s.history.length)
    o.optic=value;update()
    note(catalog[o.type][0]+' · '+opticNames[objectOptic(o)]+(value==null?'（自动估计）':'（手动）')+' · '+(rays?.ready()?'停稳后更新纹理光追':'本机环境反射预览，连接 2.5 工作站可计算折射'))
    controls()
   })
   if(!o.locked){
    for(const [name,x,y] of [['左移',-10,0],['右移',10,0],['前移',0,-10],['后移',0,10]])add(name,()=>{
     const dx=Math.round(x*Math.cos(yaw)-y*Math.sin(yaw)),dy=Math.round(x*Math.sin(yaw)+y*Math.cos(yaw))
     change({...o,x:o.x+dx,y:o.y+dy},clone(s.model))
    })
    if(walking){
     add('左转 15°',()=>turn(-15));add('右转 15°',()=>turn(15))
     add('旋转 90°',()=>turn(90))
    }else add('旋转 90°',()=>change({...o,r:(o.r+1)%4},clone(s.model)))
   }
   add('结束调整',()=>{selected=null;controls();update();note(help)},true)
  }else{
   for(const {dest,edge} of r.portals||[])add('前往'+s.model.rooms[dest].r.name,()=>enterRoom(dest,rad(edge[0]*90)))
   add('回到起点',()=>{station=0;reset();update()})
   if(projection&&s.origin==='tour'&&s.model.route)add(gapLabel()+(s.station&&stationReady()?' · 退出配对':''),()=>showCoverage(s))
   if(projection)add('下一机位',()=>{station=(station+1)%views.length;reset();update()})
   add('精细渲染',renderStill,true)
   if(hasPhoto)add('按摆位实景重绘',()=>{state.dispose();openRepaint(s,true)},true)
   if((!native||window.BuyunjuFiles)){
    add('保存当前视角',()=>{
     const lit=$('#litFrame')
     const source=lit&&!lit.hidden?lit:canvas
     if(source===canvas)draw()
     const link=document.createElement('a');link.href=source.toDataURL('image/jpeg',.96)
     link.download='卜运居-室内漫游.jpg';window.saveLink(link)
    })
    if(count)add('导出轮廓 GLB（含照片局部）',()=>exportModel(s,true))
   }
  }
  if(changed&&s.history.length)add('撤销移动',()=>{
   const last=s.history.pop(),old=last.rooms[last.active].r
   r.items.forEach(o=>{delete o.fine;delete o.optic;Object.assign(o,old.items.find(p=>p.id===o.id))})
   changed--
   if(occupied(pos.x,pos.y))pos=nearest(pos.x,pos.y)
   positionParts();controls();update();refreshPreview();note('已撤销上一步。')
  })
 }
 // Accumulate a finite window light and subpixel camera samples at the selected
 // viewpoint. Rendering is cancellable between samples, including on Android.
 async function renderStill(){
  if(rendering)return
  stop();draw();rays?.invalidate();rendering=true
  const stage=$('#walkStage'),layer=document.createElement('div'),progress=document.createElement('button')
  const back=document.createElement('button')
  layer.className='walkStill'
  progress.disabled=true;progress.textContent='准备渲染…'
  back.textContent='取消';layer.append(progress,back);stage.append(layer)
  const old=light.sun.position.clone(),pointer=engine.getPixelRatio(),still=cam.clone()
  const width=innerWidth<750?1280:1920,ratio=cam.aspect
  const W=Math.round(width*Math.min(1,ratio)),B=Math.round(width*Math.min(1,1/ratio))
  const out=makeCanvas(W,B),ctx=out.getContext('2d')
  let cancelled=false,complete=false
  function restore(){
   if(state!==s.extra)return
   light.sun.position.copy(old);engine.setPixelRatio(pointer)
   rendering=false;layer.remove();state.panel.classList.remove('makingStill');resize()
  }
  state.panel.classList.add('makingStill')
  back.onclick=()=>{cancelled=true;if(complete)restore()}
  try{
   if(state.batch?.pending){
    progress.textContent='等待 AI 墙面补全…'
    while(state.batch.pending&&state===s.extra&&!cancelled)await new Promise(resolve=>setTimeout(resolve,120))
   }
   if(state.buildSplats&&!cancelled&&state===s.extra){
    progress.textContent='等待高斯表面生成…'
    await state.buildSplats
    if(state.gpuTask)await state.gpuTask
   }
   if(state!==s.extra||cancelled)return
   engine.setPixelRatio(1);engine.setSize(W,B,false)
   const samples=innerWidth<750?6:10,spread=old.length()*.075
   for(let i=0;i<samples;i++){
    progress.textContent='精细渲染　'+(i+1)+' / '+samples
    await new Promise(resolve=>requestAnimationFrame(resolve))
    if(state!==s.extra||cancelled)return
    const phi=i*2.39996,dist=spread*Math.sqrt((i+.5)/samples)
    light.sun.position.set(old.x+Math.cos(phi)*dist,old.y+Math.sin(2*phi)*dist*.45,old.z+Math.sin(phi)*dist)
    still.setViewOffset(W,B,(i+.5)/samples-.5,((i+1)*.618034)%1-.5,W,B)
    state.gaussians?.prepare(light)
    light.draw(still,Number($('#walkGloss').value)/100)
    projection?.draw(still)
    ctx.globalAlpha=1/(i+1);ctx.drawImage(canvas,0,0)
   }
   if(rays?.ready()&&!cancelled&&state===s.extra){
    progress.textContent='正在追踪反射与间接光…'
    light.sun.position.copy(old)
    await rays.still(out)
   }
   if(cancelled||state!==s.extra)return
   complete=true;layer.prepend(out)
   back.textContent='继续漫游'
   progress.textContent=W+' × '+B+((native&&!window.BuyunjuFiles)?'　精细预览':'　保存效果图')
   if((!native||window.BuyunjuFiles)){
    progress.disabled=false;progress.onclick=()=>{
     const a=document.createElement('a');a.href=out.toDataURL('image/jpeg',.97)
     a.download='卜运居-精细渲染.jpg';window.saveLink(a)
    }
   }
  }catch(e){console.warn(e);note('渲染未完成，已保留实时视图。')}
  finally{if(!complete)restore()}
 }
 canvas.onpointerdown=e=>{
  if(drag)return
  canvas.setPointerCapture(e.pointerId)
  const at=cast(e)
  const hit=ray.intersectObjects(data.parts.map(p=>p.a),true).find(h=>h.object.visible&&h.object.name!=='contact')
  const physical=hit&&data.parts.find(p=>p.a===hit.object.parent)?.o
  const o=projection?.pick(ray,physical&&{o:physical,distance:hit.distance})||physical
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch,o,at,original:o&&{...o},moving:o&&selected===o&&!o.locked&&at,dirty:false}
 }
 canvas.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(!drag.dirty&&Math.hypot(dx,dy)<5)return
  drag.dirty=true
  if(drag.moving){
   const pt=cast(e)
   if(!pt)return
   const o=drag.original,next={...o,x:Math.round(o.x+pt.x-drag.at.x),y:Math.round(o.y+pt.z-drag.at.z)}
   if(change(next,drag.saved?null:clone(s.model)))drag.saved=true
  }else{
   yaw=drag.yaw-dx*.005;pitch=clamp(drag.pitch+dy*.005,-1.38,1.38);update()
  }
 }
 canvas.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return
  if(!drag.dirty){
   selected=drag.o||null
   const detail=hitDescription(selected)
   note(selected?'已选 '+catalog[selected.type][0]+' · '+detail+(selected.locked?' · 已锁定':' · 可拖动或微调。'):help)
  }
  const moved=drag.saved
  drag=null;controls();update();if(moved)refreshPreview()
 }
 canvas.onlostpointercapture=e=>{
  if(drag?.id!==e.pointerId)return
  const moved=drag.saved;drag=null
  if(moved){controls();refreshPreview()}
 }
 for(const input of state.panel.querySelectorAll('input'))input.oninput=update
 function hitDescription(o){
  const a=data.parts.find(p=>p.o===o)?.a,mesh=a?.getObjectByName('实拍轮廓')
  const surface=a?.getObjectByName('高斯表面')
  const links=mesh?.userData.matches
  return mesh?(mesh.userData.carved?mesh.userData.carved+' 面轮廓联合建形 · ':surface?'独立高斯表面 · ':'')+(links?links+' 个跨帧深度匹配 · ':'')+'背面来自'+mesh.userData.back:surface?'局部实拍纹理 · 示意外形':'示意外形'
 }
 const help='拖动环顾，按住箭头或用 WASD 行走。点小地图跳转，点家具调整。'
 note(help)
 $('#walkNote').textContent=(count?count+' 件采用照片轮廓与深度估形，其余使用示意模型。':'当前家具使用示意外形。')+
 (count?'其中 '+backs+' 件有反向取景，其他背面按材质估算。':'')+'边界、日照与反射为模拟。'+(walking&&s.model.real?'点家具可修正表面材质。透明、镜面和金属可用 2.5 工作站计算。':'')+(views.length>1?'本区共 '+views.length+' 个机位。':'')+
 (hasPhoto?'近机位可预览小幅平移。走拍深度完整时也可预览小角度旋转。':'')
 const observer=new ResizeObserver(resize)
 state.cleanup=()=>{
  rays?.dispose();state.stopGPU?.();if(s.station&&s.station===stationTicket)unlinkStation();state.cancelRefine?.()
  clearTimeout(pendingPreview)
  if(photoTask){photoTask.closed=true;photoTask.cancel?.();photoTask.release?.()}
  if(state.batch){state.batch.closed=true;state.batch.cancel?.();state.batch.release?.()}
  stop();cancelAnimationFrame(frame);observer.disconnect()
  window.removeEventListener('keydown',key);window.removeEventListener('keyup',key);window.removeEventListener('blur',stop);document.removeEventListener('visibilitychange',stop)
  optics.dispose();projection?.dispose();light.dispose();disposeInterior(scene);engine.dispose();engine.forceContextLoss()
  if(workshop===s){s.viewer.refresh();s.sync()}
 }
 observer.observe(canvas);controls();resize()
 if(walking&&s.model.real){
  state.buildSplats=buildGaussianScene(state,s,views,data,scene,engine,r,update)
  connectGPU(state,s,views,light,update)
 }
 if($('#wallState'))prepareWalls(state,views,r,data,scene,update)
}
