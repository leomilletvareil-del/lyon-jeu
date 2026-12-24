"""Files de circulation et mobilier relevé : le mobilier est à sa vraie place (plan au 10 cm), l'axe des rues est approché (OpenStreetMap). Là où un objet dur gêne une file, l'axe de public/ville/reseau.json s'écarte en douceur, du côté de la chaussée.
usage : files_libres.py [--ecrit]      (mesure par tools/sol/files_libres.mjs ; sans --ecrit : essai, rien n'est changé)"""
import json, os, subprocess, sys, math
import numpy as np
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); F = RAC + '/public/ville/reseau.json'; TK = '/home/claude/raw/eq_rues/tk/'; X0, Z0, C = -1280, -2176, 512; MARGE, TAMPON = .95, '/tmp/rues/files.json'
_t = {}
def trottoir(x, z):
    I, J = math.floor((x - X0) / C), math.floor((z - Z0) / C); k = (I, J)
    if k not in _t: f = f'{TK}{I}_{J}.npz'; _t[k] = np.load(f)['t'] if os.path.exists(f) else None
    return _t[k] is not None and _t[k][int(z - Z0 - J * C), int(x - X0 - I * C)] > 0
def mesure(): os.makedirs('/tmp/rues', exist_ok=True); r = subprocess.run(['node', RAC + '/tools/sol/files_libres.mjs', TAMPON, str(MARGE)], capture_output=True, text=True); print(r.stdout.strip().splitlines()[-1][:300]); return json.load(open(TAMPON))
def pousse(e, objets):
    """écarte la ligne e[8] (décimètres, est puis nord) des objets"""
    P = np.array(e[8], float).reshape(-1, 2) / 10 * [1, -1]; s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; L = s[-1]
    if L < 8: return None
    n = max(3, int(L / 3) + 1); u = np.unique(np.r_[np.linspace(0, L, n), s]); Q = np.stack([np.interp(u, s, P[:, i]) for i in (0, 1)], 1); t = np.gradient(Q, u, axis=0); t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]; N = np.stack([-t[:, 1], t[:, 0]], 1); d = np.zeros(len(u))
    for o in objets:
        i = int(np.argmin(np.hypot(*(Q - [o['x'], o['z']]).T))); v = np.array([o['fx'] - o['x'], o['fz'] - o['z']]); cote = float(np.sign(v @ N[i])) or 1.; besoin = MARGE + .12 - o['d']
        g = [trottoir(*(np.array([o['fx'], o['fz']]) + N[i] * c * (1.2 if c == cote else 2 * abs(v @ N[i]) + 2.2))) for c in (cote, -cote)]
        if g[0] and not g[1]: cote, besoin = -cote, 2 * o['r'] + 2 * max(o['d'], 0) + MARGE + .12 - max(o['d'], 0)     # la chaussée est de l'autre côté de l'objet
        if besoin > 2.4: continue
        w = np.cos(np.clip((u - u[i]) / 16., -1, 1) * math.pi / 2) ** 2; b = besoin * cote * w; d = np.where(np.abs(b) > np.abs(d), b, d)
    bord = np.minimum(u, L - u); d *= np.clip(bord / 5., 0, 1); Q = Q + N * d[:, None]                   # les carrefours ne bougent pas
    q = [Q[0]]; [q.append(p) for p in Q[1:-1] if np.hypot(*(p - q[-1])) > 1.2]; q.append(Q[-1]); return [int(round(v * 10)) for p in q for v in (p[0], -p[1])]
def retire(O):
    """bornes dressées au milieu d'une file (escamotables, ou disparues) : ôtées des paquets m_I_J.pk"""
    sys.path.insert(0, RAC + '/tools/ville'); import paquet; G = {}; [G.setdefault((o['I'], o['J']), []).append(o['i']) for o in O if o['nom'] in BORNES]
    for (I, J), l in G.items():
        g = f'{RAC}/public/ville/sol/m_{I}_{J}.pk'; d = paquet.lit(g); T = np.frombuffer(d['inst'], np.uint16).reshape(-1, 4); T = np.delete(T, l, 0); m = dict(d['meta'], n=len(T)); paquet.ecrit(g + '.tmp', {'meta': (m, 'json.gz'), 'inst': (T, 'bin.gz')}); os.replace(g + '.tmp', g)
    print('bornes ôtées', sum(map(len, G.values())), 'dans', len(G), 'secteurs')
BORNES = ('borne_ronde', 'borne_carree', 'borne_cube', 'borne_fonte', 'borne_pierre', 'potelet')
if __name__ == '__main__':
    R = json.load(open(F)); O = mesure(); av = len(O)
    for tour in range(3):
        G = {}; [G.setdefault(o['arete'], []).append(o) for o in O if o['nom'] not in BORNES]
        n = 0
        for k, l in G.items():
            if k < len(R['e']) and (p := pousse(R['e'][k], l)): R['e'][k][8] = p; n += 1
        if not n: break
        if '--ecrit' not in sys.argv: print('essai :', n, 'rues à écarter'); break
        json.dump(R, open(F + '.tmp', 'w'), ensure_ascii=False, separators=(',', ':')); os.replace(F + '.tmp', F); O = mesure()
    print('avant', av, 'après', len(O), [(o['nom'], o['rue'], round(o['x']), round(o['z']), round(o['d'], 2)) for o in O if o['nom'] not in BORNES][:14])
    if '--ecrit' in sys.argv and any(o['nom'] in BORNES for o in O): retire(O); O = mesure()
