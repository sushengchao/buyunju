from pathlib import Path
def modify(name,*pairs):
 p=Path(name)
 s=p.read_text('utf8')
 for a,b in pairs:
  assert a in s,a
  s=s.replace(a,b)
 p.write_text(s,'utf8')
modify('merge/assemble.py',("shell=get('portal.html')","shell=(get('portal.html')+get('dialogs.html'))"),
 ("for name in ['portal.js','portal.css','local.js']:shutil.copyfile(Path('merge')/name,w/name)","""write(w/'portal.css',get('portal.css')+'\\n'+get('theme.css'))
write(w/'portal.js',get('portal.js')+'\\n;'+get('library.js')+'\\n;'+get('native.js'))
write(w/'local.js',get('local.js'))"""))
modify('merge/portal.html',('<button id="connect"','<button id="privacyOpen">数据与隐私</button><button id="connect"'))
modify('merge/portal.css',('.habitat body>dialog,','.habitat body>dialog:not(#finder):not(#privacyInfo),'))
modify('merge/portal.js',("const roomTabs=",'''window.launchSpace=cmd=>{
 if(currentPage==='space')act(cmd)
 else {pending=cmd;location.hash='space'}
}
const roomTabs='''),
 ("if(cmd.startsWith('@')){el(cmd.slice(1)).click();return}\n if(currentPage==='space')act(cmd)\n else {pending=cmd;location.hash='space'}","if(cmd.startsWith('@')){el(cmd.slice(1)).click();return}\n window.launchSpace(cmd)"),
 ("if(!isRoom&&popup.open)popup.close()","""for(const d of document.querySelectorAll('dialog[open]'))if(d!==popup||!isRoom)d.close()
 if(page!=='space')pending=''"""),
 ("else if(currentPage!=='home')location.hash='home'","""else if(currentPage!=='home'){
  const parent={annual:'history',history:'mine',profile:'mine',tarot:'tools',explore:'tools',personality:'explore',quiz:'explore',moon:'tools',chart:'tools',daily:'fortune',birthday:'fortune','sign-picker':'fortune',weather:'tools'}
  location.hash=parent[currentPage]||'home'
 }"""),
 ("const dialog=document.querySelector('dialog[open]')","const dialog=Array.from(document.querySelectorAll('dialog[open]')).pop()"),
 ("if(dialog)dialog.close()","if(dialog){const cancel=new Event('cancel',{cancelable:true});if(dialog.dispatchEvent(cancel))dialog.close()}"),
 ("el('hubdate').textContent=fmt({month:'long',day:'numeric',weekday:'long'})+lunar","el('hubdate').textContent=fmt({month:'long',day:'numeric'})+'  '+fmt({weekday:'long'})+lunar"),
 ("window.refreshHub=()=>",'''window.addEventListener('pageshow',()=>window.refreshHub())
document.addEventListener('visibilitychange',()=>{if(!document.hidden)window.refreshHub()})
window.refreshHub=()=>'''))
modify('web/app.js',("if($('#habitat').hidden)return","if($('#habitat').hidden||document.getElementById('finder')?.open)return"),("卜运居 3.0 ·","卜运居 3.1 ·"))
modify('gpu/server.py',("'http://127.0.0.1:7862','http://localhost:7862'","'http://127.0.0.1:7862','http://localhost:7862',\n                                   'http://127.0.0.1:8096','http://localhost:8096'"))
modify('service/buyunju_start/pom.xml',('<artifactId>h2</artifactId>\n            <scope>test</scope>','<artifactId>h2</artifactId>\n            <scope>runtime</scope>'),('<build>','''<build>
        <resources>
            <resource><directory>src/main/resources</directory></resource>
            <resource>
                <directory>../../web</directory>
                <targetPath>web</targetPath>
                <excludes>
                    <exclude>model/**</exclude>
                    <exclude>assets/coco.js</exclude>
                    <exclude>assets/tf.js</exclude>
                </excludes>
            </resource>
        </resources>'''))
modify('service/buyunju_start/src/test/java/com/sugeladi/buyunju/fortune/DailyFortuneEndpointTest.java',
 ('"/assets/styles.css"','"/assets/star.css"'),('"/assets/app.js"','"/assets/stars.js"'),('"/assets/zodiac-data.js"','"/assets/skydata.js"'),('"/assets/assistant.js"','"/portal.js"'),('"/assets/assistant.css"','"/portal.css"'),
 ('assertTrue(html.contains("id=\\"sign-grid\\""));','''assertTrue(html.contains("id=\\"sign-grid\\""));
        assertTrue(html.contains("id=\\"habitat\\""));
        assertTrue(html.contains("id=\\"finder\\""));
        assertTrue(html.contains("assets/stars.js"));
        assertEquals(HttpStatus.OK, http.getForEntity("/app.js", String.class).getStatusCode());
        assertEquals(HttpStatus.OK, http.getForEntity("/style.css", String.class).getStatusCode());'''))
modify('android/AndroidManifest.xml',('versionCode="17"','versionCode="18"'),('versionName="3.0.0"','versionName="3.1.0"'))
modify('android/build.py',("out=Path(\"output/app\")","out=Path('output/release-3.1')"),("Buyunju-3.0-Android.apk","Buyunju-3.1-Android.apk"))
modify('merge/bundle.py',("out=Path('output/app')","out=Path('output/release-3.1')"))
modify('merge/service.py',("dst=Path('output/buyunju-service')","dst=Path('output/service-3.1')\nPath('output/release-3.1').mkdir(exist_ok=True,parents=True)"),("output/app/卜运居-Web服务版.zip","output/release-3.1/卜运居-Web服务版.zip"))
for name in ['gaussian','room-editor','walk','repaint','fusion']:
 modify('web/'+name+'.js',('!native','(!native||window.BuyunjuFiles)'))
modify('web/walk.js',("(native?'　精细预览':'　保存效果图')","((native&&!window.BuyunjuFiles)?'　精细预览':'　保存效果图')"))

