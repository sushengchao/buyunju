from pathlib import Path
def change(path,fn):
 p=Path(path)
 p.write_text(fn(p.read_text('utf8')),'utf8')
change('service/buyunju_service/src/main/java/com/sugeladi/buyunju/filter/CostFilter.java',lambda _:Path('merge/policy.java.in').read_text('utf8'))
change('merge/stars.cjs',lambda s:s.replace(" .replace('function fillProfile",''' .replace("if (!['#history', '#annual'].includes(location.hash) && !location.hash.startsWith('#daily?')) history.replaceState(null, '', '#fortune');","if (location.hash === '#profile') window.scrollTo(0,0);")
 .replace("function openLogin() {","function openLogin() { if(window.isLocalOnly()){window.explainService();return}")
 .replace('function fillProfile'''))
change('merge/dialogs.html',lambda s:s+'''<dialog id="serviceInfo" aria-labelledby="serviceTitle">
 <div class="finderbox">
  <div class="found-head"><h2 id="serviceTitle">连接卜运居服务</h2><button type="button" id="serviceClose" aria-label="关闭服务说明">×</button></div>
  <div class="policyText"><p id="whyService"></p>
  <p>继续使用访客模式也能查看运势、保存本机日记、分析房间和编辑三维布局。</p>
  <button type="button" id="goService">重新检测</button></div>
 </div>
</dialog>''')
change('merge/portal.css',lambda s:s.replace(':not(#finder):not(#privacyInfo)',':not(#finder):not(#privacyInfo):not(#serviceInfo)'))
change('merge/theme.css',lambda s:s.replace('#finder,#privacyInfo{','#finder,#privacyInfo,#serviceInfo{').replace('#finder::backdrop,#privacyInfo::backdrop','#finder::backdrop,#privacyInfo::backdrop,#serviceInfo::backdrop').replace('.found-head #exitFinder,','.found-head #serviceClose,.found-head #exitFinder,').replace('#personal #privacyOpen,#clearTools{','#personal #privacyOpen,#clearTools,#goService{')+'''
#profilecard img{border-radius:50%;mix-blend-mode:screen}
#serviceInfo button{color:#eee9ff}
#serviceInfo .policyText{padding-bottom:15px}
#hubbar .header-actions #assistant-open{width:auto!important;min-width:max-content;flex:none;margin-right:4px}
@media(max-width:370px){#hubbar .header-actions button{min-width:28px}#hubbar #assistant-open{margin-right:0}}
@media(max-width:335px){#hubbar #assistant-open .ai-orb{display:none}}
''')
change('merge/local.js',lambda s:s[:s.index('window.cloudConnected=')]+'''let local=standalone&&!origin,expiry=0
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
'''+s[s.index('const book='):])
change('merge/portal.js',lambda s:s.replace("if(cmd.startsWith('@'))","if(cmd.startsWith('@'))").replace("el('connect').onclick=()=>Buyunju.configure()","el('connect').onclick=()=>Buyunju.configure()").replace("el('hubnav').innerHTML=",'''document.addEventListener('click',e=>{
 if(e.target.closest('#account-button')&&!starState().session&&isLocalOnly()){e.preventDefault();e.stopImmediatePropagation();explainService()}
},true)
el('hubnav').innerHTML='''))
change('merge/sw.js',lambda s:s[:s.index("self.addEventListener('install'")]+'''self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(cache=>cache.addAll(urls.map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(v=>v.startsWith('qiheng-v')&&v!==version).map(v=>caches.delete(v)))).then(()=>self.clients.claim())))
const staticPages=new Set(urls.map(path=>new URL(path,self.registration.scope).href))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET')return
 const url=new URL(req.url)
 if(url.origin!==location.origin||url.pathname.includes('/api/'))return
 if(req.mode==='navigate')url.search=''
 if(!staticPages.has(url.href))return
 event.respondWith(caches.open(version).then(cache=>cache.match(url.href)).then(hit=>hit||fetch(req)))
})
''')
change('merge/assemble.py',lambda s:s.replace("for f in sorted(w.rglob('*')):","v.update(sw.encode('utf8'))\nfor f in sorted(w.rglob('*')):").replace("if f.suffix in ['.html','.js','.css','.webmanifest'] and f.name!='sw.js':","if f.is_file() and f.name not in ('tf.js','coco.js','sw.js') and 'model' not in f.parts:"))
change('android/build.py',lambda s:s.replace("store=build/'trial.p12'","""official=os.environ.get('BUYUNJU_KEYSTORE')
store=Path(official) if official else build/'trial.p12'
if official and (not store.is_file() or not os.environ.get('BUYUNJU_KEY_PASSWORD') or not os.environ.get('BUYUNJU_KEY_ALIAS')):
 raise RuntimeError('Provide the release PKCS12 file, key alias and password in the signing environment')""").replace("os.environ['QIHENG_SIGN_PASS']=passfile.read_text()\napk=", """os.environ['QIHENG_SIGN_PASS']=os.environ['BUYUNJU_KEY_PASSWORD'] if official else passfile.read_text()
apk=""").replace("run(jdk/'java','-cp',str(build)+os.pathsep+str(tool/'apksig.jar'),'Sign',store,build/'base.apk',apk)","run(jdk/'java','-cp',str(build)+os.pathsep+str(tool/'apksig.jar'),'Sign',store,build/'base.apk',apk,os.environ['BUYUNJU_KEY_ALIAS'] if official else 'trial')"))
change('android/Sign.java',lambda s:s.replace('"trial"', 'args[3]'))
change('merge/使用说明.txt',lambda s:s.replace('3.0','3.1').replace('解压整个目录，使用 Java 8 运行 start.cmd。','解压整个目录，使用 Java 8 运行 start.cmd，Linux 可执行 sh start.sh。'))
change('merge/service.py',lambda s:s.replace(" (dst/'start.cmd').write_text",''' (dst/'start.sh').write_bytes(b'#!/bin/sh\\nset -eu\\ncd "$(dirname "$0")"\\nexec java -Dfile.encoding=UTF-8 -cp "classes:lib/*" com.sugeladi.buyunju.LocalLauncher\\n')
 (dst/'start.cmd').write_text''').replace("'create-account.cmd','使用说明.txt'","'create-account.cmd','start.sh','使用说明.txt'"))

