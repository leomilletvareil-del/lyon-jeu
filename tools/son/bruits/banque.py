# Récolte des bruits -> public/assets/son/bruits/<paquet>.vx, bruits.json, et la liste des auteurs dans docs/credits/son.md.
#   python3 tools/son/bruits/banque.py [dossier de récolte]         (défaut : /home/claude/raw/eq_son/bruits)
#   tools/son/bruits/choix.json corrige à la main : { "nom": [rangs gardés] } ; une liste vide retire le son.
import json, os, sys, glob, struct, subprocess, concurrent.futures as cf
import numpy as np, soundfile as sf
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(ICI, '..')); RACINE = os.path.abspath(os.path.join(ICI, '..', '..', '..'))
from bruits.besoins import TOUT, FRANCE, AUTRES, DECOUPE
SR = 44100; B = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] != 'regroupe' else '/home/claude/raw/eq_son/bruits'; O = f'{RACINE}/public/assets/son/bruits'
G = {  # paquet : débuts de noms
 'base': 'pas_ porte_ portiere porte_claque frappe_porte serrure cles verre_casse verre_tombe choc_ corps_tombe coup_poing tissu souffle_air plouf tole_tombe piece photo crevaison klaxon sonnette_velo sonnette clochette',
 'rue': 'amb_rue amb_terrasse amb_marche amb_place', 'trafic': 'amb_circulation amb_loin', 'eau': 'amb_quai amb_fleuve amb_fontaine nage', 'ciel': 'amb_pluie amb_vent tonnerre', 'nature': 'amb_parc amb_foret_nuit amb_grillons', 'dessous': 'amb_metro amb_gare amb_gouttes amb_salle amb_eglise amb_chantier amb_stade', 'salles': 'amb_bistrot',
 'betes': 'pigeon mouette corneille merle moineaux cygne chien chat daim', 'cloches': 'cloche', 'autos': 'moteur_ voiture_ pneu_crisse freins_air alarme_voiture sirene', 'transports': 'camion_ bus skate velo bateau tram corne_bateau helicoptere avion', 'rails': 'metro_ train_ funiculaire ascenseur',
 'gens': 'foule_ cri_ effort_ souffle toux rire applaudit rires_', 'armes': 'coup_feu rafale culasse douille explosion feu artifice ricochet', 'objets': '' }
def groupe(n):
    for g, l in G.items():
        if any(n.startswith(p) for p in l.split()): return g
    return 'objets'
def rond(x): n = max(441, round(len(x) / 441) * 441); return x if n == len(x) else np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x).astype(np.float32)
def mp3(x, kb): return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kb}k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], input=x.astype(np.float32).tobytes(), capture_output=True).stdout
def evenements(x, trou=0.14):
    n = 441; e = np.sqrt((x[:len(x) // n * n].reshape(-1, n) ** 2).mean(1) + 1e-12); s = e.max() * 0.035; v = e > s; L = []; a = None; vide = 0
    for i, o in enumerate(v):
        if o: a = i if a is None else a; vide = 0; f = i
        elif a is not None:
            vide += 1
            if vide > trou * 100: L.append((a * n, (f + 6) * n)); a = None
    if a is not None: L.append((a * n, len(x)))
    return [l for l in L if l[1] - l[0] > 0.04 * SR]
def finis(y, t=0.05): k = min(len(y) // 3, int(t * SR)); y = y.copy(); y[-k:] *= np.linspace(1, 0, k); return y
def decoupe(nom, x):
    """un enregistrement -> un ou plusieurs sons prêts à jouer (tools/son/bruits/besoins.py, DECOUPE)"""
    d = DECOUPE.get(nom)
    if not d: return [x]
    if d.startswith('debut'): t = int(float(d[5:]) * SR); return [finis(x[:t], 0.12) if len(x) > t else x]
    if d == 'coups':                                                              # chaque coup de cloche, gardé jusqu'au suivant, trois au plus
        n = 2205; e = np.sqrt((x[:len(x) // n * n].reshape(-1, n) ** 2).mean(1) + 1e-12); m = e.max(); o = [i for i in range(1, len(e) - 2) if e[i] > 0.45 * m and e[i] > 1.55 * e[max(0, i - 2):i].mean()]; o = [i for k, i in enumerate(o) if k == 0 or i - o[k - 1] > 14]; R = []
        for k, i in enumerate(o): a = max(0, i * n - n); b = (o[k + 1] * n - n) if k + 1 < len(o) else len(x); y = x[a:min(b, a + 9 * SR)]; R.append((len(y), y))
        R = [finis(y, min(1.2, len(y) / SR * 0.4)) for l, y in sorted(R, key=lambda r: -r[0])[:3] if l > 1.2 * SR]; return R or [finis(x[:8 * SR], 1)]
    L = evenements(x); a, b = (L[-1] if d == 'dernier' else L[0]) if L else (0, len(x)); return [finis(x[max(0, a - 200):min(b, a + int(1.1 * SR))])]
def france(R, F, D='/tmp/france'):
    """télécharge et prépare les enregistrements faits en France"""
    from bruits.ferme import tire, boucle, coup, norme, qualite; os.makedirs('/tmp/fsd', exist_ok=True); os.makedirs(D + '/fini', exist_ok=True); info = {}
    for s in ('dev', 'eval'):
        q = f'{ICI}/fiches_france.json'
        if os.path.exists(q): info = {(a['s'], a['id']): a for a in json.load(open(q))}
    for nom, l in FRANCE.items():
        T = []
        for i, (s, k) in enumerate(l):
            x = tire({'s': s, 'id': str(k)})
            if x is None or len(x) < 2000: print('introuvable', nom, k); continue
            x = x - x.mean(); y = norme(boucle(x), -23) if TOUT[nom]['b'] else norme(coup(x), -17); r = 100 + i; sf.write(f'{D}/fini/{nom}_{r}.flac', y, SR, subtype='PCM_16'); a = info.get((s, str(k)), {}); T.append(dict(id=str(k), s=s, titre=a.get('titre', str(k)), par=a.get('par', '?'), lic=a.get('lic', '?'), rang=r, note=1.0, duree=round(len(x) / SR, 1))); F[f'{nom}_{r}'] = D; print('France :', nom, T[-1]['titre'], T[-1]['par'], T[-1]['lic'], T[-1]['duree'], 's')
        R[nom] = T + (R.get(nom) or [])
AL = {}
def main():
    R = {}; F = {}
    for p in glob.glob(f'{B}/*/sons_*.json'):
        for n, l in json.load(open(p)).items(): R[n] = l; F.update({f"{n}_{r['rang']}": os.path.dirname(p) for r in l})
    france(R, F); C = json.load(open(f'{ICI}/choix.json')) if os.path.exists(f'{ICI}/choix.json') else {}; P = {}
    for n, (src, rg) in AUTRES.items():
        R[n] = [dict(r, rang=r['rang']) for r in R.get(src, []) if r['rang'] in rg]; TOUT[n] = dict(TOUT[src], n=1); C[n] = rg
        for r in rg: F[f'{n}_{r}'] = F.get(f'{src}_{r}'); AL[f'{n}_{r}'] = f'{src}_{r}'; som = {}; cred = {}; manque = []
    for n, b in TOUT.items():
        L = R.get(n) or []; g = C.get(n); L = sorted([r for r in L if r['rang'] in g or r['rang'] >= 100], key=lambda r: (r['rang'] < 100, g.index(r['rang']) if r['rang'] in g else 0)) if g is not None else [r for r in L if r['note'] > 0.16][:b['n']]; V = []
        for r in L:
            c = f"{n}_{r['rang']}"; q = f"{F[c]}/fini/{AL.get(c, c)}.flac"
            if not os.path.exists(q): continue
            x, sr = sf.read(q, dtype='float32')
            if n.startswith('pas_'):
                for i in range(0, len(x) - 2000, int(0.45 * SR)):
                    y = x[i:i + int(0.45 * SR)]; k = np.where(np.abs(y) > 0.002)[0]
                    if len(k) > 900 and len(V) < 14: V.append((y[:k[-1] + 200], 0, 96))
            elif b['b']: x = rond(x); m = int(0.25 * SR); V.append((np.concatenate([x[-m:], x, x[:m]]), len(x), 64 if n.startswith('amb') else 80))
            else: V += [(y[:SR * 24], 0, 96 if len(y) < 4 * SR else 72) for y in decoupe(n, x)]
            cred[(r['par'], r['lic'])] = cred.get((r['par'], r['lic']), []) + [(r['id'], r['titre'], n)]
        if not V: manque.append(n); continue
        som[n] = [groupe(n), [f'{n}_{i}' for i in range(len(V))]]; P.setdefault(groupe(n), []).extend((f'{n}_{i}', *v) for i, v in enumerate(V))
    os.makedirs(O, exist_ok=True); tot = 0
    for g, l in P.items():
        with cf.ThreadPoolExecutor(3) as ex: D = list(ex.map(lambda v: mp3(v[1], v[3]), l))
        r = {}; o = 0
        for (k, x, n, _), d in zip(l, D): r[k] = [o, len(d), round((n or len(x)) / SR * 1000)]; o += len(d)
        j = json.dumps({'f': g, 'r': r}, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(f'{O}/.t', 'wb').write(b'VXL1' + struct.pack('<I', len(j)) + j + b''.join(D)); os.replace(f'{O}/.t', f'{O}/{g}.vx'); s = os.path.getsize(f'{O}/{g}.vx'); tot += s; print(f'{g:10s} {len(l):4d} sons {s / 1e6:6.2f} Mo')
    json.dump({'v': 1, 'sons': som}, open(f'{O}/bruits.json', 'w'), separators=(',', ':')); print('total', round(tot / 1e6, 1), 'Mo ; manquent :', ' '.join(manque)); json.dump([[*k, v] for k, v in sorted(cred.items())], open(f'{ICI}/auteurs.json', 'w'), ensure_ascii=False, indent=0)
def lot(L, C):
    """sur la ferme : prend les bruits rendus par l'envoi L['envoi'], fabrique les banques dans sortie/bruits"""
    global B, O
    from voix.prod import depot, sh
    B = '/tmp/bruits'; O = 'sortie/bruits'; os.makedirs(B, exist_ok=True)
    for i in range(L.get('n_lots', 9)): sh(f'mkdir -p {B}/b{i} && cd {B}/b{i} && git init -q && git fetch -q --depth 1 "{depot()}" refs/heads/resultats/voix-{L["envoi"]}-b{i} && git checkout -q FETCH_HEAD && rm -rf .git')
    main(); os.replace(f'{ICI}/auteurs.json', 'sortie/auteurs.json')
def regroupe(D=None):
    """range autrement une banque déjà fabriquée, sans rien recompresser (après un changement de G)"""
    D = D or O; J = json.load(open(f'{D}/bruits.json')); T = {}
    for p in glob.glob(f'{D}/*.vx'):
        b = open(p, 'rb').read(); n = struct.unpack('<I', b[4:8])[0]
        for k, (o, l, ms) in json.loads(b[8:8 + n])['r'].items(): T[k] = (b[8 + n + o:8 + n + o + l], ms)
        os.remove(p)
    P = {}
    for n, v in J['sons'].items(): v[0] = groupe(n); P.setdefault(v[0], []).extend(v[1])
    for g, l in P.items():
        r = {}; o = 0
        for k in l: r[k] = [o, len(T[k][0]), T[k][1]]; o += len(T[k][0])
        j = json.dumps({'f': g, 'r': r}, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(f'{D}/{g}.vx', 'wb').write(b'VXL1' + struct.pack('<I', len(j)) + j + b''.join(T[k][0] for k in l)); print(g, len(l), round(os.path.getsize(f'{D}/{g}.vx') / 1e6, 2))
    json.dump(J, open(f'{D}/bruits.json', 'w'), separators=(',', ':'))
if __name__ == '__main__': regroupe() if 'regroupe' in sys.argv else main()
