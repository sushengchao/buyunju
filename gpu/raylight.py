"""Trace a scene-lighting pass from camera and world-space triangle data only."""
import numpy as np
import pyopencl as cl
import struct
from pathlib import Path


def hierarchy(raw):
    # A Morton-ordered linear BVH, 4 primitives per leaf.
    xyz=raw[:,:9].reshape(-1,3,3)
    lo,hi=xyz.min(1),xyz.max(1)
    centre=(lo+hi)*.5
    coords=((centre-centre.min(0))/np.maximum(np.ptp(centre,axis=0),.001)*1023).astype('u4')
    keys=np.zeros(len(xyz),'u4')
    for bit in range(10):
        for axis in range(3):
            keys|=((coords[:,axis]>>bit)&1)<<(bit*3+axis)
    order=np.argsort(keys,kind='stable')
    leaf=1<<max(0,((len(xyz)+3)//4-1).bit_length())
    boxes=np.empty((leaf*2,2,4),'f')
    boxes[:,0]=1.e7
    boxes[:,1]=-1.e7
    count=(len(raw)//4)*4
    if count:
        boxes[leaf:leaf+count//4,0,:3]=lo[order[:count]].reshape(-1,4,3).min(1)
        boxes[leaf:leaf+count//4,1,:3]=hi[order[:count]].reshape(-1,4,3).max(1)
    if len(raw)>count:
        boxes[leaf+count//4,0,:3]=lo[order[count:]].min(0)
        boxes[leaf+count//4,1,:3]=hi[order[count:]].max(0)
    level=leaf
    while level>1:
        boxes[level//2:level,0]=np.minimum(boxes[level:level*2:2,0],boxes[level+1:level*2:2,0])
        boxes[level//2:level,1]=np.maximum(boxes[level:level*2:2,1],boxes[level+1:level*2:2,1])
        level//=2
    triangles=np.zeros((4*leaf,16),'f')
    t=triangles[:len(raw)]
    t[:,:3]=xyz[order,0]
    t[:,4:7]=xyz[order,1]-t[:,:3]
    t[:,8:11]=xyz[order,2]-t[:,:3]
    t[:,[3,7,11]]=raw[order,9:12]
    t[:,12:]=raw[order,12:16]
    fields=np.zeros((4*leaf,8),'f')
    if raw.shape[1]==24:
        fields[:len(raw)]=raw[order,16:24]
        triangles[fields[:,7]==2,7]=-1
    return boxes, triangles, leaf, fields


def light_pass(engine, blob, cancelled):
    if len(blob)<96:
        raise ValueError('truncated camera')
    w,h,n,samples=struct.unpack_from('<4I',blob)
    if (not 1<=n<=200000 or not 1<=w<=1600 or not 1<=h<=1600 or
            w*h>1400000 or samples not in (4,12)):
        raise ValueError('trace limits')
    camera=np.frombuffer(blob,dtype='<f4',offset=16,count=20)
    if not np.all(np.abs(camera)<50000):
        raise ValueError('camera')
    # Versioned extension: per-triangle UVs + tile id + material, followed
    # by bounded RGBA8 tiles. Old clients still send just 16 floats.
    extended=camera[7]==23
    count=24 if extended else 16
    tiles=int(camera[11]) if extended else 0
    offset=96+n*count*4
    if not 0<=tiles<=40 or len(blob)!=offset+tiles*65536:
        raise ValueError('atlas size')
    data=np.frombuffer(blob,dtype='<f4',offset=96,count=count*n).reshape(n,count)
    if not np.all(np.abs(data)<50000):
        raise ValueError('nonfinite geometry')
    if extended:
        ids=data[:,22:24]
        if (np.any(ids!=np.floor(ids)) or np.any(ids<0) or
                np.any(ids[:,0]>tiles) or np.any(ids[:,1]>4)):
            raise ValueError('atlas index')
    atlas=np.frombuffer(blob,dtype='u1',offset=offset) if tiles else np.zeros(4,'u1')
    if not hasattr(engine,'trace_kernel'):
        code=Path(__file__).with_name('trace.cl').read_text('utf8')
        engine.trace_kernel=cl.Program(engine.ctx,code).build().trace
    boxes,triangles,leaf,fields=hierarchy(data)
    q=engine.q
    def buf(a):
        return cl.Buffer(engine.ctx,cl.mem_flags.READ_ONLY|cl.mem_flags.COPY_HOST_PTR,hostbuf=a)
    out=np.empty((w*h,8),'u1')
    dst=cl.Buffer(engine.ctx,cl.mem_flags.WRITE_ONLY,out.nbytes)
    args=(buf(boxes),buf(triangles),buf(camera),buf(fields),buf(atlas),dst,np.int32(leaf),np.int32(w),np.int32(h))
    for i in range(0,w*h,32768):
        if cancelled():
            raise InterruptedError
        engine.trace_kernel(q,(min(32768,w*h-i),),None,*args,np.int32(i),np.int32(samples)).wait()
    cl.enqueue_copy(q,out,dst)
    return out.tobytes()

