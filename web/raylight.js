// Authorised workstations receive transformed triangles and bounded texture
// tiles. The final colour buffer and image composition stay on the client.
// Sample the actual triangle material group in UV space. Average colour
// alone would send a wooden leg and a fabric seat as one reflector.
function triangleFinish(material){
 const img=material?.map?.image,detail=material?.roughnessMap?.image
 if(!img||!detail?.getContext)return
 const {width:w,height:h}=detail
 const c=makeCanvas(w,h).getContext('2d')
 c.drawImage(img,0,0,w,h)
 return {w,h,rgb:c.getImageData(0,0,w,h).data,packed:detail.getContext('2d').getImageData(0,0,w,h).data}
}
function rayTriangles(data,state,light,gloss){
 const T=THREE,objects=new Map(),geometry=[]
 for(const {o,a} of data.parts){
  const cloud=state.gaussians.clouds.find(c=>c.userData.owner===o.id)
  const attr=cloud?.geometry.attributes
  let base=new T.Color(o.finish?.color||'#997b63'),rough=o.finish?.roughness??.78,f0=.04
  if(attr){
   let num=0,fit=0,sum=0
   base=new T.Color(0);rough=0
   for(let i=0;i<attr.position.count;i+=3){
    const j=3*i,b=attr.diffuseBase.array,v=attr.lobe.array
    base.r+=b[j];base.g+=b[j+1];base.b+=b[j+2];rough+=v[j];num++
    if(v[j+2]){fit++;sum+=v[j+1]}
   }
   base.multiplyScalar(1/num);rough/=num
   if(fit>2)f0=clamp(sum/fit,.012,.24)
  }
  objects.set(a,{base,rough,f0,o})
 }
 const tiles=[],byMap=new Map()
 function tile(map){
  if(!map?.image||map.isRenderTargetTexture)return 0
  if(byMap.has(map))return byMap.get(map)
  if(tiles.length>=40)return 0
  const ctx=makeCanvas(128,128).getContext('2d')
  if(map.wrapS===T.MirroredRepeatWrapping&&map.wrapT===T.MirroredRepeatWrapping){
   for(const x of [1,-1])for(const y of [1,-1]){
    ctx.setTransform(x,0,0,y,x<0?128:0,y<0?128:0)
    ctx.drawImage(map.image,0,0,64,64)
   }
  }else ctx.drawImage(map.image,0,0,128,128)
  tiles.push(ctx.getImageData(0,0,128,128).data)
  byMap.set(map,tiles.length)
  return tiles.length
 }
 let count=0
 data.root.updateMatrixWorld(true)
 function add(o){
  if(!o.isMesh||!o.visible||o.name==='contact'||!o.geometry.attributes.position)return
  let parent=o,owner
  while(parent){
   if(!parent.visible)return
   if(objects.has(parent)){owner=objects.get(parent);break}
   parent=parent.parent
  }
  const pos=o.geometry.attributes.position,idx=o.geometry.index
  const n=(idx?.count||pos.count)/3
  if(n+count>200000)throw Error('场景三角形超过上限')
  count+=n
  const mat=Array.isArray(o.material)?o.material[0]:o.material
  const floor=o.userData.floor===0
  const rgb=owner?.base||mat.color||new T.Color(.5,.5,.5)
  const m=[floor?.39:owner?.rough??mat.roughness??.8,owner?1:0,floor?gloss:1,rgb.r,rgb.g,rgb.b,owner?.f0??.04]
  const tri=new Float32Array(n*24),p=new T.Vector3()
  const uv=o.geometry.attributes.uv,groups=o.geometry.groups
  const tag=meshOptic(owner?.o,o)
  const mats=Array.isArray(o.material)?o.material:[o.material]
  const textures=uv?mats.map(mat=>({field:owner?triangleFinish(mat):null,map:mat.map,id:tile(mat.map)})):[]
  const tint=new T.Color()
  let group=0
  for(let i=0;i<n;i++){
   const start=24*i
   tri.set(m,start+9)
   while(group<groups.length-1&&groups[group].start+groups[group].count<=3*i)group++
   const tex=textures[Array.isArray(o.material)?groups[group]?.materialIndex||0:0]
   tri[start+22]=tex?.id||0;tri[start+23]=tag
   let u=0,v=0
   for(let j=0;j<3;j++){
    const k=idx?idx.getX(3*i+j):3*i+j
    p.fromBufferAttribute(pos,k).applyMatrix4(o.matrixWorld).toArray(tri,start+3*j)
    if(!tex?.id)continue
    const x=uv.getX(k),y=uv.getY(k)
    u+=x/3;v+=y/3
    const repeat=tex.map.wrapS===T.MirroredRepeatWrapping&&tex.map.wrapT===T.MirroredRepeatWrapping?.5:1
    tri[start+16+2*j]=(x*tex.map.repeat.x+tex.map.offset.x)*repeat
    tri[start+17+2*j]=(1-y*tex.map.repeat.y-tex.map.offset.y)*repeat
   }
   if(tag){tri[start+9]=[0,.035,.045,.28,.19][tag];continue}
   if(!tex?.field)continue
   const {w,h,rgb,packed}=tex.field
   const offset=4*(clamp(Math.floor(u*w),0,w-1)+w*clamp(Math.floor((1-v)*h),0,h-1))
   tint.setRGB(rgb[offset]/255,rgb[offset+1]/255,rgb[offset+2]/255,T.SRGBColorSpace)
   tint.lerp(owner.base,.42).toArray(tri,start+12)
   tri[start+9]=owner.rough*.4+packed[offset+1]/255*.6
  }
  geometry.push(tri)
 }
 data.root.traverse(add)
 if(data.photoWalls?.visible){
  data.photoWalls.updateMatrixWorld(true);data.photoWalls.traverse(add)
  // Put a thin pane in front of the reconstructed photo wall only where the
  // room model has a real opening. The wall behind carries the outdoor image.
  for(const {a} of data.walls)a.traverse(q=>{
   if(q.userData.optic!==2)return
   const glass=q.clone(false)
   glass.position.z=-Math.sign(q.position.z)*1.7
   glass.updateMatrix()
   glass.matrixWorld.multiplyMatrices(a.matrixWorld,glass.matrix)
   add(glass)
  })
 }
 light.ceiling.updateMatrixWorld();add(light.ceiling)
 return {count,geometry,tiles}
}
function rayPacket(data,state,light,cam,size,samples){
 cam.updateMatrixWorld()
 if(samples===4&&data.parts.some(({o})=>objectOptic(o)))size=Math.round(size*1.5)
 size=Math.min(size,Math.floor(Math.sqrt(1399000*Math.max(cam.aspect,1/cam.aspect))))
 const H=Math.round(size*Math.min(1,1/cam.aspect)),W=Math.round(size*Math.min(1,cam.aspect))
 const eye=cam.position.toArray(),E=cam.matrixWorld.elements,half=Math.tan(cam.fov*Math.PI/360)
 const v=(i,s)=>[E[i]*s,E[i+1]*s,E[i+2]*s,0]
 const camera=new Float32Array([...eye,samples===12?4:2,...v(8,-1),...v(0,half*cam.aspect),...v(4,half),
   ...light.sun.position.clone().normalize().toArray(),light.sun.intensity/1.9])
 const {count,geometry,tiles}=rayTriangles(data,state,light,Number($('#walkGloss').value)/28)
 camera[7]=23;camera[11]=tiles.length
 const packet=new Blob([new Uint32Array([W,H,count,samples]),camera,...geometry,...tiles],{type:'application/octet-stream'})
 return {W,H,packet,count,tiles:tiles.length}
}
// Filter the low-sample light pass, leaving the original photo texture untouched.
function filterLight(pixels,W,H,photo){
 let src=pixels,tmp=new Uint8Array(pixels.length)
 const size=photo>.5?Math.max(4,Math.round(W/110)):2
 for(let step=1;step<=size;step*=2){
  for(const vertical of [false,true]){
   for(let i=0;i<W*H;i++){
    const j=i*8,x=vertical?Math.floor(i/W):i%W
    const delta=step*(vertical?W:1)*8
    const a=x<step?j:j-delta,b=x+step>=(vertical?H:W)?j:j+delta
    // Never blur reflected detail into the opaque frame of a mirror.
    if(src[j+3]!==255){
     if(step>1){for(let c=0;c<8;c++)tmp[j+c]=src[j+c];continue}
     for(let c=0;c<8;c++){
      const l=src[a+3]===src[j+3]&&Math.abs(src[a+7]-src[j+7])<4?a:j
      const r=src[b+3]===src[j+3]&&Math.abs(src[b+7]-src[j+7])<4?b:j
      tmp[j+c]=c<4||c===7?src[j+c]:(src[l+c]+src[r+c]+src[j+c]*2+2)>>2
     }
    }else{
     const l=src[a+3]===255?a:j,r=src[b+3]===255?b:j
     for(let c=0;c<8;c++)tmp[j+c]=(src[l+c]+src[r+c]+src[j+c]*2+2)>>2
    }
   }
   const old=src;src=tmp;tmp=old
  }
 }
 return src
}
function applyRays(source,dest,pixels,W,H,photo){
 pixels=filterLight(pixels,W,H,photo)
 const amount=1-.54*clamp(photo,0,1)
 const width=source.width,height=source.height
 dest.width=width;dest.height=height
 const g=dest.getContext('2d',{willReadFrequently:true})
 g.drawImage(source,0,0)
 const image=g.getImageData(0,0,width,height),c=image.data
 const decode=Float32Array.from({length:256},(_,i)=>(i/255)**2.2)
 const encode=Uint8ClampedArray.from({length:4097},(_,i)=>255*(i/4096)**(1/2.2))
 for(let y=0;y<height;y++){
  const v=clamp((y+.5)*H/height-.5,0,H-1),j=v|0,t=v-j,next=j+1<H?W*8:0
  for(let x=0;x<width;x++){
   const u=clamp((x+.5)*W/width-.5,0,W-1),i=u|0,a=u-i,right=i+1<W?8:0
   const p=8*(j*W+i)
   const special=pixels[p+3]!==255||pixels[p+right+3]!==255||pixels[p+next+3]!==255||pixels[p+next+right+3]!==255
   for(let k=0;k<3;k++){
    const q=4*(y*width+x)+k,b=decode[c[q]],lo=p+k,hi=lo+next
    if(special){
     const sample=i=>pixels[i+3]===255?b*(1-amount+amount*pixels[i+k]/128)+amount*pixels[i+k+4]/510:pixels[i+k+4]/255
     const value=((1-a)*sample(p)+a*sample(p+right))*(1-t)+((1-a)*sample(p+next)+a*sample(p+next+right))*t
     c[q]=encode[Math.min(4096,Math.round(value*4096))]
     continue
    }
    const gain=((1-a)*pixels[lo]+a*pixels[lo+right])*(1-t)+((1-a)*pixels[hi]+a*pixels[hi+right])*t
    const add=((1-a)*pixels[lo+4]+a*pixels[lo+right+4])*(1-t)+((1-a)*pixels[hi+4]+a*pixels[hi+right+4])*t
    c[q]=encode[Math.min(4096,Math.round((b*(1-amount+amount*gain/128)+amount*add/510)*4096))]
   }
  }
 }
 g.putImageData(image,0,0)
}
function rayPreview(state,s,cam,light,data,canvas){
 const button=$('#raySwitch'),label=$('#rayStatus')
 if(!button)return
 const overlay=makeCanvas(1,1)
 overlay.id='litFrame';overlay.hidden=true;canvas.after(overlay)
 let serial=0,enabled=true,timer,rendering,controller,dead=false
 const ready=()=>state.traceReady&&enabled&&!dead&&s.extra===state&&(!native||stationReady())
 function invalidate(){
  serial++;overlay.hidden=true;clearTimeout(timer)
 }
 async function calculate(id,still){
  if(!ready()||id!==serial)return false
  if(rendering)await rendering
  if(!ready()||id!==serial)return false
  controller=new AbortController()
  const abort=controller
  const timeout=setTimeout(()=>abort.abort(),still?65000:30000)
  async function work(){
   try{
    const {W,H,packet,count,tiles}=rayPacket(data,state,light,cam,still?(native?768:1280):(native?352:544),still?12:4)
    label.textContent='正在计算 '+(still?4:2)+' 次反弹…'
    const response=await state.tracePost(packet,abort.signal)
    if(!response.ok)throw Error('trace')
    const pixels=new Uint8Array(await response.arrayBuffer())
    if(pixels.length!==W*H*8)throw Error('size')
    if(id!==serial||!ready())return false
    const target=still?makeCanvas(1,1):overlay
    applyRays(still||canvas,target,pixels,W,H,state.photoWeight||0)
    if(still)still.getContext('2d').drawImage(target,0,0)
    else overlay.hidden=false
    state.rayFrame={W,H,count,tiles,bounces:still?4:2,serial:id,still:!!still}
    label.textContent='纹理光追 · 最多 '+(still?'4':'2')+' 次反弹 · '+(still?'12':'4')+' 次采样'
    return true
   }catch{
    if(id===serial&&!dead){
     label.textContent='光追不可用，保留本机光照'
     if(native&&!stationReady())state.traceReady=false
    }
    return false
   }finally{clearTimeout(timeout)}
  }
  rendering=work()
  const result=await rendering
  if(controller===abort)rendering=null
  return result
 }
 function schedule(){
  invalidate()
  button.hidden=!state.traceReady
  if(!ready()){label.textContent=native&&state.traceReady&&!stationReady()?'授权已到期，使用本机光照':'';return}
  const id=serial
  label.textContent='停稳后更新光追'
  timer=setTimeout(()=>calculate(id),480)
 }
 button.onclick=()=>{
  enabled=!enabled
  button.textContent='光线追踪 · '+(enabled?'开':'关')
  button.setAttribute('aria-pressed',String(enabled));schedule()
 }
 return {schedule,invalidate,ready,still:source=>calculate(serial,source),dispose(){dead=true;invalidate();controller?.abort()}}
}
