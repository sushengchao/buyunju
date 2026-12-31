let photoReview=null,planReview=null,review=null
function startReview(source,seg,stats,failed=false){
 const photo=!!stats,zones=photo?[[0,0,1,1]]:scan.zones.map(z=>roomBounds(z,source))
 const items=photo?(seg?sceneItems(seg):[]):drawingItems(source,scan.zones)
 review={source,photo,seg,stats,failed,items,zones,selected:-1,mode:'before',plan:photo?null:scan}
 if(photo)photoReview=review
 else planReview=review
 renderReview()
 if(photo)enhanceStage(review)
}
function markData(o){
 const {kind,bounds,pct,rot,edge}=o
 return {kind,bounds,pct,rot,edge}
}
function reviewNotes(v){
 return v.notes.map((n,i)=>{
  const id=v.items.indexOf(n.obj)+1,link=n.anchor?' · 对照 '+(v.items.indexOf(n.anchor)+1)+' 号'+markName(n.anchor):''
  return '<div class="finding"><b><i>'+id+'</i>'+n.title+'</b><small>'+link+'</small><p>'+n.why+'</p><strong>'+(v.photo&&currentStage(v)?.obj===n.obj&&currentStage(v)?.to?stageMove(v,currentStage(v)):n.to?n.direction+(v.photo?'，请核对空位':'，可在「调整后」查看绿色新位置'):'未找到可靠空位，暂时保留原位')+'</strong></div>'
 }).join('')
}
const reviewHint=v=>v.photo?'实景试摆保留原有家具，背景由本机推测。遮挡、阴影和软装效果可能有偏差，现场请复核通行与尺寸。':'按墙线、门弧和家具轮廓推测。蓝色虚线是门窗预留区。建议仅在同一房间内试移，比例与开门方向待实测。'
function renderReview(){
 const v=review,{items,photo,source}=v
 examine(v)
 if(photo)planStages(v)
 const structure=autoModel(v)
 const stage=currentStage(v),picked=items[v.selected],hasMove=photo?!!(stage?.to||stage?.style):v.notes.some(q=>q.to)
 if(!hasMove&&['after','both'].includes(v.mode))v.mode='before'
 const fixed=items.filter(fixedMark),furniture=items.filter(o=>catalog[o.kind])
 const labels=['door','win',...Object.keys(catalog),'unknown']
 const buttons=[['raw','原图'],['before','问题标注'],['after','调整后'],['both','前后对比']]
 const chips=items.map((o,i)=>btn('selMark:'+i,(i+1)+' '+markName(o)+(o.kind==='unknown'?'？':''),'choice '+(v.selected===i?'on':v.notes.some(n=>n.obj===o)?'flagged':''))).join('')
 const list=reviewNotes(v)
 const info=photo?'本机 AI · '+(v.failed?'模型未启动':furniture.length+' 件家具'):v.zones.length+' 个房间 · '+furniture.length+' 件家具'
 const summary=info+' · '+items.filter(o=>o.kind==='door').length+' 处门 · '+items.filter(o=>o.kind==='win').length+' 处窗'
 const corrections=picked?'<div class="revEdit"><label>'+(v.selected+1)+' 号 · '+locationOf(picked.bounds)+(picked.pct?' · 模型参考值 '+picked.pct+'%':picked.basis?' · '+picked.basis:'')+'<select id="changeKind">'+labels.map(k=>'<option value="'+k+'" '+(picked.kind===k?'selected':'')+'>'+markName({kind:k})+'</option>').join('')+'</select></label>'+btn('dropMark','移除','text danger')+btn('selMark:-1','完成','text')+'</div>':''
 const empty=!items.length?(v.failed?'此设备未能启动模型，可尝试更新浏览器，或选择补框。':photo?'没有找到清晰的家具或门窗。请拍到家具底部、门框和地面，或直接补框。':'未找到清晰的门窗或家具符号。可在图上补框，或继续管理房间。'):'暂未发现明确的摆放冲突，保留现状。'
 const score=photo?viewSignals(furniture,v.stats):null
 const status=photo&&v.mode!=='before'&&!v.drawing?'切换到「问题标注」或点标签，可纠正识别结果。':v.drawing?'在原图上拖动，框出一件物品，再选择类别。':'橙色为核对点，蓝色为门窗。点图中方框或下方标签可纠正。'
 wideModal(photo?'房间照片分析':'户型图分析',
  '<div class="revStats">'+summary+'</div><div class="revTabs">'+buttons.map(([m,title],i)=>btn('viewMode:'+m,title,m===v.mode?'active':'','',i>1&&!hasMove)).join('')+'</div>'+
  '<div id="revImages" class="'+(v.mode==='both'?'pair':'')+'"></div>'+
  (!v.drawing?btn('review3',ico('Layers',17)+(photo?'进入 3D 房间':'查看全屋 3D')+'<small>'+structure.rooms.length+' 间 · '+structure.rooms.reduce((n,q)=>n+q.r.items.length,0)+' 件家具　›</small>','button full pale modelEntry'):'')+
  (photo&&v.seg&&!v.drawing&&furniture.length>1?btn('paintReview','一键联合重绘 · 保留原家具','button green full'):'')+
  (photo&&!v.drawing?stagePanel(v):'')+
  '<div class="spread revTools"><small>'+status+'</small>'+btn('drawMark',v.drawing?'取消':'+ 补框','text')+'</div>'+
  corrections+'<div class="chips revChips">'+chips+'</div>'+
  (items.length?'<details class="whereList"><summary>查看位置关系</summary>'+items.map((o,i)=>'<div class="reportLine"><b>'+(i+1)+' '+markName(o)+'</b><span>'+spatialText(v,o)+'</span></div>').join('')+'</details>':'')+
  subhead(v.notes.length?'建议核对 '+v.notes.length+' 处':'空间观察',score?'画面观察分 '+score.score+' / 100':'')+
  (list||'<div class="detail">'+empty+'</div>')+
  (photo?'<p class="sm">'+lightText(v.stats)+(score?' 分值仅参考家具框占比、中部遮挡和曝光。':'')+'</p>':'')+
  (photo&&!fixed.length?'<p class="sm">未检出明确门窗，未判断门窗遮挡。</p>':'')+
  '<p class="sm">'+reviewHint(v)+'</p>'+
  (items.length?btn('comparePrint',ico('Printer')+(stage&&v.mode!=='before'?'导出所选方案与费用':'导出原图分析'+(hasMove?'与对比图':'')),'button green full'):'')+
  (photo?btn('manualShot','补充现场体验与评分','button full')+btn('pick','换一张照片','text'):
   (hasMove?btn('toRooms:after','按调整后的方案编辑房间','button pale full'):'')+btn('toRooms','按原布局编辑房间','button full')+btn('scan','换一张户型图','text')))
 if(picked)$('#changeKind').onchange=e=>{
  picked.kind=e.target.value;delete picked.pct;picked.basis='已修改';v.mode='before';renderReview();enhanceStage(v)
 }
 if(v.mode==='both')popup.classList.add('compareDialog')
 const dest=$('#revImages')
 for(const key of v.mode==='both'?['before','after']:[v.mode]){
  const panel=document.createElement('figure')
  const raw=key==='raw'||photo&&v.mode==='both'&&key==='before',staged=photo&&key==='after'&&stage
  const c=raw?makeCanvas(source.width,source.height):staged?renderStage(v,stage):reviewCanvas(v,key==='after',v.selected)
  if(raw)c.getContext('2d').drawImage(source,0,0)
  panel.innerHTML='<figcaption>'+(staged?stage.title+' · 试摆效果':raw?'原图':key==='after'?'调整后 · 位置示意':'调整前 · 原图标注')+'</figcaption>'
  panel.prepend(c);dest.append(panel)
  if(v.drawing)drawCorrection(c,v)
  else if(key==='before'&&!raw)c.onclick=e=>{
   const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height
   const entry=items.filter(({bounds:[a,b,w,h]})=>x>=a-.01&&x<=a+w+.01&&y>=b-.01&&y<=b+h+.01).sort((a,b)=>markArea(a.bounds)-markArea(b.bounds))[0]
   v.selected=items.indexOf(entry);renderReview()
  }
 }
}
function drawCorrection(c,v){
 c.style.touchAction='none';c.style.cursor='crosshair'
 const point=e=>{const r=c.getBoundingClientRect();return [clamp((e.clientX-r.left)/r.width,0,1),clamp((e.clientY-r.top)/r.height,0,1)]}
 let start
 const g=c.getContext('2d')
 const rectAt=e=>{
  const [x,y]=point(e)
  return [Math.min(x,start[0]),Math.min(y,start[1]),Math.abs(start[0]-x),Math.abs(start[1]-y)]
 }
 c.onpointerdown=e=>{start=point(e);c.setPointerCapture(e.pointerId)}
 c.onpointermove=e=>{
  if(!start)return
  const [x,y,w,h]=rectAt(e)
  g.drawImage(v.source,0,0);g.strokeStyle='#8049c9';g.lineWidth=Math.max(2,c.width/230);g.strokeRect(x*c.width,y*c.height,w*c.width,h*c.height)
 }
 c.onpointercancel=()=>{start=null;renderReview()}
 c.onpointerup=e=>{
  if(!start)return
  const bounds=rectAt(e);start=null
  if(Math.min(bounds[2],bounds[3])<.009){renderReview();return error('请拖动手指或鼠标，画出范围。')}
  const overlaps=v.zones.map(z=>hitArea(z,bounds))
  if(!Math.max(...overlaps)){renderReview();return error('请框选房间内部或与房间相交的门窗。')}
  v.selected=v.items.push({kind:'unknown',basis:'手动补框',zone:overlaps.indexOf(Math.max(...overlaps)),bounds})-1
  v.mode='before';v.drawing=false;renderReview()
 }
}
function exportReview(v){
 const picture=(after,title)=>'<div class="stay"><h3>'+title+'</h3><img class="revPrint" src="'+reviewCanvas(v,after).toDataURL('image/jpeg',.92)+'" alt="'+title+'"></div>'
 const both=v.notes.some(n=>n.to)
 wideModal('导出原图分析','<div id="reportbody"><h2>卜运居 · '+(v.photo?'房间照片':'户型图')+'分析</h2>'+picture(false,'调整前 · 问题标注')+(both?picture(true,'调整后 · 位置示意'):'')+
  '<p>'+v.items.map((o,i)=>(i+1)+' '+markName(o)).join('　')+'</p>'+reviewNotes(v)+'<p>'+reviewHint(v)+'</p></div>'+
  btn('print','打印 / 保存为 PDF','button green full')+btn('returnReview','返回分析','button full'))
}
function reviewAction(a,arg){
 const v=review
 if(stageAction(a,arg,v))return true
 switch(a){
 case 'returnPhoto':review=photoReview;renderReview();enhanceStage(review);break
 case 'returnPlan':review=planReview;renderReview();break
 case 'returnReview':renderReview();break
 case 'viewMode':v.mode=arg;v.drawing=false;v.selected=-1;renderReview();break
 case 'selMark':v.selected=Number(arg);v.drawing=false;v.mode='before';renderReview();break
 case 'dropMark':v.items.splice(v.selected,1);v.selected=-1;renderReview();enhanceStage(v);break
 case 'drawMark':v.drawing=!v.drawing;v.selected=-1;v.mode=v.drawing?'raw':'before';renderReview();break
 case 'comparePrint':if(currentStage(v)&&v.mode!=='before')stageReport(v);else exportReview(v);break
 case 'manualShot':
  pendingObjects=v.items.filter(o=>catalog[o.kind]).map(markData)
  photoDialog('<img class="photo" alt="原图标注" src="'+reviewCanvas(v,false).toDataURL('image/jpeg',.9)+'">',v.stats,v.failed)
  break
 case 'toRooms':
  scan=clone(v.plan)
  if(arg==='after'){
   const copy=makeCanvas(v.source.width,v.source.height)
   copy.getContext('2d').drawImage(v.source,0,0)
   for(const n of v.notes)if(n.to)relocate(v,copy,n)
   scan.id=Date.now();scanSource={canvas:copy,id:scan.id}
  }else scanSource={canvas:v.source,id:scan.id}
  scan.zones.forEach((z,i)=>{
   z.marks=v.items.map(o=>inZone(o,i)).filter(Boolean).map(o=>{
    const moved=arg==='after'&&v.notes.find(n=>n.obj===o)?.to
    return moved?{...markData(o),bounds:moved}:markData(o)
   })
   if(z.marks.some(o=>o.kind==='bed'))z.name='卧室 '+(i+1)
   else if(z.marks.some(o=>o.kind==='sofa'))z.name='客厅 '+(i+1)
  })
  scanDialog();break
 default:return false
 }
 return true
}
