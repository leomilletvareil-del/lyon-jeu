# Texte écrit -> texte à dire, et consigne de jeu de chaque réplique (tools/son/voix/consignes/<fichier>.txt, sinon déduite de `jeu`, du bloc et de la ponctuation).
import json, os, re, glob
ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.join(ICI, '..', '..', '..')
UN = 'zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf'.split(); DIZ = {20: 'vingt', 30: 'trente', 40: 'quarante', 50: 'cinquante', 60: 'soixante', 80: 'quatre-vingt'}
def nombre(n):
    if n < 0: return 'moins ' + nombre(-n)
    if n < 20: return UN[n]
    if n < 100:
        d = n // 10 * 10; u = n % 10
        if d in (70, 90): d -= 10; u += 10
        b = DIZ[d]
        if u == 0: return b + ('s' if d == 80 else '')
        return b + (' et ' if u in (1, 11) and d != 80 else '-') + UN[u]
    if n < 1000: c, r = divmod(n, 100); return ('' if c == 1 else UN[c] + ' ') + 'cent' + ('s' if c > 1 and not r else '') + (' ' + nombre(r) if r else '')
    if n < 1000000: m, r = divmod(n, 1000); return ('' if m == 1 else nombre(m).rstrip('s') + ' ' if m % 100 in (80,) or (m % 100 == 0 and m > 100) else nombre(m) + ' ') + 'mille' + (' ' + nombre(r) if r else '')
    m, r = divmod(n, 1000000); return nombre(m) + (' millions' if m > 1 else ' million') + (' ' + nombre(r) if r else '')
SIGLES = {'SMS', 'GPS', 'VTC', 'TVA', 'HLM', 'PDG', 'RIB', 'TCL', 'BTP', 'SUV', 'CV', 'QR', 'RSA', 'CRS', 'DJ', 'TGV', 'SNCF', 'ADN', 'QCM', 'PV', 'BD', 'HT', 'TTC', 'WC', 'OK', 'OL'}
def a_dire(t):
    t = t.replace('’', "'").replace('\u00a0', ' ').replace('\u202f', ' ').replace('œ', 'œ')
    t = re.sub(r'[«»“”]', '', t); t = re.sub(r'\((.*?)\)', r', \1,', t)
    t = re.sub(r'(\d)[ .](\d{3})\b', r'\1\2', t); t = re.sub(r'\b1er\b', 'premier', t); t = re.sub(r'\b1re\b', 'première', t); t = re.sub(r'\b(\d+)e\b', lambda m: ordinal(int(m[1])), t)
    t = re.sub(r'\b(\d{1,2}) ?h ?(\d{2})\b', lambda m: f'{fem(int(m[1]))} heure{"s" if int(m[1]) > 1 else ""} {nombre(int(m[2]))}', t); t = re.sub(r'\b(\d{1,2}) ?h\b', lambda m: f'{fem(int(m[1]))} heure{"s" if int(m[1]) > 1 else ""}', t)
    t = re.sub(r'(\d+),(\d+)', lambda m: nombre(int(m[1])) + ' virgule ' + nombre(int(m[2])), t); t = re.sub(r'\b0(\d)\b', lambda m: 'zéro ' + UN[int(m[1])], t); t = re.sub(r'\d+', lambda m: nombre(int(m[0])), t)
    t = t.replace('%', ' pour cent').replace('€', ' euros').replace('&', ' et ').replace('km/heures', 'kilomètres heure').replace('Mme', 'madame').replace('M. ', 'monsieur ')
    t = re.sub(r'\b[A-ZÀÂÉÈÊÎÔÛÇ]{2,}\b', lambda m: m[0] if m[0] in SIGLES else m[0].lower(), t); t = t.replace('OK', 'Okay')
    t = re.sub(r'…', '...', t); t = re.sub(r'^\.\.\.\s*', '', t); t = re.sub(r'\s+([,.])', r'\1', t); t = re.sub(r'\s+', ' ', t).strip(' ,')
    if t and t[0].islower(): t = t[0].upper() + t[1:]
    if t and t[-1] not in '.!?': t += '.'
    return t if re.search(r'\w', t) else ''
def fem(n): return re.sub(r'\bun$', 'une', nombre(n))
def ordinal(n):
    b = nombre(n); return 'premier' if n == 1 else (b[:-1] if b.endswith('e') else b[:-1] + 'v' if b.endswith('neuf') else b + 'u' if b.endswith('cinq') else b.rstrip('s') if b.endswith('vingts') else b) + 'ième'
_c = {}
def consignes(f):
    if f not in _c:
        d = {}; p = f'{ICI}/consignes/{f}.txt'
        if os.path.exists(p):
            for l in open(p, encoding='utf-8'):
                l = l.strip()
                if not l or l[0] == '#': continue
                m = re.match(r'\[([^\]]+)\]\s*(.*)', l) or re.match(r'(\S+)\s+(.*)', l)
                if m: d[('b:' if l[0] == '[' else '') + m[1]] = m[2].strip()
        _c[f] = d
    return _c[f]
MOTS = [('hurl', 'shouting'), ('cri', 'crying out'), ('chuchot', 'whispering'), ('très bas', 'very low, almost whispered'), ('tout bas', 'whispering'), ('à voix basse', 'in a low voice'), ('plus bas', 'lowering the voice'), ('bas', 'in a low voice'), ('souffle', 'breathless'), ('haletant', 'panting'), ('hors d’haleine', 'out of breath'), ('ému', 'moved'), ('émue', 'moved'), ('ravi', 'delighted'), ('radieu', 'radiant'), ('froid', 'cold'), ('glac', 'icy'), ('bouche pleine', 'mouth full'), ('sourit', 'smiling'), ('sourire', 'smiling'), ('digne', 'very dignified'), ('calme', 'very calm'), ('doucement', 'gently'), ('doux', 'gentle'), ('tendre', 'tender'), ('de loin', 'calling from afar'), ('longtemps', 'after a long silence'), ('silence', 'after a silence'), ('un temps', 'after a pause'), ('lit', 'reading aloud'), ('pour lui', 'to himself'), ('pour elle', 'to herself'), ('méfian', 'suspicious'), ('surpris', 'surprised'), ('étonn', 'surprised'), ('fier', 'proud'), ('vexé', 'offended'), ('navré', 'sorry'), ('sec', 'dry'), ('hausse', 'raising the voice')]
def consigne(f, x):
    """consigne en anglais, courte, et intensité : -1 chuchoté, 0 parlé, 1 crié"""
    d = consignes(f); n = x['cle'][len(f) + 1:].split('_')[0] if x['cle'].startswith(f + '_') else x['cle']; c = d.get(x['cle']) or d.get(n); jeu = x.get('jeu') or ''; t = x['texte']; g = x.get('genre')
    if c is None:
        c = [e for m, e in MOTS if m in jeu.lower()][:2]; b = d.get('b:' + x['bloc'])
        if b: c.insert(0, b)
        if not c: c = ['energetic' if t.rstrip().endswith('!') else 'questioning' if t.rstrip().endswith('?') else 'hesitant' if '…' in t else 'natural, conversational']
        if g == 'tel': c.append('on the phone')
        c = ', '.join(dict.fromkeys(c))
    l = c.lower(); i = -1 if re.search(r'whisper|hushed|barely audible|under (his|her) breath|breathed', l) else 1 if re.search(r'shout|yell|scream|calling|crying out|loud|proclam', l) and 'no longer' not in l else 0
    return c, i
def fichiers():
    r = {}
    for p in sorted(glob.glob(f'{RACINE}/src/histoire/repliques/*.json')):
        f = os.path.basename(p)[:-5]; r[f] = [x for x in json.load(open(p, encoding='utf-8')) if x.get('genre') != 'sms']
    return r
def _ordre():
    F = {os.path.basename(p)[:-5] for p in glob.glob(f'{RACINE}/src/histoire/repliques/*.json')}; h = sorted(f for f in F if re.match(r'h\d\d', f)); u = [f for f in h if f[:3] <= 'h12']
    L = u + 'joueurs ambiance_zef ambiance_fine'.split() + [f for f in h if f not in u] + sorted(f for f in F if re.match(r'[cs]\d', f)) + 'activites portes rue ambiance_police radio_gongon ambiance_passants radio_traboule radio_bouchon radio_saone radio_quatre radio_onde ambiance_soyeux ambiance_mutuelle ambiance_mariniers ambiance_bienveillance ambiance_ravaleurs ambiance_grenaille'.split()
    return [f for f in L if f in F] + sorted(F - set(L))
ORDRE = _ordre()
