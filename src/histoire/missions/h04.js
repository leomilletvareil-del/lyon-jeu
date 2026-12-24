// h04 « L'accordeuse » — tant que Fine travaille, on l'oublie. Dès que le piano se tait, tout le salon écoute.
import { aide } from '../recit.js';
import { toile } from '../accessoires.js';
import { accorde } from '../epreuves.js';

export default {
  id: 'h04', ossature: 'infiltration musicale', titre: 'L’accordeuse', icone: 'P', de: 'hortense', genre: 'histoire', une: true, apres: ['h03'], depart: 'aubepin', desc: 'Fine. Un dimanche chez les Aubépin, à Ainay. Un grand queue muet depuis neuf ans, vingt invités, et un registre dans une pièce fermée.',
  *recit(m) {
    const h = aide(m, 'h04'), J = m.P.J, H = (p) => 'hotel_aubepin:' + p; yield* h.devient('fine', { texte: 'Dimanche 8 novembre, 15 h', lieu: 'aubepin', heure: 15, ambiance: 'apresmidi' }); m.decor({ foule: 0.15 }); h.range(); h.huisClos();
    const edmond = h.acteur('edmond', h.pres('aubepin', 1.4)); yield* h.scene('arrivee', { plans: { 0: { cadre: 'duo', sur: edmond, avec: h.moi() }, 3: { cadre: 'face', sur: edmond, avec: h.moi() } } }); yield* h.entre('hotel_aubepin', 'Entre chez les Aubépin'); edmond.place?.(...xz(h.pt(H('couloir'))));

    // le salon
    const hortense = h.acteur('hortense', H('fauteuil_1')); try { hortense.posture = 'assis'; } catch { /* corps simple */ } const inv = [...h.figurants(5, H('canape'), { rayon: 2, avatar: 'business-male-06 business-female-02 business-male-07', habits: {} }), ...h.figurants(4, H('cheminee'), { rayon: 1.9, avatar: 'business-male-02 business-female-01 business-male-05', habits: {} }), ...h.figurants(3, H('fenetre'), { rayon: 1.6, avatar: 'female-adult-13 business-male-07', habits: {} })]; inv.forEach((a, i) => a.joue?.(['ecoute', 'boit', 'parle2', 'attente2'][i % 4], { boucle: true }));
    yield* h.marche(hortense, 'Va saluer la maîtresse de maison', { rayon: 2.6 }); yield* h.scene('salon', { plans: { 0: { cadre: 'face', sur: hortense, avec: h.moi() }, 3: { cadre: 'duo', sur: hortense, avec: h.moi() }, 5: { cadre: 'face', sur: hortense, avec: h.moi(), dist: 1.2 } } });

    // premières cordes : le piano couvre tout
    yield* h.agit(H('piano'), 'Ouvrir le piano', { ligne: 'Installe-toi au piano' }); yield* h.epreuve(() => accorde(m.jeu, { cordes: 2, titre: 'Le grand queue' })); h.un('travail'); const mr = h.acteur('passant', h.pres(hortense, 1.3, 0.4), { nom: 'Un monsieur', role: 'Un monsieur', avatar: 'business-male-05', habits: { manteau: 1 } }); yield* h.scene('supplique', { plans: { 0: { cadre: 'duo', sur: mr, avec: hortense }, 3: { cadre: 'face', sur: hortense, avec: mr, dist: 1.1 }, 4: { cadre: 'face', sur: mr, avec: hortense, dist: 1.5 } } }); mr.va?.(...xz(h.pt(H('couloir')))); yield* h.point('piano');

    // le silence : trente secondes, pas plus ; revenir tendre une corde remet tout le monde à ses affaires
    let sil = 1, travaille = 0, seuil = 0, k = 1; const fond = h.fond('invites', { ecart: 5, r: 16 }); m.jeu.bus.emet('piano', { x: h.pt(H('piano')).x, z: h.pt(H('piano')).z, accorde: true });
    const corde = { z: h.pt(H('piano')), action: () => { travaille = 2.4; h.moi().joue('parle2', { duree: 2.2 }); m.jeu.bus.emet('corde', { frappe: true }); import('../notes.js').then((n) => n.frappe(220 * [1, 1.26, 1.5][k++ % 3], { duree: 3 })); h.un('travail', { repos: 6 }); } }; if (!m.rapide) { const p = m.jeu.invites.point({ x: corde.z.x, z: corde.z.z, r: 1.9, priorite: 2, texte: 'Tendre une corde', si: () => sil < 0.9 && !travaille, action: corde.action }); m.defait.push(() => p.retire()); corde.fin = () => p.retire(); }
    const garde = h.chaque((dt) => { if (m.jeu.sceneActive || m.jeu.figeUi) return; if (travaille > 0) { travaille = Math.max(0, travaille - dt); sil = Math.min(1, sil + dt * 0.6); seuil = 0; } else sil -= (dt / 32) * (m.ecoute ? 0.35 : 1); m.jauge('silence', { valeur: sil, texte: sil < 0.3 ? 'On n’entend plus le piano' : 'Le piano', couleur: sil < 0.3 ? 'var(--rouge)' : '' }); const q = sil < 0.22 ? 2 : sil < 0.5 ? 1 : 0; if (q > seuil) { seuil = q; h.un('silence', { urgent: false }); } if (sil <= 0) h.rate('echec_silence'); });
    m.epreuveEssai = () => { if (sil < 0.35 && !travaille && !m.jeu.figeUi) corde.action(); };                   // aide du pilote automatique des essais

    // le couloir, le cabinet, le registre
    const G = [h.acteur('portegant', H('office'), { nom: 'Un maître d’hôtel' })]; h.ronde(G[0], [H('office'), H('couloir'), H('bibliotheque')], { pause: 6 }); let excuses = 0; const D = h.discret({ gardes: [G[0], edmond], vue: 5.5, ouie: 2.6, assomme: false, dur: 0.8, vu: () => { if (excuses++ < 2) { h.un('rencontre'); D.niveau = 0; D.actif = true; D.fin = h.chaque((dt) => D.maj(dt)); } else h.rate('echec_bureau'); } }); if (!m.rapide) h.ronde(edmond, [H('couloir'), H('office')], { pause: 9 });
    m.ligne = 'Trouve le cabinet. Reviens tendre une corde avant le silence'; yield* h.agit(H('bureau'), 'Crocheter le secrétaire', { ligne: 'Au bout du couloir. Le piano ne doit pas se taire', r: 1.8 }); h.joue('bureau'); if (!(yield* m.epreuve('serrure', { niveau: 1, titre: 'Le secrétaire' }))) h.rate('echec_bureau');
    yield* h.point('registre'); h.moi().joue('photo', { duree: 1.6 }); m.jeu.son?.('photo'); { const P = h.repere(H('bureau'), 6.3, 1.6, 0), a = P(6.3, 2.5, 180, 0.785); toile(h, 'registre', a, { L: 0.62, H: 0.42, finesse: 1100, plat: true }); yield* h.scene('registre', { fixe: true, plans: { 0: { camera: h.vue(P(6.36, 2.16, 0, 1.4), P(6.4, 2.5, 0, 0.785), 30, P(6.42, 2.3, 0, 1.18)) }, 1: { cadre: 'face', sur: h.moi(), dist: 1.2 } } }); } h.save('coffre', 69);

    // derrière la cloison
    hortense.place?.(...xz(h.pres(H('bibliotheque'), 0.8))); edmond.libre = true; edmond.place?.(...xz(h.pres(H('bibliotheque'), 1.2, 0.8))); yield* h.agit(H('coffre'), 'Coller l’oreille à la cloison', { ligne: 'Des voix, derrière la cloison (X)', r: 2 }); m.ecoute = true; m.jeu.bus.emet('oreille', { actif: true }); yield* h.joue('cloison'); m.jeu.bus.emet('oreille', { actif: false }); m.ecoute = false; h.save('photo_bleu', true);

    // Foulques barre le couloir, Valfleury le débarre
    edmond.place?.(...xz(h.pt(H('office')))); const foulques = h.acteur('foulques', H('couloir')); D.arrete(); yield* h.marche(foulques, 'Retourne au salon', { rayon: 2.8 }); const val = h.acteur('valfleury', h.pres(H('couloir'), 2.6, Math.atan2(foulques.x - J.x, foulques.z - J.z) - (h.pt(H('couloir')).cap || 0))); yield* h.scene('foulques', { plans: { 0: { cadre: 'duo', sur: foulques, avec: h.moi() }, 5: { cadre: 'large', sur: val, avec: foulques, dist: 4 }, 7: { cadre: 'duo', sur: val, avec: h.moi() }, 10: { cadre: 'face', sur: val, avec: h.moi(), dist: 1.2 } } }); foulques.va?.(...xz(h.pt(H('office'))));
    corde.fin?.(); yield* h.agit(H('piano'), 'Dernière corde', { ligne: 'Finis ton travail' }); garde(); m.jauge('silence', null); fond.arrete(); yield* h.epreuve(() => accorde(m.jeu, { cordes: 1, titre: 'La dernière corde', f: 220 })); m.jeu.bus.emet('piano', { joue: true, juste: true });

    // Edmond a compté les pas
    m.epreuveEssai = null; yield* h.sort(); edmond.libre = false; yield* h.ellipse('Dix-huit heures', { lieu: 'aubepin', heure: 18, ambiance: 'heuredoree', fn: () => edmond.place?.(...xz(h.pres('aubepin', 1.5))) }); yield* h.scene('sortie', { plans: { 0: { cadre: 'duo', sur: edmond, avec: h.moi() }, 2: { cadre: 'face', sur: edmond, avec: h.moi(), dist: 1.2 } } }); h.apres('apres_zef', 25); void J; return h.fin(1500);
  },
};
const xz = (p) => [p.x, p.z, p.cap, p.y];
