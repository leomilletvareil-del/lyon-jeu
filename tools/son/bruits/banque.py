# Récolte des bruits -> public/assets/son/bruits/<paquet>.vx, bruits.json, et la liste des auteurs dans docs/credits/son.md.
#   python3 tools/son/bruits/banque.py [dossier de récolte]         (défaut : /home/claude/raw/eq_son/bruits)
#   tools/son/bruits/choix.json corrige à la main : { "nom": [rangs gardés] } ; une liste vide retire le son.
import json, os, sys, glob, struct, subprocess, concurrent.futures as cf
import numpy as np, soundfile as sf
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(ICI, '..')); RACINE = os.path.abspath(os.path.join(ICI, '..', '..', '..'))
from bruits.besoins import TOUT
SR = 44100; B = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/raw/eq_son/bruits'; O = f'{RACINE}/public/assets/son/bruits'
G = {  # paquet : débuts de noms
 'base': 'pas_ porte_ portiere porte_claque frappe_porte serrure cles verre_casse verre_tombe choc_ corps_tombe coup_poing tissu souffle_air plouf tole_tombe piece photo crevaison klaxon sonnette_velo sonnette clochette',
 'rue': 'amb_rue amb_terrasse amb_marche amb_place', 'trafic': 'amb_circulation amb_loin', 'eau': 'amb_quai amb_fleuve amb_fontaine nage', 'ciel': 'amb_pluie amb_vent tonnerre', 'nature': 'amb_parc amb_foret_nuit amb_grillons', 'dessous': 'amb_metro amb_gare amb_gouttes amb_salle amb_eglise amb_chantier amb_stade', 'salles': 'amb_bistrot',
 'betes': 'pigeon mouette corneille merle moineaux cygne chien chat daim', 'cloches': 'cloche', 'vehicules': 'moteur_ voiture_ camion_ bus freins_air skate velo helicoptere avion bateau tram metro_ train_ funiculaire ascenseur pneu_crisse corne_bateau alarme_voiture sirene',
 'gens': 'foule_ cri_ effort_ souffle toux rire applaudit rires_', 'armes': 'coup_feu rafale culasse douille explosion feu artifice ricochet', 'objets': '' }
def groupe(n):
    for g, l in G.items():
        if any(n.startswith(p) for p in l.split()): return g
    return 'objets'
def rond(x): n = max(441, round(len(x) / 441) * 441); return x if n == len(x) else np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x).astype(np.float32)
def mp3(x, kb): return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kb}k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], input=x.astype(np.float32).tobytes(), capture_output=True).stdout
def main():
    R = {}; F = {}
    for p in glob.glob(f'{B}/*/sons_*.json'):
        for n, l in json.load(open(p)).items(): R[n] = l; F.update({f"{n}_{r['rang']}": os.path.dirname(p) for r in l})
    C = json.load(open(f'{ICI}/choix.json')) if os.path.exists(f'{ICI}/choix.json') else {}; P = {}; som = {}; cred = {}; manque = []
    for n, b in TOUT.items():
        L = R.get(n) or []; g = C.get(n); L = [r for r in L if r['rang'] in g] if g is not None else [r for r in L if r['note'] > 0.16][:b['n']]; V = []
        for r in L:
            q = f"{F[n + '_' + str(r['rang'])]}/fini/{n}_{r['rang']}.flac"
            if not os.path.exists(q): continue
            x, sr = sf.read(q, dtype='float32')
            if n.startswith('pas_'):
                for i in range(0, len(x) - 2000, int(0.45 * SR)):
                    y = x[i:i + int(0.45 * SR)]; k = np.where(np.abs(y) > 0.002)[0]
                    if len(k) > 900 and len(V) < 14: V.append((y[:k[-1] + 200], 0, 96))
            elif b['b']: x = rond(x); m = int(0.25 * SR); V.append((np.concatenate([x[-m:], x, x[:m]]), len(x), 64 if n.startswith('amb') else 80))
            else: V.append((x[:SR * 24], 0, 96 if len(x) < 4 * SR else 72))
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
if __name__ == '__main__': main()
