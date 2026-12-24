# Affiche une scène en abrégé pour écrire ses consignes de jeu : python3 tools/son/voix/lis.py h00 [h01 …]
import json, sys
for f in sys.argv[1:]:
    b = c = None; print(f'##{f}')
    for x in json.load(open(f'src/histoire/repliques/{f}.json')):
        if x.get('genre') == 'sms': continue
        if x['contexte'] != c or x['bloc'] != b: b, c = x['bloc'], x['contexte']; print(f"[{b}] {c}")
        n = x['cle'][len(f) + 1:].rsplit('_', 1)[0] if x['cle'].startswith(f) else x['cle']
        print(f"{n} {x['nom'] + '/' if x.get('nom') else ''}{x['qui']}{'(' + x['genre'] + ')' if x.get('genre') not in (None, 'route') else ''}: {x['texte']}" + (f" <{x['jeu']}>" if x['jeu'] else ''))
