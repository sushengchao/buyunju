"""Bounded OpenCL multi-view optimisation. All lengths in centimetres."""
from pathlib import Path
import json
import struct
import numpy as np
import pyopencl as cl
from dense import split


def unpack(blob):
    size, = struct.unpack_from('<I', blob)
    if not 0 < size <= 65536:
        raise ValueError('metadata')
    info = json.loads(blob[4:4+size])
    groups, cameras = info['items'], info['frames']
    if not 1 <= len(groups) <= 65 or not 3 <= len(cameras) <= 12:
        raise ValueError('count')
    count = sum(i['n'] for i in groups)
    if not 1 <= count <= 210000:
        raise ValueError('size')
    offset = size+4

    def read(n, dtype='<f4'):
        nonlocal offset
        a = np.frombuffer(blob, dtype, n, offset)
        offset += a.nbytes
        return a

    def integer(i, low, high):
        if type(i) is not int or not low <= i <= high:
            raise ValueError('range')
        return i

    def numbers(obj, *keys):
        values = [float(obj[k]) for k in keys]
        if not all(abs(a) <= 10000 for a in values):
            raise ValueError('pose')
        return values

    x = np.zeros((count, 16), np.float32)
    shape = np.zeros((count, 12), np.float32)
    parts = {}
    start = 0
    for g in groups:
        n = integer(g['n'], 1, count)
        idx = integer(g['id'], 0, 32766)
        if idx in parts:
            raise ValueError('duplicate')
        sl = parts[idx] = slice(start, start+n)
        start += n
        x[sl, :3] = read(3*n).reshape(-1, 3)
        x[sl, 4:7] = read(3*n).reshape(-1, 3)
        x[sl, 8:11] = read(3*n).reshape(-1, 3)
        x[sl, 12] = read(n)
        shape[sl, :3] = read(3*n).reshape(-1, 3)
        shape.view(np.int32)[sl, 4] = idx
        shape[sl, 6:11] = numbers(g, 'x', 'z', 'cs', 'sn', 'rough')
    if (not np.isfinite(x).all() or np.max(abs(x))>10000 or
            not np.all((x[:, 8:11]>.00001)&(x[:, 8:11]<100)) or
            not np.all((x[:, 12]>.01)&(x[:, 12]<1)) or
            not np.all(abs(np.linalg.norm(shape[:, :3], axis=1)-1)<.01) or
            not np.all(abs(np.linalg.norm(shape[:, 8:10], axis=1)-1)<.01)):
        raise ValueError('bad point')
    frames = []
    for f in cameras:
        w, h = integer(f['w'], 8, 704), integer(f['h'], 8, 704)
        fx, sn, cs, ex, ez = numbers(f, 'fx', 'sn', 'cs', 'ex', 'ez')
        if fx<1 or abs(cs*cs+sn*sn-1)>.01:
            raise ValueError('camera')
        cam = struct.pack('<2i5f', w, h, fx, sn, cs, ex, ez)
        frames.append((cam, read(w*h*4, 'u1'), read(w*h, '<i2'), read(w*h)))
    sun = np.array([*info['sun'], 0], np.float32)
    if sun.shape!=(4,) or not abs(np.linalg.norm(sun)-1)<.01 or offset!=len(blob):
        raise ValueError('input')
    return x, shape, parts, frames, sun.tobytes()


class Trainer:
    def __init__(self):
        devices = [d for p in cl.get_platforms() for d in p.get_devices(cl.device_type.GPU)]
        if not devices:
            raise RuntimeError('OpenCL GPU unavailable')
        self.device = max(devices, key=lambda d: (not d.host_unified_memory, d.max_compute_units))
        self.ctx = cl.Context([self.device])
        self.q = cl.CommandQueue(self.ctx)
        source = Path(__file__).with_name('fit.cl').read_text('utf8')
        program = cl.Program(self.ctx, source).build(options=['-cl-std=CL1.2'])
        self.kernels = {k.function_name:k for k in program.all_kernels()}

    def fit(self, blob, cancelled=lambda: False):
        initial, shape, parts, frames, sun = unpack(blob)
        result, metrics, support, model = self.optimise(initial,shape,parts,frames,sun,cancelled)
        size, = struct.unpack_from('<I',blob)
        limit = json.loads(blob[4:4+size]).get('dense',0)
        if limit:
            if type(limit)!=int or limit>249000 or limit<1:
                raise ValueError('density')
            dense, surfaces, groups, parent = split(model,shape,parts,metrics,limit)
            if len(dense)>len(initial):
                refined, second, _, _ = self.optimise(dense,surfaces,groups,frames,sun,cancelled,support)
                blocks, owners = [],[]
                for coarse, fine in zip(metrics,second):
                    idx=coarse['id']
                    sl, high=parts[idx],groups[idx]
                    coarse['seedPoints']=coarse['points']
                    if (fine['points']>coarse['points'] and fine['pixels']>=24 and
                            fine['after']<coarse['after']*.999 and fine['coverage']>=.98):
                        blocks.append(refined[high])
                        owners.append(parent[high]-sl.start)
                        coarse.update(after=fine['after'],fitted=fine['fitted'],roughness=fine['roughness'],
                                      points=fine['points'],epoch=14+fine['epoch'])
                    else:
                        blocks.append(result[sl])
                        owners.append(np.arange(coarse['points']))
                result=np.concatenate(blocks)
                indices=np.concatenate(owners).astype('<u4').tobytes()
            else:
                indices=b''.join(np.arange(m['points'],dtype='<u4').tobytes() for m in metrics)
        else:
            indices=b''
        meta = dict(device=self.device.name.strip(), frames=len(frames), metrics=metrics,
                    indexed=bool(indices),steps=28 if limit and len(dense)>len(initial) else 14)
        header = json.dumps(meta, allow_nan=False).encode()
        return struct.pack('<I',len(header))+header+result.tobytes()+indices

    def optimise(self,initial,shape,parts,frames,sun,cancelled,support=None):
        n, q, mf = len(initial), self.q, cl.mem_flags
        kernel = self.kernels

        def buf(data):
            return cl.Buffer(self.ctx, mf.READ_WRITE | mf.COPY_HOST_PTR, hostbuf=data)

        def alloc(size):
            return cl.Buffer(self.ctx, mf.READ_WRITE, size)

        def clear(b, value=0):
            cl.enqueue_fill_buffer(q, b, np.int32(value), 0, b.size)

        x, prior, geometry = buf(initial), buf(initial), buf(shape)
        m, v, grad = (alloc(n*44) for _ in range(3))
        clear(m)
        clear(v)
        max_pixels = max(len(f[2]) for f in frames)
        proj, slots, loss = alloc(64*n), alloc(max_pixels*40), alloc(max_pixels*4)
        images = [(cam, buf(rgb), buf(ids), buf(z), len(ids)) for cam, rgb, ids, z in frames]
        test = len(frames)//2
        errors = np.empty(max_pixels, np.float32)
        training_ids = {}

        def project(index, training=False):
            if cancelled():
                raise InterruptedError
            cam, rgb, ids, depth, size = images[index]
            if training:
                ids = training_ids[index]
            clear(slots, -1)
            clear(proj)
            kernel['project'](q, (n,), None, x, geometry, proj, slots, ids, depth, cam)
            return cam, rgb, size

        def render(index, train=False):
            cam, rgb, size = project(index, train)
            kernel['compose'](q, (size,), None, x, geometry, proj, slots, rgb, grad, loss,
                              cam, np.int32(train))
            if not train:
                cl.enqueue_copy(q, errors, loss)

        # Choose validation support by measured coverage, before optimising.
        # If the central view misses an object, reserve its second-largest
        # observation so the largest is still available for training.
        valid = []
        for index, f in enumerate(frames):
            render(index)
            valid.append(errors[:len(f[2])].copy())
        metrics, masks = [], {}
        for idx in parts:
            candidates = [np.flatnonzero((f[2]==idx)&(err<.24)) for f,err in zip(frames,valid)]
            order = sorted(range(len(frames)),key=lambda i:-len(candidates[i]))
            chosen = test if len(candidates[test])>=24 else order[1]
            pixels = masks[idx] = candidates[chosen]
            if support:
                chosen,pixels=support[idx]
                masks[idx]=pixels
            e=valid[chosen][pixels]
            before = float(np.minimum(e,.24).mean()) if len(pixels) else None
            coverage = float((e<1).mean()) if len(pixels) else 0.
            metrics.append(dict(id=idx, pixels=len(pixels), before=before, after=before, epoch=0,
                                view=chosen, coverage=coverage, observations=sum(len(p)>=24 for p in candidates)))
        checks = set(item['view'] for item in metrics)
        for index, f in enumerate(frames):
            owners = f[2].copy()
            for item in metrics:
                if index==item['view'] or item['pixels']<24:
                    owners[owners==item['id']] = -1
            training_ids[index] = buf(owners)
        selected, current = initial.copy(), np.empty_like(initial)
        for epoch in range(1, 15):
            clear(grad)
            for i in range(len(images)):
                render(i, True)
            kernel['step_model'](q, (n,), None, x, prior, grad, m, v, np.float32(1.05-.05*epoch))
            if epoch%2:
                continue
            for index in checks:
                render(index)
                valid[index][:] = errors[:len(valid[index])]
            changed = []
            for item in metrics:
                pixels = masks[item['id']]
                if len(pixels)<24:
                    continue
                # Missing pixels are penalised on the same validation support.
                err = valid[item['view']][pixels]
                score = float(np.minimum(err,.24).mean())
                if np.count_nonzero(err<1)>=.98*len(err) and score<item['after']*.999:
                    changed.append(parts[item['id']])
                    item.update(after=score, epoch=epoch,coverage=float((err<1).mean()))
            if changed:
                cl.enqueue_copy(q, current, x)
                for sl in changed:
                    selected[sl] = current[sl]
        cl.enqueue_copy(q, x, selected)
        rays = alloc(n*32*len(images))
        for i in range(len(images)):
            cam, rgb, _ = project(i)
            kernel['observe'](q, (n,), None, x, geometry, proj, slots, rgb, rays, cam, sun, np.int32(i))
        result = alloc(n*64)
        kernel['material'](q, (n,), None, x, geometry, rays, result, np.int32(len(images)), sun)
        chosen_model=selected.copy()
        cl.enqueue_copy(q, selected, result)
        if not np.isfinite(selected).all():
            raise RuntimeError('numerical error')
        for item in metrics:
            a = selected[parts[item['id']]]
            item.update(fitted=int((a[:,15]>0).sum()), points=len(a),
                        roughness=float(a[:,13].mean()))
        return selected,metrics,{m['id']:(m['view'],masks[m['id']]) for m in metrics},chosen_model

