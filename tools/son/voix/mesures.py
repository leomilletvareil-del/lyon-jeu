# Oreille automatique de l'équipe SON : transcription comparée au texte (par phonèmes), hauteur, débit, silences, clics, note de naturel, ressemblance de voix. Aucun de ces modèles ne part dans le jeu.
import os, re, subprocess, functools
import numpy as np, soundfile as sf, librosa

def mono(x):
    x = np.asarray(x, dtype=np.float32); return x if x.ndim == 1 else x.mean(axis=int(x.shape[0] > x.shape[-1]))

def vers16k(x, sr): return x if sr == 16000 else librosa.resample(x, orig_sr=sr, target_sr=16000, res_type='soxr_hq' if len(x) > 2000 else 'polyphase')

@functools.lru_cache(maxsize=60000)
def phonemes(t):
    t = re.sub(r'[«»“”"()\[\]*_]', ' ', t.replace('’', "'").replace('…', ' . ')).strip()
    if not t: return ''
    r = subprocess.run(['espeak-ng', '-q', '-v', 'fr', '--ipa', '--', t], capture_output=True, text=True).stdout
    r = re.sub(r'\([a-z-]+\)', '', r); r = re.sub(r'[\sˈˌ‿\-_ːˑ͡.,]', '', r)
    # différences sans importance à l'oreille
    for a, b in (('œ̃', 'ɛ̃'), ('ɑ', 'a'), ('ə', ''), ('ɔ', 'o'), ('ɛ', 'e'), ('œ', 'ø'), ('ɪ', 'i'), ('ʊ', 'u'), ('ɡ', 'g'), ('ʁ', 'r'), ('ɹ', 'r')): r = r.replace(a, b)
    return r

def ecart(a, b):
    if not a: return 1.0 if b else 0.0
    p = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        q = [i]
        for j, y in enumerate(b, 1): q.append(min(p[j] + 1, q[-1] + 1, p[j - 1] + (x != y)))
        p = q
    return p[-1] / len(a)

class Oreille:
    def __init__(self, second=True, mos=True, qui=True):
        import onnx_asr
        self.a = onnx_asr.load_model('nemo-parakeet-tdt-0.6b-v3', quantization='int8')
        self.b = None; self.second = second; self.mos = None; self.spk = None
        if mos:
            import torch, distillmos
            self.torch = torch; self.mos = distillmos.ConvTransformerSQAModel().eval()
        if qui:
            import onnxruntime as ort; from huggingface_hub import hf_hub_download
            o = ort.SessionOptions(); o.intra_op_num_threads = 4
            self.spk = ort.InferenceSession(hf_hub_download('Wespeaker/wespeaker-voxceleb-resnet34-LM', 'voxceleb_resnet34_LM.onnx'), o, providers=['CPUExecutionProvider'])
    def ecoute(self, x16):
        try: return str(self.a.recognize(x16, sample_rate=16000))
        except Exception as e: return ''
    def ecoute2(self, x16):
        if self.b is None:
            import onnx_asr
            self.b = onnx_asr.load_model('nemo-canary-1b-v2', quantization='int8')
        try: return str(self.b.recognize(x16, sample_rate=16000, language='fr'))
        except Exception as e: return ''
    def voix(self, x16):
        import torch, torchaudio.compliance.kaldi as K
        f = K.fbank(torch.from_numpy(x16[None] * 32768.0), num_mel_bins=80, frame_length=25, frame_shift=10, dither=0.0, sample_frequency=16000, window_type='hamming'); f = f - f.mean(0, keepdim=True)
        e = self.spk.run(None, {self.spk.get_inputs()[0].name: f[None].numpy()})[0][0]; return e / (np.linalg.norm(e) + 1e-9)
    def note(self, x16):
        with self.torch.no_grad(): return float(self.mos(self.torch.from_numpy(np.pad(x16, (0, max(0, 16000 - len(x16))))[None])).squeeze())
    def juge(self, x, sr, texte, ref=None, seuil2=0.12):
        """toutes les mesures d'un enregistrement ; ref = empreinte de voix du personnage"""
        x = mono(x); r = allure(x, sr); x16 = vers16k(x, sr); 
        if r['duree'] < 0.12: return dict(r, per=1.0, entendu='', mos=0.0, sim=0.0)
        t = self.ecoute(x16); c = phonemes(texte); r['entendu'] = t; r['per'] = round(ecart(c, phonemes(t)), 3)
        if self.second and r['per'] > seuil2:
            t2 = self.ecoute2(x16); p2 = round(ecart(c, phonemes(t2)), 3); r['entendu2'] = t2; r['per2'] = p2; r['per1'] = r['per']; r['per'] = min(r['per'], p2)
        if self.mos: r['mos'] = round(self.note(x16), 2)
        if self.spk:
            e = self.voix(x16); r['emp'] = e
            if ref is not None: r['sim'] = round(float(np.dot(e, ref)), 3)
        return r

def allure(x, sr):
    """durée utile, silences, niveau, hauteur : sans réseau"""
    import parselmouth
    n = max(1, int(sr * 0.01)); m = len(x) // n; r = {'duree_brute': round(len(x) / sr, 2)}
    if m < 5: return dict(r, duree=0.0)
    e = np.sqrt((x[:m * n].reshape(m, n) ** 2).mean(1) + 1e-12); db = 20 * np.log10(e); s = max(db.max() - 38, -62); act = np.where(db > s)[0]
    if not len(act): return dict(r, duree=0.0)
    a, b = act[0], act[-1] + 1; r['debut'] = round(a / 100, 2); r['fin'] = round(b / 100, 2); r['duree'] = round((b - a) / 100, 2); r['queue'] = round((m - b) / 100, 2)
    muet = 0; pire = 0
    for v in db[a:b] > s: muet = 0 if v else muet + 1; pire = max(pire, muet)
    r['trou'] = round(pire / 100, 2); r['crete'] = round(float(np.abs(x).max()), 3); r['db'] = round(float(20 * np.log10(np.sqrt((x[a * n:b * n] ** 2).mean()) + 1e-9)), 1)
    d = np.abs(np.diff(x)); r['clic'] = round(float(d.max() / (np.sqrt((d ** 2).mean()) + 1e-9)), 1)
    r['bord'] = round(float(max(np.abs(x[:n]).max(), np.abs(x[-n:]).max())), 3)
    try:
        p = parselmouth.Sound(x[a * n:b * n].astype(np.float64), sr).to_pitch_ac(time_step=0.01, pitch_floor=55, pitch_ceiling=520); f = p.selected_array['frequency']; v = f[f > 0]
        if len(v) > 8:
            st = 12 * np.log2(v / np.median(v)); r['f0'] = round(float(np.median(v)), 1); r['f0_etendue'] = round(float(np.percentile(st, 92) - np.percentile(st, 8)), 1); r['voise'] = round(len(v) / len(f), 2)
    except Exception: pass
    return r
