// Relative yaw is clockwise in degrees. Sweep frames are never put in persistent storage.
let sweep=null,lastTour=null
const wrapAngle=x=>((x%360)+360)%360
const yawDelta=(a,b)=>wrapAngle(a-b+180)-180
const rad=x=>x*Math.PI/180
function sweepIntro(){
 modal('扫描房间','<p>想拍到家具不同侧面，选择走拍。空间狭小时，可站在房间中央原地转一圈。</p>'+
  btn('film','视频走拍 · 拍摄或导入','button green full')+
  btn('spinStart',ico('Camera')+'原地自动环拍','button full pale')+
  btn('spinPano',ico('Image')+'导入 360° 全景照片','button full')+
  (lastTour?btn('spinLast','查看本次环拍模型','button full pale')+btn('spinClear','清除本次环拍','text'):'')+
  '<p class="sm">全景照片请选择完整球面展开图（宽高比 2∶1）。相机模式需要可用的后置摄像头。默认本机处理，视频走拍可授权局域网工作站，请避开人脸、镜中隐私与证件。扫描结果用于试摆，尺寸请复核。</p>')
}
function endSweep(){
 const s=sweep;if(!s)return
 sweep=null
 clearInterval(s.tick)
 if(s.url){s.abort?.();s.video.pause();s.video.removeAttribute('src');s.video.load();URL.revokeObjectURL(s.url)}
 s.release?.()
 if(s.heading)window.removeEventListener('deviceorientation',s.heading)
 if(native&&s.sensors)location.href='qiheng:heading-off'
 s.stream?.getTracks().forEach(t=>t.stop())
}
function pauseSweep(){
 if(!sweep?.live||!sweep.stream)return
 const s=sweep
 endSweep()
 if(popup.open)modal('环拍已暂停','<p>已关闭相机。'+(s.frames.length>=3?'可以根据现有画面生成局部模型。':'请回到房间中间重新环拍。')+'</p>'+btn(s.movie?'filmStart':'spinStart','重新扫描','button green full')+(s.frames.length>=3?btn('spinResume','用已拍画面建模','button full'):''))
 if(s.supplement&&popup.open){const marker=document.createElement('span');marker.id='rescan';marker.plan=s.supplement;popup.append(marker)}
 if(s.frames.length>=3&&$('#popup [data-do="spinResume"]'))$('#popup [data-do="spinResume"]').onclick=()=>processTour(s.frames)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseSweep()})
function acceptHeading(degrees,source){
 const s=sweep
 if(!s?.live||!Number.isFinite(degrees)||s.sensor==='native'&&source!=='native')return
 if(s.sensor===source){
  const diff=yawDelta(degrees,s.previous)
  if(Math.abs(diff)<38)s.yaw+=diff
 }
 s.sensor=source;s.previous=degrees;s.lastTick=performance.now()
}
window.sweepHeading=degrees=>acceptHeading(degrees,'native')
// Fallback motion estimator. Match textured strips with forward and reverse shifts.
function estimateYaw(prev,now,fov){
 const W=144,H=72,results=[]
 for(let band=0;band<3;band++){
  let best=Infinity,next=Infinity,shift=0,zero=0
  const costs=[]
  for(let dx=-30;dx<=30;dx++){
   let cost=0
   for(let y=band*22+3;y<band*22+24;y+=3)for(let x=31;x<W-31;x+=2){
    const p=(y*W+x)*4
    cost+=Math.min(70,Math.abs(prev[p+1]-now[p-dx*4+1]))
   }
   costs.push(cost)
   if(!dx)zero=cost
   if(cost<best){best=cost;shift=dx}
  }
  for(let i=0;i<costs.length;i++)if(Math.abs(i-30-shift)>2)next=Math.min(next,costs[i])
  if(zero>best*1.12&&next>best*1.06&&Math.abs(shift)<30)results.push(shift)
 }
 if(results.length<2||Math.max(...results)-Math.min(...results)>5)return 0
 return Math.atan(results.sort((a,b)=>a-b)[Math.floor(results.length/2)]*2*Math.tan(rad(fov/2))/W)*180/Math.PI
}
function sweepTick(s){
 if(s!==sweep||s.video.readyState<2)return
 const {video,ctx}=s
 if(!video.videoWidth)return
 const aspect=video.videoWidth/video.videoHeight
 if(!s.fov){
  s.fov=2*Math.atan(Math.tan(rad(34))*Math.min(1,aspect))*180/Math.PI
  s.count=clamp(Math.ceil(360/(s.fov*.73)),8,16);s.step=360/s.count;s.aspect=aspect
  $('#sweepSlots').innerHTML=Array.from({length:s.count},(_,i)=>'<i data-slot="'+i+'"></i>').join('')
 }
 if(Math.abs(aspect-s.aspect)>.18){$('#spinGuide').textContent='请保持开始时的横竖方向';return}
 ctx.drawImage(video,0,0,144,72)
 const frame=ctx.getImageData(0,0,144,72).data
 if(s.prev&&(!s.sensor||performance.now()-s.lastTick>950))s.yaw+=estimateYaw(s.prev,frame,s.fov)
 s.prev=frame
 let sharp=0,light=0
 for(let p=4;p<frame.length;p+=16){sharp+=Math.abs(frame[p+1]-frame[p-3]);light+=frame[p+1]}
 const slot=wrapAngle(Math.round(s.yaw/s.step)*s.step),index=Math.round(slot/s.step)%s.count
 const diff=Math.abs(yawDelta(s.yaw,slot)),speed=Math.abs(s.yaw-s.lastYaw)
 s.lastYaw=s.yaw
 const old=s.frames.find(v=>v.index===index)
 const quality=sharp/(1+diff*.05+speed*.06)
 const dark=light<144*72/4*18||sharp<1800
 if(!dark&&speed<9&&diff<s.step*.33&&(!old||old.quality<quality)){
  const source=old?.source||makeCanvas(Math.round(896*Math.min(1,aspect)),Math.round(896*Math.min(1,1/aspect)))
  source.getContext('2d',{willReadFrequently:true}).drawImage(video,0,0,source.width,source.height)
  const record={source,index,yaw:wrapAngle(s.yaw),quality,fov:s.fov}
  if(old)Object.assign(old,record)
  else{s.frames.push(record);$('#sweepSlots [data-slot="'+index+'"]').className='captured'}
 }
 $('#spinCount').textContent=s.frames.length+' / '+s.count+' 个方向'
 $('#spinAngle').textContent=Math.round(wrapAngle(s.yaw))+'° · '+(s.sensor?'方向传感器':'画面追踪')
 const missing=Array.from({length:s.count},(_,i)=>i).find(i=>!s.frames.some(q=>q.index===i))
 $('#spinGuide').textContent=dark?'画面太暗或缺少纹理，打开灯再试':speed>=9?'转慢一点，保持镜头水平':
  Math.abs(s.yaw)>320&&missing!==undefined?'还缺 '+Math.round(missing*s.step)+'° 附近，请缓慢回转补拍':s.frames.length===s.count?'回到开始方向即可完成':'向右慢慢转动，绿色表示已拍到'
 $('#popup [data-do="spinDone"]').disabled=s.frames.length<3
 if(s.frames.length===s.count&&Math.abs(s.yaw)>330&&Math.abs(yawDelta(s.yaw,0))<12)processTour(s.frames)
}
async function beginSweep(movie=false,supplement=null){
 endSweep()
 const s=sweep={movie,supplement,frames:[],live:true,yaw:0,lastYaw:0}
 const ask=window.DeviceOrientationEvent?.requestPermission
 const permission=ask?window.DeviceOrientationEvent.requestPermission().catch(()=>null):null
 if(movie){
  s.frames.supplement=supplement
  wideModal('走拍扫描',movieMarkup(true))
  if(supplement){
   const c=$('#lastMovieFrame')
   c.hidden=false;c.getContext('2d').drawImage(supplement.tour.shots[supplement.ref].source,0,0,144,90)
  }
 }
 else wideModal('环拍房间','<div class="spinWindow"><video autoplay muted playsinline id="spinVideo"></video><span id="spinAngle">等待相机</span><i></i></div><div id="sweepSlots"></div><div class="spread"><b id="spinCount">准备中</b><small>原地转一圈</small></div><p id="spinGuide" role="status">保持镜头水平，等待第一帧。</p>'+btn('spinDone','结束拍摄并建模','button green full','',true)+btn('spinCancel','取消环拍','button full'))
 try{
  if(!navigator.mediaDevices?.getUserMedia)throw Error('camera')
  s.stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false})
  if(sweep!==s){s.stream.getTracks().forEach(t=>t.stop());return}
  if(document.hidden){pauseSweep();return}
  s.video=$('#spinVideo');s.video.srcObject=s.stream;await s.video.play()
  if(sweep!==s)return
  s.heading=e=>{
   if([e.alpha,e.beta,e.gamma].some(x=>x==null))return
   const a=rad(e.alpha),b=rad(e.beta),c=rad(e.gamma)
   const x=-Math.cos(a)*Math.sin(c)-Math.sin(a)*Math.sin(b)*Math.cos(c)
   const y=-Math.sin(a)*Math.sin(c)+Math.cos(a)*Math.sin(b)*Math.cos(c)
   if(Math.hypot(x,y)>.65)acceptHeading(Math.atan2(x,y)*180/Math.PI,'web')
  }
  if(native){s.sensors=true;location.href='qiheng:heading-on'}
  if(!permission||await permission==='granted'){
   if(sweep===s)window.addEventListener('deviceorientation',s.heading)
  }
  if(sweep!==s)return
  s.ctx=makeCanvas(144,72).getContext('2d',{willReadFrequently:true})
  s.tick=setInterval(()=>movie?movieTick(s):sweepTick(s),movie?220:110)
 }catch{
  if(sweep!==s)return
  endSweep();if(supplement)movieIntro(supplement);else sweepIntro();error('无法启用相机，请检查权限，也可以导入完整全景图。')
 }
}
function splitPanorama(image){
 const w=image.naturalWidth,h=image.naturalHeight
 if(Math.abs(w/h-2)>.05||w<1024)throw Error('请使用宽高比 2∶1、宽度至少 1024 像素的完整全景照片。')
 const W=Math.min(w,4096),H=Math.round(W/2),g=makeCanvas(W,H).getContext('2d')
 g.drawImage(image,0,0,W,H)
 const pixels=new Uint32Array(g.getImageData(0,0,W,H).data.buffer),shots=[]
 const size=Math.min(816,Math.round(W*.28)),fov=74,f=size*.5/Math.tan(rad(fov*.5))
 const basis=new Int32Array(size*size)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x-size/2)/f,d=(y-size/2)/f
  const row=Math.floor((.5+Math.atan2(d,Math.hypot(1,u))/Math.PI)*H)
  basis[y*size+x]=row*W+Math.floor((.5+Math.atan(u)/(2*Math.PI))*W)
 }
 for(let k=0;k<8;k++){
  const source=makeCanvas(size,size),ctx=source.getContext('2d',{willReadFrequently:true})
  const frame=ctx.createImageData(size,size),out=new Uint32Array(frame.data.buffer),offset=Math.round(k*W/8)
  for(let i=0;i<out.length;i++){
   const p=basis[i],loc=p+offset-(p%W+offset>=W?W:0)
   out[i]=pixels[loc]
  }
  ctx.putImageData(frame,0,0);shots.push({source,yaw:k*45,fov})
 }
 return shots
}
async function processTour(frames){
 endSweep()
 const supplement=frames.supplement
 const ticket=++job,s=sweep={frames,supplement,live:false},valid=()=>sweep===s&&ticket===job&&popup.open
 const shots=frames[0].videoFrame?frames.slice():frames.slice().sort((a,b)=>a.yaw-b.yaw)
 wideModal('正在重建房间','<div class="tourStrip"></div><p id="spinTask" role="status"></p><progress id="spinProgress" max="'+shots.length*3+'" value="0"></progress><p class="sm">正在本机逐张分析，可能需要几分钟。相机已关闭，处理期间请保持页面打开。</p>'+btn('spinCancel','停止分析','button full'))
 let done=0
 for(const v of shots){
  const c=makeCanvas(120,92);c.getContext('2d').drawImage(v.source,0,0,120,92);$('.tourStrip').append(c)
 }
 try{
  for(const task of ['detect','instance','depth'])for(const [i,v] of shots.entries()){
   if(!valid())return
   $('#spinTask').textContent=(task==='detect'?'分辨墙面与家具':task==='instance'?'逐件分割家具':'融合室内深度')+'　'+(i+1)+' / '+shots.length
   let result
   try{result=task==='depth'&&v.arDepth?v.arDepth:await segmentRoom(v.source,ticket,task,null,s)}
   catch(e){if(task!=='instance'||!valid())throw e;s.release?.();result={items:[]};v.instanceFailed=true}
   if(!valid())return
   if(task==='detect'){v.photo=true;v.seg=result;v.items=sceneItems(result);v.stats=lightReading(v.source);v.zones=[[0,0,1,1]]}
   else if(task==='instance'){v.instances=result.items;v.items=fuseMasks(v)}
   else v.depth=result
   $('#spinProgress').value=++done
   $('.tourStrip').children[i].style.opacity=task==='detect'?.72:1
  }
  s.release?.()
  const tour=supplement?mergeRescan(supplement,shots):shots[0].videoFrame?assembleResidence(shots):{model:fuseTour(shots),shots}
  if(tour.groups)for(const q of tour.groups)q.coverage=coverageReport(q)
  else if(tour.model.route)tour.coverage??=coverageReport(tour)
  lastTour=tour;endSweep()
  enterWorkshop(tour.model,'tour')
  if(workshop&&acceptAutoScan(frames)){
   workshop.station=stationTicket
   openWalk(workshop)
  }else if(supplement&&workshop)showCoverage(workshop)
 }catch(e){
  if(!valid())return
  console.warn(e);endSweep()
  if(supplement){
   resumeRescan(supplement)
   $('#gapChange').textContent=({overlap:'未找到可靠重叠，请从参考机位慢慢起步。',duplicate:'机位重复，请向缺口移动。',capacity:'合并超过 48 帧，请截短补拍片段。'})[e.message]||'补拍定位失败，请放慢移动并保留地面。'
   $('#gapChange').textContent+=' 已保留原模型和摆位。'
   return
  }
  sweepIntro()
  error('建模未完成。'+(e.message==='tracking'?'无法连续定位，请靠近有纹理的家具慢走，避免快速转动和剪辑。':e.message==='depth'?'可见地面和墙面不足，请保持水平重新拍摄。':'请检查可用内存和浏览器的本机模型支持。'))
 }
}
function sweepAction(a){
 switch(a){
 case 'paintReview':enterWorkshop(autoModel(review),'review');if(workshop)openRepaint(workshop,false);break
 case 'spin':sweepIntro();break
 case 'spinStart':beginSweep();break
 case 'spinDone':if(sweep?.frames.length>=3){if(sweep.movie)finishMovie(sweep);else processTour(sweep.frames)}break
 case 'spinPano':error('');importMode='pano';if(native)location.href='qiheng:photo';else $('#photo').click();break
 case 'spinCancel':{const plan=sweep?.supplement;job++;stopInference?.();endSweep();if(plan)resumeRescan(plan);else sweepIntro();break}
 case 'spinLast':if(lastTour)enterWorkshop(lastTour.model,'tour');break
 case 'spinClear':if(lastTour)for(const {r} of lastTour.model.rooms){for(const f of [r.floorFinish,r.wallFinish,...r.items.map(o=>o.finish)])if(f)fabricBank.delete(f.id)}lastTour=null;sweepIntro();break
 default:return false
 }
 return true
}
