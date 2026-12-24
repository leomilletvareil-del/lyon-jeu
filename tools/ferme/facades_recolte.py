"""Installe dans le jeu les façades calculées par la ferme.  python3 tools/ferme/facades_recolte.py <dossier reçu> [--force]
Chaque secteur est contrôlé (paquets lisibles, tous les immeubles présents, taille raisonnable) avant de remplacer l'ancien, d'un coup. Un secteur manquant ou abîmé garde ce qu'il avait ; la liste des absents est écrite à la fin.
Sont mis à jour : public/ville/facades/, raw/ville/s_I_J.pkl (immeubles assemblés), raw/eq_photo/etat.json, teintes_ville.pkl, calib/, puis les deux sommaires."""
import os, sys, json, glob, lzma, pickle, time, subprocess
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path[:0] = [R + '/tools/facades', R + '/tools/ville']
from paquet import lit; from locaux import verrou, corrige_locaux; from ville import note, etat, EQ, VILLE, SORTIE, bloc_de, existants
import cv2, numpy as np
def controle(d, k, n):
    s, p = lit(f'{d}/s_{k}.pk'), lit(f'{d}/p_{k}.pk'); T = [b for q, v in s.items() if q.startswith('t_') for b in v['im']]; F = [f for b in T for f in b['f'] if f['c'] == 0]
    if len(T) < .98 * n: return None, f'{len(T)} immeubles sur {n}'
    sans = sum(not b['f'] for b in T)
    if sans > 3 + .04 * len(T): return None, f'{sans} immeubles sans aucun mur'
    lo = {q for q in s if q.startswith('lo_')}; im = [f['lo'][0] for f in F if f.get('lo')]
    if any(f'lo_{i}' not in lo for i in set(im)) or any(f"px_{f['px'][0]}" not in p for f in F if f.get('px')): return None, 'page d’images absente'
    rue = [f for f in F if f['L'] > 4]; vraies = sum(bool(f.get('q')) for f in rue) / max(1, len(rue))
    return T, f'{len(T)} immeubles, {vraies:.0%} de façades lues'
def teintes(T):
    D = {}
    for o in T:
        m = {}
        for t in o['t']: m[t['m']] = m.get(t['m'], 0) + (abs(cv2.contourArea(np.float32([[p[0], p[2]] for p in t['p']]))) if len(t['p']) > 2 else 0)
        D[o['id']] = dict(te=o['te'], tt=o['tt'], m=max(m, key=m.get) if m else 'tuile_canal', st=o['st'], niv=o['niv'], co=1)
    return D
def main(d, force):
    E = {}; D = {}; pb = []
    for f in sorted(glob.glob(d + '/etat_*.json')): E.update(json.load(open(f)))
    for k, e in sorted(E.items()):
        I, J = map(int, k.split('_')); a = etat().get(k, {})
        if a.get('v', 0) > e['v'] and not force: print(k, 'déjà en version', a['v'], ': gardé'); continue
        try: T, note_ = controle(d, k, e['n'])
        except Exception as x: T, note_ = None, repr(x)
        if T is None: pb.append((k, note_)); print('!!', k, note_, flush=True); continue
        x = f'{d}/im_{k}.pkl.xz'
        if os.path.exists(x):
            o = lzma.open(x).read(); p = f'{VILLE}s_{k}.pkl'
            if not os.path.exists(p) or open(p, 'rb').read() != o: open(p + '.tmp', 'wb').write(o); os.replace(p + '.tmp', p)
        p = f'{SORTIE}s_{k}.pk'; avant = {b['id'] for q, v in lit(p).items() if q.startswith('t_') for b in v['im']} if os.path.exists(p) else set(); perdus = avant - {b['id'] for b in T}
        if len(perdus) > 2 + .02 * len(avant) and not force: pb.append((k, f'{len(perdus)} immeubles disparaissent : {sorted(perdus)[:6]}')); print('!!', *pb[-1], flush=True); continue
        os.makedirs(SORTIE, exist_ok=True)
        with verrou(I, J):
            for q in 'ps': b = open(f'{d}/{q}_{k}.pk', 'rb').read(); t = f'{SORTIE}{q}_{k}.pk'; open(t + '.tmp', 'wb').write(b); os.replace(t + '.tmp', t)
        if os.path.exists(f'{d}/calib_{k}.npy'): os.makedirs(EQ + 'calib', exist_ok=True); open(f'{EQ}calib/{k}.npy', 'wb').write(open(f'{d}/calib_{k}.npy', 'rb').read())
        if os.path.exists(f'{d}/rue_{k}.pkl'): os.makedirs(EQ + 'rue', exist_ok=True); open(f'{EQ}rue/{k}.pkl', 'wb').write(open(f'{d}/rue_{k}.pkl', 'rb').read())
        D.update(teintes(T)); note(k, **{q: v for q, v in e.items() if q != 'rates'}, t=time.time() + 1, echec=0, ferme=1); print(k, note_, e['mo'], 'Mo', f"{e['rates']} ratés" if e.get('rates') else '', flush=True)
    if D: p = EQ + 'teintes_ville.pkl'; T = pickle.load(open(p, 'rb')) if os.path.exists(p) else {}; T.update(D); pickle.dump(T, open(p + '.tmp', 'wb'), protocol=4); os.replace(p + '.tmp', p)
    for c in ('/tools/index_ville.py', '/tools/kit-facades/index_secteurs.py'): subprocess.run([sys.executable, R + c], cwd=R, stdout=subprocess.DEVNULL)
    A = etat(); reste = [s for s in existants() if not A.get(f'{s[0]}_{s[1]}', {}).get('v')]; print(len(E) - len(pb), 'secteurs installés,', len(pb), 'refusés', pb or '', '; sans vraie façade dans toute la ville :', len(reste), reste[:20])
if __name__ == '__main__': main(sys.argv[1], '--force' in sys.argv)
