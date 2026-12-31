const {chromium}=require('playwright'), assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:1400,height:930}}),errors=[]
 p.on('pageerror',error=>{console.error(error.stack?.slice(0,350));errors.push(error.message)})
 p.on('response',r=>{if(r.status()>=400&&!r.url().includes('assistant/chat'))console.log(r.status(),r.url().slice(-110))})
 p.setDefaultTimeout(4500)
 await p.goto(process.argv[2],{waitUntil:'load',timeout:30000})
 await p.waitForTimeout(350)
 const shot=async name=>p.screenshot({path:'tmp/'+name+'.png'})
 console.log(await p.title(),await p.evaluate(()=>document.body.innerText.slice(0,170)))
 await shot('desk')
 await p.setViewportSize({width:390,height:844})
 await shot('phone')
 await p.click('#signlist a:first-child')
 await p.waitForTimeout(600)
 console.log((await p.locator('body').innerText()).slice(0,300))
 await shot('day')
 const go=async s=>{await p.evaluate(s=>location.hash=s,s);await p.waitForTimeout(250);console.log(s,await p.title(),await p.evaluate(()=>[document.body.scrollWidth,document.body.innerText.slice(0,68)]))}
 for(const s of ['tools','chart','moon','tarot','quiz','personality','history','annual','profile','mine','fortune','space']){
  await go(s)
  if(['space','mine','tools','fortune'].includes(s))await shot(s)
 }
 await p.click('#tabs [data-do=files]');await p.click('#tabs [data-do=learn]');await p.click('#tabs [data-do=home]')
 for(const cmd of ['film','import','space3']){
  await go('home')
  await p.click('#landing [data-enter='+cmd+']')
  await p.waitForTimeout(550)
  console.log(cmd,(await p.locator('#popup').innerText()).slice(0,56))
  await p.evaluate(()=>window.backToPlan())
 }
 await go('mine')
 await p.click('#assistant-open');await p.waitForTimeout(200)
 console.log('assistant',await p.locator('dialog[open]').count())
 assert.equal(errors.length,0)
 }finally{await b.close()}
})().catch(e=>{console.error(String(e).slice(0,400));process.exitCode=1})
