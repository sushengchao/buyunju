// Offline observations and geometry. Coordinates in a scanned plan are image pixels.
function lightReading(c){
 const small=document.createElement('canvas')
 small.width=96;small.height=72
 const ctx=small.getContext('2d')
 ctx.drawImage(c,0,0,96,72)
 const a=ctx.getImageData(0,0,96,72).data
 let dark=0,glare=0,total=0,flat=0
 for(let i=0;i<a.length;i+=4){
  const l=.2126*a[i]+.7152*a[i+1]+.0722*a[i+2]
  dark+=l<45;glare+=l>243;total+=l
  if(i>0&&a[i]===a[i-4]&&a[i+1]===a[i-3]&&a[i+2]===a[i-2])flat++
 }
 const n=a.length/4
 return {flat:flat/n,dark:Math.round(dark*100/n),bright:Math.round(glare*100/n),mean:Math.round(total/n)}
}
const quickChecks=[
 ['door','开门时会碰到物件，或进门需要绕行',18],
 ['bedDoor','从门外能直接看到床上休息的位置',10],
 ['desk','坐在书桌前时，入口在身后',8],
 ['mirror','坐卧时看得见镜中反光，感觉受干扰',6],
 ['window','有高柜挡窗，或白天常需挪东西开窗',7],
 ['glare','常用时段，光线太暗或屏幕有明显反光',7]
]
const remedies={
 door:['先把门后的散物和鞋子归到已有收纳处，再把门完全打开试走。','量好门扇范围后，在门外侧空墙用窄挂袋收纳轻物',18,38],
 bedDoor:['先换到床的另一侧试躺，再从门口检查能否看到枕头。床不能挪时关门或收好私人物品。','有现成杆且不挡门时，添一幅可拆的遮挡帘',35,80],
 bedHead:['先核对床头板、插座和踢脚线，条件合适再缩短床头与墙的间距。','确认尺寸后用床头软垫缓和触感',25,60],
 bedWin:['试用已有窗帘调节晨光，确认能正常开窗。','用可拆卸遮光布补足窗帘的漏光处',25,55],
 desk:['先斜转椅子和显示器，让入口落在侧前方，试坐后再决定要不要搬桌。','如需转桌，使用理线带收好松散线缆',8,18],
 mirror:['从常用坐卧位置核对倒影，转动活动镜或先用现有布料遮挡。','镜面固定时，选合尺寸的可拆镜罩',15,35],
 window:['先挪开窗前高物件，试开窗扇并观察实际亮度。','用矮收纳盒替代窗边堆叠的小物件',15,40],
 overlap:['核对两件家具的实测长宽，再将可移动的一件挪到空处。','用纸胶带在地面标记家具外框，先试走再搬动',6,12],
 glare:['试着将屏幕转到与窗面垂直的方向，或调整现有灯具和窗帘。','按实际需要补一盏可调角度的桌灯',40,85],
 access:['先清空家具正前方，再试开柜门或拉椅子。','用扁平收纳袋整理阻路的小件',12,28],
 sofaBack:['在沙发两端分别试坐，保留让你更容易看到入口的一侧。','用靠垫调整坐姿，避免必须搬动整张沙发',20,45]
}
function photoResult(p){
 const known=quickChecks.filter((_,i)=>p.answers[i]>0&&p.answers[i]!==3)
 const found=quickChecks.filter((_,i)=>p.answers[i]===1)
 return {known:known.length,unknown:p.answers.filter(x=>!x).length,found,score:known.length?100-found.reduce((s,x)=>s+x[2],0):null}
}
function shopping(checks,limit){
 let lo=0,hi=0
 const seen=new Set(),rows=checks.map(({code})=>{
  const [free,item,min,max]=remedies[code]
  const repeated=seen.has(code),include=!repeated&&hi+max<=limit
  if(include){hi+=max;lo+=min;seen.add(code)}
  return {free,item,min,max,include,repeated}
 })
 return {lo,hi,rows}
}
const compassData=[
 ['北','坎','水','1','减小杂物遮挡，观察从入口到房间深处的通路。'],
 ['东北','艮','土','8','留出靠墙的安静位置，核对坐下与起身的空间。'],
 ['东','震','木','3','检查窗边和早晨常用区域，有没有物件妨碍活动。'],
 ['东南','巽','木','4','把经常使用的书物放到伸手可取的位置，避免遮光。'],
 ['南','离','火','9','在实际使用时段观察明暗，调节屏幕角度与反光。'],
 ['西南','坤','土','2','检查共用区域的落座与转身空间，照顾家人的使用习惯。'],
 ['西','兑','金','7','将常用物品归在一起，留出能顺手放东西的空面。'],
 ['西北','乾','金','6','检查高柜边缘与走道，避免开门或拉抽屉时相互干扰。'],
 ['中','中宫','土','5','先走一遍常用路线，尽量让房间中间易于通过。']
]
const sectors=[7,0,1,6,8,2,5,4,3]
function palaceAt(x,y,w,h){return clamp(Math.floor(y*3/h),0,2)*3+clamp(Math.floor(x*3/w),0,2)}
function palaces(r,whole=false){
 const list=sectors.map((s,i)=>{
  const dir=s===8?8:(s+8-Math.round(r.north/45))%8
  const [name,trigram,element,num,advice]=compassData[dir]
  return {name,trigram,element,num,advice,things:[],flags:[],i}
 })
 if(whole&&r.floor){
  const {bounds,zones}=r.floor
  for(const z of zones)list[palaceAt(z.x+z.w/2-bounds.x,z.y+z.h/2-bounds.y,bounds.w,bounds.h)].things.push(z.name)
 }else{
  const flags=issues(r)
  for(const o of r.items){
   const a=box(o),cell=list[palaceAt(a.x+a.w/2,a.y+a.h/2,r.w,r.h)]
   cell.things.push(catalog[o.type][0])
   flags.forEach((f,i)=>{if(f.id===o.id)cell.flags.push(i)})
  }
  for(const k of ['win','door']){
   const b=wallBox(r,r[k],1)
   list[palaceAt(b.x+b.w/2,b.y+b.h/2,r.w,r.h)].things.push(k==='door'?'门':'窗')
  }
 }
 return list
}
// Retain long axial strokes, bridge likely door gaps and flood-fill enclosed regions.
function traceFloor(image,robust=false,thin=false){
 const c=document.createElement('canvas'),ratio=Math.min(1,850/Math.max(image.width,image.height))
 const w=c.width=Math.round(image.width*ratio),h=c.height=Math.round(image.height*ratio)
 if(w<70||h<70)return []
 const g=c.getContext('2d')
 g.drawImage(image,0,0,w,h)
 const px=g.getImageData(0,0,w,h).data,ink=new Uint8Array(w*h)
 for(let i=0;i<ink.length;i++){
  const k=4*i
  ink[i]=px[k+3]>140&&px[k]*.3+px[k+1]*.59+px[k+2]*.11<139?1:0
 }
 const min=Math.min(w,h),stroke=thin?2:Math.max(robust?3:2,Math.floor(min/(robust?165:260))),barrier=new Uint8Array(w*h)
 function lines(len,rows,step,stride){
  for(let y=0;y<=rows-stroke;y++){
   const source=y*stride
   let start=-1,last=-9999
   for(let x=0;x<=len;x++){
    let on=x<len
    for(let j=0;on&&j<stroke;j++)on=ink[source+x*step+j*stride]
    if(on){if(start<0)start=x;continue}
    if(start<0)continue
    if(x-start>=Math.max(12,min*.057)){
     const first=start-last<=len*(robust?.49:.165)?last:start
     for(let b=first;b<x;b++)for(let a=0;a<stroke;a++)barrier[source+b*step+a*stride]=1
     last=x
    }
    start=-1
   }
  }
 }
 lines(w,h,1,w);lines(h,w,w,1)
 const queue=new Int32Array(w*h),zones=[]
 for(let k=0;k<barrier.length;k++){
  if(barrier[k])continue
  let left=w,right=0,top=h,bottom=0,n=0,end=1
  queue[0]=k;barrier[k]=2
  while(n<end){
   const idx=queue[n++],x=idx%w,y=Math.floor(idx/w)
   left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
   for(const j of [idx-1,idx+1,idx-w,idx+w]){
    if(barrier[j]===0){barrier[j]=2;queue[end++]=j}
   }
  }
  const rw=right-left+1,rh=bottom-top+1
  if(!left||!top||right>=w-1||bottom>=h-1||n<.009*w*h||rw<min*.075||rh<min*.075||n/(rw*rh)<.60)continue
  zones.push({x:Math.round(left/ratio),y:Math.round(top/ratio),w:Math.round(rw/ratio),h:Math.round(rh/ratio)})
 }
 if(robust&&!thin&&!zones.length)return traceFloor(image,true,true)
 return zones.filter(q=>!zones.some(z=>z!==q&&q.x>z.x&&q.y>z.y&&q.x+q.w<z.x+z.w&&q.y+q.h<z.y+z.h))
  .sort((a,b)=>b.w*b.h-a.w*a.h).slice(0,16).sort((a,b)=>a.y-b.y||a.x-b.x)
}
function boundsFor(zones){
 const x=Math.min(...zones.map(z=>z.x)),y=Math.min(...zones.map(z=>z.y))
 return {x,y,w:Math.max(...zones.map(z=>z.x+z.w))-x,h:Math.max(...zones.map(z=>z.y+z.h))-y}
}
function movement(a,b){
 if(!b)return '保持原位'
 const dx=b.x-a.x,dy=b.y-a.y,rot=(b.r-a.r+4)%4
 return [dx?'向'+(dx>0?'右':'左')+Math.abs(dx)+' cm':'',dy?'向'+(dy>0?'下':'上')+Math.abs(dy)+' cm':'',rot?rot===3?'逆时针转 90°':'顺时针转 '+rot*90+'°':''].filter(Boolean).join('，')||'保持原位'
}
function comparable(r){
 const {w,h,items,door,win}=r
 return JSON.stringify({w,h,items,door,win})
}
function annotate(r,target){
 const flags=issues(r)
 return flags.map((f,i)=>{
  const obj=r.items.find(o=>o.id===f.id),after=target.items.find(o=>o.id===f.id)
  const solved=!issues(target).some(k=>k.code===f.code&&k.id===f.id)
  return {...f,i,obj,solved,move:movement(obj,after)}
 })
}

