# Premier tri dans les fiches de FSD50K (titres, étiquettes, catégories, licence, note des annotateurs) : 45 candidats au plus par son -> tools/son/bruits/candidats.json
#   python3 -I … ne lit que les fiches ; l'écoute automatique se fait sur la ferme (tools/son/bruits/ferme.py)
import json, csv, re, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from bruits.besoins import TOUT
D = sys.argv[1]; F = {}
for s in ('dev', 'eval'):
    L = {r['fname']: r['labels'].split(',') for r in csv.DictReader(open(f'{D}/FSD50K.ground_truth/{s}.csv'))}
    for k, v in json.load(open(f'{D}/FSD50K.metadata/{s}_clips_info_FSD50K.json')).items():
        l = v['license']; lic = 'CC0' if 'zero' in l else 'CC-BY 3.0' if '/by/' in l else None
        if lic: F[k] = dict(id=k, s=s, titre=v['title'], par=v['uploader'], lic=lic, et=[t.lower() for t in v['tags']], desc=re.sub('<[^>]*>', '', v['description'])[:400].lower(), cl=set(L.get(k, [])), t=v['title'].lower()); F[k]['mots'] = set(re.findall(r'[a-zà-ÿ]+', F[k]['t'])) | set(F[k]['et'])
R = {}
for nom, b in TOUT.items():
    C = []; BC, BM = set(b['cl']), set(b['mots'])
    for k, f in F.items():
        t, mots = f['t'], f['mots']; c = len(f['cl'] & BC); w1 = len(mots & BM)
        if not c and not w1: continue
        if mots & set(b['non']) or f['cl'] & {'Child_speech_and_kid_speaking'}: continue
        if b['b'] and nom.startswith('amb') and f['cl'] & {'Music', 'Musical_instrument'}: continue
        m = w1 + 0.6 * sum(1 for w in b['mots'] if w in t) + 0.15 * sum(1 for w in b['mots'] if w in f['desc'])
        if not c and m < 1.6: continue
        if not m and c < 1: continue
        C.append((1.2 * min(c, 2) + m + (0.5 if f['lic'] == 'CC0' else 0), k))
    C.sort(reverse=True); R[nom] = [dict(id=k, s=F[k]['s'], titre=F[k]['titre'], par=F[k]['par'], lic=F[k]['lic'], p=round(p, 2)) for p, k in C[:45]]
json.dump(R, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'candidats.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(R), 'sons,', len({c['id'] for v in R.values() for c in v}), 'fichiers'); print({k: len(v) for k, v in R.items() if len(v) < 12})
