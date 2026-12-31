// Live heading is only a guide. The final coverage check uses registered views,
// semantic masks and measured depth, never the generated wall plates.
function headingGuide(s){
 const frames=s.frames
 if(!frames.length)return
 const mask=new Uint8Array(36)
 for(const v of frames){
  const yaw=v.sensorYaw??v.previewYaw??0
  for(let i=0;i<36;i++)if(Math.abs(yawDelta(i*10,yaw))<v.fov*.43)mask[i]=1
 }
 const yaw=frames.at(-1).sensorYaw??frames.at(-1).previewYaw??0
 let best=0,start=0,len=0
 for(let i=0;i<72;i++){
  len=mask[i%36]?0:len+1
  if(len>best){best=len;start=i-len+1}
 }
 const target=best?yawDelta((start+Math.floor((best-1)/2))*10,yaw):0
 const done=mask.reduce((a,b)=>a+b,0)
 return {mask,yaw,done,target}
}
function updateGuide(s){
 const guide=$('#movieCompass'),msg=$('#movieHint')
 if(!guide||!msg)return
 const q=headingGuide(s)
 if(!q)return
 const g=guide.getContext('2d')
 g.clearRect(0,0,160,160)
 for(let i=0;i<36;i++){
  const a=rad(i*10-q.yaw-90)
  g.beginPath();g.arc(80,80,63,a-.071,a+.071);g.lineWidth=11
  g.strokeStyle=q.mask[i]?'#85ebc7':'#eeb471';g.stroke()
 }
 g.fillStyle='#fff';g.beginPath();g.moveTo(80,29);g.lineTo(72,45);g.lineTo(88,45);g.fill()
 g.font='600 31px sans-serif';g.textAlign='center';g.fillText(q.done*10+'°',80,96)
 const hint=q.done===36?'已扫过一圈，请检查家具背面':(q.target>0?'右转':'左转')+'约 '+Math.round(Math.abs(q.target))+'° 方向仍需取景'
 msg.textContent=(s.supplement?s.supplement.hint+' · ':'')+hint+'。方向为估算，请缓慢移动。'
}
function coverageReport(tour){
 const {shots,model}=tour,r=model.rooms[0].r,tiles=new Uint8Array(32),floor=new Uint8Array(64)
 const observed=new Map(),tasks=[]
 const clampCell=x=>clamp(Math.floor(8*x),0,7)
 for(const [index,v] of shots.entries()){
  if(v.lostAfter)tasks.push({x:v.eye[0],z:v.eye[1],ref:index,title:'末段未定位 · '+Math.round(v.time)+' 秒后',
   hint:'从这个机位重新起步。镜头沿原行进方向放慢移动，让画面保留同一处纹理。'})
  const {n,labels}=v.seg
  const hits=new Uint16Array(32),ground=new Uint16Array(64)
  for(let j=3;j<n-3;j+=2)for(let i=3;i<n-3;i+=2){
   const label=labels[j*n+i]
   if(![0,3,8,14,28,58,82].includes(label))continue
   const u=(i+.5)/n,t=(j+.5)/n,d=depthAt(v,u,t)*100*v.scale
   if(!(d>15&&d<1400))continue
   const [dx,dy,dz]=sweepPoint(v,u,t,d,v.viewAngle),x=dx+v.eye[0],z=dz+v.eye[1]
   if(label===3||label===28){
    if(Math.abs(cameraHeight(v)+dy)<45&&x>=0&&x<=r.w&&z>=0&&z<=r.h)ground[clampCell(z/r.h)*8+clampCell(x/r.w)]++
    continue
   }
   const ds=[z,r.w-x,r.h-z,x].map(Math.abs),m=Math.min(...ds)
   if(m>clamp(.18*d,22,65)||cameraHeight(v)+dy<0||cameraHeight(v)+dy>(r.ceiling||270))continue
   const side=ds.indexOf(m)
   hits[8*side+clampCell(side%2?z/r.h:x/r.w)]++
  }
  for(let i=0;i<32;i++)if(hits[i]>=5)tiles[i]++
  for(let i=0;i<64;i++)if(ground[i]>=4)floor[i]++
  for(const o of v.items){
   if(!o.modelId||!o.pixels||!Number.isFinite(o.bearing))continue
   const [x,y,w,h]=o.bounds,whole=x>.01&&y>.01&&x+w<.99&&y+h<.99&&o.pct>=48&&o.pixels.length>=220
   if(!observed.has(o.modelId))observed.set(o.modelId,[])
   observed.get(o.modelId).push({o,v,index,whole,score:o.pixels.length*o.pct})
  }
 }
 const furniture=r.items.map((o,i)=>{
  const views=(observed.get(o.id)||[]).sort((a,b)=>Number(b.whole)-Number(a.whole)||b.score-a.score)
  const ref=views[0],seen=[false,false,false,false]
  for(const q of views){
   if(!q.whole)continue
   const delta=yawDelta(q.o.bearing,ref.o.bearing),dir=Math.round(wrapAngle(delta)/90)%4
   if(Math.abs(yawDelta(delta,90*dir))>38)continue
   if(dir&&Math.hypot(q.v.eye[0]-ref.v.eye[0],q.v.eye[1]-ref.v.eye[1])<32)continue
   seen[dir]=true
  }
  const b=box(o),x=b.x+b.w/2,z=b.y+b.h/2
  const key=catalog[o.type][0]+' '+(i+1)
  const gap=seen[0]?[2,1,3].find(k=>!seen[k]):0
  const angle=rad((ref?.o.bearing||0)+90*(gap??0))
  const span=(Math.abs(Math.sin(angle))*b.w+Math.abs(Math.cos(angle))*b.h)*.5+46
  const px=x-Math.sin(angle)*span,pz=z+Math.cos(angle)*span
  const tight=px<22||pz<22||px>r.w-22||pz>r.h-22||r.items.some(q=>{
   const a=box(q);return px>a.x-16&&px<a.x+a.w+16&&pz>a.y-16&&pz<a.y+a.h+16
  })
  if(gap!=null)tasks.push({x,z,obj:o.id,ref:ref?.index||0,title:key+' · '+['缺完整轮廓','缺左侧','缺反向视角','缺右侧'][gap],
   hint:gap===0?'把整件家具和落地边缘拍进画面':tight?'空间可能不足，请从可到达的侧后方斜拍，遮住的部分会估算':'从参考机位向'+['','左侧','另一面','右侧'][gap]+'绕拍，保持家具在画面内',seen})
  return {id:o.id,key,seen}
 })
 const names=['上方','右侧','下方','左侧']
 for(let wall=0;wall<4;wall++){
  const side=tiles.slice(8*wall,8*wall+8)
  let len=0,longest=0,start=0
  for(let i=0;i<8;i++){
   len=side[i]?0:len+1
   if(len>longest){longest=len;start=i-len+1}
  }
  if(!longest)continue
  const u=(start+longest/2)/8
  const x=wall%2?(wall===1?r.w:0):u*r.w,z=wall%2?u*r.h:(wall===2?r.h:0)
  const rank=shots.map((v,i)=>({i,delta:yawDelta(Math.atan2(x-v.eye[0],v.eye[1]-z)*180/Math.PI,v.viewAngle)}))
   .sort((a,b)=>Math.abs(a.delta)-Math.abs(b.delta))[0]
  const turn=Math.abs(rank.delta)<12?'沿墙横移':(rank.delta>0?'向右':'向左')+'缓转约 '+Math.round(Math.abs(rank.delta))+'°'
  tasks.push({x,z,wall,ref:rank.i,title:names[wall]+'墙面 · 缺 '+side.filter(a=>!a).length+' 段',hint:turn+'，让这段墙和墙脚同时入镜'})
 }
 const walls=tiles.filter(Boolean).length,faces=furniture.reduce((a,v)=>a+v.seen.filter(Boolean).length,0)
 const ground=floor.filter(Boolean).length
 if(ground<20){
  const ref=shots.findIndex(v=>v.seg.labels.some(l=>l===3))
  tasks.push({x:r.w/2,z:r.h/2,ref:Math.max(0,ref),title:'地面参照较少',hint:'从已有机位起步，镜头保持水平，拍进家具落地处和周围空地'})
 }
 return {tiles,floor,tasks,furniture,walls,faces,ground}
}
function coverageMap(canvas,tour,report,task){
 const r=tour.model.rooms[0].r,g=canvas.getContext('2d'),scale=Math.min(420/r.w,300/r.h)
 g.fillStyle='#f5f5ed';g.fillRect(0,0,480,360)
 g.save();g.translate(240-scale*r.w/2,180-scale*r.h/2);g.scale(scale,scale)
 for(let k=0;k<64;k++){
  g.fillStyle=report.floor[k]?'#cfe7d9':'#fcfbf6'
  g.fillRect(k%8*r.w/8,(k>>3)*r.h/8,r.w/8,r.h/8)
 }
 for(let k=0;k<32;k++){
  const side=k>>3,t=k%8,start=side%2?r.h:r.w
  g.fillStyle=report.tiles[k]?'#257058':'#df9240'
  const d=8/scale
  if(side%2)g.fillRect((side===1?r.w:0)-d/2,t*start/8,d,start/8-1/scale)
  else g.fillRect(t*start/8,(side===2?r.h:0)-d/2,start/8-1/scale,d)
 }
 for(const o of r.items){
  const b=box(o)
  g.fillStyle=o.id===task?.obj?'#dbac75':'#c1c9bd';g.fillRect(b.x,b.y,b.w,b.h)
 }
 g.strokeStyle='#417e6e';g.lineWidth=2/scale;g.beginPath()
 tour.shots.forEach((v,i)=>{if(!i||v.segmentStart)g.moveTo(...v.eye);else g.lineTo(...v.eye)})
 g.stroke()
 if(task){
  const [x,z]=tour.shots[task.ref].eye
  g.setLineDash([6/scale,5/scale]);g.strokeStyle='#974c1e';g.beginPath();g.moveTo(x,z);g.lineTo(task.x,task.z);g.stroke()
  for(const [a,b,c] of [[x,z,'#1b5948'],[task.x,task.z,'#d87826']]){
   g.fillStyle=c;g.beginPath();g.arc(a,b,9/scale,0,2*Math.PI);g.fill();g.strokeStyle='white';g.setLineDash([]);g.stroke()
  }
 }
 g.restore()
}

// Each recording has a separate sensor origin. Compare the first few usable
// views in camera coordinates, then lift a consistent match into the old map.
function mergeRescan(plan,fresh){
 const old=plan.tour.shots
 alignViews(fresh)
 const candidates=[]
 for(const [i,a] of old.entries())for(const b of fresh.slice(0,4)){
  const p=registerPair(a,{...b,sensorYaw:null})
  if(!p||p.hits<11||p.loss>.135)continue
  const rot=yawDelta(a.yaw+p.deg,b.yaw)
  const [dx,dz]=turnFloor(p.dx,p.dz,rad(a.yaw)),[bx,bz]=turnFloor(...b.origin,rad(rot))
  candidates.push({i,b,flat:p,rot,x:a.origin[0]+dx-bx,z:a.origin[1]+dz-bz,
   weight:p.hits/(1+p.loss*10)*(i===plan.ref?1.25:1),hits:p.hits})
 }
 const agree=(a,b)=>Math.abs(yawDelta(a.rot,b.rot))<12&&Math.hypot(a.x-b.x,a.z-b.z)<.55
 for(const a of candidates){
  const peers=candidates.filter(b=>agree(a,b))
  a.score=peers.reduce((s,b)=>s+b.weight,0)
  a.views=new Set(peers.map(q=>q.b)).size
 }
 candidates.sort((a,b)=>b.score-a.score||b.weight-a.weight)
 const best=candidates[0]
 if(!best||(best.views<2&&best.hits<32)||candidates.some(q=>!agree(q,best)&&q.score>best.score*.85))throw Error('overlap')
 const additions=[],target=trackPose(old[best.i],best.b,best.flat)
 if(!target)throw Error('overlap')
 const transform=anchorPose(best.b,target)
 for(const v of fresh){
  const {origin,yaw,pitch,roll,eyeHeight}=transform(v)
  if([...old,...additions].some(a=>Math.abs(yawDelta(a.yaw,yaw))<4&&Math.hypot(origin[0]-a.origin[0],origin[1]-a.origin[1],eyeHeight-(a.eyeHeight??1.42))<.06&&Math.hypot(pitch-(a.pitch||0),roll-(a.roll||0))<.07))continue
  additions.push({...v,origin,yaw,pitch,roll,eyeHeight,route:undefined,segmentStart:!additions.length})
 }
 if(!additions.length)throw Error('duplicate')
 if(additions.length+old.length>48)throw Error('capacity')
 const shots=old.map((v,i)=>({...v,lostAfter:i===best.i?false:v.lostAfter,items:fuseMasks(v),background:null,radiance:null,restoreStats:null,wallImage:null})).concat(additions)
 const route=old[0].route
 shots[0].route={...route,selected:route.selected+fresh[0].route.selected-(fresh.length-additions.length),
  spatial:shots.filter(v=>v.spatial).length,bridges:(route.bridges||0)+(fresh[0].route.bridges||0),links:(route.links||0)+(fresh[0].route.links||0),kept:shots.length,extent:Math.max(...shots.map(v=>Math.hypot(...v.origin,(v.eyeHeight??1.42)-1.42))),segments:(route.segments||1)+1}
 shots[0].captureNote='已合并 '+shots[0].route.segments+' 段走拍。'+(fresh[0].captureNote||'')
 const model=fuseTour(shots,shots.length-1+Number(route.closed)+shots[0].route.links)
 const tour={model,shots,prior:{...plan.tour,prior:null}}
 const q=tour.coverage=coverageReport(tour),prev=plan.tour.coverage
 tour.change='已合并 '+additions.length+' 个新机位，墙面 '+prev.walls+' → '+q.walls+' 段，地面 '+prev.ground+' → '+q.ground+' 格，家具取景 '+prev.faces+' → '+q.faces+' 面。已重新估算房间和家具。'
 return tour
}
function resumeRescan(plan){
 stopStationCamera()
 if(stationTicket)unlinkStation()
 lastTour=plan.tour
 enterWorkshop(lastTour.model,'tour')
 if(workshop)showCoverage(workshop)
}

function gapLabel(){
 const q=activeTour()?.coverage
 return q?.tasks.length?'补拍建议 · '+q.tasks.length:'检查覆盖'
}
function showCoverage(s){
 if(!lastTour||s.origin!=='tour')return
 const tour=activeTour(s),q=tour.coverage??=coverageReport(tour)
 const state=extraPanel(s,'走拍覆盖检查',
 '<div class="coverageStats"><b>墙面 '+q.walls+' / 32 段</b><b>地面 '+q.ground+' / 64 格</b><b>家具 '+q.faces+' / '+q.furniture.length*4+' 面</b></div>'+
 '<div class="coverGrid"><div><canvas width="480" height="360" id="coverMap"></canvas><p class="sm">深绿为已拍墙面，橙色为缺口，浅绿为可见地面。虚线指向补拍目标，不代表可通行路线。</p></div>'+
 '<div><b id="gapName"></b><canvas id="gapRef" width="480" height="270"></canvas><p id="gapHint"></p><div class="modelRow"><button id="gapStart" class="button green">从参考机位补拍</button>'+
 (tour.prior?'<button class="button pale" id="gapUndo">恢复补拍前模型</button>':'')+'</div></div></div><p class="sm" role="status" id="gapChange"></p><div id="gapList"></div>'+
 '<p class="sm">依据估算房间边界、深度和家具轮廓检查，家具以主取景面为基准。未观测区域可能被挡住。不要为补拍移动重物或进入狭小位置。</p>')
 let chosen
 function select(i){
  const t=chosen=q.tasks[i]||{ref:0,hint:'可选择其他位置补拍细节。',title:'没有明显缺口'}
  coverageMap($('#coverMap'),tour,q,q.tasks[i])
  $('#gapName').textContent=t.title+'　·　参考机位 '+(t.ref+1)
  $('#gapHint').textContent=t.hint
  const v=tour.shots[t.ref],p=$('#gapRef'),ctx=p.getContext('2d')
  p.height=Math.min(440,Math.round(p.width*v.source.height/v.source.width))
  ctx.drawImage(v.source,0,0,p.width,p.height)
  const item=t.obj&&v.items.find(o=>o.modelId===t.obj)
  if(item){
   const [x,y,w,h]=item.bounds
   ctx.strokeStyle='#ffd17b';ctx.lineWidth=4;ctx.strokeRect(x*p.width,y*p.height,w*p.width,h*p.height)
  }
  for(const [k,b] of Array.from($('#gapList').children).entries())b.setAttribute('aria-pressed',String(k===i))
 }
 q.tasks.forEach((t,i)=>{
  const b=document.createElement('button')
  b.textContent=t.title;b.onclick=()=>select(i);$('#gapList').append(b)
 })
 select(0)
 $('#gapChange').textContent=tour.change||'先拍到参考画面，再缓慢转向缺口。合并将按原摆位重建，可恢复上次方案。'
 if(lastTour.groups||tour.model.route.ar){
  $('#gapStart').hidden=true
  $('#gapChange').textContent='本页只检查当前房间。深度或全屋扫描请重新连续走拍，避免混用不同的定位坐标。'
  return
 }
 if($('#gapUndo'))$('#gapUndo').onclick=()=>{stopWorkshop();lastTour=tour.prior;enterWorkshop(lastTour.model,'tour');showCoverage(workshop)}
 $('#gapStart').onclick=()=>{
  if(s.extra!==state)return
  stopWorkshop()
  movieIntro({tour,ref:chosen.ref,hint:chosen.hint})
 }
}
