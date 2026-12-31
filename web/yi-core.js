// 卦画以初爻为最低位。trigrams 的下标是由下往上的三爻值。
;(function(root){
 'use strict'
 const trigrams=[...'坤震坎兑艮离巽乾']
 const images=[...'地雷水泽山火风天']
 const masks=new Map()
 const names=['老阴','少阳','少阴','老阳']
 const lineName=(mask,i)=>{const t=mask&(1<<i)?'九':'六';return i===0?'初'+t:i===5?'上'+t:t+'一二三四五'[i]}
 const book=root.YiTexts.map(row=>{
  const mask=(trigrams.indexOf(row.upper)<<3)|trigrams.indexOf(row.lower)
  const caption=row.upper===row.lower?row.name+'为'+images[mask&7]:images[mask>>3]+images[mask&7]+row.name
  const b={...row,mask,caption}
  masks.set(mask,b)
  return b
 })
 function hex(id){return book[Number(id)-1]||book[0]}
 function pair(upper,lower){return masks.get(trigrams.indexOf(upper)*8+trigrams.indexOf(lower))}
 function reverse(b){
  let mask=0
  for(let i=0;i<6;i++)mask|=((b.mask>>i)&1)<<(5-i)
  return masks.get(mask)
 }
 function cast(lines){
  if(!Array.isArray(lines)||lines.length!==6||!lines.every(n=>Number.isInteger(n)&&n>=6&&n<=9))return null
  let base=0,delta=0,changes=[]
  lines.forEach((n,i)=>{
   base|=(n%2)<<i
   if(n===6||n===9){delta|=1<<i;changes.push(i+1)}
  })
  const before=masks.get(base)
  return {before,after:masks.get(base^delta),changes,delta,special:delta===63&&before.id<=2?before.reading[7]:null}
 }
 function toss(){
  const arr=new Uint8Array(3)
  root.crypto.getRandomValues(arr)
  return Array.from(arr,n=>2+(n&1))
 }
 function daily(date=new Date()){
  // Local civil day, independent of offset and daylight saving boundaries.
  const stamp=Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000
  return book[((stamp*37+13)%64+64)%64]
 }
 const topics=[
  [/收纳|工具|剪刀|找不到|归位|整理|总是乱/,48,18,41],
  [/餐桌|家务|家人|分工|老公|老婆|伴侣|父母|同住/,37,38,31],
  [/窗户|光线|眩光|反光|采光/,30,20,53],
  [/挡|走道|走廊|柜门|通行|绕路/,39,41,53],
  [/搬家|风水|书房|布局|床|家具|卧室|书桌|房间|装修|房子/,20,53,63],
  [/发布|创业|启动|事业|项目|上市|要不要做/,1,3,5],
  [/辞职|离职|换工作|转行|跳槽|工作|职业|机会|求职|面试/,49,5,46],
  [/复合|争吵|冲突|冷战|意见|分歧|争执|沟通|矛盾|吵架/,38,40,6],
  [/喜欢|恋爱|感情|婚|情感|表白|关系|对象|爱人|暗恋/,31,61,38],
  [/拖延|中断|重来|重新|放弃|坚持|习惯/,24,32,46],
  [/学习|考试|读书|考研|不会|求教/,4,26,58],
  [/机会来了|等|催|回复|消息/,5,60,52],
  [/太累|压力|休息|焦虑|边界|节制|停下/,60,52,41],
  [/团队|合作|分配|同事|沟通/,13,7,8],
  [/预算|买|钱|财|支出/,41,60,42],
  [/困难|受阻|阻碍|瓶颈|卡住/,39,40,47],
  [/结束|交接|收尾|完成|交付/,63,64,50]
 ]
 function suggest(q){
  const match=topics.find(([rx])=>rx.test(q))
  const exact=book.find(b=>q.includes(b.name+'卦')||q.includes(b.caption)||(b.id===33&&q.includes('遁卦')))
  const ids=[...(exact?[exact.id]:[]),...(match?match.slice(1):[20,60,53])]
  return {reason:exact?'按问题中的卦名选读':match?'按「'+q.match(match[0])[0]+'」推荐可对照的处境':'先从观察、边界和渐进三个角度选一个',choices:[...new Set(ids)].slice(0,3)}
 }
 function practice(b,pos){return b.steps?.[pos-1]||b.action}
 function answer(question,b,pos,castResult){
  const p=b.reading[pos]||b.reading[0]
  const caution=/投资|股票|买卖|诊断|治疗|服药|疾病|法律|诉讼|借贷|辞职|离职/.test(question)
  const ask=/怎么说|怎么开口|话术|怎么聊|怎么沟通|改写/.test(question)
  const option=/选|还是|要不要|应不应该|是否|该不该/.test(question)
  const intro=ask?'可以试着这样说：“我想和你商量一件具体的事。我们各说一个最在意的地方，先试一次，再一起看看，好吗？”':
   option?'先把两个选项各自的代价写下来。信息没核实时先补证据，能撤回时再做一次小试。':
   /为什么|依据|意思|解释|何解/.test(question)?'从原文读起。'+(p.explain||p.meaning):
   /没用|没改善|试过|还有呢|换个|不行/.test(question)?'先回到原来的做法，记录最不方便的一步。下一轮只改一个条件。':
   '从「'+b.theme+'」看这件事，先核对自己的情况和这条材料有哪些相似、哪些不同。'
  const changed=castResult?.changes.length?'变为「'+castResult.after.name+'」，可以换个角度想一想。'+castResult.after.reflect:''
  return [intro,'《'+b.name+'》'+(pos?' · '+p.text:' · '+p.image),practice(b,pos),changed||b.reflect,caution?'重要决定请结合现实证据和专业意见，卦象仅供自我反思。':''].filter(Boolean).join('\n\n')
 }
 root.YiCore={book,hex,pair,reverse,lineName,cast,toss,daily,suggest,answer,practice,trigrams,images,names,byMask:m=>masks.get(m)}
})(window)
