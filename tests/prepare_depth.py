"""Pack static weights as per-channel int8 constants. Use onnx 1.17 and NumPy."""
from pathlib import Path
import sys, hashlib
import numpy as np
import onnx
from onnx import numpy_helper as tensor, helper
src=Path(sys.argv[1])
assert hashlib.sha256(src.read_bytes()).hexdigest()=='0d9a2394746efc2666fac8cf450c9bcf5a29e45f823be21176bd7a45fffe089a'
model=onnx.load(src)
g=model.graph
new_weights=[]
nodes=[]
for w in g.initializer:
    if w.data_type!=1 or len(w.dims)<2 or np.prod(w.dims)<10000:
        new_weights.append(w)
        continue
    a=tensor.to_array(w)
    axis=1 if a.ndim==2 else 0
    scale=np.maximum(np.max(np.abs(a),axis=tuple(i for i in range(a.ndim) if i!=axis))/127,1e-10).astype('float32')
    shape=[1]*a.ndim
    shape[axis]=-1
    weight=np.round(a/scale.reshape(shape)).clip(-127,127).astype('int8')
    names=[w.name+s for s in ('_q8','_sc','_zp')]
    new_weights.extend(tensor.from_array(arr,n) for arr,n in zip((weight,scale,np.zeros_like(scale,dtype='int8')),names))
    nodes.append(helper.make_node('DequantizeLinear',names,[w.name],axis=axis))
nodes.extend(g.node)
del g.initializer[:]
del g.node[:]
g.initializer.extend(new_weights)
g.node.extend(nodes)
model.doc_string="Qiheng: per-channel weight compression of Depth Anything V2 Metric Indoor Small, ONNX export by pstic. Apache 2.0."
onnx.checker.check_model(model)
onnx.save(model,'web/assets/metric.onnx')
