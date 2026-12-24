"""Écrit public/assets/gens/ : base.pk (squelettes, animations, niveaux lointains, textures 512) et pres_<n>.pk (maillages fins et textures 1024, 4 avatars par paquet).
usage : python3 tools/gens/emballe.py [base] [pres]"""
from commun import *
from garde_robe import *
from anims_choix import CLIPS, prepare, squelette, NB, longueurs
from textures import F, vlin
from PIL import Image
import io, paquet
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
S_ = BRUT + 'paquets/'; PUB = RAC + '/public/assets/gens/'; PAR = 4                # tout est préparé à part, puis mis en service d'un coup : jamais une base neuve avec d'anciens modèles fins
FEM = {'h': 'h', 'f': 'f'}; TYPE = {'h': 'male-adult-07', 'f': 'female-adult-05'}
def webp(im, q, qa=80, taille=None, plancher=False):
    """plancher : masque de teinte ramené dans 64..255 (un alpha nul ferait perdre la couleur au redimensionnement)."""
    if not isinstance(im, Image.Image): im = Image.open(im)
    if plancher: a = np.array(im); a[..., 3] = 64 + a[..., 3].astype(int) * 191 // 255; im = Image.fromarray(a, 'RGBA')
    if taille: a = np.array(im); im = Image.fromarray(np.dstack([cv2.resize(a[..., k], (taille, taille), interpolation=cv2.INTER_AREA) for k in range(a.shape[2])]), im.mode)
    b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6, alpha_quality=qa, exact=True); return b.getvalue()
u16 = lambda x, a, b: np.clip(np.round((x - a) / (b - a) * 65535), 0, 65535).astype(np.uint32)
def octa(N, bits):
    n = N / (np.abs(N).sum(1, keepdims=True) + 1e-12); xy = np.where(n[:, 2:] < 0, (1 - np.abs(n[:, [1, 0]])) * np.where(n[:, :2] >= 0, 1, -1), n[:, :2]); m = 2 ** bits - 1; return np.clip(np.round((xy * .5 + .5) * m), 0, m).astype(np.uint32)

def drapeaux(i, b):
    cfg = GARDE_ROBE[i]; tex = json.load(open(BRUT + f'etape/{i}.tex.json')); n = len(b['P']); fem = 'female' in i
    corps = np.array(Image.open(F + f'{i}_corps.png')); tete = np.array(Image.open(F + f'{i}_tete.png').convert('RGB')); px = np.clip((b['uv'] * 1024).astype(int), 0, 1023); pg = b['page']; zone = np.zeros(n, int)
    bo = cfg.get('bas_boite', F_BAS if fem else H_BAS); bas = np.zeros(n, bool)
    for x0, y0, x1, y1 in bo: bas |= (b['uv'][:, 0] >= x0) & (b['uv'][:, 0] <= x1) & (b['uv'][:, 1] >= y0) & (b['uv'][:, 1] <= y1)
    zone[pg == 0] = np.where(bas[pg == 0] & bool(cfg.get('bas')), 2, 1)
    if cfg.get('bas'):      # la boîte du bas déborde un peu sur les manches : ni bras ni poitrine ne prennent la teinte du pantalon, et un morceau presque entier d'une teinte la prend toute
        haut = [k for k, o in enumerate(OS) if any(x in o for x in ('UpperArm', 'Forearm', 'Clavicle', 'Spine1', 'Spine2', 'Neck'))]; zone[(pg == 0) & np.isin(b['B'][:, 0], haut)] = 1
        t = b['tri'][pg[b['tri'][:, 0]] == 0]; e = np.concatenate([t[:, :2], t[:, 1:]]); _, c = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False); P = b['P']; ai = np.linalg.norm(np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]]), axis=1)
        tot = np.bincount(c[t[:, 0]], ai, minlength=c.max() + 1); f = np.bincount(c[t[:, 0]], ai * (zone[t] == 2).mean(1), minlength=c.max() + 1) / np.maximum(tot, 1e-9); zone[(pg == 0) & (f[c] > 0) & (f[c] < .12)] = 1; zone[(pg == 0) & (f[c] > .88)] = 2
    lab = lambda c: cv2.cvtColor(np.asarray(c, np.uint8).reshape(1, -1, 3), cv2.COLOR_RGB2LAB)[0].astype(float); ref = lab([tex['peau']])[0]; peau = np.zeros(n, int)
    for p, im in ((0, corps), (1, tete)):
        s = pg == p; c = lab(im[px[s, 1], px[s, 0], :3]); d = np.hypot(c[:, 1] - ref[1], c[:, 2] - ref[2]); ok = (d < 13) & (np.abs(c[:, 0] - ref[0]) < 75); ok &= (corps[px[s, 1], px[s, 0], 3] < 100) if p == 0 else True; peau[s] = ok
    mains = np.isin(b['B'][:, 0], [k for k, o in enumerate(OS) if 'Hand' in o or 'Finger' in o]) & (pg == 0); peau[mains] = 1
    ox, oy = cfg.get('oeil', (.262, .932)); oeil = (pg == 1) & (np.hypot(b['uv'][:, 0] - ox, b['uv'][:, 1] - oy) < .068); peau[oeil] = 0
    return pg, zone, peau, oeil.astype(int) + 2 * ((pg == 2) & bool(cfg.get('gilet')))                          # bit 11 : page 2 « raide » (gilet, ceinture), ni cheveux ni transparence

def lit_etape(i):
    """Avatar assemblé ; les manches de chemise sont cachées sous celles du manteau (elles ressortaient au pli du coude)."""
    b = dict(np.load(BRUT + f'etape/{i}.npz')); cfg = GARDE_ROBE[i]
    if not cfg.get('manteau'): return b
    R = {k: np.array(v) for k, v in json.load(open(BRUT + f'etape/{i}.json'))['repos'].items()}; P, B, pg = b['P'], b['B'][:, 0], b['page']; corps = (pg == 0) & (b['opt'] == 0); man = np.isin(pg, (4, 5, 6)); cov = np.zeros(len(P), bool); long = np.zeros(len(P), bool)
    for c in 'LR':
        a = R[c + ' Forearm'][:3, 3]; d = R[c + ' Hand'][:3, 3] - a; t = (P - a) @ d / (d @ d); f = OS.index(c + ' Forearm'); m = man & np.isin(B, (f, OS.index(c + ' Hand')))
        if m.sum() < 20: continue
        fin = np.percentile(t[m], 97); cov |= corps & (B == OS.index(c + ' UpperArm')); cov |= corps & (B == f) & (t < fin - .07); long |= corps & np.isin(B, (f, OS.index(c + ' Hand'))) & (t < fin + .012)
    if cfg.get('manteau_toujours'):      # le torse et le bas du cou ne se voient jamais sous un manteau qu'on ne quitte pas : ils ressortaient par l'encolure
        dev = man & (np.abs(P[:, 0]) < .035) & (P[:, 2] > 0); y0 = P[dev, 1].max() - .055; cov |= np.isin(pg, (0, 1)) & (b['opt'] == 0) & (P[:, 1] < y0) & (P[:, 1] > .95) & np.isin(B, [k for k, o in enumerate(OS) if o.startswith('Spine') or o == 'Neck' or 'Clavicle' in o])
    if cfg.get('manteau_toujours'): b['tri'] = b['tri'][~(cov[b['tri']].any(1) & (cov | long)[b['tri']].all(1))]      # y compris les longs triangles qui vont du coude au poignet
    else: b['cache'] = b['cache'].copy(); b['cache'][cov] |= 1
    b['couvert'] = cov if cfg.get('manteau_toujours') else np.zeros(len(P), bool); return b

def segments(tri, b):
    """Range les triangles par segment : 0 toujours, 1 caché sous le manteau, 2 caché sous le bonnet, 3.. options 1..7."""
    op = b['opt'][tri[:, 0]]; ca = np.bitwise_and.reduce(b['cache'][tri], 1); s = np.where(op > 0, op + 2, np.where(ca & 1, 1, np.where(ca & 2, 2, 0))); o = np.argsort(s, kind='stable'); return tri[o], [int((s == k).sum()) for k in range(10)], s[o]
def separe(tri, sg, n):
    """Un sommet n'appartient qu'à un segment : renvoie (triangles renumérotés, sommet d'origine, segment du sommet)."""
    c, inv = np.unique(tri.ravel() * 16 + np.repeat(sg, 3), return_inverse=True); return inv.reshape(-1, 3), c // 16, c % 16
drap = lambda fl, src, sg: (fl[0][src] | sg << 3 | fl[1][src] << 7 | fl[2][src] << 9 | fl[3][src] << 10).astype(np.uint32)

def doigts_poses(b, R, sexe):
    """Positions des doigts légèrement repliés, collées à l'os de la main (niveaux lointains)."""
    q = np.load(BRUT + f"npz/{CLIPS['marche'][FEM[sexe]]}.npz")['q'].mean(0); q /= np.linalg.norm(q, axis=1, keepdims=True); P = b['P'].copy(); N = b['N'].copy(); G = {}
    for k in range(NB):
        o = OS[k]
        if 'Hand' in o: G[k] = R[o]
        elif 'Finger' in o: l = np.linalg.inv(R[OS[IP[k]]]) @ R[o]; l[:3, :3] = q2m(q[k]); G[k] = G[IP[k]] @ l
    D = {k: G[k] @ np.linalg.inv(R[OS[k]]) for k in G}; out = np.zeros_like(P); on = np.zeros_like(N); s = np.isin(b['B'], list(D)).any(1)
    for e in range(4):
        for k in D: m = (b['B'][:, e] == k); w = b['W'][m, e:e + 1]; out[m] += w * (P[m] @ D[k][:3, :3].T + D[k][:3, 3]); on[m] += w * (N[m] @ D[k][:3, :3].T)
        m = ~np.isin(b['B'][:, e], list(D)); out[m] += b['W'][m, e:e + 1] * P[m]; on[m] += b['W'][m, e:e + 1] * N[m]
    P[s] = out[s]; N[s] = on[s] / (np.linalg.norm(on[s], axis=1, keepdims=True) + 1e-9); return P, N

def proche(i):
    b = lit_etape(i); fl = drapeaux(i, b); tri, seg, sg = segments(b['tri'], b); tri, src, sv = separe(tri, sg, len(b['P'])); d_ = drap(fl, src, sv); P, N, uv = b['P'][src], b['N'][src], b['uv'][src]; n = len(P); A = np.zeros((n, 8), np.uint32); x = u16(P, np.array([-1.4, -.3, -1.4]), np.array([1.4, 2.5, 1.4])); t = u16(uv, -.25, 1.75); o = octa(N, 16)
    A[:, 0] = x[:, 0] | x[:, 1] << 16; A[:, 1] = x[:, 2] | d_ << 16; A[:, 2] = t[:, 0] | t[:, 1] << 16; A[:, 3] = o[:, 0] | o[:, 1] << 16; w = np.round(b['W'][src] * 255).astype(int); w[:, 0] += 255 - w.sum(1); B = b['B'][src].astype(np.uint32); w = w.astype(np.uint32)
    A[:, 4] = B[:, 0] | B[:, 1] << 8 | B[:, 2] << 16 | B[:, 3] << 24; A[:, 5] = w[:, 0] | w[:, 1] << 8 | w[:, 2] << 16 | w[:, 3] << 24
    m = b['mim'][src]; d = np.clip(np.round(m / .016 * 511), -511, 511).astype(int) + 512; A[:, 6] = d[:, 0] | d[:, 1] << 10 | d[:, 2] << 20; A[:, 7] = d[:, 3] | d[:, 4] << 10 | d[:, 5] << 20      # mimiques : sourire, sourcils
    return A, tri, seg, b, fl

BARY = np.array([(a, b, 6 - a - b) for a in range(7) for b in range(7 - a)], float) / 6; BARY = BARY * .94 + .02
def ilots(b, pg, t=1024):
    """Carte des îlots de texture d'une page : chaque morceau de vêtement ou de visage porte son numéro, élargi de quelques points."""
    im = np.zeros((t, t), np.uint8); T = b['tri'][b['page'][b['tri'][:, 0]] == pg]; Q = np.round(b['uv'][T] * t).astype(np.int32); Q = Q[((Q >= -2) & (Q <= t + 2)).all((1, 2))]
    for q in Q: cv2.fillConvexPoly(im, q, 1)
    n, L = cv2.connectedComponents(im, connectivity=8); L = L.astype(np.uint16)
    for _ in range(4): L = np.where(L == 0, cv2.dilate(L, np.ones((3, 3), np.uint8)), L)
    return L
def recoud(tri, b, fl, A, atlas):
    """La simplification tire parfois un triangle d'un morceau de texture à un autre (entaille sombre au dos d'un bras) : on le ramène dans le morceau d'un de ses coins, avec trois sommets à lui."""
    b2 = {k: b[k] for k in ('opt', 'cache', 'page')}; page = b['page'][tri[:, 0]]; tri = tri.copy(); N = 0; uv = b['uv']
    for pg in (0, 1, 4, 5, 6):
        m = np.where(page == pg)[0]
        if not len(m): continue
        L = ilots(b, pg); t = len(L); lit = lambda q: L[np.clip((q[..., 1] * t).astype(int), 0, t - 1), np.clip((q[..., 0] * t).astype(int), 0, t - 1)]; U = uv[tri[m]]; dans = ((U > -.01) & (U < 1.01)).all((1, 2)); coin = lit(U); hors = lambda V: (lit(np.einsum('sk,nkd->nsd', BARY, V))[:, :, None] != coin_[:, None, :]).mean(1)
        coin_ = coin; f = hors(U); mal = np.where(dans & (f.min(1) > .10))[0]
        if not len(mal): continue
        V = U[mal]; coin_ = coin[mal]; pris = np.zeros(len(mal), bool); sort = V.copy()
        for e in (.8, .65, .5, .35, .2, .08, .02):
            for c in range(3):
                W = V[:, c:c + 1] + e * (V - V[:, c:c + 1]); g = hors(W)[:, c]; ok = ~pris & (g <= .03) & (coin_[:, c] > 0); sort[ok] = W[ok]; pris |= ok
        q = m[mal[pris]]; src = tri[q].ravel(); n0 = len(A); X = A[src].copy(); w = sort[pris].reshape(-1, 2) * (atlas if pg == 1 else [1, 1]); w = u16(w, -.25, 1.75); X[:, 2] = w[:, 0] | w[:, 1] << 16; A = np.vstack([A, X]); b2 = {k: np.concatenate([v, v[src]]) for k, v in b2.items()}; fl = tuple(np.concatenate([v, v[src]]) for v in fl); tri[q] = np.arange(n0, n0 + len(src)).reshape(-1, 3); N += len(q)
    return tri, b2, fl, A, N

def loin(i, b, fl, sexe, R):
    P, N = doigts_poses(b, R, sexe); W = np.zeros((len(P), 22)); vers = np.arange(56)
    for k in range(22, 56): vers[k] = OS.index('L Hand') if OS[k].startswith('L F') else OS.index('R Hand') if OS[k].startswith('R F') else OS.index('Head')
    for e in range(4): np.add.at(W, (np.arange(len(P)), vers[b['B'][:, e]]), b['W'][:, e])
    B = np.argsort(-W, 1)[:, :2]; w = np.take_along_axis(W, B, 1); w0 = np.round(w[:, 0] / w.sum(1) * 63).astype(np.uint32); x = u16(P, np.array([-1.4, -.3, -1.4]), np.array([1.4, 2.5, 1.4])); uv = b['uv'].copy(); pg = b['page']
    uv[pg == 1] = uv[pg == 1] * [1, .625]; uv[pg == 2] = np.clip(uv[pg == 2], .004, .996) * [1, .375] + [0, .625]; t = u16(uv, -.25, 1.75); o = octa(N, 8); A = np.zeros((len(P), 4), np.uint32)
    A[:, 0] = x[:, 0] | x[:, 1] << 16; A[:, 1] = x[:, 2] | o[:, 0] << 16 | o[:, 1] << 24; A[:, 2] = t[:, 0] | t[:, 1] << 16; A[:, 3] = B[:, 0].astype(np.uint32) | B[:, 1].astype(np.uint32) << 5 | w0 << 10
    out = []
    for k in (1, 2):
        tri = np.fromfile(BRUT + f'etape/{i}.lod{k}.bin', '<u4').reshape(-1, 3).astype(int); tri = tri[~b['couvert'][tri].all(1)] if 'couvert' in b else tri; tri, b2, f2, A2, nb = recoud(tri, b, fl, A, [1, .625]); RECOUSUS[k - 1] += nb; tri, seg, sg = segments(tri, b2); tri, src, sv = separe(tri, sg, len(A2)); V = A2[src].copy(); V[:, 3] |= drap(f2, src, sv) << 16; out.append((V, tri, seg))
    return out

RECOUSUS = [0, 0]
ecarts = lambda T: np.diff(T.ravel().astype('<u2'), prepend=np.uint16(0)).astype('<u2').view(np.uint8).reshape(-1, 2).T.tobytes()      # indices : différences, octets séparés
colonnes = lambda A: np.ascontiguousarray(A.T).astype('<u4').view(np.uint8).reshape(A.shape[1], len(A), 4).transpose(0, 2, 1).tobytes()      # octets rangés par poids : se compresse mieux

def base():
    it = {}; sq = {}
    for s, i in TYPE.items():
        _, R, _ = lit_brut(i); oe = (R['LEye'][:3, 3] + R['REye'][:3, 3]) / 2; R['Paupieres'] = np.eye(4); R['Paupieres'][:3, 3] = oe
        for e in ('LEye', 'REye'): m = np.eye(4); m[:3, 3] = R[e][:3, 3]; R[e] = m
        sq[s] = dict(pos=[np.round(R[o][:3, 3], 5).tolist() for o in OS], rot=[np.round(m2q(R[o]), 6).tolist() for o in OS])
    clips = {}; B = []; off = 0
    for s in 'hf':
        R = squelette(TYPE[s])
        for nom, c in CLIPS.items():
            q, t, inf = prepare(nom, s, R); n = len(q); Q = np.round(q * 32767).astype(np.int16); D = Q.copy(); D[1:] = Q[1:] - Q[:-1]; B.append(D.transpose(1, 2, 0).astype('<i2').tobytes()); clips.setdefault(nom, {})[s] = dict(n=n, off=off, t=np.round(t, 4).ravel().tolist(), **{k: (float(v) if k in ('vitesse', 'orteil') else v) for k, v in inf.items()}); off += n * NB * 4
    it['anims.bin'] = (b''.join(B), 'bin.gz'); av = []; geo = []; io_ = 0
    for k, i in enumerate(CHOISIS):
        A, tri, seg, b, fl = proche(i); inf = json.load(open(BRUT + f'etape/{i}.json')); tex = json.load(open(BRUT + f'etape/{i}.tex.json')); cfg = GARDE_ROBE[i]; R = {o: np.array(m) for o, m in inf['repos'].items()}; L = loin(i, b, fl, inf['sexe'], R); lo = []
        for V, T, sg in L: geo += [colonnes(V), ecarts(T)]; lo.append(dict(v=len(V), t=len(T), seg=sg))
        ops = [bool(x) for x in seg[3:]]; av.append(dict(id=i, sexe=inf['sexe'], role=cfg.get('role'), age=cfg.get('age'), paupiere=round(inf['paupiere'], 3), genre=cfg.get('manteau'), couvert=bool(cfg.get('manteau_toujours')), bonnet=cfg.get('bonnet', 0), options=ops, teintes={z: tex[z] for z in ('haut', 'bas') if z in tex}, loin=lo, pres=k // PAR, tri=len(tri)))
        it[f'{i}.corps'] = (webp(F + f'{i}_loin_corps.png', 78, plancher=True), 'webp'); it[f'{i}.tete'] = (webp(F + f'{i}_loin_tete.png', 80), 'webp')
    coins = sum(l['t'] * 3 for a in av for l in a['loin']); gros = max((n, a['id'], k + 1) for a in av for k, l in enumerate(a['loin']) for n in l['seg'])
    # src/gens/figures.js range « premier coin » sur 20 bits et « nombre de triangles d'un segment » sur 12 bits
    if coins > 1048575: raise SystemExit(f"TROP DE PERSONNAGES : {coins} coins de triangles lointains pour {len(av)} avatars, le lecteur (figures.js, uSeg) n'en adresse que 1 048 575. Retirer des avatars ou baisser CIBLE dans lod.mjs.")
    if gros[0] > 4095: raise SystemExit(f"SEGMENT TROP LOURD : {gros[1]}, niveau {gros[2]}, {gros[0]} triangles ; figures.js n'en compte que 4 095 par segment. Baisser CIBLE dans lod.mjs.")
    print("triangles recousus, moyen et loin :", RECOUSUS); print(f"table lointaine : {coins} coins sur 1 048 575, segment le plus lourd {gros[0]} triangles sur 4 095 ({gros[1]})"); it['loin.bin'] = (b''.join(geo), 'bin.gz')
    for n in ('acc', 'manteau', 'doudoune', 'parka'):
        it[f'commun.{n}'] = (webp(F + f'commun_{n}.png', 80, 90, plancher=True), 'webp'); it[f'commun.{n}_n'] = (webp(F + f'commun_{n}_n.png', 82), 'webp')
    it['info.json'] = (dict(os=OS, parents=IP, nb=NB, squelettes=sq, clips=clips, avatars=av, par=PAR), 'json.gz'); os.makedirs(S_, exist_ok=True); paquet.ecrit(S_ + 'base.pk', it); print('base.pk', os.path.getsize(S_ + 'base.pk') // 1024, 'Ko ; anims', {k: len(v[0]) // 1024 for k, v in it.items() if k in ('anims.bin', 'loin.bin')}, 'Ko bruts')

def pres():
    tot = 0
    for g in range(0, len(CHOISIS), PAR):
        it = {}
        for i in CHOISIS[g:g + PAR]:
            A, tri, seg, b, fl = proche(i); j = GARDE_ROBE[i].get('role') == 'joueur'; it[f'{i}.v'] = (colonnes(A), 'bin.gz'); it[f'{i}.i'] = (ecarts(tri), 'bin.gz'); it[f'{i}.json'] = (dict(v=len(A), t=len(tri), seg=seg), 'json')
            it[f'{i}.corps'] = (webp(F + f'{i}_corps.png', 86, 85, plancher=True), 'webp'); it[f'{i}.tete'] = (webp(F + f'{i}_tete.png', 88), 'webp'); it[f'{i}.cheveux'] = (webp(F + f'{i}_cheveux.png', 64, 65, taille=768), 'webp'); it[f'{i}.corps_n'] = (webp(F + f'{i}_corps_n.png', 74), 'webp'); it[f'{i}.tete_n'] = (webp(F + f'{i}_tete_n.png', 70), 'webp')
        n = S_ + f'pres_{g // PAR}.pk'; paquet.ecrit(n, it); tot += os.path.getsize(n)
    print('pres', tot // 1024, 'Ko')

if __name__ == '__main__':
    q = sys.argv[1:] or ['base', 'pres']
    if 'base' in q: base()
    if 'pres' in q: pres()
    os.makedirs(PUB, exist_ok=True); L = sorted(n for n in os.listdir(S_) if n.endswith('.pk')); [os.replace(S_ + n, PUB + n) for n in L]; print('en service :', len(L), 'paquets')
