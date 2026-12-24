#!/usr/bin/env python3
"""Écrit public/ville/index.json : pour chaque couche, les secteurs présents et leur taille. À relancer après toute fabrication (moins d'une seconde)."""
import os, re, json, time
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'ville')
C = {}
for d, _, fs in os.walk(R):
    for f in fs:
        m = re.fullmatch(r'([a-z]+)_(-?\d+)_(-?\d+)\.(pk|glb|json)', f)
        if m:
            eq = os.path.relpath(d, R).replace(os.sep, '/')
            C.setdefault(f'{eq}/{m[1]}', {})[f'{m[2]}_{m[3]}'] = os.path.getsize(os.path.join(d, f))
out = dict(version=int(time.time()), couches=C); t = os.path.join(R, 'index.json')
json.dump(out, open(t + '.tmp', 'w'), separators=(',', ':')); os.replace(t + '.tmp', t)
for c in sorted(C): print(f'{c:24s} {len(C[c]):4d} secteurs {sum(C[c].values()) / 1e6:8.1f} Mo')
