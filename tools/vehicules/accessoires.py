"""Accessoires de toit partagés : rampe lumineuse de police, lumineux de taxi. Origine au contact du toit."""
from vehicule import *; from habitacle import quad
O = []; r = Lot()
def pose(L): f = L.fond(); f['C'][:, 1] = 1; f['C'][:, 2] = 0; return f  # posé par le jeu à l'emplacement de la « roue » 8
P, F = boite(0, .038, 0, 1.12, .022, .26, .010, 2, 1); r.ajoute(P, F, 'plastique')
for s, f in ((1, 'gyro_a'), (-1, 'gyro_b')):
    P, F = boite(s*.375, .078, 0, .345, .062, .235, .028, 3, 1); r.ajoute(P, F, 'laque', f, couleur=(.01, .04, .55)); P, F = boite(s*.36, .012, 0, .05, .03, .18, .008, 1, 1); r.ajoute(P, F, 'plastique')
P, F = boite(0, .070, 0, .39, .046, .20, .012, 2, 1); r.ajoute(P, F, 'laque'); O.append(objet('rampe', pose(r)))
t = Lot(); P, F = boite(0, .010, 0, .36, .02, .17, .006, 1, 1); t.ajoute(P, F, 'plastique'); P, F = boite(0, .078, 0, .33, .115, .13, .026, 4, 1); t.ajoute(P, F, 'blanc', 'taxi')
for s in (1, -1):
    Q, G, uv = quad((0, .078, s*.0658), (s*.135, 0, 0), (0, .044, 0), (.02, .02, .98, .98)); t.ajoute(Q, G, 'blanc', 'taxi', uv=uv)
O.append(objet('lumineux', pose(t))); ecrire(TMP + 'accessoires.glb', O, extras={}); print({o['nom']: len(o['F']) for o in O})
