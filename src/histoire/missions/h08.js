// h08 « Bistanclaque » — un moment calme : Zélie, un métier à tisser, deux bandes de soie, un banc. Et la question du mardi.
import { aide } from '../recit.js';
import { tisse } from '../epreuves.js';

export default {
  id: 'h08', ossature: 'moment calme, rythme', titre: 'Bistanclaque', icone: 'L', de: 'leon', genre: 'histoire', une: true, apres: ['h07'], depart: 'zelie', desc: 'Un facteur en retraite les attend rue Lebrun. Au troisième étage, une dame de quatre-vingt-sept ans a percé les cartons.',
  *recit(m) {
    const h = aide(m, 'h08'), J = m.P.J, Z = (p) => 'canut_zelie:' + p; yield* h.devient('zef', { texte: 'Jeudi 12 novembre, 16 h 30', lieu: 'zelie', heure: 16.6, ambiance: 'heuredoree' }); h.range(); const fine = h.acteur('fine', h.pres('zelie', 1.3, 1.9)), leon = h.acteur('leon', h.pres('zelie', 1.8, 0.2));
    yield* h.scene('leon', { plans: { 0: { cadre: 'large', sur: leon, avec: h.moi(), dist: 5 }, 3: { cadre: 'face', sur: fine, avec: leon }, 6: { cadre: 'face', sur: leon, avec: fine, dist: 1.4 }, 9: { cadre: 'face', sur: leon, avec: fine, dist: 1.1 } } });
    yield* h.entre('canut_zelie', 'Troisième étage'); const zelie = h.acteur('zelie', Z('fauteuil')); leon.place?.(...xz(h.pres(Z('fenetre'), 0.9))); fine.place?.(...xz(h.pres(Z('bobines'), 0.9))); yield* h.marche(zelie, 'Approche-toi, elle est sourde', { rayon: 2.8 }); yield* h.scene('zelie', { plans: { 0: { cadre: 'face', sur: zelie, avec: h.moi(), dist: 1.5 }, 2: { cadre: 'duo', sur: zelie, avec: h.moi() }, 8: { cadre: 'large', sur: zelie, avec: h.moi(), dist: 4 } } });
    yield* h.scene('navette', { plans: { 0: { cadre: 'face', sur: fine, avec: zelie, dist: 1.3 }, 1: { cadre: 'face', sur: leon, avec: fine } } }); zelie.place?.(...xz(h.pres(Z('banc_metier'), 1.2, 0.9))); fine.place?.(...xz(h.pres(Z('metier'), 1.1, -0.8)));

    // deux laizes, quatre temps
    yield* h.point('metier'); let g = 0; for (const [colline, rangs, tempo] of [['gauche', 16, 0.66], ['droite', 20, 0.58]]) { yield* h.agit(Z('banc_metier'), colline === 'gauche' ? 'S’asseoir au métier' : 'La seconde bande', { ligne: colline === 'gauche' ? 'Bis, tan, claque, pan' : 'Encore. L’autre moitié' }); g += (yield* h.epreuve(() => tisse(m.jeu, { colline, rangs, tempo, surTemps: (i) => { if (i % 16 === 6) h.un('lecon', { repos: 7 }); } }), 0.8)) || 0; } h.save('tissage', g / 2); h.save('laizes', 2);
    yield* h.scene('laize', { plans: { 0: { camera: { cadre: 'dessus', sur: h.moi(), dist: 3 } }, 3: { cadre: 'face', sur: zelie, avec: h.moi() }, 6: { cadre: 'face', sur: zelie, avec: fine, dist: 1.2 }, 8: { cadre: 'duo', sur: zelie, avec: h.moi() }, 10: { cadre: 'face', sur: leon, avec: fine, dist: 1.4 } } });

    // le banc : la ville en bas, tout est orange
    yield* h.sort(); fine.place?.(...xz(h.pres('zelie', 1.6, 1.9))); h.compagnon(fine); m.decor({ heure: 18.7, ambiance: 'heuredoree' }); m.musique('banc'); yield* h.marche('banc_caillou', 'Va vous asseoir au Gros Caillou', { rayon: 2.2 }); fine.libre = true; const B = h.pt('banc_caillou'), cote = [B.x - 0.1, B.z + 0.75]; fine.place?.(cote[0], cote[1], 1.6); try { fine.posture = 'assis'; } catch { /* corps simple */ } h.moi().joue('assis', { duree: 120, boucle: true }); yield* h.point('banc');
    const dos = { de: [B.x - 4.2, 2, B.z + 0.6], a: [B.x - 3.4, 1.75, B.z + 0.5], vers: [B.x + 40, -4, B.z - 6], fov: 46 }, face = { de: [B.x + 2.6, 1.3, B.z + 1.6], a: [B.x + 2.3, 1.25, B.z + 1.2], vers: [B.x, 1.15, B.z + 0.35], fov: 36 };
    yield* h.scene('banc', { camera: dos, plans: { 4: face, 5: face, 6: face, 7: face, 8: face, 13: { cadre: 'face', sur: h.moi(), avec: fine, h: 1.2 }, 14: dos } }); yield* h.scene('message', { camera: face, plans: { 3: { de: [B.x + 0.9, 1.0, B.z + 0.4], vers: [B.x, 0.5, B.z + 0.35], fov: 30 }, 7: { de: [B.x - 7, 3.2, B.z + 1.4], a: [B.x - 10, 5, B.z + 2], vers: [B.x + 60, -8, B.z - 10], fov: 44 } } });
    m.musique(null); h.apres('convocation', 14); h.save('mardi', true); void J; return h.fin(0);
  },
};
const xz = (p) => [p.x, p.z, p.cap, p.y];
