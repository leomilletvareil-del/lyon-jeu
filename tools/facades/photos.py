"""Photos des maquettes 2018 : présentes sur le disque seulement tant qu'on en a besoin (2 à 4 Go par arrondissement, retéléchargées en deux minutes).
  python3 tools/facades/photos.py 8 [9 …]        télécharge les photos des immeubles d'un arrondissement"""
import os, sys, re, subprocess, shutil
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
def efface(a): shutil.rmtree(dossier(a), ignore_errors=True)
if __name__ == '__main__':
    for a in sys.argv[1:]: telecharge(int(a))
