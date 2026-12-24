"""Photos des maquettes 2018 : présentes sur le disque seulement tant qu'on en a besoin (2 à 4 Go par arrondissement, retéléchargées en deux minutes).
  python3 tools/facades/photos.py 8 [9 …]        télécharge les photos des immeubles d'un arrondissement"""
import os, sys, re, subprocess, shutil, glob, pickle, json
RAW = '/home/claude/raw/'; URL = 'https://download.data.grandlyon.com/files/grandlyon/imagerie/2018/maquette/'
def nom(a): return f"{a}{'ER' if a == 1 else 'EME'}"
def dossier(a): n = nom(a); return f'{RAW}maq/{n}/LYON_{n}_2018/LYON_{n}_BATI_2018_appearance/'
def telecharge(a):
    n = nom(a); z = f'{RAW}maquette/LYON_{n}_2018.zip'; os.makedirs(RAW + 'maquette', exist_ok=True); print('photos du', n, ': téléchargement', flush=True)
    if shutil.disk_usage(RAW).free < 5.5e9: raise RuntimeError('moins de 5,5 Go libres : photos non téléchargées')
    subprocess.run(['curl', '-s', '-f', '--retry', '6', '--retry-delay', '10', '-C', '-', '-m', '1800', '-o', z, f'{URL}LYON_{n}_2018.zip'], check=True)
    subprocess.run(['unzip', '-q', '-o', '-j', z, f'*LYON_{n}_BATI_2018_appearance/*', '-d', dossier(a)], check=False); os.remove(z)
    print('photos du', n, ':', len(os.listdir(dossier(a))), 'fichiers', flush=True)
def assure(textures):
    """télécharge ce qui manque parmi les photos demandées ; à appeler avant de traiter un secteur"""
    vus = set()
    for t in textures:
        m = re.search(r'/maq/(\d)(?:ER|EME)/.*_BATI_2018_appearance/', t)
        if m and int(m[1]) not in vus and not os.path.exists(t): vus.add(int(m[1])); telecharge(int(m[1]))
    return vus
def gardees():
    """photos que l'équipe MONUMENTS relit (tools/monuments/kit.py) : immeubles ordinaires qui composent un monument"""
    S = set(); p = os.path.dirname(os.path.abspath(__file__)) + '/../../public/ville/monuments/emprises.json'
    for f in glob.glob(RAW + 'pkl/ord/*.pkl'): S |= {os.path.basename(q['tex']) for q in pickle.load(open(f, 'rb')) if q.get('tex')}
    if os.path.exists(p): S |= {f'{i}.jpg' for m in json.load(open(p)) for i in m.get('ids_batiments', [])}
    return S
def efface(a, garde=()):
    """efface les photos d'un arrondissement fini, sauf celles des monuments et celles de `garde` (noms de fichiers) -> nombre de photos effacées"""
    d = dossier(a); g = gardees() | set(garde); n = 0
    if not os.path.isdir(d): return 0
    for e in list(os.scandir(d)):
        if e.is_file() and e.name not in g: os.remove(e.path); n += 1
    return n
if __name__ == '__main__':
    for a in sys.argv[1:]: telecharge(int(a))
