# Récolte des musiques -> public/assets/son/musique/<cle>.mp3 (112 kb/s, niveau égalisé, silences de tête et de queue ôtés) et musique.json (thèmes de l'histoire, disques des radios).
#   /home/claude/raw/eq_son/venv/bin/python tools/son/musique/banque.py musique-012839 [autre envoi…]     prend les lots rendus un par un, range, efface ; se relance à volonté
#   Sur la ferme (préférable) : python3 tools/son/commande.py musiques musique-012839 && tools/son/ferme.sh envoie rangemusique ; puis recolte rangemusique-<heure> <dossier>, copier musique/* dans public/assets/son/musique
#   … banque.py bilan                                                                                      ce qu'il y a, ce qui manque, ce qui sonne mal
import json, os, sys, glob, subprocess, re, shutil
import numpy as np, soundfile as sf
ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.abspath(os.path.join(ICI, '..', '..', '..')); sys.path.insert(0, os.path.join(ICI, '..')); os.chdir(RACINE)
from musique.morceaux import TOUT, ORDRE
B = '/home/claude/raw/eq_son'; O = 'public/assets/son/musique'; FICHE = 'tools/son/musique/recolte.json'
STATIONS = {'traboule': 'Radio Traboule', 'saone': 'Saône FM', 'bouchon': 'Bouchon Swing', 'quatre': 'Quatre Heures', 'onde': 'Onde Fourvière'}
def git(*a): return subprocess.run(['flock', '/tmp/lyon-ferme-git', 'git', *a], capture_output=True, text=True)
def genre(c): p = c.rsplit('_', 1); return p[0] if p[0] in STATIONS and p[1].isdigit() else 'histoire'
def note(r, m):
    """0 = parfait ; plus c'est haut, plus il y a de défauts mesurables (on ne juge pas la beauté)"""
    t = r['tempo'] / m['bpm']; e = min(abs(np.log2(t * k)) for k in (0.5, 1, 2, 2 / 3, 1.5)); s = 6 * max(0, r['muet'] - (0.2 if genre(r['cle']) in ('onde', 'histoire') else 0.08)) + 0.3 * r['sature'] + (2 * max(0, e - 0.06) if m['bpm'] > 75 else 0) + 3 * max(0, 0.85 - r['duree'] / m['duree']); return round(float(s), 2)
def range_(p, cle):
    """coupe les silences, égalise (radio -16 LUFS, thèmes -19), encode"""
    import pyloudnorm as pn
    x, sr = sf.read(p, dtype='float32', always_2d=True); n = sr // 20; e = np.sqrt((x[:len(x) // n * n].reshape(-1, n * x.shape[1]) ** 2).mean(1)); k = np.where(e > 0.0025)[0]; a, b = max(0, k[0] * n - n), min(len(x), (k[-1] + 2) * n); x = x[a:b]
    f = int(0.02 * sr); x[:f] *= np.linspace(0, 1, f)[:, None]; f = int(0.35 * sr); x[-f:] *= np.linspace(1, 0, f)[:, None]; g = 10 ** (((-19.0 if genre(cle) == 'histoire' else -16.0) - pn.Meter(sr).integrated_loudness(x.astype(np.float64))) / 20); y = x * g; m = np.abs(y).max()
    if m > 0.84: y = np.where(np.abs(y) > 0.6, np.sign(y) * (0.6 + 0.24 * np.tanh((np.abs(y) - 0.6) / 0.24)), y)      # arrondit les crêtes au lieu de les couper
    os.makedirs(O, exist_ok=True); t = f'{O}/.{cle}.mp3'; r = subprocess.run(['nice', 'ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', str(x.shape[1]), '-i', '-', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '112k', '-joint_stereo', '1', '-map_metadata', '-1', t], input=y.astype(np.float32).tobytes(), capture_output=True)
    if r.returncode: print('encodage impossible', cle, r.stderr[-200:]); return None
    os.replace(t, f'{O}/{cle}.mp3'); return dict(s=round(len(x) / sr, 1), o=os.path.getsize(f'{O}/{cle}.mp3'), gain=round(20 * np.log10(g), 1))
def disques():
    t = open('src/histoire/disques.js', encoding='utf-8').read(); return {m[1]: [[a, b] for a, b in re.findall(r"\['((?:[^'\\]|\\.)*)', '((?:[^'\\]|\\.)*)'\]", m[2])] for m in re.finditer(r"'([^']+)': \[(\[.*?\])\],?\n", t)}
def ecrit(R):
    D = disques(); J = {'v': 1, 'histoire': {}, 'radios': {v: [] for v in STATIONS.values()}}
    for c in ORDRE:
        r = R.get(c)
        if not r or not os.path.exists(f'{O}/{c}.mp3'): continue
        g = genre(c)
        if g == 'histoire': J['histoire'][c] = {'f': f'{c}.mp3', 's': r['s'], 'bpm': TOUT[c]['bpm']}
        else: l = D.get(STATIONS[g], []); i = int(c.rsplit('_', 1)[1]) - 1; a, t = l[i] if i < len(l) else (STATIONS[g], c); J['radios'][STATIONS[g]].append({'f': f'{c}.mp3', 'a': a, 't': t, 's': r['s']})
    J['radios'] = {k: v for k, v in J['radios'].items() if len(v) >= 3}                                                  # une station à deux disques lasse : elle garde sa musique calculée en attendant
    json.dump(J, open(f'{O}/musique.json', 'w'), ensure_ascii=False, separators=(',', ':')); print('musique.json :', len(J['histoire']), 'thèmes,', {k: len(v) for k, v in J['radios'].items()}, round(sum(r['o'] for r in R.values()) / 1e6, 1), 'Mo')
def traite(d, lot, R):
    """un lot rendu par la ferme : garde la meilleure version de chaque morceau"""
    for q in glob.glob(f'{d}/musique_*.json'):
        for r in json.load(open(q)):
            c = r['cle']; n = note(r, TOUT[c]); p = next((f for f in (f'{d}/{c}.flac', f'{d}/{c}.mp3') if os.path.exists(f)), None)
            if not p or (c in R and R[c]['note'] <= n): continue
            v = range_(p, c)
            if v: R[c] = dict(lot=lot, note=n, tempo=r['tempo'], muet=r['muet'], sature=r['sature'], **v); print(c, R[c], flush=True)
    R.setdefault('_vus', {'lots': [], 'o': 0, 'note': 0})['lots'].append(lot); json.dump(R, open(FICHE, 'w'), ensure_ascii=False, indent=0)
def lot(L, C):
    """sur la ferme : range tous les morceaux des envois L['envois'] dans sortie/musique (rien ne charge notre serveur)"""
    global O, FICHE
    from voix.prod import depot, sh
    O = 'sortie/musique'; FICHE = 'sortie/recolte.json'; R = {}; U = depot()
    for envoi in L['envois']:
        for b in [l.split('refs/heads/')[1] for l in sh(f'git ls-remote --heads "{U}" "refs/heads/resultats/voix-{envoi}-*"').stdout.splitlines() if 'refs/heads/' in l]:
            d = '/tmp/mus/' + b.split('voix-')[1]; sh(f'mkdir -p {d} && cd {d} && git init -q && git fetch -q --depth 1 "{U}" refs/heads/{b} && git checkout -q FETCH_HEAD && rm -rf .git'); traite(d, b.split('voix-')[1], R); shutil.rmtree(d, ignore_errors=True)
    ecrit(R); print('manquent :', ' '.join(c for c in ORDRE if c not in R)); print('note > 1 :', [(c, r['note']) for c, r in R.items() if r.get('note', 0) > 1])
def main():
    R = json.load(open(FICHE)) if os.path.exists(FICHE) else {}
    for envoi in [a for a in sys.argv[1:] if a != 'bilan']:
        u = subprocess.run(['git', 'ls-remote', '--heads', 'origin', f'refs/heads/resultats/voix-{envoi}-*'], capture_output=True, text=True).stdout
        for b in [l.split('refs/heads/')[1] for l in u.splitlines() if 'refs/heads/' in l]:
            lot = b.split('voix-')[1]
            if lot in R.get('_vus', {}).get('lots', []): continue
            d = f'{B}/lots/mus/{lot}'; os.makedirs(d, exist_ok=True); git('fetch', '-q', '--depth', '1', 'origin', f'+refs/heads/{b}:refs/ferme/{b}'); subprocess.run(f'git archive refs/ferme/{b} | tar -x -C {d}', shell=True); git('update-ref', '-d', f'refs/ferme/{b}'); traite(d, lot, R); shutil.rmtree(d); ecrit(R)
    print('manquent :', ' '.join(c for c in ORDRE if c not in R)); print('à refaire (note > 1) :', [(c, r['note']) for c, r in R.items() if r.get('note', 0) > 1])
if __name__ == '__main__': main()
