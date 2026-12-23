"""Mouvements d'action (ensemble G de mouvements.pk) : sauts, roulade, relevés, coups, nage, échelle, gestes.
nom : (source, clip, début, fin, options)   options : cap 'debut' | 'fin' | 'trajet' (direction qui devient l'avant) ; vit : accélération ; boucle ; brut : ne pas nettoyer les appuis ; dy : décalage en hauteur"""
import os
U = 'ual'; C = 'cmu'; W = 'ual2'; X = '100style'
G = {
    # sauts et réceptions
    'saute': (U, 'Jump_Start', 0, .50, dict(brut=1)), 'en_air': (U, 'Jump_Loop', 0, None, dict(boucle=1, brut=1)), 'recoit': (U, 'Jump_Land', 0, 1.1, dict()),
    'saute_course': (C, '127_25', .20, 1.45, dict(cap='trajet')), 'saute_course2': (C, '143_05', 0, None, dict(cap='trajet')), 'roule': (U, 'Roll_RM', 0, 1.35, dict(brut=1, cap='trajet')), 'plonge_roule': (C, '127_24', .15, 2.1, dict(cap='trajet')),
    # relevés
    'releve_ventre': (C, '140_01', 1.1, 4.75, dict(cap='fin', vit=1.75)), 'releve_dos': (C, '140_08', 1.5, 5.6, dict(cap='fin', vit=1.8)), 'releve_cote': (C, '140_04', 1.0, 6.0, dict(cap='fin', vit=1.8)),
    # coups
    'garde': (C, '013_17', .25, 1.75, dict(cap='debut', boucle=1)), 'jab': (U, 'Punch_Jab', 0, .80, dict()), 'direct': (U, 'Punch_Cross', 0, .95, dict()), 'crochet': (C, '013_17', 1.72, 2.62, dict(cap='debut')), 'coup_pied': (C, '135_04', 2.58, 3.75, dict(cap='debut')), 'coup_pied2': (C, '135_04', 4.45, 5.6, dict(cap='debut')),
    'touche_torse': (U, 'Hit_Chest', 0, None, dict()), 'touche_tete': (U, 'Hit_Head', 0, None, dict()), 'mort1': (U, 'Death01', 0, None, dict()),
    'crochet_fort': (W, 'Melee_Hook+Melee_Hook_Rec', 0, None, dict()), 'batte1': (W, 'Sword_Regular_A+Sword_Regular_A_Rec', 0, None, dict()), 'batte2': (W, 'Sword_Regular_B+Sword_Regular_B_Rec', 0, None, dict()), 'batte3': (W, 'TreeChopping_Loop', 0, None, dict()), 'pare': (W, 'Sword_Block', 0, None, dict()), 'lance': (W, 'OverhandThrow', 0, None, dict()),
    # eau, échelle, suspension
    'nage': (U, 'Swim_Fwd_Loop', 0, None, dict(boucle=1, brut=1)), 'nage_place': (U, 'Swim_Idle_Loop', 0, None, dict(boucle=1, brut=1)), 'crawl': (C, '126_10', 2, 6, dict(cap='tete', brut=1, boucle=1)), 'echelle': (C, '143_37', .55, 2.1, dict(cap='debut', brut=1)), 'suspendu': (C, '001_12', 1.4, 3.2, dict(cap='debut', brut=1)),
    'grimpe': (W, 'ClimbUp_1m', 0, None, dict(brut=1)), 'releve_dos2': (W, 'LayToIdle', 0, None, dict()),
    # gestes
    'accoude': (W, 'Idle_Rail_Loop', 0, None, dict(boucle=1)), 'porte_caisse': (W, 'Walk_Carry_Loop', 0, None, dict(boucle=1)),
    'ramasse': (U, 'PickUp_Table', 0, None, dict()), 'repare': (U, 'Fixing_Kneeling', 0, None, dict()), 'interagit': (U, 'Interact', 0, None, dict()), 'danse': (U, 'Dance_Loop', 0, None, dict(boucle=1)), 'accroupi': (U, 'Crouch_Idle_Loop', 0, None, dict(boucle=1)), 'pousse': (U, 'Push_Loop', 0, None, dict(boucle=1)), 'sort_arme': (C, '139_05', .6, 2.6, dict(cap='debut')),
    # peur : on se baisse, les bras sur la tête
    'baisse': (C, '139_09', .85, 1.75, dict(cap='debut')), 'baisse_tient': (C, '139_09', 1.75, 3.05, dict(cap='debut', boucle=1)), 'baisse_fin': (C, '139_09', 3.05, 3.95, dict(cap='debut')), 'trebuche': (C, '022_12', 0, None, dict(cap='trajet')),
}

def fabrique_un(e, D, Reciblage):
    """mouvement brut d'une action, à 30 images/s, accéléré si demandé"""
    import numpy as np; from recible import qnorm, continu
    g, n, a, b, k = e; f = {'ual': D + 'gltf-universal-animation-library/glTF/AnimationLibrary_Godot_Standard.gltf', 'ual2': D + 'ual2.glb'}.get(g) or D + f'{g}/{n}.glb'
    R = Reciblage(g, f); L = [R.clip(x if g in ('ual', 'ual2') else None, ips=30, debut=a, fin=b, nettoie=not k.get('brut'), sol=not k.get('brut') or g not in ('ual', 'ual2')) for x in (n.split('+') if g == 'ual2' else [n])]; m = L[0]
    for o in L[1:]: m = dict(q=continu(np.concatenate([m['q'], o['q'][1:]])), t=np.concatenate([m['t'], o['t'][1:]]), appui=np.concatenate([m['appui'], o['appui'][1:]]), ips=30)      # clips qui s'enchaînent
    v = k.get('vit', 1)
    if v != 1:
        N = len(m['q']); x = np.arange(0, N - 1, v); i = x.astype(int); w = (x - i); q0, q1 = m['q'][i], m['q'][np.minimum(i + 1, N - 1)]; s = np.sign((q0 * q1).sum(-1, keepdims=True)); s[s == 0] = 1; m['q'] = continu(qnorm(q0 * (1 - w)[:, None, None] + q1 * s * w[:, None, None])); m['t'] = m['t'][i] * (1 - w)[:, None] + m['t'][np.minimum(i + 1, N - 1)] * w[:, None]; m['appui'] = m['appui'][i]
    if k.get('boucle') and g not in ('ual', 'ual2'):                      # raccord de fin sur début
        N = len(m['q']); K = min(10, N // 3); w = np.linspace(0, 1, K + 2)[1:-1]; w = w * w * (3 - 2 * w); L = N - K; q = m['q'][:L].copy(); t = m['t'][:L].copy(); d = m['t'][L] - m['t'][0]
        for j in range(K): a_, b_ = m['q'][L + j], m['q'][j]; s = np.sign((a_ * b_).sum(-1, keepdims=True)); s[s == 0] = 1; q[j] = qnorm(a_ * (1 - w[j]) + b_ * s * w[j]); t[j] = (m['t'][L + j] - d * [1, 0, 1]) * (1 - w[j]) + m['t'][j] * w[j]
        m['q'], m['t'], m['appui'] = continu(q), t, m['appui'][:L]
    elif k.get('boucle'): m['q'], m['t'], m['appui'] = m['q'][:-1], m['t'][:-1], m['appui'][:-1]
    return m
