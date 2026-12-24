"""Retouches des plans revenus de la ferme : passages, points et volumes d'arrêt ajustés à la main, sans recalculer l'image. Appelé par recolte.py. Contrôle : node tools/interieurs/verifie.mjs <clé>"""
def bloc(P, x, y, r=.2):
    """le volume d'arrêt centré près de (x, y)"""
    return min((b for b in P['blocs'] if abs((b[0] + b[1]) / 2 - x) < r and abs((b[2] + b[3]) / 2 - y) < r), key=lambda b: abs((b[0] + b[1]) / 2 - x) + abs((b[2] + b[3]) / 2 - y), default=None)
def planque(P):
    e = bloc(P, .87, 5.17)   # l'escalier : on doit pouvoir le monter, et s'y cogner quand on passe dessous
    if e and e[4] > .5: P['blocs'].remove(e); P['blocs'] += [[.52, 1.22, y, y + .3, max(0, (y - 3.42) * .904 - .35), (y - 3.42) * .904 + .1, 0, 'bois', ''] for y in (4.3, 4.6, 4.9)]
    for m in P['murs']:
        if m[1] == 3.7 and m[0] in (.5, 1.24): m[1] = 4.25
    c = bloc(P, .30, 3.02, .1)   # le canapé, puis la table basse : de quoi passer entre les deux et derrière
    if c: c[2], c[3] = 2.70, 3.26
    t = bloc(P, .15, 1.75, .1)
    if t: t[0], t[1], t[2], t[3] = t[0] + .13, t[1] - .13, t[2] + .13, t[3] - .15
    P['points'].update(cuisine=[-1.9, 7.35, 0, 0], canape=[.85, 2.27, 0, 180], fenetre=[1.05, 1.15, 0, 180], coffre=[-.3, 5.35, 0, 90])
def bouchon_mado(P):
    P['points'].update(dedans=[-.65, 1.65, 0, 0], sortie_secours=[2.85, 13.9, 0, 0])   # la première table est juste devant la porte
def retouche(cle, P):
    if cle in globals() and cle not in ('bloc', 'retouche'): globals()[cle](P)
    return P
