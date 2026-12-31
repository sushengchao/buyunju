const $=s=>document.querySelector(s),app=$('#app'),popup=$('#popup')
const native=location.hostname==='appassets.androidplatform.net'
window.receivePickedImage=async()=>{
 try{
  const blob=await (await fetch('/picked?t='+Date.now(),{cache:'no-store'})).blob()
  await readImage({files:[blob]})
 }catch{error('无法载入相机图片，请从相册重试。')}
}
window.backToPlan=()=>{
 if(popup.open)popup.close()
 else if(tab!=='home')act('home')
 else if(preview)act('cancel')
 else if(selection)act('deselect')
 else location.href='qiheng:exit'
}
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
function ico(name,size=18){
 const tree=icons[name]
 if(!tree)throw Error('Missing icon '+name)
 return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">`+tree.map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>'
}
const btn=(act,body,cls='',title='',dis=false)=>`<button type="button" data-do="${act}" class="${cls}" ${title?'aria-label="'+title+'" title="'+title+'"':''} ${dis?'disabled':''}>${body}</button>`
const sq=(act,icon,title,dis=false,on=false)=>btn(act,ico(icon),'square'+(on?' on':''),title,dis)
const badge=(name,n='')=>'<span class="badge">'+ico(name,22)+(n?'<span class="pin">'+n+'</span>':'')+'</span>'
const goals=['舒适','隐私','专注','通行'],walls=['上墙','右墙','下墙','左墙']
const modal=(title,content)=>{popup.classList.remove('wideDialog','compareDialog');popup.innerHTML='<div class="spread"><h2>'+title+'</h2>'+sq('close','X','关闭')+'</div>'+content+'<div id="formError" class="danger" role="alert"></div>';if(!popup.open)popup.showModal();popup.scrollTop=0}
function error(t){if(popup.open)$('#formError').textContent=t;else toast(t)}
let timer
function toast(t){clearTimeout(timer);$('#toast').textContent=t;$('#toast').style.display='block';timer=setTimeout(()=>$('#toast').style.display='none',2800)}
function read(k,d){try{return JSON.parse(localStorage.getItem('qiheng-'+k))??d}catch{return d}}
function write(k,v){try{localStorage.setItem('qiheng-'+k,JSON.stringify(v));return true}catch{error('本机存储不可用，请检查剩余空间或浏览器权限');return false}}
let room=read('draft',template()),files=read('files',[]),tab='home',selection='',undo=[],redo=[],preview=null,original=false,grid=false,zoom=1,bg='',photoData='',newKind=0,drag=null,pan=[0,0],savedPos=0
const current=()=>preview&&!original?preview:room
function commit(next){
 if(next.floor)Object.assign(next.floor.zones[next.floor.active],{name:next.name,cw:next.w,ch:next.h})
 if(next.before&&comparable(next)!==next.appliedKey){delete next.before;delete next.appliedKey}
 undo.push(room);if(undo.length>40)undo.shift();redo=[];room=next;preview=null;original=false;write('draft',room);render()
}
function loadRoom(r){
 nine=false;photoWork=null;pendingObjects=[];if(scanSource?.id!==r.floor?.id)scanSource=null
 room=clone(r);selection='';undo=[];redo=[];grid=false;zoom=1;pan=[0,0];preview=null;bg='';photoData='';if(review===photoReview)review=null;photoReview=null;photoWork=null;pendingObjects=[];tab='home';write('draft',room);popup.close();render();window.scrollTo(0,0)
}
function saveFile(r=room){
 const file={room:clone(r),date:Date.now(),notes:[]}
 const list=[file,...files]
 if(!write('files',list))return
 files=list;toast('已保存到空间档案，可随时查看和回访');render()
}
const scoreOf=r=>r.items.length?Math.max(0,100-issues(r).reduce((s,f)=>s+f.weight,0)):'—'
function scoreBlock(r){
 const score=scoreOf(r)
 return '<div class="score"><div class="ring"><svg width="76" height="76" viewBox="0 0 76 76">'+circle(38,38,33,'none','#d8e6d7',6)+circle(38,38,33,'none','#34775b',6).replace('<circle','<circle transform="rotate(-90 38 38)" stroke-dasharray="'+(Number(score)||0)*2.07345+' 210" stroke-linecap="round"')+'</svg><b>'+score+'</b></div><div><h3>'+(issues(r).length?'还有提升空间':r.items.length?'布局检查通过':'等待布置')+'</h3><p>'+(r.items.length?'已检查 '+r.items.length+' 件家具与门窗关系':'添加家具后开始检查')+'</p></div></div>'
}
const topics=[
 ['Armchair','背有靠','坐下能看到门吗？','布置书桌时，先坐下看一眼入口。若总被身后的人打断，可以试试转动桌椅，给身后留一处稳定的边界。桌子挪不动时，先斜转座椅，注意屏幕反光。'],
 ['DoorOpen','藏与露','从门口能看到什么？','开门时留意视线会落在哪里。想保留私密感，可以尝试把床移出门口直视范围。也可以只把衣物移到现有柜子里。'],
 ['SunMoon','阴阳与动静','休息和工作如何切换？','把明与暗、忙碌与安静看作两组可调的偏好。一室多用时，试试在收工后收起文件，保留舒适的照明，给自己一个切换状态的提示。'],
 ['Palette','五行与配色','用已有物品试一组颜色','木、火、土、金、水可分别借用青绿、暖红、土黄、素白和深蓝黑的色彩意象。先用已有抱枕或桌垫试色，觉得不喜欢就换一组。'],
 ['Footprints','明堂与动线','进门有没有多绕一步？','先让门正常打开，再按日常习惯走向卧室。记录容易碰到的鞋凳或边柜。优先把散物收好，保留换鞋和家人通行的空间。'],
 ['Compass','方位与八卦','如何读方位图？','本工具从房间中心划分八个等角扇区。图上北方由你手动设置。后天八卦常用对应为北坎、东北艮、东震、东南巽、南离、西南坤、西兑、西北乾。方位仅作阅读参照，不参与评分。']]
function showTopic(i){let [icon,title,q,desc]=topics[i];modal(title,badge(icon)+'<h3>'+q+'</h3><p>'+desc+'</p>'+(i===3?'<div style="display:flex;height:42px;border-radius:10px;overflow:hidden">'+['#5c8062','#a64b39','#cb9b50','#eeeadd','#263749'].map(c=>'<div style="background:'+c+';flex:1"></div>').join('')+'</div>':'')+'<div class="detail">传统文化提供一种观察角度。是否改变，以你的生活习惯、现场条件和感受为准。</div>'+btn('close','知道了','button full green'))}
function render(){
 window.hubTab?.()
 $('#tabs').innerHTML=[['home','LayoutDashboard','空间布局'],['files','Folders','空间档案'],['learn','BookOpen','风水小课']].map(([key,icon,name])=>btn(key,ico(icon)+name,tab===key?'on':'')).join('')
 if(tab==='files')return renderFiles()
 if(tab==='learn'){
 app.innerHTML='<div class="headline"><div><h1>风水小课</h1><p>用传统文化的视角，重新观察日常起居。</p></div></div><div class="grid files info">'+topics.map(([icon,title,q,desc],i)=>'<article class="panel pane">'+badge(icon)+'<h2>'+title+'</h2><p>'+q+'</p>'+btn('topic:'+i,'展开阅读'+ico('ArrowRight',15),'text')+'</article>').join('')+'</div><div class="row bottom">文化内容仅供参考，不预测运势或健康结果。</div>';return
 }
 const r=current(),sel=r.items.find(v=>v.id===selection)
 app.innerHTML=`<div class="headline"><div><div class="row"><h1>${esc(room.name)}</h1>${sq('settings','ChevronDown','编辑空间信息',!!preview)}<span class="tag">${room.confirmed?'已设北向':'自由布局'}</span></div>
 <p>${(room.w/100).toFixed(1)} × ${(room.h/100).toFixed(1)} m　/　${(room.w*room.h/10000).toFixed(1)} ㎡　/　${room.items.length} 件家具</p></div>
 <div class="row">${preview?btn('cancel',ico('X')+'退出预览','button'):btn('import',ico('ScanLine')+'导入<span class="wide">图片</span>','button')+btn('save',ico('BookmarkPlus')+'保存<span class="wide">方案</span>','button')}</div></div>
 ${preview?'':featureBar()}
 ${room.pendingWall?'<div class="notice">门窗位置待确认。'+btn('settings','请先核对门窗','text')+'</div>':''}
 <div class="layout"><div class="panel workspace">
 <div class="bar">${preview?'<div class="tools">'+btn('orig','原布局','choice '+(original?'on':''))+btn('after','调整后','choice '+(!original?'on':''))+'</div><span class="chip">方案预览</span>':
 '<div class="tools">'+btn('add',ico('Plus',17)+'家具','choice on')+btn('settings',ico('DoorOpen',17)+'门窗','choice')+btn('grid',ico('Compass',17)+'方位','choice '+(grid?'on':''))+'</div><div class="tools">'+sq('undo','Undo2','撤销',!undo.length)+sq('redo','Redo2','重做',!redo.length)+'<span class="sep"></span>'+sq('layers','Layers','图层与底图')+'</div>'}</div>
 <div class="board"><div id="canvas"></div><button class="compass" data-do="north" aria-label="设置北向"><span>北</span><svg viewBox="0 0 44 44"><g transform="rotate(${room.north} 22 22)">${circle(22,22,20,'#fffefa','#b6c2b6')}${repeat(16,i=>line('M22 2v3','#819084',1,'transform="rotate('+i*22.5+' 22 22)"'))}<path d="M22 6L28 25L22 21L16 25Z" fill="#bc593d"/><path d="M22 38L28 21L22 24L16 21Z" fill="#344a42"/></g></svg></button>
 <div class="zoom">${btn('minus',ico('Minus',14),'','缩小',zoom<=.7)}${btn('reset',Math.round(zoom*100)+'%','','恢复比例')}${btn('plus',ico('Plus',14),'','放大',zoom>=2)}</div></div>
 <div class="legend"><span><i class="wall"></i>墙体</span><span><i class="door"></i>门</span><span><i class="window"></i>窗户</span><span><i class="pin">1</i>建议点</span><span class="last">${preview?'虚线框表示原位置':ico('Move',15)+'拖动家具调整位置'}</span></div></div>
 <aside id="aside" class="panel">${preview?previewPanel():sel?editPanel(sel):room.pendingWall?'<h2>核对门窗后开始分析</h2><p>已提取房间轮廓。请核对自动预填的门窗和占位值。</p>'+btn('settings','核对门窗','button full green'):insight(r)}</aside></div>
 <div class="row bottom">${ico('ShieldCheck',15)} 仅保存在本机　·　布局建议仅供生活与文化参考 ${btn('about','说明','text')}</div>`
 updatePlan()
}
let showMarks=true,showBg=true
function updatePlan(){
 const el=$('#canvas');if(!el)return

 el.innerHTML=drawPlan(current(),{selected:selection,markers:showMarks,grid,nineMode:nine,old:preview&&!original?room:null,bg:showBg?bg:'',view:!!preview})
 el.style.transform='translate('+pan[0]+'px,'+pan[1]+'px) scale('+zoom+')'
}
function insight(r){
 let checks=issues(r)
 return '<div class="spread"><h2>布局分析</h2>'+btn('score',ico('CircleHelp',15)+'评分说明','text')+'</div>'+scoreBlock(r)+
 '<div class="fold"><div class="spread"><h3>调整建议 <span class="sm">（'+checks.length+'）</span></h3>'+btn('goal',ico('SlidersHorizontal',15)+esc(r.goal)+'优先','text')+'</div>'+
 (checks.map((f,i)=>btn('issue:'+i,badge(catalog[r.items.find(o=>o.id===f.id).type][3],i+1)+'<span><strong>'+f.title+'</strong><p>'+f.action+'</p></span>'+ico('ChevronRight',16),'hint')).join('')||'<div class="detail">'+(r.items.length?'当前规则未发现冲突。请在现场核对门扇、抽屉和拉椅空间。':'从「+ 家具」开始，也可以导入房间照片。')+'</div>')+'</div>'+
 btn('topic:'+(r.kind===0?1:r.kind===1?0:4),ico('BookOpen',20)+'<span><b>风水小课 · '+topics[r.kind===0?1:r.kind===1?0:4][1]+'</b><p>'+topics[r.kind===0?1:r.kind===1?0:4][2]+'</p></span>'+ico('ChevronRight',15),'culture')+
 btn(checks.length?'preview':r.items.length?'save':'add',ico(checks.length?'Sparkles':'Plus')+(checks.length?'一键调整 · 先预览':r.items.length?'保存当前布局':'添加家具'),'button green full')
}
function previewPanel(){
 const changes=preview.items.map((v,i)=>{
  const move=movement(room.items[i],v)
  if(move==='保持原位')return ''
  return '<div><b>'+catalog[v.type][0]+'</b><p>'+move+'</p></div>'
 }).join('')
 return '<div class="spread"><h2>优化方案</h2><span class="tag">沿用现有家具</span></div>'+scoreBlock(current())+'<div class="fold"><h3>布局分 '+scoreOf(room)+' → '+scoreOf(preview)+'</h3><p class="sm">位移按物件外框左上角计算，请先现场核尺。</p><div class="previewList">'+(changes||'暂无合适的新位置。')+'</div></div>'+
 (issues(preview).length?'<div class="notice">仍有 '+issues(preview).length+' 项待核实。可点击原布局中的建议查看替代方案。</div>':'')+
 '<p class="sm">移动过的家具已避开重叠、越界和门口预留区。实际通行和用电条件请现场确认。</p>'+btn('apply',ico('Check')+'应用方案','button green full')+btn('cancel','保留原布局','text')
}
function field(id,name,v,min,max){return '<label>'+name+'<input id="'+id+'" type="number" min="'+min+'" max="'+max+'" value="'+v+'" step="1"></label>'}
function option(id,name,v,arr){return '<label>'+name+'<select id="'+id+'">'+arr.map((a,i)=>'<option value="'+i+'" '+(i===v?'selected':'')+'>'+a+'</option>').join('')+'</select></label>'}
function value(id){let el=$('#'+id);if(el.value===''||!el.checkValidity())throw Error('请检查「'+el.parentElement.firstChild.textContent+'」的输入范围 '+el.min+'–'+el.max);return Number(el.value)}
function editPanel(o){
 return '<div class="spread"><div class="row">'+badge(catalog[o.type][3])+'<h2>'+catalog[o.type][0]+'</h2></div>'+sq('deselect','X','完成编辑')+'</div>'+
 '<div class="notice">'+(o.locked?'已固定，优化时保持原位。':'可拖动调整位置，也可以输入精确尺寸。')+'</div><div class="fold"><fieldset style="padding:0;border:0;margin:0;min-width:0" '+(o.locked?'disabled':'')+'><div class="fields">'+field('fw','原宽 cm',o.w,20,800)+field('fh','原深 cm',o.h,10,800)+'</div><div class="fields">'+field('fx','距左墙 cm',o.x,0,room.w)+field('fy','距上墙 cm',o.y,0,room.h)+'</div>'+option('fr','旋转角度',o.r,['0°','90°','180°','270°'])+
 '<div class="row" style="margin-top:12px">'+btn('rotate',ico('RotateCw')+'转 90°','button')+btn('editDone','更新尺寸与位置','button pale')+'</div></fieldset></div><div class="edit-actions">'+btn('lock',ico(o.locked?'LockOpen':'Lock')+(o.locked?'取消固定':'固定位置'),'button')+btn('remove',ico('Trash2')+'移除','button danger','',o.locked)+'</div>'+btn(o.locked?'deselect':'done','完成编辑','button full green')
}
function editItem(rotate,done){
 let n=clone(room),o=n.items.find(x=>x.id===selection)
 if(!o||o.locked)return
 Object.assign(o,{x:value('fx'),y:value('fy'),w:value('fw'),h:value('fh'),r:(value('fr')+(rotate?1:0))%4})
 const a=box(o);o.x=clamp(o.x,0,n.w-a.w);o.y=clamp(o.y,0,n.h-a.h)
 if(!fits(n,o))return error('放不下或与其他家具重叠，请调整尺寸或移到空位。')
 if(done)selection=''
 commit(n)
}
function settings(){
 const side=(key,title)=>'<h3>'+title+'</h3><div class="fields">'+option(key+'s','所在墙面',room[key][0],walls)+field(key+'a','起点 cm',room[key][1],0,1200)+field(key+'b','宽度 cm',room[key][2],30,800)+'</div>'
 modal('编辑空间',(room.pendingWall?'<p class="notice">'+esc(room.markInfo||'未识别的门窗使用占位值，请复核。')+'</p>':'')+'<label>空间名称<input id="rName" maxlength="24" value="'+esc(room.name)+'"></label><div class="fields">'+field('rw','房间宽度 cm',room.w,200,1200)+field('rh','房间进深 cm',room.h,200,1200)+'</div>'+gapChoices()+side('door','房门')+side('win','窗户')+'<p class="sm">水平墙的起点从左向右量，竖直墙从上向下量。单间支持一扇内开门和一扇窗。改小房间前，请先挪开越界的家具。</p>'+btn('setRoom','更新空间','button green full'))
}
function setRoom(){
 const n=clone(room)
 n.name=$('#rName').value.trim()||'我的空间';n.w=value('rw');n.h=value('rh')
 for(const k of ['door','win']){
  const a=n[k]=['s','a','b'].map(v=>value(k+v))
  if(a[1]+a[2]>(a[0]%2?n.h:n.w)||k==='door'&&a[2]>(a[0]%2?n.w:n.h))return error('门窗位置超过墙长，请检查起点和宽度。')
 }
 if(n.door[0]===n.win[0]&&intersect(wallBox(n,n.door,1),wallBox(n,n.win,1)))return error('门和窗不能重叠。')
 if(n.items.some(o=>!fits(n,o)))return error('家具超出新边界，请先移开或从空房间开始。')
 delete n.unseen;delete n.pendingWall;delete n.markInfo;popup.close();commit(n)
}
function newDialog(){
 modal('新建空间','<p>从示例布局开始，或选择空房间自己摆放。</p><div class="grid">'+['BedDouble','Monitor','Sofa','DoorOpen','SquareDashed'].map((icon,i)=>btn('kind:'+i,ico(icon,28)+['卧室','书房','客厅','玄关','空房间'][i],'box'+(newKind===i?' active':''))).join('')+'</div><p class="sm">创建时会把当前布局存为本机快照。导入的图片不会随档案保存。</p>'+btn('create','创建并设置尺寸','button full green'))
}
function addType(type,r){
 const v=makeObj(type,Math.round(r.w/2-catalog[type][1]/2),Math.round(r.h/2-catalog[type][2]/2))
 let result=null
 candidates(r,v,b=>{result=b;return true})
 if(result)r.items.push(result)
 return result
}
function renderFiles(){
 const review=['更顺手','没变化','更别扭','还没试']
 app.innerHTML='<div class="headline"><div><h1>空间档案</h1><p>保存在此设备的 '+files.length+' 份布局，随时回看或记录感受。</p></div>'+btn('save',ico('BookmarkPlus')+'保存当前','button')+'</div>'+
 (files.length?'<div class="grid files">'+files.map(({room:r,date,notes},i)=>'<article class="panel filecard"><div class="thumb">'+drawPlan(r,{view:true,markers:false}).replaceAll('id="roomsvg"','').replace(/id="(\w+)"/g,'id="arch'+i+'$1"').replaceAll('url(#','url(#arch'+i)+'</div><div class="pane"><div class="spread"><h3>'+esc(r.name)+'</h3><span class="tag">'+scoreOf(r)+' 分</span></div><p>'+new Date(date).toLocaleString('zh-CN')+' · '+r.items.length+' 件家具</p><p>'+(notes.length?'最近回访　'+review[notes[0].feeling]:(Date.now()-date>=48*3600000?'该回访了，试摆后感觉如何？':'试摆 48 小时后，回来记录使用感受。'))+'</p><div class="row">'+btn('open:'+i,'打开','button pale')+btn('feedback:'+i,'回访','button')+btn('report:'+i,'报告','button')+sq('del:'+i,'Trash2','删除档案')+'</div></div></article>').join('')+'</div>':
 '<div class="panel pane"><h3>还没有保存布局</h3><p>把现在的房间存下来，方便试摆后对比。</p>'+btn('home','回到布局','text')+'</div>')
}
function feedback(i){
 const f=files[i]
 modal('试摆回访','<p>这次调整后，日常使用感觉怎么样？</p>'+option('feel','使用感受',3,['更顺手','没变化','更别扭','还没试'])+'<p></p><label>想保留什么？有新麻烦吗？<textarea maxlength="400" id="notes"></textarea></label>'+btn('record:'+i,'保存回访','button green full')+f.notes.map(n=>'<div class="detail"><b>'+['更顺手','没变化','更别扭','还没试'][n.feeling]+'</b>　'+new Date(n.date).toLocaleDateString()+'<p style="overflow-wrap:anywhere">'+esc(n.text)+'</p></div>').join(''))
}
function importDialog(){
 modal('导入图片','<div class="detail">照片和户型图只在本机处理。关闭页面后图片会清除，档案中只保留已确认的信息。</div>'+btn('spin','360° 环拍建模','button full pale')+btn('cam',ico('Camera')+'拍摄房间','button full green')+btn('pick',ico('Image')+'从相册选择房间照片','button full')+btn('scan',ico('Map')+'识别户型与分区','button full pale')+btn('plan',ico('Layers')+'仅作为单间底图','button full')+(photoData?btn('last','查看本次参考照片','button full'):'')+'<p class="sm">房间照片和户型图可直接查看标注及试移建议。照片不能还原真实深度。「仅作为单间底图」会按当前尺寸拉伸图片。</p>')
}
let importMode='photo',job=0
let pendingObjects=[]
async function readImage(input){
 const file=input.files[0];input.value='';if(!file)return
 if(file.size>25*1024*1024)return error('图片超过 25 MB，请先缩小。')
 const id=++job,mode=importMode,src=URL.createObjectURL(file),img=new Image()
 try{
  img.src=src;await img.decode();if(id!==job)return
  if(mode==='pano'){
   try{await processTour(splitPanorama(img))}catch(e){error(e.message)}
   return
  }
  const c=document.createElement('canvas'),scale=Math.min(1,1280/Math.max(img.width,img.height))
  c.width=Math.max(1,img.width*scale);c.height=Math.max(1,img.height*scale);const ctx=c.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height)
  if(mode==='scan'){startScan(c);return}
  const data=c.toDataURL('image/jpeg',.86)
  if(mode==='plan'){bg=data;showBg=true;popup.close();updatePlan();toast('已载入临时底图，可拖动家具对齐。');return}
  const stats=lightReading(c);pendingObjects=[];photoData=data;photoReview=null;photoWork=null
  modal('正在本机分析','<img class="photo" alt="待分析照片" src="'+data+'"><p>正在定位门窗和家具，检查它们与通道的关系…</p>')
  let seg
  if(c.width>=60&&c.height>=60&&stats.dark+stats.bright<99&&stats.flat<.78){
   try{seg=await segmentRoom(c,id)}
   catch(e){if(id!==job||!popup.open)return;console.warn(e);return startReview(c,null,stats,true)}
  }
  if(id===job&&popup.open)startReview(c,seg,stats)
 }catch(e){error('无法读取图片，请尝试 JPG 或 PNG。')}finally{URL.revokeObjectURL(src)}
}
$('#photo').onchange=e=>readImage(e.target);$('#capture').onchange=e=>readImage(e.target)
popup.addEventListener('close',()=>{const ref=$('#rescan');if(ref)ref.plan=null;$('#movieFile').onchange=null;stopStationCamera();if(stationTicket||stationCall)unlinkStation();job++;stopInference?.();endSweep();stopWorkshop()})
function act(cmd){
 const [a,arg]=cmd.split(':'),idx=Number(arg)
 if(videoAction(a)||sweepAction(a)||modelAction(a,arg)||reviewAction(a,arg)||studioAction(a,arg))return
 const next=clone(room),chosen=next.items.find(v=>v.id===selection)
 switch(a){
 case 'home':case 'files':case 'learn':tab=a;render();window.scrollTo(0,0);break
 case 'close':popup.close();break
 case 'new':newKind=0;newDialog();break
 case 'kind':newKind=idx;newDialog();break
 case 'create':{
  const list=[{room:clone(room),date:Date.now(),notes:[]},...files]
  if(!write('files',list))return
  files=list;loadRoom(template(newKind));settings();break
 }
 case 'settings':settings();break
 case 'setRoom':setRoom();break
 case 'save':saveFile();break
 case 'open':modal('打开这份档案？','<p>当前布局会自动保存为快照。导入的临时底图和参考照片将清除。</p>'+btn('openYes:'+idx,'保存当前并打开','button green full'));break
 case 'openYes':{const target=files[idx],len=files.length;saveFile();if(files.length>len)loadRoom(target.room);break}
 case 'del':modal('删除这份档案？','<p>该布局快照和对应的回访记录将从本机删除，当前编辑的房间不受影响。</p>'+btn('deleteYes:'+idx,'确认删除','button full danger'));break
 case 'deleteYes':{const list=files.filter((_,i)=>i!==idx);if(write('files',list)){files=list;popup.close();render()}break}
 case 'report':homeReport(files[idx].room,files[idx].notes);break
 case 'print':{
  const body=$('#reportbody').innerHTML;popup.close();popup.replaceChildren();$('.sheet')?.remove()
  document.body.insertAdjacentHTML('beforeend','<div class="sheet">'+body+'</div>')
  requestAnimationFrame(()=>{if(native)location.href='qiheng:print';else window.print()});break
 }
 case 'feedback':feedback(idx);break
 case 'record':{const list=clone(files);list[idx].notes.unshift({feeling:value('feel'),text:$('#notes').value.trim(),date:Date.now()});if(write('files',list)){files=list;popup.close();render();toast('回访已记录')}break}
 case 'topic':showTopic(idx);break
 case 'add':modal('添加家具','<div class="grid">'+Object.entries(catalog).map(([k,v])=>btn('put:'+k,ico(v[3],25)+v[0]+'<small>'+v[1]+' × '+v[2]+' cm</small>','box')).join('')+'</div><p class="sm">含椅书桌的进深包括座椅。添加后可以修改尺寸。</p>');break
 case 'put':{
  const item=addType(arg,next)
  if(!item)return error('当前没有合适的空位，请先调整布局或尺寸。')
  selection=item.id;popup.close();commit(next);break
 }
 case 'rotate':editItem(true,false);break
 case 'editDone':editItem(false,false);break
 case 'done':editItem(false,true);break
 case 'remove':if(!chosen.locked){next.items=next.items.filter(v=>v.id!==selection);selection='';commit(next)}break
 case 'lock':chosen.locked=!chosen.locked;commit(next);break
 case 'select':selection=arg;popup.close();render();break
 case 'deselect':selection='';render();break
 case 'undo':case 'redo':{
  const src=a==='undo'?undo:redo;if(!src.length||preview)return
  ;(a==='undo'?redo:undo).push(room);room=src.pop();selection='';write('draft',room);render();break
 }
 case 'goal':modal('这次想重点改善什么？','<p>选择目标会改变建议排序。房间约束和评分规则保持一致。</p><div class="chips">'+goals.map((g,i)=>btn('setGoal:'+i,g,'choice '+(room.goal===g?'on':''))).join('')+'</div>');break
 case 'setGoal':next.goal=goals[idx];popup.close();commit(next);break
 case 'issue':detailIssue(issues(room)[idx]);break
 case 'single':{
  const issue=issues(room).find(f=>f.id+','+f.code===arg),v=suggest(room,issue);if(!v)return
  next.items[next.items.findIndex(o=>o.id===v.id)]=v;preview=next;original=false;selection='';popup.close();render();break
 }
 case 'preview':{
  if(room.pendingWall)return settings()
  const plan=autoLayout(room)
  if(JSON.stringify(plan)===JSON.stringify(room))return modal('建议暂时保留原位','<p>考虑了固定家具、房间边界与开门范围后，未找到更合适的位置。可以先尝试这些替代做法。</p>'+issues(room).map(f=>'<div class="detail"><b>'+f.title+'</b><p>'+f.alt+'</p></div>').join('')+btn('close','保留原布局','button green full'))
  preview=plan;original=false;selection='';render();break
 }
 case 'orig':case 'after':original=a==='orig';render();break
 case 'apply':if(preview){preview.before=roomOnly(room);preview.appliedKey=comparable(preview);commit(preview);toast('已应用，可点击撤销恢复原布局')}break
 case 'cancel':preview=null;original=false;render();break
 case 'grid':nine=false;if(room.confirmed||grid){grid=!grid;render();break}
 case 'north':modal('校准图上北向','<p>站在房间中，以图纸上方为 0°，顺时针量到正北。可参照手机指南针或户型图北箭头。北在图的右边时填 90°。</p>'+field('north','北向角度 °',room.north,0,359)+'<p>八方图仅用于方位参考，不参与布局分计算。</p>'+btn('setNorth','显示八方图','button full green'));break
 case 'setNorth':nine=false;next.north=value('north');next.confirmed=true;grid=true;popup.close();if(preview){preview.north=next.north;preview.confirmed=true;room=next;write('draft',room);render()}else commit(next);break
 case 'layers':modal('图层与底图',btn('marks',(showMarks?'隐藏':'显示')+'建议编号','button full')+(bg?btn('toggleBg',(showBg?'隐藏':'显示')+'户型底图','button full')+btn('clearBg','移除临时底图','button danger full'):'')+(photoData?btn('last','查看本次参考照片','button full')+btn('clearPic','清除参考照片','button full danger'):'')+btn('plan','导入单间户型图','button full pale'));break
 case 'marks':showMarks=!showMarks;popup.close();updatePlan();break
 case 'toggleBg':showBg=!showBg;popup.close();updatePlan();break
 case 'clearBg':bg='';popup.close();updatePlan();break
 case 'clearPic':if(review===photoReview)review=null;photoReview=null;photoData='';photoWork=null;pendingObjects=[];popup.close();break
 case 'plus':case 'minus':case 'reset':zoom=a==='reset'?1:clamp(+(zoom+(a==='plus'?.15:-.15)).toFixed(2),.7,2);pan=[0,0];render();break
 case 'import':importDialog();break
 case 'last':if(photoReview){act('returnPhoto');break}modal('本次参考照片','<img class="photo" src="'+photoData+'" alt="本次参考照片">'+btn('close','返回布局','button green full'));break
 case 'plan':case 'pick':case 'cam':importMode=a==='plan'?'plan':'photo';if(native)location.href=a==='cam'?'qiheng:camera':'qiheng:photo';else $(a==='cam'?'#capture':'#photo').click();break
 case 'found':{
  let count=0,all=popup.querySelectorAll('[name=found]:checked')
  if(!all.length)return error('请先勾选家具。')
  for(let el of all)if(asFurniture(next,pendingObjects[Number(el.value)],[0,0,1,1],true))count++
  if(!count)return error('没有足够空位，请先手动清理布局。')
  popup.close();commit(next);toast('已添加 '+count+' / '+all.length+' 件，请手动调整位置和大小。');break
 }
 case 'score':modal('布局分怎么算？','<p>从 100 分开始，按当前平面图检查房间和家具关系，每项扣分如下。</p>'+issues(room).map(f=>'<div class="spread detail"><span>'+f.title+'</span><b>−'+f.weight+'</b></div>').join('')+'<p>这是简化的布局检查，不是运势或安全鉴定。门口按一扇门宽预留，视线按平面投影估计。房间内的真实遮挡、照明、通道和个体感受需要现场确认。</p>'+btn('close','知道了','button full green'));break
 case 'about':modal('关于家居工作室','<p>卜运居 4.0 · 栖衡家居工作室</p><p>首次打开为演示卧室。可以新建空房间或使用模板。家具可拖动，在详情面板调整尺寸、方向或固定位置。装饰地毯仅作示意。</p><p>户型可分多个矩形区域，逐间校准门窗和试摆。手机默认离线，扫码授权后会将本次缩小关键帧、遮罩、深度、机位、模型及局部表面贴图交给配对工作站。扫码使用 jsQR（Apache 2.0）。电脑版可连接本机 GPU 服务进行训练。图片仅供本次编辑，档案和回访保存在本机的应用存储中，卸载或清除数据可能丢失。导出报告可通过打印保存。</p><p>本地识别采用 PP-MobileSeg、MI-GAN、Depth Anything V2 与 ONNX Runtime Web，图标来自 Lucide。建议基于平面几何规则，仅供参考。</p>'+btn('credits','开源许可','text'));break
 case 'credits':modal('开源许可','<pre style="white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px">'+esc(threeLicense+'\n'+visionNotice+'\n'+licenses)+'</pre>');break
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-do]');if(b&&!b.disabled)try{act(b.dataset.do)}catch(ex){console.error(ex);error(ex.message)}
})
document.addEventListener('keydown',e=>{
 if($('#habitat').hidden||document.getElementById('finder')?.open)return
 if(popup.open)return
 if(e.key==='Escape'){selection='';preview=null;render();return}
 if(e.target.matches('g[data-do]')&&['Enter',' '].includes(e.key)){e.preventDefault();act(e.target.dataset.do);return}
 const id=e.target.closest('[data-item]')?.dataset.item
 if(id&&(e.key==='Enter'||e.key===' ')){e.preventDefault();act('select:'+id)}
})
function atPoint(e){const svg=$('#canvas svg');return new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse())}
app.addEventListener('pointerdown',e=>{
 if(e.button!==0||drag||!e.target.closest('#canvas')||e.target.closest('[data-do]'))return
 const id=e.target.closest('[data-item]')?.dataset.item
 const obj=room.items.find(o=>o.id===id)
 drag={pointer:e.pointerId,id,obj,pt:atPoint(e),x:e.clientX,y:e.clientY,pan:[...pan],moved:false}
 if(obj||zoom>1){e.preventDefault();app.setPointerCapture(e.pointerId)}
})
app.addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.pointer)return
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(Math.hypot(dx,dy)<4&&!drag.moved)return
 drag.moved=true
 if(!drag.obj&&zoom>1){
  const el=$('#canvas'),mx=el.offsetWidth*(zoom-1)/2,my=el.offsetHeight*(zoom-1)/2
  pan=[clamp(drag.pan[0]+dx,-mx,mx),clamp(drag.pan[1]+dy,-my,my)]
  el.style.transform='translate('+pan[0]+'px,'+pan[1]+'px) scale('+zoom+')';return
 }
 if(!drag.obj||drag.obj.locked)return
 const o=drag.obj,a=box(o),p=atPoint(e),v={...o,x:clamp(Math.round(o.x+p.x-drag.pt.x),0,room.w-a.w),y:clamp(Math.round(o.y+p.y-drag.pt.y),0,room.h-a.h)}
 const el=$('[data-item="'+o.id+'"]');el.setAttribute('transform','translate('+v.x+' '+v.y+')');el.style.opacity=fits(room,v)?'.9':'.42';drag.dest=v
})
function stopDrag(e){
 if(!drag||e.pointerId!==drag.pointer)return
 const {obj,id,dest,moved}=drag;drag=null
 if(app.hasPointerCapture(e.pointerId))app.releasePointerCapture(e.pointerId)
 if(e.type==='pointercancel'){updatePlan();return}
 if(!obj){if(!moved&&selection){selection='';render()}return}
 selection=id
 if(dest&&fits(room,dest)){
  const n=clone(room);n.items[n.items.findIndex(o=>o.id===id)]=dest;commit(n)
 }else{if(dest)toast('位置重叠，已恢复原位');else if(moved&&obj.locked)toast('家具已固定');render()}
}
window.addEventListener('pointerup',stopDrag);window.addEventListener('pointercancel',stopDrag)
window.addEventListener('afterprint',()=>$('.sheet')?.remove())
document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=ico(el.dataset.i))
if('serviceWorker'in navigator&&/^https?:/.test(location.protocol)&&location.hostname!=='appassets.androidplatform.net')navigator.serviceWorker.register('./sw.js').catch(console.warn)
render()

