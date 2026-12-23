"""Planche de contrôle à partir des immeubles traités : photo d'origine, lecture (ouvertures dessinées), image lointaine, image proche.
  python3 tools/facades/voir.py <dossier fait/s_I_J ou essai> I,J <sortie.jpg> [nombre] [graine] [rue…]"""
import sys, random
from traite import *
def carte(b, f, r, k=16):
    e = r['e']; g = redresse(f, k)[0]; w, h = g.shape[1], g.shape[0]; ims = [g]
    lo = dec(r['lo']) if r['lo'] else np.full((8, 8, 3), 60, np.uint8); lo = cv2.resize(lo, (w, h), interpolation=cv2.INTER_LINEAR); d = lo.copy()
    for t, u, y, ww, hh, op in e['ou']:
        a, c = (int(u * k), int((f['v1'] - y - hh) * k)), (int((u + ww) * k), int((f['v1'] - y) * k)); cv2.rectangle(d, a, c, (255, 0, 255) if op.get('s') else (0, 0, 255), 2)
        if op['vf'] > .05: cv2.rectangle(d, a, (c[0], int(a[1] + (c[1] - a[1]) * op['vf'])), tuple(op.get('cv', [0, 0, 0])[::-1]), -1)
        if op['b']: cv2.line(d, (a[0], c[1]), c, (0, 200, 0), 3)
        if op['e'] in ('fronton', 'linteau', 'cintre'): cv2.line(d, a, (c[0], a[1]), dict(fronton=(0, 230, 230), linteau=(230, 230, 0), cintre=(255, 120, 0))[op['e']], 3)
    for t, y, u0, u1, *_ in e['li']: y = int((f['v1'] - y) * k); cv2.line(d, (int(u0 * k), y), (int(u1 * k), y), dict(corniche=(0, 220, 220), balcon=(0, 200, 0), bandeau=(255, 120, 0)).get(t, (0, 0, 0)), 4)
    if e.get('mr'): m = e['mr']; cv2.rectangle(d, (4, int((f['v1'] - m['y1']) * k)), (w - 4, int((f['v1'] - m['y0']) * k)), (255, 0, 0), 3); cv2.putText(d, f"mr et {m['et']} tr {m['tr']} al {m['al']}", (8, 40), 0, .8, (255, 0, 0), 2)
    if e['rd']:
        y, y0 = int((f['v1'] - e['rd']['y']) * k), int((f['v1'] - max(e['s'])) * k); cv2.line(d, (0, y), (w, y), (255, 0, 0), 3)
        for l in e['rd']['lots']: cv2.rectangle(d, (int(l['u0'] * k), y + 8), (int(l['u1'] * k), max(y + 9, y0)), dict(boutique=(0, 160, 255), porte=(60, 60, 255), cochere=(160, 0, 200), garage=(120, 120, 0)).get(l['t'], (120, 200, 120)), 2); cv2.putText(d, (l.get('nom') or l['t'][:3]).encode('ascii', 'replace').decode()[:12], (int(l['u0'] * k), min(h - 4, y + 24)), 0, .4, (0, 0, 0), 1)
    ims += [d, lo]
    if r['px']: ims.append(cv2.resize(dec(r['px']), (w, h), interpolation=cv2.INTER_LINEAR))
    return ims
def planche_rue(I, J, out, n=26, graine=1):
    """façades mal vues d'avion et servies par les vues de la rue : avion, mosaïque (violet : toujours caché), lecture, lointain, proche"""
    import rue; V, _ = rue._plan(I, J); B = [b for T in secteur(I, J).values() for b in T]; L = [(b, j) for b in B for j, f in enumerate(b['facades']) if f"{b['id']}/{j}" in V and f['L'] > 4.5 and f['v1'] - f['v0'] > 7]; L = random.Random(graine).sample(L, min(n, len(L))); C = []
    for b, j in L:
        f = b['facades'][j]; p = f"{F_}s_{I}_{J}/{b['id']}.pkl"; r = pickle.load(open(p, 'rb'))['F'][j]; a = apprete(f, 16); m = rue.marie(f, b, j, a, 16); c = carte(b, f, r); mo = (m or a or dict(g=c[0]))['g'].copy()
        if m is not None: mo[m['cache']] = (90, 0, 90)
        C.append((f"{f.get('rue')} {b['id']}/{j} {b['an']} {r['etat']} {r['vu']:.2f} {'rue seule' if m and 'seul' in m else 'avion + rue' if m else 'avion'}", [c[0], mo] + c[1:]))
    planche(C, out, W=1900, H=260)
if __name__ == '__main__':
    dos, s, out = sys.argv[1:4]; n = int(sys.argv[4]) if len(sys.argv) > 4 else 12; g = random.Random(int(sys.argv[5]) if len(sys.argv) > 5 else 0); rues = sys.argv[6:]; L = []
    for T in secteur(*map(int, s.split(','))).values():
        for b in T:
            p = f"{dos}/{b['id']}.pkl"
            if not os.path.exists(p): continue
            for j, f in enumerate(b['facades']):
                if f['cl'] == 'rue' and f['L'] > 5 and f['v1'] - f['v0'] > 8 and (not rues or f.get('rue') in rues): L.append((b, f, p, j))
    L = g.sample(L, min(n, len(L))); cases = []
    for b, f, p, j in L:
        r = pickle.load(open(p, 'rb'))['F'][j]; cases.append((f"{f.get('rue')} {b['id']} {b['an']} {r['etat']} {r['vu']:.2f}", carte(b, f, r)))
    planche(cases, out, W=2000, H=330)
