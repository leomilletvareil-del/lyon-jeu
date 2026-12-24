# Fabrication des voix sur la ferme. Trois temps : essais de voix (casting), répliques (scene), balayage de ce qui manque (balai).
#   Chaque lot travaille par ordre de priorité jusqu'à son heure de fin (L['minutes'], 34 par défaut), puis rend ce qu'il a : rien n'est perdu si un lot s'arrête.
import json, os, time, re, subprocess, glob, hashlib
import numpy as np, soundfile as sf
from voix.mesures import allure, mono
try: from voix.mesures import Oreille
except Exception: Oreille = None
from voix.distribution import toutes, voix_de, FR
from voix.texte import a_dire, consigne, fichiers, ORDRE
S = 'sortie'; REFS = '/tmp/refs'

def simple(o): return o.item() if hasattr(o, 'item') else str(o)                    # nombres et booléens de numpy : sans cela json refuse, et tout un lot est perdu (o002, o027)
def depot(): return f"https://x-access-token:{os.environ['JETON']}@github.com/{os.environ['DEPOT']}.git" if os.environ.get('JETON') else subprocess.run(['git', '-C', 'tools', 'remote', 'get-url', 'origin'], capture_output=True, text=True).stdout.strip()
def sh(c, d=None): return subprocess.run(c, shell=True, cwd=d, capture_output=True, text=True)
class Partage:
    """petite branche commune à tous les lots : on lit, on change des fichiers, on envoie ; si un autre lot a écrit entre-temps, GitHub refuse et on recommence sur l'état neuf. Aucun doublon possible."""
    def __init__(self, nom): self.b = f'resultats/voix-{nom}'; self.d = f'/tmp/partage-{nom}'
    def lit(self):
        sh(f'rm -rf {self.d}'); r = sh(f'git clone -q --depth 1 -b {self.b} "{depot()}" {self.d}')
        if r.returncode: sh(f'mkdir -p {self.d} && cd {self.d} && git init -q && git remote add origin "{depot()}"')
        return self.d
    def ecrit(self, change, quoi=''):
        """change(dossier) modifie les fichiers et rend ce qu'il veut (None = rien à envoyer)"""
        import random
        for e in range(25):
            d = self.lit(); v = change(d)
            if v is None: return None
            r = sh(f'git add -A && git -c user.name=ferme -c user.email=ferme@users.noreply.github.com commit -qm "{quoi}" && git push -q origin HEAD:refs/heads/{self.b}', d)
            if r.returncode == 0: return v
            if 'nothing to commit' in r.stdout + r.stderr: return v
            time.sleep(1 + random.random() * (3 + e))
        print('partage : envoi impossible', r.stderr[-300:]); return v

# ---------- casting
def score_ref(r, v):
    s = r.get('mos', 0) - 5 * r.get('per', 1); f = r.get('f0'); a, b = v['f0']
    if v.get('chuchote'): s -= 2 * max(0, r.get('voise', 1) - 0.35)
    elif not f: s -= 2
    elif f < a or f > b: s -= 0.4 * abs(12 * np.log2(f / (a if f < a else b)))
    s += 0.06 * min(r.get('f0_etendue', 0), 9) - 0.6 * max(0, r.get('trou', 0) - 0.9); d = r.get('duree', 0) / max(1, len(v['ref']) / 15); s -= 1.2 * max(0, d - 1.5) + 1.5 * max(0, 0.62 - d); return round(float(s), 3)
def casting(L, C):
    V = toutes(); o = Oreille(); R = []; t0 = time.time(); fin = t0 + 60 * L.get('minutes', 34); os.makedirs(f'{S}/refs', exist_ok=True); mot = L['moteur']; B = L.get('B', 4)
    if mot == 'qwen': from voix.moteurs import Qwen; m = Qwen('1.7B-VoiceDesign')
    else: from voix.moteurs import Vox; m = Vox()
    G = [L['voix'][i:i + 3] for i in range(0, len(L['voix']), 3)] if mot == 'qwen' else [[v] for v in L['voix']]
    for g in G:
        if time.time() > fin: print('temps écoulé, reste', g); break
        t = time.time(); W = []
        if mot == 'qwen':
            w = m.cree([a_dire(V[k]['ref']) for k in g for _ in range(B)], [V[k]['desc'] + FR + '.' for k in g for _ in range(B)], graine=L.get('graine', 5)); W = [(k, i, w[n * B + i]) for n, k in enumerate(g) for i in range(B)]
        else:
            for k in g: W += [(k, i, x) for i, x in enumerate(m.genere(f"({V[k]['desc']}{FR}){a_dire(V[k]['ref'])}", B=B, graine=L.get('graine', 5) + int(hashlib.md5(k.encode()).hexdigest()[:6], 16), max_s=22))]
        t = time.time() - t
        for k, i, x in W:
            r = o.juge(x, m.sr, a_dire(V[k]['ref'])); r.pop('emp', None); r['score'] = score_ref(r, V[k]); n = f"{k}~{mot}{L.get('graine', 5)}{i}"; sf.write(f'{S}/refs/{n}.flac', np.clip(coupe(mono(x), m.sr, r), -1, 1), m.sr, subtype='PCM_16'); R.append(dict(voix=k, moteur=mot, fichier=n, s=round(t / len(W), 1), **r)); print(n, r['score'], {a: r.get(a) for a in ('duree', 'per', 'mos', 'f0', 'f0_etendue', 'voise', 'trou')}, r.get('entendu', '')[:90], flush=True)
        json.dump(R, open(f"{S}/casting_{L['n']}.json", 'w'), ensure_ascii=False, indent=0, default=simple)
    def range_(d):
        os.makedirs(f'{d}/refs', exist_ok=True)
        for k in {r['voix'] for r in R}:
            b = max((r for r in R if r['voix'] == k), key=lambda r: r['score']); p = f'{d}/refs/{k}.json'
            if os.path.exists(p):
                a = json.load(open(p))
                if a.get('fige') or a['score'] >= b['score']: continue
            sh(f"cp '{S}/refs/{b['fichier']}.flac' '{d}/refs/{k}.flac'"); json.dump(b, open(p, 'w'), ensure_ascii=False, default=simple)
        return True
    Partage('refs').ecrit(range_, f"casting {L['n']}")
def coupe(x, sr, r, avant=0.06, apres=0.14): 
    a = int(max(0, r.get('debut', 0) - avant) * sr); b = int(min(len(x) / sr, r.get('fin', len(x) / sr) + apres) * sr); return x[a:b]

_refs = {}
def reference(k):
    """fichier de référence de la voix k : choix posé à la main (tools/son/voix/refs/k.flac), sinon meilleur essai du casting (branche resultats/voix-refs)"""
    if '' not in _refs: _refs[''] = Partage('refs').lit()
    if k not in _refs:
        p = next((q for q in (f'tools/son/voix/refs/{k}.flac', f"{_refs['']}/refs/{k}.flac") if os.path.exists(q)), None)
        if p: os.makedirs(REFS, exist_ok=True); x, sr = sf.read(p, dtype='float32'); q = f'{REFS}/{k}.wav'; sf.write(q, x, sr); _refs[k] = (q, hashlib.md5(open(p, 'rb').read()).hexdigest()[:6])
        else: _refs[k] = (None, '')
    return _refs[k]

# ---------- répliques
def score(r, texte, i):
    d = r.get('duree', 0); n = len(texte); att = 0.35 + n / 15.5; s = r.get('mos', 0) * 0.55 - 6 * r.get('per', 1) + 2.2 * min(r.get('sim', 0), 0.8)
    s -= 1.6 * max(0, d / att - 1.75) + 2.0 * max(0, 0.5 - d / att) + 0.8 * max(0, r.get('trou', 0) - 0.75) + 0.05 * min(r.get('f0_etendue', 0), 10) * -1
    if i < 0: s -= 1.2 * max(0, r.get('voise', 1) - 0.45)
    if r.get('clic', 0) > 60: s -= 0.5
    return round(float(s), 3)
def bon(r, texte, i):
    d = r.get('duree', 0); n = len(texte); sim = 0.08 if d < 0.9 else 0.2 if d < 1.3 else 0.27 if i < 0 or n <= 24 else 0.4                       # sur moins d'une seconde, l'empreinte de voix ne veut presque rien dire
    return bool(r.get('per', 1) <= (0.12 if n > 24 else 0.2) and r.get('sim', 0) > sim and 0.4 < d / (0.35 + n / 15.5) < 2.4 and r.get('mos', 0) > 2.4)
def finit(x, sr, r, i):
    """coupe, filtre le grave, règle le niveau (chuchoté plus bas, crié plus fort), fondus ; rend du 24 kHz"""
    import librosa, pyloudnorm as pn; from scipy.signal import butter, sosfiltfilt
    x = coupe(x, sr, r); x = sosfiltfilt(butter(2, 65, 'highpass', fs=sr, output='sos'), x).astype(np.float32); y = librosa.resample(x, orig_sr=sr, target_sr=24000) if sr != 24000 else x
    c = {-1: -25.0, 0: -21.0, 1: -18.0}[i]; z = np.pad(y, (0, max(0, 12000 - len(y)))); 
    try: g = 10 ** ((c - pn.Meter(24000, block_size=0.4).integrated_loudness(z.astype(np.float64))) / 20)
    except Exception: g = 1.0
    if not np.isfinite(g): g = 1.0
    y = y * min(g, 12.0); p = np.abs(y).max()
    if p > 0.89: y = np.tanh(y / p * 1.25) / np.tanh(1.25) * 0.89 if p > 1.5 else y * 0.89 / p
    a, b = 120, 480; y[:a] *= np.linspace(0, 1, a); y[-b:] *= np.linspace(1, 0, b); return y
def fait(o, m, f, x, tours=3, B=3, pas=10, graine0=0, mieux=None):
    """une réplique : B prises à la fois, jusqu'à en avoir une bonne ; rend (meilleure, seconde, journal)"""
    t = a_dire(x['texte']); k = voix_de(x); ref = reference(k)[0]
    if not t or ref is None: return None
    if k not in _emp: y, sr = sf.read(ref, dtype='float32'); _emp[k] = o.juge(y, sr, 'a', None)['emp']
    c, i = consigne(f, x); jeu = toutes()[k].get('jeu', ''); T = []; g = int(hashlib.md5((x['cle'] + t).encode()).hexdigest()[:7], 16) + graine0
    for tour in range(tours):
        cs = (f'({c}, {jeu})' if jeu and i == 0 else f'({c})') if tour < 2 else ('(whispering)' if i < 0 else '(shouting)' if i > 0 else ''); cfg = (2.0, 2.4, 2.0)[tour % 3]
        court = len(t) <= 22 and i >= 0 and (tour == 1 or (graine0 > 0 and tour == 0)); d = dict(suite=(ref, a_dire(toutes()[k]['ref']))) if court else {}      # « Bon. », « Qui ? » : trop court pour que le modèle retrouve la voix ; on le fait enchaîner sur la phrase de référence
        for j, w in enumerate(m.genere(t if court else cs + t, B=B, ref=ref, graine=g + 17 * tour, pas=pas, cfg=cfg, max_s=min(30, 3 + len(t) / 7), **d)):
            r = o.juge(w, m.sr, t, _emp[k]); r.pop('emp', None); r['score'] = score(r, t, i); r['tour'] = tour; T.append((r['score'], j, w, r))
        T.sort(key=lambda q: -q[0])
        if bon(T[0][3], t, i) and (mieux is None or T[0][0] > mieux + 0.15): break                    # seconde passe : on ne s'arrête que si c'est nettement mieux que la prise déjà gardée
    return T[0], (T[1] if len(T) > 1 else None), dict(cle=x['cle'], voix=k, texte=t, consigne=c, i=i, ok=bon(T[0][3], t, i), prises=len(T), **T[0][3])
_emp = {}
def sign(x, f): return hashlib.md5((a_dire(x['texte']) + '|' + voix_de(x) + '|' + consigne(f, x)[0] + '|' + reference(voix_de(x))[1]).encode()).hexdigest()[:10]
def ouvrier(L, C):
    """prend les premières répliques à faire (ordre ORDRE), les réserve, les fabrique jusqu'à l'heure de fin, rend ; les répliques ratées repassent à la toute fin, avec d'autres graines"""
    F = fichiers(); G = json.load(open('tools/son/voix/reglages.json')); P = Partage('etat'); n = f"{os.environ.get('NOM', 'x')}-{L['n']}"; t0 = time.time(); fin = t0 + 60 * G.get('minutes', 34); lot = []
    def reserve(d):
        fait, essais, pris, note = set(), {}, set(), {}
        for p in glob.glob(f'{d}/fait/*.json'):
            for r in json.load(open(p)): 
                k = (r['cle'], r['sign']); essais[k] = essais.get(k, 0) + 1; note[k] = max(note.get(k, -99), r['score'])
                if r['ok'] or bon(r, r['texte'], r['i']): fait.add(k)
        for p in glob.glob(f'{d}/pris/*.json'):
            q = json.load(open(p)); 
            if time.time() - q['t'] < 4200: pris |= set(q['cles'])
        A = []
        for f in G.get('ordre') or ORDRE:
            for x in F.get(f, []):
                if x['cle'] in pris or not a_dire(x['texte']) or reference(voix_de(x))[0] is None: continue
                k = (x['cle'], sign(x, f))
                if k not in fait and essais.get(k, 0) < G.get('essais', 3): A.append((essais.get(k, 0), len(A), f, x))
        A.sort(key=lambda a: a[:2]); lot.clear(); c = 0
        if not A and G.get('soigne'):                                                  # tout est dit : on reprend les répliques les moins bonnes de l'histoire, de la plus faible à la moins faible
            for f in G.get('ordre') or ORDRE:
                for x in F.get(f, []):
                    if x['cle'] in pris or not a_dire(x['texte']) or reference(voix_de(x))[0] is None: continue
                    k = (x['cle'], sign(x, f)); n0 = note.get(k, -99); L = 1.0 if re.match(r'[hcs]\d', f) else 0.0                 # l'histoire passe avant les figurants
                    cher = G.get('chers', {}).get(f)                                                                # scènes qui comptent le plus : (presque) toutes leurs répliques repassent, en premier
                    if essais.get(k, 0) < G.get('essais', 3) + 1 and n0 < (cher or G['soigne'] + 0.2 * L): A.append((essais.get(k, 0), n0 - L - (10 if cher else 0), f, x))
            A.sort(key=lambda a: a[1])
        for a in A:
            if c > G.get('lettres', 2000): break
            lot.append(a); c += (len(a[3]['texte']) + 12) * (2 if a[0] else 1); k = (a[3]['cle'], sign(a[3], a[2]))
            if k in note: notes[a[3]['cle']] = note[k]
        print(len(A), 'répliques restent, ce lot en prend', len(lot), flush=True)
        if not lot: return None
        os.makedirs(f'{d}/pris', exist_ok=True); json.dump({'t': time.time(), 'cles': [a[3]['cle'] for a in lot]}, open(f'{d}/pris/{n}.json', 'w')); return True
    notes = {}
    if not P.ecrit(reserve, f'prend {n}'): return
    from voix.moteurs import Vox
    m = Vox(); o = Oreille(); R = []; os.makedirs(f'{S}/v', exist_ok=True); os.makedirs(f'{S}/seconde', exist_ok=True); print('prêt en', round(time.time() - t0))
    for e, _, f, x in lot:
        if time.time() > fin: print('temps écoulé'); break
        t = time.time()
        try: q = fait(o, m, f, x, tours=G.get('tours', 2) + (e > 0), mieux=notes.get(x['cle']), B=G.get('B_ambiance', 2) if f.startswith('ambiance') else G.get('B', 3), pas=G.get('pas_ambiance', 8) if f.startswith('ambiance') else G.get('pas', 10), graine0=1000 * e)
        except Exception as ex: print('ERREUR', x['cle'], repr(ex)[:300]); continue
        if not q: continue
        a, b, r = q; y = finit(a[2], m.sr, a[3], r['i']); sf.write(f"{S}/v/{x['cle']}.flac", y, 24000, subtype='PCM_16'); r['s'] = round(time.time() - t, 1); r['fichier'] = f; r['sign'] = sign(x, f); r['final'] = round(len(y) / 24000, 2); r['lot'] = n; r['calcul'] = str(m.dt)[6:]
        if b: sf.write(f"{S}/seconde/{x['cle']}.ogg", finit(b[2], m.sr, b[3], r['i']), 24000, format='OGG', subtype='VORBIS')
        R.append(r); print(x['cle'], 'BON' if r['ok'] else 'FAIBLE', r['score'], {k: r.get(k) for k in ('prises', 'duree', 'per', 'mos', 'sim', 'f0', 's')}, r.get('entendu', '')[:80] if r['per'] > 0.05 else '', flush=True)
    json.dump(R, open(f"{S}/prises.json", 'w'), ensure_ascii=False, indent=0, default=simple); print('temps moteur', {k: round(v) for k, v in m.t.items()}, 'audio', round(sum(r['final'] for r in R)), 's')
    def rend(d): sh(f'rm -f {d}/pris/{n}.json'); os.makedirs(f'{d}/fait', exist_ok=True); json.dump(R, open(f'{d}/fait/{n}.json', 'w'), ensure_ascii=False, default=simple); return True
    P.ecrit(rend, f'rend {n}')
