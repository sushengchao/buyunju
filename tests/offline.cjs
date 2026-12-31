const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const ctx=await b.newContext()
  const p=await ctx.newPage()
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(process.argv[2]||'http://127.0.0.1:7862/')
  await p.waitForLoadState('networkidle')
  await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
  await ctx.setOffline(true)
  await p.reload()
  await p.waitForSelector('.hint')
  for(const width of [320,360,390,768,820,1024,1280,1440]){
   await p.setViewportSize({width,height:900})
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   assert(await p.evaluate(()=>document.querySelector('.bar').scrollWidth<=document.querySelector('.workspace').offsetWidth))
  }
  const press=a=>p.locator('[data-do="'+a+'"]:visible').first().click()
  await p.screenshot({path:'output/app/desktop.png',fullPage:true})
  await press('preview')
  await p.screenshot({path:'tmp/preview.png',fullPage:true})
  await press('cancel');await press('save');await press('files');await press('report:0')
  await p.evaluate(()=>window.print=()=>{})
  await press('print')
  await p.emulateMedia({media:'print'})
  assert((await p.locator('.sheet').innerText()).includes('床位'))
  await p.pdf({path:'tmp/print-check.pdf',format:'A4',printBackground:true})
  assert.equal(await p.locator('.sheet').count(),0)
  assert.deepEqual(errors,[])
  console.log('PASS service worker, offline switch, 8 viewport widths, report print')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
