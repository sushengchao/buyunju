const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await browser.newPage()
 await p.goto(process.argv[2])
 const data=await p.evaluate(async()=>{
  const obj=makeObj('sofa'),n=192,pixels=[]
  for(let y=54;y<138;y++)for(let x=54;x<138;x++)pixels.push(y*n+x)
  function view(color,eye,bearing){
   const source=makeCanvas(240,180),ctx=source.getContext('2d')
   ctx.fillStyle=color;ctx.fillRect(0,0,240,180)
   const o={kind:'sofa',pct:92,pixels,bounds:[54,54,84,84].map(x=>x/n),bearing,modelId:obj.id}
   return {source,eye,viewAngle:bearing,items:[o],videoFrame:true,scale:1,fov:68,
    seg:{n,labels:new Uint8Array(n*n).fill(23)},depth:{width:n,height:n,data:new Float32Array(n*n).fill(2)}}
  }
  const a=view('#dd3030',[300,500],0),b=view('#2356bb',[300,100],180),c=view('#259423',[100,300],90)
  obj.finish=sampleFinish(a,a.items[0])
  const get=(...views)=>bestScans(views,[{o:obj}]).get(obj.id)
  const scan=get(a,b,c),mesh=buildScanPart(obj,scan)
  const rgb=mat=>{
   const m=mat.map.image
   return [...m.getContext('2d').getImageData(m.width/2,m.height/2,1,1).data].slice(0,3)
  }
  const b2=view('#2356bb',[300,100],180),b3=view('#259423',[320,100],185)
  b2.items[0].pixels=pixels.filter(i=>Math.abs(i%n-96)>10||Math.abs((i/n|0)-96)>10)
  b3.items[0].pct=64
  const scan2=get(a,b2,b3),back=rearSurface(obj,scan2.rear,false,scan2)
  const tex=back.map.image,at=tex.getContext('2d')
  const missing=rgb(back),original=[...at.getImageData(tex.width*.22,tex.height*.5,1,1).data].slice(0,3)
  const rough=back.roughnessMap.image,field=triangleFinish(back)
  const levels=new Set(field.packed.filter((_,k)=>k%4===1))
  if(!back.bumpMap||!rough||levels.size<2||!Number.isFinite(observedBackZ(scan2,.5,.5,80)))throw Error('relief or depth lost')
  const set=(v,scale,off)=>{v.features={points:Array.from({length:12},(_,i)=>{
   const u=(i%4)*.18+.16,t=(i%3)*.23+.15
   return {u:(54+84*(u*scale+off))/192,t:(54+84*t)/192,values:new Int8Array(64).fill(i*9)}
  })}}
  set(b2,.73,.15);set(b3,1,0)
  const placement=alignRear({v:b2,o:b2.items[0]},{v:b3,o:b3.items[0]})
  if(!placement||Math.abs(placement[0]-.15)>.01||Math.abs(placement[2]-.73)>.01)throw Error('reverse texture registration failed')
  const guide=headingGuide({frames:[0,60,120,180,240,300].map(previewYaw=>({previewYaw,fov:78}))})
  if(guide.done!==36)throw Error('heading wraparound')
  const r={w:600,h:600},full=captureMesh(a,r,new Set()),moved=captureMesh(a,r,new Set([obj.id]))
  const glb=await new THREE.GLTFExporter().parseAsync(mesh,{binary:true})
  const unobserved=get(a,{...b,eye:a.eye})
  const fallback=buildScanPart(obj,unobserved)
  let refused=false
  const flat=[a,b,c].map(v=>({...v,features:videoFeatures(v.source)}))
  try{positionVideo(flat)}catch(e){refused=e.message==='tracking'}
  const obs=(v,y)=>({v,o:v.items[0],bearing:v.viewAngle,x:300,y})
  const same=videoIdentity(obs(a,335),obs(view('#d73230',[300,100],180),265))
  const wrong=videoIdentity(obs(a,335),obs(b,265))
  const point=i=>({u:.4+.025*i,t:.5,values:new Int8Array(64).fill(i*18)})
  const detail={points:Array.from({length:7},(_,i)=>point(i))}
  const left=obs({...a,features:detail},335),right=obs({...a,features:detail,items:[{...a.items[0],kind:'chair'}]},335)
  const groups=[left,right].map(main=>({main,views:[main]}))
  mergeVideoGroups(groups)
  const split=view('#aa3212',[300,500],0)
  const base=split.items[0],part=p=>p%n>98&&p%n<130&&p/n>76&&p/n<126
  split.items=[{...base,kind:'chair',pixels:pixels.filter(p=>!part(p))},
   {...base,bounds:[99,76,31,50].map(x=>x/n),pixels:pixels.filter(part)}]
  uniteSeating(split)
  if(split.items.length!==1||split.items[0].pixels.length!==pixels.length)throw Error('fragment left behind')
  return {missing,original,front:rgb(mesh.material[0]),back:rgb(mesh.material[1]),side:rgb(mesh.material[3]),
   reverse:mesh.userData,estimated:fallback.userData,groups:groups.length,same,wrong,refused,
   finite:Object.values(mesh.geometry.attributes).every(a=>a.array.every(Number.isFinite)),
   glb:new DataView(glb).getUint32(0,true),masked:moved.geometry.index.count/full.geometry.index.count}
 })
 console.log(data)
 assert.deepEqual(data.front,[221,48,48]);assert.deepEqual(data.back,[35,86,187]);assert.deepEqual(data.side,[37,148,35])
 assert.deepEqual(data.missing,[37,148,35]);assert.deepEqual(data.original,[35,86,187])
 assert.equal(data.reverse.observedSides,1);assert.match(data.estimated.back,/估算/)
 assert(data.same&&!data.wrong&&data.refused&&data.finite)
 assert(data.masked<.8&&data.masked>.6);assert.equal(data.groups,1);assert.equal(data.glb,0x46546c67)
 console.log('PASS observed and inferred surfaces, masks, merge, GLB and tracking loss')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
