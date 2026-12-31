const {chromium}=require('playwright'),fs=require('fs')
;(async()=>{
const browser=await chromium.launch({channel:'chrome'}),p=await browser.newPage()
try{
const icon='data:image/svg+xml;base64,'+fs.readFileSync('web/assets/star.svg').toString('base64')
for(const [size,path] of [[512,'web/assets/icon.png'],[192,'web/assets/small.png'],[192,'android/res/drawable/icon.png']]){
 await p.setViewportSize({width:size,height:size})
 await p.setContent('<body style="margin:0;border-radius:23%;display:grid;place-items:center;background:radial-gradient(circle at 50% 35%,#443a73,#161732 80%);height:100%"><img width="76%" src="'+icon+'"></body>')
 await p.screenshot({path})
}
}finally{await browser.close()}
})()
