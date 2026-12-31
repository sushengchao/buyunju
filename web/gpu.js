// Optional GPU refinement. Credentials stay in this page only, and the user
// explicitly submits each scan. Never pass a video, original frames or file names.
function gpuPanel(){
 const controls='<div class="lightBar"><button id="bounceSwitch" aria-pressed="true">全局光照 · 开</button><button id="surfaceSwitch" disabled aria-pressed="false">材质重照明 · 关</button><button id="raySwitch" hidden aria-pressed="true">光线追踪 · 开</button><span id="lightStatus"></span><span id="rayStatus" role="status"></span></div>'
 if(!gpuLocal()&&!stationReady())return controls
 if(native)return controls+'<details id="gpuPanel"><summary>GPU 工作站 <span id="gpuStatus" role="status">正在准备本次训练</span></summary><div class="gpuForm"><input id="gpuToken" type="hidden"><button hidden id="gpuCheck"></button><button disabled id="gpuSend">等待本机建模</button></div><div id="gpuReport"></div><button class="button pale" id="unpairGPU">断开工作站</button></details>'
 return controls+'<details id="gpuPanel"><summary>GPU 精修 <span id="gpuStatus" role="status">可选 · 当前在设备上处理</span></summary>'+
 '<p class="sm">开启本机 GPU 服务后输入配对码。训练使用本机缩小的关键帧、机位、深度、家具遮罩、高斯点和光追表面贴图，仅连接 127.0.0.1。完成后自动追踪当前视角的光影。配对码仅在当前页面使用。</p>'+
 '<div class="gpuForm">'+
 '<label>配对码<input id="gpuToken" type="password" autocomplete="off" spellcheck="false" maxlength="100"></label>'+
 '<button id="gpuCheck">测试连接</button><button id="gpuSend" disabled>本机 GPU 训练</button></div>'+
 '<div id="gpuReport" aria-live="polite"></div></details>'
}
function gpuLocal(){
 return !native&&(location.protocol==='file:'||['localhost','127.0.0.1'].includes(location.hostname))
}
let gpuSession
function encodeGPU(input,clouds,sun){
 const chunks=[],items=[],frames=[]
 input.items.forEach((g,i)=>{
  const {id,x,z,cs,sn}=g
  items.push({id,x,z,cs,sn,n:g.opacity.length,rough:clouds[i].userData.roughness??.82})
  chunks.push(g.position,g.rgb,g.sigma,g.opacity,g.axis)
 })
 for(const {w,h,fx,sn,cs,eye,owner,image,depth} of input.frames){
  frames.push({w,h,fx,sn,cs,ex:eye[0],ez:eye[1]})
  chunks.push(image,owner,depth)
 }
 const header=new TextEncoder().encode(JSON.stringify({items,frames,sun,dense:native||innerWidth<760?128000:248000}))
 return new Blob([new Uint32Array([header.length]),header,...chunks],{type:'application/octet-stream'})
}
function decodeGPU(buffer,input){
 const view=new DataView(buffer),n=view.getUint32(0,true),start=n+4
 if(n>65536)throw Error('模型元数据不匹配')
 const result=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,n)))
 const count=result.metrics.reduce((total,g)=>total+g.points,0)
 if(!result.indexed||count>249000||buffer.byteLength!==start+68*count)throw Error('返回的模型大小不匹配')
 const data=new Float32Array(buffer.slice(start,start+64*count))
 const parents=new Uint32Array(buffer.slice(start+64*count))
 if(!data.every(Number.isFinite)||result.metrics.length!==input.items.length)throw Error('无效的高斯数据')
 let offset=0
 const arrays=input.items.map((item,i)=>{
  const m=result.metrics[i],n=m.points
  if(!Number.isInteger(n)||m.id!==item.id||n<item.opacity.length||n>item.opacity.length*4||m.after>m.before)throw Error('家具校验失败')
  const out={axis:new Float32Array(n*3),reference:new Float32Array(n*3),position:new Float32Array(n*3),rgb:new Float32Array(n*3),sigma:new Float32Array(n*3),opacity:new Float32Array(n),diffuseBase:new Float32Array(n*3),lobe:new Float32Array(n*3)}
  for(let p=0;p<n;p++,offset+=16){
   const k=3*p,source=3*parents[offset/16]
   if(source>=item.position.length)throw Error('点索引不匹配')
   for(let j=0;j<3;j++){
    const a=k+j,l=offset+j,b=source+j
    out.axis[a]=item.axis[b];out.reference[a]=item.reference[b]
    if(Math.abs(data[l]-item.position[b])>Math.max(item.sigma[source],item.sigma[source+1])*2.7+.002||data[l+6]<=0||data[l+6]>item.sigma[b]*1.71||data[l+3]<0||data[l+3]>1||data[l+10]<0||data[l+10]>1)throw Error('高斯参数超出范围')
    out.position[a]=data[l];out.rgb[a]=data[l+3];out.sigma[a]=data[l+6];out.diffuseBase[a]=data[l+10]
   }
   if(data[offset+9]<=0||data[offset+9]>=1||data[offset+13]<0||data[offset+13]>1||data[offset+14]<0||data[offset+14]>1)throw Error('材质参数超出范围')
   out.opacity[p]=data[offset+9]
   out.lobe[k]=data[offset+13];out.lobe[k+1]=data[offset+14];out.lobe[k+2]=Number(data[offset+15]>=3)
  }
  return out
 })
 return {...result,arrays}
}
function connectGPU(state,s,views,light,update){
 const token=$('#gpuToken'),send=$('#gpuSend'),check=$('#gpuCheck')
 const status=$('#gpuStatus'),report=$('#gpuReport'),relight=$('#surfaceSwitch')
 if(token)token.value=gpuSession||''
 const paired=()=>stationReady()&&s.station===stationTicket
 if($('#unpairGPU'))$('#unpairGPU').onclick=()=>{
  state.stopGPU?.();unlinkStation();state.traceReady=false;update();status.textContent='已断开 · 保留当前模型'
  $('#unpairGPU').disabled=true
 }
 const valid=()=>s.extra===state
 let pending
 function surface(on){
  const api=state.gaussians
  api.material.uniforms.relight.value=Number(on)
  relight.setAttribute('aria-pressed',String(on));relight.textContent='材质重照明 · '+(on?'开':'关')
  update()
 }
 relight.onclick=()=>surface(relight.getAttribute('aria-pressed')!=='true')
 function summary(info,api){
  report.replaceChildren()
  let passed=0,total=0
  const rows=document.createElement('div')
  for(const [i,m] of info.metrics.entries()){
   const key=api.clouds[i].userData.owner
   const o=s.model.rooms[s.model.active||0].r.items.find(o=>o.id===key)
   const name=o?catalog[o.type][0]+' '+m.id:'房间'
   const row=document.createElement('div')
   const compare=m.pixels<24?'多角度覆盖不足':m.epoch?'误差 '+m.before.toFixed(3)+' → '+m.after.toFixed(3):'保留原高斯'
   row.textContent=name+(m.pixels>=24?' · 机位 '+(m.view+1):'')+'　'+compare+'　·　'+m.fitted+' / '+m.points+' 点拟合高光'
   rows.append(row)
   if(key){total++;if(m.epoch)passed++}
  }
  status.textContent='完成 · '+passed+' / '+total+' 件家具采用精修'
  const text=document.createElement('p')
  text.textContent=info.device+'　·　'+info.frames+' 个机位，'+info.steps+' 轮，'+info.metrics.reduce((n,m)=>n+(m.seedPoints??m.points),0).toLocaleString()+' → '+info.metrics.reduce((n,m)=>n+m.points,0).toLocaleString()+' 个点。按留出画面分别选取结果。未拟合到高光的点采用估算粗糙度。'
  report.append(text,rows)
  token.value=''
  $('#gpuPanel .gpuForm').hidden=true
 }
 async function run(train){
  if(pending){pending.abort();return}
  if(!gpuLocal()&&!paired())return
  const code=token.value.trim()
  if(!native&&!/^[\w-]{16,100}$/.test(code)){status.textContent='请填写启动窗口中的配对码';return}
  const controller=pending=new AbortController()
  let timeout=false
  const timer=setTimeout(()=>{timeout=true;controller.abort()},train?120000:9000)
  state.stopGPU=()=>controller.abort()
  token.disabled=check.disabled=true
  send.disabled=!train
  if(train)send.textContent='取消训练'
  status.textContent='正在验证服务…'
  async function post(path,body){
   if(native)return stationRequest(path,body,controller.signal)
   const res=await fetch('http://127.0.0.1:7863/qiheng/'+path,{method:'POST',body,redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,headers:{Authorization:'Bearer '+code}})
   if(!res.ok)throw Error(({401:'配对码无效',429:'显卡正在训练其他任务',413:'扫描数据过大',400:'服务无法读取此扫描'})[res.status]||'服务不可用')
   return res
  }
  try{
   const info=await (await post('device')).json()
   if(info.protocol!==2)throw Error('服务版本不匹配')
   if(!native)gpuSession=code
   if(!train){status.textContent='已连接 · '+info.device;return}
   if(!valid())return
   const api=state.gaussians
   status.textContent='正在准备关键帧…'
   const input=refinementInput(api.clouds,views,s.original,true)
   const src=new THREE.Vector3(Math.sin(light.angle),.83,-Math.cos(light.angle)).normalize()
   const body=encodeGPU(input,api.clouds,src.toArray())
   status.textContent='正在训练 · '+input.frames.length+' 个机位 · '+(body.size/1048576).toFixed(1)+' MB'
   const response=await post('train',body)
   const result=decodeGPU(await response.arrayBuffer(),input)
   if(controller.signal.aborted||!valid())return
   // Apply only once the complete response is validated. Keep current poses.
   const replacements=result.arrays.map((attrs,i)=>{
    const {diffuseBase,lobe,...surface}=attrs
    const next=gaussianCloud(surface,api.material),old=api.clouds[i]
    next.geometry.attributes.diffuseBase.array.set(diffuseBase)
    next.geometry.attributes.lobe.array.set(lobe)
    next.userData={owner:old.userData.owner,roughness:old.userData.roughness,gpu:result.metrics[i]}
    next.geometry.computeBoundingSphere()
    return next
   })
   replacements.forEach((next,i)=>{
    const old=api.clouds[i]
    old.parent.add(next);old.removeFromParent();old.geometry.dispose()
    api.clouds[i]=next
   })
   api.sync()
   api.gpu=result.metrics
   if($('#localFit'))$('#localFit').textContent='GPU 精修 · '+result.metrics.reduce((t,m)=>t+m.fitted,0)+' 个点拟合高光'
   summary(result,api);surface(true)
   state.gpuDone=true;state.traceReady=info.textureTrace===23
   if(!state.traceReady)status.textContent+=' · 请更新 2.3 工作站以启用纹理光追'
   state.tracePost=(body,signal)=>native?stationRequest('trace',body,signal):fetch('http://127.0.0.1:7863/qiheng/trace',{method:'POST',body,signal,redirect:'error',credentials:'omit',headers:{Authorization:'Bearer '+code}})
   update()
  }catch(e){
   const msg=controller.signal.aborted?(timeout?'连接超时':'已取消'):e instanceof TypeError?'无法连接，请检查地址和服务状态':e.message
   status.textContent=msg+' · 保留当前模型'
  }finally{
   clearTimeout(timer);pending=null;state.stopGPU=null
   token.disabled=check.disabled=false
   send.disabled=native||!state.localDone||!!state.gpuDone
   send.textContent=state.gpuDone?'已完成本次训练':native?'本次使用离线模型':'本机 GPU 训练'
  }
 }
 if(send)send.onclick=()=>{
  if(pending){pending.abort();return}
  state.gpuTask=run(true)
 }
 if(check)check.onclick=()=>run(false)
 state.buildSplats.then(()=>{
  if(!valid())return
  if(!state.gaussians?.sync||views.length<3){
   if(status)status.textContent='可用机位或图形能力不足，使用本机模型'
   return
  }
  // Offline estimate from capture direction and the initial object normal.
  const api=state.gaussians
  const r=s.original.rooms[s.model.active||0].r
  for(const cloud of api.clouds){
   const attr=cloud.geometry.attributes
   const o=r.items.find(o=>o.id===cloud.userData.owner)
   const a=light.angle-rad(o?o.r*90+(o.fine||0):0)
   const L=new THREE.Vector3(Math.sin(a),.83,-Math.cos(a)).normalize()
   const n=new THREE.Vector3()
   for(let j=0;j<attr.axis.count;j++){
    n.fromBufferAttribute(attr.axis,j)
    const gain=.84+.28*Math.max(0,n.dot(L))
    const l=cloud.userData.lobes,b=3*j,fitted=l?.[b]>0
    if(fitted)attr.lobe.setXYZ(j,l[b],l[b+1],1)
    else attr.lobe.setXYZ(j,cloud.userData.roughness??.82,.04,0)
    for(let k=b;k<b+3;k++){
     const rgb=attr.rgb.array[k]**2.2
     attr.diffuseBase.array[k]=Math.min(1,(rgb-(fitted?Math.min(l[b+2],.36*rgb):0))/gain)
    }
   }
   attr.diffuseBase.needsUpdate=attr.lobe.needsUpdate=true
  }
  if(api.refinement){
   const desc=document.createElement('span')
   desc.textContent='离线精修 · '+api.refinement.instances+' 件家具更新，'+api.refinement.fitted+' 个点拟合高光'
   desc.id='localFit'
   $('#revealResult').after(desc)
  }
  surface(true)
  state.localDone=true
  if(send)send.disabled=!!pending
  relight.disabled=false
  if(send&&paired()&&!stationTicket.started){
   stationTicket.started=true
   state.gpuTask=run(true)
  }
 })
}
