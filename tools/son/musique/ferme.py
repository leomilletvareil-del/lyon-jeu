# Sur la ferme : compose les morceaux avec ACE-Step 1.5 en version processeur (acestep.cpp, MIT), contrôle (durée, silences, saturation, tempo), rend en AAC 128 k et en FLAC réduit.
import json, os, subprocess, time, glob
import numpy as np, soundfile as sf
from musique.morceaux import TOUT, ORDRE
S = 'sortie'; T = '/tmp/ace'
def sh(c, t=3600): r = subprocess.run(c, shell=True, capture_output=True, text=True, timeout=t); print(c[:120], '->', r.returncode, (r.stderr or r.stdout)[-300:] if r.returncode else '', flush=True); return r
def installe(lm='acestep-5Hz-lm-1.7B-Q8_0', dit='acestep-v15-turbo-Q8_0'):
    sh('sudo apt-get install -y -qq libopenblas-dev pkg-config cmake >/dev/null 2>&1'); sh(f'git clone -q --recurse-submodules --shallow-submodules --depth 1 https://github.com/ServeurpersoCom/acestep.cpp {T}')
    r = sh(f'cd {T} && (./buildcpu.sh || (mkdir -p build && cd build && cmake .. && cmake --build . --config Release -j4))', 1500); os.makedirs(f'{T}/models', exist_ok=True)
    for f in (lm, dit, 'Qwen3-Embedding-0.6B-Q8_0', 'vae-BF16'): sh(f'curl -s -L --retry 5 -o {T}/models/{f}.gguf https://huggingface.co/Serveurperso/ACE-Step-1.5-GGUF/resolve/main/{f}.gguf')
    print(os.listdir(f'{T}/build') if os.path.isdir(f'{T}/build') else 'pas de build')
def juge(p):
    x, sr = sf.read(p, dtype='float32', always_2d=True); m = x.mean(1); n = sr // 10; e = 20 * np.log10(np.sqrt((m[:len(m) // n * n].reshape(-1, n) ** 2).mean(1)) + 1e-7); import librosa
    y = librosa.resample(m, orig_sr=sr, target_sr=22050); t = float(np.atleast_1d(librosa.beat.beat_track(y=y, sr=22050)[0])[0]); c = librosa.feature.chroma_cqt(y=y, sr=22050).mean(1)
    return dict(duree=round(len(m) / sr, 1), niveau=round(float(np.median(e)), 1), muet=round(float((e < -50).mean()), 3), sature=round(float((np.abs(x) > 0.99).mean() * 1e4), 2), tempo=round(t, 1), chroma=[round(float(v / c.max()), 2) for v in c], largeur=round(float(np.sqrt(((x[:, 0] - x[:, -1]) ** 2).mean()) / (np.sqrt((x ** 2).mean()) + 1e-9)), 2))
def compose(L, C):
    t0 = time.time(); fin = t0 + 60 * L.get('minutes', 38); installe(L.get('lm', 'acestep-5Hz-lm-1.7B-Q8_0'), L.get('dit', 'acestep-v15-turbo-Q8_0')); print('installé en', round(time.time() - t0)); R = []; duree = 600
    for cle in L['morceaux']:
        if time.time() + duree > fin and R: print('temps écoulé avant', cle); break
        m = TOUT[cle]; t = time.time(); g = L.get('graine', 7) * 1000 + sum(map(ord, cle))
        q = dict(caption=m['legende'], lyrics=m['paroles'], bpm=m['bpm'], duration=m['duree'], keyscale=m['ton'], timesignature=m['mes'], vocal_language=m['langue'], seed=g, use_cot_caption=False, lm_model=L.get('lm', 'acestep-5Hz-lm-1.7B-Q8_0'), synth_model=L.get('dit', 'acestep-v15-turbo-Q8_0'), output_format='wav16', lm_batch_size=1, synth_batch_size=1)
        for f in glob.glob('/tmp/q*'): os.remove(f)
        json.dump(q, open('/tmp/q.json', 'w')); a = sh(f'cd {T} && ./build/ace-lm --models models --request /tmp/q.json'); t1 = time.time(); b = sh(f'cd {T} && ./build/ace-synth --models models --request /tmp/q0.json'); W = [f for f in glob.glob('/tmp/q*') if f.endswith(('.wav', '.mp3'))]
        if not W: print('RATÉ', cle, a.stdout[-400:], b.stdout[-400:], b.stderr[-600:]); continue
        r = dict(cle=cle, lm=round(t1 - t), synth=round(time.time() - t1), **juge(W[0])); duree = max(duree * 0.3, (time.time() - t) * 1.1); print(r, flush=True); R.append(r)
        sh(f'ffmpeg -v error -y -i {W[0]} -c:a flac -sample_fmt s16 {S}/{cle}.flac' if L.get('flac') else f'ffmpeg -v error -y -i {W[0]} -c:a libmp3lame -b:a 224k {S}/{cle}.mp3'); json.dump(R, open(f"{S}/musique_{L['n']}.json", 'w'), ensure_ascii=False, indent=0)
