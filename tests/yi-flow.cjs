
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
const local=process.argv[2].startsWith('file:')
async function exercise(b,android){
 const ctx=await b.newContext({viewport:{width:android?390:1366,height:android?844:900},hasTouch:android,isMobile:android,serviceWorkers:'block'})
 const p=await ctx.newPage(),errors=[],sent=[]
 p.on('pageerror',err=>{console.error(err);errors.push(err.message)})
 p.setDefaultTimeout(5500)
 if(android){
  await p.addInitScript(()=>{
   window.Buyunju={origin:()=>''}
   window.exports=[]
   window.BuyunjuFiles={notice:msg=>{throw Error(msg)},choose:(id,name,size)=>{window.file={id,name,size,bytes:0};window.writeDocument(id,true)},chunk:(id,data)=>{window.file.bytes+=atob(data).length;return true},finish:(id,ok)=>{if(ok)window.exports.push({...window.file})}}
  })
  await p.route('**/*',r=>{
   const url=new URL(r.request().url())
   if(url.hostname!=='appassets.androidplatform.net')return r.abort()
   const file='web'+url.pathname
   return r.fulfill(fs.existsSync(file)?{path:file}:{status:404})
  })
 }else if(!local){
  await p.route('**/api/v1/assistant/chat',r=>r.fulfill({json:{configured:true}}))
  await p.route('**/api/v1/assistant/zhouyi',r=>{
   sent.push(r.request().postDataJSON())
   return sent.length===1?r.fulfill({json:{source:'ai',answer:'模拟在线回复 <b>没有 HTML</b>'}}):r.fulfill({status:503,json:{}})
  })
 }
 const click=s=>p.locator(s).first().click(),see=s=>p.waitForSelector(s==='#yi-online'?'[data-yi=online]':s)
 const btn=key=>click(`[data-yi="${key}"]`),tab=t=>click(`#yi nav a[href="#yi?tab=${t}"]`)
 const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('buyunju.yi.v4.records')))
 const widths=async name=>{
  for(const width of [320,390,768,820,1366]){
   await p.setViewportSize({width,height:858})
   const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
   assert(overflow<=1,`${name} ${width} overflow ${overflow}`)
  }
  await p.setViewportSize({width:android?390:1366,height:android?844:900})
 }
 try{
  await p.goto(android?'https://appassets.androidplatform.net/index.html':process.argv[2],{waitUntil:'networkidle',timeout:45000})
  await see('#yi-home .y-id')
  const title=(await p.innerText('#yi-home strong')).split(' · ')[0]
  await click('#yi-home .y-id');await see('.y-day')
  assert.equal(await p.innerText('.y-day .y-story h2'),title)
  await widths('day')
  await tab('book');await see('#yi-results')
  assert.equal(await p.locator('#yi-results a').count(),64)
  await p.fill('#yi-search','潜龙勿用');await see('[data-book="1"]')
  await p.fill('#yi-search','遁卦');await see('[data-book="33"]')
  await btn('reset')
  await p.selectOption('#yi-upper','坎');await p.selectOption('#yi-lower','巽')
  assert.equal(await p.locator('#yi-results a').count(),1)
  await click('[data-book="48"]');await btn('position:3')
  assert.match(await p.innerText('#yi'),/井渫不食/)
  await btn('toggle:48:fav');await btn('toggle:48:done')
  await widths('reader')
  await p.reload({waitUntil:'networkidle',timeout:45000})
  await see('[data-yi="toggle:48:fav"].active');await see('[data-yi="toggle:48:done"].active')
  await btn('ask:48:3');await see('#yi-question')
  assert.equal(await p.inputValue('#yi-line-select'),'3')
  await p.fill('#yi-question','剪刀经常找不到怎么办？')
  await click('#yi-ask-form button[type=submit]');await see('#yi-online')
  assert.match(await p.innerText('#yi-reply'),/井渫不食/)
  await widths('ask')
  await btn('online')
  if(local||android){
   await p.waitForFunction(()=>document.querySelector('#yi-online')?.textContent.includes('未连接'))
  }else{
   await see('[data-yi="sendOnline"]');assert.equal(sent.length,0)
   await btn('cancelOnline');await btn('online');await btn('sendOnline')
   await p.waitForFunction(()=>document.getElementById('yi-reply').innerText.includes('模拟在线回复'))
   assert.deepEqual(Object.keys(sent[0]).sort(),['consent','passage','question'])
   assert.match(sent[0].passage,/井渫不食/);assert.equal(sent[0].consent,true)
   assert.match(await p.innerText('#yi-reply'),/<b>没有 HTML<\/b>/)
   await btn('online');await btn('sendOnline')
   await p.waitForFunction(()=>document.querySelector('#yi-online').textContent.includes('保留原解读'))
  }
  await btn('clearAsk');await p.fill('#yi-question','家务应该如何分工？')
  await click('#yi-ask-form button[type=submit]');await see('#yi-online')
  assert.equal(await p.inputValue('#yi-book-select'),'37')
  await btn('alternative:38');assert.equal(await p.inputValue('#yi-book-select'),'38')
  await tab('cast');await btn('toss');await btn('quick');await see('#yi-cast-result')
  await btn('recast');await btn('mode:手动');await btn('add:6');await btn('undo')
  const question='约定执行后怎么办 <img src=x>？'
  await p.fill('#yi-cast-question',question)
  for(const n of [7,8,7,8,7,9])await btn('add:'+n)
  await see('#yi-cast-result')
  assert.match(await p.innerText('#yi-cast-result'),/风火家人[\s\S]*水火既济[\s\S]*上九/)
  await widths('cast')
  await btn('askCast');await see('#yi-online')
  assert.equal(await p.inputValue('#yi-line-select'),'6')
  assert.match(await p.innerText('#yi-reply'),/既济/)
  await click('[data-yi^="plan:ask:"]')
  assert.equal(await p.inputValue('#yi-context'),question)
  await p.fill('#yi-action','试着轮流收餐桌')
  await p.selectOption('#yi-delay','48')
  await click('#yi-plan button[type=submit]');await see('.y-entry[open]')
  assert.equal((await saved())[0].question,question)
  assert.deepEqual((await saved())[0].lines,[7,8,7,8,7,9])
  assert.equal(await p.locator('.y-entry img').count(),0)
  await widths('record')
  if(android){
   await click('[data-yi^="calendar:"]')
   await p.waitForFunction(()=>window.exports.length===1)
   const [x]=await p.evaluate(()=>window.exports)
   assert.equal(x.size,x.bytes);assert.match(x.name,/\.ics$/)
  }else{
   const [d]=await Promise.all([p.waitForEvent('download'),click('[data-yi^="calendar:"]')])
   const body=fs.readFileSync(await d.path(),'utf8')
   assert.match(body,/BEGIN:VALARM/);assert(!body.includes(question))
  }
  await p.evaluate(()=>{const k='buyunju.yi.v4.records',a=JSON.parse(localStorage[k]);a[0].due=Date.now()-100;localStorage[k]=JSON.stringify(a)})
  await click('#hubnav [href="#home"]');await see('#yi-home')
  assert.match(await p.innerText('#yi-home'),/1 项待回访/)
  await click('#yi-home [href="#yi?tab=notes"]');await btn('view:待回访')
  await click('.y-entry > summary');await click('[data-yi^="review:"]')
  await p.selectOption('#yi-feel','还没试');assert.equal(await p.inputValue('#yi-next'),'48')
  await p.selectOption('#yi-feel','有帮助');await p.selectOption('#yi-next','0')
  await p.fill('#yi-note','大家都能找到了');await click('#yi-review button[type=submit]')
  await see('.y-review');assert.equal((await saved())[0].due,0)
  await click('[data-yi^="replay:"]');await see('#yi-cast-result')
  assert.equal(await p.inputValue('#yi-cast-question'),question)
  await tab('house');await see('.y-cells');await widths('house')
  await btn('cell:3');await btn('issue:0')
  await click('[data-yi="plan:house:48:3"]')
  assert.match(await p.inputValue('#yi-reflect'),/提示次数/)
  assert.equal(await p.inputValue('#yi-delay'),'48');await btn('close')
  await btn('space:northNine');await p.fill('#palNorth','0')
  await click('[data-do="applyNorth"]');await click('[data-do="cell:1"]');await click('[data-do="yiPalace:1"]')
  await see('#yi .y-cells .active')
  assert.match(await p.innerText('#yi .y-cells .active'),/坎/)
  await click('[data-yi^="plan:house:"]')
  assert.equal(await p.inputValue('#yi-delay'),'48')
  await click('#yi-plan button[type=submit]');await see('.y-entry[open]')
  assert.equal((await saved()).length,2);assert((await saved())[0].snapshot)
  await click('[data-yi^="report:"]');await see('#popup:open')
  await p.evaluate(()=>backToPlan());await click('#hubnav [href="#home"]')
  await click('#yi-home [href="#yi?tab=notes"]');await see('.y-entry')
  await btn('view:已回访');await click('.y-entry > summary');await see('.y-review')
  await click('[data-yi^="delete:"]');await click('[data-yi^="remove:"]')
  assert.equal((await saved()).length,1)
  assert.deepEqual(errors,[])
  console.log('PASS six workflows, storage, privacy, sizes 320–1366',android?'Android bridge':local?'standalone':'Web')
 }catch(e){
  console.log(p.url(),(await p.innerText('body')).slice(0,420))
  await p.screenshot({path:'tmp/yi40-failure.png'});throw e
 }finally{await ctx.close()}
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{await exercise(b,false);if(!local)await exercise(b,true)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
