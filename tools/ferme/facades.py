"""Façades calculées sur une machine vide de GitHub (Ubuntu, 4 cœurs, 16 Go). Lancé par .github/workflows/facades.yml, jamais à la main sur notre serveur.
  python3 tools/ferme/facades.py photos <arrondissement>    télécharge la maquette de la Métropole, garde les photos utiles, une pile par lot
  python3 tools/ferme/facades.py lot <n>                    déballe le kit, assemble les blocs, lit les façades sur tous les cœurs, écrit les paquets dans sortie/
La commande (lots, arrondissements) est dans tools/ferme/commande_facades.json, écrite par facades_kit.py."""
import os, sys, json, glob, time, shutil, subprocess, tarfile, lzma, traceback, collections
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); RAW = '/home/claude/raw/'; EQ = RAW + 'eq_photo/'; KIT = R + '/kit/'; T0 = time.time()
sys.path[:0] = [R + '/tools/facades', R + '/tools/ville']
def dit(*a): print(f'[{time.time() - T0:5.0f}s]', *a, flush=True)
def commande(): return json.load(open(R + '/tools/ferme/commande_facades.json'))

# ---------- les photos d'un arrondissement, téléchargées une seule fois pour tous les lots
def photos(a):
    C = commande(); x = next(q for q in C['photos'] if q['a'] == a); P = json.load(open(KIT + 'photos.json'))[str(a)]; nom = f"{a}{'ER' if a == 1 else 'EME'}"; place = max((d for d in ('/mnt', os.environ.get('RUNNER_TEMP', '/tmp')) if os.path.isdir(d)), key=lambda d: shutil.disk_usage(d).free)
    d = place + '/photos_facades'; subprocess.run(['sudo', 'mkdir', '-p', d], check=True); subprocess.run(['sudo', 'chown', str(os.getuid()), d], check=True); z = d + '/maquette.zip'; dit('disque', place, round(shutil.disk_usage(d).free / 1e9, 1), 'Go libres')
    for essai in range(4):
        r = subprocess.run(['curl', '-sS', '-f', '-L', '--retry', '3', '--retry-delay', '15', '-m', '2400', '-o', z, f'https://download.data.grandlyon.com/files/grandlyon/imagerie/2018/maquette/LYON_{nom}_2018.zip'])
        if r.returncode == 0 and subprocess.run(['unzip', '-l', z], stdout=subprocess.DEVNULL).returncode == 0: break
        dit('téléchargement manqué, code', r.returncode); time.sleep(30)
    dit('maquette', nom, round(os.path.getsize(z) / 1e9, 2), 'Go'); sous = f'{nom}/LYON_{nom}_2018/LYON_{nom}_BATI_2018_appearance'; v = d + '/vrac'
    subprocess.run(['unzip', '-q', '-o', '-j', z, f'*LYON_{nom}_BATI_2018_appearance/*', '-d', v], check=False); os.remove(z); dit(len(os.listdir(v)), 'photos déballées'); S = []
    for k, n in enumerate(x['lots']):
        p = f'{d}/{k}/{sous}'; os.makedirs(p, exist_ok=True); m = mq = 0
        for s in C['lots'][n]['secteurs']:
            for f in P.get(s, []):
                if os.path.exists(f'{v}/{f}'): os.rename(f'{v}/{f}', f'{p}/{f}'); m += 1
                else: mq += 1
        S.append(f'n{k}={n}'); dit('lot', n, m, 'photos', f'({mq} manquantes)' if mq else '')
    shutil.rmtree(v)
    with open(os.environ.get('GITHUB_OUTPUT', '/dev/stdout'), 'a') as o: o.write('\n'.join([f'dossier={d}'] + S) + '\n')

# ---------- un lot
def installe():
    os.makedirs(RAW, exist_ok=True)
    for f in sorted(glob.glob(KIT + '*.tar.xz')):
        with lzma.open(f) as z, tarfile.open(fileobj=z) as t: t.extractall(RAW, filter='data')
    os.makedirs(RAW + 'ville/blocs', exist_ok=True); dit('kit en place')
def outils(): import traite, export, couleurs, ville; return traite, export, couleurs, ville
_S = {}
def lit_secteur(I, J):
    from base import secteur
    if (I, J) not in _S: _S.clear(); _S[I, J] = [b for T in secteur(I, J).values() for b in T]      # un secteur en mémoire par processus, et la carte des toits de son bloc
    return _S[I, J]
def vues_rue(s):
    """panoramas utiles aux façades mal vues d'avion : téléchargés, recalés (rue.py)"""
    tr, *_ = outils(); I, J = s; t = time.time()
    try:
        import rue; B = json.load(open(EQ + 'besoins.json')).get(f'{I}_{J}', []); F = [dict(f, cle=f"{b['id']}/{j}", neuf=b.get('neuf')) for b in lit_secteur(I, J) for j, f in enumerate(b['facades']) if f['cl'] == 'rue' and f['L'] > 1.8 and f['v1'] - f['v0'] > 3.2]; B = list({*B, *(f['cle'] for f in F if f['neuf'] and f['L'] > 4 and f['v1'] - f['v0'] > 4)})
        return I, J, len(B), *(rue.prepare_vues(I, J, F, set(B)) if B else (0, 0, 0)), round(time.time() - t)
    except Exception: traceback.print_exc(); return I, J, 0, 0, 0, 0, round(time.time() - t)
def morceau(t):
    """lecture d'une poignée d'immeubles"""
    I, J, a, b = t; tr, *_, vi = outils(); c = time.process_time(); d = f'{tr.F_}s_{I}_{J}/'; os.makedirs(d, exist_ok=True); mon = vi.monumentaux(); rates = 0
    for q in lit_secteur(I, J)[a:b]:
        try:
            if not tr.fait_a_jour(f"{d}{q['id']}.pkl", q): tr.immeuble(q, d, mon)
        except Exception: traceback.print_exc(); rates += 1
    return I, J, b - a, rates, time.process_time() - c
def releve(s):
    tr, ex, co, vi = outils(); I, J = s; import pickle; B = [b for b in lit_secteur(I, J) if os.path.exists(f"{tr.F_}s_{I}_{J}/{b['id']}.pkl")]
    try: co.releve(I, J, B, {b['id']: pickle.load(open(f"{tr.F_}s_{I}_{J}/{b['id']}.pkl", 'rb')) for b in B})
    except Exception: traceback.print_exc()
def couleurs_rue(s):
    """vraies couleurs des façades du secteur, relevées dans les panoramas de la Métropole (rue.py)"""
    tr, *_ = outils(); I, J = s; t = time.time()
    if os.path.exists(f'{EQ}rue/{I}_{J}.pkl'): return I, J, 0, 0, 0      # déjà relevées (kit)
    try:
        import pickle, rue; from relief import Sol; S = Sol(); F = []
        for b in lit_secteur(I, J):
            p = f"{tr.F_}s_{I}_{J}/{b['id']}.pkl"
            if os.path.exists(p): F += [dict(r['e'], cle=f"{b['id']}/{j}") for j, (f, r) in enumerate(zip(b['facades'], pickle.load(open(p, 'rb'))['F'])) if f['cl'] == 'rue']
        D = rue.mesure(F, lambda x, z: S.h(x, z)[0]); os.makedirs(rue.RUE, exist_ok=True); pickle.dump(D, open(f'{rue.RUE}{I}_{J}.pkl', 'wb')); return I, J, len(F), len(D), round(time.time() - t)
    except Exception: traceback.print_exc(); return I, J, 0, 0, round(time.time() - t)
def exporte(s):
    tr, ex, co, vi = outils(); I, J = s; c = time.process_time()
    try: ok = ex.exporte(I, J, prov=True)                      # un immeuble illisible n'arrête pas le secteur
    except Exception: traceback.print_exc(); ok = False
    return I, J, ok, time.process_time() - c
def lot(n):
    from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
    C = commande(); L = next(x for x in C['lots'] if x['n'] == n); S = [tuple(map(int, s.split('_'))) for s in L['secteurs']]; so = R + '/sortie/'; os.makedirs(so, exist_ok=True); N = os.cpu_count() or 4; dit('lot', n, L['blocs'], len(S), 'secteurs', L['photos'], 'immeubles,', N, 'cœurs'); installe()
    with ThreadPoolExecutor(2) as P: list(P.map(lambda b: subprocess.run([sys.executable, R + '/tools/ville/immeubles.py', b], check=True), L['blocs']))      # deux blocs à la fois : 1,5 Go chacun
    dit('blocs assemblés'); S = [s for s in S if os.path.exists(f'{RAW}ville/s_{s[0]}_{s[1]}.pkl')]
    mq = sum(not glob.glob(f'{RAW}maq/{a}*/*/*_BATI_2018_appearance/*') for a in {x['a'] for x in C['photos'] if n in x['lots']}); dit('photos :', len(glob.glob(RAW + 'maq/*/*/*/*')), 'fichiers', f'({mq} arrondissements absents)' if mq else '')
    subprocess.run([sys.executable, __file__, 'chauffe', *map(str, S[0])], check=False); dit('outils compilés')
    with ProcessPoolExecutor(N) as P:
        V = list(P.map(vues_rue, S)); dit('vues de rue :', sum(v[2] for v in V), 'façades mal vues d’avion,', sum(v[3] for v in V), 'servies,', sum(v[4] for v in V), 'panoramas,', sum(v[5] for v in V), 'sûrs')
        nb = dict(zip(S, P.map(compte, S))); T = [(I, J, a, min(a + 24, nb[I, J])) for I, J in S for a in range(0, nb[I, J], 24)]; cpu = collections.Counter(); ra = collections.Counter(); fait = 0; dernier = time.time()
        for I, J, k, r, c in P.map(morceau, T): cpu[I, J] += c; ra[I, J] += r; fait += k; (time.time() - dernier > 30) and dit(fait, '/', sum(nb.values()), 'immeubles') ; dernier = time.time() if time.time() - dernier > 30 else dernier
        dit('lecture finie,', round(sum(cpu.values())), 's de processeur'); list(P.map(releve, S)); E = {}; V = list(P.map(couleurs_rue, S)); dit('couleurs relevées dans la rue :', sum(v[3] for v in V), 'façades sur', sum(v[2] for v in V), '')
        for I, J, ok, c in P.map(exporte, S):
            if not ok: dit('ÉCHEC', (I, J)); continue
            k = f'{I}_{J}'; cpu[I, J] += c; mo = []
            for q in 'sp': f = f'{R}/public/ville/facades/{q}_{k}.pk'; mo.append(round(os.path.getsize(f) / 1e6, 2)); shutil.copy(f, so)
            E[k] = dict(v=C['version'], n=nb[I, J], c=round(cpu[I, J], 1), mo=mo, h=time.strftime('%d %H:%M'), rates=ra[I, J]); f = f'{EQ}calib/{k}.npy'; os.path.exists(f) and shutil.copy(f, f'{so}calib_{k}.npy'); f = f'{EQ}rue/{k}.pkl'; os.path.exists(f) and shutil.copy(f, f'{so}rue_{k}.pkl')
            with open(f'{RAW}ville/s_{k}.pkl', 'rb') as a, lzma.open(f'{so}im_{k}.pkl.xz', 'wb', preset=2) as b: shutil.copyfileobj(a, b)
        if L.get('essai'): list(P.map(controle, [(I, J, f'{so}essai_{I}_{J}.jpg') for I, J in S]))
    json.dump(E, open(f'{so}etat_{n}.json', 'w')); dit(len(E), 'secteurs sur', len(S), 'en', round((time.time() - T0) / 60, 1), 'min')
def controle(t):
    """planche de façades mal vues d'avion : avion, mosaïque avec la rue, lecture, lointain, proche"""
    I, J, p = t
    try: outils(); import voir; voir.planche_rue(I, J, p, 26)
    except Exception: traceback.print_exc()
def compte(s): return len(lit_secteur(*s))
def chauffe(I, J):
    """un immeuble de rue et sa toiture : numba compile une fois pour tous les processus"""
    tr, *_ = outils(); B = sorted(lit_secteur(I, J), key=lambda b: -sum(f['cl'] == 'rue' for f in b['facades']))[:3]; d = '/tmp/chauffe/'; os.makedirs(d, exist_ok=True)
    for b in B: tr.immeuble(b, d, set())
if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == 'photos': photos(int(a[1]))
    elif a[0] == 'chauffe': chauffe(int(a[1]), int(a[2]))
    else: os.environ.update(FERME='1', LYON_TELE='2'); lot(int(a[1]))
