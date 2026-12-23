// h01 « Deux fois la même fiche » — Zef conduit son père au cimetière, en retard, dans une camionnette. Il y a deux familles.
import { aide } from '../recit.js';
export const GISELE = { modele: 'utilitaire', couleur: '#e9e6dc' };

export default {
  id: 'h01', ossature: 'conduite très douce', titre: 'Deux fois la même fiche', icone: 'T', de: 'mado', genre: 'histoire', une: true, apres: ['h00'], personnage: 'zef', depart: 'garage_paulo', desc: 'Un enterrement à dix heures, à Saint-Just. Le corbillard est en panne. Il reste une camionnette.',
  *recit(m) {
    const h = aide(m, 'h01'), J = m.P.J; if (m.jeu.personnages?.courant?.cle !== 'zef' || m.P.save.done.h00 === undefined) yield* h.devient('zef', { texte: 'Vendredi 6 novembre, 9 h 40' }); m.decor({ heure: 9.66, ambiance: 'pluie', foule: 0.4 });
    if (h.d('garage_paulo') > 60) yield* h.ellipse('Vendredi 6 novembre, 9 h 40', { lieu: 'garage_paulo', heure: 9.66, ambiance: 'pluie' });

    // le corbillard ne démarrera pas
    const co = h.voiture('garage_paulo@auto', { modele: ['corbillard', 'break'], couleur: '#101114' }), P = h.pt('garage_paulo@auto'), s = Math.sin(P.cap), c = Math.cos(P.cap), gi = h.voiture([P.x - s * 8.5, P.z - c * 8.5, P.cap], GISELE); co.verrou = true; const paulo = h.acteur('paulo', [co.x + s * 3 - c * 0.9, co.z + c * 3 + s * 0.9, P.cap + Math.PI]);
    h.figurants(2, 'garage_paulo', { rayon: 3.4, avatar: 'business-male-05 business-male-06' }); yield* h.scene('garage', { plans: { 0: { cadre: 'large', sur: paulo, avec: h.moi(), dist: 5.5 }, 4: { cadre: 'face', sur: paulo, avec: h.moi(), dist: 1.5 }, 5: { cadre: 'face', sur: h.moi(), avec: gi } } });
    yield* m.vole(gi, { texte: 'Prends Gisèle, la camionnette blanche' }); h.joue('depart'); yield* h.point('gisele', () => m.jeu.joueur.attache?.(gi));

    // traverser la ville sans le secouer
    let calme = 1; const V = m.jeu.V; const secousse = h.chaque((dt) => {
      if (J.vehicule !== gi || m.jeu.sceneActive) return; const ch = m.choc > 1.6 ? (m.choc - 1) * 0.055 : 0, lat = Math.max(0, Math.abs(J.ayl || 0) - 5.2) * 0.012 * dt * 8, fr = Math.max(0, Math.abs(V.axl || 0) - 6) * 0.01 * dt * 8; const av = calme; calme = m.borne(calme - ch - lat - fr + 0.006 * dt, 0, 1);
      if (av - calme > 0.05 || (calme < 0.92 && (h.sec = (h.sec || 0) + av - calme) > 0.09)) { h.sec = 0; h.un('secousse', { repos: 5 }); } m.jauge('secousses', { valeur: calme, texte: 'Il est bien', couleur: calme < 0.35 ? 'var(--rouge)' : '' }); if (calme <= 0) h.rate('echec_secousse');
    });
    let vu = false; const bleu = h.chaque(() => { if (!vu && m.jeu.police?.etoiles > 0 && J.v < 2) { vu = true; m.jeu.loi?.calme(); h.joue('controle'); } });
    const fil = h.fil(function* () { yield* this.m.attend(9); yield* this.cause('trajet', { a: 3, apres: 0, ecart: 2 }); yield* this.m.attend(3); yield* this.tel('mado_un'); yield* this.m.attend(4); yield* this.cause('trajet', { de: 3, a: 6, apres: 0, ecart: 2 }); yield* this.tel('karim'); yield* this.m.attend(3); yield* this.cause('trajet', { de: 6, apres: 0, ecart: 1.4 }); yield* this.m.attend(2); yield* this.tel('mado_deux'); });
    m.chrono(Math.max(240, h.m.longueur(h.pt('saint_just@auto')) / 6 + 50), { texte: 'Dix heures', echec: h.texte('echec_retard') }); yield* h.trajet('saint_just', 'Conduis ton père à Saint-Just. Doucement', { fil, coupe: 60, titre: 'Dix heures moins une' }); m.chrono(null); secousse(); bleu(); m.jauge('secousses', null); fil.arrete?.();

    // le parvis : deux familles, trois mètres de pluie
    yield* h.point('parvis', () => m.jeu.joueur.attache?.(gi)); const Q = h.pt('saint_just'), v = [Math.sin(Q.cap), Math.cos(Q.cap)], pos = (a, b) => [Q.x + v[0] * a + v[1] * b, Q.z + v[1] * a - v[0] * b];
    const A = h.troupe({ mado: [...pos(-6, 4.5), Q.cap], helene: [...pos(-6, -4.5), Q.cap], fine: [...pos(1.2, -0.6), Q.cap], valfleury: [...pos(-9, 0), Q.cap], grandclement: [...pos(-11, -5), Q.cap] }); h.figurants(5, pos(-9, 6), { rayon: 2.6, qui: 'mutualiste' }); h.figurants(5, pos(-9, -6.5), { rayon: 2.6, avatar: 'business-male-06 business-male-07 business-female-02', habits: { manteau: 1, echarpe: 1, parapluie: 1 } });
    yield* m.va(h.pt('saint_just'), { pied: true, libre: true, rayon: 3.2, texte: 'Descends (E) et va vers les gens' }); A.fine.va?.(J.x + 1.3, J.z + 0.4, { face: J });
    yield* h.scene('parvis', { plans: { 0: { cadre: 'large', sur: A.fine, avec: h.moi(), dist: 8 }, 6: { cadre: 'face', sur: A.fine, avec: h.moi(), dist: 1.4 }, 10: { cadre: 'large', sur: A.mado, avec: h.moi(), dist: 5 }, 11: { cadre: 'large', sur: A.helene, avec: h.moi(), dist: 5 }, 15: { cadre: 'face', sur: A.fine, avec: h.moi(), dist: 1.2 } } });
    m.jeu.objets && !m.rapide && m.objets.push(m.jeu.objets.pose({ genre: 'colis', nom: 'couronne', x: gi.x + 1.6, z: gi.z + 1.2, halo: false, echelle: 0.6 })); yield* h.agit([gi.x + 1.9, gi.z + 1.5], 'Lire les rubans', { ligne: 'Il y a des couronnes contre la camionnette', r: 3 }); yield* h.joue('couronnes');
    yield* h.agit(A.valfleury, 'Écouter', { ligne: 'Quelqu’un va parler : rejoins les deux familles', r: 4 }); yield* h.scene('eloge', { plans: { 0: { cadre: 'large', sur: A.valfleury, dist: 9 }, 1: { cadre: 'face', sur: A.valfleury, dist: 2.2 }, 3: { cadre: 'dessus', sur: A.valfleury, dist: 10 } } });
    A.valfleury.va?.(J.x + 1.2, J.z + 1, { face: J }); A.fine.va?.(J.x - 1, J.z + 0.8, { face: J }); yield* h.scene('valfleury', { fin: { camera: { cadre: 'profil', sur: A.valfleury }, duree: 1.6 } }); A.grandclement.va?.(J.x + 1.4, J.z - 1, { face: J }); yield* h.scene('meres', { plans: { 0: { cadre: 'duo', sur: A.helene, avec: A.fine }, 2: { cadre: 'face', sur: A.grandclement, avec: h.moi() } } });

    // première conversation de voiture
    yield* h.point('notaire'); const fine = h.compagnon(A.fine); yield* m.vole(gi, { texte: 'Remonte dans Gisèle. Fine vient avec toi' }); m.decor({ heure: 11.1 });
    const voit = h.fil(function* () { yield* this.cause('route_notaire', { apres: 3, ecart: 0.7, avec: fine }); let t = 0; while (J.v > 1.2 && t < 14) { t += m.dt; yield; } yield* this.joue('feu'); }); yield* h.trajet('notaire', 'Conduis Fine chez la notaire, à Ainay', { fil: voit, coupe: 95, titre: 'Onze heures trente' });
    yield* h.marche('notaire', 'Entre dans l’étude, rue des Remparts-d’Ainay', { rayon: 3 }); fine.quitte?.(); fine.place?.(...Object.values(xz(h.pres('notaire', 1.6)))); yield* h.facade('etude', { porte: 'notaire', h: 5.4, recul: 10 }); yield* h.facade('succession', { porte: 'notaire', h: 5.4, recul: 7 });

    // le passif attend en bas
    const T = h.troupe({ edmond: h.pres('notaire', 2.6, 0.1), solene: h.pres('notaire', 2.9, 0.4), isere: h.pres('notaire', 2.9, -0.3), clarisse: h.pres('notaire', 3.2, 0.7) }); for (const k in T) T[k].regarde?.(J); yield* h.scene('quatre', { plans: { 0: { cadre: 'large', sur: T.edmond, avec: h.moi(), dist: 5 }, 3: { cadre: 'face', sur: T.isere, avec: h.moi(), dist: 1.4 }, 11: { cadre: 'duo', sur: T.edmond, avec: fine } } });
    for (const k in T) T[k].va?.(T[k].x + 14, T[k].z + 8); yield* h.scene('trottoir', { plans: { 0: { cadre: 'duo', sur: h.moi(), avec: fine } } }); fine.va?.(...Object.values(xz(h.pt('pont_bonaparte'))), { allure: 'marche' }); h.apres('apres_mado', 3); h.save('caution', 11200000);
    return h.fin(0);
  },
};
const xz = (p) => ({ x: p.x, z: p.z });
