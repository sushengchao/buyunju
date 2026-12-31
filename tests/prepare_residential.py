"""Prepare fixtures from local public dataset ZIPs. No network access."""
import argparse
from pathlib import Path
from zipfile import ZipFile
import cv2
import numpy as np

root = Path('tmp/vision/evaluation')
def prepare(folder):
    root.mkdir(parents=True,exist_ok=True)
    with ZipFile(folder/'rgbd-scenes-v2_imgs.zip') as archive:
        for i in range(0,241,10):
            for kind in ['color','depth']:
                name=f'{i:05d}-{kind}.png'
                data=archive.read('rgbd-scenes-v2/imgs/scene_02/'+name)
                f=root/('uw-'+name)
                f.write_bytes(data)
                if kind=='depth':
                    d=cv2.imdecode(np.frombuffer(data,np.uint8),-1)
                    assert d.dtype==np.uint16 and d.shape==(480,640)
                    d.tofile(f.with_suffix('.bin'))
    with ZipFile(folder/'rgbd-scenes-v2_pc.zip') as archive:
        poses=[name for name in archive.namelist() if name.endswith('02.pose')]
        assert len(poses)==1
        (root/'uw.pose').write_bytes(archive.read(poses[0]))
    for key,zipname,scene,size in [('home','living_rooms_part1','living_room_0006',65),('bed','bedrooms_part1','bedroom_0001',39)]:
        with ZipFile(folder/(zipname+'.zip')) as archive:
            files=sorted(n for n in archive.namelist() if n.startswith(scene+'/') and n.endswith('.ppm'))[::3]
            assert len(files)==size
            encode(key,(archive.read(f) for f in files))

def encode(key,frames):
    video=cv2.VideoWriter(str(root/(key+'.webm')),cv2.VideoWriter_fourcc(*'VP80'),10,(640,480))
    if not video.isOpened():
        raise RuntimeError('OpenCV needs VP8 encoding support')
    try:
        for data in frames:
            frame=cv2.imdecode(np.frombuffer(data,np.uint8),cv2.IMREAD_COLOR)
            assert frame.shape==(480,640,3)
            video.write(frame)
    finally:
        video.release()

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archives',type=Path,help='Directory containing the four dataset ZIPs')
    prepare(parser.parse_args().archives)

