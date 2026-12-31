// Joint image preview
function localPlacement(v,obj,dx,dy=0,ratio=1){
 const [x,y,w,h]=obj.bounds
 return {obj,dx,dy,ratio,to:[x+dx+w*(1-ratio)/2,y+h+dy-h*ratio,w*ratio,h*ratio]}
}
function validPlacement(v,moves,projected=false){
 const {labels,n}=v.seg
 let support=0
 for(const {obj,to} of moves){
  const [x,y,w,h]=to
  if(x<.009||y<.01||x+w>.991||y+h>.993)return -1
  // Hand-edited moves have already passed the floor-plan collision check.
  // Screen overlap is expected when a piece passes in front of another.
  if(projected){support++;continue}
  for(const q of v.items){
   if(moves.some(a=>a.obj===q))continue
   const bounds=fixedMark(q)?keepClear(v,q):q.bounds
   const previous=hitArea(obj.bounds,bounds)
   // A projected window can already sit behind a seat. Keep its projected
   // obstruction stable to within one segmentation cell along the boundary.
   const tolerance=q.kind==='win'&&previous>0?(w+h)/n:fixedMark(q)?1e-6:.05*markArea(to)
   if(hitArea(to,bounds)>previous+tolerance)return -1
  }
  let feet=0
  for(let i=0;i<16;i++){
   const a=x+(i+.5)*w/16,b=Math.min(.999,y+h+.012)
   const label=labels[Math.floor(b*n)*n+Math.floor(a*n)]
   if([3,28].includes(label)||moves.some(q=>{const [u,t,l,d]=q.obj.bounds;return a>=u&&a<=u+l&&b>=t&&b<=t+d}))feet++
  }
  if(feet<4)return -1
  support+=feet/16
 }
 for(let i=0;i<moves.length;i++)for(const a of moves.slice(0,i)){
  const b=moves[i]
  if(!projected&&hitArea(a.to,b.to)>hitArea(a.obj.bounds,b.obj.bounds)*1.2+.001)return -1
 }
 return support/moves.length
}
function eligibleObjects(v,s){
 return v.items.filter(o=>{
  const [x,y,w,h]=o.bounds
  return o.pixels&&catalog[o.kind]&&x>.006&&x+w<.994&&y>.006&&y+h<.994&&w<.68&&h<.78&&
   !(o.kind==='bench'&&v.items.some(q=>['sofa','chair'].includes(q.kind)&&hitArea(o.bounds,q.bounds)>.48*w*h))&&
   !s.model.rooms[s.model.active||0].r.items.find(p=>p.id===o.modelId)?.locked
 }).slice(0,8)
}
function autoMoves(v,s){
 const candidates=eligibleObjects(v,s).filter(o=>!['cabinet','shelf','mirror'].includes(o.kind)&&
  o.pct>=45&&o.pixels.length>v.seg.n**2*.009&&o.bounds[1]+o.bounds[3]>.56&&
  o.pixels.length>markArea(o.bounds)*v.seg.n**2*.36)
 let best
 function tryGroup(group){
  // Shift touching silhouettes together so an occluded piece stays covered.
  for(let k=-12;k<=12;k++){
   const dx=k*.025
   if(Math.abs(k)<3)continue
   const moves=group.map(o=>localPlacement(v,o,dx))
   const quality=validPlacement(v,moves)
   if(quality<0)continue
   const center=[.37,.63,.26,.37]
   const relief=moves.reduce((sum,m)=>sum+hitArea(m.obj.bounds,center)-hitArea(m.to,center),0)
   const score=group.length*.3+quality*.55+relief*3-Math.abs(Math.abs(dx)-.15)*1.5+
    group.reduce((a,o)=>a+(o.pct-60)/65+Math.min(.15,markArea(o.bounds)),0)
   if(!best||score>best.score)best={moves,score}
  }
 }
 for(let i=0;i<candidates.length;i++)for(let j=0;j<i;j++){
  const pair=[candidates[i],candidates[j]]
  tryGroup(pair)
  for(let k=0;k<j;k++)tryGroup(pair.concat(candidates[k]))
 }
 if(!best)for(let i=0;i<candidates.length;i++)for(let j=0;j<i;j++){
  const pair=[candidates[i],candidates[j]]
  if(hitArea(...pair.map(o=>o.bounds))>0)continue
  for(const delta of [.04,.055,.08,.11])for(let step=0;step<=10;step++){
   const offset=step*.005
   const moves=pair.map(o=>{
    const [x,y,w,h]=o.bounds
    const ratio=1+delta
    const center=x+w/2-.5
    return localPlacement(v,o,-Math.sign(center)*offset,(y+h-.5)*delta,ratio)
   })
   const quality=validPlacement(v,moves)
   if(quality<0)continue
   const score=quality+delta-offset+pair.reduce((s,o)=>s+o.pct/200,0)
   if(!best||best.score<score)best={moves,score,near:true}
  }
 }
 return best
}
function projectMoves(v,s,edgePreview=false){
 const before=s.original.rooms[s.model.active||0].r,after=s.model.rooms[s.model.active||0].r
 const a=rad(v.viewAngle||0),f=focal(v),moves=[]
 for(const obj of eligibleObjects(v,s)){
  const prev=before.items.find(o=>o.id===obj.modelId),next=after.items.find(o=>o.id===obj.modelId)
  if(!prev||!next||!canStand(after,next)||prev.r!==next.r||prev.fine!==next.fine||prev.w!==next.w||prev.h!==next.h||prev.elevation!==next.elevation)continue
  const x=next.x-prev.x,y=next.y-prev.y
  if(!x&&!y)continue
  const z=surfaceDepth(v,obj)*100*(v.scale||1)
  const [side,rise,depth]=viewLocal(v,x,0,y)
  if(z<=0||z+depth<30)continue
  const ratio=z/(z+depth)
  if(ratio<.6||ratio>1.55)continue
  const [u,t,w,h]=obj.bounds
  const dx=side*f/(z+depth)/v.source.width+(u+w/2-.5)*(ratio-1),dy=(t+h-.5)*(ratio-1)-rise*f/(z+depth)/v.source.height
  moves.push(localPlacement(v,obj,dx,dy,ratio))
 }
 if(!moves.length)return
 if(edgePreview){
  if(moves.some(({to:[x,y,w,h]})=>x<-.1||y<-.1||x+w>1.1||y+h>1.1))return
 }else if(validPlacement(v,moves,true)<0)return
 return {moves,score:moves.length}
}
// Anchor smooth walls above a removed object to the original light and colour.
// Use nearby floor pixels for fine grain, retaining the network's low frequencies.
function restoreSurfaces(v,patch,mask,moves){
 const {width:w,height:h}=patch,g=patch.getContext('2d',{willReadFrequently:true})
 const frame=g.getImageData(0,0,w,h),d=frame.data,{n,labels}=v.seg
 const a=makeCanvas(w,h).getContext('2d',{willReadFrequently:true})
 a.drawImage(v.source,0,0,w,h)
 const src=a.getImageData(0,0,w,h).data
 a.clearRect(0,0,w,h);a.drawImage(mask,0,0,w,h)
 const alpha=a.getImageData(0,0,w,h).data
 const label=(x,y)=>labels[Math.floor(y*n/h)*n+Math.floor(x*n/w)]
 for(const {obj} of moves){
  const [u,t,r,b]=obj.bounds
  if(!['sofa','bed','bench','chair','desk','table'].includes(obj.kind))continue
  const start=Math.floor(t*h)-Math.ceil(.03*h)
  if(start<10)continue
  for(let x=Math.max(2,Math.floor((u-.018)*w));x<Math.min(w-2,(u+r+.018)*w);x++){
   if(label(x,start)!==0)continue
   const mean=[0,0,0]
   let diff=0
   for(let j=0;j<10;j++)for(let i=-2;i<=2;i++){
    const p=4*((start-j)*w+x+i)
    for(let k=0;k<3;k++)mean[k]+=src[p+k]/50
    diff+=Math.abs(src[p+1]-src[p+5])/50
   }
   if(diff>7)continue
   for(let y=start;y<(t+b*.58)*h;y++){
    const p=4*(y*w+x)
    if(!alpha[p+3])continue
    const weight=clamp((.58-(y/h-t)/b)*6,0,1)
    const shade=clamp(d[p+1]-mean[1],-16,14)
    for(let k=0;k<3;k++)d[p+k]+=weight*(mean[k]+shade*.58-d[p+k])
   }
  }
 }
 for(let y=Math.floor(.54*h);y<h;y++){
  let start=0,span=0,run=0
  for(let x=0;x<w;x++){
   const p=4*(y*w+x)
   run=!alpha[p+3]&&label(x,y)===3?run+1:0
   if(run>span){span=run;start=x-run+1}
  }
   if(span<Math.max(14,w*.09))continue
  for(let x=0;x<w;x++){
   const p=4*(y*w+x)
   if(!alpha[p+3])continue
   const u=start+6+Math.abs(x-start)%(span-12),q=4*(y*w+u)
   if(Math.abs(d[p+1]-src[q+1])>65||Math.abs(d[p]-d[p+2]-src[q]+src[q+2])>40)continue
   for(let k=0;k<3;k++){
    const grain=src[q+k]-(src[q-16+k]+src[q+16+k]+src[q-8+k]+src[q+8+k])*.25
    d[p+k]+=clamp(grain,-15,15)*.48
   }
  }
 }
 g.putImageData(frame,0,0)
}
// Recover cushions and upholstery omitted inside a seat's segmentation mask.
function completeSeat(v,o){
 if(!['chair','sofa','bed'].includes(o.kind))return o
 const {n,labels}=v.seg,points=new Set(o.pixels)
 for(const q of v.items)if(q.kind==='bench'&&q.pixels&&hitArea(q.bounds,o.bounds)>.48*markArea(q.bounds)){
  for(const p of q.pixels)points.add(p)
 }
 const [x,y,w,h]=o.bounds
 const top=Math.round(n*y),bottom=Math.round(n*(y+h)),left=Math.round(n*x),right=Math.round(n*(x+w))
 for(let j=top;j<bottom;j++){
  let a=left,b=right-1
  while(a<b&&!points.has(j*n+a))a++
  while(b>a&&!points.has(j*n+b))b--
  for(let k=a;k<b;k++){
   const p=j*n+k
   if(points.has(p)||[3,28,14,8,58].includes(labels[p]))continue
   if(j<top+.74*(bottom-top)||!sceneClasses[labels[p]])points.add(p)
  }
 }
 for(let k=left;k<right;k++){
  let a=top,b=bottom-1
  while(a<b&&!points.has(a*n+k))a++
  while(b>a&&!points.has(b*n+k))b--
  for(let j=a;j<b;j++)if(![3,28,14,8,58].includes(labels[j*n+k]))points.add(j*n+k)
 }
 return {...o,pixels:Int32Array.from(points)}
}
function moveMask(v,moves){
 const {width:W,height:H}=v.source,mask=makeCanvas(W,H),mg=mask.getContext('2d')
 for(const m of moves){
  m.shape=completeSeat(v,m.obj)
  mg.drawImage(silhouette(v,m.shape,Math.hypot(m.dx,m.dy)<.05?1:3),0,0)
 }
 // Never erase another, stationary instance when broadening a tabletop mask.
 mg.globalCompositeOperation='destination-out'
 for(const obj of v.items)if(obj.pixels&&!moves.some(m=>m.obj===obj||obj.kind==='bench'&&m.shape!==m.obj&&hitArea(obj.bounds,m.obj.bounds)>.48*markArea(obj.bounds)))mg.drawImage(silhouette(v,obj),0,0)
 return mask
}
async function compositeMoves(v,moves,token,state,batch=null){
 const mask=moveMask(v,moves)
 const {rgba,width,height}=await segmentRoom(v.source,token,'fill',mask,batch)
 if(state!==workshop?.extra||token!==job)return
 const patch=makeCanvas(width,height)
 patch.getContext('2d').putImageData(new ImageData(rgba,width,height),0,0)
 restoreSurfaces(v,patch,mask,moves)
 return composeOnPlate(v,moves,mask,patch)
}
function composeOnPlate(v,moves,mask,patch){
 const {width:W,height:H}=v.source,mg=mask.getContext('2d')
 mg.globalCompositeOperation='source-in';mg.drawImage(patch,0,0,W,H)
 const out=makeCanvas(W,H),g=out.getContext('2d')
 g.drawImage(v.source,0,0);g.drawImage(mask,0,0)
 for(const m of moves)m.z=surfaceDepth(v,m.obj)/m.ratio||1-m.to[1]-m.to[3]
 const ordered=moves.slice().sort((a,b)=>b.z-a.z)
 const occupied=new Uint8Array(v.seg.n**2),light=photoProbe(v)
 for(const m of moves)for(const p of m.shape.pixels)occupied[p]=1
 for(const m of ordered){
  const cut=silhouette(v,m.shape),ctx=cut.getContext('2d')
  ctx.globalCompositeOperation='source-in';ctx.drawImage(v.source,0,0)
  photoLighting(v,m,cut,out,light,occupied)
  const [a,b,r,d]=m.to
  const table=['desk','table','bench'].includes(m.obj.kind)
  g.save();g.translate((a+r*.5)*W,(b+d*(table?.84:.96))*H);g.scale(r*W*.6,Math.max(3,d*H*(table?.26:.115)))
  const shade=g.createRadialGradient(0,0,0,0,0,1)
  shade.addColorStop(0,'#20170d65');shade.addColorStop(1,'#20170d00');g.fillStyle=shade;g.fillRect(-1,-1,2,2);g.restore()
 }
 const common=ordered.every(m=>m.dx===ordered[0].dx&&m.dy===ordered[0].dy&&m.ratio===1)
 for(const m of common?[ordered[0]]:ordered){
  const [x,y,w,h]=m.obj.bounds,[a,b,r,d]=m.to
  const cut=silhouette(v,m.shape),ctx=cut.getContext('2d',{willReadFrequently:true})
  if(common){
   for(const q of ordered.slice(1))ctx.drawImage(silhouette(v,q.shape),0,0)
   featherEdges(v,{bounds:[0,0,1,1]},cut)
  }else featherEdges(v,m.obj,cut)
  ctx.globalCompositeOperation='source-in';ctx.drawImage(v.source,0,0)
  g.save();g.shadowBlur=Math.max(3,W/95);g.shadowColor='rgba(24,13,7,.26)';g.shadowOffsetY=H*.009
  if(common)g.drawImage(cut,Math.round(m.dx*W),Math.round(m.dy*H))
  else g.drawImage(cut,(a-x*m.ratio)*W,(b-y*m.ratio)*H,W*m.ratio,H*m.ratio)
  g.restore()
 }
 foregroundMask(v,moves,out,occupied)
 return out
}
function repaintLabels(v,moves){
 const {n,labels}=v.seg,after=labels.slice()
 // Reproject the labels with the same transforms as the cutouts. Fill the
 // exposed strip using the closest stationary wall, carpet or floor.
 for(const {obj} of moves)for(const p of obj.pixels){
  const x=p%n,y=Math.floor(p/n)
  after[p]=255
  outer:for(let r=1;r<n*.25;r++)for(const [u,t] of [[x-r,y],[x+r,y],[x,y+r],[x,y-r]]){
   if(u<0||t<0||u>=n||t>=n)continue
   const k=labels[t*n+u]
   if(k===0||k===3||k===28){after[p]=k;break outer}
  }
 }
 for(const {obj,to,ratio} of moves.slice().sort((a,b)=>b.z-a.z)){
  const [a,b,w,h]=to,inside=new Set(obj.pixels)
  for(let y=Math.floor(b*n);y<(b+h)*n;y++)for(let x=Math.floor(a*n);x<(a+w)*n;x++){
   const u=Math.floor(obj.bounds[0]*n+(x+.5-a*n)/ratio)
   const t=Math.floor(obj.bounds[1]*n+(y+.5-b*n)/ratio),p=t*n+u
   if(inside.has(p))after[y*n+x]=labels[p]
  }
 }
 return {labels:after,n}
}
function openRepaint(s,match){
 const views=s.origin==='tour'?activeTour(s).shots:[review]
 const extra=extraPanel(s,match?'按当前摆位重绘':'AI 联合重绘','<p id="duoStatus" role="status">正在准备原图和深度信息…</p><div id="duo"></div><div id="shotButtons" class="chips"></div><div id="duoTools" class="modelRow"></div><p class="sm">只处理同一视角中轮廓完整、落点可见的家具。保留原始材质和朝向，AI 补全腾空的背景。遮挡处、镜面与阴影可能有残留，请核对现场。</p>')
 const token=job,valid=()=>workshop===s&&extra===s.extra&&job===token
 const status=t=>$('#duoStatus').textContent=t
 async function prepare(){
  while(valid()&&views[0].busy)await new Promise(resolve=>setTimeout(resolve,150))
  if(!valid())return
  const choices=views.map(v=>({v,...(match?projectMoves: autoMoves)(v,s)})).filter(q=>q.moves).sort((a,b)=>b.score-a.score)
  if(!choices.length){
   status(match?'当前摆位无法完整投影。请保留原朝向，试着在同一画面内小幅平移，避开门窗或遮挡物。':'没有找到能一起移动的两件完整家具。请退后一些，拍到家具底部和两侧空地，或在三维编辑中单独试移。')
   return
  }
  async function draw(choice){
   const {v,moves}=choice
   const names=moves.map(m=>markName(m.obj)).join('、')
   $('#duo').replaceChildren();$('#duoTools').replaceChildren()
   const figure=(c,title)=>{
    const f=document.createElement('figure'),caption=document.createElement('figcaption')
    caption.textContent=title;f.append(c,caption);$('#duo').append(f)
   }
   const copy=makeCanvas(v.source.width,v.source.height);copy.getContext('2d').drawImage(v.source,0,0)
   figure(copy,'调整前 · 实拍')
   status('正在联合补全背景，重新放置'+names+'…')
   const buttons=Array.from($('#shotButtons').children)
   buttons.forEach((b,i)=>{b.disabled=true;b.classList.toggle('on',choice===choices[i])})
   try{
    extra.cleanup=()=>stopInference?.()
    const ready=match&&s.quickPhoto?.v===v&&s.quickPhoto.key===JSON.stringify(s.model)?s.quickPhoto:null
    if(ready)choice.moves=ready.moves
    const result=choice.result||ready?.result||await compositeMoves(v,moves,token,extra)
    if(!valid())return
    extra.cleanup=null;choice.result=result;figure(result,'调整后 · AI 模拟')
    status(names+'　·　'+(match?'按当前位移投影 '+moves.length+' 件，仅显示可投影项':choice.near?'建议向镜头方向小幅前移，未改动三维布局':'建议整体向'+(moves[0].dx<0?'左':'右')+'移约画面宽度的 '+Math.round(Math.abs(moves[0].dx)*100)+'%，未改动三维布局'))
    const tools=$('#duoTools')
    const add=(title,action)=>{const b=document.createElement('button');b.className='button pale';b.textContent=title;b.onclick=action;tools.append(b)}
    let single=false
    add('放大效果 / 对照',()=>{single=!single;$('#duo figure').hidden=single})
    let display=result,seg
    const picker=document.createElement('select')
    picker.setAttribute('aria-label','重绘效果配色')
    picker.add(new Option('原家具配色','-1'))
    finishes.forEach(([name],i)=>picker.add(new Option(name+' · 模拟',i)))
    picker.onchange=()=>{
     const style=Number(picker.value)
     const next=style<0?result:makeCanvas(result.width,result.height)
     if(style>=0)materialPreview({source:result,seg:seg??=repaintLabels(v,choice.moves)},style,next)
     display.replaceWith(next);display=next
    }
    tools.append(picker)
    if(!s.model.real){picker.value=String(s.model.style);picker.onchange()}
    if((!native||window.BuyunjuFiles))add('保存效果图',()=>{const a=document.createElement('a');a.download='卜运居-联合试摆模拟.jpg';a.href=display.toDataURL('image/jpeg',.95);window.saveLink(a)})
    if(!match&&moves.every(m=>m.obj.modelId)&&s.original.rooms[s.model.active||0].r.items.every(o=>{
     const q=s.model.rooms[s.model.active||0].r.items.find(p=>p.id===o.id)
     return q&&q.x===o.x&&q.y===o.y&&q.r===o.r&&q.fine===o.fine
    }))add('同步到三维布局',()=>{
     const next=clone(s.model),r=next.rooms[s.model.active||0].r,ids=moves.map(m=>m.obj.modelId),angle=rad(v.viewAngle||0)
     const ok=ids.every(id=>r.items.some(o=>o.id===id&&!o.locked))
     if(!ok){status('部分家具无法对应到当前模型，请手动核对。');return}
     for(const m of moves){
      const o=r.items.find(q=>q.id===m.obj.modelId)
      const z=surfaceDepth(v,m.obj)*100*(v.scale||1)
      const center=m.obj.bounds[0]+m.obj.bounds[2]/2-.5
      const shift=(m.dx-center*(m.ratio-1))*v.source.width*z/(m.ratio*focal(v)),pull=z*(1-1/m.ratio)
      o.x+=Math.round(shift*Math.cos(angle)-pull*Math.sin(angle));o.y+=Math.round(shift*Math.sin(angle)+pull*Math.cos(angle))
     }
     if(!v.depth||!r.items.every(o=>canStand(r,o))){status('投影后与现有家具、门窗或边界冲突，已保留原布局。');return}
     s.remember(s.model);s.model=next;extra.dispose();s.viewer.refresh();s.sync()
     $('#modelHint').textContent='已按估算距离同步，请核对间距。'
    })
   }catch(e){if(valid()){console.warn(e);status('本机补图未完成，请释放内存后重试。')}}
   finally{if(valid()){extra.cleanup=null;buttons.forEach(b=>b.disabled=false)}}
  }
  if(choices.length>1)for(const q of choices){
   const b=document.createElement('button');b.className='choice';b.textContent=Math.round(q.v.yaw)+'° · '+q.moves.length+' 件'
   b.onclick=()=>draw(q);$('#shotButtons').append(b)
  }
  draw(choices[0])
 }
 prepare().catch(e=>{if(valid()){console.warn(e);status('请返回检查识别结果。')}})
}
