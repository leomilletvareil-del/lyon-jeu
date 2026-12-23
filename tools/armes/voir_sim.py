"""Aperçu d'une scène simulée : planche de 12 images éclairées. python3 tools/armes/voir_sim.py boule_essai sortie.jpg"""
import sys, glob, numpy as np
from PIL import Image
def corps_noir(e):
    e = np.maximum(e, 0)[..., None]; e = e * 1.4; return e * np.array([2.6, .62, .06]) + e ** 2 * np.array([1.2, .9, .16]) + np.maximum(e - 1.6, 0) * np.array([.4, .9, 1.4])
def rend(o, sol=(.75, .55, .25), alb=.22):
    c = o[..., 0:1] * 2.2 * np.array([1, .95, .86]) * .75 + o[..., 2:3] * 1.4 * np.array([1, .95, .86]) + (o[..., 2:3] * .7 + o[..., 3:4] * .15 + o[..., 0:1] * .3 + o[..., 1:2] * .3 + o[..., 4:5] * .4) * np.array([.55, .68, .9]) * .6
    return c * alb + corps_noir(o[..., 7])
if __name__ == '__main__':
    d = '/home/claude/raw/eq_armes/sim/' + sys.argv[1]; F = sorted(glob.glob(d + '/i*.npy')); alb = float(sys.argv[3]) if len(sys.argv) > 3 else .07; ch = [F[int(i)] for i in np.linspace(0, len(F) - 1, 12)]; L = []
    for f in ch:
        o = np.load(f).astype(np.float32)[::-1]; h, w = o.shape[:2]; fond = np.ones((h, w, 3)) * np.linspace(.55, .30, h)[:, None, None] * np.array([.85, .95, 1.1]); im = fond * (1 - o[..., 6:7]) + rend(o, alb=alb); im = im / (1 + im * .55); L.append(np.clip(im, 0, 1) ** (1 / 2.2))
    k = np.concatenate([np.concatenate(L[i * 4:i * 4 + 4], 1) for i in range(3)]); im = Image.fromarray((k * 255).astype(np.uint8)); im = im.resize((1200, round(1200 * im.height / im.width)), Image.BICUBIC); im.save(sys.argv[2], quality=88)
