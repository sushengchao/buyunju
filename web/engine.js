// Room geometry is in centimetres. Facing 0 is up, then clockwise in quarter turns.
const catalog={
 bed:['床',160,210,'BedDouble'],desk:['书桌椅',120,100,'Monitor'],sofa:['沙发',190,85,'Sofa'],chair:['单椅',70,70,'Armchair'],
 cabinet:['衣柜',140,55,'PanelsTopLeft'],night:['床头柜',48,46,'Lamp'],plant:['绿植',52,52,'Sprout'],mirror:['穿衣镜',70,16,'RectangleVertical'],table:['茶几',105,58,'Table2'],shelf:['书架',115,38,'LibraryBig'],bench:['鞋凳',85,36,'Footprints']
}
const clone=x=>JSON.parse(JSON.stringify(x)),clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
function makeObj(type,x=0,y=0,r=0,locked=false){
 return {type,x,y,r,locked,w:catalog[type][1],h:catalog[type][2],id:Math.random().toString(36).slice(2)}
}
function template(t=0){
 const all=[
 ['我的卧室',520,380,[2,64,86],[1,62,155],[['bed',119,0],['night',60,5],['night',321,5],['desk',380,4],['cabinet',0,122,3],['mirror',236,364],['plant',450,295],['plant',6,8],['shelf',317,342,2]]],
 ['我的书房',460,340,[2,110,85],[1,40,165],[['desk',118,0],['shelf',0,42,1],['shelf',0,157,1],['plant',390,12],['chair',337,235,3],['table',227,231,1]]],
 ['我的客厅',560,405,[3,260,85],[0,126,213],[['sofa',35,0],['table',75,142],['cabinet',98,350,2],['chair',417,135,3],['plant',486,10],['bench',18,281],['mirror',370,389]]],
 ['我的玄关',340,260,[2,75,90],[1,30,100],[['bench',89,181],['cabinet',0,0],['mirror',178,0,2],['plant',278,194]]],
 ['新空间',480,360,[2,50,85],[0,143,165],[]]]
 let [name,w,h,door,win,items]=all[t]
 return {name,w,h,door,win,items:items.map(v=>makeObj(...v)),north:0,confirmed:false,goal:'舒适',kind:t}
}
function box(o){
 if(!o.fine)return {x:o.x,y:o.y,w:o.r%2?o.h:o.w,h:o.r%2?o.w:o.h}
 const a=(o.r*90+o.fine)*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a))
 return {x:o.x,y:o.y,w:Math.ceil(c*o.w+s*o.h),h:Math.ceil(c*o.h+s*o.w)}
}
function wallBox(room,[s,a,b],d){
 return [{x:a,y:0,w:b,h:d},{x:room.w-d,y:a,w:d,h:b},{x:a,y:room.h-d,w:b,h:d},{x:0,y:a,w:d,h:b}][s]
}
const intersect=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h
function fits(r,o){
 const a=box(o)
 return a.x>=0&&a.y>=0&&a.w+a.x<=r.w&&a.h+a.y<=r.h&&!r.items.some(other=>other.id!==o.id&&intersect(a,box(other)))
}
function wallGap(r,a,s){return [a.y,r.w-a.x-a.w,r.h-a.y-a.h,a.x][s]}
function needsClearance(r,o){
 const a=box(o),side=(o.r+2)%4,depth=o.type==='desk'?35:40
 const space=[{x:a.x,y:a.y-depth,w:a.w,h:depth},{x:a.x+a.w,y:a.y,w:depth,h:a.h},
  {x:a.x,y:a.y+a.h,w:a.w,h:depth},{x:a.x-depth,y:a.y,w:depth,h:a.h}][side]
 return wallGap(r,a,side)<depth||r.items.some(v=>v.id!==o.id&&intersect(space,box(v)))
}
function issues(r){
 const alerts=[],entry=wallBox(r,r.door,r.door[2]),sight=wallBox(r,r.door,r.door[0]%2?r.w:r.h)
 for (const o of r.items){
  const a=box(o),n=catalog[o.type][0]
  const flag=(code,title,why,action,alt,term,weight=7)=>alerts.push({id:o.id,code,title,why,action,alt,term,weight})
  if(!fits(r,o))flag('overlap',n+'与其他位置冲突','物件越过墙面或相互重叠，先核对实际尺寸。','将物件移到空位','调整家具尺寸或删除多余物件。','留白',25)
  if(intersect(a,entry))flag('door',n+'占用开门区','门内侧按一扇门宽预留的范围有物件。请在现场核对开门方向。','将'+n+'移出门口预留区','先检查门扇和把手，固定件无法移动时请现场确认可用通道。','明堂宜宽',18)
  if(['desk','cabinet'].includes(o.type)&&needsClearance(r,o)){
   const desk=o.type==='desk'
   flag('access',desk?'座椅后方余量偏小':'衣柜前方余量偏小',desk?'座椅后方 35 cm 试拉区碰到墙或家具。':'衣柜前方 40 cm 试开区碰到墙或家具。','转向或挪开'+n+'，留出操作空间','先实测抽屉、门板或座椅活动范围，再试着移动旁边的小件。','留白',9)
  }
  if(o.type==='bed'){
   if(intersect(a,sight))flag('bedDoor','床位与房门相对','门口向内延伸的区域与床位相交，开门时可能看见床面。','让床位错开门口视线','床不能动时，先收好门口视线内的私人物品，按需关门。','藏与露',10)
   if(wallGap(r,a,o.r)>15)flag('bedHead','床头离墙较远','床头后方留有较大空隙。','将床头往实墙方向调整','检查现有床头板是否稳固，留出插座空间。','背有靠')
   if(intersect(a,wallBox(r,r.win,8))&&o.r===r.win[0])flag('bedWin','床头紧邻窗户','留意清晨光线和开窗时的感受。','尝试改靠无窗的墙面','先用已有窗帘调节晨光。','动静分区')
  }
  if(o.type==='desk'){
   const dx=entry.x+entry.w/2-a.x-a.w/2,dy=entry.y+entry.h/2-a.y-a.h/2
   if([-dy,dx,dy,-dx][o.r]<-25)flag('desk','书桌座位背对门','坐下时入口在身后，来人时可能需要频繁回头。','转动书桌，让门口进入侧前方','试着斜转椅子和屏幕，保持自然坐姿，或约定进门先敲门。','背有靠',8)
  }
  if(o.type==='mirror'&&r.items.some(b=>{
   if(b.type!=='bed')return false
   const v=box(b)
   return [v.y+v.h<=a.y,v.x>=a.x+a.w,v.y>=a.y+a.h,v.x+v.w<=a.x][o.r]&&(o.r%2?a.y<v.y+v.h&&a.y+a.h>v.y:a.x<v.x+v.w&&a.x+a.w>v.x)
  }))flag('mirror','镜面可能映到床','镜面朝向与床位投影有交集，夜间反光可能引起注意。','把镜子转向床侧以外的位置','从枕头位置确认反光，若在意可先试用现有遮布。','虚实相映',6)
  if(['cabinet','shelf'].includes(o.type)&&intersect(a,wallBox(r,r.win,15)))flag('window',n+'靠近窗前','较高的家具可能遮住窗扇或采光。','移到远离窗户的位置','先确认实际柜高和开窗是否受阻。','明暗相宜')
 }
 const priority={隐私:'bedDoor',专注:'desk',通行:'door',舒适:'bedHead'}[r.goal]
 return alerts.sort((a,b)=>(b.weight+(b.code===priority?8:0))-(a.weight+(a.code===priority?8:0)))
}
function candidates(r,o,visit){
 for(let k=0;k<4;k++){
  const v={...o,r:(o.r+k)%4},a=box(v),mx=r.w-a.w,my=r.h-a.h
  if(mx<0||my<0)continue
  const axis=(max,init)=>[...new Set([clamp(init,0,max),max,...Array.from({length:Math.floor(max/20)+1},(_,i)=>i*20)])]
  for(const x of axis(mx,o.x))for(const y of axis(my,o.y)){
   v.x=x;v.y=y
   if(fits(r,v)&&!intersect(box(v),wallBox(r,r.door,r.door[2]))&&visit({...v}))return
  }
 }
}
function suggest(r,issue){
 const i=r.items.findIndex(o=>o.id===issue.id),obj=r.items[i]
 if(!obj||obj.locked)return null
 const before=issues(r),key=a=>a.id+'-'+a.code,permitted=new Set(before.map(key))
 let best=null,cost=Infinity,test={...r,items:r.items.slice()}
 candidates(r,obj,v=>{
  const a=box(v)
  if(v.type==='mirror'&&wallGap(r,a,(v.r+2)%4)>5)return
  if(v.type==='desk'&&wallGap(r,a,(v.r+2)%4)<35)return
  if(v.type==='bed'&&v.r===r.win[0]&&intersect(a,wallBox(r,r.win,20)))return
  test.items[i]=v
  let after=issues(test)
  if(after.some(x=>key(x)===key(issue)||!permitted.has(key(x))))return
  let loss=Math.hypot(v.x-obj.x,v.y-obj.y)+(obj.r===v.r?0:45)+after.length*25
  if(loss<cost){best=v;cost=loss}
 })
 return best
}
function autoLayout(r){
 let t=clone(r)
 for(const issue of issues(r)){
  if(!issues(t).some(a=>a.id===issue.id&&a.code===issue.code))continue
  const v=suggest(t,issue)
  if(v)t.items[t.items.findIndex(x=>x.id===v.id)]=v
 }
 return t
}
if(typeof module!=='undefined')module.exports={template,issues,autoLayout,box,makeObj,suggest,fits}

