"""Cherche, pour chaque maquette remarquable, les bâtiments ordinaires qu'elle remplace (même emprise) -> remplace.json { fichier: [[arr, id, part de l'ordinaire couverte, part de la remarquable couverte, aire], …] }"""
import os, sys, json, glob, pickle, gc
import numpy as np
from shapely.geometry import Polygon, box
from shapely.ops import unary_union
from liste import REM, PKL
ICI = os.path.dirname(os.path.abspath(__file__))


def plan(surfs):
    P = []
    for s in surfs:
        if s['t'] == 'W': continue
        p = Polygon(np.asarray(s['rings'][0])[:, [0, 2]])
        if p.area > .05: P.append(p.buffer(.05, join_style=2))
    return unary_union(P).buffer(-.05, join_style=2) if P else None


def main():
    R = {}
    for f in sorted(glob.glob(REM + 'BATI_*.pkl')):
        g = plan([s for o in pickle.load(open(f, 'rb')) for s in o['surfs']])
        if g is not None and g.area > 10: R[os.path.basename(f)[:-4]] = g
    out = {k: [] for k in R}; print(len(R), 'maquettes', flush=True)
    for a in range(1, 10):
        f = PKL + f'bati_{a}.pkl'
        if not os.path.exists(f): continue
        for o in pickle.load(open(f, 'rb')):
            V = np.concatenate([np.asarray(s['rings'][0])[:, [0, 2]] for s in o['surfs']]); b = box(*V.min(0), *V.max(0)); C = [k for k, g in R.items() if g.intersects(b) and g.envelope.intersection(b).area > 8]
            if not C: continue
            q = plan(o['surfs'])
            if q is None or q.is_empty: continue
            for k in C:
                i = q.intersection(R[k]).area
                if i > 6 and (i > .25 * q.area or i > .15 * R[k].area): out[k].append([a, o['id'], round(i / q.area, 2), round(i / R[k].area, 2), round(q.area)])
        gc.collect(); print(a, flush=True)
    json.dump(out, open(os.path.join(ICI, 'remplace.json'), 'w'), indent=0); [print(k, round(R[k].area), v) for k, v in out.items()]


if __name__ == '__main__': main()
