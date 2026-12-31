const {chromium}=require('playwright'),assert=require('node:assert/strict')
const {pathToFileURL}=require('url'),path=require('path')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage(),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(pathToFileURL(path.resolve('output/app/栖衡-GPU摆位对比.html')).href)
 for(const width of [390,1380]){
  await p.setViewportSize({width,height:844})
  await p.click('#after');assert.equal(await p.locator('input').inputValue(),'0')
  await p.click('#before');assert.equal(await p.locator('input').inputValue(),'100')
  const diff=[]
  for(const name of ['玻璃','镜面','钢','黄铜','原始']){
   await p.getByRole('button',{name,exact:true}).click()
   const res=await p.evaluate(async()=>{
    const img=document.querySelector('#sample');await img.decode()
    const c=document.createElement('canvas'),ctx=c.getContext('2d')
    c.width=128;c.height=72;ctx.drawImage(img,0,0,128,72)
    return {n:img.naturalWidth,width:document.documentElement.scrollWidth,
      sum:ctx.getImageData(50,23,25,21).data.reduce((s,x)=>s+x,0)}
   })
   assert(res.width<=width&&res.n>500)
   diff.push(res.sum)
  }
  assert.equal(new Set(diff).size,5)
  console.log('PASS',width,diff)
 }
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
