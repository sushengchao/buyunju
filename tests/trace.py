from gpu import Trainer
from raylight import light_pass
import numpy as np
import struct

def frame(block=True, reflect=True, depth=1):
    triangles=[]
    def slab(x,y,z,span,red):
        pts=[(x+i*span,y+j*span,z) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
        for a,b,c in [(0,1,2),(0,2,3)]:
            triangles.append([*pts[a],*pts[b],*pts[c],.11,1,1,red,.05,.05,.18])
    slab(0,0,-200,200,.5)
    if block:
        slab(50,0,-150,22,1)
    if reflect:
        slab(0,0,80,80,1)
    cam=[0,0,0,depth, 0,0,-1,0, .48,0,0,0, 0,.48,0,0, .7071,0,.7071,1]
    return struct.pack('<4I',81,81,len(triangles),12)+np.array(cam,'<f4').tobytes()+np.array(triangles,'<f4').tobytes()

if __name__=='__main__':
    engine=Trainer()
    def run(*args):
        buf=light_pass(engine,frame(*args),lambda:False)
        return np.frombuffer(buf,'u1').reshape(81,81,8)[40,40]
    a,b,c=run(),run(False),run(False,False)
    print(a,b,c)
    assert a[0]+15<b[0] and b[4]>b[5]*2 and c[5]>b[5]
    d=run(False,True,4)
    print('one vs four',b,d)
    assert d[4]>b[4] and d[4]>d[5]*2
    print('PASS GPU triangle shadow, occluder removal and red reflection')
