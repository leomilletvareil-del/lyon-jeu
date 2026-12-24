// s25 « Le fil » — Zélie Brossard, 87 ans, n'est pas descendue du plateau depuis trente-cinq ans. Elle veut voir la mer. On l'emmène à la Confluence.
import { aide } from '../recit.js';
import { objet } from '../accessoires.js';
import { GISELE } from './h01.js';

export default {
  id: 's25', libres: ['rentre', 'rentre_trois'], loin: true, ossature: 'promenade, moment calme', titre: 'Le fil', icone: 'Z', de: 'zelie', genre: 'annexe', une: true, apres: ['h28'], personnage: 'zef', depart: 'zelie', desc: 'Zélie a mis son chapeau de paille, en décembre. Elle veut voir la mer. Il n’y a pas la mer. On l’y emmène.',
  *recit(m) {
    const h = aide(m, 's25'), J = m.P.J, j = m.jeu, essai = !!(m.P.muet || j.faux); if (h.d('zelie') > 60 || j.heure < 11 || j.heure > 16) yield* h.ellipse('Quatorze heures', { lieu: 'zelie', heure: 14, ambiance: 'apresmidi' }); h.range(); m.decor({ foule: 0.5, circulation: 0.5 });
    const ze = h.acteur('zelie', h.pres('zelie', 1.5, 0.1)), fi = h.acteur('fine', h.pres('zelie', 1.9, -0.8)), gi = h.voiture('zelie@auto', GISELE); yield* h.scene('demande', { plans: { 0: { cadre: 'face', sur: ze, avec: h.moi(), dist: 1.3 }, 1: { cadre: 'face', sur: h.moi(), avec: ze }, 2: { cadre: 'face', sur: ze, avec: h.moi() }, 3: { cadre: 'face', sur: fi, avec: h.moi() }, 4: { cadre: 'face', sur: ze, avec: fi, dist: 1.1 }, 5: { cadre: 'large', sur: h.moi(), avec: ze, dist: 5 } } });
    const monte = () => { ze.monte?.(gi, 'passager', { vite: true }); fi.monte?.(gi, 'arG', { vite: true }); }; yield* m.vole(gi, { texte: 'Elle a pris la place du milieu' }); monte(); h.huisClos(); yield* h.point('descente', () => { j.joueur.attache?.(gi); monte(); }); const casse = h.chaque(() => { if (gi.etat === 'epave' && !m.rapide) h.rate('echec_voiture'); });
    yield* h.trajet('pointe', 'Descends vers la Confluence', { cause: 'descente', apres: 3, ecart: 2.2, coupe: 60, titre: 'Quinze heures' });

    // la pointe : un fleuve de chaque côté, et devant il n'y en a plus qu'un
    ze.descend?.(); fi.descend?.(); const Q = h.pt('pointe'), P = h.degage({ x: Q.x, z: Q.z, cap: 0 }), eau = { x: P.x, z: P.z + 60 }; yield* h.scene('avant', { plans: { 0: { cadre: 'large', sur: ze, avec: h.moi(), dist: 6 } } }); const A = h.compagnon(ze, { d: 1.6 }), B = h.compagnon(fi, { d: 2 }); yield* h.marche({ x: P.x, z: P.z, cap: 0 }, 'Jusqu’au bout', { rayon: 2.4 }); A?.quitte?.(); B?.quitte?.(); yield* h.point('mer');
    h.pose(ze, { x: P.x, z: P.z, cap: 0 }); h.pose(J, { x: P.x - 0.95, z: P.z - 0.15, cap: 0.05 }); h.pose(fi, { x: P.x + 0.95, z: P.z - 0.1, cap: -0.05 }); for (const a of [ze, fi, h.moi()]) a.regarde?.(eau); const dos = { camera: h.vue({ x: P.x + 0.4, y: j.W.h(P.x, P.z) + 1.9, z: P.z - 5.5 }, { x: P.x, y: j.W.h(P.x, P.z) + 1.0, z: P.z + 20 }, 44) }, deFace = { camera: h.vue({ x: P.x + 0.3, y: j.W.h(P.x, P.z) + 1.35, z: P.z + 2.6 }, { x: P.x, y: j.W.h(P.x, P.z) + 1.3, z: P.z }, 44) };
    yield* h.scene('mer', { fixe: true, plans: { 0: { cadre: 'face', sur: ze, dist: 1.4 }, 1: { cadre: 'face', sur: h.moi(), avec: ze }, 2: dos, 3: { cadre: 'face', sur: fi, avec: ze }, 4: dos, 5: { cadre: 'face', sur: fi, avec: ze, dist: 1.2 }, 6: deFace, 7: { cadre: 'face', sur: h.moi(), avec: ze, dist: 1.2 }, 8: { cadre: 'face', sur: ze, dist: 1.2 } } });
    objet(h, 'bobine', { x: P.x + 0.2, z: P.z + 0.55, cap: 0.6 }); yield* h.scene('fil', { fixe: true, plans: { 0: dos } }); if (!m.rapide) yield* m.attend(essai ? 0.1 : 2.5);

    yield* m.vole(gi, { texte: 'Ramène-la chez elle' }); monte(); yield* h.point('retour', () => { j.joueur.attache?.(gi); monte(); }); yield* h.trajet('zelie', 'Remonte à la Croix-Rousse', { cause: 'retour', apres: 5, ecart: 3, coupe: 50, titre: 'Dix-sept heures dix', heure: 17.2 }); casse(); ze.descend?.(); fi.descend?.(); yield* h.point('rentre'); const p = h.pt('zelie'); if (J.pied) h.pose(J, h.pres('zelie', 1.6, 0.2)); h.pose(ze, [p.x, p.z, p.cap]); h.pose(fi, h.pres('zelie', 1.9, -0.7));
    yield* h.scene(j.partie.save.done?.h27 || j.partie.save.done?.h26 ? 'rentre_trois' : 'rentre', { plans: { 0: { cadre: 'face', sur: ze, avec: h.moi(), dist: 1.2 }, 2: { cadre: 'face', sur: ze, avec: h.moi(), dist: 1.05 } } }); ze.retire?.(); h.save('fil', 1); return h.fin(0);
  },
};
