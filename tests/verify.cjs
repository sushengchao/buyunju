const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url'),assert=require('node:assert/strict'),fs=require('node:fs');
const engine=require('../web/engine.js')
for(let i=0;i<5;i++){
 const input=engine.template(i),result=engine.autoLayout(input)
 assert(result.items.every(o=>engine.fits(result,o)))
 assert.equal(engine.issues(result).length,0)
 input.items.forEach(x=>x.locked=true)
 assert.deepEqual(engine.autoLayout(input),input)
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{
 for(let w of [1440,390]){
 const p=await b.newPage({viewport:{width:w,height:w===390?844:930},hasTouch:w===390,isMobile:w===390})
 let errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e)});p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,300))})
 const href=process.argv[2]||pathToFileURL(path.resolve('output/app/栖衡-离线网页版.html')).href
 await p.goto(href);await p.waitForLoadState('networkidle');p.setDefaultTimeout(5500)
 const el=t=>p.locator(t),doit=a=>el('[data-do="'+a+'"]:visible').first().click(),count=a=>el(a).count()
 await p.screenshot({path:'tmp/start'+w+'.png'})
 assert.equal(await count('.hint'),3);assert.equal(await count('input[type=file]:visible'),0)
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await doit('preview');await doit('orig');assert.equal(await el('.ring b').innerText(),'76');await doit('after');assert.equal(await el('.ring b').innerText(),'100');await doit('apply')
 await doit('undo');await doit('redo');await doit('undo')
 await doit('issue:0');await el('#popup [data-do^="select:"]').click();await doit('lock');await doit('deselect');await doit('preview');assert.equal(await el('.ring b').innerText(),'90')
 await doit('cancel');await doit('issue:0');assert((await el('#popup').innerText()).includes('已固定'));await doit('close')
 await doit('settings');await el('#rName').fill('测试卧室');await el('#rw').fill('202');await doit('setRoom');assert(await el('#formError').innerText());await el('#rw').fill('520');await doit('setRoom')
 await doit('grid');await el('#north').fill('90');await doit('setNorth');await doit('grid')
 const plant=el('[data-item][aria-label="绿植"]').first()
 await plant.scrollIntoViewIfNeeded()
 const bb=await plant.boundingBox(),old=await plant.getAttribute('transform')
 const x=bb.x+bb.width/2,y=bb.y+bb.height/2
 if(w<500){
 const c=await p.context().newCDPSession(p)
 for(const [type,dy] of [['touchStart',0],['touchMove',14],['touchMove',21],['touchEnd',21]])await c.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:y+dy}]})
 }else{await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x,y+33,{steps:8});await p.mouse.up()}
 await p.waitForSelector('#fx');assert.notEqual(await plant.getAttribute('transform'),old)
 await doit('done');await doit('save');await doit('files');await doit('feedback:0');await el('#feel').selectOption('0');await el('#notes').fill('更舒服');await doit('record:0');await doit('report:0')
 assert((await el('#reportbody').innerText()).includes('测试卧室'));await doit('close')
 await doit('learn');await doit('topic:3');await doit('close');await doit('home')
 await p.reload();await p.waitForLoadState('networkidle');assert.equal(await el('h1').innerText(),'测试卧室')
 await doit('new');await doit('kind:4');await doit('create');await doit('setRoom');await doit('add');await doit('put:desk');await doit('rotate');await doit('done')
 await doit('import');await doit('plan');await el('#photo').setInputFiles('tmp/start390.png').catch(()=>el('#photo').setInputFiles('tmp/start1440.png'))
 await p.waitForSelector('#canvas image');await doit('layers');await doit('clearBg')
 await doit('import');await doit('pick');await el('#photo').setInputFiles('tmp/start1440.png')
 await p.waitForFunction(()=>document.querySelector('dialog h2')?.innerText==='房间照片分析'||document.querySelector('dialog h2')?.innerText==='照片已载入',null,{timeout:65000})
 console.log('AI outcome',await el('dialog').innerText());assert.equal(await el('dialog h2').innerText(),'房间照片分析')
 await doit('close');assert.deepEqual(errors,[]);console.log('PASS',w,href)
 await p.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
