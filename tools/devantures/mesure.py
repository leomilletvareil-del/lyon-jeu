"""Mesure honnête : ce que le joueur lit dans la rue contre le registre, secteur par secteur.
  python3 tools/devantures/mesure.py [I,J …] [--avant dossier] [--absents]       (sans dossier : les paquets en place ; secteurs du centre par défaut)
Référence : commerces ouverts de rue (rang 1 et 2, ni étage, ni galerie, ni monument) du registre."""
from corrige_tuiles import *
SIX = [(1, 2), (1, 3), (1, 4), (2, 2), (2, 3), (2, 4)]
def pres(lots, nom): return lots.get(nu(nom), [])
def index_noms(TT):
    par = collections.defaultdict(list)
    for T in TT:
        for t in T.values():
            for im in t['im']:
                for fa in im['f']:
                    for l in (fa.get('rd') or {}).get('lots', []):
                        if l['t'] == 'boutique' and l.get('nom'): u = (l['u0'] + l['u1']) / 2; par[nu(l['nom'])].append((fa['o'][0] + fa['d'][0] * u, fa['o'][1] + fa['d'][1] * u, l, fa, im))
    return par
def mesure(I, J, T, tous):
    X = registre(); x0, z0 = TX0 + I * COTE, TZ0 + J * COTE; c = collections.Counter(); par = collections.defaultdict(list); ec, ab = [], []; inv = pai = 0
    ref = [r for r in X.values() if r['etat'] == 'ouvert' and r['rang'] < 3 and not r.get('flou') and r.get('nom') and r.get('lieu', 'rue') == 'rue' and x0 <= r['x'] < x0 + COTE and z0 <= r['z'] < z0 + COTE]; P = collections.defaultdict(list)
    for r in ref: P[nu(r['nom'])].append(r)
    for t in T.values():
        for im in t['im']:
            for fa in im['f']:
                L = (fa.get('rd') or {}).get('lots', []); seq = []
                for l in L:
                    if l['t'] in ('porte', 'cochere') and l.get('num'): c['portes'] += 1; c['portes au milieu'] += abs((l['u0'] + l['u1']) / 2 / fa['L'] - .5) < .1
                    if l['t'] != 'boutique': continue
                    c['locaux'] += 1; u = (l['u0'] + l['u1']) / 2; x, z = fa['o'][0] + fa['d'][0] * u, fa['o'][1] + fa['d'][1] * u
                    if l.get('etat') == 'vide' or l.get('cat') == 'vacant': c['vides'] += 1; continue
                    if not l.get('nom'): c['sans nom' if not l.get('cat') or l.get('inc') else 'métier seul'] += 1; continue
                    c['nommés'] += 1; q = (x, z, l, fa, im); par[nu(l['nom'])].append(q); r = min(P.get(nu(l['nom']), []), key=lambda r: math.hypot(r['x'] - x, r['z'] - z), default=None)
                    if r and math.hypot(r['x'] - x, r['z'] - z) < 40: seq.append((u, (r['x'] - fa['o'][0]) * fa['d'][0] + (r['z'] - fa['o'][1]) * fa['d'][1], l))
                for i in range(len(seq)):
                    for j in range(i + 1, len(seq)):
                        if seq[i][2]['nom'] != seq[j][2]['nom'] and abs(seq[i][1] - seq[j][1]) > 1.: pai += 1; inv += (seq[i][0] < seq[j][0]) != (seq[i][1] < seq[j][1])
    c['référence'] = len(ref); usage = collections.Counter()
    for r in ref:
        best = min(tous.get(nu(r['nom']), []), key=lambda q: math.hypot(q[0] - r['x'], q[1] - r['z']), default=None); d = math.hypot(best[0] - r['x'], best[1] - r['z']) if best else 1e9
        if d >= 25: c['loin' if best else 'absents'] += 1; ab.append(r); continue
        c['posés'] += 1; x, z, l, fa, im = best; u = (r['x'] - fa['o'][0]) * fa['d'][0] + (r['z'] - fa['o'][1]) * fa['d'][1]; e = max(0, l['u0'] - u, u - l['u1']); ec.append(e); c['point dans le local'] += e < .8; A = adresses(r)
        if A:
            c['adresse connue'] += 1; k = cle_rue(fa['r']); b = adresses_batiment(im); c['bonne rue'] += any(meme_rue(q, k) > .7 for _, q in A); c['bonne rue ou même immeuble'] += any(meme_rue(q, k) > .7 or any(meme_rue(q, w) > .7 for _, w in b) for _, q in A)
            if any(n for n, _ in A): c['numéro connu'] += 1; c['bon numéro'] += any(n and any(n in s and (meme_rue(q, w) > .7) for s, w in b) for n, q in A)
    c['paires'] = pai; c['inversées'] = inv; return c, ec, ab
def dit(c, ec, nom=''):
    p = lambda a, b: f"{100 * c[a] / max(1, c[b]):.0f} %"
    print(f"{nom:8s} référence {c['référence']:4d} | posés {c['posés']} ({p('posés', 'référence')}) loin {c['loin']} absents {c['absents']} | point dans son local {p('point dans le local', 'posés')}, écart 90e centile {np.percentile(ec, 90) if ec else 0:.1f} m | bonne rue {p('bonne rue', 'adresse connue')} bon numéro {p('bon numéro', 'numéro connu')} | ordre faux {c['inversées']}/{c['paires']} | locaux {c['locaux']} : nommés {c['nommés']}, vides {c['vides']}, sans nom {c['sans nom']}, métier seul {c['métier seul']} | portes au milieu {p('portes au milieu', 'portes')}")
if __name__ == '__main__':
    a = sys.argv[1:]; S = [tuple(map(int, q.split(','))) for q in a if re.fullmatch(r'-?\d+,-?\d+', q)] or SIX; av = a[a.index('--avant') + 1] if '--avant' in a else None; tot = collections.Counter(); E = []; AB = []; TT = {s: un(*s, essai=True)[1] if '--memoire' in a else tu.lit(f"{av or tu.FAC}/s_{s[0]}_{s[1]}.pk")[0] for s in S}; tous = index_noms(TT.values())
    for (I, J), T in TT.items():
        c, ec, ab = mesure(I, J, T, tous); dit(c, ec, f'{I}_{J}'); tot.update(c); E += ec; AB += [(I, J, r) for r in ab]
    dit(tot, E, 'TOTAL')
    if '--absents' in a:
        for I, J, r in AB: print('  ', (I, J), r['id'], r['nom'], '|', r['cat'], '|', r['x'], r['z'], r.get('adr'), r.get('num'), r.get('rue'), r['conf'], 'niv', r.get('niveau'))
