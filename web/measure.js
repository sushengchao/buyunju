// Coordinates are normalized to the original image. z is optical-axis depth in metres.
function depthMedian(values){
 if(!values.length)return null
 values.sort((a,b)=>a-b)
 return values[values.length>>1]
}
function depthAt(v,x,y){
 if(!v.depth)return null
 const {width,height,data}=v.depth,values=[]
 const cx=Math.round(x*(width-1)),cy=Math.round(y*(height-1))
 for(let j=Math.max(0,cy-2);j<=Math.min(height-1,cy+2);j++)for(let i=Math.max(0,cx-2);i<=Math.min(width-1,cx+2);i++){
  const z=data[j*width+i]
  if(z>.15&&z<19.9)values.push(z)
 }
 return depthMedian(values)
}
function surfaceDepth(v,item){
 if(!v.depth)return null
 const [x,y,w,h]=item.bounds,values=[]
 if(item.pixels&&v.seg){
  const n=v.seg.n
  for(let i=0;i<item.pixels.length;i+=Math.ceil(item.pixels.length/190)){
   const p=item.pixels[i],z=depthAt(v,(p%n+.5)/n,((p/n|0)+.5)/n)
   if(z)values.push(z)
  }
 }else{
  for(let i=1;i<=5;i++)for(let j=1;j<=5;j++){
   const z=depthAt(v,x+w*i/6,y+h*j/6)
   if(z)values.push(z)
  }
 }
 return depthMedian(values)
}
function focal(v){
 if(v.fov)return v.source.width*.5/Math.tan(rad(v.fov/2))
 return Math.max(v.source.width,v.source.height)/(2*Math.tan(34*Math.PI/180))
}
function spacePoint(v,[x,y],z=depthAt(v,x,y)){
 if(!z)return null
 return [(x-.5)*v.source.width*z/focal(v),(y-.5)*v.source.height*z/focal(v),z]
}
function span3D(a,b){
 return a&&b?Math.hypot(...a.map((n,i)=>n-b[i])):null
}
function measureInfo(v,o){
 const [x,y,w,h]=o.bounds,z=surfaceDepth(v,o)
 const center=[x+w/2,y+h/2]
 return {o,z,center,width:z?w*v.source.width*z/focal(v):null}
}
function metres(v,x){
 if(!x||!Number.isFinite(x))return '暂无法估算'
 const m=x*(v.scale||1)
 return m<.1?'约 '+Math.max(1,Math.round(m*100))+' cm':'约 '+m.toFixed(1)+' m'
}
function moveLength(v,option){
 const {obj,to}=option
 if(!to)return null
 const s=measureInfo(v,obj)
 if(!s.z)return null
 const [x,y,w,h]=to
 return span3D(spacePoint(v,s.center,s.z),spacePoint(v,[x+w/2,y+h/2],s.z*obj.bounds[2]/w))
}
function measureDetail(v){
 const unit=v.scale?'已按参照校准':'未校准'
 return (v.depth?'室内单目深度 · '+unit+'。深度指沿拍摄方向到物体可见表面的估值。横向按长边视角 68° 估算，斜拍、广角和遮挡会放大误差。':'当前没有可用深度图，只显示画面比例。')+'搬家具或购买物品前请用卷尺复核。'
}
function rulerView(v){
 const pick=v.ruler??0,rows=v.items.map(o=>measureInfo(v,o)),selection=rows[pick]
 if(!selection)return
 const points=v.points||[]
 const span=points.length===2?span3D(...points.map(p=>spacePoint(v,p))):null
 const ref=points.length===2?span:selection.width
 const desc=points.length===2?'两点直线距离':points.length?'再点一个位置':'可见投影宽度'
 const legend=points.length===1?'已选起点':v.depth?metres(v,ref):'占图宽 '+Math.round(selection.o.bounds[2]*100)+'%'
 const top='<div class="measureHead"><span>'+desc+'</span><b>'+legend+'</b>'+btn('rulerClear','清除选点','text')+'</div>'
 wideModal('空间估测',top+'<div id="measurePhoto"></div>'+
  (v.depth?'<p class="sm">在照片上依次点两个位置，估算可见表面之间的直线距离。请避开镜面、玻璃和物体边缘。</p>':'')+
  '<div class="chips">'+rows.map((r,i)=>btn('rulerItem:'+i,(i+1)+' '+markName(r.o),'choice '+(i===pick?'on':''))).join('')+'</div>'+
  (v.depth&&ref&&points.length!==1?'<details class="whereList" '+(v.scale?'open':'')+'><summary>用已知长度校准'+(v.scale?' · 已校准':'（可选）')+'</summary><div class="fields">'+field('knownCm',points.length===2?'两点实长 cm':'所选物体正面实宽 cm','',5,2000)+btn('rulerSet','校准全图','button green')+(v.scale?btn('rulerReset','恢复','text'):'')+'</div><small>选择正对镜头、边缘完整的参照物。校准只修正整体比例，不能消除透视和局部误差。</small></details>':'')+
  '<p class="sm">'+measureDetail(v)+'</p><div class="measureRow"><span>物体</span><span>表面深度</span><span>投影宽</span></div>'+
  rows.map((r,i)=>'<div class="measureRow"><b>'+(i+1)+' '+markName(r.o)+'</b><span>'+metres(v,r.z)+'</span><span>'+(r.width?metres(v,r.width):Math.round(r.o.bounds[2]*100)+'% 图宽')+'</span></div>').join('')+
  btn('returnReview','返回实景方案','button green full'))
 v.reference=ref
 const c=makeCanvas(v.source.width,v.source.height),g=c.getContext('2d'),W=c.width,H=c.height,u=Math.max(W,H)/36
 g.drawImage(v.source,0,0)
 const [x,y,w,h]=selection.o.bounds,pts=points.length?points:[[x,y+h*.5],[x+w,y+h*.5]]
 g.lineWidth=u*.12;g.strokeStyle='#ffdb8b';g.fillStyle='#155542'
 if(!points.length)g.strokeRect(x*W,y*H,w*W,h*H)
 g.beginPath();pts.forEach(([a,b])=>g.lineTo(a*W,b*H));g.stroke()
 for(const [a,b] of pts){g.beginPath();g.arc(a*W,b*H,u*.35,0,Math.PI*2);g.fill();g.stroke()}
 if(pts.length===2){
  const cx=clamp((pts[0][0]+pts[1][0])/2*W,u*3,W-u*3),cy=clamp((pts[0][1]+pts[1][1])/2*H-u*.85,u,H-u)
  g.font='bold '+u+'px sans-serif';g.textBaseline='middle';g.textAlign='center'
  const tw=g.measureText(legend).width+u
  g.fillRect(cx-tw/2,cy-u*.76,tw,u*1.52);g.fillStyle='white';g.fillText(legend,cx,cy)
 }
 $('#measurePhoto').append(c)
 if(v.depth)c.onclick=e=>{
  const r=c.getBoundingClientRect(),a=(e.clientX-r.left)/r.width,b=(e.clientY-r.top)/r.height
  if(!depthAt(v,a,b))return error('这里没有可靠的深度，请换一点。')
  v.points=[...(points.length===2?[]:points),[a,b]];rulerView(v)
 }
}
function measureAction(a,arg,v){
 switch(a){
 case 'ruler':case 'rulerClear':v.points=[];break
 case 'rulerItem':v.ruler=Number(arg);v.points=[];break
 case 'rulerReset':delete v.scale;break
 case 'rulerSet':{
  const ratio=value('knownCm')/100/v.reference
  if(!(ratio>=.2&&ratio<=5)){error('与估值相差过大，请复核单位和参照点。');return true}
  v.scale=ratio;break
 }
 default:return false
 }
 rulerView(v);return true
}
