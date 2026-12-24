"""Voyageurs et conducteurs figés, vus à travers les vitres : corps de l'équipe MOUVEMENT (Rocketbox, licence MIT, voir docs/credits/gens.md) posés assis, au volant ou debout,
couleurs des images rangées dans les sommets. Origine : milieu du bassin ; z devant, y en haut, x à gauche.
    cd tools/vehicules && nice python3 -W ignore voyageurs.py  ->  atelier/voyageurs.glb, puis  node tools/vehicules/compresse.mjs voyageurs
Matières : 0 = couleur de l'image (peau, cheveux, chaussures) ; 22 haut, 23 bas : teinte tirée au sort par le jeu, l'image ne donne que les plis (0,5 = teinte pure)."""
import os, sys, json, numpy as np, cv2
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [ICI, os.path.join(ICI, '../gens')]
from commun import OS, IP, BRUT, SEXE
from anims_choix import prepare, direct, longueurs, NB
from garde_robe import GARDE_ROBE, F_BAS, H_BAS
from maillage import Rayons, occlusion
from pieces import objet
from glb import ecrire
SORTIE = '/home/claude/raw/eq_vehicules/atelier/voyageurs.glb'; lin = lambda c: np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)
# (avatar, geste, image de l'animation, manteau) ; volant : mains à (±x, y, z) du bassin
QUI = dict(
    assis=[('female-adult-05', 'assis', 10, 0), ('male-adult-07', 'assis', 40, 0), ('female-adult-07', 'assis2', 25, 1), ('male-adult-02', 'assis2', 60, 0), ('female-adult-13', 'assis', 80, 0), ('business-male-02', 'assis', 100, 1), ('female-adult-14', 'assis2', 90, 0), ('male-adult-10', 'assis2', 10, 1), ('business-female-01', 'assis', 55, 0), ('business-male-07', 'assis', 20, 1)],
    volant=[('female-adult-09', 'assis', 30, 0), ('male-adult-05', 'assis', 70, 0), ('business-female-02', 'assis', 15, 0), ('male-adult-12', 'assis', 95, 0), ('female-adult-02', 'assis', 65, 0), ('male-adult-03', 'assis', 5, 0)],
    passager=[('female-adult-14', 'assis2', 40, 0), ('male-adult-10', 'assis', 60, 0), ('female-adult-08', 'assis2', 70, 0), ('male-adult-07', 'assis2', 15, 0)],
    haut=[('male-adult-06', 'assis', 35, 0), ('delivery-male-01', 'assis', 85, 0), ('female-adult-04', 'assis', 50, 0)],
    debout=[('male-adult-18', 'attente', 20, 0), ('female-adult-11', 'attente', 60, 0), ('male-adult-13', 'attente2', 40, 0)])
MAINS = dict(volant=(.165, .415, .375), haut=(.21, .30, .44))
R3 = lambda q: np.array([[1-2*(q[1]**2+q[2]**2), 2*(q[0]*q[1]-q[2]*q[3]), 2*(q[0]*q[2]+q[1]*q[3])], [2*(q[0]*q[1]+q[2]*q[3]), 1-2*(q[0]**2+q[2]**2), 2*(q[1]*q[2]-q[0]*q[3])], [2*(q[0]*q[2]-q[1]*q[3]), 2*(q[1]*q[2]+q[0]*q[3]), 1-2*(q[0]**2+q[1]**2)]])
def vers(a, b):
    """plus petite rotation qui mène a sur b"""
    a = a/np.linalg.norm(a); b = b/np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K/(1+c+1e-9)
def bras(P, G, c, but, coude):
    """le bras c ('L' ou 'R') va poser son poignet en but, coude plié vers `coude`"""
    a, f, h = (OS.index(f'{c} {n}') for n in ('UpperArm', 'Forearm', 'Hand')); A, C, W = P[a].copy(), P[f].copy(), P[h].copy(); l1, l2 = np.linalg.norm(C-A), np.linalg.norm(W-C); d = but-A; D = min(np.linalg.norm(d), (l1+l2)*.995); w = d/np.linalg.norm(d); x = (D*D+l1*l1-l2*l2)/(2*D); p = coude-w*(coude @ w); p /= np.linalg.norm(p); C2 = A+w*x+p*np.sqrt(max(0, l1*l1-x*x)); W2 = A+w*D
    ra, rf = vers(C-A, C2-A), vers(W-C, W2-C2); G[a] = ra @ G[a]; G[f] = rf @ G[f]; P[f] = C2
    for k in [h]+[k for k in range(NB) if OS[k].startswith(f'{c} Finger')]: G[k] = rf @ G[k]; P[k] = W2 + rf @ (P[k]-W)
def penche(P, G, o, deg):
    """incline autour de x l'os o et tout ce qui en dépend (positif : vers l'avant)"""
    a = np.radians(deg); Q = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]]); suite = {o}; c = P[o].copy()
    for k in range(NB):
        if IP[k] in suite: suite.add(k)
    for k in suite: G[k] = Q @ G[k]; P[k] = c + Q @ (P[k]-c)
def personne(i, geste, k, manteau, pose):
    b = dict(np.load(BRUT + f'etape/{i}.npz')); R = {o: np.array(v) for o, v in json.load(open(BRUT + f'etape/{i}.json'))['repos'].items()}; q, t, _ = prepare(geste, SEXE(i), R); k %= len(q); g, p = direct(q[k:k+1], t[k:k+1], longueurs(R)); G = [R3(x) for x in g[0]]; P = p[0].copy(); bas = P[0].copy()
    e = 1.0; oeil = lambda: P[OS.index('Head')] + G[OS.index('Head')] @ np.linalg.inv(R['Head'][:3, :3]) @ np.array([0, .075, .09]) - bas
    if pose in ('volant', 'passager'): penche(P, G, OS.index('Spine'), -6); penche(P, G, OS.index('Neck'), 5); e = float(np.clip(.67/oeil()[1], .84, 1)) # hauteur des yeux des fiches : la tête passe sous le toit
    if pose in MAINS:
        for c, s in (('L', 1), ('R', -1)): bras(P, G, c, bas+np.array([s*MAINS[pose][0], MAINS[pose][1]-.02, MAINS[pose][2]-.06])/e, np.array([s*.75, -1, -.25]))
    if pose == 'debout': bras(P, G, 'L', bas+np.array([.20, .98, .10]), np.array([.9, -.3, .2]))
    M = np.zeros((len(OS), 4, 4)); M[:, 3, 3] = 1
    for o in range(len(OS)): j = o if o < NB else OS.index('Head'); W = np.eye(4); W[:3, :3] = G[j]; W[:3, 3] = P[j]; M[o] = W @ np.linalg.inv(R[OS[j]])
    w = b['W']/b['W'].sum(1, keepdims=True); m = np.einsum('nk,nkij->nij', w, M[b['B']]); V = np.einsum('nij,nj->ni', m[:, :3, :3], b['P']) + m[:, :3, 3] - bas; V *= e; N = np.einsum('nij,nj->ni', m[:, :3, :3], b['N']); N /= np.linalg.norm(N, axis=1, keepdims=True)+1e-9
    pg, op = b['page'], b['opt']; tri = b['tri']; sec = np.isin(op, [0, 1] if manteau else [0]); f = tri[sec[tri].all(1)]
    if manteau: f = f[~((b['cache'][f] & 1).all(1))]
    # couleurs : image lissée, un point par sommet
    n = len(V); C = np.full((n, 3), .4); masque = np.zeros(n); px = np.clip((b['uv']*1024).astype(int), 0, 1023)
    for page, nom in ((0, 'corps'), (1, 'tete'), (2, 'cheveux')):
        s = pg == page
        if not s.any(): continue
        im = cv2.imread(BRUT + f'fini/{i}_{nom}.png', cv2.IMREAD_UNCHANGED).astype(np.float32)/255; a = im[..., 3:] if im.shape[2] == 4 else None; c = im[..., 2::-1]
        if nom == 'cheveux' and a is not None: c = cv2.GaussianBlur(c*a, (0, 0), 6)/(cv2.GaussianBlur(a, (0, 0), 6)[..., None]+1e-3)
        else: c = cv2.GaussianBlur(c, (0, 0), 1.2 if nom == 'tete' else 3)
        if im.shape[0] != 1024: c = cv2.resize(c, (1024, 1024))
        C[s] = lin(np.clip(c[px[s, 1], px[s, 0]], 0, 1))
        if nom == 'corps': masque[s] = cv2.GaussianBlur(a[..., 0], (0, 0), 3)[px[s, 1], px[s, 0]]
    canal = np.zeros(n, int); bx = np.zeros(n, bool); cfg = GARDE_ROBE[i]
    for x0, y0, x1, y1 in cfg.get('bas_boite', F_BAS if SEXE(i) == 'f' else H_BAS): bx |= (b['uv'][:, 0] >= x0) & (b['uv'][:, 0] <= x1) & (b['uv'][:, 1] >= y0) & (b['uv'][:, 1] <= y1)
    lum = C @ [.2126, .7152, .0722]; mt = (pg == 0) & (masque > .4); man = pg >= 4
    for z, code in ((mt & ~bx, 22), (mt & bx, 23)):
        if z.sum() > 30: C[z] = .25*np.clip(lum[z]/(np.median(lum[z])+1e-4), .35, 2.2)[:, None]; canal[z] = code
    C[man] = .25; canal[man] = 22; u = np.unique(f); g2 = np.full(n, -1); g2[u] = np.arange(len(u)); F = g2[f]; V, N, C, canal, pg = V[u], N[u], C[u], canal[u], pg[u]
    ao = np.clip(occlusion(V+[0, 2, 0], N, Rayons(V+[0, 2, 0], F), 40, .40, sol=1.0), .15, 1); T = np.empty((len(V), 4)); T[:, :3] = np.sqrt(np.clip(C, 0, 1)); T[:, 3] = 0; rug = np.where(pg == 1, .55, np.where(pg == 2, .62, .9))
    d = dict(P=V, N=N, F=F, T=T, B=np.stack([rug, 0*rug, 0*rug, ao*.92], 1), C=np.stack([canal, 0*canal, 0*canal, 0*canal, 0*canal], 1), U=np.zeros((len(V), 2))); tete = (pg == 1) | (pg == 2); return d, [dict(d, F=F[~tete[F[:, 0]]]), dict(d, F=F[tete[F[:, 0]]])]
if __name__ == '__main__':
    choix = sys.argv[1:]; O = []
    for pose, L in QUI.items():
        for k, (i, geste, im, manteau) in enumerate(L):
            nom = f'{pose}_{k}'
            if choix and nom not in choix: continue
            d, (corps, tete) = personne(i, geste, im, manteau, pose); O += [objet(nom + '_corps', corps), objet(nom + '_tete', tete)]; print(nom, i, len(d['F']), 'triangles, de', d['P'].min(0).round(2), 'à', d['P'].max(0).round(2), flush=True)
    ecrire(SORTIE if not choix else '/tmp/eqv/voy/essai.glb', O, extras=dict(poses={p: len(L) for p, L in QUI.items()}))
