const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),{pathToFileURL}=require('url'),path=require('path')
function fixture(){
 const c=document.createElement('canvas');c.width=920;c.height=610
 const g=c.getContext('2d')
 g.fillStyle='#fffcf5';g.fillRect(0,0,920,610)
 g.lineWidth=14;g.strokeStyle='#303731';g.strokeRect(37,38,846,534)
 const line=(x,y,u,v)=>{g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()}
 line(510,38,510,572)
 g.fillRect(509-8,350,16,112);g.fillRect(172,29,162,18)
 g.lineWidth=2;g.strokeStyle='#515d55'
 for(let j=0;j<3;j++)line(171,33+j*5,335,33+j*5)
 line(510,462,398,462);g.beginPath();g.arc(510,462,112,Math.PI,1.5*Math.PI);g.stroke()
 function furniture(x,y,w,h){
  g.fillStyle='#e1eae2';g.fillRect(x,y,w,h);g.strokeRect(x,y,w,h)
 }
 furniture(72,63,191,244)
 furniture(81,73,77,42);furniture(172,73,79,42)
 line(72,130,263,130)
 furniture(416,372,54,57);line(420,381,465,381)
 furniture(617,75,215,87);line(684,75,684,162);line(757,75,757,162)
 furniture(668,225,119,62)
 return c.toDataURL().split(',')[1]
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:1250,height:980}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='warning'||e.type()==='error')console.log(e.text().slice(0,300))})
 p.setDefaultTimeout(8000)
 await p.goto(process.argv[2]||pathToFileURL(path.resolve('output/app/栖衡-离线网页版.html')).href)
 if(process.argv[2]){
  await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
  await p.context().setOffline(true)
  await p.reload()
 }
 const $=s=>p.locator(s),click=a=>$('[data-do="'+a+'"]:visible').first().click()
 const read=()=>p.evaluate(()=>({items:review.items.map(o=>[o.kind,o.pct,...o.bounds.map(x=>Math.round(x*100))]),zones:review.zones.length,notes:review.notes.map(q=>[q.title,q.direction]),failed:review.failed}))
 const snap=async key=>{assert(await p.evaluate(()=>popup.scrollWidth<=popup.clientWidth+1));await p.screenshot({path:'tmp/check-'+key+'.png'})}
 for(let f of ['room1','room0']){
  const file='tmp/vision/'+f+'.jpg'
  if(!fs.existsSync(file))continue
  await click('pictures');await click('pick');await $('#photo').setInputFiles(file)
  await p.waitForSelector('#revImages',{timeout:65000})
  const result=await read();console.log(f,result)
  await snap(f)
  assert(!result.failed);assert(result.items.some(o=>o[0]==='sofa'));assert(result.items.some(o=>o[0]==='table'))
  if(f==='room1'){
   assert(result.items.some(o=>o[0]==='win'))
   assert(result.items.some(o=>o[0]==='door'))
   assert(result.notes.some(n=>n[1]))
  }
  if(result.notes.some(n=>n[1])){await click('viewMode:both');await snap(f+'pair')}
  await click('close')
 }
 await click('pictures');await click('pick')
 const blank=await p.evaluate(()=>{const c=document.createElement('canvas');return c.toDataURL().split(',')[1]})
 await $('#photo').setInputFiles({name:'blank.png',mimeType:'image/png',buffer:Buffer.from(blank,'base64')})
 await p.waitForSelector('#revImages')
 assert.equal((await read()).items.length,0);assert(await $('[data-do="viewMode:after"]').isDisabled())
 await click('close')
 await click('scanIntro');await click('scan')
 const img=Buffer.from(await p.evaluate(fixture),'base64')
 fs.writeFileSync('tmp/floor.png',img)
 await $('#photo').setInputFiles({name:'test.png',mimeType:'image/png',buffer:img})
 await p.waitForSelector('#revImages')
 const res=await read();console.log('Drawing',res);await snap('drawing')
 assert.equal(res.zones,2)
 for(const k of ['door','win','bed','chair','sofa','table'])assert(res.items.some(o=>o[0]===k),k)
 assert(res.notes.some(n=>n[0].includes('开门')&&n[1]))
 await click('viewMode:both');assert.equal(await $('#revImages canvas').count(),2)
 assert(await p.evaluate(()=>{const [a,b]=document.querySelectorAll('#revImages canvas');return a.toDataURL()!==b.toDataURL()}))
 await snap('pair')
 await p.setViewportSize({width:375,height:850});await snap('pairmobile')
 await click('selMark:0');await $('#changeKind').selectOption('win')
 assert.equal((await read()).items[0][0],'win')
 await $('#changeKind').selectOption(res.items[0][0]);await click('selMark:-1')
 await click('drawMark');const bb=await $('#revImages canvas').boundingBox()
 await p.mouse.move(bb.x+30,bb.y+100);await p.mouse.down();await p.mouse.move(bb.x+60,bb.y+125,{steps:4});await p.mouse.up()
 assert.equal((await read()).items.length,res.items.length+1);await click('dropMark')
 await click('comparePrint');assert.equal(await $('.revPrint').count(),2);await click('returnReview')
 await click('toRooms');await $('#zoneWidth').fill('470');await click('useZone')
 console.log(await p.evaluate(()=>[room.items.length,room.door,room.win]))
 assert.equal(await $('#doors').inputValue(),'1');assert.equal(await $('#wins').inputValue(),'0')
 await click('setRoom');assert.equal(await $('#canvas [data-item]').count(),2)
 const originalY=await p.evaluate(()=>room.items.find(o=>o.type==='chair').y)
 await click('scanIntro');await click('furnished');await click('viewMode:both')
 await p.setViewportSize({width:1250,height:1000})
 await $('#popup').screenshot({path:'output/app/户型原图对比示例.png'})
 await click('toRooms:after');await $('#zoneWidth').fill('470');await click('useZone')
 assert(await p.evaluate(y=>room.items.find(o=>o.type==='chair').y<y,originalY))
 await click('setRoom')
 await click('scanIntro');await click('furnished');await click('comparePrint')
 await p.evaluate(()=>window.print=()=>{})
 await click('print');await p.emulateMedia({media:'print'})
 assert.equal(await $('.sheet .revPrint').count(),2)
 await p.pdf({path:'output/app/户型原图分析示例.pdf',format:'A4',printBackground:true})
 assert(!await p.evaluate(()=>JSON.stringify(localStorage).includes('data:image')))
 assert.deepEqual(errors,[]);console.log('PASS',process.argv[2]?'cached site':'standalone')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
