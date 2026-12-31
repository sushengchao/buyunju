const markArea=([,,w,h])=>w*h
function hitArea([x,y,w,h],[a,b,c,d]){
 return Math.max(0,Math.min(x+w,a+c)-Math.max(x,a))*Math.max(0,Math.min(y+h,b+d)-Math.max(y,b))
}
function locationOf([x,y,w,h]){
 const col=x+w/2<.36?0:x+w/2>.64?2:1,row=y+h/2<.36?0:y+h/2>.64?2:1
 return ['左上','上方','右上','左侧','中部','右侧','左下','下方','右下'][row*3+col]
}
function spatialText(v,o){
 const [x,y,w,h]=o.bounds
 const nearby=v.items.filter(q=>q!==o&&inZone(q,o.zone)).map(q=>{
  const [a,b,c,d]=q.bounds
  const dx=x+w/2-a-c/2,dy=y+h/2-b-d/2
  const gap=Math.hypot(Math.max(0,Math.abs(dx)-(w+c)/2),Math.max(0,Math.abs(dy)-(h+d)/2))
  const dir=Math.abs(dx)>Math.abs(dy)?dx>0?'右侧':'左侧':dy>0?'下方':'上方'
  return {gap,text:'在 '+(v.items.indexOf(q)+1)+' 号'+markName(q)+dir}
 }).sort((a,b)=>a.gap-b.gap)[0]
 return '图中'+locationOf(o.bounds)+(nearby?'，'+nearby.text:'')
}
function keepClear(v,o){
 const [x,y,w,h]=o.bounds
 if(v.photo)return o.kind==='door'?[x-.012,y+h*.60,w+.024,h*.4+.11]:[x,y+h*.42,w,h*.58+.028]
 const z=v.zones[o.zone],[l,t,a,b]=z,[s,u,len]=edgeOf(o,z)
 const sw=s%2?b:a,ratio=v.source.width/v.source.height
 const d=o.kind==='door'?Math.min(len*sw*(s%2?1/ratio:ratio),.38*(s%2?a:b)):.095*(s%2?a:b)
 return [[l+u*a,t,len*a,d],[l+a-d,t+u*b,d,len*b],[l+u*a,t+b-d,len*a,d],[l,t+u*b,d,len*b]][s]
}
function examine(v){
 const {items,photo}=v,openings=items.filter(fixedMark),notes=[],targets=new Map()
 const focus=[.36,.62,.28,.38]
 for(const obj of items){
  if(fixedMark(obj)||obj.kind==='unknown')continue
  const [x,y,w,h]=obj.bounds
  const peers=openings.map(q=>inZone(q,obj.zone)).filter(Boolean)
  const front=peers.find(q=>q.kind==='door'&&hitArea(obj.bounds,keepClear(v,q))>.055*Math.min(markArea(keepClear(v,q)),w*h))
  const windowEdge=peers.find(q=>q.kind==='win'&&hitArea(obj.bounds,keepClear(v,q))>.09*Math.min(markArea(keepClear(v,q)),w*h))
  const central=photo&&hitArea(obj.bounds,focus)>.15*markArea(focus)&&['chair','plant','table','bench'].includes(obj.kind)
  let anchor=front,level=0,title='',why=''
  if(front){
   title=photo?'与门口在画面中重叠':'进入开门预留区'
   why=photo?'可能只是前后遮挡。从入口走一遍，确认是否需要绕行。':'按门宽向室内留出一块区域。若门向内开，先检查门扇能否完全打开。'
  }else if(windowEdge){
   level=1;anchor=windowEdge;title=photo?'靠近窗户下沿':'紧邻窗边'
   why='试着拉合窗帘、打开窗扇，确认能否顺手操作。'
  }else if(!photo&&obj.kind==='bed'&&(anchor=peers.find(q=>{
   if(q.kind!=='door')return false
   const [a,b,c,d]=q.bounds
   return edgeOf(q,v.zones[q.zone])[0]%2?y<b+d&&y+h>b:x<a+c&&x+w>a
  }))){
   level=2;title='与门口视线相对';why='如果在意私密性，可让床位错开门口的直视范围。'
  }else if(central){
   level=3;title='占据画面中下方';why='如果这里是常走的路线，试着向侧面挪，给中间留出空位。'
  }else continue
  notes.push({obj,anchor:anchor?.ref||anchor,level,title:markName(obj)+title,why})
 }
 notes.sort((a,b)=>a.level-b.level)
 for(const note of notes){
  const {obj,level}=note,[x,y,w,h]=obj.bounds,[l,t,a,b]=v.zones[obj.zone]
  const peers=items.map(q=>inZone(q,obj.zone)).filter(q=>q&&q!==obj)
  let best=Infinity,move=null
  // A photo has no metric depth. Try lateral moves only and require visible supporting floor.
  if(photo&&(['cabinet','shelf','mirror','bed'].includes(obj.kind)||w>.53||h>.68))continue
  const around=photo?0:22
  for(let i=-24;i<=24;i++)for(let j=-around;j<=around;j++){
   const X=clamp(x+i*a/36,l,l+a-w),Y=clamp(y+j*b/36,t,t+b-h)
   const dist=Math.hypot((X-x)/a,(Y-y)/b),dest=[X,Y,w,h]
   if(dist<.046||dist>best||photo&&dist>.36)continue
   if(level===3&&hitArea(dest,focus)>.5*hitArea(obj.bounds,focus))continue
   if(!photo&&obj.kind==='bed'&&peers.some(q=>{
    if(q.kind!=='door')return false
    const [u,s,r,d]=q.bounds
    const vertical=edgeOf(q,v.zones[obj.zone])[0]%2
    const old=vertical?y<s+d&&y+h>s:x<u+r&&x+w>u
    return (level===2||!old)&&(vertical?Y<s+d&&Y+h>s:X<u+r&&X+w>u)
   }))continue
   if(peers.some(q=>{
    const box=targets.get(q)||q.bounds
    if(fixedMark(q))return hitArea(dest,keepClear(v,q))>1e-7
    const overlap=hitArea(dest,box)
    return overlap>1e-7&&(!photo||overlap>Math.min(hitArea(obj.bounds,box),.24*markArea(box),.27*w*h)+1e-7)
   }))continue
   if(photo&&v.seg){
    const {n,labels}=v.seg
    let floor=0,blocked=0
    for(let k=0;k<11;k++){
     const u=X+w*(k+.5)/11,vv=Math.min(.999,Y+h+.012)
     const id=labels[Math.floor(vv*n)*n+Math.floor(u*n)]
     if([3,28].includes(id))floor++
     if([12,14,58].includes(id))blocked++
    }
    if(floor<3||blocked)continue
   }
   const cost=dist+(level===3?hitArea(dest,focus)*1.6:0)
   if(cost<best){best=cost;move=dest}
  }
  if(move){
   targets.set(obj,move);note.to=move
   const dx=move[0]-x,dy=move[1]-y
   note.direction='向'+(dy<-.001?'上':dy>.001?'下':'')+(dx<-.001?'左':dx>.001?'右':'')+'试移'
  }
 }
 v.notes=notes
}
function makeCanvas(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c
}
// Interpolate from nearby visible boundary pixels for the vacated silhouette. This only
// illustrates a move; occluded scenery and true depth cannot be reconstructed from one view.
function relocate(v,c,note){
 const {obj,to}=note,{width:W,height:H}=c,[x,y,w,h]=obj.bounds
 const l=Math.floor(x*W),t=Math.floor(y*H),a=Math.min(W-l,Math.ceil(w*W)),b=Math.min(H-t,Math.ceil(h*H))
 const ctx=c.getContext('2d'),cut=makeCanvas(a,b),g=cut.getContext('2d')
 g.drawImage(v.source,-l,-t)
 if(v.photo&&obj.pixels){
  const n=v.seg.n,mask=makeCanvas(n,n),m=mask.getContext('2d')
  m.fillStyle='white'
  for(const p of obj.pixels)m.fillRect(p%n,p/n|0,1,1)
  g.globalCompositeOperation='destination-in'
  g.drawImage(mask,-l,-t,W,H)
  // A multiscale colour fill avoids streaks. Only pixels under the expanded mask change.
  const pad=Math.max(10,Math.round(Math.max(W,H)/80))
  const patch=makeCanvas(a+pad*2,b+pad*2),k=patch.getContext('2d')
  k.drawImage(c,pad-l,pad-t)
  k.globalCompositeOperation='destination-out'
  const delta=Math.max(2,Math.round(pad*.52))
  for(const dx of [-delta,0,delta])for(const dy of [-delta,0,delta])k.drawImage(mask,pad-l+dx,pad-t+dy,W,H)
  const levels=[patch]
  while(levels[levels.length-1].width>2||levels[levels.length-1].height>2){
   const last=levels[levels.length-1],next=makeCanvas(Math.ceil(last.width/2),Math.ceil(last.height/2))
   next.getContext('2d').drawImage(last,0,0,next.width,next.height);levels.push(next)
  }
  for(let i=levels.length-1;i>0;i--){
   const level=levels[i-1],layer=level.getContext('2d')
   layer.globalCompositeOperation='destination-over'
   layer.drawImage(levels[i],0,0,level.width,level.height)
   // A second pass covers partially transparent samples near the silhouette.
   layer.drawImage(levels[i],0,0,level.width,level.height)
  }
  ctx.drawImage(patch,l-pad,t-pad)
 }else{
  ctx.fillStyle=v.photo?'#fcf5e6a6':'#fff';ctx.fillRect(l,t,a,b)
  if(v.photo)ctx.globalAlpha=.75
 }
 ctx.drawImage(cut,Math.round(to[0]*W),Math.round(to[1]*H));ctx.globalAlpha=1
}
function reviewCanvas(v,after,selected=-1){
 const W=v.source.width,H=v.source.height,c=makeCanvas(W,H),g=c.getContext('2d',{willReadFrequently:true}),u=Math.max(3,Math.max(W,H)/37)
 g.drawImage(v.source,0,0)
 if(after)for(const n of v.notes)if(n.to)relocate(v,c,n)
 const rect=([x,y,w,h])=>[x*W,y*H,w*W,h*H]
 const outline=(coords,color,dashed=false)=>{
  g.setLineDash(dashed?[u*.3,u*.2]:[]);g.lineWidth=u*.105
  g.fillStyle=color+'15';g.strokeStyle=color
  g.fillRect(...rect(coords));g.strokeRect(...rect(coords));g.setLineDash([])
 }
 if(!v.photo)for(const z of v.zones)outline(z,'#467366',true)
 for(const o of v.items)if(fixedMark(o)){
  outline(keepClear(v,o),'#3685a0',true)
  if(o.shared!=null)outline(keepClear(v,inZone(o,o.shared)),'#3685a0',true)
 }
 const tags=[]
 for(const [i,o] of v.items.entries()){
  const n=v.notes.find(n=>n.obj===o),moved=after&&n?.to,bounds=moved||o.bounds
  const color=i===selected?'#7544bd':moved?'#127053':n?'#bf4d24':fixedMark(o)?'#175e83':'#276251'
  if(moved){
   outline(o.bounds,'#ac7855',true)
   const [x,y,w,h]=rect(o.bounds),[a,b]=rect(moved)
   g.save();g.translate(x+w/2,y+h/2);g.rotate(Math.atan2(b-y,a-x))
   const d=Math.hypot(b-y,a-x)
   g.beginPath();g.moveTo(0,0);g.lineTo(d,0);g.lineTo(d-u*.55,-u*.33);g.moveTo(d,0);g.lineTo(d-u*.55,u*.33)
   for(const [stroke,k] of [['white',.31],[color,.17]]){g.strokeStyle=stroke;g.lineWidth=u*k;g.stroke()}
   g.restore()
  }
  outline(bounds,color)
  const [x,y,w,h]=rect(bounds)
  const tag=String(i+1)+(fixedMark(o)?markName(o):''),tw=u*(.7+tag.length*.67),th=u*1.32
  let best=Infinity,label
  for(const dy of [0,-th,h-th,h,th,-2*th])for(const dx of [0,w-tw,w/2-tw/2]){
   const r=[clamp(x+dx,0,W-tw),clamp(y+dy,0,H-th),tw,th]
   const score=tags.reduce((s,q)=>s+hitArea(q.r,r),0)
   if(score<best){best=score;label=r}
  }
  tags.push({r:label,tag,color})
 }
 for(const {r:[x,y,w,h],tag,color} of tags){
  g.fillStyle=color;g.fillRect(x,y,w,h);g.fillStyle='#fff';g.font='bold '+u*.91+'px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(tag,x+w/2,y+h*.53)
 }
 return c
}
