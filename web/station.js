// Native transport is available only inside the packaged Android page.
let stationTicket=null,stationRead=null,stationCall=null,stationSerial=0
function stationCapable(){return native&&!!window.QihengStation}
function stationReady(){return stationCapable()&&stationTicket&&Date.now()<stationTicket.until}
function unlinkStation(){
 stationTicket=null
 if(stationCall)stationCall.fail()
 else if(stationCapable())QihengStation.disconnect()
}
function stationRequest(action,body,signal){
 if(!stationCapable()||stationCall||signal?.aborted)throw Error('手机连接不可用')
 const id=++stationSerial
 return new Promise((resolve,reject)=>{
  let ended=false
  const finish=(res)=>{
   if(ended)return
   ended=true;clearTimeout(timeout);signal?.removeEventListener('abort',fail)
   stationCall=null
   if(res)resolve(res)
   else{stationTicket=null;QihengStation.disconnect();reject(Error('工作站未连接或授权已结束'))}
  }
  const fail=()=>finish()
  const timeout=setTimeout(fail,action==='pair'?60000:175000)
  signal?.addEventListener('abort',fail,{once:true})
  stationCall={id,fail,finish}
  async function upload(){
   if(action==='pair'){QihengStation.pair(id,body);return}
   const size=body?.size||0
   if(!QihengStation.begin(id,action,size))throw Error()
   for(let i=0;i<size;i+=196608){
    const piece=new Uint8Array(await body.slice(i,i+196608).arrayBuffer())
    if(ended)return
    let raw=''
    for(let j=0;j<piece.length;j+=8192)raw+=String.fromCharCode(...piece.subarray(j,j+8192))
    if(!QihengStation.chunk(id,btoa(raw)))throw Error()
   }
   if(!ended)QihengStation.submit(id)
  }
  upload().catch(fail)
 })
}
window.stationReply=async(id,ok)=>{
 const pending=stationCall
 if(!pending||pending.id!==id)return
 if(!ok){pending.fail();return}
 try{
  const response=await fetch('/station/'+id,{cache:'no-store'})
  const bytes=await response.arrayBuffer()
  if(!response.ok||!bytes.byteLength)throw Error()
  pending.finish(new Response(bytes))
 }catch{pending.fail()}
}
function stationMarkup(){
 if(!stationCapable())return ''
 return '<div id="pairCard" class="scanAdvice"><b>GPU 工作站</b><p id="pairInfo" role="status"></p><button id="pairStart" class="button pale full"></button><video playsinline autoplay muted hidden id="pairVideo"></video></div>'
}
function stopStationCamera(){
 if(!stationRead)return
 clearTimeout(stationRead.tick)
 stationRead.stream?.getTracks().forEach(t=>t.stop())
 stationRead=null
}
function setupStation(){
 const button=$('#pairStart'),video=$('#pairVideo'),label=$('#pairInfo')
 if(!button)return
 function refresh(){
  video.hidden=true;button.disabled=false
  button.textContent=stationReady()?'撤销本次授权':'扫描工作站二维码'
  label.textContent=stationReady()?'已配对 '+stationTicket.device+' · '+stationTicket.ip+'。下一次拍摄或导入完成后自动训练。':'可选。电脑运行 mobile.cmd 后，用手机扫描同一局域网中电脑显示的二维码。授权后发送缩小关键帧、模型和光追表面贴图。未配对时全程离线。'
 }
 refresh()
 button.onclick=async()=>{
  if(stationRead){stopStationCamera();refresh();return}
  if(stationReady()){unlinkStation();refresh();return}
  const scan=stationRead={}
  button.textContent='取消扫码'
  try{
   const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280}},audio:false})
   if(scan!==stationRead){stream.getTracks().forEach(t=>t.stop());return}
   scan.stream=stream;video.srcObject=stream;video.hidden=false
   await video.play()
   const g=makeCanvas(720,720).getContext('2d',{willReadFrequently:true})
   label.textContent='请将电脑上的完整二维码放进取景框。'
   async function read(){
    if(scan!==stationRead||!video.isConnected||!popup.open){if(scan===stationRead)stopStationCamera();return}
    const size=Math.min(video.videoWidth,video.videoHeight)
    if(size)g.drawImage(video,(video.videoWidth-size)/2,(video.videoHeight-size)/2,size,size,0,0,720,720)
    const code=size&&jsQR(g.getImageData(0,0,720,720).data,720,720,{inversionAttempts:'dontInvert'})?.data
    if(!code||!/^QH21\|[0-9.]{7,15}\|[\w+/=]+\|[\w-]{32}$/.test(code)){scan.tick=setTimeout(read,230);return}
    stopStationCamera();video.hidden=true;button.disabled=true
    label.textContent='正在请求授权…'
    try{
     const info=await (await stationRequest('pair',code)).json()
     if(!label.isConnected||!popup.open){unlinkStation();return}
     stationTicket={until:Date.now()+1790000,device:info.device,ip:code.split('|')[1],used:false}
     refresh()
    }catch{refresh();label.textContent='未配对。请检查授权、同一局域网与电脑防火墙，再扫描新二维码。'}
   }
   read()
  }catch{if(stationRead===scan){stopStationCamera();refresh();label.textContent='无法开启相机，请检查相机权限。'}}
 }
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&stationRead){stopStationCamera();setupStation()}})
window.addEventListener('pagehide',()=>{stopStationCamera();if(stationCapable())unlinkStation()})
function acceptAutoScan(frames){
 if(!frames[0]?.videoFrame||!stationReady()||stationTicket.used)return false
 stationTicket.used=true
 return true
}
