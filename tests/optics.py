"""A tilted plate, textured target and separate reflected/transmitted targets."""
from gpu import Trainer
from raylight import light_pass
import numpy as np
import struct

def scene(kind, texture=False, tilt=0, thick=4, reverse=False):
    raw=[]
    def panel(z,span,color,tag=0,flip=False,tile=0,slope=0):
        points=[(i*span,j*span,z+i*span*slope) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
        uv=[(0,0),(1,0),(1,1),(0,1)]
        for a,b,c in [(0,1,2),(0,2,3)]:
            if flip:b,c=c,b
            raw.append([*points[a],*points[b],*points[c],.025,1,1,*color,.04,
                        *uv[a],*uv[b],*uv[c],tile,tag])
    panel(-100,65,[.4]*3,kind,slope=tilt)
    if kind==2:panel(-100-thick,65,[.4]*3,2,True,slope=tilt)
    panel(-220,140,[.02,.95,.04],tile=int(texture and kind==2))
    panel(60,170,[.98,.98 if kind>=3 else .03,.98 if kind>=3 else .04],flip=True,tile=int(texture and kind!=2))
    cam=[0,0,0,4, 0,0,-1,23, .48,0,0,int(texture), 0,.48,0,0, .7071,0,.7071,1]
    pixels=np.zeros((128,128,4),'u1')
    pixels[:,:64,0]=255
    pixels[:,64:,2]=255
    if reverse:pixels=pixels[:,::-1]
    return (struct.pack('<4I',81,81,len(raw),12)+np.array(cam,'<f4').tobytes()
            +np.array(raw,'<f4').tobytes()+(pixels.tobytes() if texture else b''))

if __name__=='__main__':
    engine=Trainer()
    def run(*args,**kwargs):
        result=light_pass(engine,scene(*args,**kwargs),lambda:False)
        return np.frombuffer(result,'u1').reshape(81,81,8)[:, :, 4:7].astype(float)
    mirror,glass,steel,brass=[run(k)[40,40] for k in range(1,5)]
    print('mirror, glass, steel, brass',mirror,glass,steel,brass)
    assert mirror[0]>mirror[1]*3 and glass[1]>glass[0]*3
    assert steel[2]>steel[0] and brass[0]>brass[2]*2
    for kind in [1,2]:
        a,b=run(kind,True),run(kind,True,reverse=True)
        assert a[40,23,0]>a[40,23,2]*2 and b[40,23,2]>b[40,23,0]*2
    def edge(x):
        return np.argmax(x[40,:,2]>x[40,:,0])
    print('texture edge, tilted glass displacement',edge(run(2,True,tilt=.35)),edge(run(2,True,tilt=.35,thick=50)))
    assert abs(int(edge(run(2,True,tilt=.35)))-int(edge(run(2,True,tilt=.35,thick=50))))>=1
    assert np.mean(abs(run(1,True)-run(1,True,tilt=.2)))>5
    for blob in [scene(1,True)[:-1],scene(1)+b'x',scene(13)]:
        try:light_pass(engine,blob,lambda:False)
        except ValueError:continue
        raise AssertionError('bad atlas accepted')
    print('PASS textured mirror rotation, glass refraction, coloured conductors and atlas limits')

