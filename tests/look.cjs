const {chromium}=require("playwright"),path=require("path"),{pathToFileURL}=require('url');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});try{
for (let [width,height] of [[1440,920],[390,844]]){
const p=await b.newPage({viewport:{width,height}})
p.on('pageerror',e=>console.error(e));p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,180))})
await p.goto(pathToFileURL(path.resolve(process.argv[2]||'web/index.html')).href);await p.waitForLoadState('networkidle')
console.log(await p.locator('body').innerText(),await p.evaluate(()=>[document.body.scrollWidth,document.body.scrollHeight]))
await p.screenshot({path:'tmp/'+width+'.png',fullPage:true})
}}finally{await b.close()}})()
