"""Pièces des vitrines par le calcul de lumière des intérieurs (tools/interieurs/cuisson.py) au lieu de Cycles : une minute au lieu de dix. Mêmes scènes, même cadrage, même fichier.
   python3 tools/boutiques/pieces_vite.py superette,opticien   -> /home/claude/raw/eq_boutiques/interieurs/<nom>.png ; puis python3 tools/boutiques/pieces.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'interieurs'))
from cuisson import *
import interieurs as I
from devants import D as DEVANTS
SORTIE, PROF, W, H = I.SORTIE, 6.5, 1024, 656
if __name__ == '__main__':
    os.makedirs(SORTIE, exist_ok=True)
    I.ECR = '/home/claude/raw/eq_boutiques/polices/ardoise.ttf'; I.ECR = I.ECR if os.path.exists(I.ECR) else None
    for n in sys.argv[1].split(','):
        if '--force' not in sys.argv and os.path.exists(f'{SORTIE}{n}.png'): print('déjà là', n); continue
        t = time.time(); vide(); R.seed(sum(map(ord, n))); I.ECRITS.clear(); I.P[n][1](); DEVANTS.get(n, lambda: None)(); json.dump([[round(v, 5) for v in (.5 + x / (5 + y), .5 - (z - 1.6015) / 3.203 * 5 / (5 + y), l / 2 / (5 + y), h / 6.406 * 5 / (5 + y))] for x, y, z, l, h in I.ECRITS], open(SORTIE + n + '.json', 'w'))
        c = Cuisson(n, Soupe(1.1), dens=26, cote=1024, rayons=64); c.eclaire(3); oeil = np.array([0, -5., 1.6015]); acc = np.zeros((W * H, 3), np.float32); prof = None
        for k in range(4):
            ox, oy = ((k % 2) + .5) / 2, ((k // 2) + .5) / 2; X, Z = np.meshgrid(((np.arange(W) + ox) / W - .5) * 5, 1.6015 + (.5 - (np.arange(H) + oy) / H) * 3.203); P = np.stack([X.ravel(), np.zeros(W * H), Z.ravel()], 1); Di = unit(P - oeil); im, tt = c.vu(P - Di * .02, Di, {g: 1. for g in c.groupes}); acc += np.minimum(im, 12)
            y = np.clip((P[:, 1] + Di[:, 1] * np.minimum(tt, 50)), 0, PROF); prof = y if prof is None else np.minimum(prof, y) if k == 9 else prof
        im = (acc / 4).reshape(H, W, 3)[..., ::-1]; L = im @ np.array([.0722, .7152, .2126], np.float32); ev = math.log2(.30 / max(1e-3, float(np.exp(np.log(np.maximum(L[L > 2e-3], 1e-3)).mean())))); ev = min(max(ev, -3), 5) * .85; o = developpe(im, ev); f = f'{SORTIE}{n}.png'; cv2.imwrite(f + '.tmp.png', np.dstack([o[..., ::-1], (prof.reshape(H, W) / PROF * 255 + .5).astype(np.uint8)])); os.replace(f + '.tmp.png', f); print(n, round(time.time() - t), 's, ev', round(ev, 2), flush=True)
