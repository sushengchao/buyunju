// ARCore's CPU camera faces -Z. Rectify its principal point and unequal focal
// lengths to the centred pinhole used by the renderer, including the depth map.
async function depthFrame(packet){
 const {w,h,center:[cx,cy],f:[fx,fy],position,rotation,time}=packet
 const raw=atob(packet.mm)
 if(raw.length!==192*192*2||![w,h,fx,fy].every(x=>x>0)||!position.concat(rotation,time).every(Number.isFinite))throw Error('depth')
 const image=new Image();image.src='data:image/jpeg;base64,'+packet.jpeg;await image.decode()
 const span=Math.min(cx,w-cx,Math.min(cy,h-cy)*w*fx/(h*fy))*2
 if(span<w*.65)throw Error('depth')
 const width=image.width,height=image.height,source=makeCanvas(width,height)
 const rw=span/w,rh=rw*fy/fx,x=cx/w-rw/2,y=cy/h-rh/2
 source.getContext('2d').drawImage(image,x*width,y*height,rw*width,rh*height,0,0,width,height)
 const data=new Float32Array(192**2)
 for(let j=0;j<data.length;j++){
  const k=2*(Math.floor(192*x+(j%192+.5)*rw)+192*Math.floor(192*y+((j/192|0)+.5)*rh))
  data[j]=(raw.charCodeAt(k)+256*raw.charCodeAt(k+1))*.001
 }
 return {source,time,videoFrame:true,fov:Math.atan(span/(2*fx))*360/Math.PI,features:videoFeatures(source),
  arDepth:{width:192,height:192,data},ar:{position,rotation},scale:1}
}
window.receiveDepthScan=async count=>{
 const token=++job,frames=[]
 try{
  if(count<3||count>48)throw Error('depth')
  modal('读取深度走拍','<p id="depthRead">正在对齐深度与相机画面…</p>'+btn('close','取消','button full'))
  for(let i=0;i<count;i++){
   if(job!==token||!$('#depthRead')||!popup.open)return
   $('#depthRead').textContent='正在对齐机位 '+(i+1)+' / '+count
   frames.push(await depthFrame(JSON.parse(QihengDepth.take(i))))
  }
  if(job===token&&popup.open&&$('#depthRead'))return processTour(frames)
 }catch{movieIntro();error('深度帧不完整，请重新拍摄或使用视频走拍。')}
 finally{QihengDepth.clear()}
}
function arTrajectory(shots){
 const first=shots[0],start=first.ar.position,floors=[]
 for(const [i,v] of shots.entries()){
  const p=v.ar.position,q=new THREE.Quaternion(...v.ar.rotation)
  if(Math.abs(q.length()-1)>.01||i&&v.time<=shots[i-1].time)throw Error('tracking')
  const e=new THREE.Euler().setFromQuaternion(q.normalize(),'YXZ')
  const origin=[p[0]-start[0],p[2]-start[2]]
  if(i&&Math.hypot(...p.map((x,k)=>x-shots[i-1].ar.position[k]))>1.6)throw Error('tracking')
  Object.assign(v,{origin,scale:1,yaw:wrapAngle(-e.y*180/Math.PI),pitch:e.x,roll:e.z,spatial:i>0})
  const {n,labels}=v.seg,level=[]
  for(let j=n/2|0;j<n;j+=5)for(let k=2;k<n;k+=5){
   if(![3,28].includes(labels[j*n+k]))continue
   const u=(k+.5)/n,t=(j+.5)/n,z=depthAt(v,u,t)
   if(!z)continue
   const y=sweepPoint(v,u,t,z)[1]
   if(y<-.45&&y>-2.5)level.push(y+p[1])
  }
  if(level.length>=10)floors.push(depthMedian(level))
 }
 const floor=depthMedian(floors)??start[1]-1.42
 for(const v of shots){
  v.eyeHeight=v.ar.position[1]-floor
  if(v.eyeHeight<.25||v.eyeHeight>2.85)throw Error('tracking')
 }
 const extent=Math.max(...shots.map(v=>Math.hypot(...v.origin)))
 first.captureNote='ARCore 米制深度 · '+(floors.length?'按可见地面估高。':'首帧高度暂按 1.42 米。')
 first.route={ar:true,spatial:shots.length-1,kept:shots.length,selected:shots.length,extent,links:0,bridges:0,
  closed:extent>1.6&&Math.hypot(...shots.at(-1).origin)<.4&&Math.abs(yawDelta(first.yaw,shots.at(-1).yaw))<24}
 return shots.length-1
}
// Fit partitions in a common gravity-aligned coordinate system. A door mark
// without a traversal, or a traversal without a repeated door, cannot split.
function roomPartitions(shots,box){
 const xy=shots.map(v=>turnFloor(...v.origin,rad(box.a)).map(x=>x*100))
 const doors=[]
 for(const [i,v] of shots.entries())for(const o of v.items){
  if(o.kind!=='door'||o.pct<45||o.bounds[3]<.23)continue
  const [l,t,w,h]=o.bounds,u=l+w/2
  const jamb=[]
  for(const a of [l-.01,l+.01,l+w-.01,l+w+.01])for(const y of [.25,.5,.75]){
   if(a<0||a>1)continue
   const d=depthAt(v,a,t+h*y)*v.scale
   if(d>.45&&d<5.5)jamb.push(d)
  }
  if(jamb.length<4)continue
  const d=jamb.sort((a,b)=>a-b)[Math.floor(jamb.length*.3)]
  const [x,,z]=sweepPoint(v,u,t+h/2,d*100,v.yaw+box.a)
  const span=w*v.source.width*d*100/focal(v)
  if(span<40||span>185)continue
  doors.push({i,p:[x+xy[i][0],z+xy[i][1]],axis:Math.abs(x)>Math.abs(z)?0:1,span})
 }
 const cuts=[]
 for(const d of doors){
  const a=d.axis,b=1-a
  const alike=doors.filter(q=>q.axis===a&&Math.abs(q.p[a]-d.p[a])<42&&Math.abs(q.p[b]-d.p[b])<48)
  if(new Set(alike.map(q=>q.i)).size<2)continue
  const p=[0,1].map(k=>Math.round(depthMedian(alike.map(q=>q.p[k]))))
  const width=Math.round(clamp(depthMedian(alike.map(q=>q.span)),75,115))
  if(cuts.some(c=>c.a===a&&Math.hypot(c.p[0]-p[0],c.p[1]-p[1])<80))continue
  const crossing=xy.some((q,i)=>{
   if(!i||shots[i].segmentStart)return false
   const r=xy[i-1],delta=q[a]-r[a]
   if(!delta||Math.hypot(q[0]-r[0],q[1]-r[1])>155)return false
   const f=(p[a]-r[a])/delta
   return f>=0&&f<=1&&Math.abs(r[b]+(q[b]-r[b])*f-p[b])<width/2+15
  })
  if(crossing)cuts.push({a,b,p,width,votes:alike.length})
 }
 const zones=[{lo:[Math.floor(box.l),Math.floor(box.t)],hi:[Math.ceil(box.l+box.w),Math.ceil(box.t+box.h)],frames:xy.map((_,i)=>i)}],links=[]
 for(const c of cuts.sort((u,v)=>v.votes-u.votes)){
  if(zones.length>=6)break
  const {a,b,p,width}=c
  const idx=zones.findIndex(z=>p[a]-z.lo[a]>=160&&z.hi[a]-p[a]>=160&&p[b]-z.lo[b]>width/2&&z.hi[b]-p[b]>width/2)
  if(idx<0)continue
  const z=zones[idx],low=z.frames.filter(i=>xy[i][a]<p[a]),high=z.frames.filter(i=>xy[i][a]>=p[a])
  if([low,high].some(g=>g.length<3||!g.some(i=>Math.abs(xy[i][a]-p[a])>90)))continue
  if(links.some(l=>l.a!==a&&Math.abs(p[a]-l.p[a])<l.width/2+8))continue
  const next={lo:z.lo.slice(),hi:z.hi.slice(),frames:high}
  next.lo[a]=z.hi[a]=p[a];z.frames=low
  zones.push(next);links.push(c)
 }
 if(zones.length<2)return
 zones.sort((u,v)=>u.frames[0]-v.frames[0])
 for(const [i,z] of zones.entries()){
  z.portals=[]
  for(const {a,b,p,width} of links){
   if(p[b]<z.lo[b]||p[b]>=z.hi[b])continue
   const high=z.hi[a]===p[a]
   if(!high&&z.lo[a]!==p[a])continue
   const dest=zones.findIndex(k=>k!==z&&(high?k.lo[a]:k.hi[a])===p[a]&&p[b]>=k.lo[b]&&p[b]<k.hi[b])
   if(dest<0)continue
   z.portals.push({dest,edge:[a?(high?2:0):(high?1:3),Math.round(p[b]-z.lo[b]-width/2),width]})
  }
  if(!z.portals.length)return
 }
 return zones
}
function stitchRooms(shots,connections,bounds){
 const zones=roomPartitions(shots,bounds)
 if(!zones)return
 const route=shots[0].route,rooms=[],groups=[]
 let missing=0
 for(const [index,z] of zones.entries()){
  const [l,t]=z.lo,w=z.hi[0]-l,h=z.hi[1]-t
  const views=z.frames.map((k,j)=>({...shots[k],segmentStart:j>0&&k!==z.frames[j-1]+1,roomIndex:index,
   route:j?undefined:{...route,kept:z.frames.length,selected:z.frames.length,closed:false,links:0,spatial:z.frames.filter(i=>shots[i].spatial).length}}))
  const sub=fuseTour(views,connections,{l,t,w,h,a:bounds.a,portals:z.portals})
  const r=sub.rooms[0].r
  r.name='房间 '+(index+1);rooms.push({x:l-Math.floor(bounds.l),y:t-Math.floor(bounds.t),r})
  missing+=sub.unplaced
  groups.push({model:sub,shots:views})
 }
 return {model:{kind:'tour',real:true,style:0,active:0,rooms,route,unplaced:missing,connections,
  note:(route.ar?'ARCore 深度':'视频估深')+' · 按穿过的门洞估计 '+rooms.length+' 个区域。选择房间查看本区机位，门洞和分界请复核。'},shots,groups}
}

// Portal links use global centimetres, while rendering is room-local.
function portalPoint(r,[side,start,width],inset){
 const u=start+width/2
 return [[u,inset],[r.w-inset,u],[u,r.h-inset],[inset,u]][side]
}
function residenceMap(s){
 const {rooms,active}=s.model,{w,h}=modelExtent(s.model)
 const tour=lastTour
 const panel=extraPanel(s,'全屋走拍路径',
  '<div class="scanAdvice"><b>'+rooms.length+' 个分区 · '+tour.shots.length+' 个机位</b><p>绿色轨迹按拍摄顺序连接。橙色短线为推测门洞，穿过门洞或点下方房间即可切换。</p></div>'+
  '<canvas id="homeMap" width="720" height="540" style="display:block;width:100%;max-width:740px;margin:auto"></canvas><div id="homeRooms" class="modelRow"></div>'+
  '<p class="sm">房间采用矩形近似，门洞位置与尺寸需要复核。机位之间的连线不代表可通行路线。</p>')
 const canvas=$('#homeMap'),g=canvas.getContext('2d'),scale=Math.min(640/w,460/h)
 const x0=(720-w*scale)/2,y0=(540-h*scale)/2
 g.translate(x0,y0);g.scale(scale,scale)
 const go=i=>{panel.dispose();modelAction('zone3',String(i))}
 for(const [i,{x,y,r}] of rooms.entries()){
  g.save();g.translate(x,y)
  g.fillStyle=active===i?'#e0ede2':'#f3f1e7';g.fillRect(0,0,r.w,r.h)
  g.lineWidth=3/scale;g.strokeStyle='#537865';g.strokeRect(0,0,r.w,r.h)
  for(const o of r.items){
   const b=box(o);g.fillStyle='#a7b9ac';g.fillRect(b.x,b.y,b.w,b.h)
  }
  g.restore()
  const button=document.createElement('button')
  button.className='button '+(i===active?'green':'pale')
  button.textContent=r.name+' · '+tour.groups[i].shots.length+' 帧 · '+r.items.length+' 件'
  button.onclick=()=>go(i);$('#homeRooms').append(button)
 }
 const points=[]
 for(const [i,{x,y,r}] of rooms.entries()){
  for(const {edge} of r.portals){
   const [a,b]=portalPoint(r,edge,0),d=edge[2]/2
   g.strokeStyle='#df9138';g.lineWidth=10/scale;g.beginPath()
   if(edge[0]%2){g.moveTo(x+a,y+b-d);g.lineTo(x+a,y+b+d)}
   else{g.moveTo(x+a-d,y+b);g.lineTo(x+a+d,y+b)}
   g.stroke()
  }
  for(const v of tour.groups[i].shots)points.push([x+v.eye[0],y+v.eye[1],v.time])
 }
 points.sort((a,b)=>a[2]-b[2])
 g.strokeStyle='#21835f';g.lineWidth=4/scale;g.beginPath()
 for(const [x,y] of points)g.lineTo(x,y)
 g.stroke()
 for(const [x,y] of points){g.beginPath();g.arc(x,y,6/scale,0,Math.PI*2);g.fillStyle='#156547';g.fill()}
 for(const {x,y,r} of rooms){
  g.fillStyle='#183e31';g.font='bold '+24/scale+'px sans-serif';g.fillText(r.name,x+12/scale,y+32/scale,r.w*.88)
 }
 canvas.onclick=e=>{
  const rect=canvas.getBoundingClientRect(),a=((e.clientX-rect.left)*720/rect.width-x0)/scale,b=((e.clientY-rect.top)*540/rect.height-y0)/scale
  const i=rooms.findIndex(({x,y,r})=>a>=x&&a<=x+r.w&&b>=y&&b<=y+r.h)
  if(i>=0)go(i)
 }
}

function activeTour(s=workshop){return lastTour?.groups?.[s?.model.active||0]||lastTour}
function assembleResidence(shots){
 const connections=alignViews(shots)
 const result=fuseTour(shots,connections,null,true)
 return result.groups?result:{model:result,shots}
}

