// TUM RGB-D long_office_household RGB clips 0..8, 5..13, 35..42 s
const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await browser.newPage({viewport:{width:390,height:844}}),errors=[]
 p.on('pageerror',e=>{console.log(e);errors.push(e.message)})
 p.on('console',m=>{if(['warning','error'].includes(m.type())&&!m.text().includes('WebGL'))console.log(m.text().slice(0,2200))})
 await p.goto(process.argv[2])
 async function take(n){
  await p.evaluate(()=>act('filmPick'))
  await p.locator('#movieFile').setInputFiles('tmp/vision/tum-'+n+'.webm')
  await p.waitForFunction(()=>!sweep,null,{timeout:240000})
  console.log(n,await p.evaluate(()=>[lastTour?.model.route,lastTour?.coverage.walls,lastTour?.coverage.faces,lastTour?.coverage.ground, document.querySelector('#gapChange')?.textContent, popup.innerText.slice(0,120)]))
 }
 await p.evaluate(()=>act('film'))
 if(process.env.TUM_LONG){
  await take('long')
  assert(await p.evaluate(()=>lastTour?.model.route.kept>=10&&lastTour.shots.at(-1).time>19&&lastTour.shots.some(v=>v.bridged)))
  const info=await p.evaluate(()=>({links:lastTour.model.route.links,coverage:lastTour.model.coverage,objects:lastTour.model.rooms[0].r.items.length}))
  console.log('PASS longer RGB clip',info)
  assert.deepEqual(errors,[])
  return
 }
 await take('a')
 assert(await p.evaluate(()=>!!lastTour))
 await p.evaluate(()=>{window.originalTour=lastTour;workshop.model.rooms[0].r.items[0].locked=true;act('gaps3')})
 const start=async()=>{await p.locator('#gapStart').click();await p.locator('#rescan').waitFor()}
 await start()
 await take('b')
 assert(await p.evaluate(()=>lastTour.prior&&lastTour.shots.length>originalTour.shots.length))
 await p.locator('#gapUndo').click()
 assert(await p.evaluate(()=>lastTour.model===originalTour.model&&workshop.model.rooms[0].r.items[0].locked))
 await start();await take('c')
 assert(await p.evaluate(()=>lastTour.model===originalTour.model&&document.querySelector('#gapChange').textContent.includes('保留')))
 await start();await p.locator('#suppCancel').click()
 assert(await p.evaluate(()=>workshop.model.rooms[0].r.items[0].locked))
 assert.deepEqual(errors,[])
 console.log('PASS real indoor split, merge, undo, unrelated clip rejected')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
