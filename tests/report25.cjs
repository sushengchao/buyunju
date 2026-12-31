const {chromium}=require('playwright'),assert=require('node:assert/strict')
const {pathToFileURL}=require('url'),path=require('path')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage()
 await p.goto(pathToFileURL(path.resolve('output/app/栖衡-走拍验证报告.html')).href)
 for(const width of [320,390,1280]){
  await p.setViewportSize({width,height:850})
  const sizes=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,document.querySelectorAll('polyline').length,document.querySelectorAll('tbody tr').length])
  await p.locator('article img').evaluate(img=>img.decode())
  assert.deepEqual(await p.locator('table').evaluateAll(list=>list.map(t=>t.querySelectorAll('tbody tr').length)),[2,4])
  console.log(width,sizes)
  assert.deepEqual(sizes,[width,width,6,6])
  if(width===390)await p.screenshot({path:'tmp/report25.png'})
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
