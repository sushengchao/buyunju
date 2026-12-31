// Search runs entirely on device. Only explicit choices are retained.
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
