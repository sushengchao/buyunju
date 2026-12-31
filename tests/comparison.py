"""Bundle the unmodified browser captures into an offline comparison."""
from pathlib import Path
import json
from base64 import b64encode
root = Path(__file__).resolve().parents[1] / 'output/app'
def image(name):
    return 'data:image/png;base64,'+b64encode((root/(name+'.png')).read_bytes()).decode()
html = """<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>栖衡 · 沙发旋转前后</title>
<style>
*{box-sizing:border-box}body{background:#f6f6f0;margin:0;color:#173e31;font:15px/1.7 system-ui,sans-serif}
main{max-width:1140px;padding:26px 4vw 48px;margin:auto}small{letter-spacing:.13em;color:#537462}
h1{font-size:clamp(23px,4vw,34px);margin:6px 0 0}p{color:#486558;margin:8px 0 16px}
figure{position:relative;overflow:hidden;border-radius:16px;margin:0;--split:48%;touch-action:pan-y;cursor:ew-resize}
img{width:100%;display:block}#a{position:absolute;inset:0;clip-path:inset(0 calc(100% - var(--split)) 0 0)}
#bar{position:absolute;left:var(--split);height:100%;top:0;width:2px;background:white}
#bar:before{content:'↔';font-size:20px;position:absolute;top:50%;left:1px;transform:translate(-50%,-50%);display:grid;place-items:center;width:37px;height:37px;border-radius:50%;background:white;box-shadow:0 1px 10px #0003}
section{display:flex;align-items:center;gap:12px;margin:12px 0 24px}input{flex:1;min-width:40px;accent-color:#1b5842}
button{background:white;color:#21513f;font:inherit;border:1px solid #b6c7bc;border-radius:20px;padding:5px 13px;cursor:pointer}
article{background:white;border:1px solid #e3e6df;border-radius:16px;padding:16px}article p{margin-bottom:0;font-size:14px}
.guide{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;margin-top:22px}
.guide img{max-width:356px;margin:16px auto 0;border:1px solid #e0e9e3;border-radius:14px}
.guide strong{font-size:18px}.guide p{font-size:15px}
@media(max-width:700px){.guide{grid-template-columns:1fr}section{gap:6px}button{font-size:14px;padding:6px 10px}}
nav{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 16px}nav button[aria-pressed=true]{background:#205846;color:white}#sample{border-radius:16px}
</style><main>
<small>栖衡 2.5　 /　合成客厅走拍测试</small>
<h1>沙发向右转 15°，从原机位看变化</h1>
<p>拖动分隔线比较两张画面。留意左侧墙面、靠垫花纹和右侧茶几的遮挡。</p>
<figure><img src="AFTER_IMG" alt="右转后"><img id="a" src="BEFORE_IMG" alt="原摆位"><div id="bar"></div></figure>
<section><button id="before">看原摆位</button><input type="range" min="0" max="100" value="48" aria-label="原摆位所占比例"><button id="after">看调整后</button></section>
<article><strong>本机 GPU 训练记录</strong><img src="REPORT_IMG" alt="GPU 训练结果"><p>桌面 GPU 在 5 个机位上训练，按多视角误差细分高斯点。画面叠加了三角网格光线追踪的光照修正，停稳预览最多两次反弹，精细渲染最多四次反弹。五件家具中有四件采用精修。右侧单椅的有效视角不足，保留原模型。网络把另一件座椅归为沙发，类别与真实物件可能有偏差。截图取自开启实拍融合的同一观察位置，包含深度重投影和 AI 补图。墙面接缝、靠垫纹理拉伸和家具边缘缺口仍可见。</p></article>
<h2>同一张茶几，切换五种表面</h2>
<p>以下是同机位的 GPU 预览截图。试试切换镜面和玻璃，观察窗帘的倒影和透过桌面看到的支腿。这里手动指定了材质，家具外形使用估算模型。桌腿透过玻璃的边缘仍有局部断裂，椅背和地板存在模糊、纹理拉伸。</p>
<nav aria-label="茶几材质"></nav><img id="sample" alt="茶几材质对照">
<div class="guide">
<article><strong>走拍时看取景方向</strong><p>橙色圆弧代表还没扫到的方向。保持手机水平，沿空地慢走，转身时留住上一帧的一部分。圆弧扫满后，家具后面仍可能被挡住。</p><img src="LIVE_IMG" alt="模拟手机摄像头的实时方向提示"></article>
<article><strong>建模后检查家具背面</strong><p>选择「补拍建议」，对齐参考画面，保留 2 至 3 秒重叠，再慢慢绕到侧后方。橙点标记目标，虚线不代表可以通行。贴墙处可以留给系统估算。</p><img src="GAP_IMG" alt="合成走拍后提示补拍沙发反向视角"></article>
</div>
<p>以上演示使用合成客厅视频和模拟手机界面。单独测试公开室内走拍视频时，两段重叠素材的定位机位从 4 个增加到 12 个。另一次连续走拍测试在 20 秒内保留了 13 个机位，覆盖方向约 142°。未拍到的细节和真实材料参数仍有不确定性。</p>
</main><script>
const materials=MATERIAL_IMGS
for(const [name,src] of Object.entries(materials)){
 const b=document.createElement('button');b.textContent=name;document.querySelector('nav').append(b)
 b.onclick=()=>{
  document.querySelector('#sample').src=src
  for(const q of document.querySelectorAll('nav button'))q.setAttribute('aria-pressed',String(q===b))
 }
 if(name==='玻璃')b.click()
}
const f=document.querySelector('figure'),r=document.querySelector('input')
function set(t){r.value=t;f.style.setProperty('--split',r.value+'%')}
r.oninput=()=>set(r.value)
document.querySelector('#before').onclick=()=>set(100)
document.querySelector('#after').onclick=()=>set(0)
function move(e){set((e.clientX-f.getBoundingClientRect().left)/f.clientWidth*100)}
f.onpointerdown=e=>{f.setPointerCapture(e.pointerId);move(e)}
f.onpointermove=e=>{if(f.hasPointerCapture(e.pointerId))move(e)}
</script></html>"""
(root/'栖衡-GPU摆位对比.html').write_text(html.replace('MATERIAL_IMGS',json.dumps({k:image('材质试摆-'+k) for k in ['原始','玻璃','镜面','钢','黄铜']},ensure_ascii=False)).replace('AFTER_IMG',image('GPU调整后')).replace('BEFORE_IMG',image('GPU调整前')).replace('REPORT_IMG',image('本机GPU训练')).replace('LIVE_IMG',image('手机走拍方向提示')).replace('GAP_IMG',image('手机补拍指引')),encoding='utf8')

