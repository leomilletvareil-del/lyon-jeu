"""Choix, découpe et mise en boucle des animations. nom court -> (fichier sans m_/f_, options)
 loco : cycle de marche (vitesse mesurée, phase calée sur l'appui du pied gauche) ; boucle : durée voulue en s ; sinon joué une fois."""
from commun import *
from scipy.ndimage import gaussian_filter1d
CLIPS = {
    'marche': dict(h='m_walk_neutral_01', f='f_walk_neutral_01', loco=1), 'marche2': dict(h='m_walk_neutral_02', f='f_walk_neutral_04', loco=1), 'marche_vive': dict(h='m_walk_fast_01', f='f_walk_fast_01', loco=1),
    'marche_lente': dict(h='m_walk_slow_01', f='f_walk_slow_01', loco=1), 'flane': dict(h='m_walk_stroll_01', f='f_walk_stroll_01', loco=1), 'marche_style': dict(h='m_walk_cool_01', f='f_walk_self-assured', loco=1),
    'trottine': dict(h='m_run_slow_01', f='f_run_slow_01', loco=1), 'course': dict(h='m_run_neutral_01', f='f_run_neutral_01', loco=1), 'sprint': dict(h='m_run_fast_01', f='f_run_fast_01', loco=1),
    'attente': dict(h='m_idle_neutral_04', f='f_idle_neutral_05', boucle=9), 'attente2': dict(h='m_idle_waiting_01', f='f_idle_waiting_01', boucle=11), 'attente3': dict(h='m_idle_neutral_08', f='f_idle_neutral_08', boucle=8), 'regarde': dict(h='m_idle_look_around_03', f='f_idle_look_around_01', boucle=9), 'souffle': dict(h='m_idle_breathe_02', f='f_idle_breathe_02', boucle=6),
    'texto': dict(h='m_cell_phone_textmessage', f='f_cell_phone_textmessage', boucle=8), 'appel': dict(h='m_cell_phone_talk_01', f='f_cell_phone_talk_02', boucle=8),
    'parle': dict(h='m_gestic_talk_neutral_01', f='f_gestic_talk_neutral_01', boucle=11), 'parle2': dict(h='m_gestic_talk_relaxed_01', f='f_gestic_talk_relaxed_02', boucle=11), 'parle3': dict(h='m_gestic_talk_neutral_02', f='f_gestic_talk_excited_01', boucle=10),
    'ecoute': dict(h='m_gestic_listen_neutral_01', f='f_gestic_listen_neutral_01', boucle=9), 'ecoute2': dict(h='m_gestic_listen_relaxed_01', f='f_gestic_listen_relaxed_01', boucle=9), 'rit': dict(h='m_gestic_laugh_low', f='f_gestic_laugh_low', boucle=7),
    'assis': dict(h='m_sit_chair_idle_neutral_01', f='f_sit_chair_idle_neutral_01', boucle=9), 'assis2': dict(h='m_sit_chair_idle_relaxed_01', f='f_sit_chair_idle_relaxed_01', boucle=9), 'attable': dict(h='m_sit_table_idle_neutral_01', f='f_sit_table_idle_neutral_01', boucle=9), 'attable2': dict(h='m_sit_table_idle_relaxed_01', f='f_sit_table_idle_relaxed_01', boucle=9),
    'boit': dict(h='m_drink_drinking', f='f_drink_drinking', boucle=9), 'parapluie': dict(h='m_umbrella_idle_01', f='f_umbrella_idle_01', boucle=5),
    'proteste': dict(h='m_gestic_talk_angry_01', f='f_gestic_talk_angry_01', boucle=5), 'fache': dict(h='m_idle_angry_01', f='f_idle_angry_01', boucle=6), 'hausse': dict(h='m_gestic_shrug_01', f='f_gestic_shrug_02'),
    'applaudit': dict(h='m_claphands_01', f='f_claphands_01', boucle=5), 'salue': dict(h='m_wave_01', f='f_wave_01'), 'photo': dict(h='m_take_picture', f='f_take_picture'),
    'tourne_g': dict(h='m_turn_left_90', f='f_turn_left_90'), 'tourne_d': dict(h='m_turn_right_90', f='f_turn_right_90'),
    'assoit_g': dict(h='m_sit_down_chair_left', f='f_sit_down_chair_left'), 'assoit_d': dict(h='m_sit_down_chair_right', f='f_sit_down_chair_right'), 'leve_g': dict(h='m_sit_stand_up_chair_left', f='f_sit_stand_up_chair_left'), 'porte': dict(h='m_try_door_outwards', f='f_try_door_outwards'),
}
NB = 52                                                                    # corps + doigts
def qmoy(a, b, w):
    s = np.sign((a * b).sum(-1, keepdims=True)); s[s == 0] = 1; q = a * (1 - w) + b * s * w; return q / np.linalg.norm(q, axis=-1, keepdims=True)
def direct(q, t, Lm):
    """Positions monde des os pour toutes les images : q (n,NB,4), t (n,3), Lm translations locales (NB,3) en m."""
    n = len(q); G = np.zeros((n, NB, 4)); P = np.zeros((n, NB, 3)); mul = lambda a, b: np.stack([a[:, 3] * b[:, 0] + a[:, 0] * b[:, 3] + a[:, 1] * b[:, 2] - a[:, 2] * b[:, 1], a[:, 3] * b[:, 1] - a[:, 0] * b[:, 2] + a[:, 1] * b[:, 3] + a[:, 2] * b[:, 0], a[:, 3] * b[:, 2] + a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0] + a[:, 2] * b[:, 3], a[:, 3] * b[:, 3] - (a[:, :3] * b[:, :3]).sum(1)], 1)
    rot = lambda a, v: v + 2 * np.cross(a[:, :3], np.cross(a[:, :3], v) + a[:, 3:] * v)
    for k in range(NB):
        if IP[k] < 0: G[:, k] = q[:, k]; P[:, k] = t
        else: G[:, k] = mul(G[:, IP[k]], q[:, k]); P[:, k] = P[:, IP[k]] + rot(G[:, IP[k]], np.broadcast_to(Lm[k], (n, 3)))
    return G, P
def squelette(ident):
    _, R, _ = lit_brut(ident); return {o: R[o] for o in OS[:NB + 3]}
def longueurs(R): return np.array([(np.linalg.inv(R[OS[IP[k]]]) @ R[OS[k]])[:3, 3] if IP[k] >= 0 else R['Pelvis'][:3, 3] for k in range(NB)])
def prepare(nom, sexe, R):
    c = CLIPS[nom]; z = np.load(BRUT + f'npz/{c[sexe]}.npz'); q, t = z['q'][:, :NB].astype(float), z['t'].astype(float); L = longueurs(R); info = {}
    if c.get('loco'):
        n = len(q) - 1; dep = t[-1, 2] - t[0, 2]; err = np.abs(np.abs((q[0] * q[-1]).sum(1)) - 1).max(); q, t = q[:n], t[:n] - np.outer(np.arange(n) / n, [0, 0, dep]); t[:, 2] -= t[:, 2].mean(); t[:, 0] -= t[:, 0].mean()
        _, P = direct(q, t, L); g = P[:, OS.index('L Foot'), 2]; s = int(np.argmax(g)); q = np.roll(q, -s, 0); t = np.roll(t, -s, 0); info = dict(fps=30, boucle=1, vitesse=round(dep / n * 30, 4)); 
        for k in range(1, n): q[k] *= np.where((q[k] * q[k - 1]).sum(1, keepdims=True) < 0, -1, 1)
        _, P = direct(q, t, L); bas = min(P[:, OS.index('L Toe0'), 1].min(), P[:, OS.index('R Toe0'), 1].min()); info['orteil'] = round(float(bas), 3)
        if err > .002: print('  boucle imparfaite', nom, sexe, round(err, 4))
        return q, t, info
    if c.get('boucle'):
        d = int(c['boucle'] * 30); n = len(q); k = 14
        if n > d + k + 2:                                                 # cherche le meilleur raccord
            best = (9e9, 0, d); 
            for e in range(d, min(n - k - 1, d + 90), 3):
                a = np.arange(0, n - e - k, 4); D = (1 - np.abs((q[a] * q[a + e]).sum(2)))[:, :22].sum(1) + 30 * np.abs(t[a] - t[a + e]).sum(1); j = int(D.argmin())
                if D[j] < best[0]: best = (D[j], a[j], e)
            _, s, e = best
        else: s, e = 0, n - k - 1
        w = np.linspace(0, 1, k)[:, None, None]; w = w * w * (3 - 2 * w); q2, t2 = q[s:s + e].copy(), t[s:s + e].copy(); q2[:k] = qmoy(q[s + e:s + e + k], q[s:s + k], w); t2[:k] = t[s + e:s + e + k] * (1 - w[..., 0]) + t[s:s + k] * w[..., 0]; q, t = q2, t2; t[:, [0, 2]] -= t[:, [0, 2]].mean(0)
    else: t[:, [0, 2]] -= t[0, [0, 2]]
    n = len(q); m = max(2, int(round(n / 2))); x = np.arange(m) * (n / m if c.get('boucle') else (n - 1) / (m - 1)); i = np.minimum(x.astype(int), n - 1); j = (i + 1) % n if c.get('boucle') else np.minimum(i + 1, n - 1); w = (x - i)[:, None, None]
    q3 = qmoy(q[i], q[j], w); t3 = t[i] * (1 - w[..., 0]) + t[j] * w[..., 0]
    for k in range(1, m): q3[k] *= np.where((q3[k] * q3[k - 1]).sum(1, keepdims=True) < 0, -1, 1)
    return q3, t3, dict(fps=15, boucle=1 if c.get('boucle') else 0)
if __name__ == '__main__':
    for s, i in (('h', 'male-adult-07'), ('f', 'female-adult-05')):
        R = squelette(i); L = longueurs(R)
        for n, c in CLIPS.items():
            if not os.path.exists(BRUT + f'npz/{c[s]}.npz'): print('ABSENT', c[s]); continue
            q, t, inf = prepare(n, s, R); _, P = direct(q, t, L); G = lambda o: P[:, OS.index(o)]
            print(s, n.ljust(12), len(q), inf, 'bassin y', t[:, 1].mean().round(3), 'pieds min', G('L Toe0')[:, 1].min().round(3), G('R Toe0')[:, 1].min().round(3), 'mains', G('L Hand').mean(0).round(2).tolist(), G('R Hand').mean(0).round(2).tolist())
