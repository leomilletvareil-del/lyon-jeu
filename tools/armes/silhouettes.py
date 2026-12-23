"""Silhouettes des armes en tracés SVG (roue, munitions, armurerie) : src/armes/icones.js. Vue de droite : le canon à droite."""
import sys, os, json, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from vite import charge, trace
RAC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); DE = '/home/claude/raw/eq_armes/atelier/'; DEBOUT = {'grenade', 'fumigene', 'cocktail', 'bombe', 'point_rouge'}; out = {}
for f in sorted(os.listdir(DE)):
    if not f.endswith('.glb'): continue
    n = f[:-4]; L = [m for m in charge(n) if 'tesson' not in m.nom]; A = np.concatenate([m.P for m in L]); u = A[:, 2]; v = A[:, 1]; w, h = np.ptp(u), np.ptp(v); S = 1000 / max(w, h * 1.0); W, H = int(w * S) + 24, int(h * S) + 24; M = np.zeros((H, W), np.uint8)
    for m in L: P = np.column_stack([(m.P[:, 2] - u.min()) * S + 12, H - 12 - (m.P[:, 1] - v.min()) * S]); cv2.fillPoly(M, [], 0); [cv2.fillConvexPoly(M, np.round(P[t] * 8).astype(np.int32), 255, shift=3) for t in m.F]
    M = cv2.morphologyEx(M, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)); C, Hy = cv2.findContours(M, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); k = 50 / max(W, H); ox, oy = (50 - W * k) / 2, (50 - H * k) / 2; d = ''
    for c in C:
        if cv2.contourArea(c) < 260: continue
        a = cv2.approxPolyDP(c, 2.6, True).reshape(-1, 2) * k + [ox, oy]; d += 'M' + 'L'.join(f'{x:.1f} {y:.1f}'.replace('.0', '') for x, y in a) + 'Z'
    out[n] = d
js = "// Écrit par tools/armes/silhouettes.py : silhouettes des armes dans un carré de 50 (canon à droite). Ne pas modifier à la main.\nexport const SILHOUETTES = " + json.dumps(out, separators=(',', ':')).replace('","', '",\n"') + ";\n/** tracé prêt pour la roue (ui.roue : champ svg) ou une image seule */\n// couleur en style et non en attribut : la feuille de style de l'interface colore tous les tracés de la roue\nexport const trace = (cle) => `<path d=\"${SILHOUETTES[cle] || POING}\" style=\"fill:currentColor;stroke:none\" fill-rule=\"evenodd\"/>`;\nconst LONG = { pm: 1.5, lance_grenades: 1.6, mitrailleuse: 1.7, assaut: 1.75, pompe: 1.8, carabine: 1.8, precision: 1.8, lance_roquettes: 1.75, couteau: 1.45, batte: 1.65, cle: 1.5, matraque: 1.6, pied_de_biche: 1.5, bouteille: 1.3 };\n/** le même, agrandi autour de son centre quand la forme est allongée (roue des armes) */\nexport const large = (cle) => (LONG[cle] ? `<g transform=\"translate(25 25) scale(${LONG[cle]}) translate(-25 -25)\">${trace(cle)}</g>` : trace(cle));\nexport const svg = (cle, l = 50, classe = '') => `<svg class=\"${classe}\" viewBox=\"0 0 50 50\" width=\"${l}\" height=\"${l}\" aria-hidden=\"true\">${trace(cle)}</svg>`;\nconst POING = 'M12 22c0-4 3-6 6-6h14c4 0 7 3 7 7v5c0 6-4 10-10 10h-7c-5 0-10-4-10-9zM18 16v9M24 16v9M30 16v9';\n"
open(os.path.join(RAC, 'src/armes/icones.js'), 'w').write(js); print(len(out), 'silhouettes', len(js) // 1024, 'Ko')
h = '<body style="background:#222;color:#eee;margin:8px">' + ''.join(f'<svg viewBox="0 0 50 50" width="150" height="150"><path d="{d}" fill="#eee" fill-rule="evenodd"/></svg>' for d in out.values())
im = np.full((150 * 4, 150 * 7), 40, np.uint8)
import re
for i, (n, d) in enumerate(out.items()):
    P = [np.array([[float(q) for q in p.split()] for p in s.strip('Z').split('L')]) for s in d.split('M')[1:]]; t = np.zeros((150, 150), np.uint8); cv2.fillPoly(t, [np.round(p * 3).astype(np.int32) for p in P], 235); y, x = i // 7 * 150, i % 7 * 150; im[y:y + 150, x:x + 150] = np.maximum(im[y:y + 150, x:x + 150], t)
cv2.imwrite('/tmp/sil.jpg', im)
