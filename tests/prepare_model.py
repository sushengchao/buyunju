"""Rebuild the mobile output graph from the published ONNX file, using onnx 1.17."""
from pathlib import Path
import hashlib, onnx, sys
src = Path(sys.argv[1])
assert hashlib.sha256(src.read_bytes()).hexdigest() == '7ce5e6dd5ca4496bab5b995dc14b6c5218d48f75c0abbb5c90093473614c033f'
m = onnx.load(src)
g = m.graph
assert g.node[-1].op_type == 'Resize'
assert g.node[-1].input[0] == g.node[-11].output[0]
g.output[0].CopyFrom(onnx.helper.make_tensor_value_info(g.node[-1].input[0], onnx.TensorProto.FLOAT, [1,150,64,64]))
del g.node[-10:]
m.doc_string = 'Qiheng modification: output 64x64 logits before the final interpolation. Source: srom5/pp-mobileseg-base-ade20k-onnx, Apache-2.0.'
onnx.checker.check_model(m)
onnx.save(m,'web/assets/room.onnx')
