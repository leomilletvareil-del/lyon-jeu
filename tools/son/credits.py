# Écrit docs/credits/son.md : une ligne par ressource (l'écran Sources du jeu les lit toutes, 420 signes au plus par ligne). À relancer après tools/son/bruits/banque.py.
import json, os, re
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); A = json.load(open('tools/son/bruits/auteurs.json')); net = lambda t: re.sub(r'\s+', ' ', re.sub(r'[|*`\[\]]', ' ', re.sub(r'\.(wav|mp3|aiff?|flac|ogg|m4a)$', '', t, flags=re.I)).replace('_', ' ')).strip()
L = ['# Crédits, équipe SON ET VOIX', '', '| Ressource | Auteur | Licence | Adresse |', '|---|---|---|---|',
 '| Voix de tous les personnages : aucune personne réelle, voix inventées d’après une description écrite, avec VoxCPM2 | OpenBMB (ModelBest, université Tsinghua) | Apache 2.0 | https://huggingface.co/openbmb/VoxCPM2 |',
 '| Invention d’une partie des timbres, avec Qwen3-TTS VoiceDesign | équipe Qwen (Alibaba Cloud) | Apache 2.0 | https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign |',
 '| Musiques et chansons originales de l’histoire et des radios, composées avec ACE-Step 1.5 ; paroles écrites pour le jeu | ACE Studio et StepFun ; version pour processeur acestep.cpp par ServeurpersoCom | MIT | https://github.com/ace-step/ACE-Step-1.5 |',
 '| Enregistrements de la ville, choisis dans la collection FSD50K (sons de freesound.org) | E. Fonseca, X. Favory, J. Pons, F. Font, X. Serra (université Pompeu Fabra) | collection CC-BY 4.0, chaque son sous sa propre licence, ci-dessous | https://zenodo.org/records/4060432 |',
 '| Fontaines, bouches de métro, marchés (places et jours) | Métropole de Lyon ; contributeurs d’OpenStreetMap | Licence Ouverte 2.0 ; ODbL 1.0 | https://data.grandlyon.com |']
for par, lic, S in sorted((a for a in A if a[1] != 'CC0'), key=lambda a: a[0].lower()):
    v = {}; [v.setdefault(i, net(t)) for i, t, _ in S]; T = [f'« {t} » (freesound.org/s/{i})' for i, t in v.items()]; B = [[]]
    for t in T:
        if sum(map(len, B[-1])) + len(t) > 230 and B[-1]: B.append([])
        B[-1].append(t)
    L += [f'| Bruits : {", ".join(b)} ; coupés, nettoyés, mis en boucle | {net(par)} | {lic} | https://creativecommons.org/licenses/by/3.0/ |' for b in B]
N = sorted({net(a[0]) for a in A if a[1] == 'CC0' and '@' not in a[0]}, key=str.lower); B = [[]]
for n in N:
    if sum(len(x) + 2 for x in B[-1]) + len(n) > 260: B.append([])
    B[-1].append(n)
L += [f'| Bruits du domaine public (freesound.org) | {", ".join(b)} | CC0 1.0 | https://creativecommons.org/publicdomain/zero/1.0/ |' for b in B]
L += ['', 'Outils de contrôle, qui ne sont pas distribués avec le jeu : Parakeet TDT v3 et Canary 1B v2 (NVIDIA, CC-BY 4.0), espeak-ng (GPL 3), WeSpeaker, DistilMOS, CLAP (LAION), Praat/parselmouth, librosa, ffmpeg.', '',
      'Liste exacte, son par son : `tools/son/bruits/auteurs.json` (auteur, licence, numéro et titre d’origine, nom dans le jeu).']
open('docs/credits/son.md', 'w', encoding='utf-8').write('\n'.join(L) + '\n'); print(len(L), 'lignes, la plus longue', max(len(l) for l in L if l.startswith('|')))
