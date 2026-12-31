const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:1366,height:910}}),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(process.argv[2])
 p.setDefaultTimeout(7000)
 assert(await p.evaluate(()=>cloudConnected()))
 const diffs=await p.evaluate(async()=>{
  const diffs=[]
  for(const [sign] of starState().signs){
   for (const path of ['daily','period','columns','calendar','pair']){
    let query='?sign='+sign+'&timezone=Asia%2FShanghai&'+(path==='calendar'?'month=2026-08':'date=2026-08-02')+(path==='period'?'&period=week':'')
    const name=path==='pair'?'zodiac/compatibility?sign='+sign+'&relation=FRIEND&with=ARIES':'fortunes/'+path+query
    const local=skyData(name),remote=await (await fetch('api/v1/'+name)).json()
    const compare=(a,b,k='')=>{
     if(a===b || (a==null && b==null))return
     if(typeof a==='object'&&a&&typeof b==='object'&&b)for(let key of Object.keys(b))compare(a[key],b[key],k+'.'+key)
     else diffs.push([name,k,String(a).slice(0,30),String(b).slice(0,30)])
    }
    compare(local,remote)
   }
  }
  return [diffs.length,Array.from(new Map(diffs.map(v=>[v[1],v.slice(2)]))).slice(0,15)]
 })
 console.log('offline/online',JSON.stringify(diffs))
 await p.click('#account-button')
 await p.waitForSelector('#captcha-image:visible')
 console.log('captcha',await p.locator('#captcha-image').evaluate(e=>e.naturalWidth))
 await p.keyboard.press('Escape')
 await p.click('#hubnav [href="#space"]')
 await p.click('#tabs [data-do=files]')
 assert.equal(await p.evaluate(()=>location.hash),'#cases')
 await p.click('#tabs [data-do=home]')
 await p.click('#hubnav [href="#home"]')
 await p.waitForSelector('#landing:visible')
 await p.click('#signlist a:first-child')
 await p.waitForSelector('#period-controls:visible')
 await p.click('[data-period=week]')
 await p.waitForTimeout(400)
 await p.click('[data-period=month]')
 await p.waitForTimeout(400)
 console.log('period',await p.locator('#result-title').innerText())
 await p.click('#assistant-open')
 await p.fill('#ai-question','今天可以做什么？')
 await p.locator('#ai-question').evaluate(e=>e.form.requestSubmit())
 await p.waitForSelector('.ai-answer:visible')
 console.log('assistant',(await p.locator('.ai-answer').last().innerText()).slice(0,35))
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,450));process.exitCode=1})

