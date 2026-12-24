"""Tire n façades sur rue au hasard dans toute la ville et en fait des planches à juger à l'œil : photo d'avion, vue de la rue redressée quand elle existe (le vrai, indépendant de la lecture), façade du jeu avec ses ouvertures.
  tools/verrou.sh python3 tools/facades/echantillon.py [n] [graine] [début du nom des planches] ["I,J;I,J"]      (plus de 5 m de large et de 7 m de haut)
Réussie : bons étages et bonnes travées à une fenêtre près, bonne couleur. Moyenne : un étage, une travée ou le rez-de-chaussée faux. Ratée : autre façade, mur vide à tort, couleur fausse."""
import sys, random
from rue import *
from rue import _pano, _aretes
from relief import Sol

def dessine(f, lo, k=16):
    """image lointaine du jeu et ses ouvertures"""
    w, h = max(2, round(f['L'] * k)), max(2, round((max(p[1] for p in f['p']) - min(p[1] for p in f['p'])) * k)); y1 = max(p[1] for p in f['p']); g = cv2.resize(lo, (w, h), interpolation=cv2.INTER_LINEAR)
    for t, u, y, ww, hh, op in f['ou']: cv2.rectangle(g, (int(u * k), int((y1 - y - hh) * k)), (int((u + ww) * k), int((y1 - y) * k)), (255, 0, 255) if op.get('s') else (0, 0, 255), 2)
    if f.get('mr'): m = f['mr']; cv2.rectangle(g, (3, int((y1 - m['y1']) * k)), (w - 3, int((y1 - m['y0']) * k)), (255, 120, 0), 3)
    if f.get('rd'):
        y = int((y1 - f['rd']['y']) * k); cv2.line(g, (0, y), (w, y), (255, 0, 0), 2)
        for l in f['rd']['lots']: cv2.putText(g, (l.get('nom') or l['t'][:3]).encode('ascii', 'replace').decode()[:14], (int(l['u0'] * k) + 2, min(h - 4, y + 20)), 0, .45, (0, 200, 255), 1)
    return g
def tirage(n, graine, seuls=None):
    """[(secteur, immeuble, rang de façade)] tirés au hasard parmi toutes les façades sur rue de la ville, et leur nombre total"""
    L = []
    for p in sorted(os.listdir(R + '/public/ville/facades')):
        if not p.startswith('s_') or not p.endswith('.pk'): continue
        s = tuple(map(int, p[2:-3].split('_')))
        if seuls and s not in seuls: continue
        for k, v in lit(f'{R}/public/ville/facades/{p}').items():
            if k.startswith('t_'): L += [(s, b['id'], j) for b in v['im'] for j, f in enumerate(b['f']) if f['c'] == 0 and f['L'] > 5 and max(q[1] for q in f['p']) - min(q[1] for q in f['p']) > 7 and not b.get('mo')]
    return sorted(random.Random(graine).sample(L, min(n, len(L)))), len(L)
if __name__ == '__main__':
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 60; out = sys.argv[3] if len(sys.argv) > 3 else EQ + 'pl/ech'; os.makedirs(os.path.dirname(out), exist_ok=True)
    if len(sys.argv) > 2 and sys.argv[2].startswith('@'): L = [(tuple(s), i, j) for s, i, j in json.load(open(sys.argv[2][1:]))][:n]; N = len(L)      # mêmes façades qu'un comptage précédent (raw/eq_photo/pl/tirage60.json)
    else: L, N = tirage(n, int(sys.argv[2]) if len(sys.argv) > 2 else 1, {tuple(map(int, s.split(','))) for s in sys.argv[4].split(';')} if len(sys.argv) > 4 else None); cases = []; S = Sol(); et = {}; cur = None
    print(N, 'façades sur rue de plus de 5 m', flush=True)
    for i, (s, id_, j) in enumerate(L):
        if s != cur: cur = s; D = lit(f'{R}/public/ville/facades/s_{s[0]}_{s[1]}.pk'); B = {b['id']: b for k, v in D.items() if k.startswith('t_') for b in v['im']}; q = f'{VILLE}s_{s[0]}_{s[1]}.pkl'; src = {b['id']: b for T in pickle.load(open(q, 'rb')).values() for b in T} if os.path.exists(q) else {}
        if id_ not in B or j >= len(B[id_]['f']): print('absente :', s, id_, j, flush=True); continue
        b = B[id_]; f = b['f'][j]; ims = []; F = src[id_]['facades'][j] if id_ in src else None
        if F is not None and F['src'] and os.path.exists(F['src'][0]['tex']): ims.append(redresse(F, 16)[0])
        if F is not None:
            P = panos(); V = plan_vues([dict(F, cle='x')], np.nonzero(P['dens'] != 16)[0]).get('x', [])[:1]; w, h = max(1, round(F['L'] * 16)), max(1, round((F['v1'] - F['v0']) * 16))
            for k in V:
                im = _pano(k); x, z = float(P['x'][k]), float(P['z'][k]); U, Y = np.meshgrid((np.arange(w) + .5) / 16, F['v1'] - (np.arange(h) + .5) / 16); Q = np.stack([F['o'][0] + F['d'][0] * U.ravel(), Y.ravel(), F['o'][1] + F['d'][1] * U.ravel()], 1)
                if im is None: continue
                if P['dens'][k] == 99: o = P['pose'][k]; tg, rl_ = o[4:6]
                else: tg, rl_ = aplomb(im); ar = _aretes(F) if F['src'] and os.path.exists(f'{VILLE}blocs/H_{s[0] // 4}_{s[1] // 4}.npy') and secteur(*s) else None; y = float(S.h(x, z)[0]); o = pose_vraie(k, im, tg, rl_, [ar], y)[:4] if ar is not None else (x, y + HAUT, z, math.radians(float(P['cap'][k])))
                u, v = projette(Q, np.array(o[:3]), o[3], tg, rl_); ims.append(cv2.remap(im, u.reshape(h, w).astype(np.float32), v.reshape(h, w).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP))
        lo = f.get('lo'); page = cv2.imdecode(np.frombuffer(D[f'lo_{lo[0]}'], np.uint8), 1)[lo[2]:lo[2] + lo[4], lo[1]:lo[1] + lo[3]] if lo else np.full((8, 8, 3), 60, np.uint8); ims += [dessine(f, page), cv2.resize(page, (max(2, round(f['L'] * 16)), ims[0].shape[0] if ims else 200), interpolation=cv2.INTER_LINEAR)]
        e = 'composée' if f.get('syn') else 'partielle' if (f.get('q') or 0) < .72 else 'lue'; et[e] = et.get(e, 0) + 1; cases.append((f"{i} {f.get('r')} {id_}/{j} {b['an']} {e.replace('é', 'e')} {f.get('q')}", ims))
    print(et)
    for k in range(0, n, 15): planche(cases[k:k + 15], f'{out}_{k // 15}.jpg', W=1900, H=230)
