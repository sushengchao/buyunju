;(()=>{

 'use strict'
 const Y=window.YiCore, root=document.getElementById('yi'), get=id=>document.getElementById('yi-'+id)
 const tabs={day:'每日一卦',book:'智慧库',cast:'互动起卦',ask:'小卜问易',house:'家居九宫',notes:'行动回访'}
 const nav=key=>key==='day'?'#yi':'#yi?tab='+key
 const readLink=(id,pos=0)=>nav('book')+'&id='+id+'&pos='+pos
 const cn=['初','二','三','四','五','上'], lens=['老阴','少阳','少阴','老阳']
 const pad=n=>String(n).padStart(2,'0'), dayText=d=>`${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日`
 const when=t=>new Date(t).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',year:'numeric',hour12:false})
 const out=v=>esc(v??''), opt=(value,label,current)=>`<option value="${out(value)}" ${value===current?'selected':''}>${out(label)}</option>`
 const button=(code,label,cls='')=>`<button type="button" data-yi="${out(code)}" class="yb ${cls}">${label}</button>`
 const link=(href,label,cls='')=>`<a href="${href}" class="yb ${cls}">${label}</a>`
 const choices=(selected,placeholder='')=>(placeholder?opt(0,placeholder,selected):'')+Y.book.map(b=>opt(b.id,`${pad(b.id)} ${b.caption} · ${b.theme}`,selected)).join('')
 const posName=(b,p)=>!p?'卦辞':p===7?(b.id===1?'用九':'用六'):Y.lineName(b.mask,p-1)
 const validPos=(b,p)=>Number.isInteger(p)&&p>=0&&p<b.reading.length?p:0
 const posChoices=(b,p)=>b.reading.map((_,i)=>opt(i,posName(b,i),p)).join('')
 const key='buyunju.yi.v4.', noteKey=key+'records', learnKey=key+'learn'
 function list(k){
  try{const a=JSON.parse(localStorage.getItem(k)||'[]');return Array.isArray(a)?a:[]}catch{return []}
 }
 function writeList(k,items){
  try{localStorage.setItem(k,JSON.stringify(items));return true}
  catch{notice('未能保存。请允许本机存储或清理空间后重试。');return false}
 }
 const notes=()=>list(noteKey).filter(n=>n&&typeof n.uid==='string'&&/^[0-9a-z-]+$/.test(n.uid)&&Number.isInteger(n.id)&&Y.book[n.id-1]&&Array.isArray(n.reviews))
 const learned=(id,t)=>list(learnKey).includes(t+id)
 const state={page:'',date:'',filter:'全部',search:'',upper:'',lower:'',query:'',castQuestion:'',method:'投币',values:[],throws:[],selectedCell:4,whole:false,view:'全部',turns:[],context:null}
 let request=null,previewData=null,flashTimer
 function stop(){if(request)request.abort();request=null;previewData=null}
 function notice(message){
  const n=get('status');if(!n)return
  n.textContent=message;n.hidden=false;clearTimeout(flashTimer)
  flashTimer=setTimeout(()=>n.hidden=true,4200)
 }
 function lines(b,selected=0,delta=0){
  return `<span class="y-lines" role="img" aria-label="${b.caption}，${b.upper}上${b.lower}下">${[5,4,3,2,1,0].map(j=>`<i class="${(b.mask>>j)&1?'solid':'split'} ${selected===j+1?'focus':''} ${delta&(1<<j)?'moving':''}"></i>`).join('')}</span>`
 }
 // A compass drawn from the actual trigrams, with north at the top.
 function disc(b,pos=0){
  const order=[2,4,1,6,5,0,3,7]
  return `<div class="y-disc" aria-hidden="true"><svg viewBox="-150 -150 300 300" fill="none" stroke="currentColor">
   <circle r="141"/><circle r="135" opacity=".5"/><circle r="98" opacity=".65"/><circle r="92" stroke-dasharray="1 5"/>
   ${Array.from({length:72},(_,i)=>`<path transform="rotate(${i*5})" d="M0 -135v${i%9?4:10}" opacity=".7"/>`).join('')}
   ${order.map((v,i)=>`<g transform="rotate(${45*i})" stroke-width="3.3">${[0,1,2].map(j=>`<path d="M-14 ${-107-7*j}${v&1<<j?'h28':'h11m6 0h11'}"/>`).join('')}</g>`).join('')}
   </svg>${lines(b,pos)}</div>`
 }
 function mark(b){
  return ['fav','done'].map((t,i)=>{
   const on=learned(b.id,t)
   return button(`toggle:${b.id}:${t}`,i?(on?'✓ 已学':'标记已学'):(on?'★ 已收藏':'☆ 收藏'),on?'active':'')
  }).join('')
 }
 function home(){
  const b=Y.daily(),due=notes().filter(n=>n.due&&n.due<=Date.now()).length
  const badge=due?due+' 项待回访':'看记录'
  const spot=document.getElementById('yi-home'),key=b.id+'-'+due
  if(spot.dataset.day===key)return
  spot.dataset.day=key
  spot.innerHTML=`<a class="y-id" href="#yi">${lines(b)}<span><small>每日一卦</small><strong>${b.caption} · ${b.theme}</strong></span></a><a class="y-log${due?' pending':''}" href="${nav('notes')}">${badge}</a>`
 }
 function heading(kicker,title,body=''){
  return `<div class="y-heading"><small>${kicker}</small><h2>${title}</h2>${body?`<p>${body}</p>`:''}</div>`
 }
 function quote(b,pos){
  const p=b.reading[pos]
  return `<div class="y-quote"><small>《${b.name}》 · ${posName(b,pos)}</small><p>${out(p.text)}</p></div>`
 }
 function actionPanel(b,pos,origin){
  return `<section class="y-panel y-practice">${heading('生活练习 · '+b.category,b.situation)}
    <p>${out(Y.practice(b,pos))}</p><div class="y-sub">回头看　${out(b.reflect)}</div>
    <div class="y-actions">${button(`plan:${origin}:${b.id}:${pos}`,'记录行动','gold')}${button(`ask:${b.id}:${pos}`,'问问小卜')}${origin!=='book'?link(readLink(b.id,pos),'读原文 ↗'):''}</div></section>`
 }
 function day(){
  const b=Y.daily(),p=b.reading[0]
  state.date=dayText(new Date())
  return `<div class="y-day"><section class="y-hero"><div class="y-story">
   <small>${state.date}　·　第 ${pad(b.id)} 卦</small><h2>${b.caption}</h2>
   <p class="y-image">${out(p.image)}</p><div class="y-sub">${b.upper}上${b.lower}下　/　${b.theme}</div>
   <div class="y-actions">${link(readLink(b.id),'细读这一卦','gold')}${mark(b)}</div></div>${disc(b)}</section>
   ${actionPanel(b,0,'day')}</div>
   <div class="y-actions y-end"><small>按设备日期每日选读，64 天一轮。仅作文化学习与生活反思。</small>${link(nav('cast'),'自己起卦 →','link')}</div>`
 }
 function findText(input){
  const q=input.trim().replaceAll('遁','遯').replaceAll('噬磕','噬嗑')
  if(!q)return []
  const hits=[]
  for(const b of Y.book){
   const s=q.replace(/[·\s《》]/g,'')
   const label=[b.name+'卦',b.caption,b.name].find(v=>s.startsWith(v))
   const line=label?s.slice(label.length):''
   const p=line?b.reading.findIndex((_,i)=>posName(b,i)===line):-1
   const name=label&&!line||p>=0||Number(q)===b.id
   const sentence=b.reading.findIndex(r=>r.text.includes(q)||r.image.includes(q))
   const meaning=b.reading.findIndex(r=>r.meaning?.includes(q)||r.explain?.includes(q))
   const topic=[b.caption,b.situation,b.theme,b.action,b.reflect,...(b.steps||[])].some(v=>v?.includes(q))
   if(!name&&sentence<0&&meaning<0&&!topic)continue
   const pos=name?Math.max(0,p):sentence>=0?sentence:topic?0:meaning
   hits.push({id:b.id,rank:name?0:sentence>=0?1:topic?2:3,pos,key:readLink(b.id,pos),name:b.caption+' · '+posName(b,pos)})
  }
  return hits.sort((a,b)=>a.rank-b.rank)
 }
 function filterBook(){
  const selected=state.search.trim()?findText(state.search):Y.book.map(b=>({id:b.id,key:readLink(b.id),pos:0}))
  return selected.filter(({id})=>{
   const b=Y.hex(id),f=state.filter
   if(state.upper&&b.upper!==state.upper||state.lower&&b.lower!==state.lower)return false
   return f==='全部'||(f==='收藏'?learned(id,'fav'):f==='已学'?learned(id,'done'):f===b.category)
  })
 }
 const trigOpts=val=>Y.trigrams.map((t,i)=>opt(t,t+' · '+Y.images[i],val)).join('')
 function results(){
  const items=filterBook()
  get('count').textContent=`找到 ${items.length} 卦　·　已学 ${Y.book.filter(b=>learned(b.id,'done')).length} / 64`
  get('results').innerHTML=items.map(hit=>{
   const b=Y.hex(hit.id)
   return `<a href="${hit.key}" class="y-tile" data-book="${b.id}">${lines(b,hit.pos)}<div><small>${pad(b.id)} · ${b.category} ${learned(b.id,'fav')?'★':''}${learned(b.id,'done')?' ✓':''}</small><h3>${b.caption}</h3><span>${hit.pos?'直达 '+posName(b,hit.pos):b.theme}</span></div></a>`
  }).join('')||'<p>没有匹配的卦，换个关键词或清除筛选。</p>'
 }
 function library(){
  return `${heading('藏书 · 64 卦 / 384 爻','周易智慧库','可以搜卦名、原句或生活情境。选择上、下卦可以拼卦。')}
   <div class="y-fields y-search"><label>查找<input type="search" id="yi-search" placeholder="如 井、家务、潜龙勿用" value="${out(state.search)}" maxlength="72"></label>
   <label>上卦<select id="yi-upper">${opt('','全部',state.upper)+trigOpts(state.upper)}</select></label>
   <label>下卦<select id="yi-lower">${opt('','全部',state.lower)+trigOpts(state.lower)}</select></label>${button('reset','清除筛选')}</div>
   <div class="y-actions">${['全部','收藏','已学','家居','关系','成长','事业','学习'].map(f=>button('filter:'+f,f,state.filter===f?'active':'')).join('')}</div>
   <p class="y-sub" id="yi-count" aria-live="polite"></p><div id="yi-results"></div>`
 }
 function reader(b,pos){
  const t=b.reading[pos],focus=pos>0&&pos<7
  const swapped=Y.pair(b.lower,b.upper),rev=Y.reverse(b),next=Y.byMask(focus?b.mask^(1<<(pos-1)):b.mask)
  return `<div class="y-actions y-end">${link(nav('book'),'‹ 返回智慧库','link')}<div class="y-actions">${link(readLink((b.id+62)%64+1),'上一卦')}${link(readLink(b.id%64+1),'下一卦')}</div></div>
   <div class="y-two"><section class="y-panel y-center">${disc(b,focus?pos:0)}${heading(`第 ${pad(b.id)} 卦 · ${b.upper}上${b.lower}下`,b.caption,b.theme)}
   <div class="y-actions">${mark(b)}</div>
   <div class="y-actions">${link(readLink(swapped.id),'交换上下卦 · '+swapped.name,'link')}${link(readLink(rev.id),'六爻倒序 · '+rev.name,'link')}${focus?link(readLink(next.id),posName(b,pos)+'变 · '+next.name,'link'):''}</div></section>
   <div class="y-stack"><section class="y-panel"><div class="y-actions y-positions">${b.reading.map((_,j)=>button('position:'+j,posName(b,j),pos===j?'active':'')).join('')}</div>
    ${quote(b,pos)}<p>${out(t.meaning||'此段白话待核。')}</p>
    <div class="y-quote"><small>《象》</small><p>${out(t.image)}</p></div><p>${out(t.explain||'此段白话待核。')}</p>
    ${t.note?`<small>校读提示　${out(t.note)}</small>`:''}
    <details><summary>关于文本</summary><p>经文、象辞与白话来自项目提供的六十四卦文本，整理了断行、标点和部分爻题，个别字句仍待校对。生活练习为现代联想。阅读时请留意古代语境。</p></details></section>
    ${actionPanel(b,pos,'book')}</div></div>`
 }


 function castView(){
  const vals=state.values,res=Y.cast(vals),manual=state.method==='手动'
  const coins=state.throws[vals.length-1]
  return `<div class="y-two y-cast"><section class="y-panel">${heading('六爻 · 自下而上','互动起卦')}
   <label>想问的事（可不填）<textarea id="yi-cast-question" rows="2" maxlength="300" placeholder="把这件事说具体些…">${out(state.castQuestion)}</textarea></label>
   <div class="y-actions">${['投币','手动'].map(t=>button('mode:'+t,t==='手动'?'手动录入':'模拟投币',state.method===t?'active':'')).join('')}</div>
   <p class="y-sub">${manual?'按初爻至上爻依次选择，6 与 9 为动爻。':'三枚钱币，正面计 3，反面计 2。6 为老阴、9 为老阳，两者变爻。'}</p>
   ${!manual?`<div class="y-coins">${[0,1,2].map(i=>`<b class="${coins?'rolled':''}">${coins?(coins[i]===3?'正':'反'):'易'}</b>`).join('')}${coins?`<span>${coins.join(' + ')} = ${vals.at(-1)}</span>`:''}</div>`:''}
   <div class="y-actions">${!res?(manual?[6,7,8,9].map(n=>button('add:'+n,n+' '+lens[n-6])).join(''):button('toss','投第'+('一二三四五六'[vals.length])+'次','gold')+button('quick','一次投完')):''}
    ${vals.length?button('undo','撤回一爻')+button('recast','重新起卦'):''}</div>
    <p class="y-sub">切换方式保留已录入的爻。模拟投币用于体验，解读仅供参考。</p></section>
   <section class="y-panel"><div class="y-end y-actions"><h3>${res?res.before.caption:'成卦进度'}</h3><small>${vals.length} / 6</small></div>
   <div class="y-castrows" aria-live="polite">${[5,4,3,2,1,0].map(i=>{
    const n=vals[i],move=n===6||n===9
    return `<div class="${move?'y-moving':''} ${i===vals.length?'y-current':''}"><small>${n?Y.lineName((n%2)<<i,i):cn[i]+'爻'}</small>
     <i class="${!n?'empty':n%2?'solid':'split'}"></i><span>${n?n+' '+lens[n-6]+(move?' · 动':''):i===vals.length?'下一爻':'—'}</span></div>`
   }).join('')}</div></section></div>
   ${res?castResult(res):''}`
 }
 function castResult(r){
  const {before:b,after:a,changes,delta,special}=r
  return `<section id="yi-cast-result" class="y-panel">
   <div class="y-grid">${[b,...(changes.length?[a]:[])].map((v,k)=>`<div><a class="y-combo" href="${readLink(v.id)}">${lines(v,0,delta)}<div><small>${k?'变卦':'本卦'} · ${v.upper}上${v.lower}下</small><h3>${v.caption} ↗</h3></div></a><p>${out(v.reading[0].text)}</p><p class="y-sub">${out(v.reading[0].meaning)}</p></div>`).join('')}</div>
   <h3>${changes.length?'动爻 · '+changes.map(i=>posName(b,i)).join('、'):'静卦 · 六爻不变'}</h3>
   ${changes.map(n=>`<details ${changes.length===1?'open':''}><summary>${out(b.reading[n].text)}</summary><p>${out(b.reading[n].meaning||b.reading[n].explain)}</p>${link(readLink(b.id,n),'查看象辞和白话 →','link')}</details>`).join('')}
   ${special?`<p>另读　${out(special.text)} ${link(readLink(b.id,7),'读解 ↗','link')}</p>`:''}
   <p class="y-sub">逐一翻转老阴、老阳。多爻变化时并列阅读各条动爻，变卦用来对照不同处境。</p>
   <div class="y-actions">${button('askCast','让小卜解读','gold')}${button('plan:cast:'+b.id+':'+(changes[0]||0),'保存这次起卦')}${link(readLink(b.id),'读本卦')}</div></section>`
 }
 function resetAsk(ctx=null,q=''){
  stop()
  state.query=q;state.context=ctx;state.turns=[];state.message='';state.reason='';state.choices=[]
 }
 function setAsk(ctx,q){
  resetAsk(ctx,q)
  if(state.page==='ask')paint()
  else location.hash=nav('ask')
 }
 function askView(){
  const ctx=state.context,b=ctx&&Y.hex(ctx.id),p=ctx?.pos||0
  const r=Y.cast(ctx?.lines)
  const current=state.turns.at(-1)
  return `<div class="y-two y-ask"><section class="y-panel">
   ${heading('小卜 AI · 周易','一事一问','先讲一件你想改变的事，或带着刚才的卦来问。')}
   <form id="yi-ask-form"><label>你的问题<textarea id="yi-question" required rows="4" maxlength="400" placeholder="例如，项目还没有完善，现在该公开试用吗？">${out(state.query)}</textarea></label>
   <div class="y-fields"><label>解读依据<select id="yi-book-select">${choices(b?.id||0,'从问题匹配卦象')}</select></label>
    ${b?`<label>选读<select id="yi-line-select">${posChoices(b,p)}</select></label>`:''}</div>
   ${r?`<p class="y-sub">本次起卦　${r.before.name}${r.changes.length?' → '+r.after.name+' · '+r.changes.map(n=>posName(b,n)).join('、'):' · 静卦'}</p>`:''}
   ${ctx?.space?`<p class="y-sub">来自九宫　${out(ctx.space.label)}</p>`:''}
   <div class="y-actions"><button class="yb gold" type="submit">${current?'继续提问':'请小卜解读'}</button>${button('clearAsk','清空')}</div></form>
   <small>默认在本机解读。在线模型可用时，发送前会展示问题与卦文。</small></section>
   <section class="y-panel" id="yi-reply" aria-live="polite">${current?responses(b,current):b?
    `${heading(b.caption,b.theme)}${quote(b,p)}<p>${out(b.reading[p].meaning)}</p>${link(readLink(b.id,p),'读完整原文 ↗','link')}`:
    `${heading('试着问','从一个生活场景开始')}${[48,1,37,24].map(id=>button('example:'+id,out(Y.hex(id).situation)+'　↗','sample')).join('')}`}</section></div>`
 }
 function responses(b,t){
  const p=state.context.pos
  return `<div class="y-actions y-end"><a class="y-combo" href="${readLink(b.id,p)}">${lines(b,p)}<div><small>${posName(b,p)} · ${b.theme}</small><h3>${b.caption} ↗</h3></div></a><small>${t.source}</small></div>
   ${state.reason?`<small>${out(state.reason)}。也可以换个角度。</small><div class="y-actions">${state.choices.map(id=>button('alternative:'+id,Y.hex(id).name,id===b.id?'active':'')).join('')}</div>`:''}
   ${state.turns.length>1?`<details><summary>之前的 ${state.turns.length-1} 轮问答</summary>${state.turns.slice(0,-1).map(x=>`<h4>${out(x.q)}</h4><p class="y-prose">${out(x.a)}</p>`).join('')}</details>`:''}
   <h4>${out(t.q)}</h4><p class="y-prose">${out(t.a)}</p>
   <div class="y-actions">${button('plan:ask:'+b.id+':'+p,'保存问答与行动','gold')}${button('why','看看依据')}${button('online','在线深读')}</div>
   <div id="yi-online" role="status"></div>`
 }
 function reply(q,choose=false){
  if(!q.trim()){notice('请先写下想问的事。');return}
  stop()
  if(!state.context||choose){
   const match=findText(q).find(hit=>hit.rank<=1&&hit.pos&&q.length>=2)
   const {choices,reason}=Y.suggest(q)
   if(match){
    state.context={id:match.id,pos:match.pos};state.reason='按所提爻位或原句选读'
    state.choices=[match.id,...choices.filter(id=>id!==match.id)].slice(0,3)
   }else{
    state.context={id:choices[0],pos:0};state.reason=reason;state.choices=choices
   }
  }
  const c=state.context,b=Y.hex(c.id)
  state.turns.push({q,a:Y.answer(q,b,c.pos,Y.cast(c.lines)),source:'内置解读'})
  if(state.turns.length>6)state.turns.splice(1,1);state.query=''
  paint();focusPanel('reply')
 }
 function focusPanel(id){
  const p=get(id);if(p&&innerWidth<781)p.scrollIntoView({block:'start'})
 }
 function makePreview(){
  const c=state.context,b=Y.hex(c.id),p=b.reading[c.pos],r=Y.cast(c.lines)
  const passage=[b.caption+' · '+posName(b,c.pos),p.text,p.image,p.meaning,r?'起卦（自下而上）'+c.lines.join('、')+'。'+(r.delta?'变卦 '+r.after.caption+'。'+r.changes.map(n=>b.reading[n].text).join(''):'静卦。'):''].filter(Boolean).join('\n')
  return {question:state.turns.at(-1).q,passage}
 }
 async function online(send){
  const panel=get('online');if(!panel||request)return
  const ctl=new AbortController();request=ctl
  const timer=setTimeout(()=>ctl.abort(),send?35000:6000)
  panel.innerHTML=`<p>${send?'小卜正在阅读…':'正在检查模型配置…'}</p>${button('cancelOnline','取消')}`
  try{
   if(!send){
    if(isLocalOnly()&&!await cloudConnected(true))throw Error()
    const config=await starRequest('assistant/chat',{method:'GET',headers:{Accept:'application/json'},signal:ctl.signal,cache:'no-store'})
    if(!config.ok||!(await config.json()).configured)throw Error()
    if(request!==ctl)return
    previewData=makePreview()
    panel.innerHTML=`<h3>发送前预览</h3><p class="y-prose">${out(previewData.question+'\n\n'+previewData.passage)}</p>
    <p class="y-sub">将以上内容发送给卜运居服务配置的模型。不附带其他问答、日记、户型或照片。</p><div class="y-actions">${button('sendOnline','同意并发送','gold')}${button('cancelOnline','取消')}</div>`
   }else{
    if(!previewData)throw Error()
    const body=JSON.stringify({...previewData,consent:true});previewData=null
    const response=await starRequest('assistant/zhouyi',{method:'POST',body,headers:{'Content-Type':'application/json',Accept:'application/json'},signal:ctl.signal,cache:'no-store'})
    const data=await response.json()
    if(request!==ctl)return
    if(!response.ok||data.source!=='ai'||!data.answer?.trim())throw Error()
    Object.assign(state.turns.at(-1),{a:data.answer,source:'在线模型'})
    paint();focusPanel('reply')
   }
  }catch{
   if(request===ctl)panel.textContent=send?'模型暂时不可用，已保留原解读。':'未连接到已配置模型的 4.0 服务，仍可使用内置解读。'
  }finally{clearTimeout(timer);if(request===ctl)request=null}
 }


 const sectorIdeas={
  震:[51,'雷 · 动','沿常走的路线走一次，哪一步要侧身？'],
  巽:[57,'风 · 入','常用物品容易取放吗？在现场看看窗扇能否完全打开。'],
  离:[30,'火 · 明','在实际使用时段观察明暗，书桌附近是否有反光？'],
  坤:[2,'地 · 承接','每个人顺手放下的东西，都有固定位置吗？'],
  兑:[58,'泽 · 悦','两个人坐下聊天时，过路的人需要绕开吗？'],
  乾:[1,'天 · 健','开始工作前，要先挪开哪些东西？'],
  坎:[29,'水 · 险','这里有什么小麻烦总在同一时刻出现？'],
  艮:[52,'山 · 止','休息时，工作物品会不会一直留在视线里？']
 }
 const relative=['左上','上方','右上','左侧','中心','右侧','左下','下方','右下']
 const storageTasks=[
  ['找不到',3,'让另一人独立找一次，记下用时和提示次数，再按对方的说法改一个标签。','提示次数或寻找时间减少了吗？'],
  ['拿不到',1,'先腾出一层，把一件常用物品挪到伸手能取的位置，再实际取一次。','还要先移开别的东西吗？'],
  ['放不回',4,'给物品划一个固定位置，试两天，每次用完放回原处。','第二天用完，能顺手放回去吗？']
 ]
 function houseData(){
  const whole=Boolean(state.whole&&room.floor),i=state.selectedCell
  const grid=palaces(room,whole),c=grid[i]
  const tri=i!==4&&room.confirmed?c.trigram:''
  const label=(whole?'全屋':room.name)+' · '+(i===4?'中宫':tri?c.name+' · '+tri:relative[i])
  const a=sectorIdeas[tri],items=c.things.join('、')
  const cabinet=!whole&&/柜|架/.test(items),task=cabinet&&storageTasks[state.issue]
  const pos=task?task[1]:0
  const activity=task?[48,task[2]]:c.flags.length?[39,'按布局批注逐个检查，先试一个不影响开门和起身的摆法。']:
   /柜|架/.test(items)?[48,'请家人不听提示取放一件共用物品，记录需要几次提醒。']:
   /桌|椅/.test(items)?[53,'只试一个桌椅朝向，保持其他物件原位，拉开椅子再走一次。']:
   /床|沙发/.test(items)?[52,'从平时休息的位置看出去，临时收起一组杂物，比较前后感受。']:
   /窗/.test(items)?[30,'在常用时段看窗边反光，实际试开窗扇并核对是否受阻。']:
   /门/.test(items)?[39,'走一次进出路线，查看是否需要绕开物件。']:
   [20,whole?'选一间常用房间，标出进门后第一处不便。':'沿常走的路线核对通行，先记录一个不便，再考虑试摆。']
  return {i,whole,grid,c,tri,label,a,items,activity,pos,task,cabinet,space:{label,cell:i,whole}}
 }
 function houseView(){
  const {i,whole,grid,c,tri,label,a,items,activity,pos,task,cabinet}=houseData()
  const b=Y.hex(activity[0])
  return `${heading('家居工作室 · '+(room.confirmed?'图上北向 '+Number(room.north)+'°':'尚未标北'),'从家中选一处','点选九宫查看实际物件。方位取象与现场观察分开呈现，不改变布局评分。')}
    <div class="y-two"><section class="y-panel">
    <div class="y-actions">${button('scope:0','当前房间',!whole?'active':'')}${room.floor?button('scope:1','全屋',whole?'active':''):''}${button('space:northNine','设置北向','link')}</div>
    <div class="y-cells">${grid.map((cell,k)=>button('cell:'+k,`<b>${k===4?'中宫':room.confirmed?out(cell.name)+' · '+out(cell.trigram):relative[k]}</b><small>${out(cell.things.join('、')||'留白')}</small>`,k===i?'active':'')).join('')}</div>
    <small>按图纸外框九等分，物件按中心归格。标北后按最近的 45° 近似对应方位。接近分界时请以现场测量为准。</small>
    <div class="y-actions">${button('space:palace','原九宫分析')}${link('#space','编辑布局')}${button('space:space3','3D 试摆')}</div></section>
    <section class="y-panel" id="yi-zone">${heading('所选位置',out(label),out(items||'当前没有标注物件'))}
    ${a?`<div class="y-quote"><small>方位取象 · ${a[1]}</small><p>${tri==='离'&&!/桌|电脑|屏/.test(items)?'在常用时段观察这里的光线，明暗是否合适？':tri==='巽'&&!/窗/.test(items)?'走到这里时，常用物品是否顺手可取？':a[2]}</p>${link(readLink(a[0]),'读'+tri+'卦 ↗','link')}</div>`:
     `<p>${i===4?'中宫留作中心区域。看看主要通路和活动空间是否好用。':'还没有标北，暂按图中位置观察。确认北向后可读对应的八卦意象。'}</p>`}
    ${cabinet?`<div class="y-stack"><small>使用柜架时，哪一步最不方便？</small><div class="y-actions">${storageTasks.map(([text],k)=>button('issue:'+k,text,state.issue===k?'active':'')).join('')}</div></div>`:''}
    <h3>试一个改动 · ${b.name}卦${pos?' '+posName(b,pos):''}</h3><p>${activity[1]}</p>
    <small>根据${task?'你选择的困扰':c.flags.length?'家具批注':items?'已录入的物件或房间':'当前区域'}选择练习，实际使用请现场核对。</small>
    <div class="y-actions">${button('plan:house:'+b.id+':'+pos,'安排 48 小时回访','gold')}${button('askHouse','问小卜')}${link(readLink(b.id,pos),'看相关卦')}</div></section></div>`
 }
 const originNames={house:'家居九宫',cast:'互动起卦',day:'每日一卦',ask:'小卜问易',book:'智慧库'}
 function openPlan(origin,b,pos){
  const c=origin==='ask'?state.context:null, h=origin==='house'?houseData():null
  const space=h?.space||c?.space||null
  const t=origin==='ask'?state.turns.at(-1):null
  const draft={id:b.id,pos,origin,space,question:(t&&state.turns[0].q)||(origin==='cast'?state.castQuestion:h?.task?'使用柜架时'+h.task[0]+'。':''),
   answer:t?(state.turns.length===1?t.a:state.turns.map((x,i)=>(i?'追问　'+x.q+'\n':'')+x.source+'\n'+x.a).join('\n\n')):'',source:t&&state.turns.length>1?'本次对话':t?.source||'',lines:origin==='cast'?state.values.slice():c?.lines||null,
   method:origin==='cast'?castMethod():c?.method||'',action:h?.activity[1]||Y.practice(b,pos)}
  state.draft=draft
  const el=get('dialog')
  el.innerHTML=`<div class="y-actions y-end"><h2>记录行动</h2>${button('close','关闭')}</div><form id="yi-plan">
    <small>${originNames[origin]} · ${b.caption} · ${posName(b,pos)} ${out(space?.label)}</small>
    <label>问题或现状<textarea maxlength="500" id="yi-context" rows="2" placeholder="${out(b.situation)}">${out(draft.question)}</textarea></label>
    ${t?'<label class="y-check"><input id="yi-answer" type="checkbox" checked>保留本页小卜问答（最多六轮）</label>':''}
    <label>想试的行动<textarea id="yi-action" required maxlength="400" rows="3">${out(draft.action)}</textarea></label>
    <label>回访时问自己<input id="yi-reflect" maxlength="160" required value="${out(h?.task?.[3]||b.reflect)}"></label>
    <label>回访时间<select id="yi-delay">${delays(space?48:168)}</select></label>
    ${space?'<label class="y-check"><input type="checkbox" id="yi-snapshot" checked>同时在空间档案保存当前布局快照</label>':''}
    <small>只保存在此设备，不同步账号。同一设备的其他使用者也能看到。删除问卦记录不删除空间快照。</small>
    <div id="yi-error" role="alert"></div><button class="yb gold" type="submit">保存到本机</button></form>`
  el.showModal()
 }
 function delays(n){return [[24,'明天'],[48,'48 小时后'],[168,'7 天后'],[720,'30 天后'],[0,'仅记录，不提醒']].map(([v,k])=>opt(v,k,n)).join('')}
 function castMethod(){
  return state.throws.every(Boolean)?'模拟投币':state.throws.every(t=>!t)?'手动录入':'投币与手动'
 }
 function savePlan(){
  const n={...state.draft,question:get('context').value.trim(),action:get('action').value.trim(),reflect:get('reflect').value.trim(),created:Date.now(),reviews:[]}
  if(!n.action||!n.reflect){get('error').textContent='请填写行动和回访问题。';return}
  if(n.answer&&!get('answer').checked){n.answer='';n.source=''}
  const wait=Number(get('delay').value)
  n.uid=n.created.toString(36)+'-'+crypto.getRandomValues(new Uint32Array(1))[0].toString(36)
  n.due=wait?n.created+wait*3600000:0
  const attach=get('snapshot')?.checked
  if(attach)n.snapshot=n.created
  const old=notes()
  if(!writeList(noteKey,[n,...old])){get('error').textContent='未能保存，请检查本机存储权限或剩余空间。';return}
  if(attach){
   const next=[{date:n.snapshot,room:clone(room),notes:[]},...files]
   if(!write('files',next)){
    writeList(noteKey,old);get('error').textContent='空间档案未能写入，请检查存储空间。';return
   }
   files=next
  }
  state.draft=null;get('dialog').close();state.view='全部';state.open=n.uid
  location.hash=nav('notes')
 }
 const status=n=>n.due?(n.due<=Date.now()?'待回访':'已安排'):n.reviews.length?'已回访':'已记录'
 const snapIndex=n=>n.snapshot?files.findIndex(f=>f.date===n.snapshot):-1
 function entry(n){
  const b=Y.hex(n.id),pos=validPos(b,n.pos),r=Y.cast(n.lines),index=snapIndex(n)
  const tag=status(n)
  return `<details class="y-panel y-entry" ${n.uid===state.open?'open':''} data-record="${n.uid}">
    <summary>${lines(b,pos,r?.delta)}<span><small>${when(n.created)} · ${originNames[n.origin]||'周易'}</small><b>${b.caption}　${posName(b,pos)}</b></span><strong class="${tag==='待回访'?'y-alert':''}">${tag}</strong></summary>
    ${n.question?`<p class="y-prose">${out(n.question)}</p>`:''}
    ${r?`<p>自下而上 · ${out(n.method)}　${n.lines.join(' / ')}<br>${r.delta?r.changes.map(j=>posName(b,j)).join('、')+'变 → '+r.after.caption:'静卦'}</p>`:''}
    ${n.space?`<p>家居　${out(n.space.label)} ${index>=0?button('report:'+n.uid,'查看当时布局 ↗','link'):n.snapshot?' · 快照已删除':''}</p>`:''}
    ${n.answer?`<details><summary>小卜 · ${out(n.source)}</summary><p class="y-prose">${out(n.answer)}</p></details>`:''}
    <div class="y-quote"><small>我的行动</small><p>${out(n.action)}</p></div><p>${out(n.reflect)}</p>
    ${n.due?`<p class="y-sub">回访时间　${when(n.due)} ${button('calendar:'+n.uid,'导出日历','link')}</p>`:''}
    ${n.reviews.map(v=>`<p class="y-review"><small>${when(v.at)}　${out(v.feeling)}</small><br>${out(v.text)}</p>`).join('')}
    <div class="y-actions">${button('review:'+n.uid,'写回访','gold')}${link(readLink(b.id,pos),'重读卦文')}${r?button('replay:'+n.uid,'重看排卦'):''}${button('delete:'+n.uid,'删除','link')}</div></details>`
 }
 function records(){
  const all=notes(),items=all.filter(n=>state.view==='全部'||status(n)===state.view)
  return `${heading('本机手记 · '+all.length+' 件事','问卦记录与行动回访','仅在当前设备保存，使用同一设备的人可以看到。日历导出后请导入系统日历，网页关闭后不会自行推送。')}
    <div class="y-actions">${['全部','待回访','已安排','已记录','已回访'].map(t=>button('view:'+t,t,state.view===t?'active':'')).join('')}</div>
    <div class="y-stack y-entries">${items.map(entry).join('')||`<section class="y-panel y-center"><p>${all.length?'这里暂时没有相关记录。':'在每日一卦、读卦或问答中保存想试的行动。'}</p>${link('#yi','看看每日一卦','gold')}</section>`}</div>`
 }
 function reviewDialog(n,del){
  const dlg=get('dialog'),b=Y.hex(n.id)
  dlg.innerHTML=`<div class="y-actions y-end"><h2>${del?'删除这条记录？':b.caption+' · 写回访'}</h2>${button('close','取消')}</div>
   <p>${out(n.action)}</p>${del?`<p>将同时删除历次回访。空间档案与已导出的日程会保留。</p>${button('remove:'+n.uid,'确认删除','danger')}`:
   `<form id="yi-review" data-uid="${n.uid}"><label>行动结果<select id="yi-feel">${['有帮助','没变化','更不方便','还没试'].map(t=>opt(t,t,'')).join('')}</select></label>
    <label>${out(n.reflect)}<textarea id="yi-note" rows="3" maxlength="500" placeholder="结果如何？下次准备改变什么？"></textarea></label>
    <label>下次回访<select id="yi-next">${delays(0).replace('仅记录，不提醒','结束这轮回访')}</select></label>
    <small>「还没试」可改期。回访只保存在当前周易记录中。</small>
    <button class="yb gold" type="submit">保存回访</button></form>`}<div role="alert" id="yi-error"></div>`
  dlg.showModal()
 }
 function changeRecord(uid,del=false){
  const items=notes(),n=items.find(v=>v.uid===uid)
  if(!n){get('error').textContent='这条记录已不存在，请刷新页面。';return}
  if(!del){
   const at=Date.now(),wait=Number(get('next').value)
   n.reviews.unshift({at,feeling:get('feel').value,text:get('note').value.trim()})
   n.due=wait?at+wait*3600000:0
  }
  if(!writeList(noteKey,del?items.filter(v=>v!==n):items)){get('error').textContent='存储不可用，未写入。';return}
  get('dialog').close();state.view='全部';state.open=del?'':uid;paint();notice(del?'记录已删除':'回访已保存')
 }
 async function calendar(n){
  const utc=v=>new Date(v).toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
  const body=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Buyunju//Yi 4.0//ZH','BEGIN:VEVENT','UID:'+n.uid+'@buyunju.local','DTSTAMP:'+utc(Date.now()),'DTSTART:'+utc(n.due),'DTEND:'+utc(n.due+900000),'SUMMARY:卜运居 · 行动回访','BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:回看这次行动','TRIGGER:PT0S','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n')
  const a=document.createElement('a')
  a.download='卜运居-行动回访.ics';a.href=URL.createObjectURL(new Blob([body],{type:'text/calendar;charset=utf-8'}))
  try{await window.saveLink(a)}finally{setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
 }


 function go(tab){if(state.page===tab) paint();else location.hash=nav(tab)}
 function paint(){
  const k=state.page
  if(!k)return
  stop()
  const b=Y.hex(state.id)
  const views={day,book:()=>state.id?reader(b,state.pos):library(),cast:castView,ask:askView,house:houseView,notes:records}
  root.innerHTML=`<header class="y-header"><div><small>卜运居　/　易经研读</small><h1>周易卜卦</h1></div>
   <nav aria-label="周易功能">${Object.entries(tabs).map(([key,t])=>`<a href="${nav(key)}" ${key===k?'aria-current="page"':''}>${t}</a>`).join('')}</nav></header>
   <div id="yi-stage">${views[k]()}</div>
   <div id="yi-status" hidden role="status"></div><dialog id="yi-dialog" aria-label="周易手记"></dialog>`
  if(k==='book'&&!state.id)results()
  if(k==='notes'&&state.open)root.querySelector('.y-entry[open]')?.scrollIntoView({block:'nearest'})
 }
 function route(hash){
  stop()
  const params=new URLSearchParams(hash.split('?')[1]||''),t=params.get('tab')
  const k=hash?(Object.prototype.hasOwnProperty.call(tabs,t)?t:'day'):''
  if(state.page==='ask'&&k!=='ask')resetAsk()
  if(state.page==='cast'&&k!=='cast')state.castQuestion=''
  state.draft=null;state.page=k
  if(!k){root.replaceChildren();return}
  state.id=Number(params.get('id'))
  if(!Y.book[state.id-1])state.id=0
  state.pos=validPos(Y.hex(state.id),Number(params.get('pos')))
  paint()
 }
 function back(){
  if(state.page==='book'&&state.id)location.hash=nav('book')
  else if(state.page==='day')location.hash='home'
  else location.hash='yi'
 }
 function palace(index,whole){
  state.issue=null;state.selectedCell=index;state.whole=whole;go('house')
 }
 function draw(coins,n){
  if(state.values.length>=6)return
  state.values.push(n);state.throws.push(coins)
 }
 function toss(){
  const coins=Y.toss();draw(coins,coins[0]+coins[1]+coins[2])
 }
 function redraw(){paint();if(state.values.length===6)focusPanel('cast-result')}
 root.addEventListener('input',e=>{
  const t=e.target
  if(t===get('search')){state.search=t.value;results()}
  if(t===get('cast-question'))state.castQuestion=t.value
  if(t===get('question'))state.query=t.value
 })
 root.addEventListener('change',e=>{
  const t=e.target,value=t.value
  if(t===get('upper')||t===get('lower')){state[t.id.slice(3)]=value;results()}
  if(t===get('book-select')){resetAsk(+value?{id:+value,pos:0}:null,state.query);paint()}
  if(t===get('line-select')){resetAsk({...state.context,pos:+value},state.query);paint()}
  if(t===get('feel')&&value==='还没试')get('next').value='48'
 })
 root.addEventListener('submit',e=>{
  e.preventDefault()
  if(e.target===get('ask-form')) reply(state.query.trim())
  if(e.target===get('plan'))savePlan()
  if(e.target===get('review'))changeRecord(e.target.dataset.uid)
 })
 root.addEventListener('click',e=>{
  const el=e.target.closest('[data-yi]');if(!el)return
  const [cmd,arg,v,w]=el.dataset.yi.split(':'),n=Number(arg)
  switch(cmd){
   case 'toggle':{
    const k=v+arg,a=list(learnKey)
    if(writeList(learnKey,a.includes(k)?a.filter(t=>t!==k):[...a,k]))paint()
    break
   }
   case 'reset':Object.assign(state,{search:'',upper:'',lower:'',filter:'全部'});paint();break
   case 'filter':state.filter=arg;paint();break
   case 'position':state.pos=n;history.replaceState(null,'',readLink(state.id,n));paint();break
   case 'mode':state.method=arg;paint();break
   case 'add':if(n>=6&&n<=9){draw(null,n);redraw()}break
   case 'toss':toss();redraw();break
   case 'quick':while(state.values.length<6)toss();redraw();break
   case 'undo':state.values.pop();state.throws.pop();paint();break
   case 'recast':state.values=[];state.throws=[];state.castQuestion='';paint();break
   case 'plan':openPlan(arg,Y.hex(+v),+w);break
   case 'ask':setAsk({id:n,pos:+v},'');break
   case 'askCast':{
    const r=Y.cast(state.values)
    setAsk({id:r.before.id,pos:r.changes[0]||0,lines:state.values.slice(),method:castMethod()},state.castQuestion)
    if(state.query.trim())reply(state.query.trim())
    break
   }
   case 'clearAsk':resetAsk();paint();break
   case 'example':resetAsk({id:n,pos:0},Y.hex(n).situation);paint();get('question').focus();break
   case 'alternative':{
    if(state.context.id===n)break
    const q=state.turns[0].q
    state.context={id:n,pos:0};state.turns=[];reply(q);break
   }
   case 'why':reply('这段话是什么意思？请解释依据。');break
   case 'online':online(false);break
   case 'sendOnline':online(true);break
   case 'cancelOnline':stop();get('online').textContent='已取消';break
   case 'scope':state.issue=null;state.whole=!!n;state.selectedCell=4;paint();break
   case 'cell':state.issue=null;state.selectedCell=n;paint();focusPanel('zone');break
   case 'issue':state.issue=state.issue===n?null:n;paint();focusPanel('zone');break
   case 'space':window.launchSpace(arg);break
   case 'askHouse':{
    const h=houseData()
    setAsk({id:h.activity[0],pos:h.pos,space:h.space},h.task?'用柜架时总是'+h.task[0]+'，怎样改善？':'怎样改善这个区域的日常使用？')
    break
   }
   case 'close':get('dialog').close();break
   case 'view':state.open='';state.view=arg;paint();break
   case 'remove':changeRecord(arg,true);break
   case 'review':case 'delete':case 'report':case 'calendar':case 'replay':{
    const item=notes().find(x=>x.uid===arg)
    if(!item){paint();notice('记录已变更');break}
    if(cmd==='report'){
     const index=snapIndex(item)
     if(index>=0)window.launchSpace('report:'+index)
     else notice('未找到对应的空间档案。')
    }else if(cmd==='calendar')calendar(item)
    else if(cmd==='replay'){
     state.method='手动';state.values=item.lines.slice();state.throws=Array(6).fill(null);state.castQuestion=item.question;go('cast')
    }else reviewDialog(item,cmd==='delete')
    break
   }
  }
 })
 // Navigation outside the reader still uses the other hub pages.
 const tabsAI=document.querySelector('#assistant .ai-tabs')
 const open=document.createElement('button')
 open.type='button';open.textContent='周易问答';open.id='yi-ai-open'
 open.onclick=()=>{document.getElementById('ai-close').click();go('ask')}
 tabsAI.append(open)

 document.querySelector('#shelves section').insertAdjacentHTML('beforeend',`<a href="${nav('notes')}">问卦记录与行动回访<span>›</span></a>`)
 function tick(){
  if(document.hidden)return
  if(state.page==='day'&&state.date!==dayText(new Date())&&!get('dialog')?.open)paint()
  if(state.page==='notes'&&!get('dialog')?.open){
   const items=notes()
   for(const node of root.querySelectorAll('[data-record]')){
    const n=items.find(r=>r.uid===node.dataset.record)
    if(!n||node.querySelector('strong').textContent!==status(n)){paint();break}
   }
  }
  if(!document.getElementById('landing').hidden)home()
 }
 setInterval(tick,30000)
 document.addEventListener('visibilitychange',tick)
 window.addEventListener('storage',e=>{if(e.key===noteKey||e.key===learnKey)tick()})
 window.YiApp={route,home,back,palace,findText}

})()
