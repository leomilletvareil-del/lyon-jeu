"""Toute la ville, secteur par secteur, du centre vers les bords : assemble le bloc si besoin, traite, exporte, contrôle, refait les sommaires, range le disque. Reprend où il s'était arrêté.
  tools/verrou.sh --fond python3 tools/facades/ville.py [I,J …] [--duree s] [--centre]      code de sortie 3 = pas fini, relancer (boucle : /home/claude/raw/eq_photo/boucle.sh)
État : /home/claude/raw/eq_photo/etat.json  { 'I_J': { v: version, n: immeubles, s: secondes de calcul, mo: [s, p] } }"""
import sys, time, re, subprocess, traceback, shutil, gc, ctypes, fcntl
from traite import *
from export import exporte, SORTIE
from photos import assure, efface, dossier
from locaux import resol
CENTRE = [tuple(map(int, s.split(','))) for s in '2,3 2,4 1,3 1,4 2,2 1,2 2,1 2,5 3,3 3,4 3,2 1,5 1,1 3,5 3,1 2,0 1,0 3,0 0,2 0,3 0,1 0,4 0,5 0,0 4,2 4,3 4,4 4,1 4,5 4,0'.split()]
ETAT = EQ + 'etat.json'
def etat(): return json.load(open(ETAT)) if os.path.exists(ETAT) else {}
def note(k, **v):
    with open('/tmp/lyon-verrou-etat-facades', 'w') as f: fcntl.flock(f, fcntl.LOCK_EX); e = etat(); e.setdefault(k, {}).update(v); json.dump(e, open(ETAT + '.tmp', 'w'), indent=0); os.replace(ETAT + '.tmp', ETAT)      # la récolte de la ferme y écrit aussi
ENSUITE = [(range(5, 8), range(2, 5)), (range(4, 8), range(-2, 2)), (range(4, 7), range(4, 7)), (range(1, 7), range(7, 13))]      # Part-Dieu, 6e, Guillotière, Gerland
def ordre():
    """le centre (trous, puis anciennes versions), Part-Dieu, 6e, Guillotière, Gerland, le centre remis à la dernière version, enfin la ville du centre vers les bords"""
    X = existants(); S = set(X); E = etat(); C = [s for s in CENTRE if s in S]; vieux = lambda s: E.get(f'{s[0]}_{s[1]}', {}).get('v', 0) < 7 or not os.path.exists(f'{SORTIE}s_{s[0]}_{s[1]}.pk')
    L = sorted((s for s in C if vieux(s)), key=lambda s: os.path.exists(f'{SORTIE}s_{s[0]}_{s[1]}.pk')) + [s for I, J in ENSUITE for s in X if s[0] in I and s[1] in J and s not in C] + C + X
    return list(dict.fromkeys(L))
def perime(I, J, e):
    """à refaire : autre version des outils, ou immeubles réassemblés depuis (constructions neuves, démolitions)"""
    p = f'{VILLE}s_{I}_{J}.pkl'; return e.get('v') != VERSION or bool(e.get('t')) and os.path.exists(p) and os.path.getmtime(p) > e['t']
def bloc_pret(I, J): A, B = bloc_de(I, J); return os.path.exists(f'{VILLE}blocs/fait_{A}_{B}.json') and os.path.exists(f'{VILLE}blocs/H_{A}_{B}.npy')
def blocs_a_reassembler():
    """blocs dont le laser a livré des immeubles neufs ou disparus depuis leur assemblage"""
    D = RAW + 'laser/neufs/'; out = set()
    if not os.path.isdir(D): return []
    for f in os.listdir(D):
        if not re.fullmatch(r'-?\d+_-?\d+\.json', f): continue
        I, J = map(int, f[:-5].split('_')); m = os.path.getmtime(D + f)
        for A, B in {bloc_de(I + a, J + b) for a in (-1, 0, 1) for b in (-1, 0, 1)}:
            p = f'{VILLE}blocs/fait_{A}_{B}.json'
            if os.path.exists(p) and os.path.getmtime(p) < m: out.add((A, B))
    return sorted(out)
def monumentaux(): p = R + '/public/ville/monuments/emprises.json'; return {i for m in json.load(open(p)) for i in m.get('ids_batiments', [])} if os.path.exists(p) else set()
def range_disque(I, J, E):
    """après contrôle : efface les intermédiaires du secteur (le centre garde les sorties du réseau tant que la chaîne évolue), puis la carte des toits du bloc quand ses secteurs sont tous faits"""
    if (I, J) not in CENTRE:
        for T in secteur(I, J, False).values():
            for b in T:
                p = f'{EQ}seg/{b["id"]}.pkl'
                if os.path.exists(p): os.remove(p)
        if os.path.exists(f'{RAW}laser/neufs/{I}_{J}.json'): shutil.rmtree(f'{F_}s_{I}_{J}', ignore_errors=True)      # sinon gardé : seuls les immeubles changés par le laser seront refaits
    A, B = bloc_de(I, J)
    if (I, J) not in CENTRE and all(E.get(f'{i}_{j}', {}).get('v') == VERSION for i, j in existants() if bloc_de(i, j) == (A, B)):
        p = f'{VILLE}blocs/H_{A}_{B}.npy'
        if os.path.exists(p): os.remove(p)
def range_photos(E):
    """efface les photos (2 à 3 Go, retéléchargées au besoin par photos.py) de chaque arrondissement dont tous les secteurs sont faits"""
    A = {}
    for f in os.listdir(VILLE + 'src/bati'):
        if f.startswith('b_'): i, j, k = f[2:-4].split('_'); A.setdefault(int(k), []).append(E.get(f'{i}_{j}', {}).get('v') == VERSION)
    for k, v in sorted(A.items()):
        if all(v) and os.path.isdir(dossier(k)): efface(k); print('arrondissement', k, 'fini : photos effacées', flush=True)
def un_secteur(I, J, mon, t0, dur):
    """-> 0 fait, 3 temps écoulé (la suite reprendra là)"""
    k = f'{I}_{J}'; dos = f'{F_}s_{I}_{J}/'; os.makedirs(dos, exist_ok=True); n = 0; t1 = time.time(); c1 = time.process_time(); E = etat(); prepare(I, J); B = [b for T in secteur(I, J).values() for b in T]
    assure(next((s['tex'] for f in b['facades'] for s in f['src']), '') for b in B)      # photos de l'arrondissement effacées ou perdues : on les reprend
    for b in B:
        p = f"{dos}{b['id']}.pkl"
        if fait_a_jour(p, b): continue
        immeuble(b, dos, mon); n += 1
        if time.time() - t0 > dur: note(k, cpu=round(E.get(k, {}).get('cpu', 0) + time.process_time() - c1, 1)); print('pause dans', (I, J), 'après', n, 'immeubles', flush=True); return 3
    ok = exporte(I, J); c = round(etat().get(k, {}).get('cpu', 0) + time.process_time() - c1, 1)
    if not ok or not os.path.exists(f'{SORTIE}s_{I}_{J}.pk'): raise RuntimeError('export incomplet')
    mo = [round(os.path.getsize(f'{SORTIE}{q}_{I}_{J}.pk') / 1e6, 2) for q in 'sp']; note(k, v=VERSION, n=len(B), cpu=0, c=c, mo=mo, h=time.strftime('%d %H:%M'), t=t1, echec=0); print(time.strftime('%H:%M'), (I, J), len(B), 'immeubles,', c, 's de processeur,', mo, 'Mo', flush=True)
    for c_ in ('/tools/index_ville.py', '/tools/kit-facades/index_secteurs.py'): subprocess.run([sys.executable, R + c_], cwd=R, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    range_disque(I, J, etat()); range_photos(etat()); del B; gc.collect()
    try: ctypes.CDLL('libc.so.6').malloc_trim(0)             # la mémoire de l'export retourne au système
    except OSError: pass
    return 0
def main():
    a = sys.argv[1:]; dur = float(a[a.index('--duree') + 1]) if '--duree' in a else 1e9; t0 = time.time(); mon = monumentaux(); E = etat()
    L = [tuple(map(int, x.split(','))) for x in a if re.fullmatch(r'-?\d+,-?\d+', x)] or (CENTRE if '--centre' in a else ordre())
    lourd = False
    for I, J in L:
        e = E.get(f'{I}_{J}', {})
        if not perime(I, J, e) or e.get('echec', 0) >= 3: continue
        if lourd and not bloc_pret(I, J): print('bloc à assembler pour', (I, J), ': nouvelle tranche', flush=True); return 3      # assemblage (1,5 Go) et lecture (1,4 Go) jamais dans la même tranche
        lourd = True
        try: r = un_secteur(I, J, mon, t0, dur)
        except Exception: traceback.print_exc(); print('ÉCHEC', (I, J), flush=True); note(f'{I}_{J}', echec=e.get('echec', 0) + 1); r = 0
        if r == 3 or time.time() - t0 > dur: return 3
    if '--centre' not in a and not re.search(r'-?\d+,-?\d+', ' '.join(a)):        # toute la ville est passée : immeubles neufs ou disparus livrés entre-temps par le laser
        N = blocs_a_reassembler()
        if N and lourd: return 3
        for A, B in N:
            subprocess.run([sys.executable, R + '/tools/ville/immeubles.py', f'{A},{B}'], check=True)
            if time.time() - t0 > dur: return 3
        n = 0
        for I, J in L:                                         # relief plus fin livré depuis l'export : le pied des façades suit
            q, p = f'{R}/public/ville/relief/r_{I}_{J}.pk', f'{SORTIE}s_{I}_{J}.pk'
            if os.path.exists(q) and os.path.exists(p) and os.path.getmtime(q) > os.path.getmtime(p):
                k, m = resol(I, J); n += k > 0
                if k: print('sol', (I, J), k, 'façades', m, 'm', flush=True)
        if n: subprocess.run([sys.executable, R + '/tools/index_ville.py'], cwd=R, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    E = etat(); reste = [s for s in L if perime(*s, E.get(f'{s[0]}_{s[1]}', {})) and E.get(f'{s[0]}_{s[1]}', {}).get('echec', 0) < 3]; print('fini' if not reste else f'{len(reste)} secteurs à reprendre', flush=True); return 3 if reste else 0
if __name__ == '__main__': sys.exit(main())
