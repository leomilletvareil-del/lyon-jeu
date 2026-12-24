"""Assemble chaque avatar : maillage unique, 56 os communs, expression adoucie, paupières, options (manteau, écharpe…).
Sortie : /home/claude/raw/eq_gens/etape/<id>.npz, relue par lod.mjs puis emballe.py.
usage : python3 tools/gens/avatars.py [id…]"""
import sys, json, os, time
from commun import *
import habits
from scipy.spatial import cKDTree
from habits import PAGE, OPT, haut4
from garde_robe import GARDE_ROBE

COIN = {'glasses': (0.74, 0.86, 0.25, 0.125), 'hat': (0.74, 0.78, 0.25, 0.21)}    # place libre de la texture de tête (x, y, l, h)

def assemble(ident):
    cfg = GARDE_ROBE[ident]; noms, R, prims = lit_brut(ident); sx = SEXE(ident); vers = np.array([OS.index(os_vers(n)) for n in noms])
    oe = (R['LEye'][:3, 3] + R['REye'][:3, 3]) / 2; R['Paupieres'] = np.eye(4); R['Paupieres'][:3, 3] = oe
    for e in ('LEye', 'REye'): m = np.eye(4); m[:3, 3] = R[e][:3, 3]; R[e] = m
    Ps, Ns, UV, Ws, Tr, pg, Mi = [], [], [], [], [], [], []; n0 = 0; amp = 0
    for p in prims:
        if p['mat'] in set(('pistol', 'equipment', 'equpiment') + tuple(cfg.get('retire', ()))) - set(cfg.get('garde', ())): continue
        W = np.zeros((len(p['P']), len(OS))); 
        for k in range(4): np.add.at(W, (np.arange(len(W)), vers[p['J'][:, k]]), p['w'][:, k])
        W /= W.sum(1, keepdims=True); P = p['P'].copy(); M = p['M']; mim = np.zeros((len(P), 6))
        if p['mat'] == 'head' and M:
            # mimiques rendues symétriques : sourire et sourcils, gardées par sommet pour animer le visage de près
            ou = cKDTree(P).query(P * [-1, 1, 1])[1]; sym = lambda D: (D + D[ou] * [-1, 1, 1]) / 2
            so = sym(M['MouthSmileLeft'] + M['MouthSmileRight'] + .7 * (M['CheekSquintLeft'] + M['CheekSquintRight']) + .35 * (M['EyeSquintLeft'] + M['EyeSquintRight'])); br = sym(M['BrowInnerUp'] + .8 * (M['BrowOuterUpLeft'] + M['BrowOuterUpRight'])); mim = np.hstack([so, br]); P += so * cfg.get('sourire', 0.2) * .45 + br * .08
            for cote in ('Left', 'Right'):
                D = M['EyeBlink' + cote]; c = R[cote[0] + 'Eye'][:3, 3]; v = np.where(D[:, 1] < -0.0006)[0]
                a0 = np.arctan2(P[v, 1] - c[1], P[v, 2] - c[2]); a1 = np.arctan2(P[v, 1] + D[v, 1] - c[1], P[v, 2] + D[v, 2] - c[2]); da = a0 - a1; mx = np.percentile(da, 92); amp = max(amp, mx)
                f = np.clip(da / mx, 0, 1); W[v] *= (1 - f)[:, None]; W[v, OS.index('Paupieres')] += f
        uv = p['uv'].copy(); page = {'body': 0, 'head': 1, 'opacity': 2}.get(p['mat'], 1)
        if p['mat'] in {**COIN, **cfg.get('coin', {})}: x, y, l, h = {**COIN, **cfg.get('coin', {})}[p['mat']]; uv = np.clip(uv, 0, 1) * [l, h] + [x, y]
        Ps.append(P); Ns.append(p['N']); UV.append(uv); Ws.append(W); Tr.append(p['tri'] + n0); pg.append(np.full(len(P), page)); Mi.append(mim); n0 += len(P)
    P, N, UV, W, tri, page, mim = map(np.concatenate, (Ps, Ns, UV, Ws, Tr, pg, Mi))
    B, w4 = haut4(W); info_prims = (prims, vers); base = dict(P=P, N=N, uv=UV, tri=tri, B=B, W=w4, page=page, opt=np.zeros(len(P), int), cache=np.zeros(len(P), int), mim=mim)
    info = dict(id=ident, sexe=sx, paupiere=float(amp), repos={o: R[o] for o in OS})
    info['_prims'] = info_prims; return base, W, R, cfg, info

def ajoute(base, piece):
    n = len(base['P']); m = len(piece['P']); f = lambda v: np.full(m, v) if np.isscalar(v) else v
    for k in ('P', 'N', 'uv', 'B', 'W'): base[k] = np.concatenate([base[k], piece[k]])
    base['mim'] = np.concatenate([base['mim'], np.zeros((m, 6))]); base['page'] = np.concatenate([base['page'], f(piece['page'])]); base['opt'] = np.concatenate([base['opt'], f(piece['opt'])]); base['cache'] = np.concatenate([base['cache'], f(piece.get('cache', 0))]); base['tri'] = np.concatenate([base['tri'], piece['tri'] + n])

def fait(ident):
    t = time.time(); base, W, R, cfg, info = assemble(ident); prims, vers = info.pop('_prims')
    if cfg.get('gilet'):                                                 # uniforme de police : gilet et ceinture, page 2 « raide »
        import uniforme
        for q in (uniforme.gilet(ident, base, R, **(cfg['gilet'] if isinstance(cfg['gilet'], dict) else {})), uniforme.ceinture(prims, vers) if cfg.get('ceinture') else None):
            if q: n0 = len(base['P']); ajoute(base, q); W = np.concatenate([W, np.zeros((len(q['P']), W.shape[1]))]); [np.add.at(W, (np.arange(n0, len(W)), q['B'][:, e]), q['W'][:, e]) for e in range(q['B'].shape[1])]
    nb = len(base['tri']); bodyV = base['page'] == 0; P0, tri0 = base['P'].copy(), base['tri'].copy()
    genre = cfg.get('manteau'); champ = None
    if genre:
        num = np.cumsum(bodyV) - 1; c, champ = habits.manteau(genre, P0[bodyV], num[tri0[bodyV[tri0].all(1)]], W[bodyV], R)
        # le corps caché sous le manteau (bit 0) : torse et bras bien à l'intérieur du volume
        g = (P0 - champ['lo']) / champ['h']; from_ = ndimage_map(champ['f'], g); dedans = (from_ < -0.004) & (base['page'] != 1); dedans |= (from_ < -0.012); dedans |= (base['page'] == 1) & (P0[:, 1] < R['Neck'][1, 3] - .07) & (from_ < .014); dedans &= P0[:, 1] > R['Pelvis'][1, 3] * .80; base['cache'][dedans] |= 1
        if cfg.get('manteau_toujours'):
            habits.sort_cheveux(base, len(P0), champ, .026 if genre == 'doudoune' else .010); bas = (base['page'] == 2) & ((base['P'][:, 1] < R['Neck'][1, 3] - .075) | ((base['P'][:, 2] < -.02) & (base['P'][:, 1] < R['Neck'][1, 3] + .02))) if genre == 'doudoune' else np.zeros(len(base['P']), bool); base['tri'] = base['tri'][~bas[base['tri']].any(1)]  # sous le col épais, les pointes ressortaient plus bas dans le dos
            c['opt'] = 0; vu = ~((base['cache'][base['tri']] & 1).min(1) > 0); base['tri'] = base['tri'][vu]; base['cache'] &= ~1
        ajoute(base, c)
    base['_toujours'] = None if not cfg.get('manteau_toujours') else 1
    for nom in ('echarpe', 'bonnet', 'sacados', 'sac', 'telephone', 'parapluie', 'tablier'):
        if cfg.get(nom, nom in ('telephone', 'parapluie', 'echarpe')) and hasattr(habits, nom):
            r = getattr(habits, nom)(base, P0, tri0, W, R, champ, info, cfg)
            for q in (r if isinstance(r, list) else [r]): ajoute(base, q)
    os.makedirs(BRUT + 'etape', exist_ok=True); base.pop('_toujours'); np.savez_compressed(BRUT + f'etape/{ident}.npz', **base)
    info['repos'] = {k: v.tolist() for k, v in info['repos'].items()}; info['tri'] = [nb, len(base['tri'])]; json.dump(info, open(BRUT + f'etape/{ident}.json', 'w'))
    print(ident, 'corps', nb, 'total', len(base['tri']), 'cachés', int(base['cache'][:len(P0)].sum()), 'paupière', round(info['paupiere'], 2), f'{time.time() - t:.1f} s', flush=True)

def ndimage_map(f, g):
    from scipy.ndimage import map_coordinates
    return map_coordinates(f, g.T, order=1, mode='constant', cval=0.05)

if __name__ == '__main__':
    for i in sys.argv[1:] or CHOISIS: fait(i)
