"""Toute la ville, du centre vers les bords, en tranches et avec reprise : photo -> plan -> peinture -> tk -> tuiles -> mobilier -> arbres -> sommaire.
usage : ville_entiere.py [--duree 1000] [--seul I_J,I_J] [--jusqu_a n] [--etapes plan,tuiles]     lancé en boucle par atelier.sh fond tant que /home/claude/raw/eq_rues/VILLE existe
État : /home/claude/raw/eq_rues/etat.json (étapes faites, avec leur version et l'empreinte du relief lu). Changer un numéro de V refait l'étape partout, le centre d'abord.
Arrêt propre : créer /home/claude/raw/eq_rues/STOP."""
import sys, os, json, time, subprocess, hashlib, shutil
ICI = os.path.dirname(os.path.abspath(__file__)); RAC = os.path.dirname(os.path.dirname(ICI)); EQ = '/home/claude/raw/eq_rues/'; sys.path.insert(0, ICI); import ortho5
ETAT = os.environ.get('LYON_ETAT') or EQ + 'etat.json'; FERME = bool(os.environ.get('LYON_FERME'))                        # FERME : machine de GitHub (tools/ferme/sol_lot.py), plusieurs copies à la fois, rien à effacer ni à sommer
V = dict(plan=6, peinture=7, tk=1, tuiles=13, mobilier=4, arbres=2, pietons=1)                        # versions des étapes
DEP = dict(plan=(), peinture=('plan',), tk=('plan',), tuiles=('plan', 'peinture', 'tk', 'relief'), mobilier=('plan', 'relief'), arbres=('plan', 'relief'), pietons=('plan', 'peinture'))
SCRIPT = dict(plan='plan.py', peinture='peinture.py', tk='trottoir_secteur.py', tuiles='tuiles.py', mobilier='mobilier_secteur.py', arbres='arbres_secteur.py', pietons='pietons_secteur.py')
PHOTO = {'plan', 'peinture', 'tuiles', 'arbres'}
opt = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
def lis():
    try: return json.load(open(ETAT))
    except (OSError, ValueError): return {}
def ecris(e): json.dump(e, open(ETAT + '.tmp', 'w')); os.replace(ETAT + '.tmp', ETAT)
def relief(I, J):
    """empreinte de l'altitude du secteur : les couches t et k (à nous) n'y comptent pas"""
    if FERME:                                                                # sur une machine louée : l'empreinte calculée chez nous, le relief y arrive au centimètre
        if not EMP: EMP.update({tuple(map(int, k.split('_'))): v for k, v in json.load(open(EQ + 'empreintes.json')).items()})
        return EMP.get((I, J))
    f = f'/home/claude/raw/laser/relief/r_{I}_{J}.npz'
    if not os.path.exists(f): return None
    m = f'{os.path.getmtime(f):.0f}_{os.path.getsize(f)}'; c = EMP.get((I, J))
    if c and c[0] == m: return c[1]
    import numpy as np
    z = np.load(f); h = hashlib.md5(); [h.update(np.round(np.nan_to_num(z[k], nan=-99.) * 50).astype(np.int16).tobytes()) for k in ('h', 'p')]; EMP[I, J] = (m, h.hexdigest()[:10]); return EMP[I, J][1]
EMP = {}
GROUPES = [('plan',), ('peinture',), ('tk', 'tuiles', 'mobilier', 'arbres', 'pietons')]                       # chacun dans un processus fils (les bibliothèques ne sont lues qu'une fois)
FONCTION = dict(plan='fabrique', peinture='releve', tk='ecrit', tuiles='secteur', mobilier='secteur', arbres='secteur', pietons='secteur')
def groupe(g, I, J, limite=900):
    """exécute les étapes g dans un fils : ([(étape, secondes)], réussite)"""
    import importlib
    for k in SCRIPT.values(): importlib.import_module(k[:-3])
    etat = f'/tmp/rues-etapes-{os.getpid()}'; open(etat, 'w').close(); pid = os.fork()
    if not pid:
        code = 1; c0 = sum(os.times()[:2]); import faulthandler
        try:
            for k in g:
                fd = os.open(f'{EQ}log/{k}_{I}_{J}.log', os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o644); os.dup2(fd, 1); os.dup2(fd, 2); os.close(fd); faulthandler.dump_traceback_later(limite - 30, exit=True); t = time.time(); getattr(importlib.import_module(SCRIPT[k][:-3]), FONCTION[k])(I, J); sys.stdout.flush(); c1 = os.times()
                with open(etat, 'a') as q: q.write(f'{k} {time.time() - t:.1f} {c1[0] + c1[1] - c0:.0f}\n')
                c0 = c1[0] + c1[1]
            code = 0
        except BaseException:
            import traceback; traceback.print_exc(); sys.stderr.flush()
        os._exit(code)
    t = time.time(); r = None
    while r is None:
        p, s = os.waitpid(pid, os.WNOHANG)
        if p: r = s
        elif time.time() - t > limite: os.kill(pid, 9); os.waitpid(pid, 0); r = 1
        else: time.sleep(.3)
    F = [(a, float(b), c) for a, b, c in (l.split() for l in open(etat))]; os.remove(etat); return F, r == 0 and len(F) == len(g)
def a_faire(e, I, J):
    """étapes à refaire, dans l'ordre"""
    s = e.get(f'{I}_{J}', {}); f = s.get('fait', {}); r = relief(I, J); o = []
    if r is None: return []
    for k in V:
        dep = '.'.join([str(V[k])] + [r if d == 'relief' else f.get(d, '?') if d not in o else '!' for d in DEP[k]])
        if '!' in dep or f.get(k) != hashlib.md5(dep.encode()).hexdigest()[:8]: o.append(k)
    return o
def marque(e, I, J, k): s = e.setdefault(f'{I}_{J}', {}); f = s.setdefault('fait', {}); dep = '.'.join([str(V[k])] + [relief(I, J) if d == 'relief' else f.get(d, '?') for d in DEP[k]]); f[k] = hashlib.md5(dep.encode()).hexdigest()[:8]; s['quand'] = time.strftime('%d %H:%M')
if __name__ == '__main__':
    t0 = time.time(); duree = float(opt('--duree', 1000)); tous = [tuple(map(int, q.split('_'))) if isinstance(q, str) else tuple(q[:2]) for q in json.load(open(EQ + 'src/secteurs.json'))]; seul = opt('--seul'); L = [tuple(map(int, q.split('_'))) for q in seul.split(',')] if seul else tous[:int(opt('--jusqu_a', len(tous)))]; faits = 0
    for I, J in L:
        e = lis(); n = f'{I}_{J}'; E = a_faire(e, I, J); ec = e.get(n, {}).get('echec', {})
        if opt('--etapes'): E = [k for k in E if k in opt('--etapes').split(',')]
        if not E or any(ec.get(k, 0) >= 2 for k in E): continue
        if os.path.exists(EQ + 'STOP') or time.time() - t0 > duree: break
        if shutil.disk_usage('/home').free < 3.5e9: print('disque presque plein : on attend'); break
        if PHOTO & set(E) and not ortho5.secteur(I, J): print(n, 'photo incomplète'); e.setdefault(n, {}).setdefault('echec', {})['photo'] = ec.get('photo', 0) + 1; ecris(e); continue
        ok = True
        for G in GROUPES:
            g = [k for k in E if k in G]
            if not g or not ok: continue
            if os.path.exists(EQ + 'liste_fond') and os.path.getsize(EQ + 'liste_fond') > 1: print('une commande attend dans liste_fond : pause', flush=True); sys.exit()
            faites, ok = groupe(g, I, J); e = lis()
            for k, t, cpu in faites: marque(e, I, J, k); e[n].get('echec', {}).pop(k, None); print(f'{n} {k} {t:.0f} s, processeur {cpu} s', flush=True)
            if not ok: k = g[len(faites)]; q = e.setdefault(n, {}).setdefault('echec', {}); q[k] = q.get(k, 0) + 1; print(f'ÉCHEC {k} {n}', open(f'{EQ}log/{k}_{n}.log').read()[-1800:].replace('\n', ' | '), flush=True)
            ecris(e)
        if ok: faits += 1
        if ok and not FERME: subprocess.run([sys.executable, RAC + '/tools/index_ville.py'], stdout=subprocess.DEVNULL); ortho5.libere(I, J, {q for q in tous if not a_faire(e, *q)}, tous)
    print('secteurs finis dans cette tranche', faits, 'reste', sum(bool(a_faire(lis(), *q)) for q in tous), round(time.time() - t0), 's', flush=True)
