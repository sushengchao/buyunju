"""Aggregate local evaluations. Do not embed source images or precomputed depth."""
from pathlib import Path
import numpy as np
import json,base64,cv2
root=Path('tmp/vision/evaluation')
read=lambda p:json.loads(Path(p).read_text(encoding='utf8'))
a=read('tmp/mono24.json')
b=read('tmp/pose24.json')
scenes=read('tmp/home25.json')
ref=np.loadtxt(root/'uw.pose')[:241:10,4:7]
errors=[]
for i in range(25):
 w,h,raw=read(root/f'predicted-{i}.bin')
 d=cv2.resize(np.frombuffer(base64.b64decode(raw),np.float32).reshape(h,w),(640,480))
 z=np.fromfile(root/f'uw-{i*10:05d}-depth.bin',np.uint16).reshape(480,640)/10000
 use=(z>.2)&(z<10)&np.isfinite(d)&(d>0)
 errors.append(np.abs(z[use]-d[use]))
e=np.concatenate(errors)
print('Depth MAE, median, pixels:',e.mean(),np.median(e),len(e))
rows=''
lines=[ref]
for name,t in [('仅彩色视频',a),('彩色与深度',b)]:
 for j,mode in enumerate(['平面','六自由度']):
  m=t['report'][j]
  assert m['frames']==25
  rows+=f'<tr><td>{name}</td><td>{mode}</td><td>{m["translation"]*100:.1f} cm</td><td>{m["angle"]:.1f}°</td><td>{m["last"]["meters"]*100:.1f} cm</td></tr>'
 lines.append(np.array([v['xyz'] for v in t['result'][1]]))
def chart(index):
 colors=['#233e3d','#b8662e','#168972']
 svg='<svg viewBox="0 0 350 202" role="img" aria-label="相对起点的位置分量，单位为厘米">'
 values=np.array(lines)[:,:,index]*100
 lo,hi=np.floor(values.min()/10)*10,np.ceil(values.max()/10)*10
 y=lambda val:176-(val-lo)*155/max(10,hi-lo)
 for tick in (hi,(hi+lo)/2,lo):
  svg+=f'<path stroke="#dce4df" d="M37 {y(tick)} h300"/><text x="0" y="{y(tick)+4}">{tick:g}</text>'
 for i,v in enumerate(values):
  points=' '.join(f'{38+12.4*j:.1f},{y(val):.1f}' for j,val in enumerate(v))
  dash='stroke-dasharray="5 4"' if i==0 else ''
  svg+=f'<polyline points="{points}" stroke="{colors[i]}" fill="none" stroke-width="2.5" {dash}/>'
 return svg+'<text x="37" y="196">起点</text><text x="285" y="196">第 25 帧</text></svg>'
labels={'shelf':'书架','table':'茶几','mirror':'穿衣镜','cabinet':'衣柜','chair':'单椅','plant':'绿植'}
cases=''
for key,title in [('home','客厅 · living_room_0006'),('bed','卧室 · bedroom_0001')]:
 s=scenes[key];q=s['route']
 names='、'.join(labels.get(o,o) for o in s['items']) or '无'
 cases+=f'<article><b>{title}</b><h3>{q["kept"]} / {q["selected"]} 帧 · {s["coverage"]}°</h3>自动生成的可编辑对象有{names}。'
 cases+=('衣柜、茶几等是应用的通用类别，实际可能为其他柜架和边桌。镜面标签未经人工核实。' if key=='home' else '书架被画面边缘截断。跨帧匹配支持保留此家具，真实宽度和背面仍需补拍。')
 if s.get('edited'):cases+='已验证单独移动一件家具并撤销。'
 cases+='</article>'
real=read("tmp/render25.json")
instances=read("tmp/instance25.json")
accepted=sum(len(v["accepted"]) for v in instances)
detected=sum(len(v["detections"]) for v in instances)
neural=''
for key,label in [('home','客厅'),('bed','卧室')]:
 s=real[key]
 assert s['network']==scenes[key]['network'] and s['render']['active']
 net=s['network']
 neural+=f"<tr><td>{label}</td><td>#{net['held']}</td><td>{net['training']}</td><td>{net['validation']}</td><td>{(1-net['colorRatio'])*100:.1f}%</td><td>{s['render']['points']:,}</td></tr>"
mapData=base64.b64encode(Path("output/app/模拟双房间走拍.png").read_bytes()).decode()
out=f"""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>栖衡 2.5 · 室内走拍验证</title>
<style>*{{box-sizing:border-box}}body{{max-width:1000px;margin:auto;padding:5vw 4vw;color:#233e3d;background:#f7f8f4;font:16px/1.75 system-ui,sans-serif}}
header{{padding:4%;border-radius:20px;background:#153c37;color:#f1f7ea}}h1{{font-size:clamp(25px,4vw,40px);line-height:1.32;margin:12px 0}}h2{{margin:38px 0 8px;font-size:22px}}h3{{margin:4px 0;font-size:23px}}small,footer{{font-size:14px}}a{{color:#146653}}.row{{display:grid;grid-template-columns:1fr 1fr;gap:14px}}article{{padding:20px;background:white;border-radius:14px}}table{{border-collapse:collapse;width:100%;text-align:left;font-size:14px}}td,th{{padding:10px 3px;border-bottom:1px solid #d2dfd8}}tr:nth-child(odd) td{{background:#e4efe8}}svg{{font-size:12px;display:block;width:100%;fill:#50665e}}footer{{border-top:1px solid #ccd6cc;margin-top:30px;padding:16px 0}}@media(max-width:660px){{.row{{grid-template-columns:1fr}}td,th{{font-size:12px}}}}@media print{{article,table{{break-inside:avoid}}}}</style>
<header><small>栖衡　 /　 2.5　 ·　 研发验证</small><h1>走拍后，机位和家具还原得怎么样？</h1>
两段真实住宅短片能生成可编辑的局部场景。双房间拼接已通过模拟测试，尚未完成真机验收。另一段有参考轨迹的室内序列显示，普通彩色视频仍有明显尺度偏差。现阶段适合试摆和规划补拍，装修下单请复尺。</header>
<h2>01　真实住宅的识别结果</h2>
<div class="row">{cases}</div>
<p>输入取自 <a href="https://cs.nyu.edu/~fergus/datasets/nyu_depth_v2.html">NYU Depth V2</a> 的原始 RGB 照片，按文件名排序每三帧取一帧，客厅 65 帧、卧室 39 帧，分别转成 10 fps 视频。表中帧数只计应用挑选的关键帧，角度是镜头水平方向的估算覆盖。两段都没有回到起点。没有逐件人工标注，无法给出家具召回率、分割 IoU 或尺寸精度。</p>
<h2>02　跨房间定位与过门测试</h2>
<div class="row"><article><b>模拟数据 · 8 个机位 · 2 个房间</b><p>输入校准参数、合成照片、深度与已知位姿，模拟连续穿过一道门。应用将两侧各 4 个机位归入不同区域，门洞宽度估计 89 厘米，输入为 90 厘米。已验证房间切换、门洞配对、取消异常轨迹，以及缺少门洞证据时保持单区。</p><p>测试跳过实体设备采集，使用预设门框标签。图中 0 件家具是测试条件。结果只验证坐标和分区逻辑。</p></article><article><img style="width:100%;max-width:355px;display:block;margin:auto" alt="模拟双房间路径" src="data:image/png;base64,{mapData}"></article></div>
<p>Android 使用 <a href="https://developers.google.com/ar/develop/java/depth/developer-guide">ARCore Depth API</a> 对齐深度与照片。应用要求同一段扫描中多次看到门并实际跨过门洞，按近似正交的墙面分割最多六区。开放式客厅、斜墙、走廊或在门前折返时可能漏分或错分。尚未用实体手机验证连续多房间精度。</p>
<h2>03　独立实例分割能分开两把椅子吗？</h2>
<p>在华盛顿大学场景 02 的第 0、60、120、180、240 帧中，<a href="https://huggingface.co/mobilint/YOLOv8n-seg">YOLOv8n-seg</a> 生成 {detected} 个候选，融合保留 {accepted} 个互不重叠的实例遮罩。第 240 帧分别保留沙发、两把椅子和桌子。各帧重复观测同一件家具会重复计数。</p>
<p>纽约大学两段短片实际进入编辑器的家具均采用语义分割和跨帧匹配。客厅出现 4 个实例候选，最终未匹配上可编辑家具。卧室没有实例候选。网络覆盖的类别有限，书架和柜子仍由语义模型处理。</p>
<h2>04　真实住宅神经外观训练</h2>
<table><thead><tr><th>房间</th><th>留出机位</th><th>训练对</th><th>验证对</th><th>颜色误差降幅</th><th>高斯点</th></tr></thead><tbody>{neural}</tbody></table>
<p>逐房间用颜色、视线方向学习匹配小块之间的颜色变化和透明度权重。中间机位不进入外观网络的训练对，另用该机位筛选参数，验证未改善就停用相应校正。颜色误差降幅相对于直接沿用原颜色的平方误差，验证集参与了模型选择。此结果只描述通过可见性筛选的小块，无法推断整张新视角照片的清晰度和几何精度。已检查移动宽度下的渲染与神经开关。</p>
<h2>05　同一段走拍，相机定位偏差有多大？</h2>
<table><thead><tr><th>输入</th><th>定位</th><th>位置 RMS</th><th>旋转 RMS</th><th>终点偏差</th></tr></thead><tbody>{rows}</tbody></table>
<p>以首帧为原点。位置取三维欧氏距离，旋转取四元数夹角，分别计算均方根（RMS）。两次六自由度测试各使用 24 个相邻机位变换，均保留 25 帧。未按参考轨迹拟合比例或事后对齐。</p>
<p>虚线为参考轨迹　<b style="color:#b8662e">橙线为仅彩色</b>　<b style="color:#168972">绿线为彩色与深度</b></p>
<div class="row"><article>前向位移（厘米）{chart(2)}</article><article>垂直位移（向下为正，厘米）{chart(1)}</article></div>
<p>采用 <a href="https://rgbd-dataset.cs.washington.edu/dataset/rgbd-scenes-v2/">华盛顿大学 RGB-D Scenes v2</a> 场景 02，帧号 00000 至 00240，间隔 10。每帧 640 × 480，彩色组用应用估计深度和 68° 水平视场，深度组按每米 10000 单位读数并假定焦距 525 像素。两者均固定深度缩放为 1，绕过自动选帧和地面标定。<a href="https://rgbd-dataset.cs.washington.edu/dataset/rgbd-scenes-v2/README.txt">参考轨迹</a>来自另一套重建算法，包含自身误差。带深度一组仅在测试程序中输入传感器数据，该实验未使用 Android ARCore 传感器。</p>
<h2>06　家具几何还有多少不确定性？</h2>
<p>把 25 帧彩色估深图双线性缩放到传感器网格，按相同像素比较。保留 0.2 至 10 米的有效参考深度，共 {len(e):,} 个像素。未校准的深度平均绝对差为 <b>{100*e.mean():.1f} 厘米</b>，绝对差中位数为 {100*np.median(e):.1f} 厘米。此数值受传感器配准、边缘和尺度影响，不能替代家具网格的尺寸验收。</p>
<p>合成对照中，紧邻但深度分别为 2 米和 3 米的两把椅子可拆分，同一平面保留一件。多视角融合只接受同一编号且深度相符的区域。新机位无法看见的部分由模型估算，玻璃、镜面、细腿、重叠物体尤其需要复核。</p>
<h2>07　如何检查自己的房间</h2>
<p>同层相邻房间尽量一次连续拍完，过门时拍清两侧门框，缓慢侧移，先拍全家具边缘，再拍侧面和背面，最后回到起点。打开「走拍机位」，切换原片和家具编号，检查分割边界及机位姿态。使用「全屋路径」复核拼接。全屋和深度扫描只展示覆盖缺口，补充机位需要重新连续走拍。任意新视角的照片级一致性仍待验证。</p>
<footer>数据来源包括 Nathan Silberman 等，Indoor Segmentation and Support Inference from RGBD Images，ECCV 2012，以及 Kevin Lai、Liefeng Bo、Dieter Fox，Unsupervised Feature Learning for 3D Scene Labeling，ICRA 2014。本报告仅含统计与轨迹图，未打包原始住宅画面。</footer></html>"""
Path('output/app/栖衡-走拍验证报告.html').write_text(out,encoding='utf8')

