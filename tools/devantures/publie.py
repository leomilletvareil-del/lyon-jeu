"""Écrit ce que le jeu lit : public/ville/devantures/
  d_I_J.pk        lots définitifs des rez-de-chaussée (format figé avec BOUTIQUES : docs/equipes/boutiques.md, « Relevé des devantures »), mesures et photos comprises quand elles existent
  commerces.json  tous les commerces de Lyon (carte, téléphone, missions)     vides.json  locaux réellement vides
  python3 tools/devantures/publie.py [I,J …] [--force]     secteurs dont les façades ou le registre ont changé
  python3 tools/devantures/publie.py --veille              recommence toutes les deux minutes (à lancer par nohup setsid … &)"""
import subprocess, shutil
from corrige_tuiles import *
sys.path.insert(0, R + '/tools/ville'); from paquet import ecrit
SOR = R + '/public/ville/devantures/'
PAGES = EQ + 'pages/'                                             # photos mises en forme par la ferme (ferme_pages.py) : h_I_J.json.gz, r_I_J_<p>.webp, b_I_J_<p>.webp
ROBES = EQ + 'robes/'                                              # mesures sur photo (rues.py) : { 'id/k': [ { u0, u1, dv } ] } + pages d'images
def pose_j(p, o): t = p + '.tmp'; json.dump(o, open(t, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); os.replace(t, p)
def lots_origine(T): return {f"{im['id']}/{k}": json.dumps((fa.get('rd') or {}).get('lots')) for t in T.values() for im in t['im'] for k, fa in enumerate(im['f'])}
def secteur(I, J):
    p = f'{tu.FAC}s_{I}_{J}.pk'; T, _, _, m = tu.lit(p); av = lots_origine(T); bilan, _, absents = corrige(T, I, J); im = {}
    for t in T.values():
        for b in t['im']:
            for k, fa in enumerate(b['f']):
                rd = fa.get('rd')
                if rd and json.dumps(rd['lots']) != av[f"{b['id']}/{k}"]: im.setdefault(b['id'], []).append(dict(o=fa['o'], L=fa['L'], y=rd['y'], lots=rd['lots'], k=k))
    ph = photographiees(I, J, im, T, bilan); os.makedirs(SOR, exist_ok=True); q = f'{SOR}d_{I}_{J}.pk'; ecrit(q + '.tmp', {'lots': (dict(v=1, im=im), 'json.gz')}); os.replace(q + '.tmp', q); bilan['façades en photo'] = ph; return bilan, absents, os.path.getsize(q)
def photographiees(I, J, im, T, bilan):
    """façades relevées sur photo : leurs lots, mesures et morceaux de photo remplacent les lots calculés ; pages copiées à côté"""
    p, n = f'{PAGES}h_{I}_{J}.json.gz', 0; voulues = set()
    if os.path.exists(p):
        H = json.load(gzip.open(p, 'rt')); TF = {b['id']: b['f'] for t in T.values() for b in t['im']}
        for b, L in H['im'].items():
            for fa in L:
                C = [(math.hypot(q['o'][0] - fa['o'][0], q['o'][1] - fa['o'][1]) + abs(q['L'] - fa['L']), i) for i, q in enumerate(TF.get(b, [])) if q['c'] == 0]; e, i = min(C, default=(9, -1))      # façades refaites depuis la photo : même mur, à 40 cm près, sinon on n'y colle rien
                if e > .4: bilan['façades refaites, photo écartée'] += 1; continue
                q = TF[b][i]; fa.update(k=i, o=q['o'], L=q['L'], y=(q.get('rd') or fa)['y'])
                for v in fa['lots']: v['u1'] = min(v['u1'], q['L'])
                l = im.setdefault(b, []); k = next((i for i, o in enumerate(l) if o['k'] == fa['k']), None); fa = {c: v for c, v in fa.items() if c == 'lots' or v not in (None, [])}; n += bool(fa.get('photo')); voulues |= {f"{t}_{I}_{J}_{q['p']}.webp" for q in fa.get('photo', []) for t in 'rb'}
                if k is None: l.append(fa)
                else: l[k] = fa
        for f in voulues:
            if not os.path.exists(SOR + f) or os.path.getmtime(PAGES + f) > os.path.getmtime(SOR + f): shutil.copyfile(PAGES + f, SOR + f + '.tmp'); os.replace(SOR + f + '.tmp', SOR + f)
    for f in glob.glob(f'{SOR}[rb]_{I}_{J}_*.webp'):
        if os.path.basename(f) not in voulues: os.remove(f)
    return n
def murs():
    """teinte vraie des murs relevée dans la rue (r, v, b ; balance des blancs corrigée par le gris du sol ; clarté de la photo) -> raw/eq_devantures/murs.json, pour FAÇADES-PHOTO"""
    M = {}
    for p in glob.glob(PAGES + 'h_*.json.gz'): M.update({c: dict(c=v[0], n=v[1]) for c, v in json.load(gzip.open(p, 'rt'))['murs'].items() if v})
    pose_j(EQ + 'murs.json', M); return len(M)
def a_faire(force=False):
    S = []
    for q in sorted(glob.glob(tu.FAC + 's_*.pk')):
        I, J = map(int, re.match(r'.*s_(-?\d+)_(-?\d+)\.pk$', q).groups()); d = f'{SOR}d_{I}_{J}.pk'; src = [q, EQ + 'registre.pkl', f'{PAGES}h_{I}_{J}.json.gz', *[os.path.dirname(os.path.abspath(__file__)) + '/' + f for f in ('compose.py', 'rattache.py', 'corrige_tuiles.py')]]
        if force or not os.path.exists(d) or os.path.getmtime(d) < max(os.path.getmtime(s) for s in src if os.path.exists(s)): S.append((I, J))
    return sorted(S, key=lambda s: math.hypot(s[0] - 2.1, s[1] - 3.4))
FAM = [('r', 'restaurant fast_food food_court'), ('c', 'cafe bar pub biergarten coffee tea nightclub lounge hookah_lounge'), ('g', 'bakery pastry chocolate confectionery ice_cream'), ('a', 'deli cheese butcher seafood convenience supermarket grocery greengrocer marketplace farm food alcohol wine beverages organic spices frozen_food health_food pasta dairy'), ('l', 'books newsagent art antiques stationery frame collector library camera photo photo_studio'), ('k', 'theatre cinema museum arts_centre music musical_instrument'), ('p', 'pharmacy optician post_office bank bureau_de_change'), ('h', 'hotel hostel'), ('f', 'florist'), ('v', 'clothes shoes jewelry leather watches fashion_accessories bag perfumery cosmetics boutique tailor second_hand sports outdoor')]
FAM = {k: f for f, s in FAM for k in s.split()}
def ville_entiere():
    """commerces.json et vides.json : positions du registre, remplacées par celles du local quand la façade est faite"""
    X = registre(); pos = {}; vides = []
    for q in glob.glob(SOR + 'd_*.pk'):
        I, J = map(int, re.match(r'.*d_(-?\d+)_(-?\d+)\.pk$', q).groups()); D = lit_lots(q); F = {(b['id'], f['k']): (f, b) for b in fiche(I, J) for f in b['fa']}
        for b, L in D['im'].items():
            for fa in L:
                f, im = F.get((b, fa['k']), (None, None))
                if f is None: continue
                for l in fa['lots']:
                    if l['t'] != 'boutique' or l.get('ang'): continue
                    u = (l['u0'] + l['u1']) / 2; x, z = f['o'][0] + f['d'][0] * u, f['o'][1] + f['d'][1] * u; n = f['n']; e = dict(x=round(x + n[0] * 1.2, 1), z=round(z + n[1] * 1.2, 1), cap=round(math.atan2(n[0], n[1]), 3), l=round(l['u1'] - l['u0'], 1), im=b, k=fa['k'], u=[l['u0'], l['u1']], adr=(im['adr'] or '').split(';')[0], rue=f['rue'])
                    if l.get('id'): pos[l['id']] = e
                    if l.get('etat') == 'vide': r = X.get(l.get('id'), {}); vides.append(dict(e, avant=r.get('avant'), vu=r.get('preuve'), conf=l.get('conf'), **({'enseigne': l['autre'], 'photo': fa.get('ph')} if l.get('autre') and fa.get('ph', '') >= '2025' else {})))
    out, noms = [], {}
    for r in X.values():
        if r['etat'] != 'ouvert' or r.get('rang') == 4 or r.get('flou') and r['id'] not in pos or not r.get('nom') or r['rang'] == 3 and r['cat'] not in ('library', 'townhall', 'police', 'post_office', 'arts_centre'): continue
        e = pos.get(r['id']); a = r.get('adr'); adr = (f"{a[0]} " if a and a[0] else '') + (e['rue'] if e and a and meme_rue(cle_rue(a[1]), cle_rue(e['rue'])) > .7 else titre(a[1]) if a and a[1] else '') if a else ' '.join(filter(None, [r.get('num'), r.get('rue')])) or (e['rue'] if e else '')
        o = [FAM.get(r['cat'], 's'), r['nom'], e['x'] if e else round(r['x'], 1), e['z'] if e else round(r['z'], 1), adr, 1 if r.get('terrasse') else 0, r['cat'], r.get('ho') or '', {'sur': 2, 'probable': 1}.get(r['conf'], 0), {'galerie': r.get('galerie') or 'galerie', 'etage': 'étage'}.get(r.get('lieu'), '')]; out.append(o)
    json.dump(dict(v=1, champs=['famille', 'nom', 'x', 'z', 'adresse', 'terrasse', 'métier', 'horaires', 'sûreté', 'lieu'], commerces=out), open(SOR + 'commerces.json.tmp', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); s = open(SOR + 'commerces.json.tmp', encoding='utf-8').read().replace('],[', '],\n['); open(SOR + 'commerces.json.tmp', 'w', encoding='utf-8').write(s); os.replace(SOR + 'commerces.json.tmp', SOR + 'commerces.json'); pose_j(SOR + 'vides.json', vides); return len(out), len(vides)
def lit_lots(q):
    b = open(q, 'rb').read(); n = struct.unpack('<I', b[4:8])[0]; idx = json.loads(b[8:8 + n]); base = (8 + n + 3) & ~3; o, l, t = idx['lots']; return json.loads(gzip.decompress(b[base + o:base + o + l]))
import struct
if __name__ == '__main__':
    a = sys.argv[1:]; S = [tuple(map(int, q.split(','))) for q in a if re.fullmatch(r'-?\d+,-?\d+', q)]
    while True:
        L = S or a_faire('--force' in a)
        for I, J in L:
            t = time.time()
            try: b, ab, n = secteur(I, J); print(time.strftime('%H:%M'), (I, J), dict(b), len(ab), 'sans place', round(n / 1000), 'Ko', round(time.time() - t, 1), 's', flush=True)
            except Exception as e: print('ÉCHEC', (I, J), repr(e), flush=True)
        if L: print('ville :', *ville_entiere(), 'commerces et locaux vides ;', murs(), 'murs relevés', flush=True); subprocess.run([sys.executable, R + '/tools/index_ville.py'], cwd=R, stdout=subprocess.DEVNULL)
        if '--veille' not in a: break
        for f in (registre, affectation, fiche): f.cache_clear()
        a = [x for x in a if x != '--force']; time.sleep(120)
