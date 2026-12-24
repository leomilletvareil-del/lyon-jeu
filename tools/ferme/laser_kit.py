"""Prépare l'envoi des calculs laser sur la ferme : kit de données ouvertes (raw/laser/ferme/kit/*.xz) et partage des secteurs en lots compacts (tools/ferme/commande_laser.json).
usage : laser_kit.py <nom> [--etapes=relief,arbres,toits,neufs] tout | I_J I_J …"""
import os, sys, json, lzma, pickle, glob, time
import numpy as np
ICI = os.path.dirname(os.path.abspath(__file__)); RAC = os.path.dirname(os.path.dirname(ICI)); sys.path.insert(0, RAC + '/tools/laser')
from commun import *
K = LAS + 'ferme/kit/'; NOM, A = sys.argv[1], sys.argv[2:]; ETAPES = A.pop(0)[9:].split(',') if A[0].startswith('--etapes=') else ['relief', 'arbres', 'toits', 'neufs']
def paquet_(nom, L, force=False):
    """fichiers -> kit/<nom>.xz, refait seulement si une source est plus récente"""
    f = K + nom + '.xz'; L = [g for g in L if os.path.exists(g)]
    if not force and os.path.exists(f) and all(os.path.getmtime(g) < os.path.getmtime(f) for g in L): return
    t = time.time(); d = pickle.dumps({g: open(g, 'rb').read() for g in L}, 5); open(f + '.tmp', 'wb').write(lzma.compress(d, preset=2)); os.replace(f + '.tmp', f); print(nom, len(L), 'fichiers', os.path.getsize(f) >> 20, 'Mo', round(time.time() - t), 's', flush=True)
os.makedirs(K, exist_ok=True); p = LAS + 'pcrs/points_p.npy'
paquet_('commun', [LAS + x for x in ('osm/chaussees.pkl', 'bords.pkl', 'ponts/tabliers.pkl', 'eaux.pkl', 'pcrs/points_debut.npy', 'ept/noeuds.pkl', 'arbres_inventaire.pkl', 'arbres/especes.json', 'liste_laz.json')] + [OFF + 'arrondissements.geojson', RAW + 'relief_1m.npz'])
paquet_('bati', sorted(glob.glob(LAS + 'bati/*_*.pkl')) + sorted(glob.glob(LAS + 'osm/batis/*'))); paquet_('tk', sorted(glob.glob(RAW + 'eq_rues/tk/*.npz'))); paquet_('toits', sorted(glob.glob(LAS + 'toits/*.json')))
f = K + 'points.xz'
if not os.path.exists(f) or os.path.getmtime(f) < os.path.getmtime(p):
    t = time.time(); q = np.round(np.load(p) * 100).astype(np.int32); q = np.diff(q, axis=0, prepend=0).astype(np.int32).T; open(f + '.tmp', 'wb').write(lzma.compress(np.frombuffer(q.tobytes(), np.uint8).reshape(-1, 4).T.tobytes(), preset=2)); os.replace(f + '.tmp', f); print('points', q.shape, os.path.getsize(f) >> 20, 'Mo', round(time.time() - t), 's', flush=True)
T_ = 5 if A[0] == 'tout' else 3; S = fins() if A[0] == 'tout' else [tuple(map(int, a.split('_'))) for a in A]; B = {}
for I, J in S: B.setdefault(((I - I0) // T_, (J - J0) // T_), []).append((I, J))                             # carrés de 5 x 5 secteurs : les dalles voisines servent plusieurs fois
L = sorted(B.values(), key=len, reverse=True); G = []
for l in L:                                                                                             # les petits morceaux de bord rejoignent le voisin le plus proche
    c = np.mean(l, 0); v = [g for g in G if len(g) + len(l) <= (24 if T_ == 5 else 10)]
    if len(l) < (8 if T_ == 5 else 4) and v: g = min(v, key=lambda g: np.hypot(*(np.mean(g, 0) - c))); g += l
    else: G.append(list(l))
json.dump(dict(nom=NOM, lots=[dict(n=i, etapes=ETAPES, secteurs=[f'{I}_{J}' for I, J in g]) for i, g in enumerate(G)]), open(RAC + '/tools/ferme/commande_laser.json', 'w')); print(len(S), 'secteurs en', len(G), 'lots :', [len(g) for g in G])
