"""Inspect the local video fixture's binary Gaussian export and owner transforms."""
from pathlib import Path
from collections import Counter
from struct import iter_unpack
import math

data = (Path('output/app')/'走拍高斯房间.ply').read_bytes()
header, binary = data.split(b'end_header\n', 1)
count = int(header.split(b'element vertex ')[1].splitlines()[0])
assert count * 72 == len(binary)
owners = Counter()
# The reconstructed wall fit can change the origin. Use the editor's
# independently computed floor-plan centre, not a PLY-derived centroid.
import json
pose=json.loads(Path('tmp/exportedPose.json').read_text())
assert pose['angle']==105
theta=math.radians(pose['angle'])
cs, sn = math.cos(theta), math.sin(theta)
extents = [0., 0.]
for row in iter_unpack('<17fi', binary):
    assert all(math.isfinite(x) for x in row)
    x,y,z,nx,ny,nz = row[:6]
    w,a,b,c = row[13:17]
    assert abs(w*w+a*a+b*b+c*c-1)<1e-5
    # The local Z covariance axis must coincide with the exported world normal.
    normal = (2*(a*c+b*w), 2*(b*c-a*w), 1-2*(a*a+b*b))
    assert math.dist((nx,ny,nz), normal)<1e-5
    assert all(0<math.exp(v)<.5 for v in row[10:13])
    owner = row[17]
    owners[owner]+=1
    if owner==1:
        dx,dz = x*100-pose['x'], z*100-pose['z']
        extents[0]=max(extents[0],abs(dx*cs+dz*sn))
        extents[1]=max(extents[1],abs(-dx*sn+dz*cs))
assert set(owners)==set(range(6))
assert 80<extents[0]<100 and 28<extents[1]<48,extents
print(count, owners, 'sofa local extents (cm)', extents)
