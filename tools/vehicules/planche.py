"""Planche d'images pour regarder une série d'un coup : python3 tools/vehicules/planche.py sortie.jpg largeur colonnes image1.jpg image2.jpg …"""
import sys, os
from PIL import Image
s, w, c, L = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), [n for n in sys.argv[4:] if os.path.exists(n)]; I = [Image.open(n).convert('RGB') for n in L]; I = [i.resize((w, round(i.height*w/i.width))) for i in I]; R = [I[k:k+c] for k in range(0, len(I), c)]
T = Image.new('RGB', (w*c, sum(max(i.height for i in r) for r in R))); y = 0
for r in R: [T.paste(i, (k*w, y)) for k, i in enumerate(r)]; y += max(i.height for i in r)
T.save(s, quality=86); print(s, T.size, len(I), 'images')
