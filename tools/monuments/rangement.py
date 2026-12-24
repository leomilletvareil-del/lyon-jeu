"""Range ce que fabrique.py a produit (quelques secondes, sans danger à tout moment) :
  loin.pk        toute la ville vue de loin : info (json), g (glb, un maillage par monument), im_k (webp 512², 16 cases de 128 ou 4 de 256)
  s_<I>_<J>.pk   par secteur : <cle>.g (niveau moyen, glb), <cle>.im (webp 512²), <cle>.c (collisions)
  <cle>.tel.webp image de 2 048 pixels posée de près sur le modèle moyen (téléphones, monuments du centre)
  monuments.json liste des monuments présents (lue aussi par les façades)
Collisions <cle>.c : u32 sommets, u32 triangles | Int16 x,y,z en 2 cm depuis (cx, cy, cz) de l'info | Uint16 ou Uint32 indices | Uint8 matière"""
import os, sys, json, subprocess, struct, glob, numpy as np, cv2
import atlas, glb
from fabrique import ETAPES, DEST, TOUT, ICI, JEU
from liste import BATIMENTS, VILLE, PONTS
sys.path.insert(0, os.path.join(JEU, 'tools/ville')); from paquet import ecrit
GRANDS = {'fourviere', 'saint_jean', 'hotel_de_ville', 'hotel_dieu', 'opera', 'tour_metallique', 'part_dieu', 'tour_incity', 'musee_confluences', 'palais_justice', 'beaux_arts', 'bourse', 'saint_nizier', 'part_dieu_centre', 'gare_part_dieu', 'perrache', 'halle_tony_garnier', 'stade_gerland', 'cite_internationale'}


def compresse(noeuds, bits=14):
    """-> octets d'un glb meshopt sans image"""
    f = f'/tmp/range_{os.getpid()}'; glb.ecrit(f + '.glb', noeuds, [], [dict(name='m')]); subprocess.run(['node', os.path.join(ICI, 'compresse.mjs'), f + '.glb', f + '.c.glb', str(bits)], check=True, stdout=subprocess.DEVNULL); b = open(f + '.c.glb', 'rb').read(); os.remove(f + '.glb'); os.remove(f + '.c.glb'); return b


def atomique(chemin, items): ecrit(chemin + '.part', items); os.replace(chemin + '.part', chemin)


def publie_emprises(cles):
    """emprises.json : seulement les monuments fabriqués (les façades et le jeu cessent alors de montrer l'immeuble ordinaire)"""
    d = DEST + 'emprises.json'; t = os.path.join(ICI, 'emprises_tout.json'); pub = json.load(open(d)) if os.path.exists(d) else []; tout = {e['cle']: e for e in json.load(open(t))} if os.path.exists(t) else {}; vu = {e['cle'] for e in pub}
    out = [tout.get(e['cle'], e) for e in pub] + [tout[c] for c in tout if c in cles and c not in vu]
    if out != pub: json.dump(out, open(d + '.part', 'w'), ensure_ascii=False, separators=(',', ':')); os.replace(d + '.part', d); print('emprises.json :', len(pub), '->', len(out))


# photo de 2018 prise au soleil bas (trop jaune) ou au ciel (trop grise) : part de retour vers la teinte de la pierre relevée sur des vues de rue (Panoramax 2022-2026)
TEINTE = dict(beaux_arts=.8, hotel_de_ville=.6, mairie_1=.5, bourse=.5, ainay=.35, celestins=.35, opera=.3)


TEL = {k for k, g, *_ in TOUT if g in ('batiment', 'objet')}


def telephone(cle, genre):
    """image plus nette du modèle moyen pour les téléphones : l'atlas du modèle proche en 2 048 pixels au plus"""
    f, g = DEST + cle + '.tel.webp', DEST + cle + '.glb'
    if cle not in TEL: return 0
    if not os.path.exists(f) or os.path.getmtime(f) < os.path.getmtime(g):
        d = open(g, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); b = j['bufferViews'][j['images'][0]['bufferView']]; o = 28 + n + b.get('byteOffset', 0); im = cv2.imdecode(np.frombuffer(d[o:o + b['byteLength']], np.uint8), 1)
        c = min(2048, im.shape[0]); im = cv2.resize(im, (c, c), interpolation=cv2.INTER_AREA) if c < im.shape[0] else im; open(f + '.part', 'wb').write(atlas.webp(im, 72)); os.replace(f + '.part', f)
    return os.path.getsize(f)


def main():
    import fcntl; verrou = open('/tmp/mon_range', 'w'); fcntl.flock(verrou, fcntl.LOCK_EX)          # un rangement à la fois, même si une fabrication est en cours
    info, noeuds, S = [], [], {}; cases, im = {128: [], 256: []}, []; memo = os.path.join(ETAPES, 'range'); os.makedirs(memo, exist_ok=True)
    def place(c):                                                       # case libre dans une couche 512²
        if not cases[c]: im.append(np.full((512, 512, 3), 127, np.uint8)); cases[c] = [(len(im) - 1, x, y) for y in range(0, 512, c) for x in range(0, 512, c)][::-1]
        return cases[c].pop()
    for cle, genre, nom, *_ in TOUT:
        f = ETAPES + cle + '.npz'
        if not os.path.exists(f) or not os.path.exists(DEST + cle + '.glb'): continue
        z = np.load(f)
        if 'format' not in z.files: continue
        c = 256 if cle in GRANDS else 128; k, x, y = place(c); im[k][y:y + c, x:x + c] = cv2.resize(z['img'], (c, c), interpolation=cv2.INTER_AREA); nu = z['nuit']; lo, hi = z['lo'], z['hi']; ce = (lo + hi) / 2; I, J = int(np.floor((ce[0] + 1280) / 512)), int(np.floor((ce[2] + 2176) / 512))
        at, idl = {a[2:]: z[a] for a in z.files if a.startswith('l_') and a != 'l_idx'}, z['l_idx']; cap = 2600 if cle in GRANDS else 1000 if cle in BATIMENTS and cle not in VILLE or cle in PONTS else 600
        if len(idl) > cap * 3.9:                                            # au-delà : « loin.pk » dépasserait ses 3 Mo ; résultat gardé d'une fois sur l'autre
            r = os.path.join(memo, cle + '.loin.npz')
            if not os.path.exists(r) or os.path.getmtime(r) < os.path.getmtime(f): from fabrique import allege; os.environ['SLOPPY'] = '1' if genre == 'pont' else ''; at, idl = allege(at, idl.reshape(-1).astype('u4'), cap, cle + '_l', None, .6); np.savez(r, idx=idl, **at)
            else: q = np.load(r); at, idl = {a: q[a] for a in q.files if a != 'idx'}, q['idx']
        noeuds.append(dict(nom=cle, prims=[dict(attrs=at, idx=idl, mat=0)]))
        info.append(dict(cle=cle, nom=nom, genre=genre, s=[I, J], min=lo.round(1).tolist(), max=hi.round(1).tolist(), bas=nu[:3].round(3).tolist(), haut=nu[3:6].round(3).tolist(), force=round(float(nu[6]), 2), im=[k, x, y, c], tri=len(idl) // 3, pres=os.path.getsize(DEST + cle + '.glb'), **({'teinte': TEINTE[cle]} if cle in TEINTE else {}), **({'tel': t} if (t := telephone(cle, genre)) else {})))
        g = os.path.join(memo, cle)                                                                # niveau moyen compressé, gardé d'une fois sur l'autre
        if not os.path.exists(g + '.g') or os.path.getmtime(g + '.g') < os.path.getmtime(f):
            open(g + '.p', 'wb').write(compresse([dict(nom=cle, prims=[dict(attrs={a[2:]: z[a] for a in z.files if a.startswith('m_') and a != 'm_idx'}, idx=z['m_idx'], mat=0)])])); open(g + '.im', 'wb').write(atlas.webp(z['img'], 80))
            V, T, M = z['c_V'], z['c_I'], z['c_M']; q = np.round((V - ce) * 50).clip(-32767, 32767).astype('<i2').tobytes(); i = T.astype('<u2' if len(V) < 65536 else '<u4').tobytes(); q += b'\0' * (-len(q) % 4); i += b'\0' * (-len(i) % 4); open(g + '.c', 'wb').write(struct.pack('<IIfff', len(V), len(T), *ce) + q + i + M.astype('u1').tobytes()); os.replace(g + '.p', g + '.g')          # en dernier : un arrêt en route laisse le monument à refaire
        for e, t in (('g', 'bin.gz'), ('im', 'webp'), ('c', 'bin.gz')): S.setdefault((I, J), {})[f'{cle}.{e}'] = (open(f'{g}.{e}', 'rb').read(), t)
    for k, i in S.items(): atomique(f'{DEST}s_{k[0]}_{k[1]}.pk', i)
    for f in glob.glob(DEST + 's_*_*.pk'):
        if tuple(int(v) for v in os.path.basename(f)[2:-3].split('_')) not in S: os.remove(f)
    atomique(DEST + 'loin.pk', dict(info=(info, 'json.gz'), g=(compresse(noeuds), 'bin.gz'), **{f'im_{k}': (atlas.webp(a, 78), 'webp') for k, a in enumerate(im)}))
    vieux = {i['cle'] for i in json.load(open(DEST + 'monuments.json'))} if os.path.exists(DEST + 'monuments.json') else set(); neufs = {i['cle'] for i in info}
    if vieux <= neufs: json.dump(info, open(DEST + 'monuments.json.part', 'w'), ensure_ascii=False, separators=(',', ':')); os.replace(DEST + 'monuments.json.part', DEST + 'monuments.json')
    else: print('monuments.json laissé tel quel, il manque encore :', *sorted(vieux - neufs))
    publie_emprises(neufs)
    subprocess.run([sys.executable, os.path.join(JEU, 'tools/index_ville.py')], stdout=subprocess.DEVNULL)
    print(len(info), 'monuments,', len(S), 'secteurs, loin.pk', os.path.getsize(DEST + 'loin.pk') // 1024, 'Ko, secteurs', sum(os.path.getsize(f) for f in glob.glob(DEST + 's_*_*.pk')) // 1024, 'Ko, près', sum(i['pres'] for i in info) // 1024, 'Ko')


if __name__ == '__main__': main()
