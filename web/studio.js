let scan=null,scanSource=null,photoWork=null,nine=false,scanGaps=[]
const subhead=(a,b='')=>'<div class="spread subhead"><h3>'+a+'</h3><small>'+b+'</small></div>'
function wideModal(title,html){
 modal(title,html)
 popup.classList.add('wideDialog')
}
function featureBar(){
 return btn('spin','<span class="spinBadge">360°</span><b>走拍与环拍建模</b><small>手机走拍 · 视频导入 · 自由漫游</small><span>开始扫描　›</span>','tourEntry')+'<div class="features">'+[
  ['pictures','Camera','拍照评分','实景试摆与测距'],
  ['scanIntro','Map','户型识别',room.floor?'切换房间与图纸批注':'房间、门窗与家具'],
  ['space3','Layers','三维空间','联合试摆与实景'],
  ['palace','LayoutDashboard','九宫分析','方位与家具分布'],
  ['ideas','Sparkles','改造清单','零成本与低预算'],
  ['liveReport','BookOpen','家居报告','前后对比与导出']
 ].map(([key,icon,title,desc])=>btn(key,ico(icon,20)+'<span><b>'+title+'</b><small>'+desc+'</small></span>','entry')).join('')+'</div>'
}
function scanIntro(){
 modal('户型识别','<p>选择俯视、摆正、墙体清晰的黑白平面图。系统会定位房间和门窗，尝试识别家具符号，直接在图上标出需要核对的地方。</p>'+
 (room.floor?btn('currentScan',ico('Layers')+'查看本户型的 '+room.floor.zones.length+' 个区域','button pale full'):'')+
 (planReview?btn('returnPlan','查看上次原图分析','button full'):'')+btn('scan',ico('Image')+'选择户型图','button green full')+btn('furnished','体验带家具的户型标注','button full pale')+btn('demoScan','试用四房分区示例','button full')+
 '<p class="sm">可识别横平竖直的墙线。小图、倾斜照片、开放式和异形空间建议手动框选。原图只在本次会话中保留。</p>')
}
function furnishedDemo(){
 const c=document.createElement('canvas');c.width=920;c.height=610
 const g=c.getContext('2d')
 g.fillStyle='#fffcf5';g.fillRect(0,0,920,610)
 g.lineWidth=14;g.strokeStyle='#303731';g.strokeRect(37,38,846,534)
 const line=(x,y,u,v)=>{g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()}
 line(510,38,510,572)
 g.fillRect(509-8,350,16,112);g.fillRect(172,29,162,18)
 g.lineWidth=2;g.strokeStyle='#515d55'
 for(let j=0;j<3;j++)line(171,33+j*5,335,33+j*5)
 line(510,462,398,462);g.beginPath();g.arc(510,462,112,Math.PI,1.5*Math.PI);g.stroke()
 function furniture(x,y,w,h){
  g.fillStyle='#e1eae2';g.fillRect(x,y,w,h);g.strokeRect(x,y,w,h)
 }
 furniture(72,63,191,244)
 furniture(81,73,77,42);furniture(172,73,79,42)
 line(72,130,263,130)
 furniture(416,372,54,57);line(420,381,465,381)
 furniture(617,75,215,87);line(684,75,684,162);line(757,75,757,162)
 furniture(668,225,119,62)
 startScan(c)
}
function demoScan(){
 const c=document.createElement('canvas');c.width=780;c.height=550
 const ctx=c.getContext('2d')
 ctx.fillStyle='#fffefa';ctx.fillRect(0,0,780,550);ctx.strokeStyle='#35413b';ctx.lineWidth=12;ctx.strokeRect(26,25,728,500)
 for(const [x,y,a,b] of [[342,25,342,173],[342,247,342,340],[342,405,342,525],[25,290,342,290],[342,321,485,321],[555,321,754,321]]){
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke()
 }
 ctx.lineWidth=2;ctx.strokeStyle='#8a958f'
 for(const [x,y] of [[342,173],[342,340]]){
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-64,y);ctx.arc(x,y,64,Math.PI,Math.PI/2,true);ctx.stroke()
 }
 startScan(c,true)
}
function startScan(canvas,demo=false){
 const boxes=traceFloor(canvas,!demo),id=Date.now()
 scanSource={canvas,id}
 scan={id,width:canvas.width,height:canvas.height,active:0,adding:false,mm:0,
  zones:boxes.map((b,i)=>({...b,name:demo?['主卧','客厅','书房','餐厅'][i]||'房间 '+(i+1):'房间 '+(i+1),note:''}))}
 if(demo||!boxes.length){if(!demo)planReview=null;scanDialog()}else startReview(canvas,null,null)
}
function zoneArt(f,img='',active=-1,gridOn=false){
 const {width:w,height:h,zones}=f
 const fs=clamp(Math.min(w,h)/26,5,39)
 return '<svg id="zones" viewBox="0 0 '+w+' '+h+'" xmlns="http://www.w3.org/2000/svg">'+rect(0,0,w,h,'#f7f6ef')+
 (img?'<image width="'+w+'" height="'+h+'" href="'+img+'"/>':'')+
 zones.map((z,i)=>{
  const cx=z.x+z.w/2,cy=z.y+z.h/2,sz=Math.min(fs,z.w/3,z.h/3.5),sel=i===active
  const text=(i+1)+' '+z.name.slice(0,7)
  return '<g data-zone="'+i+'">'+rect(z.x,z.y,z.w,z.h,sel?'#d39b4237':'#438e7320',1,sel?'#bb6436':'#468169',fs*.12)+
  rect(cx-Math.min(z.w*.47,sz*text.length*.58),cy-sz,Math.min(z.w*.94,sz*text.length*1.16),sz*1.75,sel?'#a6522f':'#255e49',sz*.35)+
  label(cx,cy+sz*.25,esc(text),Math.min(sz,z.w*.91/text.length),'white')+
   (z.note?circle(z.x+sz*.75,z.y+sz*.75,sz*.6,'#b35635')+label(z.x+sz*.75,z.y+sz*1.01,'注',sz*.71,'white'):'')+'</g>'
 }).join('')+(gridOn?zoneGrid(f.bounds):'')+'</svg>'
}
function zoneGrid({x,y,w,h}){
 return [1,2].map(i=>line('M'+(x+w*i/3)+' '+y+'v'+h+'M'+x+' '+(y+h*i/3)+'h'+w,'#ae5536',Math.max(1,w/350),'stroke-dasharray="6 4"')).join('')
}
function syncScan(){
 const z=scan.zones[scan.active]
 if(!z||!$('#zoneTitle'))return
 z.name=$('#zoneTitle').value.trim()||'房间 '+(scan.active+1)
 z.note=$('#zoneNote').value.trim()
 z.cw=Number($('#zoneWidth').value)||0;z.ch=Number($('#zoneHeight').value)||0
}
function scanDialog(){
 scan.removing=false
 const f=scan,z=f.zones[f.active],source=scanSource?.id===f.id?scanSource.canvas:null
 const cw=z?.cw||(z&&f.mm?Math.round(z.w*f.mm):'')
 const ch=z?.ch||(z&&f.mm?Math.round(z.h*f.mm):'')
 const html='<div class="spread"><span class="tag">'+f.zones.length+' 个区域</span><div class="tools">'+btn('zoneAdd',ico(f.adding?'X':'Plus',15)+(f.adding?'取消框选':'补画房间'),'text')+(z?btn('zoneRemove','删除此框','text danger'):'')+'</div></div>'+
 (f.adding?'<div class="notice">在图中从左上角向右下角拖动，为一个房间画框。</div>':'')+
 '<div class="scanMap">'+zoneArt(f,source?source.toDataURL('image/jpeg',.88):'',f.active)+'</div>'+
 (z?'<div class="chips">'+f.zones.map((v,i)=>btn('zone:'+i,(i+1)+' '+esc(v.name),'choice '+(i===f.active?'on':''))).join('')+'</div>'+
 '<div class="fields"><label>区域名称<input id="zoneTitle" maxlength="14" value="'+esc(z.name)+'"></label>'+field('zoneWidth','实宽 cm',cw,200,1200)+field('zoneHeight','进深 cm',ch,200,1200)+'</div>'+
 '<label>图上批注<input id="zoneNote" maxlength="100" value="'+esc(z.note)+'" placeholder="例：窗边有暖气，书柜不能移"></label>'+
 '<p class="sm">填实宽后按框的宽高比估算进深，均可改。切换前自动保留填写内容。房间按矩形处理，门窗须另行核准。</p>'+
 btn('useZone',z.layout?'继续编辑这间房':'载入此房间并核对门窗','button full green')+
 '<p class="sm">将自动保存当前布局。载入后可从「户型识别」切换其他房间。'+(source?'':'原图已清除，正在显示保存的轮廓。')+'</p>':
 '<div class="notice">没有找到封闭房间。请点“补画房间”，直接在户型图上划定范围。</div>')
 wideModal('核对户型与批注',html)
 if(z)$('#zoneWidth').oninput=()=>{$('#zoneHeight').value=Math.round(Number($('#zoneWidth').value)*z.h/z.w)||''}
 const svg=$('#zones')
 if(!f.adding){svg.onclick=e=>{const node=e.target.closest('[data-zone]');if(node)act('zone:'+node.dataset.zone)};return}
 svg.style.touchAction='none';svg.style.cursor='crosshair'
 let first=null,dragRect=null
 const at=e=>{const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());return [clamp(Math.round(p.x),0,f.width),clamp(Math.round(p.y),0,f.height)]}
 const bounds=e=>{const [x,y]=at(e);return {x:Math.min(x,first[0]),y:Math.min(y,first[1]),w:Math.abs(x-first[0]),h:Math.abs(y-first[1])}}
 svg.onpointerdown=e=>{
  first=at(e);svg.setPointerCapture(e.pointerId)
  dragRect=document.createElementNS('http://www.w3.org/2000/svg','rect')
  dragRect.setAttribute('fill','#a54e3438');dragRect.setAttribute('stroke','#a54e34');dragRect.setAttribute('stroke-width',Math.max(2,f.width/200));svg.append(dragRect)
 }
 svg.onpointermove=e=>{if(first){const b=bounds(e);for(const k of ['x','y','width','height'])dragRect.setAttribute(k,b[k]??b[k[0]])}}
 svg.onpointerup=e=>{
  if(!first)return
  const b=bounds(e);first=null;dragRect.remove()
  if(b.w<f.width*.035||b.h<f.height*.035)return error('范围太小，请重新画框。')
  syncScan();f.zones.push({...b,name:'房间 '+(f.zones.length+1),note:''});f.active=f.zones.length-1;f.adding=false;scanDialog()
 }
 svg.onpointercancel=()=>{first=null;dragRect?.remove()}
}
function roomOnly(r){
 const {floor,before,appliedKey,...rest}=r
 return clone(rest)
}
function editFloor(){
 scan=clone(room.floor)
 scan.zones[scan.active].layout=roomOnly(room)
 scan.zones[scan.active].cw=room.w;scan.zones[scan.active].ch=room.h
 scan.zones[scan.active].name=room.name
 scanDialog()
}
function useZone(){
 syncScan()
 const f=clone(scan),z=f.zones[f.active]
 if(!z.cw||!z.ch)return error('请先填写实际房间宽度和进深。')
 const w=value('zoneWidth'),h=value('zoneHeight')
 const r=z.layout||template(4)
 if(!z.layout){
  r.door=[2,Math.round(w*.09),85]
  r.win=[0,Math.round(w*.34),Math.round(w*.38)]
  r.pendingWall=true
 }
 r.w=w;r.h=h;r.name=z.name
 if(!z.layout&&z.marks){
  projectZone(r,z,f)
  r.markInfo='已按图载入 '+r.items.length+' 件家具。'+['door','win'].map(k=>{
   const count=z.marks.filter(o=>o.kind===k).length
   return (k==='door'?'门':'窗')+(count?(count>1?'有多处，暂取第一处':'已按图预填'):'未检出，使用占位值')
  }).join('，')+'。请核对尺寸、门窗和家具朝向。'
 }
 if(r.items.some(o=>!fits(r,o))||[r.door,r.win].some(([s,a,b])=>a+b>(s%2?h:w)))return error('已有门窗或家具超出新尺寸。请按原尺寸载入，移开家具后再改。')
 f.mm=w/z.w;f.bounds=boundsFor(f.zones);f.adding=false
 delete z.layout
 r.floor=f
 if(room.floor?.id===f.id){r.north=room.north;r.confirmed=room.confirmed}
 if(!archiveBeforeSwitch())return
 loadRoom(r)
 if(scanSource?.id===f.id){
  const c=document.createElement('canvas');c.width=z.w;c.height=z.h
  c.getContext('2d').drawImage(scanSource.canvas,z.x,z.y,z.w,z.h,0,0,z.w,z.h)
  bg=c.toDataURL('image/jpeg',.85);showBg=true;updatePlan()
 }
 if(r.pendingWall)settings()
}
function archiveBeforeSwitch(){
 const next=[{room:clone(room),date:Date.now(),notes:[]},...files]
 if(!write('files',next))return false
 files=next;return true
}
function photoIntro(){
 modal('拍照分析','<p>尽量用 1 倍镜头水平拍摄，让家具底部、两侧空地和门窗入镜。避开人脸、证件和镜中的隐私信息。</p>'+
 btn('spin','360° 环拍建模','button full pale')+btn('cam',ico('Camera')+'拍摄房间','button full green')+btn('pick',ico('Image')+'选择房间照片','button full')+
 (photoReview?btn('returnPhoto','查看上次原图分析','button pale full'):'')+(room.survey?btn('reviewPhoto','查看已保存的照片分析','button full pale'):'')+
 '<p class="sm">一张照片预览不同摆法、估算距离和添置预算。照片在本机处理。</p>')
}
function photoDialog(pic,stats,failed=false){
 photoWork={stats,pic,failed,answers:quickChecks.map(()=>0),included:pendingObjects.map(()=>true)}
 const list=pendingObjects.map((o,i)=>'<label class="tag"><input type="checkbox" name="found" value="'+i+'" checked> '+(i+1)+' '+catalog[o.kind][0]+' '+o.pct+'%</label>').join('')
 wideModal('补充现场体验','<div class="shot">'+pic+'<div>'+subhead('画面观察')+'<p>'+lightText(stats)+'</p><p class="sm">偏暗像素 '+stats.dark+'% · 高亮像素 '+stats.bright+'%。这是图像曝光线索，不能代替照度测量。</p><div class="chips">'+(list||'<small>'+(failed?'家具模型未能启动。':'未检出明确的家具。')+'可继续核对现场情况。</small>')+'</div></div></div>'+
 '<div id="signals">'+signalCard(pendingObjects,stats)+'</div>'+subhead('现场核对','可跳过不适用项')+'<div class="notice">问题按“是否存在困扰”回答。未知项不推断，不用照片猜测尺寸与门向。</div>'+
 quickChecks.map((q,i)=>'<div class="answer"><span>'+(i+1)+'　'+q[1]+'</span><div class="chips">'+['未知','有','没有','不适用'].map((a,j)=>btn('answer:'+i+','+j,a,'choice '+(!j?'on':''))).join('')+'</div>').join('')+
 '<div class="shotFoot"><div id="quickScore"></div>'+btn('photoResult','查看分析与改法','button green')+'</div>'+
 (list?btn('found','仅将勾选家具追加到当前房间','button full'):'')+btn('add','手动添加家具','text')+(photoReview?btn('returnPhoto','返回原图分析','text'):'') )
 popup.querySelectorAll('[name=found]').forEach(el=>el.onchange=()=>{$('#signals').innerHTML=signalCard(chosenObjects(),stats)})
 refreshShot()
}
function lightText(s){
 return s.dark>36?'画面偏暗，建议开帘或换个角度复拍，确认暗处实际是否好用。':s.bright>30?'高亮区域较多，建议避开逆光复拍，核对屏幕与镜面反光。':'未见大面积过暗或过亮。仍需在常用时段确认窗边和桌面。'
}
function refreshShot(){
 const res=photoResult(photoWork)
 $('#quickScore').innerHTML='<b>拍照体验分　'+(res.score??'待核对')+'</b><small>已核对 '+res.known+' 项，'+res.unknown+' 项未知</small>'
}
function surveyContent(p){
 const res=photoResult(p)
 return '<div class="reportLead"><strong>'+(res.score??'—')+'</strong><div><b>拍照体验分 · '+res.known+' 项已核实</b><p>100 分起，只扣已确认的困扰。未知 '+res.unknown+' 项，不适用 '+p.answers.filter(x=>x===3).length+' 项。</p></div></div>'+
 signalCard(p.items,p.stats)+'<p>'+lightText(p.stats)+' 暗部 '+p.stats.dark+'%，高亮 '+p.stats.bright+'%。</p><p>勾选家具　'+(p.items.map(o=>catalog[o.kind][0]).join('、')||'无')+'</p>'+
 quickChecks.map(([code,title,weight],i)=>'<div class="reportLine"><span>'+title+'</span><b>'+['未知','有　−'+weight,'没有','不适用'][p.answers[i]]+'</b></div>').join('')+
 res.found.map(([code])=>{const [free,item,a,b]=remedies[code];return '<div class="detail"><b>零成本</b>　'+free+'<p>低预算备选　'+item+'，估算 ¥'+a+'–'+b+'。</p></div>'}).join('')+
 '<p class="sm">体验分来自本次回答，与图纸的摆放规则分分开计算。仅比较核对项目相同的记录。估价仅供规划。</p>'
}
function finishShot(){
 if(!photoResult(photoWork).known)return error('至少核对一项“有”或“没有”，再生成体验分。')
 const picks=chosenObjects()
 photoWork.result={date:Date.now(),stats:photoWork.stats,answers:[...photoWork.answers],items:picks}
 wideModal('照片分析与改法','<div id="reportbody">'+surveyContent(photoWork.result)+'</div>'+
 btn('linkShot','关联到「'+esc(room.name)+'」并保存快照','button green full')+
 (picks.length?btn('putShot','关联并按画面位置试摆','button full')+'<p class="sm">按画面左右和底部位置估算，使用默认尺寸，重叠时移到附近空位。已有同款家具时选上方的“关联”。</p>':'')+
 btn('print',ico('Printer')+'打印这份分析','button full'))
}
function linkShot(add){
 const r=clone(room),p=photoWork.result
 let count=0
 if(add)for(const o of p.items)if(asFurniture(r,o,[0,0,1,1],true))count++
 r.survey=p
 const list=[{room:clone(r),date:Date.now(),notes:[]},...files]
 if(!write('files',list))return
 files=list;popup.close();commit(r)
 toast(add?'已保存，追加 '+count+' / '+p.items.length+' 件，请按现场调整。':'分析结果已写入本机档案与家居报告。')
}
function nineArt(r){
 const size=Math.min(r.w,r.h)/24
 return '<g pointer-events="none">'+palaces(r).map((cell,i)=>{
  const x=i%3*r.w/3,y=Math.floor(i/3)*r.h/3,cx=x+r.w/6,cy=y+r.h/6
  const trouble=cell.flags.length
  return rect(x,y,r.w/3,r.h/3,trouble?'#c97b4824':'#37674e14',0,'#32674e',1.2)+
   rect(cx-2.35*size,cy-size,4.7*size,1.8*size,trouble?'#985734ed':'#1b5546e6',size*.4)+
   label(cx,cy+size*.21,(r.confirmed?cell.name+' · '+cell.trigram:'格 '+(i+1)),size*.8,'white')
 }).join('')+'</g>'
}
function northExplanation(r){
 return r.confirmed?'图上北向顺时针 '+r.north+'°。按最近的 45° 匹配后天八卦，角度处在两向之间时仅作近似参照。':'尚未标北，只展示位置和物件。设置北向后可看各宫方位、卦名与五行。'
}
function nineTable(r,whole,interactive=false,index=4){
 return '<div class="palaces">'+palaces(r,whole).map((c,i)=>{
  let body='<small>'+(r.confirmed?c.num+' · '+c.element:'区域 '+(i+1))+(c.flags.length?'　'+c.flags.length+' 项':'')+'</small><b>'+(r.confirmed?(i===4?'中宫':c.name+' '+c.trigram):['左上','上方','右上','左侧','中心','右侧','左下','下方','右下'][i])+'</b><span>'+esc(c.things.join('、')||'留白')+'</span>'
  const cls='palace'+(c.flags.length?' warm':'')+(interactive&&i===index?' active':'')
  return interactive?btn('cell:'+i,body,cls):'<div class="'+cls+'">'+body+'</div>'
 }).join('')+'</div>'
}
let wholeNine=false
function palaceDialog(i=4){
 const r=room,whole=wholeNine&&r.floor,c=palaces(r,whole)[i]
 wideModal('九宫分析','<div class="spread"><div class="chips">'+btn('scope:0','当前房间','choice '+(!whole?'on':''))+(r.floor?btn('scope:1','全屋','choice '+(whole?'on':'')):'')+'</div>'+btn('northNine',ico('Compass',16)+'设置北向','text')+'</div>'+
 '<p class="sm">'+northExplanation(r)+'</p>'+nineTable(r,whole,true,i)+
 '<div class="detail"><b>'+(r.confirmed?c.trigram+' · '+c.element:'第 '+(i+1)+' 格')+'　'+esc(c.things.join('、')||'未放置物件')+'</b><p>'+(r.confirmed||i===4?c.advice:'可先检查这里是否有遮挡、重叠或不便取用的物件。')+'</p>'+
 c.flags.map(j=>btn('issue:'+j,'查看批注 '+(j+1)+'　'+issues(r)[j].title+ico('ChevronRight',14),'text')).join('')+'</div>'+
 (window.YiApp?btn('yiPalace:'+i,'周易 · 看这一宫的生活建议','button full'):'')+
 '<p class="sm">九等分以图纸外框为准，按'+(whole?'房间':'家具与门窗')+'中心归格。跨格物件只计一次。文化含义与布局评分分开。</p>'+
 (whole?'<div class="scanMap">'+zoneArt(r.floor,'',r.floor.active,true)+'</div>':btn('overlay',nine?'关闭九宫叠图':'叠加到平面图','button full green')))
}
function numberedOverlay(r,selected,enabled,readonly=false){
 if(!enabled)return ''
 const notes=issues(r),baseSize=clamp(Math.min(r.w,r.h)/28,9,20)
 return notes.map((f,i)=>{
  const obj=r.items.find(o=>o.id===f.id),b=box(obj)
  const rank=notes.slice(0,i).filter(k=>k.id===f.id).length
  const x=clamp(b.x+b.w-7-rank*baseSize*2.25,baseSize,r.w-baseSize),y=clamp(b.y+11,baseSize,r.h-baseSize)
  return '<g '+(readonly?'':'data-do="issue:'+i+'" role="button" tabindex="0" aria-label="查看批注 '+(i+1)+'" style="cursor:pointer"')+'>'+circle(x,y,baseSize,'#ac5b35','#fff9ec',2)+label(x,y+.34*baseSize,i+1,baseSize,'white')+'</g>'
 }).join('')
}
function arrows(a,b){
 if(!a||!b)return ''
 const col='#ab4b2a',sz=Math.min(a.w,a.h)/35
 return '<g pointer-events="none">'+a.items.map(o=>{
  const t=b.items.find(x=>x.id===o.id)
  if(!t||movement(o,t)==='保持原位')return ''
  const u=box(o),v=box(t),x=u.x+u.w/2,y=u.y+u.h/2,dx=v.x+v.w/2-x,dy=v.y+v.h/2-y
  const l=Math.hypot(dx,dy)
  if(l<sz*2)return circle(x,y,sz*1.5,col,'#fff',1)+label(x,y+sz*.36,'转',sz,'white')
  return '<g transform="translate('+x+' '+y+') rotate('+(Math.atan2(dy,dx)*180/Math.PI)+')">'+line('M0 0H'+(l-3),'white',sz*.56)+line('M0 0H'+(l-3),col,sz*.31)+circle(0,0,sz*.34,col,'white',1)+'<path d="M'+l+' 0l-'+sz*1.35+' -'+sz*.75+'v'+sz*1.5+'Z" fill="'+col+'"/></g>'
 }).join('')+'</g>'
}
let diagramIndex=0
function diagram(r,config={}){
 const pre='r'+(++diagramIndex)+'_'
 return '<div class="diagram">'+drawPlan(r,{view:true,...config}).replaceAll('id="roomsvg"','class="diagramSVG"').replace(/id="(\w+)"/g,'id="'+pre+'$1"').replaceAll('url(#','url(#'+pre)+'</div>'
}
function statusOf(r){
 if(r.before&&r.appliedKey===comparable(r))return {from:r.before,to:r,done:true}
 return {from:r,to:autoLayout(r),done:false}
}
function noteCards(a,b,limit,interactive=false,only=-1){
 const notes=annotate(a,b),shop=shopping(notes,limit)
 const html=notes.map((f,i)=>{
  if(only>=0&&i!==only)return ''
  const option=shop.rows[i]
  const name=esc(catalog[f.obj.type][0])
  const direction=f.move==='保持原位'?(f.obj.locked?'已固定 · 维持原位':f.solved?'随其他家具调整':'暂时保留，现场核实'):name+' · '+f.move
  return '<article class="change"><div class="row"><span class="pin">'+(i+1)+'</span><b>'+f.title+'</b><span class="tag">'+f.term+'</span></div><p>'+f.why+'</p><p class="move">'+direction+'</p><p><b>零成本</b>　'+option.free+'</p>'+
   '<p><b>低预算</b>　'+option.item+'，约 ¥'+option.min+'–'+option.max+'。'+(option.include?'<em>已纳入预算</em>':option.repeated?'同类合并计价。':'不计入本次预算。')+'</p>'+
   (interactive?btn('issue:'+i,'在图上查看这项调整 '+ico('ChevronRight',15),'text'):'')+'</article>'
 }).join('')
 return '<div class="cost"><div><b>不添置 ¥0</b><small>先尝试原有家具</small></div><div><b>可选添置 ¥'+shop.lo+(shop.hi===shop.lo?'':'–'+shop.hi)+'</b><small>总上限 ¥'+limit+'，按建议顺序取舍</small></div></div>'+
 '<p class="sm">价格为方案估算，不是商家报价。按单项上限累计，同类只计一份。移动家具不含人工费。</p>'+
 (html||'<div class="detail">'+(a.items.length?'本次检查未发现需要调整的项目。可按原布局试用，优先核对开门和起身空间。':'先标门窗和家具，再生成具体位置建议。')+'</div>')
}
function ideasDialog(){
 const r=room,limit=r.limit??100,target=autoLayout(r)
 wideModal('改造清单','<div class="chips">'+[0,50,100,200].map(v=>btn('budget:'+v,v?'¥'+v:'零成本','choice '+(v===limit?'on':''))).join('')+'</div>'+
  '<div class="fields">'+field('customBudget','可选添置上限（元）',limit,0,9999)+'<div>'+btn('amount','重算清单','button pale')+'</div></div>'+
  noteCards(r,target,limit,true)+(issues(room).length?btn('tryPlan',ico('Sparkles')+'一键预览调整','button green full'):'')+btn('liveReport','查看家居报告','button full'))
}
function detailIssue(issue){
 const i=issues(room).findIndex(f=>f.id===issue.id&&f.code===issue.code)
 const v=suggest(room,issue),target=clone(room)
 if(v)target.items[target.items.findIndex(o=>o.id===v.id)]=v
 const item=room.items.find(o=>o.id===issue.id),a=box(item)
 const hit=rect(a.x-4,a.y-4,a.w+8,a.h+8,'#ce704520',3,'#ad5732',3)
 const drawing=diagram(room).replace('</svg>',hit+arrows(room,target)+'</svg>')
 wideModal('批注 '+(i+1)+' · '+issue.title,drawing+
  (v?btn('single:'+issue.id+','+issue.code,ico('Move')+'预览这项调整','button full green'):'<div class="notice">'+(item.locked?'该家具已固定。':'当前没有更合适的可用位置。')+'先试下面的零成本做法。</div>')+
  btn('select:'+item.id,ico('Pencil')+'编辑或固定这件家具','button full')+
  noteCards(room,target,room.limit??100,false,i)+btn('ideas','查看全部改造清单','text'))
}
function homeReport(r,notes=[]){
 const {from:a,to:b,done}=statusOf(r)
 const changes=issues(a).length-issues(b).length
 const f=r.floor
 let html='<div class="reportCover"><small>卜运居　/　家居报告　　'+new Date().toLocaleDateString('zh-CN')+'</small><h2>'+esc(r.name)+'</h2><p>'+r.w+' × '+r.h+' cm　·　'+r.items.length+' 件家具　·　'+r.goal+'优先</p></div>'
 if(r.pendingWall)html+='<div class="notice">门窗尚未核对，图中为初始示意位置。请先在「门窗」中按实际情况确认。</div>'
 html+=subhead('01　家具摆放检查',done?'已应用方案':'建议预览')+
 '<div class="reportLead"><strong>'+scoreOf(a)+' → '+scoreOf(b)+'</strong><div><b>布局分 · '+(done?'已减少':'可减少')+changes+' 项提醒</b><p>调整后仍有 '+issues(b).length+' 项需核对</p></div></div>'+
 '<div class="twoplans"><div>'+diagram(a)+'<small>原布局 · 编号对应下方批注</small></div><div>'+diagram(b,{old:a,markers:false})+'<small>调整后 · 虚框为原位，箭头示意移动</small></div></div>'+
 '<p class="sm">100 分起，按项目扣减。'+(issues(a).map((f,i)=>'第 '+(i+1)+' 项 −'+f.weight).join('，')||'暂无扣分项')+'。空房间不评分。柜前 40 cm、座后 35 cm 为试摆假设，实际以现场为准。</p>'+
 subhead('02　逐项批注与改造方案')+noteCards(a,b,r.limit??100)+
 '<div class="stay">'+subhead('03　单间九宫分布','按当前布局')+nineTable(r,false)+'<p class="sm">'+northExplanation(r)+'按家具中心归格，文化说明不影响分数。</p></div>'+
 palaces(r).filter(c=>c.things.length).map(c=>'<div class="reportLine"><b>'+(r.confirmed?c.trigram+' · '+c.name:'第 '+(c.i+1)+' 格')+'</b><span>'+esc(c.things.join('、'))+(r.confirmed?'。'+c.advice:'')+'</span></div>').join('')+
 '<div class="placement">'+subhead('04　改后位置核对','从图纸左上角测量')+b.items.map(o=>'<div class="reportLine"><b>'+catalog[o.type][0]+(o.locked?'（固定）':'')+'</b><span>距左 '+o.x+' cm　距上 '+o.y+' cm　旋转 '+o.r*90+'°</span></div>').join('')+'</div>'
 if(f)html+='<div class="stay">'+subhead('附页　全屋分区与逐房批注')+'<div class="scanMap">'+zoneArt(f,'',f.active,true)+'</div></div>'+f.zones.map((z,i)=>{
  const layout=f.active===i?r:z.layout,fs=layout?issues(layout):[]
  return '<article class="change"><b>'+(i+1)+'　'+esc(z.name)+'</b><p>'+esc(z.note||'尚无现场备注')+'</p><p>'+(layout?.items.length?'布局分 '+scoreOf(layout)+'　'+(fs.map((q,k)=>(k+1)+'　'+q.action+'。'+remedies[q.code][0]).join('<br>')||'暂未发现冲突'):'待布置家具，未评分。')+'</p>'+(layout?.items.length&&i!==f.active?diagram(layout):'')+'</article>'
 }).join('')+nineTable(r,true)
 if(r.survey)html+=subhead('附页　房间照片核对',new Date(r.survey.date).toLocaleDateString('zh-CN'))+surveyContent(r.survey)
 if(notes.length)html+=subhead('回访记录')+notes.map(n=>'<p>'+new Date(n.date).toLocaleDateString()+'　'+['更顺手','没变化','更别扭','还没试'][n.feeling]+'　'+esc(n.text)+'</p>').join('')
 html+='<p class="detail">试摆前量好家具、门扇和插座位置。试用 48 小时后，回到档案记录是否顺手。文化内容仅作居住偏好参考，不预测吉凶或健康结果。</p>'
 wideModal('家居报告','<div class="reportTools">'+btn('print',ico('Printer')+'打印 / 保存 PDF','button green')+'</div><div id="reportbody">'+html+'</div>')
}
function studioAction(a,arg){
 const index=Number(arg)
 switch(a){
 case 'gapDoor':setGap('door',index);break
 case 'gapWin':setGap('win',index);break
 case 'pictures':photoIntro();break
 case 'answer':{
  const [i,v]=arg.split(',').map(Number)
  photoWork.answers[i]=v
  popup.querySelectorAll('.answer')[i].querySelectorAll('button').forEach((b,k)=>b.classList.toggle('on',v===k));refreshShot();$('#formError').textContent='';break
 }
 case 'photoResult':finishShot();break
 case 'linkShot':case 'putShot':linkShot(a==='putShot');break
 case 'reviewPhoto':wideModal('已保存的照片分析',surveyContent(room.survey)+btn('forgetPhoto','从当前草稿移除','button danger full'));break
 case 'forgetPhoto':{let r=clone(room);delete r.survey;popup.close();commit(r);break}
 case 'scanIntro':scanIntro();break
 case 'furnished':furnishedDemo();break
 case 'demoScan':demoScan();break
 case 'scan':importMode='scan';if(native)location.href='qiheng:photo';else $('#photo').click();break
 case 'currentScan':editFloor();break
 case 'zone':syncScan();scan.active=index;scan.adding=false;scanDialog();break
 case 'zoneAdd':syncScan();scan.adding=!scan.adding;scanDialog();break
 case 'zoneRemove':{
  const z=scan.zones[scan.active]
  if(z?.layout&&!scan.removing){scan.removing=true;return error('此框已有房间布局，再点一次删除确认。原档案不变。')}
  scan.removing=false;scan.zones.splice(scan.active,1);scan.active=0;scanDialog();break
 }
 case 'useZone':useZone();break
 case 'palace':wholeNine=false;palaceDialog();break
 case 'yiPalace':popup.close();window.YiApp.palace(index,wholeNine);break
 case 'scope':wholeNine=!!index;palaceDialog();break
 case 'cell':palaceDialog(index);break
 case 'northNine':modal('设置北向','<p>从图纸上方顺时针转到正北的角度。北在右侧填 90°，北在上方填 0°。请依据北箭头或现场测量。</p>'+field('palNorth','角度 °',room.north,0,359)+btn('applyNorth','更新九宫','button green full'));break
 case 'applyNorth':{const r=clone(room);r.north=value('palNorth');r.confirmed=true;commit(r);palaceDialog();break}
 case 'overlay':nine=!nine;grid=false;popup.close();render();break
 case 'ideas':if(room.pendingWall)settings();else ideasDialog();break
 case 'budget':case 'amount':{const r=clone(room);r.limit=a==='amount'?value('customBudget'):index;commit(r);ideasDialog();break}
 case 'tryPlan':popup.close();act('preview');break
 case 'liveReport':homeReport(room);break
 default:return false
 }
 return true
}


// Pixel coverage is a property of the photo, never a measurement of free floor area.
function viewSignals(objects,stats){
 const list=objects.filter(o=>o.bounds)
 if(!list.length)return null
 const cells=40
 let center=0,occupied=0,open=0,close=0
 for(let j=0;j<cells;j++)for(let i=0;i<cells;i++){
  const x=(i+.5)/cells,y=(j+.5)/cells
  const filled=list.some(o=>{const [a,b,w,h]=o.bounds;return x>=a&&x<a+w&&y>=b&&y<b+h})
  if(filled)occupied++
  if(x>.32&&x<.68&&y>.50){center++;if(filled)close++;else open++}
 }
 const cover=Math.round(100*close/center),area=Math.round(100*occupied/(cells*cells))
 const lightPenalty=Math.min(15,Math.round((stats.dark+stats.bright)*.24))
 const centerPenalty=Math.round(cover*.27),areaPenalty=Math.round(Math.max(0,area-50)*.18)
 const largest=list.reduce((a,b)=>a.bounds[2]*a.bounds[3]>b.bounds[2]*b.bounds[3]?a:b)
 const [x,y,w,h]=largest.bounds
 const where=(x+w/2<.36?'左侧':x+w/2>.64?'右侧':'中部')
 const name=catalog[largest.kind][0]
 const tips={
  bed:'从门口另拍一张，确认开门时能否直接看到枕头。若在意私密性，先试错开床位。',
  chair:'把单椅推回平常的位置，从入口走一遍，看看有没有绕路。',
  sofa:'在沙发两端试坐，确认能否自然看到来人，再决定是否调整沙发方向。',
  plant:'试把盆栽移到走道外，留意枝叶会不会挡住窗扇。',
  table:'将桌边小件收起，试走桌边的实际通道，再决定是否挪桌。'
 }
 return {score:100-lightPenalty-centerPenalty-areaPenalty,cover,area,lightPenalty,centerPenalty,areaPenalty,name,where,tip:tips[largest.kind]||'检查这件家具周围的活动空间。'}
}
function signalCard(objects,stats){
 const v=viewSignals(objects,stats)
 if(!v)return '<p class="sm">没有可用的家具框，暂不计算画面分。可继续做现场核对。</p>'
 return '<div class="detail"><b>画面观察分　'+v.score+' / 100</b><p>画面'+v.where+'的'+v.name+'占比最大。'+v.tip+'</p><p class="sm">中下方被家具框覆盖 '+v.cover+'%（−'+v.centerPenalty+'），整体框占比 '+v.area+'%（−'+v.areaPenalty+'），极亮与极暗像素（−'+v.lightPenalty+'）。分数只描述这张照片的视觉留白与曝光，不能判定实际通道宽度。</p></div>'
}
function chosenObjects(){
 return [...popup.querySelectorAll('[name=found]:checked')].map(el=>pendingObjects[el.value])
}
// Find interruptions in the wall strip adjacent to a rectangular zone.
// A gap may be a door, a window or missing ink; require explicit confirmation.
function possibleOpenings(canvas,z){
 const {width:W,height:H}=canvas,ctx=canvas.getContext('2d'),pix=ctx.getImageData(0,0,W,H).data
 const output=[]
 for(let s=0;s<4;s++){
  const len=s%2?z.h:z.w,depth=clamp(Math.round(Math.min(W,H)*.016),4,16)
  let run=0,present=0,gaps=[]
  for(let i=0;i<=len;i++){
   let ink=0
   if(i<len)for(let d=-1;d<depth;d++){
    const x=s===1?z.x+z.w+d:s===3?z.x-d-1:z.x+i
    const y=s===0?z.y-d-1:s===2?z.y+z.h+d:z.y+i
    if(x<0||y<0||x>=W||y>=H)continue
    const p=(y*W+x)*4
    if(pix[p]+pix[p+1]+pix[p+2]<390)ink++
   }
   if(i===len||ink>=2){
    if(run>=len*.09&&run<=len*.54)gaps.push([s,(i-run)/len,run/len])
    run=0;present++
   }else run++
  }
  if(present>len*.42)output.push(...gaps)
 }
 return output
}
function setGap(kind,index){
 const [s,a,b]=scanGaps[index],len=value(s%2?'rh':'rw')
 const size=clamp(Math.round(len*b),30,Math.min(800,len))
 $('#'+kind+'s').value=s
 $('#'+kind+'a').value=clamp(Math.round(a*len),0,len-size)
 $('#'+kind+'b').value=size
}
function gapChoices(){
 const f=room.floor
 if(!f||scanSource?.id!==f.id)return ''
 scanGaps=possibleOpenings(scanSource.canvas,f.zones[f.active])
 if(!scanGaps.length)return '<p class="sm">未识别到可靠的墙线缺口，请手工核对下方门窗。</p>'
 return '<div class="detail"><b>识别到 '+scanGaps.length+' 处墙线缺口</b><p class="sm">可能是门、窗或断线。选中后填入估算值，保存前请复核。</p>'+scanGaps.map(([s,a,b],i)=>'<div class="spread"><small>'+walls[s]+' · 起点 '+Math.round(a*100)+'% · 宽 '+Math.round(b*(s%2?room.h:room.w))+' cm</small><div class="chips">'+btn('gapDoor:'+i,'设为门','text')+btn('gapWin:'+i,'设为窗','text')+'</div></div>').join('')+'</div>'
}

