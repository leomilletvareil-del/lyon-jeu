"""Fabrique public/assets/gens/mouvements.pk : la base de correspondance de poses (déplacements) et les mouvements d'action.
  python3 tools/gens/mvt/base.py [essai]      (≈ 1 min ; les captures sont dans /home/claude/raw/eq_gens/mvt, voir docs/equipes/gens.md)
Déplacements, par ensemble : N normal (CMU et Rocketbox), V arme en joue (100STYLE « Swat »), A accroupi (100STYLE « Crouched »), B boiteux (100STYLE « LimpLeft »)."""
from recible import *
from scipy.ndimage import gaussian_filter1d as lisse
import json, paquet
D = '/home/claude/raw/eq_gens/mvt/'; IPS = 30; NL = 22
c = lambda n, a=0, b=None, **k: ('cmu', n, a, b, k); s = lambda n, a=0, b=None, **k: ('100style', n, a, b, k); r = lambda n, **k: ('rb', n, 0, None, k)
N = [r('m_walk_slow_01', boucle=1), r('m_walk_neutral_01', boucle=1), r('m_walk_neutral_02', boucle=1), r('m_walk_fast_01', boucle=1), r('m_run_slow_01', boucle=1), r('m_run_neutral_01', boucle=1), r('m_run_neutral_02', boucle=1), r('m_run_fast_01', boucle=1),
     r('m_walk_start'), r('m_walk_stop'), r('m_run_stop'), r('m_walk_to_run'), r('m_run_to_walk'),
     c('069_16'), c('069_18'), c('069_01'), c('069_03') if os.path.exists(D + 'cmu/069_03.glb') else c('069_09', 0, 8), c('016_31'), c('016_32'), c('069_13', 2, 20), c('069_06', 2, 16), c('069_20'), c('069_24'), c('069_28'), c('069_31'), c('104_22'), c('104_27', 0, 14), c('016_11'), c('016_13'), c('016_15'), c('016_17'), c('016_19'), c('016_33'), c('016_34'), c('035_01'),
     c('077_12', 0, 12), c('077_13', 0, 16), c('139_12'), c('139_13'), c('143_04', 1.2), c('016_08'), c('016_35'), c('016_36'), c('016_37'), c('016_39'), c('016_41'), c('016_42'), c('016_43'), c('016_44'), c('016_57'),
     c('104_06'), c('104_08'), c('104_09'), c('104_10'), c('104_53'), c('104_54'), c('104_56'), c('104_57'), c('104_37'), c('127_03', 1.0), c('127_04', 1.6), c('127_05'), c('127_09'), c('127_11'), c('127_15'), c('127_16'), c('127_17'), c('127_19'),
     c('128_02'), c('128_03'), c('128_05'), c('128_07'), c('139_10'), c('143_01'), c('143_02'), c('143_03', .9), c('143_42', .8), c('141_01'), c('141_34'), c('009_01'), c('102_01'), c('102_08')]
V = [s('Swat_ID', 1, 7), s('Swat_FW', 4, 26), s('Swat_BW', 4, 26), s('Swat_SW', 2, 30), s('Swat_FR', 4, 22), s('Swat_BR', 4, 20), s('Swat_SR', 1, 21), s('Swat_TR1', 2, 48)]
A = [s('Crouched_ID', 1, 6), s('Crouched_FW', 4, 26), s('Crouched_BW', 4, 22), s('Crouched_SW', 2, 26), s('Crouched_FR', 4, 18), s('Crouched_SR', 1, 14), s('Crouched_TR1', 2, 40)]
B = [s('LimpLeft_ID', 1, 5), s('LimpLeft_FW', 4, 26), s('LimpLeft_TR1', 4, 30)]
AVANT = np.array([0, 0, 1.]); GAU = np.array([1., 0, 0])
def cap_de(q, os): d = qrot(qmul(q, np.broadcast_to(qinv(GT[os]), q.shape)), AVANT); return d
def redresse_tete(m, cible=-.04):
    """Regard à l'horizontale en moyenne : la capture regardait souvent le sol."""
    G, _ = directe(m['q'], m['t']); d = cap_de(G[:, I['Head']], I['Head']); p = np.arcsin(np.clip(d[:, 1], -1, 1)); e = cible - np.median(p); e = float(np.clip(e, -.6, .9))
    for os, w in (('Neck', .45), ('Head', .55)):                          # rotation autour de l'axe gauche du torse
        k = I[os]; g = qrot(qmul(G[:, IP[k]], np.broadcast_to(qinv(GT[IP[k]]), G[:, 0].shape)), GAU); a = -e * w / 2; R = np.concatenate([g * np.sin(a), np.full((len(g), 1), np.cos(a))], 1); m['q'][:, k] = qmul(qmul(qmul(qinv(G[:, IP[k]]), R), G[:, IP[k]]), m['q'][:, k])
    m['q'] = continu(qnorm(m['q'])); return e
def rocketbox(n, boucle):
    z = np.load(BRUT + f'npz/{n}.npz'); q, t = z['q'][:, :NB].astype(float), z['t'].astype(float); _, P = directe(q, t); ap = np.stack([appuis(np.repeat(P[:, I[f'{x} Toe0']], 2, 0), None, 60)[::2] for x in 'LR'], 1); return dict(q=q, t=t, appui=ap, ips=30)
def lit(e):
    g, n, a, b, k = e
    if g == 'rb': return rocketbox(n, k.get('boucle'))
    return Reciblage(g, D + f'{g}/{n}.glb').clip(ips=IPS, debut=a, fin=b)
def decompose(m, ens, boucle):
    """Racine au sol (position et cap lissés), bassin relatif à la racine, rotations locales."""
    q, t = m['q'], m['t']; n = len(q); G, P = directe(q, t); f = cap_de(q[:, 0], 0)
    if ens in 'VA': f = un(f * [1, 0, 1]) + .6 * un(cap_de(G[:, I['Spine2']], I['Spine2']) * [1, 0, 1])
    if ens == 'V': d = un((P[:, I['L Hand']] - P[:, I['R Hand']]) * [1, 0, 1]); f = un(f * [1, 0, 1]) * .5 + d * 1.0   # la direction de l'arme imaginaire
    cap = np.unwrap(np.arctan2(f[:, 0], f[:, 2])); x, z = t[:, 0].copy(), t[:, 2].copy()
    if boucle: # un cycle : prolongé de chaque côté avant de lisser
        dx, dz = x[-1] - x[0], z[-1] - z[0]; n = n - 1; ex = lambda v, d: np.concatenate([v[:n] - d, v[:n], v[:n] + d]); xx, zz, cc = ex(x, dx), ex(z, dz), ex(cap, cap[-1] - cap[0]); T = np.arange(3 * n); x, z = [np.polyval(np.polyfit(T, v, 1), T)[n:2 * n] for v in (xx, zz)]; cap = np.full(n, np.arctan2(dx, dz)); q, t = q[:n], t[:n]; m['appui'] = m['appui'][:n]
    else: x, z = (lisse(v, 4.0, mode='nearest') for v in (x, z)); cap = lisse(cap, 5.0, mode='nearest')
    s, c = np.sin(cap), np.cos(cap); dx, dz = t[:, 0] - x, t[:, 2] - z; rel = np.stack([dx * c - dz * s, t[:, 1], dx * s + dz * c], 1); qr = np.stack([0 * s, -np.sin(cap / 2), 0 * s, np.cos(cap / 2)], 1); q = q.copy(); q[:, 0] = qmul(qr, q[:, 0]); return continu(qnorm(q)), rel, np.stack([x, z, cap], 1), m['appui']
def decompose_action(m, k):
    """Action : cap constant (le corps peut se retourner), racine = bassin au sol, lissé ; départ à l'origine."""
    q, t = m['q'].copy(), m['t']; n = len(q); f = cap_de(q[:, 0], 0) * [1, 0, 1]; mode = k.get('cap', 'debut'); d = f[:3].mean(0) if mode == 'debut' else f[-4:].mean(0) if mode == 'fin' else (qrot(q[:, 0], np.array([1., 0, 0])) * [1, 0, 1]).mean(0) if mode == 'tete' else (t[-1] - t[0]) * [1, 0, 1]; cap = float(np.arctan2(d[0], d[2]))
    x, z = (lisse(v, 2.5, mode='nearest') for v in (t[:, 0], t[:, 2])) if not k.get('boucle') else (np.full(n, t[:, 0].mean()), np.full(n, t[:, 2].mean())); s_, c_ = np.sin(cap), np.cos(cap); dx, dz = t[:, 0] - x, t[:, 2] - z; rel = np.stack([dx * c_ - dz * s_, t[:, 1], dx * s_ + dz * c_], 1)
    q[:, 0] = qmul(np.broadcast_to(np.array([0, -np.sin(cap / 2), 0, np.cos(cap / 2)]), (n, 4)), q[:, 0]); X, Z = x - x[0], z - z[0]; return continu(qnorm(q)), rel, np.stack([X * c_ - Z * s_, X * s_ + Z * c_, 0 * x], 1), m['appui']
def serre(x): return np.round(x).astype(np.int64)
def colonne(v): d = np.diff(v, prepend=0, axis=0); return d.T.astype('<i2').tobytes()
def moteur():
    J = dict(ips=IPS, os=NL, ens={}, clips=[]); B = []; tot = 0; bilan = {}
    for ens, L in (('N', N), ('V', V), ('A', A), ('B', B0)):
        a = tot
        for e in L:
            m = lit(e); k = e[4]; tete = redresse_tete(m) if e[0] != 'rb' else 0; q, rel, rac, ap = decompose(m, ens, k.get('boucle')); n = len(q); w = np.where(q[..., 3:] < 0, -1, 1); q3 = serre((q * w)[:, :NL, :3] * 32767)
            v = np.hypot(np.gradient(rac[:, 0]), np.gradient(rac[:, 1])) * IPS; J['clips'].append(dict(nom=e[1], e=ens, d=tot, n=n, **({'b': 1, 'v': round(float(np.hypot(*(lit(e)['t'][-1] - lit(e)['t'][0])[[0, 2]]) / n * IPS), 4)} if k.get('boucle') else {})))
            bits = ap[:, 0].astype(int) | ap[:, 1].astype(int) << 1; B.append(b''.join([colonne(q3.reshape(n, -1)), colonne(serre(rel * 5000)), colonne(serre(np.stack([rac[:, 0] - rac[0, 0], rac[:, 1] - rac[0, 1]], 1) * 1000)), colonne(serre((rac[:, 2:] - rac[0, 2]) * 4000)), colonne(bits[:, None])])); tot += n
            g1, g2 = glisse(m['q'][:n], m['t'][:n], m['appui'][:n], 30); bilan.setdefault(ens, []).append((e[1], n / IPS, float(np.median(v)), float(v.max()), g1, g2, tete))
        J['ens'][ens] = [a, tot]
    for ens, l in bilan.items(): print(ens, f'{sum(x[1] for x in l):.0f} s', 'glissement médian', round(np.median([x[4] for x in l]), 2), 'cm, pire 95 %', round(max(x[5] for x in l), 1), 'cm')
    import actions; a = tot                                              # ensemble G : actions, jamais cherchées, jouées par leur nom
    for nom, e in actions.G.items():
        if e[0] == 'ual2' and not os.path.exists(D + 'ual2.glb'): continue
        m = actions.fabrique_un(e, D, Reciblage); k = e[4]; q, rel, rac, ap = decompose_action(m, k); n = len(q); w = np.where(q[..., 3:] < 0, -1, 1); J['clips'].append(dict(nom=nom, e='G', d=tot, n=n, **({'b': 1, 'v': 0} if k.get('boucle') else {})))
        bits = ap[:, 0].astype(int) | ap[:, 1].astype(int) << 1; B.append(b''.join([colonne(serre((q * w)[:, :NL, :3] * 32767).reshape(n, -1)), colonne(serre(rel * 5000)), colonne(serre(rac[:, :2] * 1000)), colonne(serre(rac[:, 2:] * 4000)), colonne(bits[:, None])])); tot += n
    J['ens']['G'] = [a, tot]; print('G', f'{(tot - a) / 30:.0f} s', len(actions.G), 'actions')
    J['n'] = tot; return J, b''.join(B), bilan
B0 = B
if __name__ == '__main__':
    J, b, bilan = moteur(); it = {'mvt.json': (J, 'json.gz'), 'mvt.bin': (b, 'bin.gz')}; f = commun.RAC + '/public/assets/gens/mouvements.pk'
    paquet.ecrit(f, it); print(J['n'], 'images', round(J['n'] / 30), 's ;', len(b) // 1024, 'Ko bruts ;', os.path.getsize(f) // 1024, 'Ko')
    for ens, l in bilan.items():
        print(ens, ' '.join(f'{x[0]}:{x[1]:.1f}s v{x[2]:.1f}/{x[3]:.1f}' + (f' GLISSE {x[4]:.1f}/{x[5]:.1f}' if x[5] > 1.8 else '') + (f' tête {np.degrees(x[6]):+.0f}°' if abs(x[6]) > .2 else '') + ';' for x in l)) if 'essai' in sys.argv else None
