const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 for(const android of [true,false]){
 const p=await b.newPage({viewport:{width:android?390:1366,height:android?844:940},hasTouch:android,isMobile:android})
 const errors=[]
 p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 p.setDefaultTimeout(6500)
 if(android){
  await p.addInitScript(()=>{
   Object.defineProperty(navigator,'share',{value:undefined,configurable:true});window.Buyunju={origin:()=>''}
   window.saved=[]
   window.BuyunjuFiles={notice:msg=>{throw Error(msg)},share:t=>window.shared=t,choose:(id,name,size)=>{window.pendingSave={id,name,size,actual:0};window.writeDocument(id,true)},chunk:(id,data)=>{pendingSave.actual+=atob(data).length;return true},finish:(id,ok)=>{if(ok)saved.push({...pendingSave})}}
  })
  await p.route('**/*',async r=>{
   const url=new URL(r.request().url())
   if(url.hostname!=='appassets.androidplatform.net')return r.abort()
   const file='web'+url.pathname
   if(!fs.existsSync(file))return r.fulfill({status:404})
   return r.fulfill({path:file})
  })
 }
 await p.goto(android?'https://appassets.androidplatform.net/index.html':process.argv[2])
 const go=async s=>{await p.evaluate(s=>location.hash=s,s);await p.waitForTimeout(260);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+s)}
 const click=s=>p.locator(s).first().click()
 const form=s=>p.locator(s).evaluate(f=>f.requestSubmit())
 const see=s=>p.waitForSelector(s)
 await click('#openFinder')
 assert.equal(await p.locator('#found [data-pick]').count(),39)
 await p.fill('#toolquery','九宫')
 await p.press('#toolquery','Enter')
 await see('#popup:open')
 await p.evaluate(()=>backToPlan())
 await click('#openFinder')
 await click('[data-pick="#birthday"]')
 await p.fill('#birthday-input','1992-04-12')
 await click('#birthday-submit')
 await see('#birthday-result')
 assert.match(await p.innerText('#birthday-sign'),/白羊/)
 await click('#birthday-daily')
 await see('#compatibility-list article')
 await p.selectOption('#compatibility-other','PISCES')
 await click('#compatibility-submit')
 await see('#compatibility-comparison-result article')
 await click('#pair-poster')
 if(android)await click('#pair-share')
 await p.waitForTimeout(200)
 if(android)assert(!(await p.evaluate(()=>!window.shared||window.shared.includes('appassets'))))
 console.log('pair',android)
 await go('tools')
 assert.equal(await p.locator('#tools .explore-grid a').count(),6)
 assert.equal(await p.locator('#tools form').count(),0)
 await click('#tools [href="#birthday-code"]');await see('#password-form')
 await p.fill('#password-birth','2000-01-01');await form('#password-form');await see('#password-result')
 assert.equal(await p.innerText('#password-result-title'),'生日密码 4')
 await p.evaluate(()=>backToPlan());await see('#tools:visible')
 await click('#tools [href="#blood-analysis"]');await see('#blood-form')
 await p.selectOption('#blood-type',{index:1});await form('#blood-form');await see('#blood-result')
 assert.equal(await p.innerText('#blood-result-title'),'A 型血')
 await p.evaluate(()=>backToPlan());await see('#tools:visible')
 await go('chart')
 await p.fill('#chart-date','1995-10-05');await p.fill('#chart-time','13:20')
 await p.selectOption('#chart-place',{index:3})
 await click('#chart-calc')
 await see('#chart-map svg')
 await click('#chart-export')
 await go('moon')
 const month=await p.inputValue('#moon-month')
 await click('#moon-next')
 assert.notEqual(await p.inputValue('#moon-month'),month)
 await click('#moon-today')
 await go('explore')
 await click('.fun-pick')
 await p.getByRole('button',{name:/☆ 收藏/}).first().click()
 for(const h of ['quiz','personality','tarot']){
  await go(h)
  await click('#explore-stage .button-primary')
  if(h!=='tarot')await click('#explore-stage .fun-option')
  console.log('exercise',h)
 }
 for(const [route,target] of [['romance','#romance'],['transits','#transits'],['synastry','#synastry'],['spread','#spread-stage'],['tarot-journal','#spread-stage']]){
  await click('#openFinder')
  await click('[data-pick="#'+route+'"]')
  await see(target)
  const group=route==='spread'||route==='tarot-journal'?'#tools':'#fortune'
  await p.waitForFunction(group=>document.querySelector('#hubnav [aria-current="page"]')?.hash===group,group)
  if(route==='spread')await see('#spread-stage .spread-type')
  if(route==='tarot-journal')await p.waitForFunction(()=>document.querySelector('#spread-stage').innerText.trim().length>0)
  if(route==='romance'){
   await click('#romance-sample')
   await click('#poster-check:visible, #poster-zoom:visible')
   await see('#poster-preview[open]')
   await p.waitForFunction(()=>document.querySelector('#poster-full').naturalWidth>0)
   await click('#preview-close')
  }
  if(route==='transits')await p.waitForFunction(()=>{const t=document.querySelector('#transit-events').innerText;return t.length>20&&!t.includes('计算失败')&&!t.includes('正在计算')},null,{timeout:20000})
  if(route==='synastry')await see('#synastry .orbit-person')
  assert.equal(await p.evaluate(()=>location.hash),'#'+route)
  console.log('merged',route)
 }
 await click('#music-expand');await see('#music-player');await click('#music-next');await click('#music-close')
 await click('#reminder-open');await see('#reminders')
 await p.locator('#reminder-list input[type=checkbox]').first().check()
 await click('#reminder-export')
 await p.waitForTimeout(250)
 await p.evaluate(()=>document.querySelector('dialog[open]')?.close())
 await go('mine')
 await click('#privacyOpen');await click('#privacyDone')
 for(const cmd of ['pictures','scanIntro','ideas','liveReport','spin','film','space3']){
  await click('#openFinder');await click('[data-pick="'+cmd+'"]')
  await see('#popup:open')
  if(cmd==='space3'){
   await click('#popup [data-do=glb]')
   await p.waitForTimeout(700)
  }
  await p.evaluate(()=>backToPlan())
 }
 if(android){
  const data=await p.evaluate(()=>saved)
  console.log('exports',data)
  assert(data.every(r=>r.size===r.actual))
  for(const t of ['.glb','.png','.svg','.ics'])assert(data.some(r=>r.name.endsWith(t)),t)
 }
 assert.deepEqual(errors,[])
 console.log('PASS',android?'simulated Android':'desktop')
 await p.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,630));process.exitCode=1})


