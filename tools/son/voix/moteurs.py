# Moteurs de voix libres (Apache 2.0), sur processeur seul. VoxCPM2 : voix décrite, puis clonée avec consigne de jeu. Qwen3-TTS : voix décrite, clonage.
import os, json, time
import numpy as np, torch
torch.set_grad_enabled(False)

class Vox:
    """openbmb/VoxCPM2. genere() rend B prises d'une même phrase en un seul passage (même amorce, bruits différents) : bien plus rapide que B appels."""
    sr = 48000
    def __init__(self, dossier=None):
        from huggingface_hub import snapshot_download
        p = dossier or snapshot_download('openbmb/VoxCPM2', ignore_patterns=['assets/*', '*.md', '*.png']); d = '/tmp/vox'; os.makedirs(d, exist_ok=True)
        for f in os.listdir(p):
            if f != 'config.json' and not os.path.exists(f'{d}/{f}'): os.symlink(os.path.realpath(f'{p}/{f}'), f'{d}/{f}')
        c = json.load(open(f'{p}/config.json')); c['dtype'] = 'float32'; c['device'] = 'cpu'; c['max_length'] = 64; json.dump(c, open(f'{d}/config.json', 'w'))
        from voxcpm.model.voxcpm2 import VoxCPM2Model
        self.m = VoxCPM2Model.from_local(d, optimize=False, device='cpu'); self.m.eval(); self.refs = {}; self.t = {'langue': 0, 'dit': 0, 'vae': 0}; self.dt = torch.float32
        cpu = open('/proc/cpuinfo').read()                                       # les poids d'origine sont en bf16 : les processeurs qui savent le calculer vont deux fois plus vite, à résultat égal
        if os.environ.get('SANS_BF16') is None and ('amx_bf16' in cpu or 'avx512_bf16' in cpu):
            try: self.precision(torch.bfloat16); self.genere('Bon.', B=2, max_s=0.8, pas=3); print('calcul en bf16')
            except Exception as e: print('bf16 refusé :', repr(e)[:200]); self.precision(torch.float32)
        self.t = {k: 0 for k in self.t}
    def precision(self, dt):
        for n, c in self.m.named_children():
            if n != 'audio_vae': c.to(dt)                                        # le décodeur de son reste en pleine précision
        self.dt = dt
    def reference(self, wav):
        """empreinte sonore d'un fichier de référence (voix fabriquée par nous)"""
        if wav not in self.refs: self.refs[wav] = self.m._encode_wav(wav, padding_mode='right', trim_silence_vad=True)
        return self.refs[wav]
    @torch.inference_mode()
    def genere(self, texte, B=3, ref=None, graine=0, pas=10, cfg=2.0, max_s=20.0, chaleur=1.0, suite=None):
        """texte : « (consigne)phrase ». ref : fichier de voix. suite = (fichier, son texte) : prolonge cet enregistrement (jeu recopié). Rend une liste de B tableaux 48 kHz."""
        m = self.m; P, D = m.patch_size, m.audio_vae.latent_dim; T = lambda *a: torch.tensor(a, dtype=torch.int32)
        tete = (suite[1] if suite else '') + texte; ids = torch.LongTensor(m.text_tokenizer(tete)); ids = torch.cat([ids, T(m.audio_start_token)]); n = len(ids)
        tok, fe, tm, am = ids, torch.zeros(n, P, D), torch.ones(n, dtype=torch.int32), torch.zeros(n, dtype=torch.int32); ctx = 0
        if ref is not None:
            a, b, c, d = m._make_ref_prefix(self.reference(ref), 'cpu'); tok, fe, tm, am = torch.cat([a, tok]), torch.cat([b, fe]), torch.cat([c, tm]), torch.cat([d, am])
        if suite:
            q = m._encode_wav(suite[0], padding_mode='left'); k = q.size(0); tok, fe = torch.cat([tok, torch.zeros(k, dtype=torch.int32)]), torch.cat([fe, q]); tm, am = torch.cat([tm, torch.zeros(k, dtype=torch.int32)]), torch.cat([am, torch.ones(k, dtype=torch.int32)]); ctx = min(3, k)
        L = len(tok); M = int(max_s * 6.25) + 2; G = torch.Generator().manual_seed(int(graine) % (2 ** 31)); dt = self.dt; tok, fe, tm, am = (z[None] for z in (tok, fe.to(dt), tm, am))
        for lm in (m.base_lm, m.residual_lm): lm.setup_cache(B, L + M + 2, 'cpu', dt)
        t0 = time.time(); emb = m.enc_to_lm_proj(m.feat_encoder(fe)); te = m.base_lm.embed_tokens(tok) * (m.config.lm_config.scale_emb if m.config.lm_config.use_mup else 1.0); x = tm[..., None] * te + am[..., None] * emb
        h, kv = m.base_lm(inputs_embeds=x, is_causal=True); m.base_lm.kv_cache.fill_caches([(a.expand(B, -1, -1, -1), b.expand(B, -1, -1, -1)) for a, b in kv]); h = m.fsq_layer(h) * am[..., None] + h * tm[..., None]
        r, kv = m.residual_lm(inputs_embeds=m.fusion_concat_proj(torch.cat((h, am[..., None] * emb), -1)), is_causal=True); m.residual_lm.kv_cache.fill_caches([(a.expand(B, -1, -1, -1), b.expand(B, -1, -1, -1)) for a, b in kv])
        lh, rh, cond = h[:, -1].expand(B, -1), r[:, -1].expand(B, -1), fe[:, -1].expand(B, -1, -1); self.t['langue'] += time.time() - t0
        S = [[] for _ in range(B)]; vif = list(range(B)); tete_ctx = [fe[0, -ctx + i] for i in range(ctx)] if ctx else []; dec = m.feat_decoder; span = torch.linspace(1, 0, pas + 1, dtype=dt); span = span + 1.0 * (torch.cos(torch.pi / 2 * span) - 1 + span)
        for i in range(M):
            t0 = time.time(); mu = torch.cat((m.lm_to_dit_proj(lh), m.res_to_dit_proj(rh)), -1); z = (torch.randn((len(vif), dec.in_channels, P), generator=G) * chaleur).to(dt)
            pf = dec.solve_euler(x=z, t_span=span, mu=mu, cond=cond.transpose(1, 2).contiguous(), cfg_value=cfg, use_cfg_zero_star=True).transpose(1, 2); self.t['dit'] += time.time() - t0; t0 = time.time()
            for k, b in enumerate(vif): S[b].append(pf[k])
            stop = m.stop_head(m.stop_actn(m.stop_proj(lh))).argmax(-1) == 1
            if i > 2 and stop.any():
                g = [k for k in range(len(vif)) if not bool(stop[k])]; vif = [vif[k] for k in g]
                if not vif: break
                pf, lh, rh = pf[g], lh[g], rh[g]
                for lm in (m.base_lm, m.residual_lm): lm.kv_cache.kv_cache = lm.kv_cache.kv_cache[:, :, g]
            c = m.enc_to_lm_proj(m.feat_encoder(pf[:, None]))[:, 0]; cond = pf
            lh = m.fsq_layer(m.base_lm.forward_step(c, torch.tensor([m.base_lm.kv_cache.step()])).clone()); rh = m.residual_lm.forward_step(m.fusion_concat_proj(torch.cat((lh, c), -1)), torch.tensor([m.residual_lm.kv_cache.step()])).clone(); self.t['langue'] += time.time() - t0
        t0 = time.time(); out = []
        for s in S:
            f = torch.stack(tete_ctx + s); w = m.audio_vae.decode(f.reshape(-1, D).T[None].float()).squeeze().numpy(); out.append(w[ctx * P * m._decode_chunk_size:].copy())
        self.t['vae'] += time.time() - t0; return out

class Qwen:
    """Qwen/Qwen3-TTS-12Hz-1.7B-{VoiceDesign,Base}, par paquets."""
    sr = 24000
    def __init__(self, nom='1.7B-VoiceDesign'):
        from qwen_tts import Qwen3TTSModel
        self.m = Qwen3TTSModel.from_pretrained(f'Qwen/Qwen3-TTS-12Hz-{nom}', device_map='cpu', dtype=torch.float32, attn_implementation='sdpa')
        t = self.m.model.speech_tokenizer; un = t.decode; t.decode = lambda L, *a, **k: (lambda R: ([w for r, _ in R for w in r], R[0][1]))([un([c], *a, **k) for c in (L if isinstance(L, list) else [L])])   # un son à la fois : décoder tout le paquet d'un coup épuise la mémoire
    def cree(self, textes, consignes, graine=0, **k):
        torch.manual_seed(graine); w, self.sr = self.m.generate_voice_design(text=textes, instruct=consignes, language='French', max_new_tokens=k.pop('max_new_tokens', 260), **k); return w
    def modele(self, wav, texte): return self.m.create_voice_clone_prompt(ref_audio=wav, ref_text=texte)
    def clone(self, textes, modeles, graine=0, **k):
        torch.manual_seed(graine); w, self.sr = self.m.generate_voice_clone(text=textes, voice_clone_prompt=modeles, language=['French'] * len(textes), max_new_tokens=k.pop('max_new_tokens', 260), **k); return w
