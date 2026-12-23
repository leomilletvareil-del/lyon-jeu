"""Lit les animations FBX de Rocketbox et les range en .npz (rotations locales par os, bassin en mètres, repère y en haut, avant = +z).
usage : tools/verrou.sh python3 tools/gens/anims_lit.py [motif]"""
import bpy, sys, glob, os, numpy as np
from mathutils import Matrix
BRUT = '/home/claude/raw/eq_gens/'
A = BRUT + 'rb/Assets/Animations/'
CORPS = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [c + ' ' + n for c in 'LR' for n in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0')]
DOIGTS = [f'{c} Finger{d}{p}' for c in 'LR' for d in range(5) for p in ('', '1', '2')]
VISAGE = ['MJaw']
OS = CORPS + DOIGTS + VISAGE
PARENT = {'Spine': 'Pelvis', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck', 'MJaw': 'Head'}
for c in 'LR':
    PARENT.update({f'{c} Clavicle': 'Spine2', f'{c} UpperArm': f'{c} Clavicle', f'{c} Forearm': f'{c} UpperArm', f'{c} Hand': f'{c} Forearm', f'{c} Thigh': 'Pelvis', f'{c} Calf': f'{c} Thigh', f'{c} Foot': f'{c} Calf', f'{c} Toe0': f'{c} Foot'})
    for d in range(5): PARENT.update({f'{c} Finger{d}': f'{c} Hand', f'{c} Finger{d}1': f'{c} Finger{d}', f'{c} Finger{d}2': f'{c} Finger{d}1'})
YHAUT = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))

def lit(f):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.wm.fbx_import(filepath=f)
    sc = bpy.context.scene
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    act = max(bpy.data.actions, key=lambda a: a.frame_range[1]); n0, n1 = map(int, act.frame_range)
    P = arm.pose.bones
    n = n1 - n0 + 1
    Q = np.zeros((n, len(OS), 4), np.float32); T = np.zeros((n, 3), np.float32); L = np.zeros((len(OS), 3), np.float32)
    for i in range(n):
        sc.frame_set(n0 + i)
        M = {b: P['Bip01 ' + b].matrix.copy() for b in OS if 'Bip01 ' + b in P}
        for k, b in enumerate(OS):
            if b not in M: Q[i, k] = (0, 0, 0, 1); continue
            if b == 'Pelvis': m = YHAUT @ arm.matrix_world @ M[b]; T[i] = m.translation
            else: m = M[PARENT[b]].inverted() @ M[b]
            if i == 0: L[k] = m.translation
            q = m.to_quaternion(); q = (q.x, q.y, q.z, q.w)
            if i and np.dot(q, Q[i - 1, k]) < 0: q = tuple(-v for v in q)
            Q[i, k] = q
    return Q, T, L, sc.render.fps

if __name__ == '__main__':
    motif = sys.argv[1] if len(sys.argv) > 1 else '*'
    os.makedirs(BRUT + 'npz', exist_ok=True)
    for f in sorted(glob.glob(A + '*/' + motif + '.max.fbx')):
        nom = os.path.basename(f)[:-8].replace(' ', '_'); s = BRUT + 'npz/' + nom + '.npz'
        if os.path.exists(s): continue
        Q, T, L, fps = lit(f); np.savez_compressed(s, q=Q, t=T, l=L, fps=fps)
        print('CLIP', nom, len(Q), 'dep', np.round(T[-1] - T[0], 2).tolist(), 'fps', fps, flush=True)
