"""Avatars dérivés d'un autre (même corps, autre visage) : copie les données brutes sous leur nouveau nom. usage : python3 tools/gens/variantes.py"""
from commun import *
from garde_robe import VARIANTES
import glob, shutil
for n, o in VARIANTES.items():
    for f in [f'brut/{o}.json', f'brut/{o}.bin'] + [g[len(BRUT):] for d in ('tex', 'spec') for g in glob.glob(BRUT + f'{d}/{o}_*')]: shutil.copyfile(BRUT + f, BRUT + f.replace(o, n))
