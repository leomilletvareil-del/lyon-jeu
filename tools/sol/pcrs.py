"""Plan topographique officiel de la Métropole (PCRS, 10 cm, altitudes) -> eq_rues/pcrs/a<arr>.npz, en repère du jeu (x, z) et altitude du jeu (NaN = inconnue).
usage : pcrs.py 2 3 …   (fichiers GML par arrondissement) ; pcrs.py 1  (par le service WFS, le fichier du 1er manque).
Contenu : pour chaque couche de lignes, <couche>_c float32 (n, 3) x z y, <couche>_o int32 (m + 1) débuts, <couche>_a int16 (m,) attribut ; points : leve (n, 3), arbre (n, 3) + arbre_a."""
import sys, os, zipfile, json, time, subprocess
import numpy as np
from lxml import etree
OX, OY = 1842511.1137, 5174721.0176; Y0 = 168.0
SRC = '/home/claude/raw/officiel/pcrs/'; OUT = '/home/claude/raw/eq_rues/pcrs/'
P = '{http://cnig.gouv.fr/pcrs}'; G = '{http://www.opengis.net/gml/3.2}'
LIGNES = {'LimiteVoiriePCRS': 'limite', 'MarcheEscalierPCRS': 'marche', 'MurPCRS': 'mur', 'PilePontPCRS': 'pile', 'PilierParticulierPCRS': 'pilier', 'ProeminenceBatiPCRS': 'saillie', 'QuaiFluvioMaritimePCRS': 'quaifl', 'QuaiRailPCRS': 'quairail', 'RailPCRS': 'rail', 'SeuilPCRS': 'seuil', 'FacadePCRS': 'facade', 'HabillageEnveloppePCRS': 'habe', 'HabillageLignesPCRS': 'habl'}
WFS = {'limitevoiriepcrs': 'limite', 'marcheescalierpcrs': 'marche', 'murpcrs': 'mur', 'pilepontpcrs': 'pile', 'pilierparticulierpcrs': 'pilier', 'proeminencebatipcrs': 'saillie', 'quaifluviomaritimepcrs': 'quaifl', 'quairailpcrs': 'quairail', 'railpcrs': 'rail', 'seuilpcrs': 'seuil', 'facadepcrs': 'facade', 'habillageenveloppepcrs': 'habe', 'habillagelignespcrs': 'habl', 'habillagepointpcrs': 'habp', 'affleurantenveloppepcrs': 'affe', 'affleurantpointpcrs': 'affp', 'arbrepcrs': 'arbre', 'pointlevepcrs': 'leve'}
def jeu(t, d):
    """X Y Z NGF -> x, z (sud), y ; altitude nulle ou absurde -> NaN"""
    a = np.asarray(t, np.float64).reshape(-1, d); y = a[:, 2] if d > 2 else np.full(len(a), np.nan)
    y = np.where(np.isfinite(y) & (y > 140) & (y < 340), y - Y0, np.nan); return np.stack([a[:, 0] - OX, OY - a[:, 1], y], 1).astype(np.float32)
def nombre(s):
    try: return int(s)
    except (TypeError, ValueError): return -1
def xyz(q): return [q[0], q[1], (q[2] if len(q) > 2 and isinstance(q[2], (int, float)) else 0)]
RES = {}                                                                   # réseau d'une plaque : numéro d'ordre
class Sac:
    def __init__(s): s.L = {}; s.pts = {}
    def ligne(s, c, a, att): s.L.setdefault(c, []).append((a, att))
    def point(s, c, a, att): s.pts.setdefault(c, []).append((a, att))
    def ecrit(s, f):
        d = {}
        for c, l in s.L.items(): d[c + '_c'] = np.concatenate([a for a, _ in l]); d[c + '_o'] = np.r_[0, np.cumsum([len(a) for a, _ in l])].astype(np.int32); d[c + '_a'] = np.array([b for _, b in l], np.int16)
        for c, l in s.pts.items(): d[c] = np.concatenate([a for a, _ in l]); d[c + '_a'] = np.array([b for a, b in l for _ in range(len(a))], np.int16)
        d['reseaux'] = np.array(sorted(RES, key=RES.get)); np.savez_compressed(f + '.tmp.npz', **d); os.replace(f + '.tmp.npz', f); print(os.path.basename(f), {c: len(l) for c, l in {**s.L, **s.pts}.items()}, os.path.getsize(f) // 1024, 'Ko', flush=True)
def genre_arbre(r): r = (r or '').lower(); return 1 if 'conif' in r or 'résin' in r or 'resin' in r else 0
def gml(arr):
    z = zipfile.ZipFile(f'{SRC}6938{arr}.zip'); S = Sac(); t0 = time.time()
    with z.open(z.namelist()[0]) as f:
        for ev, e in etree.iterparse(f, tag=P + 'featureMember', huge_tree=True):
            o = e[0]; t = etree.QName(o).localname
            if t in LIGNES:
                att = nombre(o.findtext(P + 'typeMur')) if t == 'MurPCRS' else nombre(o.findtext(P + 'thematique'))
                for q in o.iter(G + 'posList'):
                    if 'interior' in (q.getparent().getparent().tag or ''): continue
                    a = np.fromstring(q.text, sep=' ')
                    if len(a) >= 6: S.ligne(LIGNES[t], jeu(a[:len(a) // 3 * 3], 3), att)
            elif t == 'AffleurantPCRS':
                nat = nombre(o.findtext(P + 'nature')); r = o.findtext(P + 'reseau') or ''; att = max(nat, 0) * 64 + RES.setdefault(r, len(RES)); env = [q for q in o.iter(G + 'posList')]
                if env:
                    for q in env:
                        a = np.fromstring(q.text, sep=' ')
                        if len(a) >= 9: S.ligne('affe', jeu(a[:len(a) // 3 * 3], 3), att)
                else:
                    for q in o.iter(G + 'pos'): S.point('affp', jeu(np.fromstring(q.text, sep=' ')[:3], 3), att)
            elif t == 'PointLevePCRS': S.point('leve', jeu(np.fromstring(o.find('.//' + G + 'pos').text, sep=' ')[:3], 3), 0)
            elif t == 'ArbrePCRS': S.point('arbre', jeu(np.fromstring(o.find('.//' + G + 'pos').text, sep=' ')[:3], 3), genre_arbre(o.findtext(P + 'reference')))
            elif t == 'HabillagePointsPCRS':
                for q in o.iter(G + 'pos'): S.point('habp', jeu(np.fromstring(q.text, sep=' ')[:3], 3), nombre(o.findtext(P + 'thematique')))
            e.clear()
            while e.getprevious() is not None: del e.getparent()[0]
    S.ecrit(f'{OUT}a{arr}.npz'); print(arr, round(time.time() - t0), 's', flush=True)
def wfs(bb, nom):
    """bb en EPSG:3946 (X0, Y0, X1, Y1)"""
    S = Sac(); U = 'https://download.data.grandlyon.com/wfs/grandlyon?SERVICE=WFS&VERSION=2.0.0&request=GetFeature&outputFormat=application/json&SRSNAME=EPSG:3946'
    for c, n in WFS.items():
        i = 0; tot = None
        while tot is None or i < tot:
            f = f'/tmp/pcrs_wfs_{c}.json'; r = subprocess.run(['curl', '-s', '-f', '--retry', '6', '--retry-delay', '8', '-m', '600', '-o', f, f'{U}&typename=metropole-de-lyon:pub_pcrs.{c}&COUNT=20000&STARTINDEX={i}&SORTBY=gid&BBOX={bb[0]},{bb[1]},{bb[2]},{bb[3]},EPSG:3946'])
            if r.returncode: print('échec', c, r.returncode, flush=True); break
            d = json.load(open(f)); os.remove(f); tot = d.get('numberMatched') or d.get('totalFeatures') or 0; F = d['features']; i += len(F)
            if not F: break
            for o in F:
                p, g = o['properties'], o['geometry']
                if not g: continue
                T, C = g['type'], g['coordinates']; ls = [C] if T in ('LineString',) else [C[0]] if T == 'Polygon' else C if T == 'MultiLineString' else [q[0] for q in C] if T == 'MultiPolygon' else None
                if c.startswith('affleurant'): att = max(nombre(p.get('idnatureaffleurant') or p.get('idnature')), 0) * 64 + RES.setdefault(p.get('idnaturereseau') or p.get('reseau') or '', len(RES))
                elif c == 'murpcrs': att = nombre(p.get('idtypemur') or p.get('typemur'))
                elif c == 'arbrepcrs': att = genre_arbre(p.get('reference'))
                else: att = nombre(p.get('idcategoriethematique'))
                if i == len(F) and o is F[0]: print(c, tot, T, p, flush=True)
                if ls is None:
                    for q in ([C] if T == "Point" else C): len(q) > 1 and S.point(n, jeu([xyz(q)], 3), att)
                else:
                    for l in ls:
                        if sum(len(q) > 1 for q in l) > 1: S.ligne(n, jeu([xyz(q) for q in l if len(q) > 1], 3), att)
    S.ecrit(OUT + nom + '.npz')
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for a in sys.argv[1:]:
        if os.path.exists(f'{OUT}a{a}.npz'): continue
        if a == '1': wfs((1841450, 5175350, 1843350, 5176750), 'a1')
        else: gml(a)
