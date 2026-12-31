// Original top-down SVG furniture. The plan and report share the same drawing code.
const rect=(x,y,w,h,fill,rx=3,line='none',stroke=1)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${line}" stroke-width="${stroke}"/>`
const circle=(x,y,r,c,s='none',w=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${s}" stroke-width="${w}"/>`
const line=(d,c='#82664f',w=1,other='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${other}/>`
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const label=(x,y,t,size=12,color='#43504b')=>`<text x="${x}" y="${y}" fill="${color}" font-family="Arial, sans-serif" font-size="${size}" text-anchor="middle">${t}</text>`
function plant(x,y,scale){
 return `<g transform="translate(${x} ${y}) scale(${scale})">`+circle(0,0,17,'#a18d6b','#fff7dc',3)+repeat(13,i=>`<g transform="rotate(${i*137}) scale(${1.12-i*.042})"><path d="M0 1Q-16 -10 -2 -25Q11 -14 0 1" fill="${['#446945','#648355','#97a469','#597a4e'][i%4]}" stroke="#547447" stroke-width=".7"/>${line('M0 0L-2 -22','#c0c98b',.7)}</g>`)+'</g>'
}
function art(o){
 let w=o.w,h=o.h,X=w/2,Y=h/2
 let wood='url(#oak)',tan='#b7936b',ivory='#fffaf0',seam='#b4b09a'
 function pillow(x,y,a,b,ang=0,c=ivory){return `<g transform="rotate(${ang} ${x+a/2} ${y+b/2})">`+rect(x,y,a,b,c,7,'#b5af98')+rect(x+3,y+3,a-6,b-6,'none',5,'#ded7c7',.8)+'</g>'}
 const chair=(x,y,w,h)=>rect(x,y,w,h,'#b5bdaa',9,'#7b8874')+rect(x+4,y+5,w-8,h-11,'#ccd3bd',8,'#a1ad97')+rect(x-1,y+h-10,w+2,13,'#97a68e',6,'#6d856d')
 const book=(x,y,c,angle)=>`<g transform="translate(${x} ${y}) rotate(${angle})">`+rect(0,0,17,23,c,1,'#a88a63')+line('M3 1V22M6 6H14','#fff6dc',1)+'</g>'
 let shape=''
 switch(o.type){
 case 'bed':
 shape=rect(0,0,160,210,wood,5,tan,2)+rect(4,9,152,198,'#fdf8ec',6,'#cec1aa')+rect(0,0,160,10,'#bc956d',3,'#907351')+
 pillow(13,16,61,38,-4)+pillow(85,15,62,38,3)+pillow(28,40,39,26,7,'#bfac8e')+pillow(93,39,39,26,-7,'#bdab8c')+
 rect(3,65,154,143,'url(#linen)',7,'#8c9f8b')+rect(2,62,156,22,'#dbe0cf',5,'#a1af9c')+
 line('M11 70Q43 76 82 71T150 70M14 98Q15 140 12 186M145 100Q151 134 145 189','#f2f0dc',1.3)+
 `<g transform="rotate(-3 80 170)">`+rect(-2,155,164,40,'#e9ddc0',2,'#b9b29a')+repeat(8,i=>line('M0 '+(158+4*i)+'h160','#d1bb99',1))+repeat(36,i=>line('M'+i*4.5+' 195v5','#ede6d3',2))+'</g>'
 return '<g transform="scale('+w/160+' '+h/210+')">'+shape+'</g>'
 case 'desk':
 shape=chair(37,53,46,44)+rect(0,0,120,60,wood,4,tan,2)+rect(34,12,52,7,'#5a5e59',2)+rect(51,18,18,5,'#979990',2)+rect(38,34,43,15,'#eeede5',2,'#a89b88')+repeat(3,i=>line('M41 '+(37+i*4)+'h36','#b7b4ac',1.7,'stroke-dasharray="3 1"'))+rect(86,35,7,11,'#f4f1e6',3,'#baac91')+book(8,27,'#97a894',-7)+plant(103,14,.46)
 return '<g transform="scale('+w/120+' '+h/100+')">'+shape+'</g>'
 case 'plant':return plant(X,Y,Math.min(w,h)/55)
 case 'night':return rect(0,0,w,h,wood,4,tan)+rect(4,4,w-8,h-8,'none',2,tan)+circle(X,Y+2,14,'#b39870')+circle(X,Y,14,'#fff2d1','#c2a46c')+circle(X,Y,8,'#fff9e6','#e8cd96')
 case 'mirror':return rect(0,0,w,h,'#b7cece',4,'#967451',2)+line('M4 4h'+(w-8),'#f5fcfd',3)+line('M10 12l5 -6m0 6l5 -6','#fff',2)
 case 'cabinet':case 'shelf':
 return rect(0,0,w,h,wood,2,'#ac8d68',2)+repeat(4,i=>rect(i*w/4+2,2,w/4-4,h-5,'none',1,tan)+line('M'+(i*w/4+w/8-5)+' '+(h-8)+'h10','#856342',2.5))
 case 'chair':return chair(0,0,w,h-2)
 case 'sofa':return rect(0,0,w,h,'#91a58e',13,'#637b65',2)+repeat(3,i=>pillow(13+i*(w-26)/3,18,(w-27)/3,h-20,0,'#d3dac6'))+rect(7,3,w-14,17,'#abbda7',8)+pillow(18,17,29,29,12)+pillow(w-49,19,30,30,-20,'#cc996a')
 case 'bench':return rect(0,0,w,h,wood,5,tan)+rect(4,3,w-8,h-6,'#c8cdb8',5,seam)
 default:return rect(0,0,w,h,wood,12,tan)+book(16,14,'#738c73',-7)+plant(w-26,Y,.55)
 }
}
function furniture(o,sel=false,ghost=false,num=0,view=false){
 const a=box(o),x=a.x+a.w/2,y=a.y+a.h/2
 return `<g ${ghost||view?'':'data-item="'+o.id+'" tabindex="0" role="button" aria-label="'+catalog[o.type][0]+'"'} transform="translate(${a.x} ${a.y})">`+
 (ghost?rect(0,0,a.w,a.h,'#bd6f3f26',3,'#ce754d',2).replace('<rect','<rect stroke-dasharray="6 4"'):
 `<g transform="translate(${a.w/2} ${a.h/2}) rotate(${o.r*90}) translate(${-o.w/2} ${-o.h/2})" filter="url(#shadow)">${art(o)}</g>`)+
 (sel?rect(-3,-3,a.w+6,a.h+6,'#137e6117',4,'#1a755d',2.5)+[0,a.w].map(q=>[0,a.h].map(z=>circle(q,z,4,'white','#1d765b',2)).join('')).join(''):'')+
 (num?circle(a.w-6,13,12,'#ac5b35','#fff9ec',2)+label(a.w-6,17,num,12,'white'):'')+
 (o.locked?rect(1,1,21,22,'#274e42',5)+rect(6,10,11,9,'#fff',2)+line('M8 10v-3a3.5 3.5 0 0 1 7 0v3','white',2):'')+'</g>'
}
function opening(r,[s,a,b],door){
 const side=['translate('+a+' 0)','translate('+r.w+' '+a+') rotate(90)','translate('+(a+b)+' '+r.h+') rotate(180)','translate(0 '+(a+b)+') rotate(-90)'][s]
 return '<g transform="'+side+'">'+rect(0,-7,b,14,'#faf8ee',0)+(door?line('M'+b+' 0V'+b,'#957b57',4)+line('M0 0A'+b+' '+b+' 0 0 0 '+b+' '+b,'#9f895e',1.4,'stroke-dasharray="5 3"'):rect(0,-5,b,10,'#d6e6e4',0,'#709894',1.7)+line('M0 0h'+b+'M'+b/2+' -5v10','#709894',1.5))+'</g>'
}
function drawPlan(r,{selected='',markers=true,grid=false,nineMode=false,old=null,bg='',view=false}={}){
 const {w,h}=r,m=49,F=issues(r)
 const bed=r.items.find(o=>o.type==='bed'),sofa=r.items.find(o=>o.type==='sofa')
 const rug=bed||sofa
 const base=`<defs>
 <filter id="shadow" x="-35%" y="-35%" width="170%" height="180%"><feDropShadow dx="1.6" dy="3" stdDeviation="2.2" flood-color="#493922" flood-opacity=".23"/></filter>
 <pattern id="oak" width="65" height="20" patternUnits="userSpaceOnUse"><rect width="65" height="20" fill="#dbbd94"/><path d="M0 3Q15 6 65 3M0 11Q30 8 65 11M0 17H65" fill="none" stroke="#c7a376" stroke-width=".85"/></pattern>
 <pattern id="floor" width="210" height="52" patternUnits="userSpaceOnUse"><rect width="210" height="52" fill="#f2e8d6"/><path d="M0 0H210M0 26H210M45 0V26M150 26V52" stroke="#e0d1b9" stroke-width="1.5"/><path d="M8 12q40 5 151 0M63 41h132" stroke="#ebdfca" fill="none"/></pattern>
 <linearGradient id="linen" x2="1" y2=".2"><stop stop-color="#91a994"/><stop offset=".45" stop-color="#bccab3"/><stop offset="1" stop-color="#91a893"/></linearGradient>
 <clipPath id="inRoom"><rect width="${w}" height="${h}"/></clipPath></defs>`
 const d='#9eaa9f'
 const dims=line('M0 -18v-12 M0 -24H'+w+' M'+w+' -18v-12 M-18 0h-12M-24 0V'+h+'M-18 '+h+'h-12',d,1.2)+rect(w/2-38,-34,76,19,'#f9f9f4')+label(w/2,-20,(w/100).toFixed(2)+' m',13)+`<g transform="translate(-24 ${h/2}) rotate(-90)">${rect(-38,-9,76,19,'#f9f9f4')+label(0,5,(h/100).toFixed(2)+' m',13)}</g>`
 let carpet=''
 if(rug){let a=box(rug),x=a.x-30,y=a.y+50
 carpet=rect(x,y,a.w+60,a.h-8,'#d9cdb8',5,'#c8bba8')+rect(x+7,y+7,a.w+46,a.h-22,'none',3,'#f5ecdc',2)+rect(x+12,y+12,a.w+36,a.h-32,'none',3,'#f5ecdc',1)+repeat(22,i=>line('M'+(x+3+i*(a.w+54)/21)+' '+(y+a.h-8)+'v5','#cebfa8',2))}
 let overlay=''
 if(grid){
  const dir=['北','东北','东','东南','南','西南','西','西北']
  overlay='<g pointer-events="none" transform="translate('+w/2+' '+h/2+') rotate('+r.north+')">'+repeat(8,i=>`<g transform="rotate(${i*45})">${line('M0 0V-'+(w+h),'#417c65',1.6,'stroke-dasharray="6 4" transform="rotate(22.5)"')}<g transform="translate(0 -${Math.min(w,h)*.34}) rotate(${-i*45-r.north})">${circle(0,0,19,'#214f42e8')+label(0,4,dir[i],13,'white')}</g></g>`)+circle(0,0,10,'#f1dfb2','#234e43',2)+'</g>'
 }
 const items=r.items.map(o=>furniture(o,o.id===selected,false,0,view)).join('')
 if(nineMode)overlay=nineArt(r)
 return `<svg id="roomsvg" viewBox="-${m} -${m-4} ${w+2*m} ${h+2*m-24}" xmlns="http://www.w3.org/2000/svg" aria-label="可编辑的房间平面图">${base+dims}`+
 rect(0,0,w,h,'url(#floor)',1,'#444f48',12)+
 '<g clip-path="url(#inRoom)">'+(bg?'<image href="'+bg+'" width="'+w+'" height="'+h+'" opacity=".66" preserveAspectRatio="none"/>':carpet)+'</g>'+
 opening(r,r.door,true)+opening(r,r.win,false)+
 (old?old.items.map(o=>{let neo=r.items.find(v=>o.id===v.id);return neo&&JSON.stringify(neo)!==JSON.stringify(o)?furniture(o,false,true):''}).join(''):'')+
 items+'<g clip-path="url(#inRoom)">'+overlay+'</g>'+arrows(old,r)+numberedOverlay(r,selected,markers&&!nineMode,view)+'</svg>'
}
