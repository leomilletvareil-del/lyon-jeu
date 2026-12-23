"""Range les cartes de reflet d'origine (TGA) en PNG 1024 : raw/eq_gens/spec/<id>_<partie>_specular.png
usage : python3 tools/gens/reflets.py [id…]"""
import glob, os, sys, json
from PIL import Image
D = '/home/claude/raw/eq_gens/'
for f in glob.glob(D + 'rb/Assets/Avatars/*/*/Textures/*specular.tga'):
    n = f.split('/')[-3].lower().replace('_', '-'); p = os.path.basename(f).split('_', 1)[1][:-4].lower()
    if sys.argv[1:] and n not in sys.argv[1:]: continue
    b = D + f'brut/{n}.json'                                                      # certains dossiers contiennent les cartes de deux modèles : garder celles du bon
    if os.path.exists(b) and not json.load(open(b))['prims'][0]['mat'].startswith(os.path.basename(f).split('_')[0]): continue
    Image.open(f).convert('RGB').resize((1024, 1024), Image.LANCZOS).save(D + f'spec/{n}_{p}.png')
