// Diffuse patch radiosity, in linear RGB. A 10 x 5 x 10 probe grid is shared
// by standard meshes, photo plates and the Gaussian shader. Y layers form an atlas.
const bounceGLSL=`
uniform sampler2D bounceMap;
uniform vec3 bounceScale;
uniform float bounceAmount;
vec3 indirectAt(vec3 world){
 vec3 p=clamp(world*bounceScale+vec3(.5,0.,.5),0.,1.)*vec3(9.,4.,9.);
 vec2 uv=(p.xz+.5)/vec2(10.,50.);
 float y=floor(p.y);
 vec3 a=texture2D(bounceMap,uv+vec2(0.,y*.2)).rgb;
 vec3 b=texture2D(bounceMap,uv+vec2(0.,min(y+1.,4.)*.2)).rgb;
 return bounceAmount*mix(a,b,fract(p.y));
}`
function bounceUniforms(){
 return {bounceMap:{value:null},bounceScale:{value:new THREE.Vector3()},bounceAmount:{value:0}}
}
function roomBounce(r,data,sun){
 const T=THREE,W=r.w,D=r.h,H=r.ceiling||270
 const pixels=new Uint8Array(10*50*4),tex=new T.DataTexture(pixels,10,50)
 tex.magFilter=tex.minFilter=T.LinearFilter
 const uniforms=bounceUniforms()
 uniforms.bounceMap.value=tex;uniforms.bounceScale.value.set(1/W,1/H,1/D)
 let key='',active=true,version=0
 const mats=new Set()
 data.root.traverse(o=>{
  if(!o.isMesh)return
  for(const mat of Array.isArray(o.material)?o.material:[o.material]){
   if(!mat?.isMeshStandardMaterial||mats.has(mat))continue
   mats.add(mat)
   mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader='varying vec3 bouncePos;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n bouncePos=(modelMatrix*vec4(transformed,1.)).xyz;')
    shader.fragmentShader='varying vec3 bouncePos;\n'+bounceGLSL+'\n'+shader.fragmentShader.replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*indirectAt(bouncePos);\n#include <opaque_fragment>')
   }
  }
 })
 function calculate(L){
  const panels=[],blocks=[]
  function add(x,y,z,nx,ny,nz,area,color,block){
   panels.push({x,y,z,nx,ny,nz,area,color,block,links:[]})
  }
  const wall=new T.Color(r.wallFinish?.color||'#dddad3'),floor=new T.Color(r.floorFinish?.color||'#b79a76')
  for(let a=0;a<5;a++)for(let b=0;b<5;b++){
   const u=(a-2)/5,v=(b-2)/5
   add(u*W,0,v*D,0,1,0,W*D/25,floor)
   add(u*W,H,v*D,0,-1,0,W*D/25,wall)
   if(b<3)for(const d of [-1,1]){
    add(u*W,H*(b+.5)/3,d*D/2,0,0,-d,W*H/15,wall)
    add(d*W/2,H*(b+.5)/3,u*D,-d,0,0,D*H/15,wall)
   }
  }
  for(const {o,a} of data.parts.slice(0,32)){
   const angle=-a.rotation.y,c=Math.cos(angle),s=Math.sin(angle),x=a.position.x-W/2,z=a.position.z-D/2
   const height=o.elevation||modelHeights[o.type]||72
   const block={x,z,c,s,w:o.w/2,d:o.h/2,h:height}
   const color=new T.Color(o.finish?.color||'#aa8264')
   blocks.push(block)
   add(x,height,z,0,1,0,o.w*o.h,color,block)
   for(const t of [-1,1]){
    add(x+c*t*block.w,height/2,z+s*t*block.w,c*t,0,s*t,o.h*height,color,block)
    add(x-s*t*block.d,height/2,z+c*t*block.d,-s*t,0,c*t,o.w*height,color,block)
   }
  }
  // Segment versus oriented furniture bounds. Endpoints use their own outward normals.
  function blocked(a,x,y,z,ignore){
   for(const o of blocks){
    if(o===a.block||o===ignore||Math.min(a.y,a.y+y)>o.h)continue
    const u=a.x-o.x,v=a.z-o.z
    let lo=.001,hi=.999
    for(let k=0;k<3;k++){
     const origin=k===0?o.c*u+o.s*v:k===1?o.c*v-o.s*u:a.y-o.h/2
     const dir=k===0?o.c*x+o.s*z:k===1?o.c*z-o.s*x:y
     const size=k===0?o.w:k===1?o.d:o.h/2
     if(Math.abs(dir)<.0001){if(Math.abs(origin)>size){lo=1;break}continue}
     const t=(-size-origin)/dir,q=(size-origin)/dir
     lo=Math.max(lo,Math.min(t,q));hi=Math.min(hi,Math.max(t,q))
     if(lo>=hi)break
    }
    if(hi>lo)return true
   }
   return false
  }
  function factor(a,b,probe){
   const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,d2=x*x+y*y+z*z
   const front=-(x*b.nx+y*b.ny+z*b.nz)
   if(front<=0||d2<1)return 0
   const hit=probe?Math.sqrt(d2):x*a.nx+y*a.ny+z*a.nz
   if(hit<=0)return 0
   const f=hit*front/d2*b.area/(Math.PI*d2+b.area)
   return f<.0006||blocked(a,x,y,z,b.block)?0:f
  }
  for(const a of panels){
   let amount=0
   for(const b of panels){
    const f=factor(a,b,false)
    if(f){amount+=f;a.links.push([b,f])}
   }
   const light=Math.max(0,a.nx*L.x+a.ny*L.y+a.nz*L.z)
   const direct=light&&!blocked(a,L.x*1800,L.y*1800,L.z*1800)?light*sun.intensity*.48:0
   a.base=a.color.clone().multiplyScalar(.09+direct)
   a.energy=a.base;a.weight=.78/Math.max(1,amount)
  }
  for(let bounce=0;bounce<3;bounce++){
   for(const a of panels){
    const E=new T.Color(0)
    for(const [b,f] of a.links){
     E.r+=f*b.energy.r;E.g+=f*b.energy.g;E.b+=f*b.energy.b
    }
    a.next=E.multiply(a.color).multiplyScalar(a.weight).add(a.base)
   }
   for(const a of panels)a.energy=a.next
  }
  let i=0
  for(let y=0;y<5;y++)for(let z=0;z<10;z++)for(let x=0;x<10;x++){
   const p={x:(x/9-.5)*(W-6),y:3+y/4*(H-6),z:(z/9-.5)*(D-6)}
   let red=0,green=0,blue=0,total=0
   for(const b of panels){
    const f=factor(p,b,true)
    red+=b.energy.r*f;green+=b.energy.g*f;blue+=b.energy.b*f;total+=f
   }
   const scale=255/Math.max(2.4,total)
   for(const v of [red,green,blue])pixels[i++]=Math.min(255,Math.round(v*scale))
   pixels[i++]=255
  }
  tex.needsUpdate=true;version++
 }
 return {uniforms,get version(){return version},get active(){return active},
  set active(value){active=value},
  refresh(){
   uniforms.bounceAmount.value=active?.56:0
   if(!active)return
   const L=sun.position.clone().normalize()
   const next=[L.x,L.y,L.z,sun.intensity,...data.parts.flatMap(({a})=>[a.position.x,a.position.z,a.rotation.y])].join(',')
   if(next!==key){calculate(L);key=next}
  },
  dispose(){tex.dispose()}
 }
}
