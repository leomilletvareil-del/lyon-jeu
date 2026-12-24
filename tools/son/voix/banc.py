# Banc d'essai des moteurs de voix : mêmes phrases, mêmes mesures. Résultats dans sortie/banc_<moteur>.json et sortie/*.ogg
import json, time, os
import numpy as np, soundfile as sf
from voix.mesures import Oreille
GENS = {
 'zef': ("A 33-year-old French man, warm medium-pitched voice, an audible smile, relaxed and quick, slightly husky, natural conversational delivery, native French speaker, close microphone, film dialogue", [
   ("Ma mère a toujours dit qu’il finirait dans un fourgon.", "after a long silence, tender, a little lost, half smiling", "h01_10"),
   ("Un escalier, c’est une route qui hésite.", "cheeky, playful, smiling in spite of himself while driving", "h03_35"),
   ("Attention ! Descends ! Descends tout de suite !", "shouting in panic, out of breath", "x1")]),
 'fine': ("A 33-year-old French woman, low alto voice, composed, dry, precise articulation, never raises her voice, cool irony, native French speaker, close microphone, film dialogue", [
   ("Vous êtes en retard. Vous êtes les pompes funèbres ?", "cold, dry irony, under the rain", "h01_41"),
   ("Vous renoncez parce que je renonce ?", "wary, suspicious, quiet", "h01_125"),
   ("Ne bouge plus. Il y a quelqu’un derrière la porte.", "whispering, tense, barely audible", "x2")]),
 'lucien': ("A 69-year-old French man, deep gentle voice, slightly worn and breathy, amused, unhurried, grandfatherly charm, native French speaker, close microphone, film dialogue", [
   ("Bonsoir, madame Ferlay. Il a mangé, le chat ?", "friendly, slightly out of breath after climbing stairs, without looking up", "h00_11"),
   ("Un façadier. À dix heures moins le quart du soir.", "low, thoughtful, suspicious, talking to himself in his car", "h00_89"),
   ("Allez, Colette. Fais pas ta tête de mardi.", "tender teasing, talking to his old car", "h00_13")]),
 'mado': ("A 62-year-old French woman, husky loud warm voice of a former smoker, bistro owner, hearty, bossy and tender, native French speaker, close microphone, film dialogue", [
   ("Et ferme doucement, y a du monde !", "calling out loudly over her shoulder, already turned to the noisy room", "h00_07"),
   ("Et qu’est-ce que tu manges, à Roanne ?", "suspicious and tender, without looking up", "h00_03"),
   ("Il est parti mardi. Il devait rentrer le lendemain. Il a laissé son écharpe.", "holding back tears, voice breaking, very low", "x3")]),
 'hortense': ("A 79-year-old French aristocratic woman, thin silky frail voice, very soft, slow, exquisitely polite and icy, native French speaker, close microphone, film dialogue", [
   ("La petite Passot. Approchez, mon petit. Vous avez ses oreilles.", "sweet, cruel, extending a porcelain hand", "h04_05"),
   ("Voilà qui m’ennuie plus que tout le reste.", "after a pause, icy, almost a whisper", "h04_46"),
   ("Mademoiselle s’est-elle endormie ?", "from afar, politely mocking", "h04_27")])}
REF = "Bonsoir. Il paraît que vous me cherchez depuis ce matin. Asseyez-vous, prenez votre temps, et dites-moi ce que vous voulez vraiment savoir."

def garde(nom, x, sr): sf.write(f'sortie/{nom}.ogg', np.clip(x, -1, 1), sr, format='OGG', subtype='VORBIS')
def note(R, o, cle, x, sr, texte, ref=None, **k):
    r = o.juge(x, sr, texte, ref); e = r.pop('emp', None); R.append(dict(cle=cle, texte=texte, **k, **r)); print(cle, {a: r.get(a) for a in ('duree', 'per', 'per1', 'mos', 'sim', 'f0', 'f0_etendue', 'trou', 'clic', 'entendu')}, flush=True); return e, r

def vox(L, C):
    from voix.moteurs import Vox
    t = time.time(); m = Vox(); print('chargé', time.time() - t); R = []; o = Oreille(); T = {}
    for pas in (10, 6):                                                       # vitesse d'abord
        m.t = {k: 0 for k in m.t}; t = time.time(); w = m.genere(f"({GENS['zef'][0]}){REF}", B=3, graine=1, pas=pas); d = sum(len(x) for x in w) / m.sr; T[f'pas{pas}_b3'] = [round(time.time() - t, 1), round(d, 1), {k: round(v, 1) for k, v in m.t.items()}]; print('vitesse', pas, T[f'pas{pas}_b3'], flush=True)
    for g, (desc, L3) in GENS.items():
        w = m.genere(f"({desc}){REF}", B=4, graine=11, pas=10); C4 = []
        for i, x in enumerate(w): e, r = note(R, o, f'vox_{g}_ref{i}', x, m.sr, REF, genre='ref'); C4.append((r['mos'] - 4 * r['per'], i, e)); garde(f'vox_{g}_ref{i}', x, m.sr)
        _, i, emp = max(C4, key=lambda c: c[0]); sf.write(f'/tmp/{g}.wav', w[i], m.sr); print('référence', g, i)
        for (tx, jeu, k) in L3:
            for mode, txt, kw in (('clone', f'({jeu}){tx}', dict(ref=f'/tmp/{g}.wav')), ('suite', tx, dict(ref=f'/tmp/{g}.wav', suite=(f'/tmp/{g}.wav', REF)))):
                t = time.time(); w3 = m.genere(txt, B=3, graine=21, pas=10, max_s=12, **kw); t = time.time() - t
                for j, x in enumerate(w3): note(R, o, f'vox_{g}_{k}_{mode}{j}', x, m.sr, tx, emp, genre=mode, jeu=jeu, s=round(t / 3, 1)); garde(f'vox_{g}_{k}_{mode}{j}', x, m.sr)
        json.dump({'T': T, 'R': R}, open('sortie/banc_vox.json', 'w'), ensure_ascii=False, indent=0)

def qwen(L, C):
    from voix.moteurs import Qwen
    import gc
    t = time.time(); m = Qwen('1.7B-VoiceDesign'); print('chargé', time.time() - t); R = []; o = Oreille(); T = {}; emp = {}
    t = time.time(); G = list(GENS); w = m.cree([REF] * 20, [GENS[g][0] for g in G for _ in range(4)], graine=1); T['cree20'] = [round(time.time() - t, 1), round(sum(len(x) for x in w) / m.sr, 1)]; print('vitesse création', T, flush=True)
    for gi, g in enumerate(G):
        C4 = []
        for i in range(4):
            x = w[gi * 4 + i]; e, r = note(R, o, f'qwen_{g}_ref{i}', x, m.sr, REF, genre='ref'); C4.append((r['mos'] - 4 * r['per'], i, e)); garde(f'qwen_{g}_ref{i}', x, m.sr)
        _, i, emp[g] = max(C4, key=lambda c: c[0]); sf.write(f'/tmp/{g}.wav', w[gi * 4 + i], m.sr); print('référence', g, i)
    J = [(g, tx, jeu, k) for g in G for tx, jeu, k in GENS[g][1] for _ in range(3)]
    t = time.time(); w = m.cree([j[1] for j in J], [f'{GENS[j[0]][0]}. Acting: {j[2]}.' for j in J], graine=2); T['cree45'] = [round(time.time() - t, 1), round(sum(len(x) for x in w) / m.sr, 1)]; print(T, flush=True)
    for n, (j, x) in enumerate(zip(J, w)): note(R, o, f'qwen_{j[0]}_{j[3]}_decrit{n % 3}', x, m.sr, j[1], emp[j[0]], genre='decrit', jeu=j[2]); garde(f'qwen_{j[0]}_{j[3]}_decrit{n % 3}', x, m.sr)
    json.dump({'T': T, 'R': R}, open('sortie/banc_qwen.json', 'w'), ensure_ascii=False, indent=0); del m; gc.collect()
    m = Qwen('1.7B-Base'); P = {g: m.modele(f'/tmp/{g}.wav', REF)[0] for g in G}
    t = time.time(); w = m.clone([j[1] for j in J], [P[j[0]] for j in J], graine=3); T['clone45'] = [round(time.time() - t, 1), round(sum(len(x) for x in w) / m.sr, 1)]; print(T, flush=True)
    for n, (j, x) in enumerate(zip(J, w)): note(R, o, f'qwen_{j[0]}_{j[3]}_clone{n % 3}', x, m.sr, j[1], emp[j[0]], genre='clone', jeu=j[2]); garde(f'qwen_{j[0]}_{j[3]}_clone{n % 3}', x, m.sr)
    json.dump({'T': T, 'R': R}, open('sortie/banc_qwen.json', 'w'), ensure_ascii=False, indent=0)

def vitesse(L, C):
    """compare vitesse et qualité : nombre de pas, calcul allégé (int8, bf16) ; mêmes phrases, mêmes graines"""
    import torch, copy
    from voix.moteurs import Vox
    from voix.prod import reference, fichiers, consigne, a_dire, voix_de
    from voix.distribution import toutes
    F = fichiers(); K = ['h00_07_mado', 'h01_10_zef', 'h01_41_fine', 'h00_89_lucien', 'h04_46_hortense', 'h03_35_zef']; X = [(f, x) for f in ('h00', 'h01', 'h03', 'h04') for x in F[f] if x['cle'] in K]
    m = Vox(); o = Oreille(); E = {}; R = []
    for f, x in X: y, sr = sf.read(reference(voix_de(x))[0], dtype='float32'); E[voix_de(x)] = o.juge(y, sr, 'a', None)['emp']
    drap = open('/proc/cpuinfo').read(); T = {}
    def passe(nom, pas=10, auto=False):
        t0 = time.time(); m.t = {k: 0 for k in m.t}; d = 0
        for f, x in X:
            t = a_dire(x['texte'])
            with torch.autocast('cpu', dtype=torch.bfloat16, enabled=auto): w = m.genere(f"({consigne(f, x)[0]}){t}", B=3, ref=reference(voix_de(x))[0], graine=77, pas=pas, max_s=8)
            for j, y in enumerate(w): d += len(y) / m.sr; r = o.juge(y, m.sr, t, E[voix_de(x)]); r.pop('emp', None); R.append(dict(essai=nom, cle=x['cle'], **r)); garde(f"v_{nom}_{x['cle']}_{j}", y, m.sr)
        V = [r for r in R if r['essai'] == nom]; T[nom] = dict(s=round(sum(m.t.values()), 1), audio=round(d, 1), rtf=round(sum(m.t.values()) / d, 2), **{k: round(float(np.mean([r.get(k) or 0 for r in V])), 3) for k in ('per', 'mos', 'sim')}, t={k: round(v, 1) for k, v in m.t.items()}); print(nom, T[nom], flush=True); json.dump({'T': T, 'R': R, 'cpu': [k for k in ('amx_bf16', 'avx512_bf16', 'avx512_vnni', 'avx512f', 'avx2') if k in drap]}, open(f"sortie/vitesse_{L['n']}.json", 'w'), ensure_ascii=False)
    passe('f32_10'); passe('f32_7', 7)
    if 'avx512_bf16' in drap or 'amx_bf16' in drap: passe('bf16_10', 10, True); passe('bf16_7', 7, True)
    from torch.ao.quantization import quantize_dynamic, per_channel_dynamic_qconfig
    q = lambda M: quantize_dynamic(M, {torch.nn.Linear: per_channel_dynamic_qconfig}, inplace=False)
    M = m.m; M.base_lm = q(M.base_lm); M.residual_lm = q(M.residual_lm); passe('int8langue_10'); M.feat_encoder = q(M.feat_encoder); M.feat_decoder.estimator = q(M.feat_decoder.estimator); passe('int8tout_10'); passe('int8tout_7', 7)

def bf16(L, C):
    """vérifie que le calcul en bf16 donne la même qualité (machines qui le savent)"""
    import torch
    from voix.moteurs import Vox
    from voix.prod import reference, fichiers, consigne, a_dire, voix_de
    F = fichiers(); K = ['h00_07_mado', 'h01_10_zef', 'h01_41_fine', 'h00_89_lucien', 'h04_46_hortense', 'h03_35_zef']; X = [(f, x) for f in ('h00', 'h01', 'h03', 'h04') for x in F[f] if x['cle'] in K]; m = Vox(); o = Oreille(); E = {}; R = []; T = {}
    for f, x in X: y, sr = sf.read(reference(voix_de(x))[0], dtype='float32'); E[voix_de(x)] = o.juge(y, sr, 'a', None)['emp']
    for pas in (10, 7):
        nom = f'{str(m.dt)[6:]}_{pas}'; m.t = {k: 0 for k in m.t}; d = 0
        for f, x in X:
            t = a_dire(x['texte']); w = m.genere(f"({consigne(f, x)[0]}){t}", B=3, ref=reference(voix_de(x))[0], graine=77, pas=pas, max_s=8)
            for j, y in enumerate(w): d += len(y) / m.sr; r = o.juge(y, m.sr, t, E[voix_de(x)]); r.pop('emp', None); R.append(dict(essai=nom, cle=x['cle'], **r))
        V = [r for r in R if r['essai'] == nom]; T[nom] = dict(s=round(sum(m.t.values()), 1), audio=round(d, 1), rtf=round(sum(m.t.values()) / d, 2), **{k: round(float(np.mean([r.get(k) or 0 for r in V])), 3) for k in ('per', 'mos', 'sim')}, t={k: round(v, 1) for k, v in m.t.items()}); print(nom, T[nom], flush=True); json.dump({'T': T, 'R': R}, open(f"sortie/bf16_{L['n']}.json", 'w'), ensure_ascii=False)
