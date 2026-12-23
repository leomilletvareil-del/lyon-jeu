"""Photo aérienne 2023 (5 cm) d'un carré du jeu, au service de cartes ouvert de la Métropole : ortho(x0, z0, cote) -> chemin d'un JPEG nord en haut, côté/0,05 pixels (gardé sur disque)."""
import os, subprocess, cv2
D = '/home/claude/raw/eq_monuments/ortho/'


def ortho(x0, z0, cote, px=.05):
    f = f'{D}o_{x0:.0f}_{z0:.0f}_{cote:.0f}.jpg'; n = int(round(cote / px))
    if not os.path.exists(f):
        X0, Y1 = x0 + 1842511.1137, 5174721.0176 - z0; u = f'https://download.data.grandlyon.com/wms/grandlyon?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=grandlyon:ortho_2023&STYLES=&SRS=EPSG:3946&BBOX={X0},{Y1 - cote},{X0 + cote},{Y1}&WIDTH={n}&HEIGHT={n}&FORMAT=image/jpeg'
        os.makedirs(D, exist_ok=True); subprocess.run(['curl', '-sS', '-m', '100', '-o', f + '.t', u], check=True); assert cv2.imread(f + '.t') is not None, open(f + '.t', 'rb').read(300); os.replace(f + '.t', f)
    return f
