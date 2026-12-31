"""Two disjoint objects. A contradictory training set must not change object 2."""
import json
import os
from pathlib import Path
import struct
import sys
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'gpu'))
os.environ.setdefault('PYOPENCL_NO_CACHE', '1')
from trainer import Trainer, unpack


def fixture():
    info = dict(items=[], frames=[], sun=[.35, 0, float(np.sqrt(1-.35**2))])
    payload = bytearray()
    grid = np.array([(x,y,0) for x in range(-20,21,4) for y in range(122,163,4)], np.float32)
    n = len(grid)
    for idx in [1, 2]:
        info['items'].append(dict(id=idx,n=n,x=idx*65-97.5,z=-200,cs=1,sn=0,rough=.8))
        payload.extend(grid.tobytes())
        for v in [[.42,.43,.44],[3.7,3.7,.7],[.76],[0,0,1]]:
            payload.extend(np.tile(np.array(v,np.float32),n).tobytes())
    for ex in [-85,-60,-30,0,30,60,85]:
        info['frames'].append(dict(w=180,h=60,fx=130,cs=1,sn=0,ex=ex,ez=0))
        y,x = np.indices((60,180))
        world = (x+.5-90)*200/130 + ex
        owner = np.zeros((60,180),'<i2')
        image = np.zeros((60,180,4),'u1')
        for idx in (1,2):
            mask = (abs(world-idx*65+97.5)<21)&(abs(y-29.5)<14)
            owner[mask] = idx
            if idx==1:
                h = .5*(np.arctan2(ex-world[mask],200)+np.arcsin(.35))
                highlight = np.cos(h)**29*.07
                image[mask,:3] = ((np.array([.51,.45,.38])**2.2+highlight[:,None])**(1/2.2)*255).astype('u1')
            else:
                image[mask,:3] = [107,110,112] if ex==0 else [79,120,148]
        payload.extend(image.tobytes()+owner.tobytes()+np.full(owner.shape,200,'<f4').tobytes())
    data = json.dumps(info).encode()
    return struct.pack('<I',len(data))+data+payload


if __name__ == '__main__':
    service = Trainer()
    blob = fixture()
    for bad in [blob[:-4],blob+b'bad',blob.replace(b'"id": 2',b'"id": 1')]:
        try:
            unpack(bad)
        except ValueError:
            continue
        raise AssertionError('input validation')
    answer = service.fit(blob)
    size, = struct.unpack_from('<I',answer)
    info = json.loads(answer[4:4+size])
    print(info)
    a,b = info['metrics']
    assert a['pixels']>50 and a['after']<a['before']*.8 and a['fitted']>10
    assert b['epoch']==0 and b['after']==b['before']
    result = np.frombuffer(answer,'<f4',offset=4+size).reshape(-1,16)
    start = unpack(blob)[0]
    assert np.array_equal(start[121:,4:7],result[121:,3:6])
    assert np.max(abs(start[:121,:3]-result[:121,:3]))>.002
    print('PASS GPU instance training, material lobe, independent rollback and malformed input')

