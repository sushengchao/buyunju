(()=>{
const native=!!window.Buyunju, standalone=native||location.protocol==='file:'||location.hostname==='appassets.androidplatform.net'
const origin=native?Buyunju.origin():''
const publicBase=origin || (!standalone&&!/^(localhost|127\..*|\[::1\]|192\.168\..*|10\..*|172\.(1[6-9]|2\d|3[01])\..*)$/i.test(location.hostname)?location.origin+location.pathname:'')
window.canLink=()=>!!publicBase
window.portableShare=(url,text)=>publicBase?publicBase+url.hash:text
window.cloudKey=origin?'@'+origin:''
window.starRequest=(path,options)=>{
 if(!native)return fetch(new URL('api/v1/'+path,document.baseURI),options)
 return new Promise((resolve,reject)=>{
  const id=++seq, signal=options.signal
  function cancel(){delete pending[id];reject(new DOMException('已取消','AbortError'))}
  if(signal?.aborted)return cancel()
  signal?.addEventListener('abort',cancel,{once:true})
  pending[id]=(status,result)=>{
    delete pending[id];signal?.removeEventListener('abort',cancel)
    if(!status)return reject(Error('连接失败，请检查服务地址'))
    resolve(new Response(status===204?null:result,{status,headers:{'Content-Type':'application/json'}}))
  }
  Buyunju.request(id,path,options.method,options.body||'',options.headers.Authorization||'')
 })
}
let seq=0,check
const pending=Object.create(null)
window.cloudReply=(id,status,body)=>pending[id]?.(status,body)
let local=standalone&&!origin,expiry=0
window.isLocalOnly=()=>local
window.cloudConnected=(force=false)=>{
 if(standalone&&!origin)return Promise.resolve(false)
 if(force||Date.now()>=expiry)check=null
 if(!check){
  expiry=Date.now()+30000
  check=(async()=>{
   const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),5000)
   try{
    const response=await starRequest('assistant/chat',{method:'GET',headers:{Accept:'application/json'},signal:abort.signal,cache:'no-store'})
    local=!(response.ok&&typeof (await response.json()).configured==='boolean')
   }catch{local=true}finally{clearTimeout(timer)}
   return !local
  })()
 }
 return check
}
window.localSky=async()=>!(await cloudConnected())
window.addEventListener('offline',()=>{expiry=0;local=true;window.refreshHub?.()})
window.addEventListener('online',()=>{expiry=0;window.refreshHub?.()})
window.explainService=()=>{
 const dlg=document.getElementById('serviceInfo'),note=document.getElementById('whyService'),go=document.getElementById('goService')
 note.textContent=native?'请连接可用的 HTTPS 服务后再登录。当前连接未建立。':standalone?'独立网页不保存登录信息。请在电脑上启动服务版，通过服务版网址登录。':'暂时无法连接账号服务。请检查网络或确认打开的是服务版页面。'
 go.hidden=standalone&&!native
 go.textContent=native?'设置服务地址':'重新检测'
 go.onclick=async()=>{
  if(native){dlg.close();Buyunju.configure();return}
  go.disabled=true
  if(await cloudConnected(true)){dlg.close();document.getElementById('account-button').click()}
  else note.textContent='仍未连接，请确认已启动服务版。'
  go.disabled=false
 }
 document.getElementById('serviceClose').onclick=()=>dlg.close()
 if(!dlg.open)dlg.showModal()
}
const book=window.skyBook, signs='AQUARIUS PISCES ARIES TAURUS GEMINI CANCER LEO VIRGO LIBRA SCORPIO SAGITTARIUS CAPRICORN'.split(' '),
 names='水瓶 双鱼 白羊 金牛 双子 巨蟹 狮子 处女 天秤 天蝎 射手 摩羯'.split(' ').map(n=>n+'座')
const mod=(v,n)=>(v%n+n)%n,dayTime=86400000,iso=t=>new Date(t).toISOString().slice(0,10)
function fail(message){throw Object.assign(Error(message),{offline:true})}
function result(p){
 let i=signs.indexOf(p.sign)
 if(p.birthDate){
  const [,month,date]=p.birthDate.split('-').map(Number)
  i=mod(month-1-(date<[20,19,21,20,21,21,23,23,23,24,22,22][month-1]?1:0),12)
 }
 if(!signs[i])fail('请先选择星座。')
 const timezone=p.timezone||'Asia/Shanghai',date=p.targetDate||p.date||starState().todayIn(timezone)
 const day=Date.parse(date)/dayTime, zodiacSign=signs[i],base={date,timezone,note:'运势内容供娱乐与自我反思参考。',zodiacSign,zodiacName:names[i]}
 if(!Number.isInteger(day)||iso(day*dayTime)!==date)fail('日期无效，请重新选择。')
 const section=(v,k)=>({summary:v[k],advice:v[k+1]})
 if(['week','month'].includes(p.period)){
  const [y,m]=date.split('-').map(Number),week=p.period==='week',cycle=week?Math.floor((day-4)/7):y*12+m-1
  const start=week?(4+7*cycle)*dayTime:Date.UTC(y,m-1,1),end=week?start+6*dayTime:Date.UTC(y,m,0)
  const row=book[week?'weekly':'monthly'].filter(v=>v[0]===zodiacSign)[mod(cycle,3)]
  return {...base,ruleVersion:'zodiac-period-v1',period:p.period,startDate:iso(start),endDate:iso(end),overall:section(row,1),work:section(row,3),relationships:section(row,5)}
 }
 const row=k=>book.daily[mod(k,book.daily.length)],r=row(day+7*i)
 let seed=BigInt(day*31+i)^25214903917n
 function rand(n){
  let bits,v
  do{seed=(seed*25214903917n+11n)&281474976710655n;bits=Number(seed>>17n);v=bits%n}while(bits-v+n-1>=2147483648)
  return (n&(n-1))===0?Math.floor(n*bits/2147483648):v
 }
 const scores={},pick=s=>{const a=s.split(' ');return a[rand(a.length)]}
 for(const k of ['love','career','finance','relationships','health'])scores[k]=60+rand(37)
 scores.overall=Math.round(Object.values(scores).reduce((a,b)=>a+b)/5)
 const luckySign=names[(i+1+rand(11))%12],highlights={scores,keyword:r[0],favor:r[1],avoid:r[2],luckySign,
 color:pick('雾霾蓝 松石绿 丁香紫 杏仁白 蜜桃粉 琥珀金 橄榄绿 海军蓝 玫瑰红 燕麦色'),number:1+rand(99),
 direction:pick('东 东南 南 西南 西 西北 北 东北'),item:pick('钢笔 帆布包 手表 书签 钥匙扣 耳机 笔记本 马克杯 明信片 小盆栽')}
 const columns=book.columns.map(([id,title,rows],j)=>{
  const [summary,advice]=rows[mod(day+i+j*(1+Math.floor(i/rows.length)),rows.length)]
  return {id,title,summary,advice}
 })
 return {...base,ruleVersion:'zodiac-daily-v2',overall:section(r,3),work:section(row(day*5+i*3),5),relationships:section(row(day*11+i*9),7),highlights,columns}
}
function pair(p){
 const data=book.pairs[p.sign+(p.relation||'LOVE')]
 if(!data)fail('请先选择双方星座。')
 return {...data.base,comparison:data[p.with]||null}
}
window.skyData=(path,body,signal)=>{
 if(signal?.aborted)throw new DOMException('取消','AbortError')
 const [key,query]=path.split('?'),p={...Object.fromEntries(new URLSearchParams(query)),...body}
 if(key==='assistant/chat'){
  if(!body)return {configured:false}
  if(/家具|走拍|布局|户型|摆放|风水/.test(p.question))return {source:'builtin',answer:'打开「家居」里的「导入」，上传房间照片或户型图。先确认门窗和家具位置，再预览调整方案。想对照不同摆法，可以分别保存到空间档案。'}
  const m=p.with&&p.sign?pair(p).comparison:null, r=!m&&p.sign?result(p):null
  const t=r&&(r.columns?.find(c=>c.id===p.topic)||r[p.topic]||r.overall)
  return {source:'builtin',answer:m?[m.reason,m.tip,m.yourAdvice].join('\n'):r?[r.zodiacName+' · '+r.date,t.summary,t.advice].join('\n'):'选择你的星座和想了解的主题，就能查看对应的内置解读。也可以问我怎样调整家具摆放。'}
 }
 if(key==='zodiac/compatibility')return pair(p)
 if(key==='fortunes/calendar'){
  const [y,m]=p.month.split('-').map(Number)
  return Array.from({length:new Date(Date.UTC(y,m,0)).getUTCDate()},(_,i)=>{
   const r=result({...p,date:iso(Date.UTC(y,m-1,i+1))})
   return {date:r.date,keyword:r.highlights.keyword,advice:r.overall.advice,scores:r.highlights.scores}
  })
 }
 if(['zodiac/lookup','fortunes/daily','fortunes/columns','fortunes/period'].includes(key))return result(p)
 fail((key.includes('weather')?'实时天气和在线城市搜索':'账号与云端记录')+'需要连接卜运居服务。'+(native?'请在「我的」中设置服务地址。':'请打开服务版网页。'))
}
})()

