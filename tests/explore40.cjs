
const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:1366,height:890},reducedMotion:'reduce',serviceWorkers:'block'})
 const errors=[]
 p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 p.setDefaultTimeout(6500)
 await p.goto(process.argv[2],{waitUntil:'networkidle',timeout:45000})
 const click=s=>p.locator(s).first().click(),see=s=>p.waitForSelector(s)
 const active=hash=>see(`#hubnav [aria-current="page"][href="#${hash}"]`)
 const route=async hash=>{await p.evaluate(h=>location.hash=h,hash);await p.waitForFunction(h=>location.hash==='#'+h,hash);await p.waitForTimeout(180)}
 const shot=name=>p.screenshot({path:`tmp/yi40-${name}.png`})
 const clean=async sel=>{
  assert.doesNotMatch(await p.innerText(sel),/星座|星盘|星卡|月相日历|天气测算|周易|卜卦|家居|风水|走拍|三维空间|个人行运|双人合盘|九宫|星元素|火象|土象|风象|水象/)
  assert.equal(await p.locator(sel+' [data-enter], '+sel+' [data-choose-pair], '+sel+' img[src*="zodiac/"]').count(),0)
  const bad=await p.locator(sel+' a[href]').evaluateAll(a=>a.map(l=>l.hash).filter(h=>!['#tools','#spread','#tarot','#tarot-journal','#personality','#birthday-code','#blood-analysis',''].includes(h)))
  assert.deepEqual(bad,[])
 }
 await click('#all-tools');await see('#finder:open')
 for(const v of ['#chart','#yi','palace','#quiz','#personality'])await see(`#found [data-pick="${v}"]`)
 await click('#exitFinder')
 await click('#hubnav a[href="#tools"]');await see('#tools:visible');await active('tools')
 await clean('#tools')
 assert.deepEqual(await p.locator('#tools nav strong').allTextContents(),['塔罗牌阵','塔罗学习','塔罗日记','性格探索','生日密码','血型分析'])
 assert.equal(await p.locator('#tools form, #password-form:visible, #blood-form:visible').count(),0)
 const layout=async width=>{
  const boxes=await p.locator('.explore-grid a').evaluateAll(items=>items.map(a=>{
   const r=a.getBoundingClientRect()
   return {x:Math.round(r.x),y:Math.round(r.y),w:r.width,h:r.height}
  }))
  assert.equal(boxes.length,6)
  assert.equal(new Set(boxes.map(r=>r.x)).size,width>=900?3:2)
  assert.equal(new Set(boxes.map(r=>r.y)).size,width>=900?2:3)
  for(const r of boxes)assert(Math.abs(r.w-boxes[0].w)<1&&Math.abs(r.h-boxes[0].h)<1)
 }
 await layout(1366)
 await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(230);await shot('explore')
 for(const width of [320,360,560,561,820,899,900,960,1051,1440,390]){
  await p.setViewportSize({width,height:844})
  await layout(width)
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+width)
 }
 await shot('mobile-explore')
 for(const width of [390,1366]){
  await p.setViewportSize({width,height:844})
  await click('#tools [href="#birthday-code"]');await see('#password-form');await active('tools')
  assert.equal(await p.title(),'卜运居 · 生日密码')
  assert.equal(await p.locator('#tools:visible,#blood-form:visible').count(),0)
  await p.fill('#password-birth','1999-12-31')
  await click('#password-form button');await see('#password-result')
  assert.equal(await p.innerText('#password-result-title'),'生日密码 8')
  assert.match(await p.innerText('#password-calculation'),/35[\s\S]*8/)
  await shot(width<600?'mobile-birthday-code':'birthday-code')
  await p.fill('#password-birth','2001-03-19')
  assert(await p.isHidden('#password-result'))
  await click('#birthday-code [href="#tools"]');await see('#tools:visible')
  await click('#tools [href="#blood-analysis"]');await see('#blood-form');await active('tools')
  assert.equal(await p.title(),'卜运居 · 血型分析')
  assert.equal(await p.locator('#tools:visible,#password-form:visible').count(),0)
  for(const type of ['A','B','O','AB']){
   await p.selectOption('#blood-type',type)
   assert(await p.isHidden('#blood-result'))
   await click('#blood-form button');await see('#blood-result')
   assert.equal(await p.innerText('#blood-result-title'),type+' 型血')
  }
  await shot(width<600?'mobile-blood-analysis':'blood-analysis')
  await p.goBack();await see('#tools:visible')
 }
 for(const [q,hash] of [['生日密码','birthday-code'],['血型分析','blood-analysis']]){
  await click('#openFinder');await p.fill('#toolquery',q);await p.press('#toolquery','Enter')
  await see('#'+hash+':visible');await active('tools')
  await p.reload({waitUntil:'networkidle',timeout:45000})
  await see('#'+hash+':visible');await active('tools')
  await p.evaluate(()=>backToPlan());await see('#tools:visible')
 }
 await p.setViewportSize({width:390,height:844})
 for(const h of ['tarot','spread','tarot-journal','personality']){
  await click(`#tools [href="#${h}"]`)
  const page=['spread','tarot-journal'].includes(h)?'#tarot-room':'#explore-view'
  await see(page+':visible');await active('tools')
  await p.waitForTimeout(200)
  await clean(page)
  if(h==='personality'){
   await shot('personality')
   await click('#explore-stage .button-primary')
   for(let i=0;i<8;i++){await click('#explore-stage .fun-option');await click('#explore-stage .button-primary')}
   await see('.fun-portrait');await clean(page)
  }
  await click(page+' .sky-heading .text-button');await see('#tools:visible')
 }
 await click('#hubnav [href="#fortune"]')
 await see('#sky-links')
 for(const h of ['chart','moon','transits','synastry','romance','explore','weather','quiz']){
  const a=`#fortune a[href="#${h}"]`
  await see(a)
  if(['chart','explore','quiz','weather'].includes(h)){
   await click(a);await active('fortune')
   if(h==='explore'||h==='quiz'){
    await see('#explore-view:visible')
    assert.equal(await p.locator('#explore-view nav [href="#'+h+'"]').count(),1)
    assert.equal(await p.locator('#explore-view nav [href="#tarot"]').count(),0)
   }
   await p.evaluate(()=>backToPlan());await see('#sky-links')
  }
 }
 await see('#fortune [data-choose-pair]')
 await route('space');await active('space')
 await route('yi?tab=house');await active('yi')
 await route('annual');await active('mine')
 assert.deepEqual(errors,[])
 console.log('PASS Explore and subpages, personality result, global search, six-card grid, two detail pages, routes and back, 12 viewport widths')
 }catch(e){await b.contexts()[0].pages()[0].screenshot({path:'tmp/yi40-explore-error.png'});throw e}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
