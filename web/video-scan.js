// The live path samples a video stream, without recording an audio or video file.
const maxVideoViews=32
function movieIntro(plan=null){
 modal('走拍扫描','<p>横握手机，让镜头保持水平。沿房间空地缓慢走一圈，转弯时放慢速度，始终让上一段画面的一部分留在镜头里。</p>'+
 '<div class="scanAdvice"><b>想还原家具背面？</b><p>拍到正面后绕到侧面，再拍背面。尽量让整件家具与地面同时入镜。靠墙或拍不到的位置将自动估算。</p></div>'+
 (plan?'<div id="rescan"><canvas width="192" height="108"></canvas><b></b></div><p class="sm">先对齐上次画面，保留 2–3 秒重叠。合并后会按原摆位重建，最多保留 48 个机位。授权精修将包含两次走拍的关键帧。</p>':'')+stationMarkup()+
 (!plan&&native&&window.QihengDepth?'<div class="scanAdvice"><b>全屋深度走拍 · 试用</b><p>连续穿过房门，拍清两侧门框，每间至少停留 3 个机位。最多 48 帧，同层矩形分区。不支持深度时可用下方视频走拍。</p><p class="sm">深度相机使用 Google 提供的 Google Play AR 服务（ARCore）。数据收集和处理受 <a href="qiheng:google-privacy">Google 隐私权政策</a>约束。请避开个人信息。</p>'+btn('arScan','启动 ARCore 深度相机','button green full')+'</div>':'')+btn('filmStart',ico('Camera')+' 开始走拍','button green full')+btn('filmPick','从相册导入视频','button full pale')+
 '<p class="sm">推荐 15–45 秒连续视频，支持当前设备能解码的 MP4、WebM 等格式，最长 90 秒，最多保留 32 个关键帧。默认本机分析，授权后仅本次走拍交给工作站精修。注意脚下，不要倒着走。</p>'+(plan?'<button id="suppCancel" class="button full">返回覆盖检查</button>':btn('spin','返回其他扫描方式','text')))
 if(plan){
  const ref=$('#rescan')
  ref.plan=plan
  ref.querySelector('b').textContent=plan.hint
  const c=ref.querySelector('canvas'),src=plan.tour.shots[plan.ref].source
  c.height=c.width*src.height/src.width;c.getContext('2d').drawImage(src,0,0,c.width,c.height)
  $('#suppCancel').onclick=()=>resumeRescan(plan)
 }
 setupStation()
}
function movieFrames(s,video,time){
 const aspect=video.videoWidth/video.videoHeight
 if(!isFinite(aspect)||aspect<.35||aspect>3.2)return '请保持普通镜头与固定横竖方向'
 if(s.aspect&&Math.abs(aspect-s.aspect)>.17)return '请保持与第一帧相同的横竖方向'
 s.aspect=aspect
 const fov=2*Math.atan(Math.tan(rad(34))*Math.min(1,aspect))*180/Math.PI
 const features=videoFeatures(video),previous=s.frames.at(-1)
 if(features.points.length<20||features.sharp<2.5)return '细节不足，请开灯、放慢脚步或对准家具'
 const record={features,fov,time,videoFrame:true,sensorYaw:s.sensor?s.yaw:null}
 const match=previous&&matchVideo(previous,record)
 record.previewYaw=(previous?.previewYaw||0)+(match?.yaw||0)
 if(!previous&&s.live&&s.supplement&&matchVideo(s.supplement.tour.shots[s.supplement.ref],record).pairs.length<8)return '请先对齐参考机位，让相同家具和纹理入镜'
 const take=frame=>{s.frames.push(frame);s.bridge=null;s.intermediate=[]}
 if(previous&&match.pairs.length<7){
  if(s.bridge&&s.frames.length<maxVideoViews){
   take(s.bridge)
   return '已补入过渡画面，继续缓慢移动'
  }
  s.lost=(s.lost||0)+1
  return '重叠不足，请回到上个视角附近，再缓慢转动'
 }
 s.lost=0
 if(previous&&match.flow<.035&&Math.abs(match.yaw)<3)return '位置接近，继续向侧面走动'
 const source=makeCanvas(Math.round(800*Math.min(1,aspect)),Math.round(800*Math.min(1,1/aspect)))
 source.getContext('2d',{willReadFrequently:true}).drawImage(video,0,0,source.width,source.height)
 record.source=source
 if(!previous||match.flow>.18||Math.abs(match.yaw)>15||match.pairs.length<15||
    time-previous.time>2.6&&match.flow>.055){
  // The previous keyframe can become unreliable well before tracking
  // disappears. Insert a buffered camera with support on both sides.
  if(previous&&match.pairs.length<17&&time-previous.time>1.1&&s.frames.length<maxVideoViews-1){
   let pick,score=0
   for(const {frame,hits} of s.intermediate||[]){
    if(time-frame.time<.32||frame.time-previous.time<.32)continue
    const right=matchVideo(frame,record)
    if(right.flow<.025)continue
    const support=Math.min(hits,right.pairs.length)
    if(support>score&&support>=Math.max(14,match.pairs.length*1.3)){score=support;pick=frame}
   }
   if(pick){
    take(pick)
    record.previewYaw=pick.previewYaw+matchVideo(pick,record).yaw
    record.bridged=true
   }
  }
  take(record)
  return record.bridged?'已补入重叠机位，请保持匀速':'已采集新视角，保持镜头水平'
 }
 if(match.pairs.length>=14){
  s.intermediate??=[]
  if(!s.intermediate.length||time-s.intermediate.at(-1).frame.time>.28)s.intermediate.push({frame:record,hits:match.pairs.length})
  if(s.intermediate.length>8)s.intermediate.shift()
 }
 s.bridge=record
 return '正在跟踪，继续绕到家具侧面和背面'
}
function movieUI(s,message){
 const count=s.frames.length
 $('#spinCount').textContent=count+' / '+maxVideoViews+' 个关键帧'
 $('#spinGuide').textContent=message
 $('#spinAngle').textContent=Math.floor(s.time)+' 秒 · '+(s.sensor?'方向与画面追踪':'画面追踪')
 $('#sweepSlots').innerHTML=Array.from({length:maxVideoViews},(_,i)=>'<i class="'+(i<count?'captured':'')+'"></i>').join('')
 const done=$('[data-do="spinDone"]')
 if(done)done.disabled=count<3
 const thumb=$('#lastMovieFrame')
 if(count&&s.lastCount!==count&&thumb){
  const c=s.frames.at(-1).source
  thumb.getContext('2d').drawImage(c,0,0,144,90);thumb.hidden=false
 }
 updateGuide(s)
 s.lastCount=count
}
function finishMovie(s){
 if(sweep!==s)return
 if(s.bridge&&s.frames.length<maxVideoViews)s.frames.push(s.bridge)
 if(s.frames.length<3){
  endSweep();movieIntro(s.supplement)
  error('未取得三个有重叠的视角。请使用明亮、连续移动、没有剪辑的视频。')
  return
 }
 s.frames[0].captureNote=s.frames.length>=maxVideoViews?'达到关键帧上限，只重建已采集部分。':s.lost?'末段重叠不足，未纳入模型。':''
 s.frames.supplement=s.supplement
 if(s.lost||s.frames.length>=maxVideoViews)s.frames.at(-1).lostAfter=true
 processTour(s.frames)
}
function movieTick(s){
 if(s!==sweep||s.video.readyState<2)return
 s.started??=performance.now()
 s.time=(performance.now()-s.started)/1000
 movieUI(s,movieFrames(s,s.video,s.time))
 if(s.frames.length>=maxVideoViews||s.time>90)finishMovie(s)
}
function movieMarkup(live){
 return '<div class="spinWindow"><video autoplay muted playsinline id="spinVideo"></video><span id="spinAngle">准备取景</span><canvas width="144" height="90" id="lastMovieFrame" hidden></canvas><canvas width="160" height="160" id="movieCompass"></canvas></div><p id="movieHint"></p>'+
 '<div id="sweepSlots"></div><div class="spread"><b id="spinCount">等待画面</b><small>'+(live?'手机保持水平':'本机抽取视频关键帧')+'</small></div>'+
 '<p id="spinGuide" role="status">正在准备视频流…</p>'+
 (live?btn('spinDone','结束走拍并建模','button green full','',true):'<progress id="movieProgress" max="1" value="0"></progress>')+
 btn('spinCancel','取消扫描','button full')
}
function mediaEvent(video,event,s,action){
 return new Promise((resolve,reject)=>{
  function done(e){
   video.removeEventListener(event,done);video.removeEventListener('error',done)
   clearTimeout(timeout);s.abort=null
   if(e?.type===event)resolve();else reject(Error('decode'))
  }
  const timeout=setTimeout(done,12500)
  video.addEventListener(event,done);video.addEventListener('error',done);s.abort=done
  try{action()}catch{done()}
 })
}
async function scanMovie(file,supplement=null){
 if(!file)return
 endSweep()
 if(file.size>512*1024*1024){error('视频超过 512 MB，请先截短。');return}
 const s=sweep={movie:true,supplement,frames:[],url:URL.createObjectURL(file)}
 wideModal('导入走拍视频',movieMarkup(false))
 const video=s.video=$('#spinVideo')
 video.autoplay=false;video.muted=true;video.preload='auto'
 try{
  await mediaEvent(video,'loadeddata',s,()=>video.src=s.url)
  if(sweep!==s)return
  if(!Number.isFinite(video.duration)){
   await mediaEvent(video,'seeked',s,()=>video.currentTime=1e5)
  }
  const duration=video.duration
  if(!Number.isFinite(duration)||duration<1||duration>90)throw Error('duration')
  const step=clamp(duration/140,.16,.7)
  for(let i=0;i<duration-.035;i+=step){
   if(s!==sweep)return
   if(Math.abs(video.currentTime-i)>.005)await mediaEvent(video,'seeked',s,()=>video.currentTime=i)
   if(s!==sweep)return
   s.time=i;movieUI(s,movieFrames(s,video,i));$('#movieProgress').value=i/duration
   if(s.frames.length>=maxVideoViews)break
  }
  finishMovie(s)
 }catch(e){
  if(s!==sweep)return
  console.warn('走拍视频',e.message)
  endSweep();movieIntro(s.supplement)
  error(e.message==='duration'?'请导入时长 1 至 90 秒的连续视频。':'无法解码视频，请尝试本机支持的 MP4 或 WebM。')
 }
}
function videoAction(a){
 if(stationRead)stopStationCamera()
 if(a==='spin'||a==='spinCancel'||a==='close')if(stationTicket)unlinkStation()
 if(a==='film')movieIntro()
 else if(a==='arScan'&&native&&window.QihengDepth)QihengDepth.start()
 else if(a==='filmStart')beginSweep(true,$('#rescan')?.plan||null)
 else if(a==='filmPick'){
  const input=$('#movieFile');input.value=''
  input.onchange=()=>{
   const file=input.files[0];input.value='';input.onchange=null
   scanMovie(file,popup.open?$('#rescan')?.plan||null:null)
  }
  input.click()
 }else return false
 return true
}
