// Known non-Lambertian signal, deliberately independent of the room video.
const assert=require('node:assert/strict'),{chromium}=require('playwright')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage()
  await p.goto(process.argv[2])
  const stats=await p.evaluate(()=>{
   const dir=a=>[Math.sin(a),0,Math.cos(a)]
   const pairs=Array.from({length:240},(_,i)=>{
    const from=dir(Math.cos(1.2*i)*.9),to=dir(Math.sin(.6*i))
    return {from,to,c:[.5,.35,.2],target:[.08,.045,-.03].map(k=>k*(to[0]-from[0]))}
   })
   const trained=trainRadiance(pairs),flat=trainRadiance(pairs.map(p=>({...p,target:[0,0,0]})))
   const small=trainRadiance(pairs.slice(0,5))
   const grid=gaussianSet()
   pushGaussian(grid,0,0,0,0,0,1,1,1,.2,[.8,.8,.8],[0,0,1],.78)
   fitFootprint(grid,u=>u>=.55?[.1,.1,.1]:[.8,.8,.8],.5,.5,.1,.1)
   const side={v:{seg:{n:100},items:[]},o:{bounds:[.1,.1,.8,.8],kind:'cabinet',pixels:[]}}
   for(let y=10;y<90;y++)for(let x=10;x<(y<50?36:90);x++)side.o.pixels.push(y*100+x)
   const profile=sideProfiles({left:side})
   const narrow=profile(.2),wide=profile(.8)
   return {ratio:trained.best/trained.baseline,signal:trained.active,flat:flat.active,small:small.active,
    sigma:grid.sigma,opacity:grid.opacity[0],narrow,wide}
  })
  console.log(stats)
  assert(stats.signal&&stats.ratio<.15&&!stats.flat&&!stats.small)
  assert(stats.sigma[0]<1&&stats.sigma[1]===1&&stats.opacity<.78)
  assert(stats.narrow[1]<0&&stats.wide[1]>.4)
  console.log('PASS trained view dependence, no-data fallback, footprint fitting and side silhouettes')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
