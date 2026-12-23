"""Kit de données ouvertes pour fabriquer les monuments sur la ferme (branche kit/monuments du dépôt, un seul commit remplacé à chaque envoi).
  python3 kit.py [clés…]      (sans argument : la ville hors du centre, branche kit/monuments ; --centre : le centre, les églises tirées d'immeubles ordinaires et les ruines, branche kit/monuments-centre)
Contenu, aux mêmes chemins que /home/claude/raw : pkl/rem (maquettes), pkl/ord (immeubles liés), maq (leurs photos), eq_monuments/modeles (statues). Les grandes photos d'immeubles ordinaires sont réduites de moitié (coordonnées en parts d'image : rien d'autre à changer).
Le dépôt git du kit est à part et effacé après l'envoi : rien ne reste sur le disque."""
import sys, os, pickle, shutil, subprocess, cv2
from liste import *
RAW = '/home/claude/raw/'; K = RAW + 'eq_monuments/kit/'; URL = 'https://github.com/leomilletvareil-del/lyon-jeu.git'


def pose(src, reduit=False):
    d = K + src[len(RAW):]
    if os.path.exists(d) or not os.path.exists(src): return
    os.makedirs(os.path.dirname(d), exist_ok=True)
    if reduit and os.path.getsize(src) > 1.2e6 and src.lower().endswith(('.jpg', '.jpeg')):
        im = cv2.imread(src, cv2.IMREAD_REDUCED_COLOR_2); cv2.imwrite(d, im, [cv2.IMWRITE_JPEG_QUALITY, 84])
    else: os.link(src, d) if os.stat(src).st_dev == os.stat(os.path.dirname(d)).st_dev else shutil.copy(src, d)


def laser():
    """dalles du laser et photos aériennes des sites (theatres.py, sites.py)"""
    from sites import SITES, LIEUX, ORTHO; sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../laser')); import dalles; import numpy as np
    vus = set(); l0 = dalles.lit; dalles.lit = lambda n, *a, **k: (vus.add(n), l0(n, *a, **k))[1]
    for S in [*SITES.values(), *LIEUX.values()]: p = np.array(S['poly']); lo, hi = p.min(0), p.max(0); x0, z0 = [int(np.floor(v / 4) * 4) - 4 for v in lo]; dalles.fenetre(x0, z0, int(np.ceil((max(hi - (x0, z0)) + 4) / 4) * 4), ('sol',))
    for n in vus: pose(f'{dalles.D}{n}.npz')
    pose(dalles.LAS + 'liste_laz.json'); pose(ORTHO); O = RAW + 'eq_monuments/ortho/'; [pose(O + f) for f in os.listdir(O) if f.endswith('.jpg')]; print('dalles', *vus)


def main(cles, branche='kit/monuments', avec_laser=False):
    shutil.rmtree(K, ignore_errors=True); os.makedirs(K); D = {**BATIMENTS, **OBJETS, **PONTS}
    for c in cles or D:
        v = D[c]; f = REM + v[1] + '.pkl'; pose(f)
        for t in {q['tex'] for o in pickle.load(open(f, 'rb')) for q in o['surfs'] if q['tex']}: pose(t)
        for a, b in (v[2] if len(v) > 2 else ()):
            g = f'{PKL}ord/{a}_{b}.pkl'; pose(g)
            for t in {q['tex'] for q in pickle.load(open(g, 'rb')) if q['tex']}: pose(t, True)
    if avec_laser: laser()
    M = RAW + 'eq_monuments/modeles/'
    for f in os.listdir(M):
        if os.path.isfile(M + f) and os.path.getsize(M + f) < 30e6: pose(M + f)
    n = sum(len(f) for _, _, f in os.walk(K)); o = sum(os.path.getsize(os.path.join(r, x)) for r, _, f in os.walk(K) for x in f); print(n, 'fichiers', o >> 20, 'Mo', flush=True)
    g = lambda *a: subprocess.run(['git', *a], cwd=K, check=True)
    g('init', '-q'); g('config', 'core.compression', '1'); g('add', '-A'); g('-c', 'user.name=Claude', '-c', 'user.email=noreply@anthropic.com', 'commit', '-qm', 'kit des monuments (données ouvertes de la Métropole de Lyon, Licence Ouverte 2.0)')
    g('push', '-q', '-f', URL, f'HEAD:refs/heads/{branche}'); print('envoyé'); shutil.rmtree(K)


if __name__ == '__main__':
    if '--centre' in sys.argv: main([k for k in {**BATIMENTS, **OBJETS, **PONTS} if k not in VILLE and k not in PONTS_VILLE], 'kit/monuments-centre', True)      # kit du centre, des monuments tirés d'immeubles ordinaires et des ruines
    else: main(sys.argv[1:] or [*VILLE, *PONTS_VILLE])
