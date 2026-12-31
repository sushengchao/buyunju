(()=>{
 let ticket=0,active
 const files=window.BuyunjuFiles
 if(files&&!navigator.share){
  try{Object.defineProperty(navigator,'share',{value:async({title,text,url})=>files.share([title,text,url].filter(Boolean).join('\n'))})}catch{}
 }
 window.saveLink=async link=>{
  if(!files){link.click();return}
  if(active){files.notice('请先完成上一次保存');return}
  const id=++ticket
  try{
   active={id}
   const blob=await (await fetch(link.href)).blob()
   if(!blob.size||blob.size>268435456)throw Error('文件为空或超过 256 MB')
   active.blob=blob
   files.choose(id,link.download,blob.size)
  }catch(e){active=null;files.notice('无法保存，请检查文件大小和设备空间')}
 }
 window.writeDocument=async(id,ready)=>{
  if(active?.id!==id)return
  if(!ready){active=null;return}
  try{
   const {blob}=active
   for(let start=0;start<blob.size;start+=98304){
    const bytes=new Uint8Array(await blob.slice(start,start+98304).arrayBuffer())
    let text=''
    for(let j=0;j<bytes.length;j+=8192)text+=String.fromCharCode(...bytes.subarray(j,j+8192))
    if(!files.chunk(id,btoa(text)))throw Error()
   }
   files.finish(id,true)
  }catch{files.finish(id,false)}
  finally{active=null}
 }
})()
