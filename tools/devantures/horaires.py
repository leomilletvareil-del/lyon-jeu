"""Horaires d'ouverture d'OpenStreetMap (« Mo-Fr 09:00-12:30,14:00-19:00; Sa 10:00-18:00 ») -> sept jours, lundi d'abord : 0 = fermé, sinon [ouvre, ferme, ouvre, ferme…] en minutes depuis minuit
(plus de 1440 : ferme après minuit). lit(texte) -> liste de 7, ou None si on ne sait pas lire. Saison retenue : mi-octobre (ni vacances ni jour férié).
  python3 tools/devantures/horaires.py            essais et comptage sur tout Lyon"""
import re, collections
J = {'mo': 0, 'tu': 1, 'we': 2, 'th': 3, 'fr': 4, 'sa': 5, 'su': 6}; MOIS = dict(jan=1, feb=2, mar=3, apr=4, may=5, jun=6, jul=7, aug=8, sep=9, oct=10, nov=11, dec=12); REF = 10
H = re.compile(r'(\d{1,2})[:h.](\d{2})\s*(?:-|–|—|to|à)\s*(\d{1,2})[:h.](\d{2})(\+)?'); H1 = re.compile(r'(\d{1,2}):(\d{2})\+'); JR = r'(?:mo|tu|we|th|fr|sa|su|ph|sh)'
SEL = re.compile(rf'^\s*({JR}(?:\[[^\]]*\])?(?:\s*[-,]\s*{JR}(?:\[[^\]]*\])?)*)(?![a-z\[])', re.I)
def jours(s):
    """« Mo-We,Fr » -> {0, 1, 2, 4} ; « Su[1] » (un dimanche par mois) et les jours fériés ne comptent pas"""
    out = set()
    for p in s.lower().replace(' ', '').split(','):
        if '[' in p: continue
        m = re.fullmatch(r'(mo|tu|we|th|fr|sa|su)(?:-(mo|tu|we|th|fr|sa|su))?', p)
        if not m: continue
        a = J[m[1]]; b = J[m[2]] if m[2] else a; out |= {(a + k) % 7 for k in range((b - a) % 7 + 1)}
    return out
MR = r'(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?'; JM = r'(?:\s+\d{1,2}(?![\d:]))?'; UN = rf'(?:\d{{4}}\s+)?{MR}{JM}(?:\s*-\s*(?:\d{{4}}\s+)?(?:{MR}{JM}|\d{{1,2}}(?![\d:])))?'
SAISON = re.compile(rf'^\s*({UN}(?:\s*,\s*{UN})*)\s*:?\s*(.*)$', re.I)
def saison(r):
    """la règle vaut-elle à la mi-octobre ? -> (oui / non / None si pas de mois, reste du texte)"""
    m = SAISON.match(r)
    if not m: return None, r
    ok = False
    for q in m[1].split(','):
        M = [MOIS[v.lower()] for v in re.findall(r'(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)', q, re.I)]
        if M: a, b = M[0], M[-1]; ok |= a <= REF <= b if a <= b else (REF >= a or REF <= b)
    return ok, m[2]
def plages(s):
    L = []
    for a, b, c, d, plus in H.findall(s):
        o, f = int(a) * 60 + int(b), int(c) * 60 + int(d)
        if o > 1440 or f > 2880 or int(b) > 59 or int(d) > 59: continue
        if f <= o: f += 1440
        if plus: f = min(f + 60, 1800)
        L.append((o, f))
    for a, b in H1.findall(H.sub(' ', s)): o = int(a) * 60 + int(b); L.append((o, 1560 if o >= 960 else 1200 if o >= 660 else 1140))
    return L
def lit(t):
    if not t: return None
    s = t.replace('–', '-').replace('—', '-').strip(); s = re.sub(r'"[^"]*"', '', s); s = s.split('||')[0]
    if re.fullmatch(r'\s*24\s*/\s*7\s*(open)?\s*;?\s*(PH.*)?', s, re.I): return [[0, 1440]] * 7
    s = re.sub(r'\b(sunrise|sunset|dawn|dusk)\b', lambda m: dict(sunrise='07:30', sunset='19:00', dawn='07:00', dusk='19:30')[m[1].lower()], s, flags=re.I); S = [None] * 7; vu = False; regles = []
    for r in s.split(';'):                                    # « Mo-Fr 9:00-12:00, Sa 10:00-14:00 » : une virgule suivie d'un jour ajoute une règle
        M = [m.start() for m in re.finditer(rf',\s*(?={JR}\b[^,;]*?\d{{1,2}}[:h])', r, re.I)]; c = 0; prem = True
        for p in M + [len(r)]:
            m = r[c:p].strip(' ,')
            if m and not (regles and re.fullmatch(rf'{JR}(\s*-\s*{JR})?', m, re.I)): regles.append((m, not prem))
            elif m: regles.append((m, not prem))
            prem = False; c = p + 1
    # « Mo, Tu, We 9:00 » a pu être coupé : on recolle un sélecteur seul au suivant
    R = []; att = ''
    for m, plus in regles:
        if re.fullmatch(rf'{JR}(\[[^\]]*\])?(\s*[-,]\s*{JR}(\[[^\]]*\])?)*', m, re.I): att += m + ','; continue
        R.append((att + m, plus)); att = ''
    for r, plus in R:
        ok, r = saison(r)
        if ok is False: continue
        r = re.sub(r'\b(week|easter)\b[^:]*?(?=(mo|tu|we|th|fr|sa|su|\d{1,2}:))', '', r, flags=re.I).strip(); m = SEL.match(r); D = jours(m[1]) if m else set(range(7)); reste = r[m.end():] if m else r
        if m and not D: continue                               # jours fériés, vacances, premier dimanche
        P = plages(reste); ferme = bool(re.search(r'\b(off|closed|ferm)', reste, re.I))
        if not P and not ferme: 
            if re.search(r'24\s*/\s*7|\bopen\b', reste): P = [(0, 1440)]
            else: continue
        vu = True
        for d in D: S[d] = [] if ferme else sorted(set((S[d] or []) + P)) if plus and S[d] else sorted(P)
    if not vu or not any(S): return None
    out = []
    for q in S:
        q = [list(p) for p in q or []]; f = []
        for a, b in q:
            if f and a <= f[-1][1] + 5: f[-1][1] = max(f[-1][1], b)
            else: f.append([a, b])
        out.append([v for p in f for v in p] or 0)
    return out
def osm(S):
    """les sept listes, remises au propre en syntaxe d'OpenStreetMap : « Mo-Fr 09:00-19:00; Sa 10:00-18:00 » (jours absents = fermé)"""
    N = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']; h = lambda v: f'{v // 60 % 24:02d}:{v % 60:02d}'; g = {}
    if all(q and tuple(q) == (0, 1440) for q in S): return '24/7'
    for k, q in enumerate(S):
        if q: g.setdefault(tuple(q), []).append(k)
    out = []
    for q, K in g.items():
        P = []
        for k in K:
            if P and k == P[-1][1] + 1: P[-1][1] = k
            else: P.append([k, k])
        out.append(','.join(N[a] if a == b else N[a] + ('-' if b > a + 1 else ',') + N[b] for a, b in P) + ' ' + ','.join(f"{h(q[i])}-{'24:00' if q[i + 1] == 1440 else h(q[i + 1])}" for i in range(0, len(q), 2)))
    return '; '.join(out)
def court(S):
    """texte pour un lecteur : « lu-ve 9:00-19:00 · sa 10:00-18:00 »"""
    N = ['lu', 'ma', 'me', 'je', 've', 'sa', 'di']; h = lambda v: f'{v // 60 % 24}:{v % 60:02d}'; g = []
    for k, q in enumerate(S):
        if g and g[-1][2] == q: g[-1][1] = k
        else: g.append([k, k, q])
    return ' · '.join((N[a] if a == b else N[a] + '-' + N[b]) + ' ' + (', '.join(f'{h(q[i])}-{h(q[i + 1])}' for i in range(0, len(q), 2)) if q else 'fermé') for a, b, q in g)
if __name__ == '__main__':
    E = {'Mo-Fr 09:00-12:30,14:00-19:00; Sa 10:00-18:00': 'lu-ve 9:00-12:30, 14:00-19:00 · sa 10:00-18:00 · di fermé', 'Mo 15:00-19:00; Tu-Sa 09:30-12:30, 15:00-19:00; Su 09:30-12:30': 'lu 15:00-19:00 · ma-sa 9:30-12:30, 15:00-19:00 · di 9:30-12:30', '24/7': 'lu-di 0:00-0:00', 'Tu-Sa 19:00-02:00; PH off': 'lu fermé · ma-sa 19:00-2:00 · di fermé',
         'Mo-Fr 10:00-12:00, Sa 10:00-14:00': 'lu-ve 10:00-12:00 · sa 10:00-14:00 · di fermé', 'Mo-Su,PH 10:00-22:00; We off': 'lu-ma 10:00-22:00 · me fermé · je-di 10:00-22:00', 'Apr-Sep 08:00-20:00; Oct-Mar 09:00-18:00': 'lu-di 9:00-18:00', 'Mo, Tu, Th 09:00-12:00': 'lu-ma 9:00-12:00 · me fermé · je 9:00-12:00 · ve-di fermé', 'Mo-Sa 10:00-19:00; Su[1] 11:00-18:00': 'lu-sa 10:00-19:00 · di fermé',
         'Mo-Fr 12:00-14:00,19:00+; Sa 19:00+': 'lu-ve 12:00-14:00, 19:00-2:00 · sa 19:00-2:00 · di fermé', 'We-Su 12:00-14:00; Mo-Su 19:00-22:00': None}
    for t, v in E.items(): r = lit(t); r = r and court(r); print('bon ' if r == v or v is None else 'FAUX', t, '->', r)
    import pickle; L = pickle.load(open('/home/claude/raw/eq_devantures/lieux.pkl', 'rb')); T = [q['horaires'] for q in L if q['horaires']]; ko = [t for t in T if lit(t) is None]; print(len(T), 'horaires,', len(ko), 'illisibles :', collections.Counter(ko).most_common(40))
