
const {chromium}=require('playwright'), assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{
 const p=await b.newPage({viewport:{width:1366,height:880}})
 p.on('pageerror',e=>console.log('PAGE',e.message))
 await p.goto(process.argv[2],{waitUntil:'networkidle'})
 for(const tab of ['home','yi','yi?tab=book&id=48&pos=3','yi?tab=house','yi?tab=cast','yi?tab=ask','yi?tab=notes']){
  await p.evaluate(h=>location.hash=h,tab);await p.waitForTimeout(220)
  console.log(tab,(await p.innerText('body')).slice(0,82),await p.title())
  await p.screenshot({path:'tmp/yi40-'+tab.split('=').at(-1)+'.png'})
 }
 await p.setViewportSize({width:390,height:844})
 for(const tab of ['home','yi','yi?tab=book','yi?tab=house','yi?tab=ask']){
  await p.evaluate(h=>location.hash=h,tab);await p.waitForTimeout(140)
  await p.screenshot({path:'tmp/yi40-mobile-'+tab.split('=').at(-1)+'.png'})
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
