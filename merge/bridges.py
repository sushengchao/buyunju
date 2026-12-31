from pathlib import Path
import re
p=Path('android/MainActivity.java')
s=p.read_text('utf8').replace('  private WebView web;','  private WebView web;\n'+Path('merge/Documents.inc').read_text('utf8'))
s=s.replace('    web.addJavascriptInterface(new DepthBridge()', '    web.addJavascriptInterface(documents,"BuyunjuFiles");\n    web.addJavascriptInterface(new DepthBridge()').replace('    if(request==14){','    if(request==18){documents.picked(result==RESULT_OK&&data!=null?data.getData():null);return;}\n    if(request==14){').replace('onDestroy(){DepthScan.clear();','onDestroy(){documents.dispose();DepthScan.clear();')
p.write_text(s,'utf8')
for name in ['gaussian','room-editor','walk','repaint','fusion']:
 p=Path('web/'+name+'.js')
 s=re.sub(r'\b(a|link)\.click\(\)',r'window.saveLink(\1)',p.read_text('utf8'))
 p.write_text(s,'utf8')
p=Path('merge/stars.cjs')
s=p.read_text('utf8').replace(' return {contents:src',r''' if(/(chart-wheel|pair-tools|reminders)\.js$/.test(args.path))src=src.replace(/\b(link|a)\.click\(\)/g,'window.saveLink($1)')
 if(args.path.endsWith('daily.js'))src=src.replace('await navigator.clipboard.writeText(url.href);',\`const shared=window.portableShare(url,'星座运势 · '+signs.get(current.sign)+' · '+current.date+' · '+periodLabels.get(current.period));
            await navigator.clipboard.writeText(shared);\`).replace("'已复制运势分享链接。'","window.canLink()?'已复制运势分享链接。':'已复制星座和日期。'").replace('input.value = url.href;', "input.value = window.portableShare(url,'星座运势 · '+signs.get(current.sign)+' · '+current.date);").replace("'请复制下方链接。'","'请复制下方内容。'")
 if(args.path.endsWith('pair-tools.js'))src=src.replace('if (navigator.share) return await navigator.share({ title, url: url.href });',\`const value=window.portableShare(url,title+' · '+result.comparison.reason+' '+result.comparison.tip);
                    if (navigator.share) return await navigator.share(window.canLink()?{title,url:value}:{text:value});\`).replace('writeText(url.href)','writeText(value)').replace('input.value = url.href;',"input.value = window.portableShare(url,title+' · '+result.comparison.tip);").replace("'已复制配对链接。'","'已复制配对内容。'")
 if(args.path.endsWith('pair-tasks.js'))src=src.replace("+ url.href,", "+ window.portableShare(url,'打开卜运居，在星座配对中查看双人任务。'),").replace("'链接包含双方星座、关系和日期。对方打开后会看到同一任务，双方各自记录完成情况。'","'请核对双方星座、关系和日期，双方各自记录完成情况。'")
 return {contents:src'''.replace('\\'+chr(96),chr(96)))
p.write_text(s,'utf8')
p=Path('merge/local.js')
s=p.read_text('utf8').replace('window.cloudKey=',r'''const publicBase=origin || (!standalone&&!/^(localhost|127\..*|\[::1\]|192\.168\..*|10\..*|172\.(1[6-9]|2\d|3[01])\..*)$/i.test(location.hostname)?location.origin+location.pathname:'')
window.canLink=()=>!!publicBase
window.portableShare=(url,text)=>publicBase?publicBase+url.hash:text
window.cloudKey=''')
p.write_text(s,'utf8')

