// Material assignment stays on the model. Texture pixels and environment
// probes stay in the active scan and are never saved in the layout.
const opticNames=['原始表面','镜面','透明玻璃','不锈钢','黄铜']
function objectOptic(o){
 return o?.optic??o?.opticGuess??(o?.type==='mirror'?1:0)
}
function meshOptic(o,mesh){
 if(!o)return mesh.userData.optic||0
 if(o.type==='mirror'&&!mesh.userData.optic)return 0
 if(mesh.userData.support&&['table','desk'].includes(o.type)&&[1,2].includes(objectOptic(o)))return 0
 return o.optic??mesh.userData.optic??objectOptic(o)
}
// Only suggest a conductive finish on hard surfaces with repeat highlight
// evidence. Never infer transparency from a single bright spot.
function inferOptic(type,views){
 if(type==='mirror')return 1
 if(!['shelf','cabinet','table','desk'].includes(type))return 0
 const votes=[]
 for(const {v,o,clipped,bearing} of views){
  if(clipped||o.pct<64||o.pixels.length<360||!v.videoFrame||!Number.isFinite(bearing))continue
  if(votes.some(q=>Math.abs(yawDelta(bearing,q.bearing))<10))continue
  const n=v.seg.n,g=makeCanvas(n,n).getContext('2d')
  g.drawImage(v.source,0,0,n,n)
  const d=g.getImageData(0,0,n,n).data
  let bright=0,deep=0,neutral=0,gold=0
  for(const p of o.pixels){
   const r=d[4*p],g=d[4*p+1],b=d[4*p+2],l=(r+g+b)/3
   if(l>225)bright++
   if(l<72)deep++
   if(Math.max(r,g,b)-Math.min(r,g,b)<21)neutral++
   if(r>g*1.13&&g>b*1.37&&r>125)gold++
  }
  const count=o.pixels.length
  const tag=bright>.02*count&&bright<.23*count&&deep>.12*count?
   (neutral>.88*count?3:gold>.62*count?4:0):0
  votes.push({tag,bearing})
 }
 for(const tag of [3,4])if(votes.filter(v=>v.tag===tag).length>=Math.max(2,votes.length*.75))return tag
 return 0
}
function opticalPreview(data,scene,engine,state){
 const T=THREE,originals=new Map(),materials=new Map()
 let probe=null,cube=null,previous=''
 function material(k){
  if(!materials.has(k)){
   const color=[0,0xf8fcff,0xc4e7e2,0xc9d2de,0xe3b054][k]
   const m=new T.MeshStandardMaterial({color,metalness:k===2?.08:.94,
    transparent:k===2,opacity:k===2?.26:1,depthWrite:k!==2,roughness:[0,.045,.075,.29,.21][k],
    emissive:0x101214})
   materials.set(k,m)
  }
  return materials.get(k)
 }
 function sync(dragging){
  const special=[],hidden=new Set()
  for(const {a,o} of data.parts){
   const mode=objectOptic(o)
   if(mode)hidden.add(o.id)
   a.traverse(m=>{
    if(!m.isMesh||!m.visible||m.name==='contact')return
    const k=meshOptic(o,m)
    if(k){
     if(!originals.has(m))originals.set(m,{mat:m.material,shadow:m.castShadow})
     m.captureMaterial=originals.get(m).mat
     m.material=material(k);m.castShadow=k!==2
     special.push(m)
    }else if(originals.has(m)){
     const old=originals.get(m)
     m.material=old.mat;delete m.captureMaterial;m.castShadow=old.shadow;originals.delete(m)
    }
   })
  }
  if(state.gaussians)for(const c of state.gaussians.clouds)c.visible=state.gaussians.enabled&&!hidden.has(c.userData.owner)
  if(!special.length){previous='';return}
  if(dragging)return
  // One small shared local probe is a fallback when there is no workstation.
  const key=JSON.stringify(data.parts.map(({o})=>[o.x,o.y,o.r,o.fine,objectOptic(o)]))+String(data.photoWalls?.visible)
  if(key===previous)return
  previous=key
  if(!probe){
   probe=new T.WebGLCubeRenderTarget(128,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
   cube=new T.CubeCamera(1,4200,probe)
  }
  for(const m of special)m.visible=false
  try{
   special[0].getWorldPosition(cube.position)
   cube.position.y=Math.max(40,cube.position.y)
   cube.update(engine,scene)
  }finally{for(const m of special)m.visible=true}
  for(const m of materials.values())if(!m.envMap){m.envMap=probe.texture;m.needsUpdate=true}
 }
 function dispose(){
  for(const [mesh,old] of originals)mesh.material=old.mat
  for(const m of materials.values())m.dispose()
  probe?.dispose()
 }
 return {sync,dispose}
}
function opticControl(o,tools,apply){
 const label=document.createElement('label'),select=document.createElement('select')
 label.className='opticControl';label.textContent='表面'
 select.id='opticSelect';select.setAttribute('aria-label','家具材质')
 const auto=objectOptic({...o,optic:undefined})
 select.add(new Option('自动 · '+opticNames[auto],'auto'))
 opticNames.forEach((name,i)=>select.add(new Option(name,i)))
 select.value=o.optic==null?'auto':String(o.optic)
 select.onchange=()=>apply(select.value==='auto'?undefined:Number(select.value))
 label.append(select);tools.append(label)
}

