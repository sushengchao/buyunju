const fs=require("fs")
const esbuild=fs.existsSync('node_modules/esbuild')?require('esbuild'):require('../tmp/tooling/node_modules/esbuild')
const astroWorker=esbuild.buildSync({
 entryPoints:['stars/assets/astro-worker.js'],write:false,bundle:true,format:'iife',target:'es2020',minify:true
}).outputFiles[0].text
esbuild.build({
 entryPoints:['stars/assets/app.js'],outfile:'web/assets/stars.js',bundle:true,format:'iife',target:'es2020',charset:'utf8',minify:true,
 plugins:[{name:'hub',setup(b){
 b.onLoad({filter:/\.js$/},args=>{
 let src=fs.readFileSync(args.path,'utf8')
 if(args.path.endsWith('app.js'))src=src.replace('function renderRoute() {','function renderRoute() {\n    window.routeHub(location.hash);')
 .replace('if (onProfile && session && !profile) loadProfile();','if (onProfile && session && !profile) loadProfile(); window.hubDone();')
 .replace('setupTools({ byId });','window.starState=()=>({signs,zodiacArtUrl,rememberSign:todayView.rememberSign,sign:profile?.zodiacSign||todayView.sign(),zone:todayView.zone(),dailyHash,todayIn,session:!!session,name:profile?.nickname});\nsetupTools({ byId });')
 .replace('return !location.hash || location.hash', 'return location.hash')
 .replace("const headers = { Accept:", "if(await window.localSky(path,signal))return window.skyData(path,body,signal);\n    const headers = { Accept:")
 .replace('await fetch(new URL(`api/v1/${path}`, document.baseURI), {','await window.starRequest(path, {')
 .replace("const storageKey = 'buyunju.session';","const storageKey = 'buyunju.session'+window.cloudKey;")
 .replace("if (!['#history', '#annual'].includes(location.hash) && !location.hash.startsWith('#daily?')) history.replaceState(null, '', '#fortune');","if (location.hash === '#profile') window.scrollTo(0,0);")
 .replace("function openLogin() {","function openLogin() { if(window.isLocalOnly()){window.explainService();return}")
 .replace('function fillProfile(data) {','function fillProfile(data) { window.refreshHub?.();').replace('function errorText(error) {','function errorText(error) { if(error?.offline)return error.message;')
 if(args.path.endsWith('zodiac-data.js'))src=src.replace('new URL(`./zodiac/${code.toLowerCase()}.webp`, import.meta.url).href',"window.starImages?.[code] || './assets/zodiac/'+code.toLowerCase()+'.webp'")
 src=src.replaceAll("new URL(location.pathname, location.origin)","new URL(location.href.split('#')[0])")
 if(args.path.endsWith('moon-poster.js'))src=src.replace("new URL('./celestial-landscape.webp',import.meta.url).href","window.starLandscape||'./assets/celestial-landscape.webp'")
 if(args.path.endsWith('transits.js')){
  // A bundled worker runs on file: and within the Android asset origin.
  const spawn="new Worker(new URL('./astro-worker.js',import.meta.url),{type:'module'})"
  if(!src.includes(spawn))throw Error('Unexpected ephemeris worker entry')
  src=src.replace(spawn,()=>"(()=>{const u=URL.createObjectURL(new Blob(["+JSON.stringify(astroWorker)+"],{type:'text/javascript'}));try{return new Worker(u)}finally{URL.revokeObjectURL(u)}})()")
 }
 if(/(chart-wheel|pair-tools|reminders|transits|spread-reading|romance)\.js$/.test(args.path))src=src.replace(/\b(link|a)\.click\(\)/g,'window.saveLink($1)')
 if(args.path.endsWith('daily.js'))src=src.replace('await navigator.clipboard.writeText(url.href);',`const shared=window.portableShare(url,'星座运势 · '+signs.get(current.sign)+' · '+current.date+' · '+periodLabels.get(current.period));
            await navigator.clipboard.writeText(shared);`).replace("'已复制运势分享链接。'","window.canLink()?'已复制运势分享链接。':'已复制星座和日期。'").replace('input.value = url.href;', "input.value = window.portableShare(url,'星座运势 · '+signs.get(current.sign)+' · '+current.date);").replace("'请复制下方链接。'","'请复制下方内容。'")
 if(args.path.endsWith('pair-tools.js'))src=src.replace('if (navigator.share) return await navigator.share({ title, url: url.href });',`const value=window.portableShare(url,title+' · '+result.comparison.reason+' '+result.comparison.tip);
                    if (navigator.share) return await navigator.share(window.canLink()?{title,url:value}:{text:value});`).replace('writeText(url.href)','writeText(value)').replace('input.value = url.href;',"input.value = window.portableShare(url,title+' · '+result.comparison.tip);").replace("'已复制配对链接。'","'已复制配对内容。'")
 if(args.path.endsWith('pair-tasks.js'))src=src.replace("+ url.href,", "+ window.portableShare(url,'打开卜运居，在星座配对中查看双人任务。'),").replace("'链接包含双方星座、关系和日期。对方打开后会看到同一任务，双方各自记录完成情况。'","'请核对双方星座、关系和日期，双方各自记录完成情况。'")
 return {contents:src,loader:'js'}
 })
 }}]
}).catch(()=>process.exit(1))

