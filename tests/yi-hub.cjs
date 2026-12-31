
const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:1366,height:890}})
 const errors=[]
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 await p.goto(process.argv[2],{waitUntil:'networkidle',timeout:45000})
 p.setDefaultTimeout(6000)
 const names=['首页','星座问答','家居风水','周易卜卦','探索','我的']
 assert.deepEqual(await p.locator('#hubnav a').allTextContents(),names)
 assert.deepEqual(await p.locator('.gate strong').allTextContents(),names.slice(1,4))
 const nav=async id=>{await p.click(`#hubnav [href="#${id}"]`);await p.waitForSelector(`#hubnav [href="#${id}"][aria-current=page]`)}
 for(const width of [320,360,390,428,540,560,600,768,820,821,840,931,960,961,1080,1201,1280,1600]){
  await p.setViewportSize({width,height:844})
  const bad=await p.evaluate(()=>{
   const failures=[]
   for(const el of document.querySelectorAll('#hubnav a,.gate-main,.gate>:last-child,#dayline a,#home-find')){
    const r=el.getBoundingClientRect()
    if(r.right>innerWidth+1||r.left<0||el.scrollWidth>r.width+2||r.height<38)failures.push([el.innerText,el.scrollWidth,r.x,r.width,r.height])
   }
   if(document.documentElement.scrollWidth>innerWidth+1)failures.push('overflow')
   if(innerWidth>820&&document.querySelector('#hubnav').getBoundingClientRect().right>document.querySelector('#openFinder').getBoundingClientRect().left)failures.push('header overlap')
   return failures
  })
  if([320,560,768,821,961,1201].includes(width)||bad.length)await p.screenshot({path:'tmp/yi40-'+width+'.png'})
  assert.deepEqual(bad,[],String(width)+' '+JSON.stringify(bad))
 }
 console.log('PASS 18 viewport widths')
 for(const width of [390,1366]){
  await p.setViewportSize({width,height:844})
  const show=s=>p.waitForSelector(s),click=s=>p.click(s)
  await click('#home-find');await show('#finder:open')
  await p.fill('#toolquery','井九三');await p.press('#toolquery','Enter')
  await show('[data-yi="position:3"].active');assert.match(await p.innerText('#yi'),/井渫不食/)
  await nav('home')
  await click('#home-find');await p.fill('#toolquery','潜龙勿用');await p.press('#toolquery','Enter')
  await show('[data-yi="position:1"].active');assert.match(await p.innerText('#yi'),/潜龙勿用/)
  await nav('home');await click('#gate-ask');await show('#assistant[open] #ai-question')
  await click('#yi-ai-open');await show('#yi-question')
  await nav('home');await click('.cosmic .gate-main');await show('#ask-stars')
  await click('#ask-stars');await show('#assistant[open] #ai-question');await click('#ai-close')
  await nav('home');await click('.dwelling .gate-main');await show('#habitat:visible')
  await nav('home');await click('.divining .gate-main');await show('.y-day')
  await nav('home');await click('.divining a:last-child');await show('#yi-cast-question')
  await nav('tools');await show('#tools:visible');await nav('mine');await show('#personal:visible');await nav('home')
  await click('#landing [data-enter=film]');await show('#popup:open')
  await p.evaluate(()=>backToPlan());await nav('home')
  console.log('PASS navigation, six card targets, search to line',width)
 }
 await p.evaluate(async()=>{await navigator.serviceWorker.ready})
 await p.context().setOffline(true)
 await nav('yi');await p.reload()
 await p.click('#yi [href="#yi?tab=book"]');await p.waitForSelector('[data-book="64"]')
 assert.equal(await p.locator('.y-tile').count(),64)
 assert.deepEqual(errors,[])
 console.log('PASS PWA offline library')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
