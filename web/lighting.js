// Estimate the dominant opening and the ambient tint from the capture.
function lightProbe(views,r){
 let x=0,z=0,total=0,rr=0,gg=0,bb=0,samples=0
 for(const v of views){
  const {n,labels}=v.seg,g=makeCanvas(n,n).getContext('2d')
  g.drawImage(v.source,0,0,n,n)
  const d=g.getImageData(0,0,n,n).data
  for(let p=0;p<labels.length;p+=3){
   const k=labels[p],i=p*4
   if(k===0||k===5){rr+=d[i];gg+=d[i+1];bb+=d[i+2];samples++}
   if(k!==8&&k!==82)continue
   const weight=(.12+.88*d[i+1]/255)**2
   const a=rad(v.viewAngle||0)+Math.atan(((p%n+.5)/n-.5)*v.source.width/focal(v))
   x+=Math.sin(a)*weight;z-=Math.cos(a)*weight;total+=weight
  }
 }
 const angle=total?Math.atan2(x,-z):r.win[0]*Math.PI/2
 return {angle,tint:samples?new THREE.Color(clamp(rr/gg,.83,1.12),1,clamp(bb/gg,.78,1.12)):new THREE.Color(1,1,.94)}
}
function walkLights(scene,data,views,r,engine){
 const T=THREE,{angle,tint}=lightProbe(views,r)
 const sky=new T.HemisphereLight(tint,0xd6c7b5,1.95),sun=new T.DirectionalLight(0xfff3e4,2.1)
 const span=Math.hypot(r.w,r.h)
 sun.position.set(Math.sin(angle)*span,span*.83,-Math.cos(angle)*span)
 sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-span*.55,right:span*.55,top:span*.55,bottom:-span*.55,near:1,far:span*3})
 sun.shadow.camera.updateProjectionMatrix()
 const res=innerWidth<750?1024:2048
 sun.shadow.mapSize.set(res,res);sun.shadow.bias=-.00022;sun.shadow.normalBias=.7
 engine.shadowMap.enabled=true;engine.shadowMap.type=T.PCFSoftShadowMap
 scene.add(sky,sun,sun.target)
 for(const {a} of data.walls)a.traverse(q=>q.castShadow=false)
 const ceiling=new T.Mesh(new T.PlaneGeometry(r.w,r.h),new T.MeshStandardMaterial({color:0xfffbf2,emissive:0x373631}))
 ceiling.position.y=r.ceiling||270;ceiling.rotation.x=Math.PI/2;scene.add(ceiling)
 // Mirror the eye across the floor. Keep the reflection pass out of the shadow map.
 const buffer=new T.WebGLRenderTarget(512,320,{depthBuffer:true})
 const mirrored=new T.PerspectiveCamera(),slab=data.root.children[0].children.find(o=>o.userData.floor===0)
 const surface=new T.Mesh(new T.PlaneGeometry(r.w,r.h),new T.ShaderMaterial({
  uniforms:{reflection:{value:buffer.texture},strength:{value:.17}},
  transparent:true,depthWrite:false,
  vertexShader:`varying vec4 screen;varying float grazing;
  void main(){
   vec4 p=modelMatrix*vec4(position,1.);
   grazing=1.-abs(normalize(cameraPosition-p.xyz).y);
   gl_Position=screen=projectionMatrix*viewMatrix*p;
  }`,
  fragmentShader:`uniform sampler2D reflection; uniform float strength;
  varying vec4 screen; varying float grazing;
  void main(){
    vec2 uv=screen.xy/screen.w*vec2(.5,-.5)+.5;
    vec2 stepUV=vec2(.002,.007)*(1.45-grazing);
    vec3 c=texture2D(reflection,uv).rgb*.28;
    for(int i=1;i<=3;i++){
     vec2 delta=stepUV*float(i);
     c+=.12*(texture2D(reflection,uv+delta).rgb+texture2D(reflection,uv-delta).rgb);
    }
    gl_FragColor=vec4(c,strength*(.27+.73*grazing*grazing));
    #include <colorspace_fragment>
  }`
 }))
 surface.rotation.x=-Math.PI/2;surface.position.y=.16;scene.add(surface)
 const bounce=roomBounce(r,data,sun)
 const contacts=data.parts.map(p=>p.a.getObjectByName('contact')).filter(Boolean)
 return {
  sun,sky,bounce,ceiling,reflection:buffer.texture,angle,span,
  draw(cam,reflect){
   bounce.refresh()
   surface.visible=false
   if(reflect>0){
    const size=innerWidth<750?384:704
    buffer.setSize(Math.round(size*Math.min(1,cam.aspect)),Math.round(size*Math.min(1,1/cam.aspect)))
    mirrored.copy(cam);mirrored.position.y=-cam.position.y;mirrored.rotation.set(-cam.rotation.x,cam.rotation.y,0,'YXZ')
    slab.visible=false;contacts.forEach(o=>o.visible=false)
    const previous=engine.getRenderTarget()
    try{engine.setRenderTarget(buffer);engine.render(scene,mirrored)}
    finally{engine.setRenderTarget(previous);slab.visible=true;contacts.forEach(o=>o.visible=true)}
    surface.material.uniforms.strength.value=reflect;surface.visible=true
   }
   engine.render(scene,cam)
  },
  dispose(){bounce.dispose();buffer.dispose();sun.shadow.dispose()}
 }
}
// Restore occlusion from original foreground depth and translate the object's
// lighting cues to its destination. Reflections are restricted to detected floor.
function photoLighting(v,m,cut,canvas,light,common){
 const {width:W,height:H}=canvas,{n,labels}=v.seg
 const [x,y,w,h]=m.obj.bounds,[a,b,r,d]=m.to
 const g=canvas.getContext('2d'),base=(b+d)*H
 const shadow=makeCanvas(W,H),ctx=shadow.getContext('2d')
 const dx=clamp((a+r*.5-light.x)*.68,-.38,.38)
 const scale=m.ratio
 ctx.save()
 ctx.translate(a*W,base)
 ctx.transform(scale,0,-dx*scale,-.23*scale,0,0)
 ctx.drawImage(cut,-x*W,-(y+h)*H)
 ctx.restore();ctx.globalCompositeOperation='source-in';ctx.fillStyle='#241912';ctx.fillRect(0,0,W,H)
 ctx.globalCompositeOperation='source-over'
 ctx.save();ctx.globalAlpha=light.gloss
 ctx.translate(a*W,base);ctx.scale(scale,-scale*.82);ctx.drawImage(cut,-x*W,-(y+h)*H);ctx.restore()
 const floor=makeCanvas(n,n),fg=floor.getContext('2d'),area=fg.createImageData(n,n)
 for(let p=0;p<labels.length;p++){
  if(![3,28].includes(labels[p])&&!common[p])continue
  const t=clamp(1-((p/n|0)/n-b-d)/Math.max(.08,d*.68),0,1)
  area.data[4*p+3]=Math.round(255*t*t)
 }
 fg.putImageData(area,0,0)
 ctx.globalCompositeOperation='destination-in';ctx.drawImage(floor,0,0,W,H)
 g.save();g.filter='blur('+Math.max(2,W/260)+'px)';g.globalAlpha=.24;g.drawImage(shadow,0,0);g.restore()
}
function photoProbe(v){
 const {labels,n}=v.seg,g=makeCanvas(n,n).getContext('2d')
 g.drawImage(v.source,0,0,n,n)
 const d=g.getImageData(0,0,n,n).data
 let x=0,w=0,bright=0,floor=0
 for(let p=0;p<labels.length;p++){
  const lum=d[p*4+1]
  if(labels[p]===8){x+=lum*(p%n+.5)/n;w+=lum}
  if(labels[p]===3){floor++;if(lum>174)bright++}
 }
 return {x:w?x/w:.72,gloss:clamp(bright/(floor||1)*1.7,.12,.76)}
}
function foregroundMask(v,moves,out,common){
 if(!v.depth)return
 const {n,labels}=v.seg,{width:W,height:H}=out
 const layer=makeCanvas(n,n),g=layer.getContext('2d'),mask=g.createImageData(n,n)
 const nearest=new Float32Array(n*n).fill(Infinity)
 for(const m of moves){
  const [a,b,w,h]=m.to,[u,t]=m.obj.bounds
  for(const p of m.shape.pixels){
   const x=Math.floor(n*a+(p%n+.5-n*u)*m.ratio),y=Math.floor(n*b+((p/n|0)+.5-n*t)*m.ratio)
   if(x<0||y<0||x>=n||y>=n)continue
   const z=(depthAt(v,(p%n+.5)/n,((p/n|0)+.5)/n)||m.z*m.ratio)/m.ratio
   nearest[y*n+x]=Math.min(nearest[y*n+x],z)
  }
 }
 for(let p=0;p<nearest.length;p++){
  if(!isFinite(nearest[p])||common[p]||[0,3,5,28].includes(labels[p]))continue
  const z=depthAt(v,(p%n+.5)/n,((p/n|0)+.5)/n)
  if(z&&z<nearest[p]*.93)mask.data[4*p+3]=255
 }
 g.putImageData(mask,0,0)
 const original=makeCanvas(W,H),ctx=original.getContext('2d')
 ctx.drawImage(layer,0,0,W,H);ctx.globalCompositeOperation='source-in';ctx.drawImage(v.source,0,0)
 out.getContext('2d').drawImage(original,0,0)
}
