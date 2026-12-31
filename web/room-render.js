// Shapes are built in centimetres and grouped by room, then by editable object.
const finishes=[
 ['原木奶油','#f4ecdb','#d7b18a','#986a49','#f7f0df','#c5cbb5','#a16b44','#bda787'],
 ['胡桃中古','#e8d6ba','#9e7353','#613920','#d9aa68','#8a5236','#3f655f','#ba8d61'],
 ['青绿雅居','#c6d7c7','#dec7a5','#806143','#f4eee0','#4c8072','#d39056','#a3b6a1'],
 ['现代黑白','#dde0e4','#c4c0b9','#41494b','#eeeeeb','#737d8a','#393941','#999b9e']]
function planks(index){
 const T=THREE,c=makeCanvas(512,512),g=c.getContext('2d')
 let seed=83
 const rnd=()=>{seed=seed*16807%2147483647;return seed/2147483647}
 g.fillStyle=finishes[index][2];g.fillRect(0,0,512,512)
 for(let j=0;j<12;j++){
  const w=index===3?256:43,h=index===3?256:292
  for(let y=index===3?0:-j*108%h;y<512;y+=h){
   const x=j*w
   g.fillStyle='rgba(70,41,23,'+rnd()*.12+')';g.fillRect(x,y,w,h)
   g.strokeStyle='#4c362523';g.lineWidth=1.5;g.strokeRect(x,y,w,h)
   if(index===3)continue
   for(let i=0;i<26;i++){
    const p=x+w*rnd()
    g.strokeStyle=rnd()>.48?'#572a160d':'#fffffe21';g.lineWidth=rnd()*1.2
    g.beginPath();g.moveTo(p,y);g.quadraticCurveTo(p+6*rnd()-3,y+h*.45,p,y+h);g.stroke()
   }
  }
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4
 return map
}
function roundedBlock(w,h,d,r){
 const T=THREE
 if(!r)return new T.BoxGeometry(w,h,d)
 const geo=new T.BoxGeometry(w,h,d,5,5,5),p=geo.attributes.position,n=geo.attributes.normal
 const a=new T.Vector3(),b=new T.Vector3(),v=new T.Vector3()
 r=Math.min(r,w*.44,h*.44,d*.44)
 const max=new T.Vector3(w/2-r,h/2-r,d/2-r),min=max.clone().negate()
 for(let i=0;i<p.count;i++){
  a.fromBufferAttribute(p,i);b.copy(a).clamp(min,max)
  v.subVectors(a,b).normalize()
  a.copy(b).addScaledVector(v,r)
  p.setXYZ(i,a.x,a.y,a.z);n.setXYZ(i,v.x,v.y,v.z)
 }
 return geo
}
function buildInterior(m){
 const T=THREE,root=new T.Group(),walls=[],parts=[],materials=new Map(),geos=new Map()
 const [,paint,floor,wood,ivory,cloth,accent,rug]=finishes[m.style]
 const dims=modelExtent(m),floorTex=planks(m.style)
 const shadow=makeCanvas(96,96),g=shadow.getContext('2d'),a=g.createRadialGradient(48,48,8,48,48,48)
 a.addColorStop(0,'#25180d73');a.addColorStop(1,'#25180d00');g.fillStyle=a;g.fillRect(0,0,96,96)
 const shadowTex=new T.CanvasTexture(shadow)
 function material(color){
  if(typeof color==='object')return color
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.86}))
  return materials.get(color)
 }
 function mesh(parent,key,geo,c,x,y,z){
  if(!geos.has(key))geos.set(key,geo())
  const p=new T.Mesh(geos.get(key),material(c))
  p.position.set(x,y,z);p.receiveShadow=true;p.castShadow=true
  parent.add(p);return p
 }
 const block=(p,x,y,z,w,h,d,c,r=0)=>mesh(p,[w,h,d,r].join('/'),()=>roundedBlock(Math.max(w,.2),Math.max(h,.2),Math.max(d,.2),r),c,x,y,z)
 const rod=(p,x,y,z,r,h,c,b=r)=>mesh(p,'rod'+[r,b,h],()=>new T.CylinderGeometry(r,b,h,18),c,x,y,z)
 function group(p,x=0,y=0,z=0){
  const a=new T.Group();a.position.set(x,y,z);p.add(a);return a
 }
 function furniture(p,o){
  const w=o.w,d=o.h,H=o.elevation||modelHeights[o.type],y=H/2
  const side=wood,feet=wood,shade=new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false})
  const base=mesh(p,'shadow',()=>new T.PlaneGeometry(1,1),shade,0,.9,0)
  base.name='contact';base.scale.set(w*1.6,d*1.68,1);base.rotation.x=-Math.PI/2;base.castShadow=false
  function legs(h,k=3){
   for(const i of [-1,1])for(const j of [-1,1])rod(p,i*w*.405,h/2,j*d*.39,k,h,feet,k*.8).userData.support=true
  }
  if(o.type==='bed'){
   legs(15,4);block(p,0,20,0,w,22,d,wood,4)
   block(p,0,y,-d*.48,w,H,d*.055,wood,5)
   block(p,0,41,0,w*.97,24,d*.93,ivory,9)
   block(p,0,54,d*.115,w,14,d*.71,cloth,6)
   block(p,0,61,d*.32,w+1,5,d*.18,accent,2)
   for(const k of [-1,1])block(p,k*w*.235,58,-d*.32,w*.405,17,d*.205,ivory,8).rotation.x=.1
  }else if(o.type==='sofa'||o.type==='chair'){
   const count=o.type==='chair'?1:clamp(Math.round(w/76),2,4)
   legs(H*.22);block(p,0,H*.31,0,w,H*.28,d,cloth,8)
   block(p,0,H*.67,-d*.39,w,H*.66,d*.22,cloth,7)
   for(let i=0;i<count;i++){
    const a=w*.84/count,x=(i-(count-1)*.5)*a
    block(p,x,H*.465,d*.11,a-1,H*.16,d*.72,ivory,6)
    block(p,x,H*.74,-d*.21,a-1,H*.48,d*.18,cloth,7).rotation.x=-.14
   }
   for(const k of [-1,1]){
    block(p,k*w*.457,H*.46,.5,w*.087,H*.48,d*.96,cloth,5)
    if(count>1&&!m.real){const pillow=block(p,k*w*.31,H*.7,d*.05,Math.min(w*.2,38),H*.36,14,k<0?accent:ivory,6);pillow.rotation.set(-.34,.2*k,.23*k)}
   }
  }else if(['desk','table','bench'].includes(o.type)){
   legs(H-6,3);block(p,0,H-3,0,w,6,d,o.type==='bench'?cloth:wood,3)
   if(m.real)return
   if(o.type==='desk'){
    block(p,0,H+6,-d*.28,6,14,5,'#393c37')
    block(p,0,H+19,-d*.28,w*.42,32,4,'#373e40',1)
    block(p,0,H+19,-d*.28+2,w*.38,27,1,'#99b0b6')
    block(p,0,H+2,1,w*.33,2,12,ivory)
   }else if(o.type==='table'){
    block(p,w*.12,H+1,0,24,3,17,ivory,1);block(p,w*.12,H+4,0,20,3,13,accent,1).rotation.y=.13
    rod(p,-w*.21,H+5,0,5,10,ivory)
   }
  }else if(o.type==='plant'){
   rod(p,0,H*.18,0,w*.31,H*.36,ivory,w*.22);rod(p,0,H*.36,0,w*.29,2,'#644527')
   for(let i=0;i<15;i++){
    const angle=i*2.4,leaf=mesh(p,'leaf',()=>new T.SphereGeometry(1,10,8),['#4e7b4b','#284e3a','#84a35c'][i%3],Math.sin(angle)*w*.22,H*(.53+i*.013),Math.cos(angle)*d*.22)
    leaf.scale.set(w*.105,H*.28,d*.06);leaf.rotation.order='YXZ';leaf.rotation.y=angle;leaf.rotation.x=.36+(i%5)*.21
   }
  }else if(o.type==='mirror'){
   block(p,0,y,0,w,H,d,side,2);block(p,0,y,d*.5,w*.9,H*.94,2,'#adc7cf').userData.optic=1
  }else{
   block(p,0,y,0,w,H,d,side,2)
   if(o.type==='shelf'){
    for(let i=0;i<5;i++){
     block(p,0,H*(i+.5)/5,d*.5,w*.93,H*.17,1,'#64513d')
     for(let j=0;j<7;j++)block(p,w*(j*.09-.38),H*(i+.43)/5,d*.5+2,w*.07,H*(.10+.01*((j+i)%4)),5,[cloth,accent,ivory][(j+i)%3])
    }
   }else for(const k of [-1,1]){
    block(p,k*w*.247,y,d*.5,w*.485,H*.94,3,m.style===0?ivory:wood,1)
    block(p,k*5,y,d*.5+2.5,2,H*.18,3,'#b59561').userData.optic=4
   }
  }
 }
 m.rooms.forEach(({r,x,y},idx)=>{
  const p=group(root,x-dims.x-dims.w/2,0,y-dims.y-dims.h/2)
  const w=r.w,h=r.h,H=r.ceiling||270
  p.name=r.name;p.userData.zone=idx
  const tex=floorTex.clone();tex.repeat.set(w/245,h/245);tex.needsUpdate=true
  const wallPaint=m.real&&r.wallFinish?sampledMaterial(r.wallFinish,6):paint
  const slab=block(p,w/2,-5,h/2,w,10,h,m.real&&r.floorFinish?sampledMaterial(r.floorFinish,8):new T.MeshStandardMaterial({map:tex}))
  slab.castShadow=false;slab.userData.floor=idx
  for(let s=0;s<4;s++){
   const len=s%2?h:w,a=group(p,[0,w,0,0][s],0,[0,0,h,0][s])
   a.rotation.y=s%2?-Math.PI/2:0
   const sign=s===0||s===1?1:-1
   const openings=modelOpenings(r).filter(([,e])=>e[0]===s).sort((a,b)=>a[1][1]-b[1][1])
   walls.push({a,s,idx});a.name='墙体'
   function wall(u,b){
    if(b-u<=0)return
    block(a,(u+b)/2,H/2,-5*sign,b-u,H,10,wallPaint)
    block(a,(u+b)/2,5,sign,b-u,10,2,wood)
    if(!m.real&&s===0&&b-u>100){
     const mid=(u+b)/2,width=Math.min(b-u-16,300)
     if(m.style===1){
      for(let i=0;i<19;i++)block(a,mid-width/2+i*width/19,H*.67,sign,width/24,H*.62,1.6,wood)
     }else if(!m.real&&m.style!==3){
      for(let i=0;i<3;i++){
       const X=mid+(i-1)*width*.26,Y=H*.675,D=width*.225
       block(a,X,Y,sign,D,72,2,wood)
       block(a,X,Y,sign*2.2,D-3,69,1,ivory)
       block(a,X,Y-10,sign*2.8,D*.85,36,.5,[cloth,rug,accent][i])
       const disk=rod(a,X,Y+5,sign*3.2,Math.min(13,D*.29),.6,[accent,cloth,wood][i])
       disk.rotation.x=Math.PI/2
      }
     }else block(a,mid,H*.66,sign,width,25,2,wood)
    }
   }
   let u=0
   for(const [k,[,start,width]] of openings){
    wall(u,start);u=start+width
    const cx=start+width/2,top=Math.min(H-8,215)
    block(a,cx,(H+top)/2,-5*sign,width,H-top,10,wallPaint)
    if(k==='win'){
     block(a,cx,39,-5*sign,width,78,10,wallPaint)
     block(a,cx,80,0,width+6,5,18,ivory)
     block(a,cx,(top+80)/2,-4*sign,width,top-80,2,new T.MeshStandardMaterial({color:'#c3e3ed',emissive:'#789599'})).userData.optic=2
     for(const q of [-1,0,1])block(a,cx+q*(width/2-2),(top+80)/2,0,4,top-80,6,ivory)
     block(a,cx,top-2,0,width,4,6,ivory)
     if(!m.real&&m.style!==3){
      block(a,cx,top+9,sign*7,width+16,3,4,wood)
      for(const j of [-1,1])for(let i=0;i<4;i++)
       block(a,cx+j*(width/2-i*4),top/2+9,sign*(6+i%2*2),5,top,4,i%2?ivory:cloth,1.4)
     }
    }else{
     for(const q of [-1,1])block(a,cx+q*(width/2-2),top/2,0,4,top,12,wood)
     block(a,cx,top,0,width,5,12,wood)
    }
   }
   wall(u,len)
  }
  for(const o of r.items){
   const a=group(p);a.name=catalog[o.type][0];a.userData.item=o.id
   furniture(a,o)
   if(m.real&&o.finish){
    const surface=sampledMaterial(o.finish)
    const samples=(o.type==='plant'?['#4e7b4b','#284e3a','#84a35c']:o.type==='bed'||o.type==='chair'||o.type==='sofa'?[cloth,ivory,accent]:[cloth,wood,ivory]).map(material)
    a.traverse(child=>{if(samples.includes(child.material))child.material=surface})
   }
   parts.push({a,o,idx})
  }
 })
 floorTex.dispose()
 return {root,walls,parts,dims}
}
function setPartTransform(a,o){
 const b=box(o)
 a.position.set(b.x+b.w/2,0,b.y+b.h/2);a.rotation.y=-(o.r*90+(o.fine||0))*Math.PI/180
}
function disposeInterior(root){
 const seen=new Set()
 root.traverse(o=>{
  const mats=Array.isArray(o.material)?o.material:[o.material]
  for(const resource of [o.geometry,...mats.flatMap(m=>[m?.map,m?.roughnessMap,m?.bumpMap]),...mats]){
   if(resource&&!seen.has(resource)){resource.dispose();seen.add(resource)}
  }
 })
}

