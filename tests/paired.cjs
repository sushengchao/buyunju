const https=require('https'),fs=require('fs'),assert=require('node:assert/strict')
module.exports=async function mock(p){
 const qr=fs.readFileSync(0,'utf8')
 let cert,key
 const replies=new Map()
 await p.exposeFunction('gpuTestSend',async(id,action,data)=>{
  if(action==='pair'){
   const parts=data.split('|')
   assert.equal(parts[1],'127.0.0.1')
   cert='-----BEGIN CERTIFICATE-----\n'+parts[2]+'\n-----END CERTIFICATE-----'
   key=parts[3];data=''
  }
  const body=Buffer.from(data,'base64')
  const bytes=await new Promise((resolve,reject)=>{
   const req=https.request('https://127.0.0.1:7864/qiheng/'+action,{ca:cert,method:'POST',
    headers:{'Content-Length':body.length,'Content-Type':'application/octet-stream','Authorization':'Bearer '+key}},r=>{
     let out=[]
     assert.equal(r.statusCode,200)
     r.on('data',chunk=>out.push(chunk));r.on('end',()=>resolve(Buffer.concat(out)))
    })
   req.on('error',reject);req.end(body)
  })
  if(action==='pair')key=JSON.parse(bytes).session
  replies.set(id,bytes)
  console.log(action,body.length,bytes.length)
 })
 await p.route('https://appassets.androidplatform.net/station/*',async route=>{
  const id=Number(route.request().url().split('/').pop())
  await route.fulfill({body:replies.get(id),contentType:'application/octet-stream'})
  replies.delete(id)
 })
 await p.addInitScript(image=>{
  let data,action
  const post=(id,op,body)=>window.gpuTestSend(id,op,body).then(()=>window.stationReply(id,true))
  window.QihengStation={
   pair(id,code){post(id,'pair',code)},
   begin(id,op){action=op;data=[];return true},
   chunk(id,chunk){data.push(chunk);return true},
   submit(id){post(id,action,data.join(''))},
   disconnect(){}
  }
  navigator.mediaDevices.getUserMedia=async()=>{
   const img=new Image();img.src='data:image/png;base64,'+image;await img.decode()
   const c=document.createElement('canvas');c.width=c.height=720
   const paint=()=>c.getContext('2d').drawImage(img,0,0,720,720)
   const stream=c.captureStream(10)
   const timer=setInterval(()=>{if(!stream.active)clearInterval(timer);else paint()},100)
   return stream
  }
 },qr)
}
