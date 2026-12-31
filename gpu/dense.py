"""Split well-observed splats on their two tangent axes, preserving second moments."""
import numpy as np


def split(x, shape, parts, reports, limit):
    # Retain the coarse layout where multiple observations cannot be checked.
    priority=np.zeros(len(x),np.float32)
    for item in reports:
        if item['observations']<2 or item['pixels']<24:
            continue
        sl=parts[item['id']]
        priority[sl]=np.sqrt(x[sl,8]*x[sl,9])*x[sl,12]*(1 if item['id'] else .46)
    candidates=np.flatnonzero(priority>.025)
    order=candidates[np.argsort(-priority[candidates],kind='stable')]
    n=min(len(order),max(0,(limit-len(x))//3))
    repeat=np.ones(len(x),np.int32)
    repeat[order[:n]]=4
    parent=np.repeat(np.arange(len(x)),repeat)
    children=np.flatnonzero(repeat[parent]>1)
    dense=x[parent].copy()
    surfaces=shape[parent].copy()
    normal=surfaces[children,:3]
    up=np.zeros_like(normal)
    up[:,1]=1
    up[np.abs(normal[:,1])>.95]=[0,0,1]
    t=np.cross(up,normal)
    t/=np.maximum(np.linalg.norm(t,axis=1,keepdims=True),1e-6)
    b=np.cross(normal,t)
    pattern=np.tile(np.array([[-1,-1],[-1,1],[1,-1],[1,1]],'f'),(n,1))
    uv=dense[children,8:10]*pattern*.68
    dense[children,:3]+=t*uv[:,:1]+b*uv[:,1:]
    dense[children,8:10]*=np.sqrt(1-.68**2)
    dense[children,12]=1-(1-dense[children,12])**.58
    offsets=np.r_[0,np.cumsum(repeat)]
    groups={idx:slice(int(offsets[s.start]),int(offsets[s.stop])) for idx,s in parts.items()}
    return dense,surfaces,groups,parent

