"""Prépare sur notre serveur ce qu'il faut aux machines gratuites de GitHub pour fabriquer le sol, les arbres, le mobilier et le réseau à pied (voir sol.sh).
  python3 tools/ferme/sol_kit.py <nom> [tout | reste | I_J I_J …]      tout : les 234 secteurs ; reste : ceux qui n'ont pas encore de sol ou dont le relief a changé
  python3 tools/ferme/sol_kit.py --reserve [tout | …]                  serre les paquets d'avance, sans toucher au kit ni à la commande (l'envoi suivant ne prend plus que quelques secondes)
-> tools/ferme/commande_sol.json              lots de secteurs voisins (une machine chacun)
   /home/claude/raw/eq_rues/ferme/kit/*.xz     un paquet de sources par lot (OpenStreetMap, plan au 10 cm, couches de la Métropole, bâti, relief, arbres au laser) : données ouvertes seulement
Sur la machine : sol_lot.py. Rien n'y est secret : le dépôt est public."""
import sys, os, json, glob, lzma, pickle, hashlib, time, fcntl
import numpy as np
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); RAW = '/home/claude/raw/'; EQ = RAW + 'eq_rues/'; SRC = EQ + 'src/'; KIT = EQ + 'ferme/kit/'; PAR_LOT = 12
# ---------- nombres serrés : millimètres entiers, différences successives, octets rangés par poids ----------
def serre(o):
    A = []
    def f(o):
        if isinstance(o, np.ndarray) and o.dtype.kind in 'fiu' and o.size: A.append(o); return ('\0A', len(A) - 1)
        if isinstance(o, dict): return {k: f(v) for k, v in o.items()}
        if isinstance(o, tuple): return ('\0T', [f(v) for v in o])
        if isinstance(o, list): return [f(v) for v in o]
        return o
    s = f(o); m, F = [], []
    for a in A:
        b = a.reshape(len(a), -1) if a.ndim else a.reshape(1, 1); trou = None
        if a.dtype.kind == 'f': t = ~np.isfinite(b); trou = np.packbits(t).tobytes() if t.any() else None; q = np.round(np.where(t, 0, b) * 1000).astype(np.int64)
        else: q = b.astype(np.int64)
        d = np.diff(q, axis=0, prepend=q[:1] * 0); z = ((d << 1) ^ (d >> 63)).astype(np.uint64); m.append((a.dtype.str, a.shape, trou, bool((z >> 32).any()))); F.append(z.T.ravel())
    z = np.concatenate(F) if F else np.zeros(0, np.uint64); return pickle.dumps(dict(s=s, m=m, z=[((z >> np.uint64(8 * k)) & np.uint64(255)).astype(np.uint8).tobytes() for k in range(8 if (z >> np.uint64(32)).any() else 4)]), protocol=5)
def desserre(b):
    d = pickle.loads(b); z = np.zeros(len(d['z'][0]), np.uint64)
    for k, q in enumerate(d['z']): z |= np.frombuffer(q, np.uint8).astype(np.uint64) << np.uint64(8 * k)
    q = (z >> np.uint64(1)).astype(np.int64) ^ -(z & np.uint64(1)).astype(np.int64); A, i = [], 0
    for t, sh, trou, _ in d['m']:
        n = int(np.prod(sh)); l = sh[0] if sh else 1; c = np.cumsum(q[i:i + n].reshape(-1, l).T, 0); i += n; dt = np.dtype(t)
        if dt.kind == 'f':
            c = c / 1000.
            if trou is not None: c[np.unpackbits(np.frombuffer(trou, np.uint8))[:c.size].reshape(c.shape).astype(bool)] = np.nan
        A.append(c.astype(dt).reshape(sh))
    def f(o):
        if isinstance(o, tuple) and len(o) == 2 and o[0] == '\0A': return A[o[1]]
        if isinstance(o, tuple) and len(o) == 2 and o[0] == '\0T': return tuple(f(v) for v in o[1])
        if isinstance(o, dict): return {k: f(v) for k, v in o.items()}
        if isinstance(o, list): return [f(v) for v in o]
        return o
    return f(d['s'])
def lis(f):
    """un fichier de sources, prêt à serrer : ('pkl' | 'npz', contenu)"""
    if f.endswith('.npz'):
        z = np.load(f); d = {k: z[k] for k in z.files}
        return 'npz', {k: ([str(v) for v in a] if a.dtype.kind == 'U' else a) for k, a in d.items()}
    return 'pkl', pickle.load(open(f, 'rb'))
def pose(f, genre, d):
    """réécrit un fichier de sources tel que la chaîne l'attend"""
    os.makedirs(os.path.dirname(f), exist_ok=True)
    if genre == 'npz': np.savez(f + '.tmp.npz', **{k: np.array(a) for k, a in d.items()}); os.replace(f + '.tmp.npz', f)
    else: pickle.dump(d, open(f + '.tmp', 'wb'), protocol=5); os.replace(f + '.tmp', f)
def fichiers(I, J):
    n = f'{I}_{J}'; F = [f'{SRC}{k}_{n}.{e}' for k, e in (('osm', 'pkl'), ('pcrs', 'npz'), ('couches', 'pkl'), ('bati', 'pkl'))] + [f'{RAW}laser/arbres/{n}.npz', f'{RAW}laser/haut/{n}.npz'] + [f'{RAW}laser/relief/r_{I + a}_{J + b}.npz' for a in (-1, 0, 1) for b in (-1, 0, 1)]; return [f for f in F if os.path.exists(f)]
def lots(S):
    """paquets de secteurs voisins, d'environ PAR_LOT"""
    reste = set(S); L = []
    while reste:
        a = min(reste, key=lambda q: (q[0] + q[1], q[0])); l = [a]; reste.discard(a)
        while len(l) < PAR_LOT and reste:
            c = np.mean(l, 0); b = min(reste, key=lambda q: (min(max(abs(q[0] - p[0]), abs(q[1] - p[1])) for p in l) > 1, (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2))
            if min(max(abs(b[0] - p[0]), abs(b[1] - p[1])) for p in l) > 2 and len(l) > 4: break
            l.append(b); reste.discard(b)
        L.append(sorted(l))
    if len(L) > 1:                                                          # les miettes rejoignent le lot le plus proche
        for l in [l for l in L if len(l) < 4]:
            L.remove(l); c = np.mean(l, 0); min(L, key=lambda m: np.hypot(*(np.mean(m, 0) - c)) + (len(m) + len(l) > PAR_LOT + 5) * 99).extend(l)
    return L
if __name__ == '__main__':
    AVANCE = '--reserve' in sys.argv; A = [a for a in sys.argv[1:] if a != '--reserve']; nom = 'reserve' if AVANCE else A.pop(0) if A else 'essai'; q = A or ['tout']; tous = [tuple(s[:2]) for s in json.load(open(SRC + 'secteurs.json'))]; sys.path.insert(0, RAC + '/tools/sol')
    if q == ['tout']: S = tous
    elif q == ['reste']: import ville_entiere as v; e = v.lis(); D = RAC + '/public/ville/sol/'; S = [s for s in tous if not os.path.exists(f'{D}t_{s[0]}_{s[1]}.pk') or not os.path.exists(f'{D}m_{s[0]}_{s[1]}.pk')]
    else: S = [tuple(map(int, s.split('_'))) for s in q]
    RES = EQ + 'ferme/reserve/'; os.makedirs(RES, exist_ok=True); os.makedirs(KIT, exist_ok=True); t = time.time(); L = lots(S); from plan import _tabliers; _tabliers()
    if not AVANCE:                                                          # ce que tous les lots partagent, et la place nette
        [os.remove(f) for f in glob.glob(KIT + '*')]
        if not os.path.exists(EQ + 'murs_centre.pkl') and os.path.exists(EQ + 'classes.pkl'): pickle.dump({'murs': pickle.load(open(EQ + 'classes.pkl', 'rb'))['murs']}, open(EQ + 'murs_centre.pkl', 'wb'), protocol=5)
        C = [f for f in (SRC + 'secteurs.json', EQ + 'murs_centre.pkl', EQ + 'tabliers.pkl', RAW + 'laser/arbres/especes.json') if os.path.exists(f)]
        import ville_entiere as V; json.dump({f'{a}_{b}': V.relief(a, b) for a, b in S}, open(EQ + 'empreintes.json', 'w')); C.append(EQ + 'empreintes.json')
        with lzma.open(KIT + 'commun.xz', 'wb', preset=6) as z: pickle.dump({f: open(f, 'rb').read() for f in C}, z, protocol=5)
    garde = set()                                                           # paquets déjà serrés, repris si leurs sources n'ont pas changé ; un verrou par paquet : deux envois à la fois se partagent le travail
    for n, l in enumerate(L):
        F = sorted({f for s in l for f in fichiers(*s)}); cle = hashlib.md5(repr([(f, os.path.getsize(f), int(os.path.getmtime(f))) for f in F]).encode()).hexdigest()[:16]; r = f'{RES}{cle}.xz'; garde.add(r)
        with open(EQ + 'ferme/verrou', 'w') as v:
            fcntl.flock(v, fcntl.LOCK_EX)
            if not os.path.exists(r):
                with lzma.open(r + '.tmp', 'wb', preset=2) as z:
                    for f in F:
                        g, d = lis(f)
                        if '/laser/relief/' in f: d = {k: (np.round(a, 2) if a.dtype.kind == 'f' else a) for k, a in d.items() if k in ('h', 'p', 'eau')}      # au centimètre
                        pickle.dump((f, g, serre(d)), z, protocol=5)
                os.replace(r + '.tmp', r)
        if not AVANCE: k = f'{KIT}lot_{n}.xz'; os.path.exists(k) and os.remove(k); os.link(r, k)
        print('lot', n, len(l), 'secteurs', ' '.join(f'{a}_{b}' for a, b in l), round(os.path.getsize(r) / 1e6, 1), 'Mo', round(time.time() - t), 's', flush=True)
    if AVANCE: print('réserve prête :', len(L), 'lots', round(sum(map(os.path.getsize, garde)) / 1e6, 1), 'Mo'); sys.exit()
    [os.remove(f) for f in glob.glob(RES + '*') if f not in garde and time.time() - os.path.getmtime(f) > 7200]
    json.dump(dict(nom=nom, lots=[dict(n=n, secteurs=[f'{a}_{b}' for a, b in l]) for n, l in enumerate(L)]), open(RAC + '/tools/ferme/commande_sol.json', 'w'), indent=1); print(len(L), 'lots', len(S), 'secteurs, kit', round(sum(os.path.getsize(f) for f in glob.glob(KIT + '*')) / 1e6, 1), 'Mo')
