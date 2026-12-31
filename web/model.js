// Rooms and their furniture use the same centimetre convention as the plan editor.
// y on a drawing maps to z in the scene. Camera-facing furniture has rotation 0.
const modelHeights={bed:95,sofa:86,desk:76,chair:90,cabinet:205,night:53,plant:110,mirror:168,table:46,shelf:180,bench:46}
function modelOpenings(r){
 return ['door','win'].filter(k=>!r.unseen?.includes(k)).map(k=>[k,r[k]]).concat((r.portals||[]).slice(1).map(p=>['door',p.edge]))
}
function canStand(r,o){
 return fits(r,o)&&modelOpenings(r).every(([k,e])=>!intersect(box(o),wallBox(r,e,k==='door'?e[2]:['shelf','cabinet'].includes(o.type)?24:1)))
}
function placeNearest(r,o,x,y){
 const b=box(o),mx=r.w-b.w,my=r.h-b.h
 if(mx<0||my<0)return false
 const start={...o,x:clamp(Math.round(x),0,mx),y:clamp(Math.round(y),0,my)}
 if(canStand(r,start)){r.items.push(start);return true}
 let best=null,dist=Infinity
 for(let j=0;j<=my+9;j+=10)for(let i=0;i<=mx+9;i+=10){
  const p=Math.min(i,mx),q=Math.min(j,my),delta=(p-x)**2+(q-y)**2
  if(delta<dist&&canStand(r,{...o,x:p,y:q})){best={...o,x:p,y:q};dist=delta}
 }
 if(!best)return false
 r.items.push(best);return true
}
function groundExtent(v){
 if(!v.seg||!v.depth)return null
 const {n,labels}=v.seg,zs=[],xs=[]
 for(let j=Math.floor(n*.36);j<n;j+=3)for(let i=1;i<n;i+=3){
  if(![3,28].includes(labels[j*n+i]))continue
  const pt=spacePoint(v,[(i+.5)/n,(j+.5)/n])
  if(pt){xs.push(pt[0]*100*(v.scale||1));zs.push(pt[2]*100*(v.scale||1))}
 }
 if(zs.length<40)return null
 xs.sort((a,b)=>a-b);zs.sort((a,b)=>a-b)
 const q=(arr,f)=>arr[Math.floor((arr.length-1)*f)]
 return {left:q(xs,.055)-43,right:q(xs,.945)+43,far:q(zs,.90)+50,near:Math.max(0,q(zs,.04)-75)}
}
function photoModel(v){
 const r=template(4),scale=v.scale||1,stage=currentStage(v)
 const detected=v.items.filter(o=>catalog[o.kind])
 const entries=detected.map(o=>{
  const info=measureInfo(v,o),[x,y,w,h]=o.bounds
  const z=info.z*scale
  const obj=makeObj(o.kind)
  obj.finish=sampleFinish(v,o);o.modelId=obj.id
  if(z&&!([x,y].some(n=>n<.008)||x+w>.992||y+h>.992)){
   const estimated=info.width*scale*100
   obj.w=Math.round(clamp(estimated,obj.w*.68,obj.w*1.4))
   obj.elevation=Math.round(clamp(h*v.source.height*z*100/focal(v),modelHeights[o.kind]*.65,modelHeights[o.kind]*1.35))
  }
  return {o,obj,z,x:x+w/2,bottom:y+h,side:z?(x+w/2-.5)*v.source.width*z*100/focal(v):null}
 })
 const ground=groundExtent(v)
 const size=entries.reduce((n,e)=>n+e.obj.w*e.obj.h,0)
 r.w=clamp(Math.round(Math.max(370,Math.sqrt(size*3.5),ground?ground.right-ground.left:500)/10)*10,320,1050)
 r.h=clamp(Math.round(Math.max(310,Math.sqrt(size*2.6),ground?ground.far-ground.near:410)/10)*10,300,1050)
 r.name=entries.some(e=>e.obj.type==='bed')?'照片卧室':entries.some(e=>e.obj.type==='sofa')?'照片客厅':'照片空间'
 r.unseen=[]
 for(const k of ['door','win']){
  const o=v.items.find(a=>a.kind===k)
  if(!o){r.unseen.push(k);continue}
  const [x,y,w,h]=o.bounds,cx=x+w/2
  const side=cx<.13?3:cx>.87?1:0,len=side?r.h:r.w
  const width=clamp(Math.round(w*r.w),k==='door'?72:80,k==='door'?115:220)
  const start=clamp(Math.round(len*(side?(y+h)*.7:cx)-width/2),0,len-width)
  r[k]=[side,start,width]
 }
 if(!r.unseen.length&&intersect(wallBox(r,r.door,1),wallBox(r,r.win,1)))r.unseen.push('win')
 for(const e of entries.sort((a,b)=>b.obj.w*b.obj.h-a.obj.w*a.obj.h)){
  const {obj,side,z,x,bottom}=e
  const cx=side===null||!ground?x*r.w:r.w/2+side-(ground.left+ground.right)/2
  const cy=z&&ground?r.h-(z*100-ground.near)-obj.h*.22:r.h*clamp((bottom-.3)/.72,.13,.91)
  placeNearest(r,obj,cx-obj.w/2,cy-obj.h/2)
 }
 shellFinishes(r,[v])
 const m={kind:'photo',real:!!v.seg,style:0,active:0,rooms:[{x:0,y:0,r}],unplaced:entries.length-r.items.length,
  note:(ground?'按可见地面深度估算':'按画面比例与常见尺寸估算')+'，房间边界、进深、家具朝向及外形为推测。'+(r.unseen.length?'未画出无法确认的'+r.unseen.map(k=>k==='door'?'门':'窗').join('和')+'。':'')}
 if(stage?.to){
  const e=entries.find(q=>q.o===stage.obj),target=r.items.find(o=>o.id===e?.obj.id)
  if(target){
   const trial=clone(r)
   trial.items=trial.items.filter(o=>o.id!==target.id)
   if(placeNearest(trial,target,target.x+stage.dx*r.w,target.y+stage.dy*r.h))m.proposal=trial
  }
 }
 return m
}
function modelFromPlan(f,activeRoom){
 const mm=f.mm||420/Math.max(...f.zones.map(z=>z.w))
 const rooms=f.zones.map((z,i)=>{
  const saved=i===f.active&&activeRoom?roomOnly(activeRoom):z.layout
  const r=saved?clone(saved):template(4)
  if(!saved){
   r.name=z.name
   r.w=clamp(Math.round(z.cw||mm*z.w),80,1500);r.h=clamp(Math.round(z.ch||mm*z.h),80,1500)
   const marks=z.marks||[]
   r.unseen=['door','win'].filter(k=>!marks.some(o=>o.kind===k))
   projectZone(r,{...z,marks},f)
  }
  return {x:Math.round(z.x*mm),y:Math.round(z.y*mm),r}
 })
 return {kind:'floor',style:activeRoom?.interior||0,active:f.active||0,rooms,note:(f.mm?'按照已录入的尺寸':'按图纸比例估算，最大房间暂按宽 4.2 m')+'。仅显示已分区的空间，未识别的门窗留空。'}
}
function modelFromReview(v){
 if(v.photo)return photoModel(v)
 const f=clone(v.plan)
 f.zones.forEach((z,i)=>{
  z.marks=v.items.map(o=>inZone(o,i)).filter(Boolean).map(markData)
  if(z.marks.some(o=>o.kind==='bed'))z.name='卧室 '+(i+1)
  else if(z.marks.some(o=>o.kind==='sofa'))z.name='客厅 '+(i+1)
 })
 return modelFromPlan(f)
}
function currentModel(){
 return room.floor?modelFromPlan(room.floor,room):{kind:'draft',active:0,style:room.interior||0,rooms:[{x:0,y:0,r:roomOnly(room)}],note:'按平面布局建模。家具高度和外形为示意。'}
}
function modelExtent(m){
 const x=Math.min(...m.rooms.map(z=>z.x)),y=Math.min(...m.rooms.map(z=>z.y))
 return {x,y,w:Math.max(...m.rooms.map(z=>z.x+z.r.w))-x,h:Math.max(...m.rooms.map(z=>z.y+z.r.h))-y}
}
function groupMove(r,ids,dx,dy){
 const moved=r.items.filter(o=>ids.includes(o.id))
 if(!moved.length||moved.some(o=>o.locked))return false
 const others={...r,items:r.items.filter(o=>!ids.includes(o.id))}
 const next=moved.map(o=>({...o,x:o.x+dx,y:o.y+dy}))
 if(!next.every(o=>fits(others,o)))return false
 moved.forEach((o,i)=>Object.assign(o,next[i]))
 return true
}
// Keep several partially laid-out arrangements so that paired items can move together.
function jointArrange(room,mode){
 const r=clone(room),fixed=r.items.filter(o=>o.locked),movable=r.items.filter(o=>!o.locked)
 const rank={bed:1,sofa:1,cabinet:2,desk:2,shelf:3,table:4,chair:5,night:5}
 movable.sort((a,b)=>(rank[a.type]||6)-(rank[b.type]||6)||b.w*b.h-a.w*a.h)
 let beam=[{items:fixed,loss:0}]
 for(const o of movable){
  const next=[]
  for(const state of beam){
   const filled={...r,items:state.items},options=[]
   for(let turn=0;turn<4;turn++){
    if(turn&&['plant','night'].includes(o.type))continue
    const obj={...o,r:(o.r+turn)%4},b=box(obj),mx=r.w-b.w,my=r.h-b.h
    if(mx<0||my<0)continue
    const axis=(max,start)=>Array.from(new Set([clamp(start,0,max),0,max,Math.round(max/2),...Array.from({length:8},(_,j)=>Math.round(max*(j+1)/9))]))
    for(const x of axis(mx,o.x))for(const y of axis(my,o.y)){
     obj.x=x;obj.y=y
     if(!canStand(filled,obj))continue
     const a=box(obj),cx=x+a.w/2,cy=y+a.h/2,dist=Math.hypot(x-o.x,y-o.y)
     const gap=wallGap(r,a,obj.r),center=Math.hypot(cx/r.w-.5,cy/r.h-.5)
     let loss=state.loss+dist*(mode===1?.11:.04)+(turn?6:0)
     if(['bed','sofa','shelf','cabinet','desk','mirror'].includes(o.type)){
      loss+=gap*.9
      if(!r.unseen?.includes('win')&&intersect(a,wallBox(r,r.win,12))&&o.type!=='desk')loss+=100
     }
     if(mode===1)loss+=Math.max(0,.4-center)*210
     else if(o.type==='desk'&&!r.unseen?.includes('win'))loss+=wallGap(r,a,r.win[0])*.32
     const peer=state.items.find(p=>p.type===({chair:'desk',table:'sofa',night:'bed'})[o.type])
     if(peer){
      const u=box(peer),dx=cx-u.x-u.w/2,dy=cy-u.y-u.h/2
      const forward=[dy,-dx,-dy,dx][peer.r],lateral=Math.abs([dx,dy,dx,dy][peer.r])
      const reach=(peer.r%2?a.w:a.h)/2+peer.h/2+(mode===1?25:50)
      loss+=o.type==='night'?Math.abs(lateral-(peer.w+obj.w)/2-7)+Math.abs(forward+peer.h*.32):
       (Math.abs(forward-reach)+lateral)*(mode===1?.34:1.2)
     }
     if(mode===2&&!peer)loss+=Math.abs(center-.32)*80
     options.push({item:{...obj},loss})
    }
   }
   for(const cand of options.sort((a,b)=>a.loss-b.loss).slice(0,5))next.push({items:state.items.concat(cand.item),loss:cand.loss})
  }
  if(!next.length)return null
  beam=next.sort((a,b)=>a.loss-b.loss).slice(0,6)
 }
 r.items=room.items.map(o=>beam[0].items.find(p=>p.id===o.id))
 return r
}
