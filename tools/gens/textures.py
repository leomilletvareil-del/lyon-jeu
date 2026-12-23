"""Textures finales de chaque avatar : zones teintables (alpha du corps), retouches (logos effacés, collants), normale + rugosité, versions lointaines.
usage : python3 tools/gens/textures.py [id…]  -> raw/eq_gens/fini/<id>_{corps,tete,cheveux}.png, _n.png, loin ; écrit aussi les teintes d'origine dans etape/<id>.tex.json"""
from commun import *
from garde_robe import *
from avatars import COIN
from PIL import Image
F = BRUT + 'fini/'; S = 1024
vlin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); vsrgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
MILIEU = float(vlin(np.float32(.5)))
def ouvre(f, m='RGB', s=S): return np.array(Image.open(f).convert(m).resize((s, s), Image.LANCZOS))
def boites(L, s=S):
    m = np.zeros((s, s), bool)
    for x0, y0, x1, y1 in L: m[int(y0 * s):int(y1 * s), int(x0 * s):int(x1 * s)] = True
    return m
def deborde(im, couvert, marge=0):
    """Remplit l'extérieur des îlots avec la couleur la plus proche (pas de liseré noir au loin)."""
    c = cv2.erode(couvert.astype(np.uint8), np.ones((3, 3))) if marge else couvert.astype(np.uint8)
    _, lab = cv2.distanceTransformWithLabels(1 - c, cv2.DIST_L2, 3, labelType=cv2.DIST_LABEL_PIXEL); y, x = np.where(c > 0); t = np.zeros((lab.max() + 1, 2), int); t[lab[y, x]] = np.stack([y, x], 1); k = t[lab]; return im[k[..., 0], k[..., 1]]
def reduit(im, t):
    """Réduction canal par canal : la couleur survit sous un alpha nul (PIL la perdrait)."""
    a = np.array(im); return np.dstack([cv2.resize(a[..., k], (t, t), interpolation=cv2.INTER_AREA) for k in range(a.shape[2])])
def teint(im, ref):
    """Peau moins orangée : ramène le jaune et la saturation vers une vraie carnation, seulement là où la couleur est celle de la peau."""
    L = cv2.cvtColor(im.astype(np.float32) / 255, cv2.COLOR_RGB2LAB); r = cv2.cvtColor(np.float32(ref).reshape(1, 1, 3) / 255, cv2.COLOR_RGB2LAB)[0, 0]; d = np.hypot(L[..., 1] - r[1], L[..., 2] - r[2]); k = np.clip((24 - d) / 10, 0, 1) * np.clip((L[..., 0] - 8) / 10, 0, 1); k = cv2.GaussianBlur(k.astype(np.float32), (0, 0), 2)
    but = min(r[2], max(9., 1.12 * r[1] + 1)); fb = but / max(r[2], 1); L[..., 2] *= 1 - k * (1 - fb); L[..., 1] *= 1 - k * .10; L[..., 0] += k * 1.5; return (np.clip(cv2.cvtColor(L, cv2.COLOR_LAB2RGB), 0, 1) * 255).round().astype(np.uint8)
def ecrit(im, T):
    """Écrit des mots simples sur un uniforme : (texte, boîte 0..1, couleur, rotation en degrés)."""
    from PIL import ImageDraw, ImageFont
    for mot, (x0, y0, x1, y1), c, rot in T:
        l, h = int((x1 - x0) * S * 4), int((y1 - y0) * S * 4); f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 200); b = f.getbbox(mot); m = Image.new('L', (b[2] - b[0] + 16, b[3] - b[1] + 16), 0); ImageDraw.Draw(m).text((8 - b[0], 8 - b[1]), mot, 255, f)
        m = np.array(m.resize((l, h), Image.LANCZOS).rotate(rot).resize((l // 4, h // 4), Image.BOX)).astype(np.float32)[..., None] / 255; a, o = int(y0 * S), int(x0 * S); z = im[a:a + m.shape[0], o:o + m.shape[1]]; im[a:a + m.shape[0], o:o + m.shape[1]] = (z * (1 - m * .92) + np.array(c) * m * .92).astype(np.uint8)
    return im
def vieillit(im, n, src):
    """Visage âgé : rides reprises d'un modèle âgé (même disposition de texture), teint moins frais, cheveux argentés."""
    a = ouvre(BRUT + f'tex/{src}_head_c.webp').astype(np.float32); b = ouvre(BRUT + f'tex/{src}_head_n.webp').astype(np.float32); yy, xx = np.mgrid[0:S, 0:S] / S
    e = ((xx - .5) / .165) ** 2 + ((yy - .345) / .215) ** 2; k = np.clip((1.25 - e) / .55, 0, 1).astype(np.float32); k = cv2.GaussianBlur(k, (0, 0), 10); bouche = np.exp(-(((xx - .5) / .06) ** 2 + ((yy - .402) / .022) ** 2)); k = k * (1 - .75 * bouche) * (1 - np.clip((yy - .43) / .02, 0, 1) * .8).astype(np.float32)
    L = cv2.cvtColor(a / 255, cv2.COLOR_RGB2LAB)[..., 0]; d = L - cv2.GaussianBlur(L, (0, 0), 14); lab = cv2.cvtColor(im.astype(np.float32) / 255, cv2.COLOR_RGB2LAB); ch = np.clip((lab[..., 2] - 1.75 * lab[..., 1] - 1) / 7, 0, 1); ch = cv2.GaussianBlur(cv2.morphologyEx(ch.astype(np.float32), cv2.MORPH_CLOSE, np.ones((15, 15))), (0, 0), 2.5); ch *= (e > .55) & (yy < .60) | ((yy > .62) & (xx > .5)); ch = cv2.GaussianBlur(ch.astype(np.float32), (0, 0), 1.5)
    lab[..., 0] += k * d * 1.0 * (1 - ch); lab[..., 1] *= 1 - .22 * k * (1 - ch); lab[..., 2] *= 1 - .10 * k * (1 - ch); lab = argente(lab, ch); im = (np.clip(cv2.cvtColor(lab, cv2.COLOR_LAB2RGB), 0, 1) * 255).round().astype(np.uint8)
    v = n.astype(np.float32); v[..., :2] = np.clip(v[..., :2] + (b[..., :2] - 128) * (k * (1 - ch))[..., None] * .85, 0, 255); return im, v.round().astype(np.uint8)
def argente(lab, k):
    """Cheveux gris clair, un peu contrastés."""
    L = lab[..., 0]; lab = lab.copy(); lab[..., 0] = L * (1 - k) + k * np.clip(18 + L * .86, 0, 96); lab[..., 1] *= 1 - k * .97; lab[..., 2] = lab[..., 2] * (1 - k) + k * 2.2; return lab
def agee(im, n, src, rides=1., gris=1., clair=62):
    """Variante âgée d'une femme : calotte, chignon et mèches repérés par leur couleur puis grisés ; rides reprises d'un modèle âgé (même disposition de texture), sans l'ombre de sa barbe ; teint et sourcils moins frais."""
    a = ouvre(BRUT + f'tex/{src}_head_c.webp').astype(np.float32); b = ouvre(BRUT + f'tex/{src}_head_n.webp').astype(np.float32); yy, xx = np.mgrid[0:S, 0:S] / S; lab = cv2.cvtColor(im.astype(np.float32) / 255, cv2.COLOR_RGB2LAB)
    e = ((xx - .5) / .165) ** 2 + ((yy - .345) / .215) ** 2; med = lambda x0, x1, y0, y1: np.median(lab[int(y0 * S):int(y1 * S), int(x0 * S):int(x1 * S)].reshape(-1, 3), 0); peau, chev = med(.44, .56, .40, .46), med(.05, .20, .06, .20)
    d = lambda r: np.sqrt(((lab - r) ** 2 * np.array([.35, 4., 1.2])).sum(2)); t = d(peau) / (d(peau) + d(chev) + 1e-3); oreille = ((np.abs(xx - .5) - .252) / .036) ** 2 + ((yy - .374) / .060) ** 2; oeil = np.hypot(xx - .262, yy - .932)
    c = np.clip((t - .42) / .22, 0, 1) * np.clip((e - .92) / .25, 0, 1) * np.clip((oreille - .8) / .4, 0, 1) * (yy < .53); c = np.maximum(c, np.clip((t - .42) / .22, 0, 1) * (yy > .60) * (xx > .13) * (oeil > .08) * (lab[..., 1] < 24)); c = cv2.morphologyEx(c.astype(np.float32), cv2.MORPH_CLOSE, np.ones((13, 13))) * ((oreille > 1) & ((e > 1.05) | (yy > .6))); c = cv2.GaussianBlur(c, (0, 0), 1.3) * gris
    k = np.clip((1.25 - e) / .55, 0, 1).astype(np.float32); k = cv2.GaussianBlur(k, (0, 0), 10); bouche = np.exp(-(((xx - .5) / .06) ** 2 + ((yy - .402) / .022) ** 2)); menton = np.clip((yy - .43) / .02, 0, 1) * .75; k = k * (1 - .75 * bouche) * (1 - menton) * (1 - np.clip(c, 0, 1)) * rides
    L = cv2.cvtColor(a / 255, cv2.COLOR_RGB2LAB)[..., 0]; lab[..., 0] += k * (L - cv2.GaussianBlur(L, (0, 0), 12)); lab[..., 1] *= 1 - .20 * k; lab[..., 2] *= 1 - .08 * k
    so = np.exp(-(((np.abs(xx - .5) - .075) / .042) ** 4 + ((yy - .262) / .020) ** 4)) * np.clip((peau[0] - 12 - lab[..., 0]) / 14, 0, 1) * gris; lab[..., 0] += so * 13; lab[..., 1] *= 1 - .6 * so; lab[..., 2] *= 1 - .6 * so
    g = lab.copy(); m = chev[0]; g[..., 0] = np.clip(clair + np.clip(lab[..., 0] - m, -22, 15) * 1.2, 8, 95); g[..., 1] = lab[..., 1] * .05; g[..., 2] = lab[..., 2] * .10 + 1.5; lab = lab * (1 - c[..., None]) + g * c[..., None]
    v = n.astype(np.float32); v[..., :2] = np.clip(v[..., :2] + (b[..., :2] - 128) * k[..., None] * .9, 0, 255); return (np.clip(cv2.cvtColor(lab.astype(np.float32), cv2.COLOR_LAB2RGB), 0, 1) * 255).round().astype(np.uint8), v.round().astype(np.uint8)
def rugosite(spec): s = spec.astype(np.float32); return .95 - .70 * (1 - np.exp(-s / 35))

def fait(i):
    cfg = GARDE_ROBE[i]; fem = 'female' in i; _, _, prims = lit_brut(i); pr = {p['mat']: p for p in prims}; info = {}
    v = ouvre(BRUT + f'tex/{i}_head_c.webp'); ref = np.median(v[int(.40 * S):int(.46 * S), int(.44 * S):int(.56 * S)].reshape(-1, 3), 0)
    im = ouvre(BRUT + f'tex/{i}_body_c.webp'); b = pr['body']; couv = dessine_uv(b['uv'], b['tri'], np.ones(len(b['tri'])), S) > 0
    lab = cv2.cvtColor(im, cv2.COLOR_RGB2LAB).astype(np.float32); ctr = np.load(BRUT + f'tex/{i}_ctr.npy'); X = cv2.GaussianBlur(lab, (0, 0), .8) * np.array([.55, 1.3, 1.3], np.float32); grp = np.stack([((X - c) ** 2).sum(2) for c in ctr], 2).argmin(2)
    for x0, y0, x1, y1 in cfg.get('efface', ()):                                       # logos : reconstruits à partir du tissu voisin
        m = np.zeros((S, S), np.uint8); m[int(y0 * S):int(y1 * S), int(x0 * S):int(x1 * S)] = 255; k = im.copy(); k = cv2.inpaint(k, m, 9, cv2.INPAINT_TELEA); g = np.random.default_rng(1).normal(0, 2.2, k.shape[:2])[..., None]; im = np.where(m[..., None] > 0, np.clip(k + g, 0, 255), im).astype(np.uint8); grp = np.where(m > 0, -2, grp)
    if cfg.get('ecrit'): im = ecrit(im.copy(), cfg['ecrit'])
    if cfg.get('uniforme'):                                                             # bleu nuit et brassard (uniforme.py)
        import uniforme; U = cfg['uniforme']; im = uniforme.teinte(im, zone=boites(U['zone']).astype(np.float32) if U.get('zone') else None, **U.get('corps', {}))[0]
        if U.get('brassard'): z_ = np.load(BRUT + f'etape/{i}.npz'); k_ = z_['page'][z_['tri'][:, 0]] == 0; R_ = {o: np.array(m) for o, m in json.load(open(BRUT + f'etape/{i}.json'))['repos'].items()}; im, nb_ = uniforme.brassard(im, z_['uv'], z_['tri'][k_], z_['P'], R_, S, **U['brassard']); print('brassard', nb_, 'px')
    L = vlin(teint(im, ref) / 255.).astype(np.float32); mas = np.zeros((S, S), np.float32); Y = lambda c: c @ np.array([.2126, .7152, .0722], np.float32)
    for g, bo, coul, force in cfg.get('colle', ()):                                   # zones repeintes d'office
        m = boites(bo) & np.isin(grp, g); m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9))); k = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.5)[..., None]; y = Y(L); y = (y / max(1e-4, y[m > 0].mean())) ** force; L = L * (1 - k) + k * y[..., None] * vlin(np.array(coul) / 255.)
    if cfg.get('gris_chaussures'): m = boites([(.2, .62, .8, 1)]) & ~np.isin(grp, [7]); L = np.where(m[..., None], np.repeat(Y(L)[..., None], 3, 2) * np.array([1, .99, .96]), L)
    for z in ('haut', 'bas'):
        g = cfg.get(z) or []; bo = cfg.get(z + '_boite', (F_BAS if fem else H_BAS) if z == 'bas' else (F_HAUT if fem else H_HAUT))
        if not g: continue
        m = boites(bo) & (np.isin(grp, g) | (grp == -2)) & couv; m = cv2.morphologyEx(cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3))), cv2.MORPH_CLOSE, np.ones((25, 25) if z == 'bas' else (9, 9))) > 0; m &= boites(bo) & couv; moy = L[m].mean(0); info[z] = np.clip(vsrgb(moy), 0, 1).round(4).tolist(); k = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.0)
        y = L / moy; bas_ = np.clip((.030 - Y(moy)) / .030, 0, 1); y = y * (1 - .45 * bas_) + .45 * bas_ * cv2.GaussianBlur(y, (0, 0), 1.6); y = 1 + (y - 1) * (1 - .30 * bas_); neutre = np.clip(y * MILIEU, 0, 1); L = L * (1 - k[..., None]) + neutre * k[..., None]; mas = np.maximum(mas, k)
    c = np.clip(vsrgb(L), 0, 1); im = np.dstack([deborde(np.dstack([c, mas]), couv)]); im = (im * 255).round().astype(np.uint8); Image.fromarray(im, 'RGBA').save(F + f'{i}_corps.png')
    n = ouvre(BRUT + f'tex/{i}_body_n.webp'); r = rugosite(ouvre(BRUT + f'spec/{i}_body_specular.png', 'L')); nn = np.dstack([n[..., :2], (r * 255).astype(np.uint8)])
    for x0, y0, x1, y1 in cfg.get('efface', ()): nn[int(y0 * S):int(y1 * S), int(x0 * S):int(x1 * S)] = (128, 128, 205)
    Image.fromarray(deborde(nn, couv)).save(F + f'{i}_corps_n.png')
    # tête
    h = pr['head']; im = ouvre(BRUT + f'tex/{i}_head_c.webp'); n = ouvre(BRUT + f'tex/{i}_head_n.webp'); r = rugosite(ouvre(BRUT + f'spec/{i}_head_specular.png', 'L'))
    if cfg.get('vieillit'): im, n = agee(im, n, cfg['vieillit'], **cfg['age_par']) if cfg.get('age_par') else vieillit(im, n, cfg['vieillit'])
    cv_ = dessine_uv(h['uv'], h['tri'], np.ones(len(h['tri'])), S) > 0
    xx, yy = np.meshgrid(np.arange(S) / S, np.arange(S) / S); ox, oy = cfg.get('oeil', (.262, .932)); oeil = np.hypot(xx - ox, yy - oy) < .062; r = np.where(oeil, .10, r); n = np.where(oeil[..., None], 128, n); ro = np.hypot((xx - ox - .0017) , (yy - oy - .0006)); ir = np.clip((.0185 - ro) / .0015, 0, 1); an = np.exp(-((ro - .0172) / .0022) ** 2); e_ = im.astype(np.float32); g_ = e_.mean(2, keepdims=True); e_ = e_ * (1 - ir[..., None]) + ir[..., None] * np.clip(g_ + (e_ - g_) * 1.35, 0, 255) * .74; e_ *= (1 - .55 * an)[..., None]; bl = np.clip((.050 - ro) / .008, 0, 1) * (1 - ir); e_ = e_ * (1 - .10 * bl[..., None]); im = np.clip(e_, 0, 255).astype(np.uint8); im = np.where(oeil[..., None], im, teint(im, ref)); im = deborde(im, cv_); nn = deborde(np.dstack([n[..., :2], (r * 255).astype(np.uint8)]), cv_)
    at = np.full((S, S), 255, np.uint8)
    for m, (x, y, l, hh) in {**COIN, **cfg.get('coin', {})}.items():
        if m not in pr or m in cfg.get('retire', ()): continue
        w, t = int(l * S), int(hh * S); a = np.array(Image.open(BRUT + f'tex/{i}_{m}_c.webp').convert('RGB')); an = np.array(Image.open(BRUT + f'tex/{i}_{m}_n.webp').convert('RGB'))
        if m == 'hat' and cfg.get('efface_casquette'):
            q = np.zeros(a.shape[:2], np.uint8); q[int(a.shape[0] * .70):int(a.shape[0] * .87), int(a.shape[1] * .50):int(a.shape[1] * .69)] = 255; f_ = 4; pq = cv2.inpaint(cv2.resize(a, None, fx=1 / f_, fy=1 / f_, interpolation=cv2.INTER_AREA), cv2.dilate(cv2.resize(q, None, fx=1 / f_, fy=1 / f_), np.ones((3, 3))), 5, cv2.INPAINT_TELEA); a = np.where(q[..., None] > 0, cv2.resize(pq, (a.shape[1], a.shape[0])), a); an[q > 0] = (128, 128, 255)
        x0, y0 = int(x * S), int(y * S)
        if m == 'glasses': v_ = ((a[..., 0] > 95) & (a[..., 0].astype(int) > a[..., 2] + 25)).astype(np.uint8); v_ = cv2.morphologyEx(v_, cv2.MORPH_CLOSE, np.ones((9, 9))); at[y0:y0 + t, x0:x0 + w] = 255 - cv2.resize(cv2.erode(v_, np.ones((3, 3))) * 255, (w, t), interpolation=cv2.INTER_AREA)   # verres transparents
        im[y0:y0 + t, x0:x0 + w] = cv2.resize(a, (w, t), interpolation=cv2.INTER_AREA); q = cv2.resize(an, (w, t), interpolation=cv2.INTER_AREA); q[..., 2] = 60 if m == 'glasses' else 210; nn[y0:y0 + t, x0:x0 + w] = q
    if cfg.get('uniforme', {}).get('tete'): im = __import__('uniforme').teinte(im, zone=boites(cfg['uniforme']['tete']).astype(np.float32), **cfg['uniforme'].get('tete_', {}))[0]
    Image.fromarray(np.dstack([im, at]) if (at < 255).any() else im).save(F + f'{i}_tete.png'); Image.fromarray(nn).save(F + f'{i}_tete_n.png')
    # cheveux et cils : couleur étendue sous le vide
    if 'opacity' in pr and 'opacity' not in cfg.get('retire', ()):
        a = ouvre(BRUT + f'tex/{i}_opacity_c.webp', 'RGBA')
        if cfg.get('age_par'): # mêmes gris que la calotte
            l_ = cv2.cvtColor(a[..., :3].astype(np.float32) / 255, cv2.COLOR_RGB2LAB); o_ = a[..., 3] > 200; q_ = cfg['age_par']; g_ = l_.copy(); g_[..., 0] = np.clip(q_['clair'] + np.clip(l_[..., 0] - float(l_[..., 0][o_].mean()), -22, 15) * 1.2, 8, 95); g_[..., 1] *= .05; g_[..., 2] = l_[..., 2] * .10 + 1.5; l_ = l_ + (g_ - l_) * q_['gris']; a[..., :3] = (np.clip(cv2.cvtColor(l_, cv2.COLOR_LAB2RGB), 0, 1) * 255).astype(np.uint8)
        elif cfg.get('vieillit'): a[..., :3] = (np.clip(cv2.cvtColor(argente(cv2.cvtColor(a[..., :3].astype(np.float32) / 255, cv2.COLOR_RGB2LAB), np.ones((S, S), np.float32)), cv2.COLOR_LAB2RGB), 0, 1) * 255).astype(np.uint8)
        p = deborde(a[..., :3], a[..., 3] > 200); ch = np.dstack([np.where(a[..., 3:] > 200, a[..., :3], p), a[..., 3]])
        if not cfg.get('cheveux_tels'): # mèches accordées aux cheveux peints sur le crâne
            z = im[int(.08 * S):int(.24 * S), int(.10 * S):int(.24 * S)].reshape(-1, 3).astype(float).mean(0); q = a[a[..., 3] > 200][:, :3].astype(float).mean(0); g = np.clip((z + 4) / (q + 4), .7, 2.2); g = g * .8 + g.mean() * .2; ch[..., :3] = np.clip(ch[..., :3] * (1 + (g - 1) * .85), 0, 255)
    else: ch = np.zeros((S, S, 4), np.uint8)
    if cfg.get('gilet'): ch = __import__('uniforme').page_harnais(i, S)
    Image.fromarray(ch, 'RGBA').save(F + f'{i}_cheveux.png')
    # loin : corps 512 ; tête (haut, 5/8) et cheveux (bas, 3/8)
    Image.fromarray(reduit(Image.open(F + f'{i}_corps.png'), 512), 'RGBA').save(F + f'{i}_loin_corps.png')
    A = np.zeros((512, 512, 4), np.uint8); A[:320, :, :3] = cv2.resize(im, (512, 320), interpolation=cv2.INTER_AREA); A[:320, :, 3] = cv2.resize(at, (512, 320), interpolation=cv2.INTER_AREA); q = cv2.resize(ch, (512, 192), interpolation=cv2.INTER_AREA); q[..., 3] = np.clip(q[..., 3].astype(float) * 1.25, 0, 255); A[320:] = q; Image.fromarray(A, 'RGBA').save(F + f'{i}_loin_tete.png')
    # peau : médiane du visage (sert au drapeau « peau » des sommets)
    f_ = im[int(.40 * S):int(.46 * S), int(.44 * S):int(.56 * S)].reshape(-1, 3); info['peau'] = list(cfg.get('peau') or np.median(f_, 0).tolist()); json.dump(info, open(BRUT + f'etape/{i}.tex.json', 'w')); return info

if __name__ == '__main__':
    os.makedirs(F, exist_ok=True)
    for i in sys.argv[1:] or CHOISIS: print(i, fait(i), flush=True)
