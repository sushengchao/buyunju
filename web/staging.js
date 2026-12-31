// Build alternatives around one foreground object. All options share one reconstruction.
function stageCandidates(v,o){
 if(!o.pixels||!['table','plant','chair','bench','sofa','desk','night'].includes(o.kind))return []
 const [x,y,w,h]=o.bounds,{labels,n}=v.seg,options=[]
 if(w>.58||h>.72||x<.006||x+w>.994||y+h>.994)return options
 const base=y+h,center=x+w/2,centerBox=[.35,.6,.3,.4],peers=v.items.filter(q=>q!==o)
 for(const amount of [0,-.055,.05])for(let k=-14;k<=14;k++){
  const dx=k*.025,dy=amount,ratio=1+dy/Math.max(.32,base-.38)
  if(Math.abs(dx)<.078||Math.abs(dx)<w*.24)continue
  const a=center+dx-w*ratio/2,b=base+dy-h*ratio,dest=[a,b,w*ratio,h*ratio]
  if(a<.012||a+dest[2]>.988||b<.015||base+dy>.985)continue
  if(peers.some(q=>{
   const zone=fixedMark(q)?keepClear(v,q):q.bounds
   const overlap=hitArea(dest,zone)
   if(fixedMark(q))return overlap>0
   return overlap>Math.min(.28*markArea(zone),.24*markArea(dest),hitArea(o.bounds,zone)+.01*markArea(dest))
  }))continue
  let feet=0,blocked=0
  for(let i=0;i<13;i++)for(let j=0;j<6;j++){
   const u=a+dest[2]*(i+.5)/13,t=b+dest[3]*j/5
   const label=labels[Math.floor(t*n)*n+Math.floor(u*n)]
   if([12,14,58].includes(label))blocked++
   if(j===5&&[3,28].includes(label))feet++
  }
  if(feet<6||blocked)continue
  const occupancy=hitArea(dest,centerBox)/markArea(centerBox),before=hitArea(o.bounds,centerBox)/markArea(centerBox)
  if(occupancy>before+.02)continue
  const effort=Math.hypot(dx,dy*2)
  options.push({obj:o,to:dest,effort,occupancy,quality:feet/13,dx,dy})
 }
 return options
}
function planStages(v){
 if(!v.photo||!v.seg)return
 const key=v.items.map(o=>o.kind+o.bounds.join(',')).join('|')
 if(v.key===key)return
 v.key=key;v.budget??=100;v.choice=0;v.ruler=0;v.cache=new Map()
 const items=[...new Set([...v.notes.map(n=>n.obj),...v.items])]
 let options=[]
 for(const o of items){
  options=stageCandidates(v,o)
  if(options.length)break
 }
 const free=[],extra=[]
 if(options.length){
  const cost=a=>a.occupancy+.07*a.effort-.04*a.quality
  const first=options.sort((a,b)=>cost(a)-cost(b))[0]
  const alternatives=options.filter(a=>Math.abs(a.dx-first.dx)>=.095||Math.abs(a.dy-first.dy)>.085)
  const second=alternatives.sort((a,b)=>(a.effort+.25*a.occupancy)-(b.effort+.25*b.occupancy))[0]
  free.push({...first,title:'中间留白',price:0,reason:'把家具移向一侧，减少画面中间的遮挡。'})
  if(second)free.push({...second,title:second.effort<first.effort?'少搬一点':'换侧试摆',price:0,reason:'换一个落点，比较取用物品和走动是否更顺手。'})
  // Favour genuinely different landing points before falling back to a decor-only variation.
  for(let k=0;k<2;k++){
   const separation=a=>Math.min(...[...free,...extra].map(b=>Math.hypot(a.dx-b.dx,a.dy-b.dy)))
   const third=options.filter(a=>separation(a)>.06).sort((a,b)=>cost(a)-cost(b)+separation(b)-separation(a))[0]
   if(third)extra.push(third)
  }
  v.ruler=v.items.indexOf(first.obj)
 }else if(v.items.some(o=>catalog[o.kind])){
  free.push({title:'保留原位',price:0,reason:'没有找到完整的家具轮廓和合适的落脚区。先收起零散物品，退后拍到家具底部和两侧地面再试。'})
 }
 v.stages=free.slice()
 if(!free.length)return
 const textile=v.items.find(o=>o.pixels&&['sofa','bed','chair'].includes(o.kind))
 if(textile){
  const bed=textile.kind==='bed'
  v.stages.push({...extra.shift()||free[1]||free[0],title:'暖杏织物',style:'fabric',textile,price:bed?69:59,low:bed?39:29,
   shop:bed?'浅杏色床罩 × 1':markName(textile)+'盖布 × 1',reason:'用一块浅色织物统一大面积色调。画面模拟整体覆色，实际盖布会有褶皱。'})
 }
 const floor=v.seg.labels.reduce((s,x)=>s+(x===3),0)/(v.seg.n**2)
 if(floor>.075&&free[0].to){
  v.stages.push({...extra.shift()||free[0],title:'地毯分区',style:'rug',low:49,price:99,shop:'小号平织地毯 × 1',reason:'用地毯划出家具区。先核对实际大小，避开开门范围。'})
 }
 if(!v.stages.some(s=>s.price)&&v.items.some(o=>o.pixels&&fixedMark(o)&&o.kind==='win')){
  const win=v.items.find(o=>o.pixels&&o.kind==='win')
  v.stages.push({...free[0],title:'柔化窗光',style:'veil',textile:win,low:19,price:49,shop:'静电磨砂窗贴 × 1',reason:'模拟透光窗贴的遮挡效果，先核对玻璃类型和贴膜尺寸。'})
 }
 if(v.stages.length>1||free[0].to)v.mode='after'
}
function silhouette(v,o,expand=0){
 const {n}=v.seg,small=makeCanvas(n,n),g=small.getContext('2d')
 const r=expand
 for(const p of o.pixels)g.fillRect(p%n-r,(p/n|0)-r,1+r*2,1+r*2+(expand?2:0))
 if(expand){
  // Include the cast shadow and gaps between legs. Leaving fragments there can
  // prompt the inpainting network to reconstruct part of the original object.
  const [x,y,w,h]=o.bounds
  if(['chair','desk','bench','table'].includes(o.kind)){
   const pad=clamp(w*.15,.016,.052)
   g.fillRect((x-pad)*n,(y+h*.46)*n,(w+pad*2)*n,(h*.54+.042)*n)
  }
  for(const other of v.items){
   if(other===o||!other.pixels)continue
   for(const p of other.pixels){
    const a=(p%n+.5)/n,b=((p/n|0)+.5)/n
    if(a<x-.01||a>x+w+.01||b<y-.012||b>y+h+.012)g.clearRect(p%n,p/n|0,1,1)
   }
  }
 }
 const c=makeCanvas(v.source.width,v.source.height)
 c.getContext('2d').drawImage(small,0,0,c.width,c.height)
 return c
}
// Refine the low-resolution mask only along the boundary, using the source colours
// as a guide. This keeps slivers of wall and upholstery off the moved object.
function featherEdges(v,o,cut){
 const {width:W,height:H}=cut,[x,y,w,h]=o.bounds
 const g=cut.getContext('2d',{willReadFrequently:true}),edge=g.getImageData(0,0,W,H)
 const alpha=edge.data.slice(),rgb=v.source.getContext('2d').getImageData(0,0,W,H).data
 const step=Math.max(1,Math.round(Math.max(W,H)/500)),pad=step*3
 for(let j=Math.max(pad,Math.floor(y*H));j<Math.min(H-pad,(y+h)*H);j++){
  for(let i=Math.max(pad,Math.floor(x*W));i<Math.min(W-pad,(x+w)*W);i++){
   const p=4*(j*W+i)
   if(!alpha[p+3])continue
   if(alpha[p+3]===255&&[pad,-pad,W*pad,-W*pad].every(t=>alpha[p+t*4+3]===255))continue
   let sum=0,inside=0
   for(let b=-pad;b<=pad;b+=step)for(let a=-pad;a<=pad;a+=step){
    const q=p+(b*W+a)*4
    const diff=(rgb[p]-rgb[q])**2+(rgb[p+1]-rgb[q+1])**2+(rgb[p+2]-rgb[q+2])**2
    const wt=1/(1+diff/880)
    sum+=wt;inside+=wt*alpha[q+3]
   }
   edge.data[p+3]=clamp((inside/sum-123)*2.3,0,255)
  }
 }
 g.putImageData(edge,0,0)
}
function removedScene(v,o){
 if(v.base?.item===o)return v.base
 const cut=silhouette(v,o),g=cut.getContext('2d',{willReadFrequently:true})
 featherEdges(v,o,cut)
 g.globalCompositeOperation='source-in';g.drawImage(v.source,0,0)
 const clean=makeCanvas(cut.width,cut.height)
 // Fast preview, replaced with the neural restoration once the worker finishes.
 clean.getContext('2d').drawImage(v.source,0,0)
 relocate(v,clean,{obj:o,to:[2,2,o.bounds[2],o.bounds[3]]})
 v.base={item:o,cut,clean,ready:false}
 return v.base
}
function paintFabric(c,v,s,at){
 const {width:W,height:H}=c,g=c.getContext('2d',{willReadFrequently:true})
 const layer=silhouette(v,s.textile)
 const [x,y,w,h]=s.textile.bounds,mask=makeCanvas(W,H)
 const [a,b,r,d]=at
 mask.getContext('2d').drawImage(layer,x*W,y*H,w*W,h*H,a*W,b*H,r*W,d*H)
 const strength=mask.getContext('2d').getImageData(0,0,W,H).data,frame=g.getImageData(0,0,W,H)
 const data=frame.data
 for(let p=0;p<data.length;p+=4){
  if(!strength[p+3])continue
  const m=strength[p+3]/255,L=.2126*data[p]+.7152*data[p+1]+.0722*data[p+2]
  const tone=s.style==='veil'?[212,220,216]:[L*.91+50,L*.84+33,L*.73+23]
  for(let k=0;k<3;k++)data[p+k]+=m*(s.style==='veil'?.69:.88)*(tone[k]-data[p+k])
 }
 g.putImageData(frame,0,0)
}
function paintRug(c,v,s){
 const {width:W,height:H}=c,g=c.getContext('2d'),[x,y,w,h]=s.to
 const center=clamp(x+w/2,.24,.76),bottom=clamp(y+h+.065,.56,.99)
 const {n,labels}=v.seg,mask=makeCanvas(n,n),m=mask.getContext('2d')
 for(let p=0;p<labels.length;p++)if(labels[p]===3)m.fillRect(p%n,p/n|0,1,1)
 for(const p of s.obj.pixels)m.fillRect(p%n,p/n|0,1,1)
 const layer=makeCanvas(W,H),a=layer.getContext('2d'),dh=H*.165,span=clamp(w*1.55,.34,.58)
 // A trapezoid over visible floor only, with a woven border and alternating yarns.
 for(let j=0;j<dh;j++){
  const t=j/dh,width=span*W*(.68+.32*t),left=center*W-width/2,yy=Math.floor(bottom*H-dh+j)
  a.fillStyle=j%3?'#b4b395':'#cec6a2';a.fillRect(left,yy,width,1)
  a.fillStyle='#4c7164'
  for(const f of [.025,.064,.928,.967])a.fillRect(left+width*f,yy,width*.009,1)
  if(t>.035&&t<.06||t>.92&&t<.945)a.fillRect(left+.024*width,yy,width*.952,1)
  for(let k=1;k<26;k++)if((j+k)%4===0)a.fillRect(left+k*width/26,yy,width/85,1)
 }
 a.globalCompositeOperation='destination-in';a.drawImage(mask,0,0,W,H)
 g.globalAlpha=.81;g.drawImage(layer,0,0);g.globalAlpha=1
}
function renderStage(v,s){
 if(v.cache.has(s))return v.cache.get(s)
 const {width:W,height:H}=v.source,c=makeCanvas(W,H),g=c.getContext('2d',{willReadFrequently:true})
 const base=s.to?removedScene(v,s.obj):null
 g.drawImage(base?.clean||v.source,0,0)
 if(s.style==='rug')paintRug(c,v,s)
 if(s.to){
  const [x,y,w,h]=s.obj.bounds,[a,b,r,d]=s.to
  g.save()
  g.translate((a+r*.5)*W,(b+d-.012)*H)
  g.scale(r*W*.55,Math.max(2,d*H*.085))
  const shade=g.createRadialGradient(0,0,0,0,0,1)
  shade.addColorStop(0,'rgba(23,15,11,.34)');shade.addColorStop(1,'rgba(23,15,11,0)')
  g.fillStyle=shade;g.fillRect(-1,-1,2,2);g.restore()
  g.save()
  g.shadowBlur=Math.max(3,W/95);g.shadowColor='rgba(24,13,7,.32)';g.shadowOffsetY=H*.012
  g.drawImage(base.cut,x*W,y*H,w*W,h*H,a*W,b*H,r*W,d*H)
  g.restore()
 }
 if(s.textile)paintFabric(c,v,s,s.textile===s.obj?s.to:s.textile.bounds)
 v.cache.set(s,c)
 return c
}
function rerenderStage(v){
 if(workshop&&photoReview===v&&workshop.origin==='review'){
  const s=workshop
  if(v.depth&&!s.extra&&!s.original.hasDepth&&!s.history.length&&!s.ids.length&&!s.viewer.live()){
   const next=clone(autoModel(v));next.hasDepth=true
   s.model=next;s.original=clone(next);s.viewer.refresh()
  }
  s.sync();return
 }
 if(review!==v||!popup.open||v.drawing||v.selected>=0||$('#knownCm')?.value)return
 const scroll=popup.scrollTop
 if($('#measurePhoto'))rulerView(v)
 else if($('#revImages'))renderReview()
 else if($('#schemeGrid'))stageGallery(v)
 else return
 popup.scrollTop=scroll
}
async function enhanceStage(v){
 if(!v.photo||!v.seg||!v.items.length||v.busy)return
 const ticket=job,active=()=>job===ticket&&popup.open&&photoReview===v
 const obj=v.stages?.[0]?.obj
 v.busy=true
 try{
  if(obj&&!removedScene(v,obj).ready&&!v.base.failed){
   const base=v.base,mask=silhouette(v,obj,3)
   v.running='AI 正在补全原位置的背景'
   rerenderStage(v)
   try{
    const {rgba,width,height}=await segmentRoom(v.source,ticket,'fill',mask)
    if(!active())return
    const rgb=makeCanvas(width,height);rgb.getContext('2d').putImageData(new ImageData(rgba,width,height),0,0)
    const g=mask.getContext('2d')
    g.globalCompositeOperation='source-in';g.drawImage(rgb,0,0,mask.width,mask.height)
    const ctx=base.clean.getContext('2d')
    ctx.drawImage(v.source,0,0);ctx.drawImage(mask,0,0)
    base.ready=true;v.cache.clear()
   }catch(e){if(!active())return;base.failed=true;console.warn('补图未完成',e)}
  }
  if(!v.depth&&!v.depthFailed&&active()){
   v.running='正在估算空间距离';rerenderStage(v)
   try{
    const depth=await segmentRoom(v.source,ticket,'depth')
    if(!active())return
    if(!depth.data.some(z=>z>.15&&z<19.9))throw Error('无有效深度')
    v.depth=depth
   }catch(e){if(!active())return;v.depthFailed=true;console.warn('测距未完成',e)}
  }
 }finally{
  v.busy=false;v.running=''
  if(active()){
   rerenderStage(v)
   if(obj!==v.stages?.[0]?.obj)enhanceStage(v)
  }
 }
}
