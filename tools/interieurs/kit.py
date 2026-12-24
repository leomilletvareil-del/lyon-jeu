"""Ce qu'une scène d'intérieur doit emporter sur une machine de la ferme, d'après ce que les scènes ont déjà pris ici : petits fichiers copiés (modèles réduits, polices), gros fichiers notés avec leur adresse.
   python3 tools/interieurs/kit.py      -> tools/interieurs/kit/sources.json et kit/f/ (moins de 3 Mo)"""
import json, os, re, shutil, sys
ICI = os.path.dirname(os.path.abspath(__file__)); RAC = os.path.dirname(os.path.dirname(ICI)); RAW = '/home/claude/raw/'; sys.path.insert(0, RAC + '/tools/boutiques'); import modeles
S = {}; E = RAW + 'eq_boutiques/'; tous = sorted([E + d + '/' + f for d, x in (('tex', '.jpg'), ('glb', '.glb'), ('objets', '.npz'), ('polices', '.ttf')) for f in os.listdir(E + d) if f.endswith(x)] + [E + 'armes.json']); idx = json.load(open(RAW + 'eq_lumiere/index_tar.json')); C = {modeles.chemin(k): v for k, v in modeles.catalogue().items()}; n = {}
for q in modeles.lignes('usdcraft-glb.jsonl'): n[q['kind']] = n.get(q['kind'], 0) + 1; C.setdefault(modeles.chemin(f"{q['kind']}/{n[q['kind']]}"), ('u', q))
for r, f in (('s', 'simready-glb.jsonl'), ('o', 'objaverse-clean-glb.jsonl')):
    for q in modeles.lignes(f): C.setdefault(modeles.chemin(f"{r}:{q.get('asset') if r == 's' else q['id']}"), (r, q))
d = dict(tex={}, glb={}, perdus=[]); shutil.rmtree(ICI + '/kit/f', ignore_errors=True)
for f in tous:
    r = f[len(RAW):]; m = re.match(r'eq_boutiques/tex/([A-Za-z]+\d+[A-Z]*)_(\w+)\.jpg$', r); e = m and idx.get(f'{m[1]}_1K-JPG_{m[1]}_1K-JPG_{m[2]}.jpg')
    if e: d['tex'][r] = e
    elif f in C: a, q = C[f]; d['glb'][r] = f"https://huggingface.co/datasets/codepawl/{modeles.DEPOT[a]}/resolve/main/{q['file_name']}"
    elif os.path.basename(f) in ('index_tar.json',) or '/idx/' in f: continue
    elif os.path.getsize(f) < 1.5e6: p = f'{ICI}/kit/f/{r}'; os.makedirs(os.path.dirname(p), exist_ok=True); shutil.copy(f, p)
    else: d['perdus'].append([r, os.path.getsize(f)])
json.dump(d, open(ICI + '/kit/sources.json', 'w')); print({k: len(v) for k, v in d.items()}, d['perdus'], sum(os.path.getsize(os.path.join(a, x)) for a, _, L in os.walk(ICI + '/kit') for x in L) // 1000, 'ko', list(S))
