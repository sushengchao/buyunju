from pathlib import Path
import re
def edit(name,fn):
 p=Path(name)
 s=p.read_text('utf-8')
 p.write_text(fn(s),'utf-8')
for f in Path('web').glob('*.js'):
 if '栖衡' in f.read_text('utf-8'):
  edit(f,lambda s:s.replace('栖衡 2.5 · 试用版','卜运居 3.0 · 栖衡家居工作室').replace('关于栖衡','关于家居工作室').replace('栖衡-', '卜运居-').replace('栖衡 ·','卜运居 ·').replace('栖衡　','卜运居　'))
edit('web/app.js',lambda s:s.replace("function render(){","function render(){\n window.hubTab?.()").replace("document.addEventListener('keydown',e=>{","document.addEventListener('keydown',e=>{\n if($('#habitat').hidden)return"))
edit('web/manifest.webmanifest',lambda s:s.replace('栖衡 · 家居布局助手','卜运居 · 星座与家居').replace('栖衡','卜运居').replace('#205c49','#101327').replace('#f5f6f1','#101327'))
edit('android/AndroidManifest.xml',lambda s:s.replace('"16"','"17"').replace('2.5.0','3.0.0').replace('栖衡','卜运居'))
edit('android/build.py',lambda s:s.replace('Qiheng-2.5-Android.apk','Buyunju-3.0-Android.apk'))
edit('android/MainActivity.java',lambda s:re.sub(r'\(ROOT\+"index.html"\).equals\((web|w).getUrl\(\)\)','localPage()',s)
 .replace('栖衡','卜运居').replace('0xff205c49','0xff101327').replace('private boolean scanning;',Path('merge/Cloud.inc').read_text('utf-8')+'\n  private boolean scanning;')
 .replace('web.addJavascriptInterface(new DepthBridge()', 'web.addJavascriptInterface(new Cloud(),"Buyunju");\n    web.addJavascriptInterface(new DepthBridge()')
 .replace('if("qiheng:camera".equals(url))','if(url.startsWith(ROOT+"index.html#"))return false;\n        if("qiheng:camera".equals(url))')
 .replace('String mime=path.endsWith(".html")','String mime=path.endsWith(".webp")?"image/webp":path.endsWith(".svg")?"image/svg+xml":path.endsWith(".html")'))
edit('merge/portal.js',lambda s:re.sub(r"const plan=.*",r'''const plan=drawPlan(room,{markers:false,view:true}).replace(/(id="|url\\(#)([\\w-]+)/g,'$1hub-$2').replace(/data-[\\w-]+="[^"]*"/g,'').replace('可编辑的房间平面图','当前房间预览')''',s)
 .replace("['#explore','趣味探索'],['#moon','月相日历'],['#chart','本命星盘'],['#weather','天气测算'],",'')
 .replace("['fortune','moon','fortune','moon','film'","['film'")
 .replace("tools.firstElementChild.after(extra)","el('tools-title').textContent='探索工具'\ntools.querySelector('.muted').textContent='星座测算、趣味练习与家居布局。'\ntools.querySelector('.study-links').after(extra)")
 .replace("Object.hasOwn(roomTabs,page)","Object.prototype.hasOwnProperty.call(roomTabs,page)")
 .replace("el('signlist').innerHTML=",'''el('signlist').onclick=e=>{const link=e.target.closest('a');if(link&&!e.ctrlKey&&!e.metaKey)starState().rememberSign(new URLSearchParams(link.hash.split('?')[1]).get('sign'))}
 el('signlist').innerHTML=''')
 .replace("fmt({calendar:'chinese',month:'long',day:'numeric'})",r"""fmt({calendar:'chinese',month:'long',day:'numeric'}).replace(/(\d+)日/,(_,d)=>+d===10?'初十':+d===20?'二十':+d===30?'三十':('初十廿'[Math.floor(+d/10)]+'一二三四五六七八九'[+d%10-1]))""")
 .replace("day:'numeric',weekday:'long'","day:'numeric',weekday:'long'"))
edit('merge/stars.cjs',lambda s:s.replace('signs,zodiacArtUrl,sign:','signs,zodiacArtUrl,rememberSign:todayView.rememberSign,sign:'))
edit('merge/portal.css',lambda s:s.replace('right 41% / 81%','right 36% / 81%').replace('center,64% 17%','center,calc(100% + 50px) 32%').replace('auto 116%','auto 108%').replace('font-size:clamp(20px,6.3vw,30px)','font-size:clamp(19px,5.9vw,30px)').replace('#signlist img{width:68px','#signlist img{mix-blend-mode:screen;width:68px')+"""
#hubbar #assistant-open{flex-direction:row;gap:9px}
#hubbar #assistant-open .ai-orb{width:20px;height:20px}
#moretools button{background:#191e36d9;display:flex;align-items:center;justify-content:center;gap:8px;border-radius:12px;border:1px solid var(--hubline);padding:14px 0;color:#ddd9ff;font-size:14px}
#draft svg{pointer-events:none;background:#f7f5ec;border-radius:10px}
@media(max-width:350px){#landing .lunar{background-position:center,calc(100% + 68px) 32%}#landing .hubbuttons>*{padding:0 10px}}
""")
edit('service/buyunju_start/src/main/resources/application.properties',lambda s:s+'\nspring.datasource.druid.stat-view-servlet.enabled=false\nspring.datasource.druid.web-stat-filter.enabled=false\n')

