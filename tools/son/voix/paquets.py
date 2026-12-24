# Rassemble les meilleures prises de tous les lots et fabrique les paquets du jeu : public/assets/son/voix/<fichier>.vx + sommaire voix.json
#   Un paquet = « VXL1 », longueur (uint32), fiche JSON { r: { clé: [début, octets, durée en ms, lèvres, manière] } } (manière : t téléphone, d derrière une vitre ou une porte, f au fond, s on chuchote, c on crie), puis les MP3 mis bout à bout (24 kHz mono, chaque réplique se décode seule : rien d'autre en mémoire).
#   Lèvres : une image tous les 40 ms, deux chiffres hexadécimaux : ouverture (0 à F), arrondi (0 étirée, 8 neutre, F ronde).
#   Sur la ferme : lot { faire: 'voix.paquets:lot' }. Ici : python3 tools/son/recolte.py
import json, os, glob, struct, subprocess, hashlib, concurrent.futures as cf
import numpy as np, soundfile as sf

def meilleures(etat):
    """fiches de resultats/voix-etat -> la meilleure prise de chaque réplique (bonne d'abord, puis la plus récente signature, puis la note)"""
    R = {}
    for p in sorted(glob.glob(f'{etat}/fait/*.json'), key=os.path.getmtime):
        for r in json.load(open(p)): R.setdefault(r['cle'], []).append(r)
    return R
def choisit(R, signature=None):
    from voix.prod import bon
    S = {}
    for cle, L in R.items():
        s = signature(cle) if signature else None; A = [r for r in L if r['sign'] == s] or L; S[cle] = max(A, key=lambda r: (bool(r['ok'] or bon(r, r['texte'], r['i'])), r['score']))
    return S
def signatures(F):
    """clé -> signature de la réplique telle qu'elle doit être aujourd'hui (texte, voix choisie, consigne) : quand une voix a été refaite, l'ancienne prise ne sert que faute de mieux"""
    try:
        from voix.prod import sign
        return {x['cle']: sign(x, f) for f, l in F.items() for x in l}
    except Exception as e: print('signatures impossibles :', repr(e)[:200]); return {}
def levres(x, sr=24000):
    n = int(sr * 0.04); m = max(1, len(x) // n); X = np.pad(x, (0, max(0, m * n + n - len(x))))[:m * n + n]; o = []; w = np.hanning(2 * n)
    for i in range(m):
        f = np.abs(np.fft.rfft(X[i * n:i * n + 2 * n] * w[:len(X[i * n:i * n + 2 * n])], 2 * n)); q = np.fft.rfftfreq(2 * n, 1 / sr); b = lambda a, c: float((f[(q >= a) & (q < c)] ** 2).sum()) + 1e-9
        e = 10 * np.log10(b(250, 3600)); r = b(250, 700) / (b(250, 700) + b(1500, 3200)); h = b(4500, 11000) / (b(250, 11000)); o.append((e, r, h))
    E = np.array([a[0] for a in o]); hi = np.percentile(E, 95); lo = max(hi - 30, np.percentile(E, 5)); v = np.clip((E - lo) / (hi - lo + 1e-6), 0, 1) ** 1.3; v = np.array([a * (0.45 if h > 0.5 else 1) for a, (_, _, h) in zip(v, o)]); v = np.convolve(np.pad(v, 1, mode='edge'), [0.2, 0.6, 0.2], 'valid')
    r = np.clip((np.array([a[1] for a in o]) - 0.45) / 0.55, 0, 1); r = np.where(v > 0.12, r, 0.5); r = np.convolve(np.pad(r, 1, mode='edge'), [0.25, 0.5, 0.25], 'valid')
    return ''.join('0123456789abcdef'[int(a * 15 + 0.5)] + '0123456789abcdef'[int(b * 15 + 0.5)] for a, b in zip(v, r))
def mp3(p, kb=48): return subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', f'{kb}k', '-write_xing', '0', '-id3v2_version', '0', '-map_metadata', '-1', '-f', 'mp3', '-'], capture_output=True).stdout
def maniere(f, x):
    from voix.texte import consigne
    i = consigne(f, x)[1]; return {'tel': 't', 'dehors': 'd', 'fond': 'f'}.get(x.get('genre'), '') + {-1: 's', 0: '', 1: 'c'}[i]
def paquet(nom, cles, manieres, sortie, kb=48):
    """cles : { clé: chemin du flac } dans l'ordre ; manieres : { clé: lettres }"""
    def un(k): p = cles[k]; x, sr = sf.read(p, dtype='float32'); return k, mp3(p, kb), round(len(x) / sr * 1000), levres(x, sr)
    with cf.ThreadPoolExecutor(3) as ex: L = list(ex.map(un, cles))
    r = {}; o = 0; B = []
    for k, b, d, l in L:
        if len(b) < 200: continue
        r[k] = [o, len(b), d, l, manieres.get(k, '')]; o += len(b); B.append(b)
    j = json.dumps({'f': nom, 'r': r}, ensure_ascii=False, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); os.makedirs(sortie, exist_ok=True); t = f'{sortie}/.{nom}.t'
    with open(t, 'wb') as f: f.write(b'VXL1' + struct.pack('<I', len(j)) + j + b''.join(B))
    os.replace(t, f'{sortie}/{nom}.vx'); return dict(o=os.path.getsize(f'{sortie}/{nom}.vx'), n=len(r), s=round(sum(v[2] for v in r.values()) / 1000), cles=list(r))
LIMITE = 4.0e6
def partage(nom, sortie, limite=2.6e6):
    """un paquet trop lourd pour un téléphone (les passants : 7 Mo) devient nom.vx, nom-2.vx, nom-3.vx… ; rend [[dernier numéro, fichier], …] que le jeu lit dans voix.json"""
    b = open(f'{sortie}/{nom}.vx', 'rb').read(); n = struct.unpack('<I', b[4:8])[0]; R = json.loads(b[8:8 + n])['r']; k = max(1, round(sum(v[1] for v in R.values()) / limite + 0.4)); vise = sum(v[1] for v in R.values()) / k; P = [[]]; o = 0
    for c, v in R.items():
        if o > vise * len(P) and len(P) < k: P.append([])
        P[-1].append(c); o += v[1]
    C = []
    for i, l in enumerate(P):
        r = {}; o = 0; D = []; f = nom if not i else f'{nom}-{i + 1}'
        for c in l: v = R[c]; r[c] = [o, *v[1:]]; o += v[1]; D.append(b[8 + n + v[0]:8 + n + v[0] + v[1]])
        j = json.dumps({'f': f, 'r': r}, ensure_ascii=False, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(f'{sortie}/.{f}.t', 'wb').write(b'VXL1' + struct.pack('<I', len(j)) + j + b''.join(D)); os.replace(f'{sortie}/.{f}.t', f'{sortie}/{f}.vx'); C.append([int(l[-1][len(nom) + 1:].split('_')[0]), f])
    return C
def tout(base, etat, sortie, prends, kb=48, seul=None):
    """prends(liste de lots) -> dossier où chaque lot est rangé (<lot>/v/<clé>.flac)"""
    from voix.texte import fichiers, ORDRE
    F = fichiers(); SG = signatures(F); S = choisit(meilleures(etat), SG.get); K = {x['cle'] for f, l in F.items() for x in l if not seul or f in seul}; D = prends(sorted({r['lot'] for c, r in S.items() if c in K})); V = {}; som = {}; J = '/home/claude/raw/eq_son/paquets_vus.json' if os.path.isdir('/home/claude/raw/eq_son') else f'{sortie}/../paquets_vus.json'; vu = json.load(open(J)) if os.path.exists(J) else {}; anc = json.load(open(f'{sortie}/voix.json'))['f'] if os.path.exists(f'{sortie}/voix.json') else {}
    os.makedirs(sortie, exist_ok=True)
    for f in ORDRE:
        if seul and f not in seul:
            if f in anc: som[f] = anc[f]
            continue
        c = {}
        for x in F.get(f, []):
            r = S.get(x['cle']); p = r and f"{D}/{r['lot']}/v/{x['cle']}.flac"
            if p and os.path.exists(p) and r['per'] < 0.45: c[x['cle']] = p
        g = hashlib.md5(json.dumps([[k, S[k]['lot'], S[k]['sign']] for k in c]).encode()).hexdigest()[:12]
        if c and vu.get(f) == g and os.path.exists(f'{sortie}/{f}.vx') and f in anc: som[f] = anc[f]; continue          # rien de neuf dans ce paquet
        vu[f] = g
        if c: v = paquet(f, c, {x['cle']: maniere(f, x) for x in F[f]}, sortie, kb); del v['cles']; som[f] = v; v.update({'c': partage(f, sortie)} if v['o'] > LIMITE else {}); print(f, v, f"sur {len(F[f])}", flush=True)
        json.dump(vu, open(J, 'w')); json.dump({'v': 1, 'f': {**anc, **som}}, open(f'{sortie}/voix.json', 'w'), separators=(',', ':'))
    json.dump({'v': 1, 'f': som}, open(f'{sortie}/voix.json', 'w'), separators=(',', ':')); return som
def lot(L, C):
    from voix.prod import Partage, depot, sh
    def prends(lots):
        os.makedirs('/tmp/lots', exist_ok=True)
        def un(l): sh(f'mkdir -p /tmp/lots/{l} && cd /tmp/lots/{l} && git init -q && git fetch -q --depth 1 "{depot()}" refs/heads/resultats/voix-{l} && git checkout -q FETCH_HEAD && rm -rf .git seconde')
        with cf.ThreadPoolExecutor(6) as ex: list(ex.map(un, lots))
        return '/tmp/lots'
    tout('.', Partage('etat').lit(), 'sortie/voix', prends, L.get('kb', 48))
