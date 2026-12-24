// s33 « La trente-troisième » — La dernière lettre de la sacoche n'a pas de timbre. L'expéditeur est Léon.
import { aide } from '../recit.js';

export default {
  id: 's33', ossature: 'une porte, une lettre', titre: 'La trente-troisième', icone: 'V', de: 'leon', genre: 'annexe', une: true, apres: ['h23', 'lettres'], personnage: 'zef', depart: 'austerlitz', desc: 'La sacoche est presque vide. La dernière enveloppe n’a pas de timbre. C’est l’écriture de Léon.',
  *recit(m) {
    const h = aide(m, 's33'), J = m.P.J; if (h.d('austerlitz') > 60) yield* h.ellipse('Rue d’Austerlitz, onze heures', { lieu: 'austerlitz', heure: 11 }); h.range(); m.musique(null); m.decor({ foule: 0.25, circulation: 0.2 }); const moi = h.moi(), Q = h.pt('austerlitz'), W = h.mur('austerlitz', 9), s = Math.sin(W[2]), c = Math.cos(W[2]), au = (a, b, cap = W[2]) => ({ x: W[0] + s * a + c * b, z: W[1] + c * a - s * b, cap }), fi = h.acteur('fine', au(2.6, 0.9, W[2] + 2.4)); void Q; yield* h.marche(fi, 'Fine t’attend, la sacoche contre elle', { rayon: 2.8 });
    yield* h.scene('sacoche', { plans: { 0: { cadre: 'duo', sur: moi, avec: fi }, 1: { cadre: 'face', sur: fi, avec: moi, dist: 1.3 }, 2: { cadre: 'face', sur: moi, avec: fi }, 3: { cadre: 'face', sur: fi, avec: moi, dist: 1.1 } } }); yield* h.point('porte'); yield* h.agit(au(1.1, 0, W[2] + Math.PI), 'Frapper', { ligne: 'La dernière adresse', r: 1.8 });

    const ag = h.acteur('passante', au(0.55, 0), { nom: 'Agnès Morel', avatar: 'female-agee-03' }); ag.fixe = true; h.pose(J, au(1.75, 0.35, W[2] + Math.PI)); h.pose(fi, au(1.95, -0.65, W[2] + Math.PI)); fi.fixe = true; for (const a of [moi, fi]) a.regarde?.(ag); ag.regarde?.(J); const A = { cadre: 'face', sur: ag, avec: moi, dist: 1.25 }, Z = { cadre: 'face', sur: moi, avec: ag, dist: 1.25 }, F = { cadre: 'face', sur: fi, avec: ag, dist: 1.25 };
    yield* h.scene('agnes', { plans: { 0: A, 1: { cadre: 'duo', sur: moi, avec: ag }, 2: { ...A, dist: 1.1 }, 3: F, 4: A } }); ag.regarde?.(null); yield* h.scene('lettre', { fixe: true, plans: { 0: { ...A, dist: 1.05 }, 1: Z, 2: { cadre: 'profil', sur: ag, dist: 1.3 }, 3: { ...A, dist: 0.95 } } }); ag.regarde?.(J);
    yield* h.scene('entre', { plans: { 0: Z, 1: A, 2: { ...F, dist: 1.1 }, 3: { ...A, dist: 1.0 } } }); yield* h.scene('part', { plans: { 0: A, 1: Z, 2: { ...A, dist: 1.1 } } }); ag.fixe = false; if (!m.rapide) { const p = au(4, 26); ag.va?.(p.x, p.z, { allure: 'marche' }); ag.regarde?.(null); } yield* h.scene('vide', { plans: { 0: { cadre: 'face', sur: fi, avec: moi }, 1: { cadre: 'large', sur: moi, avec: fi, dist: 5 } } }); fi.fixe = false; h.save('agnes', 1); return h.fin(1500);
  },
};
