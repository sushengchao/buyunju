// Floor plans are analysed in drawing coordinates. No perspective or metric assumptions here.
const fixedMark=o=>o.kind==='door'||o.kind==='win'
const markName=o=>({door:'门',win:'窗',unknown:'家具',cabinet:'柜体',table:'桌几',desk:'书桌',mirror:'镜子'})[o.kind]||catalog[o.kind][0]
function roomBounds(z,c){return [z.x/c.width,z.y/c.height,z.w/c.width,z.h/c.height]}
function drawingItems(canvas,zones){
 const {width:W,height:H}=canvas,rgba=canvas.getContext('2d').getImageData(0,0,W,H).data
 const ink=(x,y)=>{
  if(x<0||x>=W||y<0||y>=H)return false
  const p=((y|0)*W+(x|0))*4
  return rgba[p]*.3+rgba[p+1]*.59+rgba[p+2]*.11<173
 }
 const out=[]
 zones.forEach((z,zone)=>{
  const {x,y,w,h}=z,min=Math.min(w,h)
  if(min<32)return
  const add=(kind,X,Y,A,B,props={})=>{
   const l=clamp(X,0,W-1),t=clamp(Y,0,H-1)
   out.push({zone,kind,bounds:[l/W,t/H,(Math.min(W,X+A)-l)/W,(Math.min(H,Y+B)-t)/H],...props})
  }
  for(let s=0;s<4;s++){
   const side=s%2,span=side?h:w,depth=clamp(Math.round(Math.min(W,H)*.023),5,24)
   // d is positive outside the room. Compare each cross section to the wall's own ink.
   const axis=[y-1,x+w,y+h,x-1][s],sign=s===0||s===3?-1:1
   const hit=(a,d)=>side?ink(axis+d*sign,y+a):ink(x+a,axis+d*sign)
   const runs=[]
   for(let a=0;a<span;a++){
    let count=0
    for(let d=0;d<depth;d++)count+=hit(a,d)
    runs.push(count)
   }
   const wall=runs.slice().sort((a,b)=>b-a)[Math.floor(span*.25)]
   if(wall<2)continue
   let start=-1,end=-1
   for(let a=0;a<=span+3;a++){
    if(a<span&&runs[a]<wall*.67){if(start<0)start=a;end=a;continue}
    if(start<0||a-end<3)continue
    const u=start,len=end-u+1
    start=-1
    if(len<span*.068||len>span*.66||len<7)continue
    let bars=0,arc=0,leaf=0
    for(let d=0;d<depth;d++){
     let cnt=0
     for(let i=u;i<=end;i++)cnt+=hit(i,d)
     if(cnt>len*.74)bars++
    }
    for(const origin of [u,end]){
     const dir=origin===u?1:-1
     for(const flip of [1,-1]){
      let curve=0
      for(let k=1;k<=12;k++){
       const angle=k*Math.PI/26
       for(let j=-4;j<=4;j++){
        if(hit(Math.round(origin+dir*(len+j)*Math.cos(angle)),Math.round(flip*(len+j)*Math.sin(angle)))){curve++;break}
       }
      }
      arc=Math.max(arc,curve)
     }
     for(let j=-3;j<=3;j++){
      let cnt=0
      for(let i=1;i<len*.85;i++)cnt+=hit(origin+j,-i)
      leaf=Math.max(leaf,cnt/len)
     }
    }
    const mid=(side?y:x)+u+len/2
    const inner=zones.some(q=>q!==z&&Math.abs([q.y+q.h,q.x,q.y,q.x+q.w][s]-axis)<depth*1.7&&mid>(side?q.y:q.x)&&mid<(side?q.y+q.h:q.x+q.w))
    const kind=arc>=7||leaf>.64||inner?'door':bars||len/span>.32?'win':'door'
    const bar=axis+sign*wall*.5,thick=Math.max(wall,min*.035)
    const props={edge:[s,u/span,len/span],basis:arc>=7?'门弧':inner?'内墙缺口':bars?'平行窗线':'墙线缺口'}
    if(side)add(kind,bar-thick/2,y+u,thick,len,props)
    else add(kind,x+u,bar-thick/2,len,thick,props)
   }
  }
  // Stroke components inside a room. Look for pillow outlines, dividing seams and proportions.
  const grid=new Uint8Array(w*h),pad=Math.max(2,Math.round(min*.009))
  // Keep straight strokes even when a door swing crosses the outline of a chair.
  for(const vertical of [false,true]){
   const stride=vertical?w:1,limit=(vertical?h:w)-pad
   for(let j=pad;j<(vertical?w:h)-pad;j++){
    const base=vertical?j:j*w
    let start=pad
    for(let i=pad;i<=limit;i++){
     if(i<limit&&ink(x+(vertical?j:i),y+(vertical?i:j)))continue
     if(i-start>=Math.max(6,min*.033))for(let k=start;k<i;k++)grid[base+k*stride]=1
     start=i+1
    }
   }
  }
  const shapes=[]
  readComponents(w,h,grid,(_,a,b,r,d,px)=>{
   if(Math.min(r,d)<Math.max(6,.055*min)||r>.82*w||d>.87*h||px.length<(r+d)*1.3)return
   let sides=0,dividers=0
   for(const vert of [false,true]){
    const span=vert?d:r,depth=vert?r:d
    let last=-10,near=false,far=false
    for(let j=0;j<depth;j++){
     let count=0
     for(let i=0;i<span;i++)count+=grid[(b+(vert?i:j))*w+a+(vert?j:i)]
     if(count<span*.68)continue
     if(j<depth*.11)near=true
     else if(j>=depth*.89)far=true
     else if(j-last>2)dividers++
     last=j
    }
    sides+=near+far
   }
   if(sides>=3)shapes.push({a,b,r,d,dividers,fill:px.length/(r*d)})
  })
  shapes.sort((a,b)=>b.r*b.d-a.r*a.d)
  const inside=(v,q)=>v!==q&&v.a>=q.a&&v.b>=q.b&&v.a+v.r<=q.a+q.r&&v.b+v.d<=q.b+q.d
  for(const q of shapes){
   const {a,b,r,d,dividers,fill}=q,aspect=Math.max(r,d)/Math.min(r,d),scale=Math.max(r,d)/min
   if(aspect>5||r*d<w*h*.004||shapes.some(v=>inside(q,v)))continue
   const pillows=shapes.filter(v=>inside(v,q)&&v.d*v.r<r*d*.20&&v.d*v.r>r*d*.012)
   let kind='unknown',rot=r>d?1:0
   if(scale>.32&&aspect<1.86&&(pillows.length||dividers&&aspect>1.12)){
    kind='bed'
    if(pillows.length){
     const p=pillows[0],dx=(p.a+p.r/2-a)/r,dy=(p.b+p.d/2-b)/d
     const gaps=[dy,1-dx,1-dy,dx];rot=gaps.indexOf(Math.min(...gaps))
    }
   }else if(aspect>1.85&&dividers>=2&&scale>.27&&fill<.55)kind='sofa'
   else if(aspect>=2.7&&Math.min(a,b,w-a-r,h-b-d)<min*.075)kind='cabinet'
   else if(aspect<1.36&&scale<=.26)kind='chair'
   else if(aspect<2.65&&scale<.54)kind='table'
   add(kind,x+a,y+b,r,d,{rot:kind==='bed'?rot:r<d?1:0,basis:'轮廓推测'})
  }
 })
 const unique=[]
 for(const o of out){
  const same=fixedMark(o)&&unique.find(q=>fixedMark(q)&&q.zone!==o.zone&&hitArea(q.bounds,o.bounds)>.48*Math.min(markArea(q.bounds),markArea(o.bounds)))
  if(same){
   same.shared=o.zone;same.otherEdge=o.edge
   if(o.kind==='door')same.kind='door'
  }else unique.push(o)
 }
 return unique.slice(0,75)
}
function inZone(o,i){
 return o.zone===i?o:fixedMark(o)&&o.shared===i?{...o,zone:i,edge:o.otherEdge,ref:o}:null
}
function edgeOf(o,z){
 if(o.edge)return o.edge
 const [x,y,w,h]=o.bounds,[l,t,a,b]=z,midX=(x+w/2-l)/a,midY=(y+h/2-t)/b
 const gaps=[midY,1-midX,1-midY,midX],s=gaps.indexOf(Math.min(...gaps))
 return [s,clamp(s%2?(y-t)/b:(x-l)/a,0,1),Math.min(1,s%2?h/b:w/a)]
}
function asFurniture(r,o,z,photo=false){
 const [x,y,w,h]=o.bounds,[l,t,a,b]=z
 if(!catalog[o.kind])return false
 const v=makeObj(o.kind,0,0,o.rot||0)
 if(!photo){
  const rw=clamp(Math.round(w*r.w/a),1,r.w),rh=clamp(Math.round(h*r.h/b),1,r.h)
  v.w=v.r%2?rh:rw;v.h=v.r%2?rw:rh
 }
 const size=box(v)
 v.x=clamp(Math.round((x+(photo?w/2:0)-l)/a*r.w-(photo?size.w/2:0)),0,r.w-size.w)
 v.y=clamp(Math.round((y+(photo?h:0)-t)/b*r.h-(photo?size.h:0)),0,r.h-size.h)
 if(!fits(r,v)&&photo){
  // Preserve image left/right order when resolving overlapping perspective projections.
  const candidates=[]
  for(let j=0;j<=r.h-size.h;j+=10)for(let i=0;i<=r.w-size.w;i+=10)candidates.push({x:i,y:j,d:2*(i-v.x)**2+(j-v.y)**2})
  const p=candidates.sort((a,b)=>a.d-b.d).find(pos=>fits(r,{...v,...pos}))
  if(p){v.x=p.x;v.y=p.y}
 }
 if(!fits(r,v))return false
 r.items.push(v);return true
}
function projectZone(r,z,f){
 const ref=roomBounds(z,f)
 for(const kind of ['door','win']){
  const opening=z.marks.find(o=>o.kind===kind)
  if(!opening)continue
  const [side,start,span]=edgeOf(opening,ref),length=side%2?r.h:r.w
  const size=clamp(Math.round(span*length),30,Math.min(800,length,kind==='door'?Math.min(r.w,r.h):800))
  r[kind]=[side,clamp(Math.round(start*length),0,length-size),size]
 }
 for(const o of z.marks)asFurniture(r,o,ref)
}
