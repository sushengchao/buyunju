const stagePrice=s=>s.price?'¥'+s.low+'–'+s.price:'¥0'
const currentStage=v=>v.stages?.[v.choice]
function stageMove(v,s){
 if(!s.to)return '原位保留'
 const dx=s.dx>0?'向右':'向左',dy=s.dy<0?'并向远处':s.dy>0?'并向近处':''
 const length=moveLength(v,s)
 return markName(s.obj)+dx+dy+'试移'+(length?' · '+metres(v,length):' · 图宽的 '+Math.round(Math.abs(s.dx)*100)+'%')
}
function stageSummary(v,s){
 return '<div class="schemeSummary"><div class="spread"><b>'+stageMove(v,s)+'</b><strong>'+stagePrice(s)+'</strong></div><p>'+s.reason+'</p>'+
 (s.shop?'<small>添置建议　'+s.shop+'，按估价上限计入预算。</small>':'')+'</div>'
}
function stageState(v){
 return v.running|| (v.base?.ready?'AI 已补全背景':v.base?.failed?'补图未完成，显示快速预览':v.depth?'深度估算已完成':'本机预览')
}
function stagePanel(v){
 const s=currentStage(v)
 if(!v.items.length)return ''
 const meter=btn('ruler',ico('ScanLine',16)+'空间估测','button pale')
 if(!s)return '<div class="spread">'+meter+'<small>'+stageState(v)+'</small></div>'
 return '<div class="stageBar">'+v.stages.map((t,i)=>t.price>v.budget?'':btn('stage:'+i,'<b>'+t.title+'</b><small>'+stagePrice(t)+'</small>',v.choice===i?'selected':'')).join('')+'</div>'+
  stageSummary(v,s)+'<div class="stageTools">'+btn('gallery',ico('Layers',16)+'对比方案与预算','button green')+meter+'</div>'+
  '<div class="stageFoot" role="status">'+(v.running?'<span class="stageSpin"></span>':'')+stageState(v)+
  (v.depth?' · '+(v.scale?'已校准比例':'距离未校准'):v.depthFailed?' · 本次测距不可用':'')+'</div>'
}
function stageGallery(v){
 const cards=v.stages.map((s,i)=>s.price>v.budget?'':'<article class="'+(i===v.choice?'chosen':'')+'"><div class="spread"><h3>'+s.title+'</h3><small>'+(i===v.choice?'当前方案':s.price?'低预算':'零成本')+'</small></div><div data-stage="'+i+'"></div>'+stageSummary(v,s)+btn('stage:'+i,i===v.choice?'查看当前方案':'选择这个方案','button full '+(i===v.choice?'green':'pale'))+'</article>').join('')
 wideModal('实景方案对比','<div class="spread"><small>添置上限 · 按估价上限筛选</small><b>¥'+v.budget+'</b></div>'+
  '<div class="chips">'+[0,60,100,200].map(k=>btn('stageBudget:'+k,k?'¥'+k:'零成本','choice '+(v.budget===k?'on':''))).join('')+'</div>'+
  '<div class="stageFoot">'+stageState(v)+' · 费用仅含建议添置的物品</div><div id="schemeGrid">'+cards+'</div>'+
  '<p class="sm">'+measureDetail(v)+' 回到单套方案可导出选中效果与预算。</p>'+btn('returnReview','返回照片','button full'))
 popup.classList.add('compareDialog')
 for(const node of popup.querySelectorAll('[data-stage]'))node.append(renderStage(v,v.stages[+node.dataset.stage]))
}
function stageAction(a,arg,v){
 if(measureAction(a,arg,v))return true
 switch(a){
 case 'gallery':stageGallery(v);break
 case 'stageBudget':v.budget=Number(arg);if(currentStage(v).price>v.budget)v.choice=0;stageGallery(v);break
 case 'stage':v.choice=Number(arg);v.mode='after';v.selected=-1;v.drawing=false;renderReview();break
 default:return false
 }
 return true
}
function stageReport(v){
 const s=currentStage(v)
 const image=(c,title)=>'<div class="stay"><h3>'+title+'</h3><img class="revPrint" src="'+c.toDataURL('image/jpeg',.92)+'" alt="'+title+'"></div>'
 const selected=image(renderStage(v,s),'调整后 · '+s.title)+stageSummary(v,s)
 const readings=v.depth?v.items.map(o=>{const info=measureInfo(v,o);return '<div class="reportLine"><b>'+markName(o)+'</b><span>深度 '+metres(v,info.z)+'　投影宽 '+metres(v,info.width)+'</span></div>'}).join(''):''
 const choices=v.stages.filter(t=>t!==s&&t.price<=v.budget)
 wideModal('导出所选方案','<div id="reportbody"><h2>卜运居 · 房间实景试摆</h2>'+image(v.source,'原始照片')+selected+
 '<p class="sm">'+stageState(v)+' · '+reviewHint(v)+'</p>'+
 (choices.length?'<h3>其他方案</h3>'+choices.map(t=>'<div class="reportLine"><b>'+t.title+'</b><span>'+stageMove(v,t)+'　'+stagePrice(t)+'</span></div>').join(''):'')+
 '<div class="stay">'+(readings?'<h3>空间估测</h3>'+readings:'')+'<p>'+measureDetail(v)+'</p></div></div>'+
 btn('print','打印 / 保存为 PDF','button green full')+btn('returnReview','返回分析','button full'))
}
