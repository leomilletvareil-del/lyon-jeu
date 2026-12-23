"""Planche de contrôle de captures : python3 montre.py cmu:143_04:0:3 100style:Swat_FW:4:8 …  puis tools/gens/essai.sh clips - 12 nom"""
from recible import *
L = []; D = '/home/claude/raw/eq_gens/mvt/'
for a in sys.argv[1:]:
    g, n, *b = a.split(':'); f = D + 'ual2.glb' if g == 'ual2' else D + ('gltf-universal-animation-library/glTF/AnimationLibrary_Godot_Standard.gltf' if g == 'ual' else D and f'{g}/{n if g != "cmu" else "0" * (7 - len(n) - 1) + n if len(n) < 6 else n}.glb'); f = f if os.path.exists(f) else D + f'{g}/{n}.glb'
    R = Reciblage(g, f); m = R.clip(n if g in ('ual', 'ual2') else None, debut=float(b[0]) if b else 0, fin=float(b[1]) if len(b) > 1 and b[1] else None); L.append((n, m))
essai(L)
