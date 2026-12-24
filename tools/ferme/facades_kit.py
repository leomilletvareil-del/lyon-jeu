"""Prépare sur notre serveur ce dont les machines gratuites de GitHub ont besoin pour calculer les façades (voir facades.sh).
  python3 tools/ferme/facades_kit.py <nom> [tout | A,B A,B …]        blocs de 4 x 4 secteurs (A = I // 4, B = J // 4) ; « tout » = la ville entière
-> tools/ferme/commande_facades.json     lots (une machine chacun) et arrondissements à télécharger
   /home/claude/raw/eq_photo/ferme/kit/  sources compactées (75 Mo : maquettes lues, OpenStreetMap, BDNB, numéros, seuils, laser, réseau de lecture, façades modèles), placées dans kit/ de l'envoi
Rien n'est refait si les sources n'ont pas changé."""
import os, sys, json, glob, tarfile, lzma, io, pickle, collections, hashlib
import numpy as np
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); RAW = '/home/claude/raw/'; EQ = RAW + 'eq_photo/'; SRC = RAW + 'ville/src/'; KIT = EQ + 'ferme/kit/'; sys.path.insert(0, R + '/tools/facades')
def dit(*a): print(*a, flush=True)
def empreinte(F): return hashlib.md5(repr([(f, os.path.getsize(f), int(os.path.getmtime(f))) for f in F]).encode()).hexdigest()
def archive(nom, F, racine=RAW, extra=None):
    """tar.xz des fichiers F (chemins gardés sous `racine`), refait seulement si l'un d'eux a changé"""
    p, m = f'{KIT}{nom}.tar.xz', f'{KIT}{nom}.md5'; e = empreinte(F) + (hashlib.md5(b''.join(v for _, v in extra)).hexdigest() if extra else '')
    if os.path.exists(p) and os.path.exists(m) and open(m).read() == e: return
    with lzma.open(p + '.tmp', 'wb', preset=4) as z, tarfile.open(fileobj=z, mode='w') as t:
        def pose(i): i.mtime = 0; i.uid = i.gid = 0; i.uname = i.gname = ''; return i
        for f in F: t.add(f, os.path.relpath(f, racine), filter=pose)
        for n, v in extra or []: i = pose(tarfile.TarInfo(n)); i.size = len(v); t.addfile(i, io.BytesIO(v))
    os.replace(p + '.tmp', p); open(m, 'w').write(e); dit(nom, len(F), 'fichiers ->', round(os.path.getsize(p) / 1e6, 1), 'Mo')
def photos():
    """{arrondissement: {I_J: [noms des photos des immeubles du secteur]}}"""
    p, m = KIT + 'photos.json', KIT + 'photos.md5'; F = sorted(glob.glob(SRC + 'bati/b_*.pkl')); e = empreinte(F)
    if os.path.exists(p) and os.path.exists(m) and open(m).read() == e: return json.load(open(p))
    D = collections.defaultdict(lambda: collections.defaultdict(set))
    for f in F:
        I, J, a = os.path.basename(f)[2:-4].split('_')
        for b in pickle.load(open(f, 'rb')):
            for s in b['surfs']:
                if s['tex']: D[a][f'{I}_{J}'].add(os.path.basename(s['tex']))
    D = {a: {s: sorted(v) for s, v in sorted(q.items())} for a, q in sorted(D.items())}; json.dump(D, open(p + '.tmp', 'w'), separators=(',', ':')); os.replace(p + '.tmp', p); open(m, 'w').write(e); return D
def besoins(seuil=.9):
    """{I_J: [immeuble/façade]} : façades sur rue que l'avion voit mal, d'après les paquets en place"""
    sys.path.insert(0, R + '/tools/ville'); from paquet import lit; D = {}
    for f in sorted(glob.glob(R + '/public/ville/facades/s_*.pk')):
        L = [f"{b['id']}/{j}" for k, v in lit(f).items() if k.startswith('t_') for b in v['im'] for j, x in enumerate(b['f']) if x['c'] == 0 and x['L'] > 2 and (x.get('syn') or x.get('vr') or (x.get('q') or 0) < seuil) and max(p[1] for p in x['p']) - min(p[1] for p in x['p']) > 4]
        if L: D[os.path.basename(f)[2:-3]] = L
    return D
def kit():
    os.makedirs(KIT, exist_ok=True); G = collections.defaultdict(list)
    for f in sorted(glob.glob(SRC + 'bati/b_*.pkl')): G[f[-5]].append(f)
    for a, F in sorted(G.items()): archive(f'bati_{a}', F)
    for n in ('osm', 'bdnb', 'numeros'): archive(n, [f'{SRC}{n}.pkl'])
    c, o, n = [], [0], 0                                       # seuils des portes : la seule part du plan à 10 cm qui serve ici
    for f in sorted(glob.glob(RAW + 'eq_rues/pcrs/a*.npz')):
        with np.load(f) as z: q, d = z['seuil_c'], z['seuil_o']
        for i in range(len(d) - 1): c.append(q[d[i]:d[i + 1]]); n += d[i + 1] - d[i]; o.append(n)
    b = io.BytesIO(); np.savez(b, seuil_c=np.concatenate(c), seuil_o=np.array(o)); archive('seuils', [], extra=[('eq_rues/pcrs/a0.npz', b.getvalue())])
    archive('laser', sorted(glob.glob(RAW + 'laser/neufs/*.pkl') + glob.glob(RAW + 'laser/neufs/*.json') + glob.glob(RAW + 'laser/toits/*.json')))
    archive('lecture', [EQ + 'modeles/cmp3.onnx', EQ + 'modeles_facades.pkl'] + sorted(f for f in glob.glob(EQ + 'calib/*.npy') if 'tmp' not in f))
    archive('rue', sorted(glob.glob(EQ + 'rue/*.pkl')), extra=[('eq_photo/besoins.json', json.dumps(besoins()).encode())])      # couleurs déjà relevées depuis la rue, façades mal vues d'avion à relire dans les panoramas
    archive('panos', [f for f in (EQ + 'panos.npz', EQ + 'poses_accord.npz') if os.path.exists(f)])                      # index allégé des vues de rue de la Métropole (vraies couleurs, rue.py)
    return photos()
def commande(nom, choix):
    """regroupe les blocs en lots : un petit bloc rejoint un voisin ; un lot = une machine"""
    P = kit(); S = collections.defaultdict(list); N = collections.Counter()
    for a, q in P.items():
        for s, v in q.items():
            I, J = map(int, s.split('_')); b = (I // 4, J // 4); N[b] += len(v)
            if s not in S[b]: S[b].append(s)
    B = sorted(S) if choix == ['tout'] else sorted({tuple(map(int, c.split(','))) for c in choix} & set(S)); L = {b: [b] for b in B if N[b] >= 450 or choix != ['tout']}
    for b in B:
        if b in L: continue
        k = min(L, key=lambda q: (abs(q[0] - b[0]) + abs(q[1] - b[1]), sum(N[x] for x in L[q]))); L[k].append(b)
    lots = [dict(n=n, blocs=[f'{A},{b}' for A, b in v], secteurs=sorted(s for q in v for s in S[q]), photos=sum(N[q] for q in v)) for n, v in enumerate(sorted(L.values(), key=lambda v: -sum(N[q] for q in v)))]
    arr = []
    for a, q in P.items():
        l = [x['n'] for x in lots if any(s in q for s in x['secteurs'])]
        if l: arr.append(dict(a=int(a), lots=l))
    assert all(len(x['lots']) <= 12 for x in arr), 'plus de 12 lots pour un arrondissement : ajouter des étapes dans facades.yml'
    from traite import VERSION
    if os.environ.get('SAUF_CENTRE'):                          # le centre (30 secteurs) est parti à part
        for x in lots: x['secteurs'] = [s for s in x['secteurs'] if not (0 <= int(s.split('_')[0]) < 5 and 0 <= int(s.split('_')[1]) < 6)]
        lots = [x for x in lots if x['secteurs']]
    E = [s for s in os.environ.get('ESSAI', '').split(',') if s]
    if E:                                                      # essai : quelques secteurs seulement, avec des planches de contrôle ; les numéros de lots ne changent pas (photos déjà partagées par lot)
        for x in lots: x['secteurs'] = [s for s in x['secteurs'] if s in E]; x['blocs'] = sorted({f"{int(s.split('_')[0]) // 4},{int(s.split('_')[1]) // 4}" for s in x['secteurs']})
        lots = [dict(x, essai=1) for x in lots if x['secteurs']]
    C = dict(nom=nom, version=VERSION, lots=lots, photos=arr, photos_du_travail=os.environ.get('PHOTOS_DU_TRAVAIL', '')); json.dump(C, open(R + '/tools/ferme/commande_facades.json', 'w'), indent=1)
    for x in lots: dit('lot', x['n'], 'blocs', x['blocs'], len(x['secteurs']), 'secteurs', x['photos'], 'immeubles')
    dit('photos :', {x['a']: x['lots'] for x in arr}, '| kit', round(sum(os.path.getsize(KIT + f) for f in os.listdir(KIT)) / 1e6, 1), 'Mo'); return C
if __name__ == '__main__': commande(sys.argv[1] if len(sys.argv) > 1 else 'essai', sys.argv[2:] or ['tout'])
