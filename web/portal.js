(()=>{
const el=id=>document.getElementById(id)
const glyphs={
 home:'M3 10 12 3l9 7v10H3z M9 20v-7h6v7',
 fortune:'M10 3Q11 11 18 12Q11 13 10 21Q9 13 2 12Q9 11 10 3ZM19 2v6m-3-3h6m-2 11v4m-2-2h4',
 space:'M12 2 2.5 7v10l9.5 5 9.5-5V7z M2.5 7l9.5 5 9.5-5M12 12v10M7 5l10 5',
 yi:'M3 3h18M3 6.6h7m4 0h7M3 10.2h18M3 13.8h7m4 0h7M3 17.4h18M3 21h7m4 0h7',
 tools:'M4 3h6v7H3V4zM15 3h6v7h-7V4zM4 14h6v7H3v-6zM14 17.5h7m-3.5-3.5v7',
 mine:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a8 6 0 1 1 16 0v2',
 film:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5M16 12a4 4 0 1 0-8 0 4 4 0 1 0 8 0',
 moon:'M19 16A10 10 0 0 1 8 3a9 9 0 1 0 11 13ZM17 3v6m-3-3h6'
}
const icon=name=>'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+glyphs[name]+'"/></svg>'
const nav={home:'首页',fortune:'星座问答',space:'家居风水',yi:'周易卜卦',tools:'探索',mine:'我的'}
document.addEventListener('click',e=>{
 if(e.target.closest('#account-button')&&!starState().session&&isLocalOnly()){e.preventDefault();e.stopImmediatePropagation();explainService()}
},true)
el('hubnav').innerHTML=Object.entries(nav).map(([id,name])=>'<a href="#'+id+'">'+icon(id)+name+'</a>').join('')
const skyHero=el('fortune').querySelector('.hero-actions')
skyHero.insertAdjacentHTML('afterbegin','<button type="button" class="button button-primary" id="ask-stars">星座问答</button>')
el('ask-stars').onclick=()=>el('home-ask').click()
el('home-find').onclick=el('all-tools').onclick=()=>el('openFinder').click()
el('gate-ask').onclick=()=>el('home-ask').click()
// Vector emblems share an engraved rim and independent interiors.
const radial=(n,render)=>Array.from({length:n},(_,i)=>`<g transform="rotate(${360*i/n})">${render(i)}</g>`).join('')
function emblem(id,picture){
 const rock=`<path d="M0 -91Q1 -84 7 -84Q1 -83 0 -77Q-1 -83 -7 -84Q-1 -85 0 -91" fill="currentColor" stroke="none"/>`
 el(id+'-art').innerHTML=`<svg viewBox="-110 -100 220 200" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <defs><radialGradient id="ink-${id}" cx=".32" cy=".18" r=".9"><stop stop-color="white"/><stop offset=".38" stop-color="currentColor"/><stop offset="1" stop-color="currentColor" stop-opacity=".12"/></radialGradient></defs>
  <g opacity=".48"><circle r="84" stroke-width="1.1"/><circle r="78" stroke-width=".8" stroke-dasharray="1 5"/></g>
  <g class="rim" stroke-width="1.2">${radial(48,i=>`<path opacity="${i%3?'.4':'.9'}" d="M0 -87v${i%3?3:7}"/>`)}${radial(4,()=>rock)}</g>
  <circle r="70" fill="url(#ink-${id})" stroke="none" opacity=".14"/>${picture}
 </svg>`
}
emblem('orbit',`<g transform="rotate(-25)"><circle r="59"/><circle r="51" opacity=".53" stroke-dasharray="1 4"/>
 <ellipse rx="99" ry="24"/><ellipse rx="63" ry="18" transform="rotate(90)" opacity=".6"/>
 <ellipse rx="93" ry="34" transform="rotate(52)" opacity=".65"/>
 <circle cx="-78" cy="14" r="7" stroke="none" fill="url(#ink-orbit)"/><circle cx="44" cy="-40" r="4" fill="currentColor"/>
 </g><path d="M-51 -28L-26 -39 -15 -21 10 -27M9 37L27 50 47 35" opacity=".7"/>
 <g fill="white"><circle cx="-51" cy="-28" r="2"/><circle cx="-26" cy="-39" r="2.6"/><circle cx="27" cy="50" r="2"/><circle cx="47" cy="35" r="2"/></g>
 <g class="glint"><path fill="url(#ink-orbit)" d="M0 -47Q5 -6 41 0Q5 6 0 47Q-5 6 -41 0Q-5 -6 0 -47Z"/><path fill="white" stroke="none" d="M0 -22L3 -3 18 0 3 3 0 22 -3 3 -18 0 -3 -3Z"/></g>`)
emblem('house',`<circle r="16" cx="31" cy="-41" stroke="none" fill="url(#ink-house)" opacity=".74"/>
 <path opacity=".5" d="M-92 35L-58 -5 -33 20M41 25L65 -4 93 32M-95 9H-63M53 -18H79M-36 -48H-59"/>
 <path fill="url(#ink-house)" fill-opacity=".32" d="M0 -55Q-22 -27 -50 -33L-37 -22H37L50 -33Q22 -27 0 -55ZM0 -27Q-37 3 -68 -7L-51 6H51L68 -7Q37 3 0 -27Z"/>
 <path stroke-width="2.4" d="M0 -67V-53M-50 -34Q-27 -18 0 -42Q27 -18 50 -34M-29 -21V-11M29 -21V-11M-68 -8Q-41 9 0 -14Q41 9 68 -8M-41 6V39M-36 6V39M41 6V39M36 6V39M-50 40H50M-55 46H55M-21 51H21M-26 56H26M-39 61H39"/>
 <path d="M-36 12H36M-15 11V40M15 11V40M0 12V40M-10 17H10V32H-10ZM-56 2V16M56 2V16M-67 37H-50V29H-35M67 37H50V29H35"/>
 <g class="glint" fill="currentColor"><circle cy="-62" r="3"/><rect x="-59" y="9" width="6" height="10" rx="2"/><rect x="53" y="9" width="6" height="10" rx="2"/></g>`)
const eight=[2,4,1,6,5,0,3,7]
emblem('bagua',`<circle r="40"/><circle r="45" stroke-dasharray="2 4" opacity=".6"/>
 <g stroke-width="4" stroke-linecap="butt">${radial(8,i=>[0,1,2].map(j=>`<path d="M-14 ${-52-j*8}${eight[i]&1<<j?'h28':'h11m6 0h11'}"/>`).join(''))}</g>
 <g transform="rotate(32)"><circle r="34" fill="#432841"/><path d="M0 -34A34 34 0 0 1 0 34A17 17 0 0 1 0 0A17 17 0 0 0 0 -34" fill="url(#ink-bagua)"/>
 <circle cx="0" cy="-17" r="5" fill="currentColor"/><circle cx="0" cy="17" r="5" fill="#432841" stroke="none"/></g>`)
const art=[
 '<path d="M18 35 52 13l33 22v41H18z" fill="#225454"/><path d="M11 39 52 9l40 30M42 36h19v17H42zm9-1v18m-9-9h19M27 74v-8c-7-9 5-14 9-6v-6q0-5 7-5h18q7 0 7 5v6c4-8 16-3 9 6v8zM36 60v7h32v-7M33 75v6m37-6v6" fill="#366665"/>',
 '<circle cx="51" cy="45" r="32"/><circle cx="51" cy="45" r="25"/><ellipse transform="rotate(-30 51 45)" cx="51" cy="45" rx="49" ry="13"/><path d="M51 8v74M14 45h74M51 23 56 40 73 45 56 50 51 67 46 50 29 45 46 40Z" fill="#8361a5"/><circle cx="75" cy="24" r="4" fill="currentColor"/>',
 '<g transform="translate(12 8) rotate(-12 38 36)"><rect x="8" y="3" width="45" height="65" rx="4" fill="#754458"/><rect x="13" y="8" width="35" height="55" rx="2"/><g transform="rotate(27 30 65)"><rect x="27" y="2" width="45" height="65" rx="4" fill="#884c59"/><rect x="32" y="7" width="35" height="55" rx="2"/><circle cx="49" cy="33" r="12"/><path d="M51 23q-8 11 9 14a11 11 0 1 1-9-14Z" fill="currentColor"/> <path d="M49 11v8m-4-4h8m-4 34v8m-4-4h8"/></g></g>',
 '<path d="M12 39 51 18l34 19-38 21zM12 39v24l35 18 38-21V37M47 58v23M12 63l22-11 13 6M34 52V31m-13 2v10M47 58 12 39M61 50v22M74 29v14L61 50M51 18v17L34 44M51 35l22 10M20 27 51 10l32 17" fill="none"/><path d="M12 39v24l35 18V58z" fill="#708bcc" opacity=".45"/>'
]
let illustration=i=>'<svg class="drawing" viewBox="0 0 104 90" stroke="currentColor" fill="none" stroke-width="1.45" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+art[i]+'<path d="M86 6q0 8 6 8-6 0-6 8 0-8-6-8 6 0 6-8ZM12 13v7m-3-3h6m73 54v8m-4-4h8" fill="currentColor"/></svg>'
const quick=[['import','拍照分析','房间照 · 户型图'],['#chart','本命星盘','出生时刻与星象'],['#tarot','塔罗学习','牌义与每日练习'],['space3','三维空间','漫游与家具试摆']]
function entry(id,html){
 return id.startsWith('#')?'<a href="'+id+'">'+html+'</a>':'<button data-enter="'+id+'">'+html+'</button>'
}
el('quick').innerHTML=quick.map(([id,name,note],i)=>entry(id,'<span><strong>'+name+'</strong><small>'+note+'</small></span>'+illustration(i))).join('')

const shelves=[['星座与手记',['#profile','个人资料'],['#history','历史记录与日记'],['#annual','年度回顾'],['#birthday','生日查星座']],['家居工作室',['#cases','空间档案'],['new','新建空间'],['#lessons','风水小课'],['about','家居使用说明']],['偏好与服务',['@reminder-open','提醒设置'],['@music-expand','星座音乐'],['@assistant-open','小卜 AI'],['credits','家居开源许可']]]
el('shelves').innerHTML=shelves.map(([title,...links])=>'<section><h2>'+title+'</h2>'+links.map(([url,label])=>entry(url,label+'<span>›</span>')).join('')+'</section>').join('')
function refresh(){
 window.YiApp?.home()
 const {signs,zodiacArtUrl,sign,zone,dailyHash,todayIn,session,name}=starState()
 const date=todayIn(zone),day=s=>dailyHash(s,date,zone)
 const today=new Date(), fmt=o=>new Intl.DateTimeFormat('zh-CN',o).format(today)
 let lunar=''
 try{lunar='　·　农历'+fmt({calendar:'chinese',month:'long',day:'numeric'}).replace(/(\d+)日/,(_,d)=>+d===10?'初十':+d===20?'二十':+d===30?'三十':('初十廿'[Math.floor(+d/10)]+'一二三四五六七八九'[+d%10-1]))}catch{}
 el('hubdate').textContent=fmt({month:'long',day:'numeric'})+'  '+fmt({weekday:'long'})+lunar
 el('myday').innerHTML=(sign?'<img src="'+zodiacArtUrl(sign)+'" alt="">':icon('fortune'))+'<span><small>今日运势</small><strong>'+(signs.get(sign)||'十二星座')+'</strong></span>'
 el('change-sign').textContent=sign?'切换星座':'查星座'
 el('change-sign').href=sign?'#sign-picker':'#birthday'
 el('myday').href=sign?day(sign):'#sign-picker'
 el('signlist').onclick=e=>{const link=e.target.closest('a');if(link&&!e.ctrlKey&&!e.metaKey)starState().rememberSign(new URLSearchParams(link.hash.split('?')[1]).get('sign'))}
 el('signlist').innerHTML=[...signs].map(([code,label])=>'<a href="'+day(code)+'"><img src="'+zodiacArtUrl(code)+'" alt="">'+label+'</a>').join('')
 const plan=drawPlan(room,{markers:false,view:true}).replace(/(id="|url\(#)([\w-]+)/g,'$1hub-$2').replace(/data-[\w-]+="[^"]*"/g,'').replace('可编辑的房间平面图','当前房间预览')
 el('draft').innerHTML=plan+'<span><strong>'+esc(room.name)+'</strong><small>'+(room.w*room.h/10000).toFixed(1)+' ㎡　·　'+room.items.length+' 件家具</small></span>'
 el('profilecard').innerHTML='<img alt="" src="'+(sign?zodiacArtUrl(sign):'assets/star.svg')+'"><div><strong>'+esc(name||(session?'已登录':'本机访客'))+'</strong><small>'+(signs.get(sign)||'尚未选择星座')+'　·　'+files.length+' 份空间档案</small></div>'+entry(session?'#profile':'@account-button',session?'查看资料':'登录')
 cloudConnected().then(ok=>{
  el('cloudstate').textContent=ok?'服务模式':'本机模式'
  el('servicehint').textContent=ok?'空间草稿与家居档案保存在此设备。':'星座、手记和家居工具可在本机使用。登录、云端记录和实时天气需要连接卜运居服务。'
 })
}
if(window.Buyunju){
 el('connect').hidden=false
 el('connect').onclick=()=>Buyunju.configure()
}
window.launchSpace=cmd=>{
 if(currentPage==='space')act(cmd)
 else {pending=cmd;location.hash='space'}
}
const roomTabs={space:'home',cases:'files',lessons:'learn'}
let pending='',currentPage
window.routeHub=hash=>{
 const page=hash.slice(1).split('?')[0]||'home',isRoom=Object.prototype.hasOwnProperty.call(roomTabs,page)
 currentPage=page
 for(const d of document.querySelectorAll('dialog[open]'))if(d!==popup||!isRoom)d.close()
 if(page!=='space')pending=''
 document.documentElement.classList.toggle('habitat',isRoom)
 document.querySelectorAll('[data-skin]').forEach(s=>s.media=(s.dataset.skin==='space')===isRoom?'all':'not all')
 el('landing').hidden=page!=='home'
 el('personal').hidden=page!=='mine'
 const onYi=page==='yi'
 el('yi').hidden=!onYi
 el('cosmos').hidden=onYi||isRoom||['home','mine'].includes(page)
 window.YiApp?.route(onYi?hash:'')
 el('habitat').hidden=!isRoom
 const active=isRoom?'space':['history','profile','annual','mine'].includes(page)?'mine':['tools','tarot','spread','tarot-journal','personality','birthday-code','blood-analysis'].includes(page)?'tools':page==='home'?'home':'fortune'
 for(const a of el('hubnav').children)a.setAttribute('aria-current',a.hash==='#'+(onYi?'yi':active)?'page':'false')
 if(isRoom&&tab!==roomTabs[page])act(roomTabs[page])
 if(['home','mine'].includes(page))refresh()
}
window.addEventListener('pageshow',()=>window.refreshHub())
document.addEventListener('visibilitychange',()=>{if(!document.hidden)window.refreshHub()})
window.refreshHub=()=>{if(currentPage==='mine'||currentPage==='home')refresh()}
window.hubDone=()=>{
 if(el('cosmos').hidden)document.title='卜运居 · '+(nav[currentPage]||'家居风水')
 if(pending&&currentPage==='space'){const cmd=pending;pending='';act(cmd)}
}
document.addEventListener('click',e=>{
 const bt=e.target.closest('[data-enter]'),cmd=bt?.dataset.enter
 if(!cmd)return
 if(cmd.startsWith('@')){el(cmd.slice(1)).click();return}
 window.launchSpace(cmd)
})
window.hubTab=()=>{
 if(el('habitat').hidden)return
 const page=Object.keys(roomTabs).find(k=>roomTabs[k]===tab)
 if(page&&page!==currentPage){currentPage=page;history.replaceState(null,'','#'+page)}
}
window.backToPlan=()=>{
 const dialog=Array.from(document.querySelectorAll('dialog[open]')).pop()
 if(dialog){const cancel=new Event('cancel',{cancelable:true});if(dialog.dispatchEvent(cancel))dialog.close()}
 else if(el('music-expand').getAttribute('aria-expanded')==='true')el('music-expand').click()
 else if(!el('habitat').hidden&&tab!=='home')act('home')
 else if(!el('habitat').hidden&&preview)act('cancel')
 else if(!el('habitat').hidden&&selection)act('deselect')
 else if(currentPage==='yi')window.YiApp.back()
 else if(currentPage!=='home'){
  const parent={romance:'fortune',transits:'fortune',synastry:'fortune',spread:'tools','tarot-journal':'tools',annual:'history',history:'mine',profile:'mine',tarot:'tools',explore:'fortune',personality:'tools','birthday-code':'tools','blood-analysis':'tools',quiz:'fortune',moon:'fortune',chart:'fortune',daily:'fortune',birthday:'fortune','sign-picker':'fortune',weather:'fortune',reading:'fortune'}
  location.hash=parent[currentPage]||'home'
 }
 else location.href='qiheng:exit'
}
})()


;// Search runs entirely on device. Only explicit choices are retained.
(()=>{
 const by=id=>document.getElementById(id)
 const sections=[
 ['星座与关系',[
  ['今日运势','#fortune','星座问答 日运 周运 月运 配对 双人小任务'],['十二星座','#sign-picker','性格 元素 星座音乐'],['生日查星座','#birthday','公历 星座查询'],['个人星盘','#chart','本命盘 出生时间 日月升 上升'],['月相日历','#moon','农历 月亮 满月'],['个人行运','#transits','行星 周期 提醒'],['双人合盘','#synastry','关系 比较盘'],['浪漫星空','#romance','双人月相 壁纸 海报 纪念日'],['天气测算','#weather','城市 天气 生日 出行'],['每日星卡','#explore','星座 抽卡 寄语 收藏'],['星座答题','#quiz','趣味问答 挑战 知识 答题']]],
 ['家居与走拍',[
  ['家具布局','#space','家居风水 平面图 移动 一键优化 评分'],['新建空间','new','客厅 书房 玄关 卧室'],['拍照评分','pictures','AI 房间 家具 标注 实景 测距'],['户型识别','scanIntro','门窗 平面图 多房间'],['走拍建模','film','视频 ARCore 深度 扫描 GPU 工作站 高斯 渲染'],['360° 环拍','spin','相机 全景照片 空间扫描'],['三维空间','space3','3D 家具 模型 AR 漫游 风格'],['九宫分析','palace','风水 朝向 方位'],['改造清单','ideas','零成本 预算 改善'],['家居报告','liveReport','对比 导出 打印'],['空间档案','#cases','方案 保存 房间记录'],['风水小课','#lessons','传统文化 知识']]],
 ['周易',[['周易智慧库','#yi?tab=book','六十四卦 原文 白话 卦辞 爻辞'],['每日一卦','#yi','今日 周易'],['互动起卦','#yi?tab=cast','周易卜卦 手动 投币 变卦'],['小卜问易','#yi?tab=ask','AI 问卦 解卦'],['行动回访','#yi?tab=notes','周易 问卦记录'],['家居与卦象','#yi?tab=house','九宫 方位']]],
 ['趣味探索',[
  ['塔罗牌阵','#spread','抽牌 解读'],['塔罗日记','#tarot-journal','牌阵 回顾'],['塔罗学习','#tarot','78 牌义 练习'],['性格探索','#personality','性格 趣味测试'],['生日密码','#birthday-code','免费测算 数字 公历'],['血型分析','#blood-analysis','血型 性格 相处建议']]],
 ['我的记录',[
  ['历史与日记','#history','心情 手记 运势日历 一周回顾 天气历史'],['年度回顾','#annual','年度总结'],['个人资料','#profile','账号 登录 生日'],['我的','#mine','提醒 服务设置 小卜 AI 星座音乐 资料 隐私 版本']]]
 ]
 const entries=sections.flatMap(([section,items])=>items.map(([name,key,hints])=>({name,key,section,hints})))
 const search=by('finder'),field=by('toolquery'),results=by('found'),recentKey='buyunju.recent.tools'
 function recent(){try{return JSON.parse(localStorage.getItem(recentKey)||'[]').filter(k=>entries.some(e=>e.key===k))}catch{return []}}
 const button=document.createElement('button')
 button.id='openFinder';button.type='button';button.title='查找功能  Ctrl + K';button.setAttribute('aria-label','查找功能')
 button.innerHTML='<svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none"><circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5" stroke-linecap="round"/></svg>'
 by('hubbar').querySelector('.header-actions').before(button)
 const link=item=>'<button type="button" data-pick="'+item.key+'">'+item.name+'<span aria-hidden="true">›</span></button>'
 function show(){
  const query=field.value.trim().toLowerCase()
  const rows=entries.filter(e=>query.split(/\s+/).every(t=>(e.name+e.hints+e.section).toLowerCase().includes(t)))
  const matches=query?window.YiApp?.findText(query).slice(0,6)||[]:[]
  const readings=matches.length?'<div class="found-title">读卦原文</div><div class="resultGrid">'+matches.map(link).join('')+'</div>':''
  const recentList=recent().map(k=>entries.find(e=>e.key===k))
  results.innerHTML=(!query&&recentList.length?'<div class="found-title">最近使用<button type="button" id="forgetRecent">清除</button></div><div class="resultGrid">'+recentList.map(link).join('')+'</div>':'')+sections.map(([section])=>{
   const part=rows.filter(e=>e.section===section)
   return part.length?'<div class="found-title">'+section+'</div><div class="resultGrid">'+part.map(link).join('')+'</div>':''
  }).join('')+readings+(!rows.length&&!readings?'<p>未找到相关工具，可以试试「走拍」「日记」或「星盘」。</p>':'')
  results.scrollTop=0
 }
 button.onclick=()=>{field.value='';show();search.showModal();field.focus()}
 field.oninput=show
 field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();results.querySelector('[data-pick]')?.click()}}
 search.onclick=e=>{
  if(e.target===search||e.target.closest('#exitFinder'))return search.close()
  if(e.target.closest('#forgetRecent')){try{localStorage.removeItem(recentKey)}catch{}show();return}
  const key=e.target.closest('[data-pick]')?.dataset.pick
  if(!key)return
  if(entries.some(e=>e.key===key))try{localStorage.setItem(recentKey,JSON.stringify([key,...recent().filter(k=>k!==key)].slice(0,4)))}catch{}
  search.close()
  if(key.startsWith('#')){if(location.hash===key)window.scrollTo(0,0);else location.hash=key}
  else window.launchSpace(key)
 }
 document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){
   e.preventDefault();button.click()
  }
 })
 const help=by('privacyInfo')
 by('privacyOpen').onclick=()=>help.showModal()
 by('privacyDone').onclick=()=>help.close()
 by('clearTools').onclick=()=>{try{localStorage.removeItem(recentKey);by('clearTools').textContent='已清除搜索入口中的最近记录'}catch{by('clearTools').textContent='本机未开放存储权限'}}
})()

;(()=>{
 let ticket=0,active
 const files=window.BuyunjuFiles
 if(files&&!navigator.share){
  try{Object.defineProperty(navigator,'share',{value:async({title,text,url})=>files.share([title,text,url].filter(Boolean).join('\n'))})}catch{}
 }
 window.saveLink=async link=>{
  if(!files){link.click();return}
  if(active){files.notice('请先完成上一次保存');return}
  const id=++ticket
  try{
   active={id}
   const blob=await (await fetch(link.href)).blob()
   if(!blob.size||blob.size>268435456)throw Error('文件为空或超过 256 MB')
   active.blob=blob
   files.choose(id,link.download,blob.size)
  }catch(e){active=null;files.notice('无法保存，请检查文件大小和设备空间')}
 }
 window.writeDocument=async(id,ready)=>{
  if(active?.id!==id)return
  if(!ready){active=null;return}
  try{
   const {blob}=active
   for(let start=0;start<blob.size;start+=98304){
    const bytes=new Uint8Array(await blob.slice(start,start+98304).arrayBuffer())
    let text=''
    for(let j=0;j<bytes.length;j+=8192)text+=String.fromCharCode(...bytes.subarray(j,j+8192))
    if(!files.chunk(id,btoa(text)))throw Error()
   }
   files.finish(id,true)
  }catch{files.finish(id,false)}
  finally{active=null}
 }
})()
