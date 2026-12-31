// View-dependent reconstruction for walking captures.
function showMovieRoute(s){
 const {shots,model}=activeTour(s),r=s.model.rooms[s.model.active].r
 const state=extraPanel(s,'走拍机位','<div class="routeGrid"><div><div id="routePhoto"></div><div id="maskControls" class="chips"></div><p class="sm" id="maskInfo"></p></div><div><canvas id="routeMap" width="480" height="340"></canvas><p id="routeStats"></p><button id="walkFromFrame" class="button green full">从这里漫游</button></div></div><div id="tourViews"></div>'+
  '<div id="routeCoverage"></div><div id="routeObjects"></div>'+
  '<p class="sm">点家具查看取景依据。想减少估算，请连续拍到侧面和背面。地图连线是估算路径，照片保留原摆位。机位被占用时将就近站立。</p>')
 const g=$('#routeMap').getContext('2d'),scale=Math.min(440/r.w,300/r.h)
 const scans=bestScans(shots,r.items.map(o=>({o})))
 const count=[...scans.values()].filter(q=>q.rear).length
 $('#routeCoverage').textContent='六自由度定位 '+(model.route.spatial||0)+' 次 · 镜头方向覆盖约 '+model.coverage+'°　·　'+count+' 件家具拍到相反方向　·　'+(model.route.bridges?model.route.bridges+' 个过渡机位 · ':'')+(model.route.closed?(model.route.ar?'接近起点':'已校正回环'):'未确认回到起点')
 let index=0
 function show(i,focus){
  index=i
  const v=shots[i],pic=makeCanvas(v.source.width,v.source.height)
  const ctx=pic.getContext('2d')
  ctx.drawImage(v.source,0,0)
  const items=v.items.filter(o=>o.modelId),controls=$('#maskControls')
  controls.replaceChildren()
  function choose(o,label){
   const btn=document.createElement('button')
   btn.textContent=label;btn.classList.toggle('current',focus===o)
   btn.setAttribute('aria-pressed',String(focus===o));btn.onclick=()=>show(i,o)
   controls.append(btn)
  }
  if(items.length)choose(undefined,'原片')
  for(const o of items){
   const id=r.items.findIndex(obj=>obj.id===o.modelId)
   if(id>=0)choose(o,catalog[r.items[id].type][0]+' '+(id+1))
  }
  $('#maskInfo').textContent=items.length?'点选家具查看分割范围，编号与试摆模型一致。':'此机位未匹配到可独立试摆的家具。'
  if(focus){
   const {n}=v.seg,layer=makeCanvas(n,n),g=layer.getContext('2d')
   g.fillStyle='rgba(13,195,159,.49)'
   for(const p of focus.pixels)g.fillRect(p%n,p/n|0,1,1)
   ctx.drawImage(layer,0,0,pic.width,pic.height)
   const ref=scans.get(focus.modelId)
   const seen=shots.filter(s=>s.items.some(o=>o.modelId===focus.modelId)).length
   $('#maskInfo').textContent=(focus.partial?'边缘未拍全，尺寸为估算，请退后补拍 · ':'')+(focus.network?'实例网络 '+Math.round(100*focus.confidence)+'% · ':focus.split?'按深度拆分 · ':'')+seen+' 个匹配机位 · '+(ref?.denseSupport?'主视图有 '+Math.round(100*ref.denseSupport/ref.o.pixels.length)+'% 的家具像素获得其他视角深度支持':'缺少一致的多视角深度，外形为估算')
   const [x,y,w,h]=focus.bounds
   ctx.lineWidth=3;ctx.strokeStyle='#fffde7';ctx.shadowBlur=5;ctx.shadowColor='#144b3b'
   ctx.strokeRect(x*pic.width,y*pic.height,w*pic.width,h*pic.height)
  }
  $('#routePhoto').replaceChildren(pic)
  $('#routeStats').textContent='机位 '+(i+1)+' / '+shots.length+'　·　'+v.time.toFixed(1)+' 秒　·　'+(v.ar?'ARCore 深度':i?v.inliers+' 个匹配点':'起点')
  const degrees=x=>((x||0)*180/Math.PI).toFixed(1)+'°'
  $('#routeStats').textContent+=' · '+(i?v.spatial?'六自由度':'平面回退':'参考机位')+
   '。估计房间坐标（厘米） X '+Math.round(v.eye[0])+' / Y '+Math.round(cameraHeight(v))+' / Z '+Math.round(v.eye[1])+
   '。偏航 '+degrees(rad(v.viewAngle))+'，俯仰 '+degrees(v.pitch)+'，侧倾 '+degrees(v.roll)+'。'
  g.clearRect(0,0,480,340);g.save();g.translate(240-r.w*scale/2,170-r.h*scale/2);g.scale(scale,scale)
  g.fillStyle='#fffdf7';g.fillRect(0,0,r.w,r.h)
  g.strokeStyle='#9dad9e';g.lineWidth=2/scale;g.strokeRect(0,0,r.w,r.h)
  g.fillStyle='#cbd8cc'
  for(const o of r.items){const b=box(o);g.fillRect(b.x,b.y,b.w,b.h)}
  g.strokeStyle='#45826a';g.lineWidth=3/scale;g.beginPath()
  shots.forEach(q=>q.segmentStart?g.moveTo(...q.eye):g.lineTo(...q.eye));g.stroke()
  for(const q of shots){g.beginPath();g.arc(...q.eye,4/scale,0,Math.PI*2);g.fillStyle='#226649';g.fill()}
  g.translate(...v.eye);g.rotate(rad(v.viewAngle));g.scale(1/scale,1/scale)
  g.fillStyle='#c07a2899';g.beginPath();g.moveTo(0,0);g.lineTo(-34,-54);g.lineTo(34,-54);g.fill()
  g.beginPath();g.arc(0,0,8,0,Math.PI*2);g.fillStyle='#a95b23';g.fill();g.restore()
  Array.from($('#tourViews').children).forEach((b,j)=>b.classList.toggle('current',j===i))
  for(const b of $('#routeObjects').children)b.classList.toggle('current',b.item===focus)
 }
 r.items.forEach((o,i)=>{
  const scan=scans.get(o.id)
  if(!scan||['plant','mirror'].includes(o.type))return
  const b=document.createElement('button'),sample=scan.rear||scan.left||scan.right||scan
  b.item=sample.o
  b.textContent=catalog[o.type][0]+' '+(i+1)+' · '+(scan.rear?'反向实拍':scan.left||scan.right?'侧面实拍，背面估算':'背面估算')
  b.onclick=()=>{
   show(shots.indexOf(sample.v),sample.o)
   $('#tourViews').children[index].scrollIntoView({block:'nearest',inline:'center'})
   $('#routePhoto').scrollIntoView({block:'nearest'})
  }
  $('#routeObjects').append(b)
 })
 shots.forEach((v,i)=>{
  const b=document.createElement('button'),c=makeCanvas(120,80)
  c.getContext('2d').drawImage(v.source,0,0,120,80)
  b.append(c);b.title='机位 '+(i+1);b.onclick=()=>show(i);$('#tourViews').append(b)
 })
 $('#walkFromFrame').onclick=()=>{state.dispose();openWalk(s,index)}
 show(0)
}
// Depth-image based rendering. Each vertex is unprojected to the same metric
// room frame as the movable furniture. Drop triangles across depth edges.
function captureMesh(v,r,changed,cols=168){
 const T=THREE,rows=clamp(Math.round(cols*v.source.height/v.source.width),72,cols*1.4|0)
 const vertices=[],tex=[],alpha=[],depth=[],index=[],seams=[],surface=[],indexWorld=[],{n,labels}=v.seg
 const mask=new Uint8Array(n*n)
 if(changed.size)for(const o of v.items)if(changed.has(o.modelId)){
  for(const p of completeSeat(v,o).pixels){
   for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++)if(p%n+i>=0&&p%n+i<n)mask[p+i+n*j]=1
  }
 }
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const u=i/cols,t=j/rows,p=clamp(Math.floor(t*n),0,n-1)*n+clamp(Math.floor(u*n),0,n-1)
  let z=depthAt(v,u,t)*100*v.scale
  const [x,y,b]=sweepPoint(v,u,t,1,v.viewAngle)
  if([3,28].includes(labels[p])&&y<-.085)z=clamp(-cameraHeight(v)/y,.65*z,z*1.35)
  const structural=[0,3,28,5].includes(labels[p])
  const hit=shellPoint(v,r,u,t)
  const filled=!!(mask[p]&&v.wallImage)
  if(filled)z=hit.d
  vertices.push(v.eye[0]-r.w/2+x*z,cameraHeight(v)+y*z,v.eye[1]-r.h/2+b*z)
  indexWorld.push(hit.x-r.w/2,hit.y,hit.z-r.h/2)
  surface.push(Number(filled||structural),Number((filled||structural)&&hit.plane===1),Number(filled))
  tex.push(u,1-t);depth.push(mask[p]&&!filled?0:z)
  alpha.push(clamp(Math.min(u,t,1-u,1-t)*14,0,1))
  if(!j||!i)continue
  const q=j*(cols+1)+i
  const triangle=(a,b,c)=>{
   const low=Math.min(depth[a],depth[b],depth[c])
   if(low<=15)return
   if(Math.max(depth[a],depth[b],depth[c])<low*1.25+8)index.push(a,b,c)
   else seams.push(a,b,c)
  }
  triangle(q-cols-2,q-1,q);triangle(q-cols-2,q,q-cols-1)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
 geo.setAttribute('confidence',new T.Float32BufferAttribute(alpha,1))
 geo.setAttribute('receptor',new T.Float32BufferAttribute(surface,3))
 geo.setAttribute('shell',new T.Float32BufferAttribute(indexWorld,3))
 // At the optical centre even depth jumps map exactly onto the source image.
 // Once translated, exclude those triangles to avoid stretched foreground edges.
 geo.userData.continuous=index.length
 geo.setIndex(index.concat(seams))
 const map=new T.CanvasTexture(v.source);map.colorSpace=T.SRGBColorSpace
 const plate=changed.size&&v.wallImage?new T.CanvasTexture(v.wallImage):map
 plate.colorSpace=T.SRGBColorSpace
 const mat=new T.ShaderMaterial({uniforms:{...bounceUniforms(),photo:{value:map},plate:{value:plate},blend:{value:1},exposure:{value:1},
   sunMap:{value:null},sunMatrix:{value:new T.Matrix4()},specularMap:{value:null},shadowStep:{value:0},reflection:{value:0},strength:{value:0}},
  transparent:true,side:T.DoubleSide,depthWrite:false,
  vertexShader:`attribute float confidence; attribute vec3 receptor,shell;
    varying vec2 coord; varying float edge; varying vec3 receive;
    varying vec4 screen,shadowCoord; varying vec3 roomPos;
    uniform mat4 sunMatrix;
    void main(){
     coord=uv;edge=confidence;receive=receptor;
     roomPos=position;shadowCoord=sunMatrix*vec4(shell,1.);
     screen=gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    #include <packing>
    ${bounceGLSL}
    uniform sampler2D photo,plate,sunMap,specularMap;
    uniform float blend,exposure,shadowStep,reflection,strength;
    varying vec2 coord;varying float edge;varying vec3 receive;
    varying vec4 screen,shadowCoord; varying vec3 roomPos;
    void main(){
     vec3 base=mix(texture2D(photo,coord).rgb,texture2D(plate,coord).rgb,smoothstep(.03,.88,receive.z));
     vec3 q=shadowCoord.xyz/shadowCoord.w;
     if(receive.x>.1&&strength>.0&&all(greaterThan(q,vec3(0.)))&&all(lessThan(q,vec3(1.)))){
      float shade=0.;
      for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
       float d=unpackRGBAToDepth(texture2D(sunMap,q.xy+vec2(float(i),float(j))*shadowStep));
       shade+=step(d+.0013,q.z)/9.;
      }
      base*=1.-strength*shade*receive.x;
     }
     if(receive.y>.01&&reflection>.0){
      vec2 at=screen.xy/screen.w*vec2(.5,-.5)+.5;
      vec3 radiance=texture2D(specularMap,at).rgb*.4;
      for(int i=1;i<=3;i++){
       vec2 delta=vec2(.0015,.005)*float(i);
       radiance+=.1*(texture2D(specularMap,at+delta).rgb+texture2D(specularMap,at-delta).rgb);
      }
      base=mix(base,radiance,reflection*receive.y);
     }
     base*=1.+indirectAt(roomPos)*.54;
     gl_FragColor=vec4(base*exposure,blend*edge);
    #include <colorspace_fragment>
    }`})
 mat.forceSinglePass=true;mat.map=map
 if(plate!==map)mat.addEventListener('dispose',()=>plate.dispose())
 mat.userData.hasPlate=plate!==map
 return new T.Mesh(geo,mat)
}
// Use the clean wall plate already computed for this camera. Reproject the
// translated cutouts and their depths together, keeping nearer silhouettes.
function translatedCapture(v,s,changed){
 if(!v.wallImage)return
 const moves=projectMoves(v,s,true)?.moves
 if(!moves||[...changed].some(id=>!moves.some(m=>m.obj.modelId===id)))return
 const source=composeOnPlate(v,moves,moveMask(v,moves),v.wallImage)
 const {width,height}=v.depth,data=v.depth.data.slice(),{n}=v.seg
 const old=new Uint8Array(n*n)
 for(const m of moves)for(const p of m.shape.pixels)old[p]=1
 for(const m of moves){
  const [x,y,w,h]=m.to,[a,b]=m.obj.bounds,pixels=new Set(m.shape.pixels)
  for(let j=Math.max(0,Math.floor(y*height));j<Math.min(height,(y+h)*height);j++)for(let i=Math.max(0,Math.floor(x*width));i<Math.min(width,(x+w)*width);i++){
   const u=(i+.5)/width,t=(j+.5)/height
   const su=a+(u-x)/m.ratio,st=b+(t-y)/m.ratio
   if(!pixels.has(Math.floor(su*n)+n*Math.floor(st*n)))continue
   const k=j*width+i,p=Math.floor(u*n)+n*Math.floor(t*n)
   const z=v.depth.data[Math.floor(su*width)+width*Math.floor(st*height)]/m.ratio
   if(z>.15&&(old[p]||data[k]>=z||[0,3,5,28].includes(v.seg.labels[p])))data[k]=z
  }
 }
 return {...v,source,depth:{width,height,data}}
}
// Rotate the measured surface itself for small edits near a known camera.
// Keep the original mesh for wider rotations and partially observed scenes.
function rotatedSurface(v,r,original,changed){
 const n=v.seg.n,owners=new Uint16Array(n*n),moves=[null]
 for(const obj of v.items){
  if(!changed.has(obj.modelId)||!obj.pixels?.length)continue
  const prev=original.items.find(o=>o.id===obj.modelId),now=r.items.find(o=>o.id===obj.modelId)
  if(!prev||!now||prev.w!==now.w||prev.h!==now.h||prev.elevation!==now.elevation)continue
  const angle=yawDelta(now.r*90+(now.fine||0),prev.r*90+(prev.fine||0))
  if(!angle||Math.abs(angle)>32)continue
  const b=box(prev),c=box(now)
  const x=b.x+b.w*.5-r.w*.5,z=b.y+b.h*.5-r.h*.5
  const tx=c.x+c.w*.5-r.w*.5,tz=c.y+c.h*.5-r.h*.5
  if(Math.hypot(x-tx,z-tz)>75)continue
  const id=moves.length
  moves.push({x,z,tx,tz,s:Math.sin(rad(angle)),c:Math.cos(rad(angle)),reach:Math.hypot(prev.w,prev.h)*.85,
   h:prev.elevation||modelHeights[prev.type]||100,fade:clamp((53-Math.abs(angle))/18,0,1)})
  for(const p of completeSeat(v,obj).pixels)owners[p]=id
 }
 if(moves.length!==1+changed.size)return
 const mesh=captureMesh(v,r,new Set(),innerWidth<720?224:352),geo=mesh.geometry
 const {position:P,uv,confidence,receptor,shell}=geo.attributes
 // Smooth noisy depth within each segmented surface before rotation.
 const stride=(innerWidth<720?224:352)+1
 const depth=new Float32Array(P.count),labels=new Uint16Array(P.count)
 for(let i=0;i<P.count;i++){
  const u=uv.getX(i),t=1-uv.getY(i)
  labels[i]=owners[clamp(Math.floor(n*t),0,n-1)*n+clamp(Math.floor(n*u),0,n-1)]
  if(labels[i])depth[i]=depthAt(v,u,t)*100*v.scale
 }
 const ids=new Uint16Array(P.count),coverage=new Int32Array(moves.length),available=new Int32Array(moves.length)
 for(let i=0;i<P.count;i++){
  const p=clamp(Math.floor(n*(1-uv.getY(i))),0,n-1)*n+clamp(Math.floor(n*uv.getX(i)),0,n-1)
  const id=labels[i],o=moves[id]
  if(!o)continue
  available[id]++
  if(!(depth[i]>15))continue
  let sum=0,total=0
  for(let j=-4;j<=4;j++)for(let k=-4;k<=4;k++){
   const a=i+j*stride+k
   if(labels[a]!==id||Math.abs(a%stride-i%stride)>4||Math.abs(depth[a]-depth[i])>32)continue
   const w=1/(1+(j*j+k*k)*.09)
   sum+=depth[a]*w;total+=w
  }
  const [px,py,pz]=sweepPoint(v,uv.getX(i),1-uv.getY(i),sum/total,v.viewAngle)
  const dx=v.eye[0]-r.w/2+px-o.x,dz=v.eye[1]-r.h/2+pz-o.z,y=cameraHeight(v)+py
  if(Math.hypot(dx,dz)>o.reach||y<0||y>o.h+24)continue
  const x=o.tx+dx*o.c-dz*o.s,z=o.tz+dz*o.c+dx*o.s
  const edge=owners[p-1]!==id||owners[p+1]!==id||owners[p-n]!==id||owners[p+n]!==id
  coverage[id]++;ids[i]=id;P.setXYZ(i,x,y,z);shell.setXYZ(i,x,y,z)
  receptor.setXYZ(i,.32,0,0);confidence.setX(i,o.fade*(edge?.24:1))
 }
 const faces=[],idx=geo.index.array
 for(let k=0;k<geo.userData.continuous;k+=3){
  const a=idx[k],b=idx[k+1],c=idx[k+2]
  if(ids[a]&&ids[a]===ids[b]&&ids[a]===ids[c])faces.push(a,b,c)
 }
 if(faces.length<90||coverage.some((v,i)=>i&&(v<90||v<available[i]*.75))){disposeInterior(mesh);return}
 geo.setIndex(faces);geo.computeBoundingSphere()
 mesh.material.side=THREE.FrontSide
 mesh.material.depthWrite=true
 mesh.renderOrder=4
 return mesh
}
function projectCapture(s,scene,engine,data,views,r,light){
 const T=THREE,layer=new T.Scene(),cache=new Map()
 const depthOnly=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
 const original=s.original.rooms[s.model.active||0].r,ids=new Set(original.items.map(o=>o.id))
 let key='',visible=null,repaint=null
 function clear(){
  if(repaint?.mesh)disposeInterior(repaint.mesh)
  if(repaint?.patch)disposeInterior(repaint.patch)
  repaint=null
  for(const mesh of cache.values())disposeInterior(mesh)
  layer.clear();cache.clear()
 }
 const api={active:true,weight:0,pick(ray,hit){
  if(!visible||api.weight<.6)return
  const {mesh,v,changed}=visible
  const pixel=ray.intersectObject(mesh,false)[0]
  if(!pixel||hit&&changed.has(hit.o.id)&&hit.distance<pixel.distance)return
  const {n}=v.seg,p=Math.floor(pixel.uv.x*n)+Math.floor((1-pixel.uv.y)*n)*n
  const region=v.items.find(o=>o.modelId&&!changed.has(o.modelId)&&o.pixels?.includes(p))
  return region&&data.parts.find(q=>q.o.id===region.modelId)?.o
 },draw(cam,dragging=false){
  api.weight=0;api.repainted=false;visible=null
  if(!api.active)return
  const changed=new Set(ids)
  for(const {o,a} of data.parts){
   const before=original.items.find(x=>x.id===o.id)
   const moved=!!objectOptic(o)||!before||['x','y','r','fine','w','h','elevation'].some(k=>before[k]!==o[k])
   if(moved)changed.add(o.id);else changed.delete(o.id)
   a.traverse(c=>{if(c.isMesh&&c.name!=='contact'){if(moved)c.layers.enable(2);else c.layers.disable(2)}})
  }
  const next=Array.from(changed).join('/')
  if(next!==key){clear();key=next}
  const x=cam.position.x+r.w/2,z=cam.position.z+r.h/2
  const yaw=-cam.rotation.y*180/Math.PI
  const picks=views.map(v=>{
   const distance=Math.hypot(x-v.eye[0],z-v.eye[1],cam.position.y-cameraHeight(v))
   const angle=Math.hypot(yawDelta(yaw,v.viewAngle),(cam.rotation.x-(v.pitch||0))*180/Math.PI)
   const tilt=Math.abs(cam.rotation.x)*180/Math.PI
   const vertical=Math.atan(v.source.height/(2*focal(v)))*360/Math.PI
   return {v,distance,weight:Math.exp(-((distance/108)**2))*clamp((vertical*.88-tilt)/(vertical*.52),0,1)*clamp((v.fov*.93-angle)/(v.fov*.42),0,1)}
  }).filter(q=>q.weight>.045).sort((a,b)=>b.weight-a.weight).slice(0,2)
  if(!picks.length)return
  const first=picks[0]
  if(!dragging&&!r.items.some(o=>objectOptic(o))&&changed.size&&first.weight>.58&&first.v.wallImage){
   const layout=JSON.stringify(r.items.filter(o=>changed.has(o.id)))
   if(repaint?.v!==first.v||layout!==repaint.layout){
    if(repaint?.mesh)disposeInterior(repaint.mesh)
    if(repaint?.patch)disposeInterior(repaint.patch)
    const photo=translatedCapture(first.v,s,changed)
    repaint={v:first.v,layout,mesh:photo&&captureMesh(photo,r,new Set()),patch:!photo&&rotatedSurface(first.v,r,original,changed)}
   }
   if(repaint.mesh)first.corrected=repaint.mesh
   if(repaint.patch&&first.weight>.87)first.patch=repaint.patch
  }
  const auto=engine.autoClear,old=cam.layers.mask,background=scene.background,shadows=engine.shadowMap.autoUpdate
  try{
   engine.shadowMap.autoUpdate=false
   engine.autoClear=false;engine.clearDepth()
   if(changed.size&&!first.corrected&&!first.patch){
    cam.layers.set(2);scene.background=null;scene.overrideMaterial=depthOnly
    engine.render(scene,cam)
    scene.overrideMaterial=null;scene.background=background;cam.layers.mask=old
   }
   layer.clear()
   const clip=(geo,distance)=>geo.setDrawRange(0,distance<3?geo.index.count:geo.userData.continuous)
   for(const {v,weight,distance} of picks.reverse()){
    if(changed.size&&v.wallImage&&cache.has(v)&&!cache.get(v).material.userData.hasPlate){
     disposeInterior(cache.get(v));cache.delete(v)
    }
    if(!cache.has(v))cache.set(v,captureMesh(v,r,changed))
    const mesh=cache.get(v)
    clip(mesh.geometry,distance)
    mesh.renderOrder=layer.children.length+1
    mesh.material.uniforms.blend.value=first.patch&&v===first.v?1:weight*(changed.size?.80:.98)
    visible={mesh,v,changed}
    layer.add(mesh);api.weight=Math.max(api.weight,weight)
   }
   if(first.corrected){
    const mesh=first.corrected
    clip(mesh.geometry,first.distance)
    api.repainted=true
    mesh.renderOrder=3
    mesh.material.uniforms.blend.value=clamp((first.weight-.58)/.4,0,1)
    layer.add(mesh)
   }
   if(first.patch){
    first.patch.material.uniforms.blend.value=1
    api.repainted=true
    layer.add(first.patch)
   }
   const exposure=.55+.45*Number($('#walkSun').value)/19
   for(const mesh of layer.children){
    const u=mesh.material.uniforms,sh=light.sun.shadow
    Object.assign(u,light.bounce.uniforms)
    u.exposure.value=exposure
    if(!sh.map)continue
    u.sunMap.value=sh.map.texture;u.sunMatrix.value.copy(sh.matrix)
    u.shadowStep.value=1.75/sh.mapSize.x
    u.strength.value=Math.min(.47,light.sun.intensity*.18)*(changed.size||Number($('#walkDirection').value)?1:.22)
    u.specularMap.value=light.reflection
    u.reflection.value=Number($('#walkGloss').value)/135
   }
   if(first.patch)layer.remove(first.patch)
   engine.render(layer,cam)
   if(first.patch){
    // A stationary foreground must still hide the rotated photo samples.
    layer.clear();layer.add(cache.get(first.v))
    engine.clearDepth();layer.overrideMaterial=depthOnly
    try{engine.render(layer,cam)}finally{layer.overrideMaterial=null}
    layer.clear();layer.add(first.patch);engine.render(layer,cam)
   }
   if(cache.size>4)for(const [v,m] of cache)if(!m.parent){disposeInterior(m);cache.delete(v)}
  }finally{
   scene.overrideMaterial=null;scene.background=background;cam.layers.mask=old;engine.autoClear=auto;engine.shadowMap.autoUpdate=shadows
  }
 },dispose(){clear();depthOnly.dispose()}}
 return api
}
// Register overlapping reverse captures in the primary rear image. A clipped
// secondary view may supply material, but must never stretch to a full back.
function alignRear(primary,sample){
 const a=primary.v,b=sample.v
 if(!a.features||!b.features)return
 const coords=(q,p)=>{
  const n=q.v.seg.n,[x,y,w,h]=q.o.bounds
  q.mask??=new Set(q.o.pixels)
  if(!q.mask.has(Math.floor(p.u*n)+n*Math.floor(p.t*n)))return
  return [(p.u-x)/w,(p.t-y)/h]
 }
 const pairs=[]
 for(const {p,q} of matchVideo(a,b).pairs){
  const A=coords(primary,p),B=coords(sample,q)
  if(A&&B)pairs.push({A,B})
 }
 if(pairs.length<6)return
 const fit=axis=>{
  const scales=[]
  for(let i=0;i<pairs.length;i++)for(let j=0;j<i;j++){
   const d=pairs[i].B[axis]-pairs[j].B[axis]
   if(Math.abs(d)>.17)scales.push((pairs[i].A[axis]-pairs[j].A[axis])/d)
  }
  const scale=depthMedian(scales)
  if(!(scale>.24&&scale<1.42))return
  return [scale,depthMedian(pairs.map(p=>p.A[axis]-p.B[axis]*scale))]
 }
 const X=fit(0),Y=fit(1)
 if(!X||!Y)return
 const good=pairs.filter(({A,B})=>Math.hypot(A[0]-X[0]*B[0]-X[1],A[1]-Y[0]*B[1]-Y[1])<.035)
 if(good.length<Math.max(6,pairs.length*.68))return
 return [X[1],Y[1],X[0],Y[0]]
}
function bindBackPatches(front,views,id){
 const rear=front.rear
 if(!rear)return
 for(const q of rear.alternates)q.placement=alignRear(rear,q)
 for(const v of views){
  if(v===rear.v||rear.alternates.length>=5)continue
  const o=v.items.find(o=>o.modelId===id)
  if(!o||!o.pixels||o.pixels.length<140||o.pct<50||Math.abs(yawDelta(o.bearing,rear.o.bearing))>20)continue
  const [x,y,w,h]=o.bounds
  if(x>.01&&y>.01&&x+w<.99&&y+h<.99)continue
  const q={o,v,depth:surfaceDepth(v,o)}
  q.placement=alignRear(rear,q)
  if(q.placement)rear.alternates.push(q)
 }
}
// Fill hidden upholstery from intact edge patches. Reject seams crossing the
// object mask and strong colour outliers (pillows or hardware). Overlap-add
// with a raised cosine window so individual texture repeats do not show seams.
function patchBack(g,W,H,scan){
 const sources=[scan.left,scan.right].filter(Boolean)
 if(!sources.length)sources.push(scan)
 const patches=[]
 for(const source of sources){
  const {v,o}=source,[u,t,w,h]=o.bounds,n=v.seg.n
  const mask=new Uint8Array(n*n)
  for(const p of o.pixels)mask[p]=1
  const ctx=makeCanvas(n*2,n*2).getContext('2d',{willReadFrequently:true})
  ctx.drawImage(v.source,0,0,n*2,n*2)
  const pix=ctx.getImageData(0,0,n*2,n*2).data
  for(let y=Math.ceil(t*n);y+6<(t+h)*n;y+=3)for(let x=Math.ceil(u*n);x+6<(u+w)*n;x+=3){
   const a=((x+3)/n-u)/w
   if(source===scan&&a>.25&&a<.75)continue
   let ok=true
   for(let j=-1;j<=6&&ok;j++)for(let i=-1;i<=6;i++)if(!mask[(y+j)*n+x+i]){ok=false;break}
   if(!ok)continue
   const data=new Float32Array(432),avg=[0,0,0]
   for(let j=0;j<12;j++)for(let i=0;i<12;i++){
    const p=4*((2*y+j)*2*n+2*x+i)
    for(let c=0;c<3;c++){
     const val=pix[p+c]
     data[3*(j*12+i)+c]=val;avg[c]+=val/144
    }
   }
   patches.push({height:((y+3)/n-t)/h,data,avg})
  }
 }
 if(patches.length<3)return
 const scene=g.getImageData(0,0,W,H),d=scene.data
 const stride=clamp(Math.round(H/20),5,13)
 for(let y=0;y<H+stride;y+=stride){
  const sorted=patches.slice().sort((a,b)=>Math.abs(a.height-y/H)-Math.abs(b.height-y/H)).slice(0,20)
  const center=[0,1,2].map(c=>depthMedian(sorted.map(q=>q.avg[c])))
  const pool=sorted.filter(p=>Math.hypot(...p.avg.map((v,i)=>v-center[i]))<48)
  if(!pool.length)continue
  for(let x=0;x<W+stride;x+=stride){
   const {data,avg}=pool[((x*37+y*13)^((x+11)*43))%pool.length]
   for(let j=-stride;j<stride;j++)for(let i=-stride;i<stride;i++){
    if(x+i<0||x+i>=W||y+j<0||y+j>=H)continue
    const weight=.25*(1+Math.cos(i*Math.PI/stride))*(1+Math.cos(j*Math.PI/stride))
    const k=3*(Math.floor((1+j/stride)*6)*12+Math.floor((1+i/stride)*6))
    for(let c=0;c<3;c++)d[4*((y+j)*W+x+i)+c]+=weight*clamp(data[k+c]-avg[c],-24,24)*.74
   }
  }
 }
 g.putImageData(scene,0,0)
}
function attachReverseViews(result,views){
 for(const [id,front] of result){
  if(!front.v.videoFrame)continue
  for(const v of views)for(const o of v.items){
   if(o.modelId!==id||v===front.v||!o.pixels||o.pct<48||o.pixels.length<220)continue
   const [x,y,w,h]=o.bounds
   if(x<.01||y<.01||x+w>.99||y+h>.99)continue
   const delta=yawDelta(o.bearing,front.o.bearing)
   const travel=Math.hypot(v.eye[0]-front.v.eye[0],v.eye[1]-front.v.eye[1])
   if(!Number.isFinite(delta)||travel<32||Math.abs(delta)<56)continue
   const key=Math.abs(delta)>136?'rear':delta>0?'left':'right'
   const weight=o.pct*o.pixels.length/(1+Math.abs(Math.abs(delta)-(key==='rear'?180:90))*.04)
   const prior=front[key],sample={v,o,weight,depth:surfaceDepth(v,o),delta}
   const options=[sample,...(prior?[prior,...prior.alternates]:[])].sort((a,b)=>b.weight-a.weight)
   const first=options[0]
   front[key]={...first,alternates:options.slice(1).filter(a=>Math.abs(yawDelta(a.delta,first.delta))<18)
    .slice(0,3).map(({o,v,weight,depth,delta})=>({o,v,weight,depth,delta}))}
  }
  bindBackPatches(front,views,id)
 }
 return result
}
function observedBackZ(scan,u,t,D){
 if(!scan.rear)return null
 const distances=[]
 for(const sample of [scan.rear,...(scan.rear.alternates||[])]){
 const {o,v,depth}=sample,[x,y,w,h]=o.bounds
 const [sx,sy,sw,sh]=sample.placement||[0,0,1,1]
 const U=(1-u-sx)/sw,V=(t-sy)/sh
 if(U<0||U>=1||V<0||V>=1)continue
 const a=x+U*w,b=y+V*h,n=v.seg.n
 sample.mask??=new Set(o.pixels)
 if(!sample.mask.has(Math.floor(a*n)+Math.floor(b*n)*n))continue
 const z=depthAt(v,a,b)
 if(z&&depth)distances.push((z-depth)*100*v.scale)
 }
 return distances.length?-D*.45+clamp(depthMedian(distances),-D*.05,D*.18):null
}
// Extend the colour of edge strips at each height, without stamping a
// cushion, handle or ornament from the front across the unseen back.
function extendBands(g,W,H,scan,obj){
 if(!scan)return
 const src=scan.left||scan.right||scan
 const {v,o}=src,n=v.seg.n,[left,top,w,h]=o.bounds
 const bands=Array.from({length:16},()=>[])
 const c=makeCanvas(n,n).getContext('2d',{willReadFrequently:true})
 c.drawImage(v.source,0,0,n,n)
 const pixels=c.getImageData(0,0,n,n).data
 for(const p of o.pixels){
  const u=((p%n+.5)/n-left)/w,t=(((p/n|0)+.5)/n-top)/h
  if(u<.05||u>.95||src===scan&&u>.26&&u<.74||t<0||t>=1)continue
  bands[t*16|0].push(p*4)
 }
 const gradient=g.createLinearGradient(0,0,0,H)
 let count=0
 for(const [i,band] of bands.entries()){
  if(band.length<6)continue
  const rgb=[0,1,2].map(j=>Math.round(depthMedian(band.map(p=>pixels[p+j]))))
  gradient.addColorStop((i+.5)/16,'rgb('+rgb.join(',')+')')
  count++
 }
 if(count>1){
  g.globalAlpha=src===scan?.35:.55;g.fillStyle=gradient;g.fillRect(0,0,W,H);g.globalAlpha=1
 }
}
// R = high-pass relief, G = estimated roughness. This is not a calibrated
// reflectance scan. The auxiliary map also drives the triangle light pass.
function scanMaterial(map,obj,emissive){
 const T=THREE,img=map.image,s=Math.min(1,256/Math.max(img.width,img.height))
 const W=Math.max(2,Math.round(img.width*s)),H=Math.max(2,Math.round(img.height*s))
 const c=makeCanvas(W,H),g=c.getContext('2d',{willReadFrequently:true})
 g.drawImage(img,0,0,W,H)
 const out=g.getImageData(0,0,W,H),d=out.data,lum=new Float32Array(W*H)
 for(let i=0;i<lum.length;i++)lum[i]=.21*d[i*4]+.72*d[i*4+1]+.07*d[i*4+2]
 const textile=['sofa','chair','bed','bench'].includes(obj.type)
 const base=(obj.finish?.roughness??.8)*(textile?1:.8)
 for(let i=0;i<lum.length;i++){
  const l=lum[i],j=4*i
  const a=i%W?lum[i-1]:l,b=(i+1)%W?lum[i+1]:l,e=lum[i-W]??l,f=lum[i+W]??l
  const detail=l-(a+b+e+f)*.25
  const contrast=Math.abs(a-b)+Math.abs(e-f)
  const glint=clamp((Math.min(d[j],d[j+1],d[j+2])-175)/70,0,1)
  d[j]=128+clamp(detail*3,-48,48)
  d[j+1]=255*clamp(base+Math.min(.13,contrast*.002)-glint*(textile?.13:.34),.16,.98)
  d[j+2]=0;d[j+3]=255
 }
 g.putImageData(out,0,0)
 const detail=new T.CanvasTexture(c)
 return new T.MeshStandardMaterial({map,roughness:1,roughnessMap:detail,bumpMap:detail,
  bumpScale:textile?.08:.035,emissiveMap:map,emissive})
}
function rearSurface(obj,source,side=false,scan=null){
 const T=THREE,seat=['sofa','bed','chair','bench'].includes(obj.type)
 const width=side?obj.h:obj.w,height=obj.elevation||modelHeights[obj.type]
 const W=clamp(Math.round(width*3),160,600),H=clamp(Math.round(height*3),160,600)
 const canvas=makeCanvas(W,H),g=canvas.getContext('2d')
 const tile=fabricBank.get(obj.finish?.id)
 g.fillStyle=obj.finish?.color||'#aca18d';g.fillRect(0,0,W,H)
 if(tile){
  const pat=g.createPattern(tile,'repeat')
  if(!seat)pat.setTransform(new DOMMatrix().scale(.9,3))
  g.fillStyle=pat;g.globalAlpha=.72;g.fillRect(0,0,W,H);g.globalAlpha=1
 }
 if(!source||source===scan?.rear){
  extendBands(g,W,H,scan,obj)
  if(scan&&scan.v.videoFrame)patchBack(g,W,H,scan)
 }
 // Extend a sampled material over hidden regions. Do not mirror front details.
 const shade=g.createLinearGradient(0,0,0,H)
 shade.addColorStop(0,'#fff8e43d');shade.addColorStop(.055,'#ffffff08')
 shade.addColorStop(.87,'#210e0611');shade.addColorStop(1,'#190e083e')
 g.fillStyle=shade;g.fillRect(0,0,W,H)
 if(seat){
  g.lineWidth=2;g.strokeStyle='#3422174a'
  g.strokeRect(5,5,W-10,H-10);g.strokeStyle='#fffffc36';g.strokeRect(7,7,W-14,H-14)
  if(obj.type==='sofa'&&!side&&width>155){
   g.fillStyle='#25181138';g.fillRect(W/2,6,1.4,H-12)
   g.fillStyle='#fff9ea30';g.fillRect(W/2+1.4,6,1.5,H-12)
  }
 }
 if(source){
  const layers=[source,...(source.alternates||[])]
  for(const sample of layers.reverse()){
   const {o,v}=sample,[x,y,w,h]=o.bounds,A=v.source.width,B=v.source.height
   const c=silhouette(v,o),ctx=c.getContext('2d')
   ctx.globalCompositeOperation='source-in';ctx.drawImage(v.source,0,0)
   // Highest-confidence original pixels win. Secondary captures fill holes
   // only, preventing double edges around legs, seams and handles.
   const [sx,sy,sw,sh]=sample.placement||[0,0,1,1]
   g.drawImage(c,x*A,y*B,w*A,h*B,sx*W,sy*H,sw*W,sh*H)
  }
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return scanMaterial(map,obj,source?0x646464:0x262626)
}
function completeGeometry(g,obj,scan,face,back,rim,surface){
 const T=THREE,geo=g.toNonIndexed(),uv=geo.attributes.uv,pos=geo.attributes.position
 g.dispose();geo.clearGroups()
 const H=obj.elevation||modelHeights[obj.type],D=obj.h
 for(let i=face;i<face+back;i++)uv.setX(i,1-uv.getX(i))
 geo.addGroup(0,face,0);geo.addGroup(face,back,1)
 const sideMap=rearSurface(obj,null,true,scan)
 const mats=[surface,rearSurface(obj,scan.rear,false,scan),sideMap]
 if(scan.left)mats[3]=rearSurface(obj,scan.left,true)
 if(scan.right){mats[3]??=sideMap;mats[4]=rearSurface(obj,scan.right,true)}
 // Batch by material so each rim does not generate a draw call per pixel.
 const batches=[[],[],[],[],[]]
 for(let i=face+back;i<face+back+rim;i+=6){
  const horizontal=Math.abs(pos.getX(i)-pos.getX(i+2))>Math.abs(pos.getY(i)-pos.getY(i+2))
  const left=pos.getX(i)<0
  const mat=horizontal?2:left&&scan.left?3:!left&&scan.right?4:2
  for(let j=i;j<i+6;j++){
   const z=pos.getZ(j)/D+.5
   uv.setXY(j,horizontal?uv.getX(j):left?z:1-z,horizontal?z:pos.getY(j)/H)
   batches[mat].push(j)
  }
 }
 const index=Array.from({length:face+back},(_,i)=>i)
 batches.forEach((batch,i)=>{
  if(!batch.length)return
  geo.addGroup(index.length,batch.length,i)
  for(const k of batch)index.push(k)
 })
 geo.setIndex(index)
 const mesh=new T.Mesh(geo,mats)
 mesh.castShadow=mesh.receiveShadow=true;mesh.name='实拍轮廓'
 mesh.userData.back=scan.rear?'反向取景与材质补全':'材质与几何估算'
 mesh.userData.matches=scan.support||0
 mesh.userData.captureFaces={0:[0,0,1]}
 if(scan.rear)mesh.userData.captureFaces[1]=[0,0,-1]
 if(scan.left)mesh.userData.captureFaces[3]=[-1,0,0]
 if(scan.right)mesh.userData.captureFaces[4]=[1,0,0]
 mesh.userData.observedSides=Number(!!scan.left)+Number(!!scan.right)
 return mesh
}
