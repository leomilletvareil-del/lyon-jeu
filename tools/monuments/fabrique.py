"""Fabrique les monuments : python3 fabrique.py [clés…]   puis rangement.py (vue de loin, secteurs, collisions, sommaire ; quelques secondes)
Sorties : public/ville/monuments/<cle>.glb (près) et /home/claude/raw/eq_monuments/etapes/<cle>.npz (moyen, loin, images, collisions)"""
import sys, os, subprocess, time, importlib
from monument import *
import glb, details, brut


def trouve(cle, genre):
    """fonction de détail d'un monument : le module le plus récent l'emporte"""
    for nom in ('sites', 'theatres', 'centre3', 'ville3', 'ponts2', 'centre2', 'details'):
        if os.path.exists(os.path.join(ICI, nom + '.py')):
            fn = getattr(importlib.import_module(nom), cle, None)
            if fn and fn.__module__ == nom: return fn                              # écrite dans ce module, pas importée d'un autre : sinon une vieille version passe devant la bonne
    return details.pont_auto if genre == 'pont' else details.auto if genre == 'batiment' else None


ETAPES = '/home/claude/raw/eq_monuments/etapes/'; os.makedirs(ETAPES, exist_ok=True)
DEST = os.path.join(JEU, 'public/ville/monuments/')
TOUT = [(k, 'batiment', v[0], v[1], v[2]) for k, v in BATIMENTS.items()] + [(k, 'objet', v[0], v[1], ()) for k, v in OBJETS.items()] + [(k, 'pont', v[0], v[1], ()) for k, v in PONTS.items()] + [(k, 'site', v, None, ()) for k, v in SITES_NOMS.items()]
NUM = {k[0]: i for i, k in enumerate(TOUT)}


def sommets(m, r, monde=None, ao=True):
    """-> dict d'attributs par coin + groupe par triangle"""
    n = normales_lissees(r); c = r.C.copy()
    k = r.O > 0
    if ao and k.any():
        occ = occlusion(r.P[k], n[k], monde.P if monde is not None else r.P); c[k] *= (1 - .82 * occ)[..., None]
    lu = r.N.copy(); v = np.nonzero((r.M == IDM['verre']) & (r.N == 0))[0]
    if len(v):                                                                    # une fenêtre = un seul tirage : pièces d'un seul tenant
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
        i, inv = soude(r.P[v].reshape(-1, 3), 5e-3); t = inv.reshape(-1, 3); _, lab = connected_components(coo_matrix((np.ones(2 * len(t)), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), shape=(len(i),) * 2), directed=False)
        lab = lab[t[:, 0]]; mil = r.centres()[v]; nb = np.bincount(lab); ce = np.stack([np.bincount(lab, mil[:, q]) for q in range(3)], 1) / np.maximum(nb, 1)[:, None]; h = np.sin(np.round(ce * 4) @ np.array([12.9898, 78.233, 37.719])) * 43758.5453; lu[v] = (1 + (h - np.floor(h)) * 254).astype(int)[lab]
    info = np.stack([np.zeros(len(r)), r.M, lu.clip(0, 255), r.O], 1).astype('u1')
    return dict(POSITION=r.P.reshape(-1, 3).astype('f4'), NORMAL=n.reshape(-1, 3).astype('f4'), TEXCOORD_0=r.V.reshape(-1, 2).astype('f4'),
                COLOR_0=np.c_[(c.reshape(-1, 3).clip(0, 1) * 255 + .5), np.full(len(r) * 3, 255)].astype('u1'), _INFO=np.repeat(info, 3, 0))


def indexe(at, k=None):
    """soude les coins identiques -> attributs, indices"""
    if k is not None: k = np.nonzero(k)[0] if np.asarray(k).dtype == bool else np.asarray(k); c = (k[:, None] * 3 + np.arange(3)).reshape(-1); at = {a: v[c] for a, v in at.items()}      # k : numéros de triangles (ou masque) -> leurs trois coins
    cle = np.c_[np.round(at['POSITION'] * 500).astype(np.int32), np.round(at['NORMAL'] * 60).astype(np.int32), np.round(at['TEXCOORD_0'] * 8192).astype(np.int32), at['COLOR_0'] // 6, at['_INFO']].astype(np.int32)
    v = np.ascontiguousarray(cle).view(np.dtype((np.void, cle.dtype.itemsize * cle.shape[1])))
    _, i, inv = np.unique(v, return_index=True, return_inverse=True)
    return {a: x[i] for a, x in at.items()}, inv.reshape(-1)


def allege(at, idx, n, nom, err=None, niv=None):
    f = f'/tmp/mon_{nom}'; brut.ecrit(f + '.e', at, idx); subprocess.run(['node', os.path.join(ICI, 'allege_niveaux.mjs'), f + '.e', f + '.s', str(n), str(err or 0), *([str(niv)] if niv else [])], check=True, stdout=subprocess.DEVNULL); r = brut.lit(f + '.s'); os.remove(f + '.e'); os.remove(f + '.s'); return r


def niveau(s, n):
    k = (s.K <= n) & (s.L >= n); r = s.prend(k); r.V = s.V[k]; return r


def collisions(m, s):
    """volume simple pour les tirs, la marche et l'escalade : gros œuvre du niveau lointain, 3 500 triangles au plus ; à part et jamais simplifiées, les surfaces où l'on marche : marches une à une, paliers, terrasses proches. m.solides : pièces ajoutées à la main"""
    def soude_(q):
        P = np.round(q.P.reshape(-1, 3) * 50).astype(np.int64); _, i, inv = np.unique(P, axis=0, return_index=True, return_inverse=True); idx = inv.reshape(-1, 3); ok = (idx[:, 0] != idx[:, 1]) & (idx[:, 1] != idx[:, 2]) & (idx[:, 0] != idx[:, 2]); return q.P.reshape(-1, 3)[i].astype('f4'), idx[ok], q.M[ok]
    n = s.normales()[:, 1]; a = s.aires(); V, idx, M = soude_(s.prend((s.L >= 2) & (s.K <= 2) & (a > .02)))
    if len(idx) > 3500:
        n0 = np.zeros((len(V), 3), 'f4'); n0[:, 1] = 1; at, idx2 = allege(dict(POSITION=V, NORMAL=n0, TEXCOORD_0=np.zeros((len(V), 2), 'f4')), idx.reshape(-1).astype('u4'), 3500, m.cle + '_c', None, .15); V2, idx2 = at['POSITION'], idx2.reshape(-1, 3)
        from scipy.spatial import cKDTree
        M = M[cKDTree(V[idx].mean(1)).query(V2[idx2].mean(1))[1]]; V, idx = V2, idx2
    W, jdx, N = soude_(joint([s.prend((s.L == 1) & (s.K == 0) & (n > .9) & (a > .12)), *getattr(m, 'solides', [])]))
    if len(jdx): V, idx, M = np.concatenate([V, W]), np.concatenate([idx, jdx + len(V)]), np.concatenate([M, N])
    return dict(V=V, I=idx.astype('u4'), M=M.astype('u1'))


def fabrique(cle):
    J = [('', time.process_time(), time.time())]; jalon = lambda n: J.append((n, time.process_time(), time.time())); t0 = time.time(); _, genre, nom, fichier, ids = TOUT[NUM[cle]]
    m = Monument(cle, nom, fichier, genre, ids, NUM[cle])
    fn = trouve(cle, genre)
    if fn: fn(m)
    if genre == 'batiment': m.socle()
    s = m.tout(); jalon('dessin')
    toits = np.isin(s.M, [IDM[x] for x in ('tuile', 'ardoise', 'metal_toit')])
    bas = np.percentile(s.P[..., 1].min(1), 2) + 9; dm = max(m.dens_mur, 46) if genre == 'batiment' and m.net else m.dens_mur          # photo gardée presque entière au pied des murs, où l'on passe ; un peu réduite plus haut
    dens = lambda t, tr: m.dens_toit if toits[tr].mean() > .5 else dm * (1. if s.P[tr][..., 1].min() < bas else .74)
    vitre = np.isin(s.M, [IDM[x] for x in ('verre', 'vitrail', 'eau', 'lumiere')])
    def traite(im, t, tr, lo):
        if IMGS[t].startswith('mem:') or not m.k_eq: return im
        px = np.sqrt(s.aires()[tr].sum() / max(atlas.aire2(s.U[tr]).sum(), 1e-6)); toit = toits[tr].mean() > .5; g = None; v = tr[vitre[tr]]
        if len(v):
            g = np.zeros(im.shape[:2], np.uint8)
            for p in np.round((s.U[v] - lo) * 16).astype(np.int32): cv2.fillConvexPoly(g, p, 1, cv2.LINE_8, 4)
            g = cv2.GaussianBlur(g.astype(np.float32), (3, 3), 0)
        return egalise(im, px, .5 if toit else m.k_eq, 150 if toit else m.cible, toit, garde=g)
    W = m.taille; img = atlas.construit(s, W, dens, 4, traite); jalon('atlas')
    pr = niveau(s, 0); mo = niveau(s, 1); lo = niveau(s, 2); prims = []; nt = [0] * 4; ap = sommets(m, pr); jalon('occlusion'); mats = [dict(name=cle, pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=0, roughnessFactor=.9))]
    for g in (0, 1):                                                             # gros œuvre puis pièces fines : deux maillages, le second sans ombre au loin
        k = np.nonzero(pr.G == g)[0]
        if len(k):
            a, idx = indexe(ap, k); I = idx.reshape(-1, 3); nul = (I[:, 0] == I[:, 1]) | (I[:, 1] == I[:, 2]) | (I[:, 0] == I[:, 2]); A_ = pr.aires()[k]
            if len(I) == len(k) and A_[nul].sum() < .004 * A_.sum(): idx = I[~nul].reshape(-1)                 # éclats de découpe refermés par la soudure : rien de visible, on les ôte ; une vraie perte de surface est refusée plus bas
            nt[g] = len(idx) // 3; a, idx = allege(a, idx, 0, cle, getattr(m, 'err', (.008, .010))[g]); nt[g + 2] = len(idx) // 3; prims.append(dict(nom=['gros', 'fin'][g], prims=[dict(attrs=a, idx=idx, mat=0)]))
    for q in prims:
        I = q['prims'][0]['idx'].reshape(-1, 3); plat = ((I[:, 0] == I[:, 1]) | (I[:, 1] == I[:, 2]) | (I[:, 0] == I[:, 2])).mean()
        if plat > .02: raise RuntimeError(f'{cle} : {plat:.0%} de triangles sans surface dans « {q["nom"]} »')
    tmp = f'/tmp/mon_{cle}.glb'; glb.ecrit(tmp, prims, [atlas.webp(img, m.__dict__.get('qualite', 80))], mats)
    subprocess.run(['node', os.path.join(ICI, 'compresse.mjs'), tmp, tmp + '.c.glb', '16'], check=True, stdout=subprocess.DEVNULL); os.remove(tmp); import shutil; shutil.copy(tmp + '.c.glb', DEST + cle + '.glb.part'); os.replace(DEST + cle + '.glb.part', DEST + cle + '.glb'); os.remove(tmp + '.c.glb')
    jalon('près'); nm, nl = getattr(m, 'tri', (14000, 1800) if genre != 'pont' else (9000, 1000)); am = allege(*indexe(sommets(m, mo)), nm, cle, None, .10); al = allege(*indexe(sommets(m, lo)), nl, cle, None, .6); ac = collisions(m, s); lo_, hi_ = s.boite()
    np.savez(ETAPES + cle + '.part.npz', **{'m_' + k: v for k, v in am[0].items()}, m_idx=am[1], **{'l_' + k: v for k, v in al[0].items()}, l_idx=al[1], **{'c_' + k: v for k, v in ac.items()}, img=cv2.resize(img, (512, 512), interpolation=cv2.INTER_AREA), lo=lo_, hi=hi_,
             nuit=np.array([*m.nuit['bas'], *m.nuit['haut'], m.nuit['force']]), format=2)
    os.replace(ETAPES + cle + '.part.npz', ETAPES + cle + '.npz'); jalon('moyen, loin, volumes')
    apercu_final(cle, s, img); jalon('aperçu'); print('  calcul (s) :', ', '.join(f'{b[0]} {b[1] - a[1]:.1f}' for a, b in zip(J[:-1], J[1:])), f'| en tout {J[-1][1] - J[0][1]:.0f} s de calcul', flush=True)
    print(f'{cle}: près {nt[0]}+{nt[1]} -> {nt[2]}+{nt[3]} tri, moyen {len(mo)} -> {len(am[1]) // 3}, loin {len(lo)} -> {len(al[1]) // 3}, {os.path.getsize(DEST + cle + ".glb") / 1024:.0f} Ko, {time.time() - t0:.0f} s', flush=True)


def vues_auto(s):
    """quatre points de vue sans réglage : deux vues d'ensemble, puis à 14 m et à 5 m de la plus grande façade, à hauteur d'homme"""
    lo, hi = s.boite(); ce = (lo + hi) / 2; r = np.hypot(*(hi - lo)[[0, 2]]) / 2; H = hi[1] - lo[1]; n = s.normales(); a = s.aires(); c = s.centres(); k = (np.abs(n[:, 1]) < .2) & (c[:, 1] < lo[1] + min(H, 25)); az = np.round(np.degrees(np.arctan2(n[:, 0], -n[:, 2])) / 10).astype(int) % 36
    b = np.bincount(az[k], a[k], 36).argmax() if k.any() else 18; t = np.radians(b * 10); nf = np.array([np.sin(t), 0, -np.cos(t)]); q = k & (az == b); d = c @ nf
    if q.any(): q &= d > d[q].max() - 5; cf = np.average(c[q], 0, a[q])
    else: cf = ce
    cote = np.array([-nf[2], 0, nf[0]]); D = max(1.75 * r, 1.5 * H) + 12; L = []
    for da, h in ((32, .45 * H + 8 + .12 * D), (212, .6 * H + 8 + .2 * D)): e = t + np.radians(da); L.append([ce[0] + np.sin(e) * D, lo[1] + h, ce[2] - np.cos(e) * D, ce[0], lo[1] + .42 * H, ce[2], 52])
    for e, g, h in ((14, 5, 6.5), (5, 2.5, 2.6)): p = cf + nf * e + cote * g; L.append([p[0], lo[1] + 1.8, p[2], cf[0] - cote[0] * g, lo[1] + min(h, H * .45), cf[2] - cote[2] * g, 66])
    return ';'.join(','.join(f'{x:.1f}' for x in q) for q in L)


def apercu_final(cle, s, img):
    """planche /tmp/v/ap_<cle>.jpg avec l'image finale ; points de vue dans vues.json : { cle: "x,y,z,cx,cy,cz,fov;…" } (y au-dessus du sol si le dernier champ est r)"""
    f = os.path.join(ICI, 'vues.json'); v = json.load(open(f)).get(cle) if os.path.exists(f) else None
    v = v or vues_auto(niveau(s, 0))
    from apercu import rend; q = niveau(s, 0); q.T[:] = enregistre('final_' + cle, img); q.U = q.V * np.array(img.shape[1::-1]); L = [[float(x) for x in w.split(',')] for w in v.split(';')]; ims = rend(q, [(w[:3], w[3:6], w[6] if len(w) > 6 else 60) for w in L], 900, 560, ss=1, ao=True)
    if len(ims) % 2: ims.append(np.zeros_like(ims[0]))
    os.makedirs('/tmp/v', exist_ok=True); cv2.imwrite(f'/tmp/v/ap_{cle}.jpg', np.vstack([np.hstack(ims[i:i + 2]) for i in range(0, len(ims), 2)]), [1, 88])


def lot(duree, liste='/home/claude/raw/eq_monuments/a_faire.txt'):
    """fabrique les clés inscrites dans la liste jusqu'à épuisement du temps, un monument par processus : la mémoire est rendue entre deux ; la liste se vide au fur et à mesure, rien n'est perdu en cas de coupure"""
    t0 = time.time(); lit = lambda: [x for x in open(liste).read().split('\n') if x] if os.path.exists(liste) else []
    while (L := lit()) and time.time() - t0 < duree:
        import fcntl
        with open('/tmp/mon_equipe', 'a') as v:
            try: fcntl.flock(v, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError: return print('photo de l’équipe en cours : place rendue', flush=True)
            c = L[0]; e = ETAPES + c + '.npz'; deja = os.path.exists('/tmp/v/refaire') and os.path.exists(e) and os.path.getmtime(e) > os.path.getmtime('/tmp/v/refaire')      # déjà refait par un.sh
            r = subprocess.run(['true'] if deja else [sys.executable, os.path.abspath(__file__), c])
        if r.returncode: print(c, 'ÉCHEC', r.returncode, flush=True)
        M = lit(); M.remove(c) if c in M else None; open(liste + '.t', 'w').write('\n'.join(M) + ('\n' if M else '')); os.replace(liste + '.t', liste)


def libere():
    """rend les images et les tableaux d'un monument"""
    import gc, soupe, maquette; soupe._cache.clear(); [soupe._MEM.pop(k) for k in list(soupe._MEM)]; maquette._bati.clear(); gc.collect()


if __name__ == '__main__':
    if '--lot' in sys.argv: lot(float(sys.argv[sys.argv.index('--lot') + 1]))
    else:
        d = '/tmp/v/dabord'; urgent = open(d).read().split() if os.path.exists(d) else []; os.remove(d) if urgent else None      # clés urgentes, faites avant la demande en cours
        for c in (urgent + sys.argv[1:] or [k[0] for k in TOUT]):
            fabrique(c); libere(); import resource; print(f'  mémoire au plus haut : {resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024:.0f} Mo', flush=True)
