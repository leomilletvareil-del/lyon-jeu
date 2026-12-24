"""Petit kit pour les machines gratuites de GitHub : façades, bords des vraies fenêtres, commerces attendus, panoramas utiles (positions seulement), réseaux de lecture. Aucune photo : chaque machine demande les siennes à Panoramax.
  python3 tools/devantures/ferme_kit.py <nom> [centre | tout | I,J …]      -> raw/eq_devantures/ferme/kit/kit.tar.gz et tools/ferme/commande_devantures.json"""
import tarfile, glob, re, time, io
from recale import *
from poses import index, PA, choisit
from corrige_tuiles import affectation
import tuiles as tu
KIT = EQ + 'ferme/kit/'; CENTRE = [(2, 4), (2, 3), (1, 3), (1, 4), (2, 2), (1, 2), (2, 1), (1, 1), (3, 3), (3, 4), (3, 2), (2, 5), (1, 5), (3, 1), (0, 3), (0, 2), (4, 3), (4, 4), (2, 0), (1, 0), (3, 5), (0, 4), (3, 0), (4, 2), (0, 1), (4, 1), (2, 6), (1, 6), (3, 6), (4, 5)]
def pose_p(p, o): os.makedirs(os.path.dirname(p), exist_ok=True); pickle.dump(o, open(p + '.tmp', 'wb'), protocol=4); os.replace(p + '.tmp', p)
def kit(nom, S):
    t0 = time.time(); prets = {tuple(map(int, re.match(r'.*s_(-?\d+)_(-?\d+)\.pk$', q).groups())) for q in glob.glob(tu.FAC + 's_*.pk')}; S = [s for s in S if s in prets]; V = sorted({(i + a, j + b) for i, j in S for a in (-1, 0, 1) for b in (-1, 0, 1)}); f = io.BytesIO(); z = tarfile.open(KIT + 'kit.tar.gz.tmp', 'w:gz', compresslevel=4) if not os.makedirs(KIT, exist_ok=True) else None; met = lambda n, b: (lambda t: (setattr(t, 'size', len(b)), z.addfile(t, io.BytesIO(b))))(tarfile.TarInfo('eq_devantures/' + n))
    for i, j in V:
        fi = fiche(i, j)
        if not fi: continue
        met(f'fac/s_{i}_{j}.pkl', pickle.dumps(fi, protocol=4)); p = f'{EQ}ferme/ref/s_{i}_{j}.pkl'; q = f'{tu.FAC}s_{i}_{j}.pk'
        if os.path.exists(q) and not (os.path.exists(p) and os.path.getmtime(p) > os.path.getmtime(q)): pose_p(p, fenetres_seules(i, j))
        if os.path.exists(p): met(f'ref/s_{i}_{j}.pkl', open(p, 'rb').read())
        if (i, j) in S: met(f'aff/s_{i}_{j}.json', json.dumps(affectation(i, j)).encode()); os.path.exists(f'{EQ}ferme/lots/s_{i}_{j}.json') and met(f'lots/s_{i}_{j}.json', open(f'{EQ}ferme/lots/s_{i}_{j}.json', 'rb').read())
    P = index(); m = np.zeros(len(P['x']), bool)
    for i, j in S: x0, z0 = TX0 + i * COTE, TZ0 + j * COTE; m |= (P['x'] > x0 - 90) & (P['x'] < x0 + COTE + 90) & (P['z'] > z0 - 90) & (P['z'] < z0 + COTE + 90)
    b = io.BytesIO(); np.savez_compressed(b, **{k: P[k][m] for k in ('id', 'x', 'z', 't', 'cap', 'dens', 'seq')}); met('pano/choix.npz', b.getvalue())
    met('arbres.npz', open(EQ + 'arbres.npz', 'rb').read())
    from corrige_tuiles import registre; ids = {o['id'] for q in S for v in affectation(*q)['facades'].values() for o in v}; met('noms.json', json.dumps({i: r['nom'] for i, r in registre().items() if i in ids and r.get('nom')}, ensure_ascii=False).encode())
    for n in ('yolox_s.onnx', 'latin_rec.onnx', 'latin_dict.txt'): met('outils/' + n, open(EQ + 'outils/' + n, 'rb').read())
    met('outils/det.onnx', open(EQ + 'outils/roue/rapidocr_onnxruntime/models/ch_PP-OCRv3_det_infer.onnx', 'rb').read()); met('outils/cmp3.onnx', open(RAW + 'eq_photo/modeles/cmp3.onnx', 'rb').read()); z.close(); os.replace(KIT + 'kit.tar.gz.tmp', KIT + 'kit.tar.gz'); lots, poids = [], {}
    for s in S: poids[s] = sum(len(v) for v in affectation(*s)['facades'].values())
    for s in sorted(S, key=lambda s: -poids[s]):                  # une machine : au plus 260 commerces environ, secteurs voisins de préférence
        L = next((l for l in lots if sum(poids[q] for q in l) + poids[s] < 260 and min(abs(q[0] - s[0]) + abs(q[1] - s[1]) for q in l) < 4 and len(l) < 6), None)
        if L is None: lots.append([s])
        else: L.append(s)
    json.dump(dict(nom=nom, lots=[dict(n=k, secteurs=[f'{i},{j}' for i, j in l]) for k, l in enumerate(lots)]), open(R + '/tools/ferme/commande_devantures.json', 'w')); print(len(S), 'secteurs,', sum(poids.values()), 'commerces,', len(lots), 'machines,', int(m.sum()), 'panoramas connus ; kit', round(os.path.getsize(KIT + 'kit.tar.gz') / 1e6, 1), 'Mo', round(time.time() - t0), 's')
def ses_lots(i, j):
    """JSON des lots du secteur (refait si les façades ou le registre ont changé)"""
    p = f'{EQ}ferme/lots/s_{i}_{j}.json'; q = f'{tu.FAC}s_{i}_{j}.pk'
    if not (os.path.exists(p) and os.path.getmtime(p) > max(os.path.getmtime(q), os.path.getmtime(EQ + 'registre.pkl'))):
        from habille import lots_du_jeu
        im, TE, OU = lots_du_jeu(i, j); os.makedirs(EQ + 'ferme/lots', exist_ok=True); json.dump(dict(im=im, TE=TE, OU=OU), open(p + '.tmp', 'w'), ensure_ascii=False); os.replace(p + '.tmp', p); affectation.cache_clear(); fiche.cache_clear()
    return open(p, 'rb').read()
def _lots(s): ses_lots(*s)
def une(s):
    """tout ce qu'il faut garder prêt pour un secteur (rien à refaire si c'est à jour)"""
    i, j = s; t = time.time(); fi = fiche(i, j); p = f'{EQ}ferme/ref/s_{i}_{j}.pkl'; q = f'{tu.FAC}s_{i}_{j}.pk'
    if os.path.exists(q) and not (os.path.exists(p) and os.path.getmtime(p) > os.path.getmtime(q)): pose_p(p, fenetres_seules(i, j))
    n = sum(len(v) for v in affectation(i, j)['facades'].values()); fiche.cache_clear(); affectation.cache_clear(); return s, len(fi), n, round(time.time() - t, 1)
def ordre():
    """secteurs prêts, les plus commerçants d'abord"""
    import collections; from corrige_tuiles import registre
    C = collections.Counter((int((r['x'] - TX0) // COTE), int((r['z'] - TZ0) // COTE)) for r in registre().values() if r.get('rang', 9) < 3 and r['etat'] == 'ouvert'); P = {tuple(map(int, re.match(r'.*s_(-?\d+)_(-?\d+)\.pk$', q).groups())) for q in glob.glob(tu.FAC + 's_*.pk')}; return [(s, C[s]) for s in sorted(P, key=lambda s: -C[s])]
if __name__ == '__main__':
    if sys.argv[1] == 'lots':                                      # lots du jeu, teintes et fenêtres de chaque secteur, pour mettre en forme les pages sur la ferme
        from ensemble import carte
        O = [s for s, n in ordre() if n >= 3]
        for k in range(0, len(O), 12): carte(_lots, O[k:k + 12], 1); print(k + 12, '/', len(O), flush=True)
        print('lots prêts'); sys.exit()
    if sys.argv[1] == 'caches':                                    # à lancer d'avance : 2 à 4 s de calcul par secteur
        from ensemble import carte
        O = ordre(); print(len(O), 'secteurs,', sum(n for _, n in O), 'commerces ; les premiers :', O[:12], flush=True)
        if len(sys.argv) > 2: V = {(i + a, j + b) for i, j in map(tuple, json.load(open(sys.argv[2]))) for a in (-1, 0, 1) for b in (-1, 0, 1)}; O = [(s, max(n, 1)) for s, n in O if s in V]
        for k in range(0, len(O), 8): print([r for r in carte(une, [s for s, n in O[k:k + 8] if n], 1)], flush=True)
        sys.exit()
    a = sys.argv[1:]; S = [tuple(map(int, q.split(','))) for q in a[1:] if re.fullmatch(r'-?\d+,-?\d+', q)]
    if 'centre' in a: S = CENTRE
    if a[-1].endswith('.json'): S = [tuple(q) for q in json.load(open(a[-1]))]
    if 'tout' in a: S = [s for s, n in ordre() if n >= 3]
    kit(a[0], S)
