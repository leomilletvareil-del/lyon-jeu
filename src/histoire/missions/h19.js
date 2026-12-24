// h19 « Vis-à-vis » — Fine et Ondine, à la longue-vue à pièces du Gros Caillou. Douze fenêtres, trois photographies, et une quatrième qui ment.
import { aide } from '../recit.js';
import { objet } from '../accessoires.js';
import { longuevue } from '../epreuves.js';

export default {
  id: 'h19', ossature: 'surveillance et déduction', titre: 'Vis-à-vis', icone: 'O', de: 'ondine', genre: 'histoire', une: true, apres: ['h18'], depart: 'gros_caillou', desc: 'Vingt et une heures, au Gros Caillou. On voit la ville entière, et surtout quatre étages. Apportez des pièces.',
  *recit(m) {
    const h = aide(m, 'h19'), J = m.P.J, j = m.jeu, moi = h.moi(); yield* h.devient('fine', { texte: 'Jeudi 26 novembre, 21 h', lieu: 'gros_caillou', heure: 21, ambiance: 'nuit' }); h.range(); h.huisClos(); m.decor({ foule: 0.25 });
    // le parapet, plein est : la longue-vue, et elle
    const L = h.pt('belvedere'), s = Math.sin(L.cap), c = Math.cos(L.cap), ici = (a, b, cap = L.cap) => ({ x: L.x + s * a + c * b, z: L.z + c * a - s * b, cap }), y0 = j.W.h(L.x, L.z), oeil = (a, b, H) => { const p = ici(a, b); return { x: p.x, y: y0 + H, z: p.z }; }; objet(h, 'longuevue', ici(1.05, 0)); const on = h.acteur('ondine', ici(0.1, 0.55, L.cap));
    yield* h.marche(ici(-1.2, -0.5), 'Rejoins Ondine au bout de l’esplanade, contre le parapet', { rayon: 2.2 }); h.pose(J, ici(-0.35, -0.65, L.cap + 0.9)); h.pose(on, ici(0.05, 0.6, L.cap - 1.2)); const ph = h.acteur('philomene', ici(-5, 1.5, L.cap)), O = { cadre: 'face', sur: on, avec: moi }, F = { cadre: 'face', sur: moi, avec: on, cote: -1 }, Ph = { cadre: 'face', sur: ph, avec: moi, dist: 1.4 };
    yield* h.scene('belvedere', { fixe: true, debut: { camera: h.vue(oeil(-4.6, 1.6, 2.1), oeil(6, 0, 0.6), 46, oeil(-3.4, 1.2, 1.95)), duree: 3.2 }, plans: { 0: O, 1: F, 2: { ...O, dist: 1.15 }, 3: { ...Ph, action: () => { h.pose(ph, ici(-1.5, 0.35, L.cap)); ph.regarde?.(J); moi.regarde(ph); on.regarde?.(ph); } }, 4: { cadre: 'face', sur: moi, avec: ph }, 5: { camera: h.vue(oeil(-3.6, -1.6, 1.8), oeil(0.2, 0.4, 1.35), 44) }, 6: O, 7: Ph } }); ph.va?.(...Object.values(xz(ici(-24, 5)))); yield* h.point('longuevue');

    // Zef, en bas de la tour, sert enfin à quelque chose
    yield* h.agit(ici(0.45, -0.1), 'Mettre une pièce', { ligne: 'Une minute par euro', r: 1.8 }); h.joue('regarde'); yield* m.attend(h.muet ? 0.1 : 5.5); yield* h.tel('zef_aide'); const mode = (yield* m.choix('Faire bouger des gens qui méditent', [{ cle: 'pizzas', texte: 'Douze pizzas', detail: 'Au nom de leur chef' }, { cle: 'sonnette', texte: 'La sonnette', detail: 'Et se cacher' }, { cle: 'alarme', texte: 'L’alarme', detail: 'Le grand jeu' }], { defaut: 'pizzas' })) || 'pizzas'; yield* h.joue(mode); yield* h.point('mode_' + mode);
    const DIT = { badge: 'qui', sac: 'sac', lettres: 'heure' }, faits = new Set(); yield* h.epreuve(() => longuevue(j, { mode, veut: ['badge', 'sac', 'lettres'], surPhoto: (k) => { faits.add(k); h.fil(function* () { yield* this.joue(DIT[k]); }); }, surVolet: () => h.un('volet', { repos: 6 }), surVie: () => h.un('vies', { repos: 7 }) })); if (!m.rapide) for (const k of ['badge', 'sac', 'lettres']) if (!faits.has(k)) yield* h.joue(DIT[k]); yield* h.point('trois');

    // une heure du matin : la dernière pièce
    yield* h.ellipse('Une heure du matin', { heure: 1.02, lieu: [ici(-0.35, -0.65).x, ici(-0.35, -0.65).z, L.cap] }); h.pose(on, ici(0.05, 0.6, L.cap - 0.4)); yield* h.agit(ici(0.45, -0.1), 'La dernière pièce', { ligne: 'Tout le monde est couché. Presque', r: 1.8 }); yield* h.epreuve(() => longuevue(j, { mode, veut: ['terrasse'] }));
    h.pose(J, ici(0.3, -0.35, L.cap + 0.35)); h.pose(on, ici(0.05, 0.6, L.cap - 1.2)); yield* h.scene('terrasse', { fixe: true, plans: { 0: { ...F, dist: 1.2 }, 1: O, 2: { ...F, dist: 1.05 }, 3: O, 4: { ...F, dist: 1.0 }, 5: { ...O, dist: 1.1 }, 6: { camera: h.vue(oeil(-2.6, 0.9, 1.75), oeil(5, -0.3, 0.9), 40, oeil(-3.4, 1.3, 2.0)) } } }); h.save('vallon_terrasse', true); return h.fin(0, 'bilan');
  },
};
const xz = (p) => ({ x: p.x, z: p.z });
