"""Convertit les maquettes remarquables (.gml) de tous les arrondissements en .pkl : /home/claude/raw/pkl/rem/{BATI|PONT|OBJET}_<nom>.pkl. Ne refait pas ce qui existe. python3 importe_gml.py [3EME …]"""
import os, sys, glob, pickle, re
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../ville')); from gml import lire
S = '/home/claude/raw/maq/'; D = '/home/claude/raw/pkl/rem/'
for a in sys.argv[1:] or sorted(os.listdir(S)):
    for f in sorted(glob.glob(f'{S}{a}/*/*REMARQUABLE*/*.gml')):
        g = 'PONT' if '_PONT_' in os.path.dirname(f) else 'BATI' if '_BATI_' in os.path.dirname(f) else 'OBJET'; n = os.path.basename(f)[:-4]; n = re.sub(r'^\d+_(\d+_)', r'\1', n) if g == 'BATI' else n; o = f'{D}{g}_{n}.pkl'
        if os.path.exists(o): continue
        try: d = lire(f); pickle.dump(d, open(o + '.t', 'wb'), protocol=4); os.replace(o + '.t', o)
        except Exception as e: print('ÉCHEC', f, e)
