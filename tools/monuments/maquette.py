"""Lit une maquette (BATI_*, OBJET_*, PONT_* ou un bâtiment ordinaire) et la rend en Soupe propre."""
import pickle, os, numpy as np, mapbox_earcut as ec
from soupe import *
from liste import REM, PKL
Y0 = 168.


def normale(r):
    q = np.roll(r, -1, 0)
    n = np.array([np.sum((r[:, 1] - q[:, 1]) * (r[:, 2] + q[:, 2])), np.sum((r[:, 2] - q[:, 2]) * (r[:, 0] + q[:, 0])), np.sum((r[:, 0] - q[:, 0]) * (r[:, 1] + q[:, 1]))])
    l = np.linalg.norm(n)
    return n / l if l > 1e-9 else None, l / 2


def triangule(rings, uv=None):
    """polygone 3D (avec trous) -> (n,3,3), (n,3,2)"""
    R, U = [], []
    for i, r in enumerate(rings):
        r = np.asarray(r, float); k = np.ones(len(r), bool)
        if np.allclose(r[0], r[-1]): k[-1] = False
        d = np.linalg.norm(r - np.roll(r, 1, 0), axis=1); k &= ~((d < 1e-4) & (np.arange(len(r)) > 0))
        if k.sum() < 3: continue
        R.append(r[k]); U.append(uv[i][k] if uv is not None else np.zeros((k.sum(), 2)))
    if not R: return None
    n, a = normale(R[0])
    if n is None or a < 1e-5: return None
    ax = np.argmax(np.abs(n)); e = [(1, 2), (2, 0), (0, 1)][ax]
    V = np.concatenate(R); W = np.concatenate(U)
    p2 = V[:, e] * (1 if n[ax] > 0 else -1, 1)
    if len(V) == 3: idx = np.array([0, 1, 2])
    else: idx = ec.triangulate_float64(p2, np.cumsum([len(r) for r in R]).astype(np.uint32)).astype(int)
    if len(idx) == 0: return None
    idx = idx.reshape(-1, 3)
    a, b = p2[idx[:, 1]] - p2[idx[:, 0]], p2[idx[:, 2]] - p2[idx[:, 0]]; f = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]
    idx[f < 0] = idx[f < 0][:, ::-1]
    idx = idx[np.abs(f) > 1e-7]
    return V[idx], W[idx]


def charge(path):
    return [s for o in pickle.load(open(path, 'rb')) for s in o['surfs']]


_bati = {}
def ordinaire(arr, bid):
    """bâtiment ordinaire : petit fichier extrait (extrait_ordinaires.py), sinon l'arrondissement entier (plusieurs centaines de Mo, à éviter)"""
    f = f'{PKL}ord/{arr}_{bid}.pkl'
    if os.path.exists(f): return pickle.load(open(f, 'rb'))
    if arr not in _bati: _bati.clear(); _bati[arr] = {o['id']: o for o in pickle.load(open(PKL + f'bati_{arr}.pkl', 'rb'))}
    return _bati[arr][bid]['surfs']


def en_soupe(surfs, garde_sol=False, doublons=True):
    """-> Soupe ; retire dessous, doublons ; T = image ; les faces sans photo ont T = -1. ty = type CityGML par triangle"""
    P, U, T, ty, fid = [], [], [], [], []
    vu = set()
    for i, s in enumerate(surfs):
        if s['t'] == 'G' and not garde_sol: continue
        r = triangule(s['rings'], s['uv'])
        if r is None: continue
        c = tuple(np.round(s['rings'][0][:-1].mean(0), 2)) + (len(s['rings'][0]),)
        if doublons:
            n, _ = normale(np.asarray(s['rings'][0])); k = c + tuple(np.round(n, 1) + 0.)
            if k in vu: continue
            vu.add(k)
        p, u = r; p = p - (0, Y0, 0)
        t = image_id(s['tex']) if s['tex'] else -1
        if t >= 0:
            h, w = pixels(t).shape[:2]
            u = np.stack([u[..., 0] * w, (1 - u[..., 1]) * h], -1)
        P.append(p); U.append(u); T += [t] * len(p); ty += [s['t']] * len(p); fid += [i] * len(p)
    s = Soupe(np.concatenate(P), np.concatenate(U), np.array(T))
    s.ty = np.array(ty); s.fid = np.array(fid)
    return s
