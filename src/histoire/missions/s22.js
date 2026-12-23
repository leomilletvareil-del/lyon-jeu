// s22 « L'examen » — Zef repasse le permis de Paulo : cinq minutes de conduite parfaite, feux compris, avec une berline pleine de fusils derrière. Respecter le code, c'est la seule façon de s'en sortir.
import { aide } from '../recit.js';
import { equipe } from '../../armes/catalogue.js';
const xz = (p) => [p.x, p.z, p.cap, p.y], ETAPES = ['celestins', 'bellecour_ouest', 'gourju', 'quai_antoine', 'pecherie'];

export default {
  id: 's22', ossature: 'conduite parfaite sous les balles', titre: 'L’examen', icone: 'C', de: 'paulo', genre: 'annexe', une: true, apres: ['h12'], personnage: 'zef', depart: 'garage_paulo', desc: 'Paulo est le meilleur pilote de Lyon. Il n’a plus le permis depuis 2011. Il a une moustache de rechange.',
  *recit(m) {
    const h = aide(m, 's22'), J = m.P.J, j = m.jeu; yield* h.devient('zef', { texte: 'Neuf heures, rue de Crimée', lieu: 'garage_paulo', heure: 9, ambiance: 'matin' }); h.range(); const pa = h.acteur('paulo', h.pres('garage_paulo', 1.5, 0.3)); yield* h.scene('garage', { plans: { 0: { cadre: 'duo', sur: pa, avec: h.moi() }, 8: { cadre: 'face', sur: pa, avec: h.moi(), dist: 1.2 } } });
    yield* h.ellipse('Dix heures, devant l’auto-école', { lieu: 'chantier', heure: 10 }); pa.retire?.(); const au = h.voiture('chantier@auto', { modele: ['citadine', 'compacte'], couleur: '#f2f2ee' }), ex = h.acteur('passant', h.pres(au, 1.8), { nom: 'L’examinateur', role: 'L’examinateur', avatar: 'business-male-07' }); ex.monte?.(au, 'passager', { vite: true }); yield* m.vole(au, { texte: 'Installe-toi. Ceinture, rétroviseurs' }); yield* h.point('depart', () => { j.joueur.attache?.(au); ex.monte?.(au, 'passager', { vite: true }); }); yield* h.scene('depart', { camera: h.cabine(au) });

    // vingt points, comme tout le monde
    let points = 20, tV = 0, tT = 0, repos = 3, dit = 0; const F = new Map(), faute = (n, b) => { if (repos > 0 || j.faux || m.P.muet) return; repos = 3.4; points -= n; h.un(b, { urgent: false }); if (points <= 0) h.rate('echec_permis'); };
    const code = h.chaque((dt) => {
      if (m.rapide || J.pied || j.sceneActive) return; repos -= dt; const v = Math.abs(J.v) * 3.6, q = j.W.reseau.proche(J.x, J.z, 9, (e) => !e.b), e = q?.e, lim = e && e.t <= 4 ? 50 : 30; tV = v > lim + 7 ? tV + dt : 0; if (tV > 1.1) { tV = 0; faute(2, 'faute_vitesse'); } if ((m.choc || 0) > 2.4) faute(4, 'faute_choc'); tT = e && q.d > (e.width || 6) / 2 + 1.4 && e.t <= 6 ? tT + dt : 0; if (tT > 0.7) { tT = 0; faute(3, 'faute_trottoir'); }
      if (e?.sigs?.length) for (const f of e.sigs) { const av = F.get(f), a = q.s - f.s, s = f.sens || 1; F.set(f, a); if (av !== undefined && Math.abs(av) < 6 && av * s < 0 && a * s >= 0 && v > 4 && j.circulation.etatFeu?.(f.phase) === 'rouge') faute(5, 'faute_feu'); }
      m.jauge('permis', { valeur: points / 20, texte: `${Math.max(0, points)} points sur 20`, couleur: points < 8 ? 'var(--rouge)' : '#7fae7f' }); m.extra = `${Math.round(v)} km/h, limite ${lim}`; if (au.etat === 'epave' || au.vie < 12) h.rate('echec_voiture');
    });
    // les Soyeux, eux, sont pressés
    let B = null; const viennent = () => { if (m.rapide) return; const p = m.accroche(J.x - Math.sin(J.cap) * 45, J.z - Math.cos(J.cap) * 45), v = m.vehicule({ route: false, modele: 'berline', couleur: '#121317', x: p.x, z: p.z, cap: J.cap }), A = ['conducteur', 'passager'].map((s) => { const a = h.acteur('portegant', p, { mortel: true, camp: 'soyeux' }); a.monte?.(v, s, { vite: true }); return a; }); j.vehicules.dirige?.(v, { suit: J, distance: 8, vitesse: 15, style: 'presse' }); B = { v, A, t: 4 }; };
    const tirs = h.chaque((dt) => { if (!B || m.rapide || j.sceneActive) return; const d = Math.hypot(B.v.x - J.x, B.v.z - J.z); if (d > 120) { const p = m.accroche(J.x - Math.sin(J.cap) * 50, J.z - Math.cos(J.cap) * 50); Object.assign(B.v, { x: p.x, z: p.z, cap: J.cap }); } if ((B.t -= dt) <= 0 && d < 34) { B.t = 3.2 + m.hasard() * 2.6; const A = j.armes, a = B.A[1], dx = J.x - B.v.x, dz = J.z - B.v.z, l = Math.hypot(dx, dz) || 1; try { A?.feu?.(equipe('revolver'), { x: B.v.x + dx / l * 2.6, y: (B.v.y || J.y || 0) + 1.3, z: B.v.z + dz / l * 2.6 }, { x: dx / l, y: -0.02, z: dz / l }, 0.05, { de: a.entite }); } catch { /* sans armes */ } if (au.vie < 55) au.vie = Math.max(au.vie, 40); } });
    const cri = h.fond('portegant_cri', { ecart: 11, r: 60 });
    for (const [i, L] of ETAPES.entries()) {
      if (i === 1) { viennent(); h.cause('route_un', { apres: 2.5, ecart: 1.1 }); } if (i === 3) h.cause('route_deux', { apres: 2, ecart: 1.3 }); yield* m.va(h.pt(L + '@auto'), { rayon: 11, texte: ['Prenez la première à droite. Respectez tout', 'Continuez. Tout droit, sans vous presser', 'Contournez la place', 'Longez la Saône', 'Au bout du quai'][i] }); if (i === 1 || i === 3) yield* h.finit(h.bavarde, 4); yield* h.point('etape_' + i, () => { j.joueur.attache?.(au); ex.monte?.(au, 'passager', { vite: true }); }); dit++;
      if (i === 3 && B) { const v = B.v; cri.arrete(); j.vehicules.dirige?.(v, { stop: true }); const po = m.vehicule({ route: false, modele: 'police', x: v.x - Math.sin(v.cap) * 7, z: v.z - Math.cos(v.cap) * 7, cap: v.cap }), mo = h.acteur('mouton', h.pres(v, 1.9, Math.PI / 2)); void po; j.son?.('sirene'); yield* h.scene('grille', { vers: B.A[0], plans: { 0: { cadre: 'large', sur: mo, dist: 6 } } }); B = null; }
    } tirs(); cri.arrete(); void dit;

    // entre deux voitures
    const P = h.pt('pecherie@auto'), s = Math.sin(P.cap), c = Math.cos(P.cap); if (!m.rapide) for (const k of [5.6, -5.6]) h.voiture([P.x + s * k, P.z + c * k, P.cap], { modele: k > 0 ? 'berline' : 'break' }); yield* h.un('creneau'); let ok = 0; m.P.but(P, { rayon: 3, arret: true }); m.ligne = 'Gare-toi dans la place, bien droit'; m.epreuveEssai = () => { ok = 9; };
    while (!m.rapide && !j.faux && ok < 0.8) { const d = Math.hypot(J.x - P.x, J.z - P.z), a = Math.abs(Math.atan2(Math.sin(J.cap - P.cap), Math.cos(J.cap - P.cap))); ok = d < 2.1 && Math.min(a, Math.PI - a) < 0.24 && Math.abs(J.v) < 0.6 ? ok + m.dt : 0; m.extra = d < 9 ? (Math.min(a, Math.PI - a) < 0.24 ? 'Droit' : 'De travers') : ''; yield; } m.epreuveEssai = null; m.P.but(null); code(); m.extra = ''; m.jauge('permis', null);
    yield* h.point('gare', () => j.joueur.attache?.(au)); yield* h.scene('fin', { camera: h.cabine(au) }); ex.descend?.();
    yield* h.ellipse('Rue de Crimée', { lieu: 'garage_paulo', heure: 11.5 }); const p2 = h.acteur('paulo', h.pres('garage_paulo', 1.4, 0.2)); yield* h.scene('paulo_fin', { vers: p2, plans: { 0: { cadre: 'face', sur: p2, avec: h.moi(), dist: 1.2 } } }); h.save('permis_paulo', points); return h.fin(1500);
  },
};
void xz;
