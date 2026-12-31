let workshop=null
window.stopRoomCamera=()=>{pauseSweep();if(workshop?.viewer?.live())workshop.viewer.stopCamera()}
function materialPreview(v,style,canvas){
 const {width:w,height:h}=v.source
 canvas.width=w;canvas.height=h
 const g=canvas.getContext('2d',{willReadFrequently:true})
 g.drawImage(v.source,0,0)
 if(style<0)return
 const {n,labels}=v.seg,tones=finishes[style].slice(1).map(c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)))
 const channel={0:0,3:1,7:4,10:2,15:2,18:3,19:4,23:4,24:2,28:6,30:4,33:2,35:2,39:5,44:2,57:3,62:2,64:2}
 const frame=g.getImageData(0,0,w,h),data=frame.data
 const swatch=makeCanvas(n,n),ctx=swatch.getContext('2d'),palette=ctx.createImageData(n,n)
 for(let i=0;i<n*n;i++){
  const color=tones[channel[labels[i]]]
  if(color)palette.data.set([...color,labels[i]===0?155:182],4*i)
 }
 ctx.putImageData(palette,0,0);g.clearRect(0,0,w,h);g.drawImage(swatch,0,0,w,h)
 const mask=g.getImageData(0,0,w,h).data
 for(let i=0;i<data.length;i+=4){
  if(!mask[i+3])continue
  const lum=.213*data[i]+.715*data[i+1]+.072*data[i+2]
  const shade=Math.min(1.35,lum/162),weight=mask[i+3]/255
  for(let k=0;k<3;k++)data[i+k]+=(mask[i+k]*shade-data[i+k])*weight
 }
 g.putImageData(frame,0,0)
}
function autoModel(v){
 const signature=JSON.stringify([v.photo?!!v.depth:v.plan.id,v.choice,v.scale,v.items.map(o=>[o.kind,o.bounds])])
 if(v.modelSignature!==signature){v.modelSignature=signature;v.automatic=modelFromReview(v)}
 return v.automatic
}
function stopWorkshop(){
 if(workshop){
  const s=workshop;workshop=null
  if(s.origin==='tour'&&lastTour)lastTour.edited=clone(s.model)
  s.extra?.dispose();s.viewer?.dispose()
  popup.classList.remove('spaceDialog')
 }
}
function enterWorkshop(model,origin){
 stopWorkshop()
 const state=workshop={model:clone(model),original:clone(model),origin,ids:[],history:[],multi:false,undoPlan:null,ar:false}
 const s=state
 if(origin==='tour'&&lastTour?.edited)s.model=clone(lastTour.edited)
 const remember=previous=>{s.history.push(previous);if(s.history.length>24)s.history.shift()}
 s.remember=remember
 const viewBtn=(key,caption)=>btn('view3:'+key,caption,'modelTool')
 wideModal('三维空间','<div class="modelLayout"><div class="modelLeft"><div id="modelView">'+
  '<video id="modelVideo" autoplay muted playsinline></video><canvas id="roomCanvas" aria-label="三维房间，拖动家具移动，拖动背景旋转"></canvas><canvas id="toneCanvas" hidden></canvas>'+
  '<div id="modelTag"></div><div id="compare3" hidden><span></span><input type="range" min="0" max="100" value="50" aria-label="对照原布局和当前方案"></div><div class="modelNav">'+viewBtn('reset','全景')+viewBtn('top','俯视')+viewBtn('wall','墙面')+viewBtn('turn',ico('RotateCw',17))+viewBtn('far','−')+viewBtn('near','＋')+'</div></div>'+
  '<p id="modelHint" role="status">拖动家具移动，拖空白旋转，双指或滚轮缩放。</p><div id="modelActions"></div></div><div id="modelControls"></div></div>'+
  '<div class="modelBottom">'+btn('back3',origin==='review'?'返回原图分析':origin==='tour'?'返回环拍':'返回布局','text')+
  '<div>'+btn('store3',ico('BookmarkPlus',16)+'保存三维方案','button pale')+(origin==='draft'?btn('apply3','同步到平面布局','button green'):'')+((!native||window.BuyunjuFiles)?btn('glb','导出 GLB','button'):'')+'</div></div>')
 popup.classList.add('spaceDialog')
 const slide=()=>{
  const x=$('#compare3 input').value+'%'
  $('#toneCanvas').style.clipPath='inset(0 calc(100% - '+x+') 0 0)'
  $('#compare3 span').style.left=x
 }
 $('#compare3 input').oninput=slide
 s.sync=()=>{
  const {rooms,active,style}=s.model,{r}=rooms[active],selected=r.items.filter(o=>s.ids.includes(o.id)),o=selected[0]
  const single=selected.length===1,locked=selected.some(o=>o.locked),live=s.viewer?.live()
  const chip=(a,b,on=false,disabled=false)=>btn(a,b,'choice'+(on?' on':''),'',disabled)
  const list=read('rooms3',[])
  const allowPhoto=origin==='review'&&review?.photo&&review.seg
  $('#toneCanvas').hidden=!s.swatch&&!s.compare
  $('.modelNav').hidden=!!s.swatch||!!s.compare
  $('#compare3').hidden=!s.compare
  if(s.compare)slide()
  else $('#toneCanvas').style.clipPath=''
  if(s.swatch)materialPreview(review,s.swatch===1?style:-1,$('#toneCanvas'))
  $('#modelTag').textContent=s.swatch?s.swatch===1?'实拍配色参考 · 原家具位置':'原始照片':live?'实时相机 · 手动对齐':(rooms.length>1?rooms.length+' 个区域 · ':'')+r.name+'　'+(r.w/100).toFixed(2)+' × '+(r.h/100).toFixed(2)+' m'
  if(s.compare)$('#modelTag').textContent='左 · 原布局　｜　右 · 当前方案'
  $('#modelActions').innerHTML='<div class="modelRow tourTools">'+btn('walk3','自由漫游','button green')+
   (origin==='tour'&&lastTour?.groups?btn('homeMap3','全屋路径','button pale'):'')+
   (origin==='tour'&&s.model.route?btn('gaps3',gapLabel(),'button pale'):'')+
   (origin==='tour'||allowPhoto?(origin==='tour'?btn('look3',s.model.route?'走拍机位':'实景环视','button pale'):'')+btn('paint3','一键联合重绘','button green')+
   (s.history.length?btn('match3','按当前摆位重绘','button'):''):'')+'</div><div class="modelRow">'+btn('view3:camera',ico('Camera',16)+(live?'停止相机':'相机叠加'),'button '+(live?'danger':'pale'))+
   (s.ar?btn('view3:tracked','AR 地面定位','button green'):'')+
   btn('compareModel',s.compare?'退出对比':'前后对比','button green')+btn('undo3',ico('Undo2',16)+'撤销','button','',!s.history.length)+btn('original3','原布局','button')+'</div>'+
   '<p class="sm">'+(s.ar?'AR 模式请对准平整地面，出现圆环后轻点放置。单选一件可按模型尺寸预览，其他情况放置全屋缩景。':'此环境未检测到 AR 地面定位。相机叠加可手动移动、旋转和缩放。')+' '+(single?'已选 '+esc(catalog[o.type][0])+'。':'')+'</p>'+
   '<p class="sm">'+esc(s.model.note||'')+(s.model.unplaced?' 有 '+s.model.unplaced+' 件家具未能放入。':'')+
   (s.model.real?(origin==='saved'?' 重新打开时以保存的取样色为准。':(!native||window.BuyunjuFiles)?' 导出 GLB 会包含局部纹理。':''):'')+'</p>'+
   (origin==='review'&&review?.photo&&!s.original.hasDepth&&review?.depth?btn('update3','使用新完成的深度估算重建','button pale full'):'')
  const gaps=modelOpenings(r).filter(([k,e])=>k==='door'&&r.items.some(v=>intersect(box(v),wallBox(r,e,e[2]))))
  $('#modelControls').innerHTML=(allowPhoto?'<div class="chips">'+['三维编辑','实拍换色','拍摄原图'].map((q,i)=>chip('tone3:'+i,q,(s.swatch||0)===i)).join('')+'</div>':'')+
   (rooms.length>1?'<div class="chips">'+rooms.map((z,i)=>chip('zone3:'+i,esc(z.r.name),active===i)).join('')+'</div>':'')+
   subhead('装修风格',r.floorFinish||r.wallFinish||r.items.some(o=>o.finish)?chip('restore3',s.model.real?'✓ 原样材质':'原样材质',s.model.real):'全屋同步')+'<div class="finishList">'+finishes.map(([name,wall,floor,wood,ivory,cloth],i)=>
    btn('style3:'+i,'<i style="background:linear-gradient(115deg,'+wall+' 34%,'+floor+' 34% 64%,'+cloth+' 64% 84%,'+wood+' 84%)"></i>'+name,!s.model.real&&style===i?'active':'')).join('')+'</div>'+
   subhead('联合试摆',r.items.length+' 件家具')+'<div class="chips">'+chip('arrange3:1','通行优先')+chip('arrange3:2','就近取用')+
   (s.model.proposal?chip('arrange3:3','照片方案'):'')+'</div>'+
   (gaps.length?'<p class="modelAlert">有家具进入门口预留区，请核对。</p>':'')+
   subhead('调整家具',chip('multi3',s.multi?'结束多选':'多选移动',s.multi))+
   '<div class="chips">'+r.items.map((item,i)=>chip('pick3:'+i,(item.locked?'◆ ':'')+catalog[item.type][0]+' '+(i+1),s.ids.includes(item.id))).join('')+'</div>'+
   (o?'<div class="modelEdit"><b>已选 '+selected.length+' 件</b><div class="chips">'+
     ['←','↑','↓','→'].map((x,i)=>chip('nudge3:'+i,x,false,locked)).join('')+
     (single?chip('turn3','转 90°',false,locked):'')+chip('lock3',locked?'解除锁定':'锁定')+chip('none3','取消选择')+'</div>'+
     (single&&!locked?'<details><summary>位置与尺寸 · cm</summary><div class="fields">'+field('modelX','距左',o.x,0,r.w)+field('modelY','距上',o.y,0,r.h)+'</div><div class="fields">'+field('modelWidth','宽',o.w,8,800)+field('modelDepth','深',o.h,8,800)+field('modelHeight','高',o.elevation||modelHeights[o.type],10,400)+'</div>'+btn('set3','更新家具','button pale')+btn('remove3','移除','text danger')+'</details>':'')+'</div>':'')+
   '<details class="modelFold"><summary>添加家具</summary><div class="chips">'+Object.keys(catalog).map(k=>chip('add3:'+k,catalog[k][0])).join('')+'</div></details>'+
   '<details class="modelFold"><summary>校正房间尺寸 · cm</summary><div class="fields">'+
    field('modelW','宽',r.w,80,1500)+field('modelH','深',r.h,80,1500)+field('modelCeiling','层高',r.ceiling||270,220,500)+'</div>'+btn('size3','应用尺寸','button pale')+'</details>'+
   (list.length?'<details class="modelFold"><summary>已保存的三维方案 · '+list.length+'</summary>'+list.map((q,i)=>'<div class="spread">'+btn('open3:'+i,esc(q.name),'text')+btn('forget3:'+i,'移除','text danger')+'</div>').join('')+'</details>':'')
 }
 try{
  s.viewer=createViewer(s);s.sync()
  navigator.xr?.isSessionSupported('immersive-ar').then(ok=>{
   if(workshop===s&&ok){s.ar=true;s.sync()}
  }).catch(()=>{})
 }catch(e){
  console.warn(e);stopWorkshop()
  modal('三维预览不可用','<p>当前设备未能启动 WebGL。请尝试新版浏览器并开启图形加速。</p>'+btn(origin==='review'?'returnReview':'close','返回','button green full'))
 }
}
function exportModel(s,details=false){
 const data=buildInterior(s.model)
 if(details)addScanParts(data,s)
 data.parts.forEach(({a,o})=>setPartTransform(a,o))
 data.root.scale.setScalar(.01)
 data.root.traverse(o=>{if(o.name==='contact')o.visible=false})
 const scene=new THREE.Scene();scene.add(data.root)
 new THREE.GLTFExporter().parseAsync(scene,{binary:true,onlyVisible:true}).then(binary=>{
  const url=URL.createObjectURL(new Blob([binary],{type:'model/gltf-binary'}))
  const a=document.createElement('a');a.href=url;a.download='卜运居-三维空间.glb';window.saveLink(a)
  setTimeout(()=>URL.revokeObjectURL(url),30000)
 }).catch(e=>{console.warn(e);if(workshop===s)error('当前设备无法导出，请先保存三维方案。')}).finally(()=>disposeInterior(scene))
}
function modelAction(a,arg){
 if(a==='space3'){enterWorkshop(currentModel(),'draft');return true}
 if(a==='review3'){
  const model=autoModel(review);model.hasDepth=!!review.depth
  enterWorkshop(model,'review');return true
 }
 const s=workshop
 if(!s)return false
 const m=s.model,z=m.rooms[m.active],r=z.r,n=Number(arg),selected=r.items.filter(o=>s.ids.includes(o.id)),o=selected[0]
 const prev=clone(m)
 const say=t=>$('#modelHint').textContent=t
 const reject=t=>{say(t);return true}
 const sync=()=>{s.sync();s.viewer.draw();return true}
 const refresh=()=>{s.viewer.refresh();s.sync();return true}
 if(s.compare&&a!=='compareModel'&&a!=='store3'&&a!=='glb'){s.compare=false;s.sync()}
 switch(a){
 case 'compareModel':{
  if(s.viewer.live())s.viewer.stopCamera()
  s.swatch=0;s.compare=!s.compare
  if(s.compare){s.ids=[];s.viewer.compare()}
  say(s.compare?'左右拖动滑块，对比同一视角下的原布局和当前方案。':'拖动家具移动，拖空白旋转。')
  return sync()
 }
 case 'homeMap3':if(s.origin==='tour'&&lastTour?.groups)residenceMap(s);return true
 case 'walk3':openWalk(s);return true
 case 'gaps3':if(s.origin==='tour'&&s.model.route)showCoverage(s);return true
 case 'look3':if(s.model.route)showMovieRoute(s);else showDepthTour(s);return true
 case 'paint3':case 'match3':openRepaint(s,a==='match3');return true
 case 'back3':stopWorkshop();if(s.origin==='tour'){sweepIntro();return true}if(s.origin==='review')renderReview();else popup.close();return true
 case 'glb':exportModel(s);return true
 case 'tone3':if(s.viewer.live())s.viewer.stopCamera();s.swatch=n;s.sync();say(n?'原图配色仅模拟墙面、地板和软装色调，移动家具请切回三维编辑。':'拖动家具移动，拖空白旋转。');return true
 case 'view3':if(s.swatch){s.swatch=0;s.sync()}s.viewer.action(arg);return true
 case 'store3':{
  const list=read('rooms3',[])
  const name=r.name+' · '+(m.real?'原样配色':finishes[m.style][0])+' · '+new Date().toLocaleString('zh-CN')
  if(write('rooms3',[{name,model:m},...list]))say(m.real?'已保存布局和取样颜色，照片与局部纹理不写入档案。':'已保存到本机，可展开“已保存的三维方案”重新打开。')
  return sync()
 }
 case 'forget3':{
  const list=read('rooms3',[])
  if(s.remove!==n){s.remove=n;return reject('再点一次移除这份三维方案。')}
  list.splice(n,1);write('rooms3',list);s.remove=null;return sync()
 }
 case 'open3':enterWorkshop(read('rooms3',[])[n].model,'saved');return true
 case 'apply3':{
  if(s.origin!=='draft')return true
  const next=clone(room),currentIndex=next.floor?.active||0
  const invalid=m.rooms.some(({r:v})=>v.items.some(o=>!fits(v,o))||v.w<200||v.h<200||v.w>1200||v.h>1200||[v.door,v.win].some(([side,start,len])=>start+len>(side%2?v.h:v.w)))
  if(invalid)return reject('房间尺寸或门窗超出平面编辑范围，仍可单独保存三维方案。')
  if(next.floor)next.floor.zones.forEach((q,i)=>{
   if(i===currentIndex)return
   const b=m.rooms[i].r
   q.cw=b.w;q.ch=b.h;q.layout={...clone(b),pendingWall:!!(b.unseen?.length||b.pendingWall),interior:m.style}
  })
  Object.assign(next,clone(m.rooms[currentIndex].r),{interior:m.style})
  stopWorkshop();popup.close();selection='';commit(next);toast('三维布局已同步，可撤销。');return true
 }
 case 'zone3':m.active=n;s.ids=[];s.viewer.action('focus');return sync()
 case 'multi3':s.multi=!s.multi;return sync()
 case 'none3':s.ids=[];return sync()
 case 'pick3':{
  const id=r.items[n].id
  s.ids=s.multi?s.ids.includes(id)?s.ids.filter(k=>k!==id):s.ids.concat(id):[id]
  return sync()
 }
 case 'undo3':if(s.history.length){s.model=s.history.pop();s.ids=[];s.viewer.action('reset');say('已撤销。')}return refresh()
 case 'update3':s.model=clone(autoModel(review));s.model.hasDepth=true;s.original=clone(s.model);s.ids=[];break
 case 'original3':{
  const {style,real}=s.model;s.model=clone(s.original);Object.assign(s.model,{style,real});s.ids=[];s.viewer.action('reset');break
 }
 case 'restore3':m.real=true;break
 case 'style3':m.real=false;if(s.swatch)s.swatch=1;m.style=n;break
 case 'size3':{
  const w=value('modelW'),h=value('modelH'),ceiling=value('modelCeiling'),test={...r,w,h}
  if(r.portals?.some(({edge:[side]})=>side===1&&w!==r.w||side===2&&h!==r.h))return reject('这个方向与相邻房间共用门洞，请保留连接边界。')
  if(r.items.some(o=>!fits(test,o)||(o.elevation||modelHeights[o.type])>ceiling)||modelOpenings(r).some(([, [side,start,len]])=>start+len>(side%2?h:w)))return reject('家具或门窗超出新尺寸。请先移动或缩小。')
  if(m.rooms.some(q=>q!==z&&intersect({x:z.x,y:z.y,w,h},{x:q.x,y:q.y,w:q.r.w,h:q.r.h})))return reject('新尺寸会与相邻房间重叠。')
  Object.assign(r,{w,h,ceiling});delete m.proposal;break
 }
 case 'arrange3':{
  const next=n===3?clone(m.proposal):jointArrange(r,n)
  if(!next)return reject('未找到完整可用的组合，请尝试解除部分锁定。')
  const count=next.items.filter(item=>{
   const prev=r.items.find(o=>o.id===item.id)
   return !prev||item.x!==prev.x||item.y!==prev.y||item.r!==prev.r||item.fine!==prev.fine
  }).length
  if(!count)return reject('当前已是这套摆法，或没有可调整的家具。')
  say('已联合调整 '+count+' 件家具，可撤销或切回原布局。')
  z.r=next;s.ids=[];break
 }
 case 'add3':{
  const obj=makeObj(arg)
  if(!placeNearest(r,obj,(r.w-obj.w)/2,(r.h-obj.h)/2))return reject('暂时没有足够空位。')
  s.ids=[obj.id];delete m.proposal;break
 }
 case 'lock3':{
  const locked=selected.some(p=>p.locked);selected.forEach(p=>p.locked=!locked);delete m.proposal;break
 }
 case 'remove3':if(o&&!o.locked){r.items.splice(r.items.indexOf(o),1);s.ids=[];delete m.proposal}break
 case 'set3':case 'turn3':{
  if(!o||o.locked)return reject('请先选一件未锁定的家具。')
  const q=a==='turn3'?{...o,r:(o.r+1)%4}:{...o,x:value('modelX'),y:value('modelY'),w:value('modelWidth'),h:value('modelDepth'),elevation:value('modelHeight')}
  if(!fits(r,q)||(q.elevation||modelHeights[q.type])>(r.ceiling||270))return reject('这个位置放不下，换个位置或缩小尺寸再试。')
  Object.assign(o,q);if(a==='set3')delete m.proposal;break
 }
 case 'nudge3':if(!groupMove(r,s.ids,[-5,0,0,5][n],[0,-5,5,0][n]))return reject('位置被占用、超出房间或包含锁定件。');break
 default:return false
 }
 if(a!=='style3')s.swatch=0
 s.remember(prev);return refresh()
}
