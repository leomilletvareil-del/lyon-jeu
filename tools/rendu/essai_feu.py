"""Aperçu hors ligne d'une explosion : la planche « feu » et la recette « boule_feu », sans navigateur.
   python3 tools/rendu/essai_feu.py sortie.jpg [--fin | --garde]      (--fin : planche de 64 images déjà calculée ; --garde : la petite planche du dernier essai ; sinon elle est refaite)
Une colonne par instant (0,03 à 2 s) ; en haut de jour, en bas de nuit."""
import sys, os, re, json, subprocess, numpy as np, cv2
D = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, D); import effets as E, developpe as V
fin = '--fin' in sys.argv; cote, n = (128, 8) if fin else (72, 4)
if fin: S = np.load(os.path.join(E.TMP, 'feu.npy')).astype(np.float32); F = np.load(os.path.join(E.TMP, 'fumee.npy')).astype(np.float32) if os.path.exists(os.path.join(E.TMP, 'fumee.npy')) else S
else:
    lit = lambda f, *a: np.load(os.path.join(E.TMP, f + '.npy')).astype(np.float32) if '--garde' in sys.argv or (f != 'essai_feu' and os.path.exists(os.path.join(E.TMP, f + '.npy'))) else E.flipbook(f, *a, cote, n)
    S = lit('essai_feu', 2, 13.); F = lit('essai_fumee', 0, 9.)
js = "import('%s/../../src/rendu/effets/recettes.js').then(m=>console.log(JSON.stringify([m.RECETTES,m.EXPLOSION||null])))" % D; REC, EXP = json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout)
JOUR = dict(expo=1.2, contraste=1.5, sat=1.3, blanc=1.05, ombres=[.98, 1, 1.03], hautes=[1.025, 1, .965], bal=[1, 1, 1.01]); NUIT = dict(expo=1.34, contraste=1.24, sat=1.14, blanc=1., ombres=[.95, .985, 1.08], hautes=[1.03, 1, .95], bal=[.93, 1, 1.08])
def rampe(T): return np.stack(E_RAMPE(T), -1)
src = open(D + '/../../src/rendu/effets/particules.js', encoding='utf-8').read(); m = re.search(r'vec3 feu = vec3\( (.+?) \) \* vEm\.x( \* T)?;', src); expr = [e.strip() for e in re.split(r',(?![^(]*\))', m[1])]; print('rampe :', expr)
def E_RAMPE(T):
    env = dict(T=np.maximum(T, 1e-4), pow=np.power, smoothstep=lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))); return [np.broadcast_to(eval(e.replace('.,', '.0,'), env), T.shape) * (T if m[2] else 1.) for e in expr]
class Bouffees:
    def __init__(s): s.l = []; s.g = np.random.default_rng(5); s.file = []
    def emet(s, nom, y, n=1., taille=1., force=1., opacite=1., t0=0.):
        r = REC[nom]; g = s.g; al = lambda a: g.uniform(*a)
        for _ in range(int(round(r['n'] * n))):
            ph = g.uniform(0, 6.283); a = r.get('cone', .5) * np.sqrt(g.random()); sa, ca = (1., .12 + .2 * g.random()) if r.get('plat') else (np.sin(a), np.cos(a)); v = al(r['vitesse']) * force; e = r.get('etale', 0) * np.cbrt(g.random()); u = g.uniform(-1, 1); q = g.uniform(0, 6.283); w = np.sqrt(1 - u * u) * e
            s.l.append(dict(r=r, p=np.array([np.cos(q) * w, y + u * e, np.sin(q) * w]), v=np.array([np.cos(ph) * sa, ca, np.sin(ph) * sa]) * v, age=-t0, vie=al(r['vie']), t0=al(r['taille0']) * taille, t1=al(r.get('taille1', r['taille0'])) * taille, rot=g.uniform(0, 6.283), al=r.get('alpha', 1) * opacite, m=g.random() < .5))
    def avance(s, dt):
        for q in s.l:
            q['age'] += dt
            if q['age'] < 0: continue
            r = q['r']; k = q['age'] / q['vie']; q['v'] *= np.exp(-r.get('frein', 0) * dt); q['v'][1] += r.get('monte', 0) * (1 - k * .7) * dt - r.get('gravite', 0) * 9.81 * dt; q['p'] += q['v'] * dt; ta = q['t0'] + (q['t1'] - q['t0']) * k
            if r.get('sol') == 1 and q['p'][1] < ta * .42: q['p'][1] = ta * .42; q['v'][1] = max(q['v'][1], 0)
        s.l = [q for q in s.l if q['age'] < q['vie']]
def dessine(B, jour, W=300, H=400, dist=15., pf=430.):
    fond = np.full((H, W, 3), .22 if jour else .008, np.float32); hor = int(H * .52); y0 = lambda y, z: hor - (y - 1.6) * pf / (dist + z); fond[int(y0(0, 30)):] = (.12, .12, .12) if jour else (.006, .006, .007); em_k = .33 if jour else 1.
    for q in sorted([q for q in B.l if q['age'] >= 0], key=lambda q: -q['p'][2]):
        r = q['r']
        if r.get('planche') not in ('feu', 'fumee', 'poussiere'): 
            if r.get('emission'): X, Y = int(W / 2 + q['p'][0] * pf / (dist + q['p'][2])), int(y0(q['p'][1], q['p'][2])); cv2.circle(fond, (X, Y), 1, (6. * em_k * 2, 2.4 * em_k * 2, .5 * em_k), -1, cv2.LINE_AA)
            continue
        k = min(q['age'] / q['vie'], 1); kt = 1 - (1 - k) ** 2; s = q['t0'] + (q['t1'] - q['t0']) * kt; z = dist + q['p'][2]; px = int(2 * s * pf / z)
        if px < 3: continue
        P = S if r['planche'] == 'feu' else F; im = k * (n * n - 1); i0 = int(im); f = im - i0; t = lambda i: P[(i // n) * cote:(i // n + 1) * cote, (i % n) * cote:(i % n + 1) * cote]; T = t(i0) * (1 - f) + t(min(i0 + 1, n * n - 1)) * f
        if q['m']: T = T[:, ::-1]
        M = cv2.getRotationMatrix2D((cote / 2, cote / 2), np.degrees(q['rot']), px / cote); M[:, 2] += px / 2 - cote / 2; T = cv2.merge([cv2.warpAffine(T[..., c], M, (px, px), flags=cv2.INTER_LINEAR) for c in range(8)])
        ma = r.get('monteAlpha', 0); al = q['al'] * (min(1, k / ma) if ma else 1); al *= 1. if r.get('emission') and not r.get('additif') else (1 - k) ** 2 * (1 + 2 * k); o = np.clip(T[..., 6], 0, 1) * al
        so = np.array([1., .95, .85]) * 3. * .318 * (.8 if jour else 0); am = np.array([.75, .85, 1.]) * .20 * (1 if jour else .02); six = T[..., 0] * .25 + T[..., 1] * .50 + T[..., 5] * .25; moy = T[..., :6].mean(-1); L = six[..., None] * so + moy[..., None] * am * 1.5 + moy[..., None] * np.array([1., .5, .2]) * (.0 if jour else .15) * max(0, 1 - q['age'])
        c = np.array(r['couleur'], np.float32) * L; em = 0.
        if r.get('emission'): em = (r['emission'][1] + (r['emission'][0] - r['emission'][1]) * (1 - k) ** r.get('chute', 1)) * em_k
        add = r.get('additif', 0); feu = rampe(np.clip(T[..., 7], 0, 1)) * em; X, Y = int(W / 2 + q['p'][0] * pf / z - px / 2), int(y0(q['p'][1], q['p'][2]) - px / 2)
        x0, y1, x2, y2 = max(X, 0), max(Y, 0), min(X + px, W), min(Y + px, H)
        if x2 <= x0 or y2 <= y1: continue
        sl = (slice(y1 - Y, y2 - Y), slice(x0 - X, x2 - X)); zf = np.clip((np.arange(y1, y2) * 0 + 1), 0, 1); sols = np.clip((y0(0, q['p'][2]) - np.arange(y1, y2)) / (r.get('doux', .3) * pf / z + 1), 0, 1)[:, None]; oo = (o[sl] * sols)[..., None]; fond[y1:y2, x0:x2] = fond[y1:y2, x0:x2] * (1 - oo * (1 - add)) + c[sl] * oo * (1 - add) + feu[sl] * oo
    b = np.minimum(fond, 40.); g = sum(cv2.GaussianBlur(b, (0, 0), s) for s in (3, 9, 24)) / 3; return fond * (1 - (.032 if jour else .10)) + g * (.032 if jour else .10)
if __name__ == '__main__':
    T = [.03, .08, .15, .3, .5, .8, 1.3, 2.2, 3.5]; col = []
    for jour in (1, 0):
        B = Bouffees()
        for e in EXP or [['boule_feu', dict(y=.8)], ['fumee_noire', dict(y=1.5, n=5, taille=.9, force=1.8)], ['etincelles', dict(y=.8, n=5, force=1.7)], ['braises', dict(y=.8, n=3, force=2.4)]]: B.emet(e[0], **{k: v for k, v in e[1].items() if k in ('y', 'n', 'taille', 'force', 'opacite', 't0')})
        t = 0; ims = []
        for u in T:
            while t < u: B.avance(.01); t += .01
            im = V.local(dessine(B, jour), .34 if jour else .16); ims.append(np.clip(V.developpe(im, dict(JOUR if jour else NUIT, cle=.3), .3) * 255, 0, 255))
        col.append(np.hstack(ims))
    im = np.vstack(col); cv2.imwrite(sys.argv[1], im[..., ::-1], [1, 90]); print(im.shape)
