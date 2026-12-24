// h30 « Signer ici » — quarante et une pages à parapher sans aller trop vite ni trop lentement, pendant que Jo court. Quatre notes fredonnées ouvrent une porte.
import { aide } from '../recit.js';
import { digicode } from '../epreuves.js';
import { siffle } from '../notes.js';
const xz = (p) => [p.x, p.z, p.cap, p.y];

export default {
  id: 'h30', ossature: 'gagner du temps, course, code musical', titre: 'Signer ici', icone: 'F', de: 'valfleury', genre: 'histoire', une: true, apres: ['h29'], depart: 'notaire', desc: 'Vos mères visitent un bien, ce matin. Triple exposition. Soyez à l’étude à dix heures.',
  *recit(m) {
    const h = aide(m, 'h30'), J = m.P.J, j = m.jeu, moi = h.moi(), essai = !!(m.P.muet || j.faux), N = (p) => 'notaire:' + p, assis = (a) => { try { a.posture = 'assis'; } catch { /* corps simple */ } a.fixe = true; };
    yield* h.devient('fine', { texte: 'Samedi 5 décembre, dix heures', lieu: N('chaise_2'), heure: 10, ambiance: 'couvert' }); h.range(); h.huisClos(); const zef = h.acteur('zef', h.pres(N('chaise_1'), 1.1, 2.6)), gr = h.acteur('grandclement', N('bureau')), val = h.acteur('valfleury', h.pres(N('bureau'), 1.5, 1.3)); assis(gr); zef.fixe = val.fixe = true; val.regarde?.(J); zef.regarde?.(val); if (!m.rapide) moi.joue('assis', { boucle: true, duree: 600 });
    const F = { cadre: 'face', sur: moi, avec: val, dist: 1.2 }, V = { cadre: 'face', sur: val, avec: moi, dist: 1.35 }, G = { cadre: 'face', sur: gr, avec: moi, dist: 1.35 }, Z = { cadre: 'face', sur: zef, avec: val, dist: 1.4 };
    yield* h.scene('etude', { fixe: true, plans: { 0: { cadre: 'large', sur: val, avec: moi, dist: 4 }, 1: Z, 2: V, 3: G, 4: F, 5: V, 6: G, 7: { ...V, dist: 1.15 } } }); yield* h.scene('balcon', { fixe: true, plans: { 0: F, 1: V, 2: { ...F, dist: 1.05, action: () => { if (!m.rapide) siffle([329.6, 293.7, 261.6, 392].map((f) => f / 2), { v: 0.05, pas: 0.36 }); } }, 3: { ...F, dist: 1.05 }, 4: F, 5: F } }); yield* h.point('pages');
    const S = { page: 0, calme: 1, tour: 0 }; yield* m.note(pages(h, m, S, 4, essai, { F, V }), 1); yield* h.point('course');

    // Jo : trois cents mètres, un clavier de laiton
    const porte = h.I?.lieu?.('appart_haussmann'), D = porte ? { x: porte.x, z: porte.z, cap: 0 } : h.pt('marche'); try { j.marcheur?.r?.finGeste?.(); } catch { /* corps simple */ } yield* h.ellipse('Quai Saint-Antoine', { qui: 'jo', lieu: [-150, -185, 2.6], heure: 10.4 }); m.decor({ foule: 1.1 }); m.chrono(essai ? 900 : 105, { texte: 'La patience de Valfleury', echec: h.texte('echec_patience') }); yield* h.marche(D, 'Quai Saint-Antoine, l’immeuble au balcon. Cours', { rayon: 5 }); h.joue('quai'); yield* h.agit(D, 'Composer le code', { ligne: 'Le digicode', r: 3 }); h.joue('digicode'); yield* h.epreuve(() => digicode(j, { code: '3215', titre: 'Mi, ré, do, sol' })); m.chrono(null);
    yield* h.entre('appart_haussmann', 'Troisième étage'); const T = h.pt('appart_haussmann:table'), ma = h.acteur('mado', h.pres(T, 1.0, 0.3)), he = h.acteur('helene', h.pres(T, 1.0, 1.9)), g1 = h.acteur('ravaleur', h.pres(T, 1.05, -1.3), { role: 'Un gardien', nom: 'Un gardien' }), g2 = h.acteur('ravaleur', h.pres(T, 1.05, 3.1), { nom: 'Un gardien' }); for (const a of [ma, he, g1, g2]) assis(a); yield* h.marche(T, 'Elles sont là', { rayon: 2.6 }); const Mo = (q, d = 1.35) => ({ cadre: 'face', sur: q, avec: moi, dist: d });
    yield* h.scene('appartement', { fixe: true, plans: { 0: { cadre: 'large', sur: ma, avec: g1, dist: 3.6 }, 1: Mo(he), 2: Mo(g1), 3: Mo(ma), 4: { cadre: 'face', sur: moi, avec: ma }, 5: Mo(he, 1.2), 6: Mo(ma, 1.2) } }); yield* h.sort(); yield* h.point('retour'); for (const a of [ma, he, g1, g2]) a.retire?.();

    // la dernière page : elle signe
    yield* h.ellipse('L’étude', { qui: 'fine', lieu: N('chaise_2'), heure: 11, ambiance: 'couvert' }); if (!m.rapide) moi.joue('assis', { boucle: true, duree: 300 }); S.calme = Math.max(0.45, S.calme); yield* m.note(pages(h, m, S, 3, essai, { F, V }), 1); yield* h.scene('signe', { fixe: true, passable: false, plans: { 0: Z, 1: V, 2: { ...F, dist: 1.1 }, 3: Z, 4: F, 5: { ...G, dist: 1.2 }, 6: G, 7: V, 8: { ...V, dist: 1.1 } } }); h.save('acte_vendu', true); try { j.marcheur?.r?.finGeste?.(); } catch { /* corps simple */ } yield* h.point('dehors');
    val.retire?.(); gr.retire?.(); yield* h.sort(); yield* h.ellipse('', { lieu: 'notaire', heure: 11.3 }); zef.fixe = false; zef.place?.(...xz(h.pres('notaire', 1.4, 0.7))); const jo = h.acteur('jo', h.pres('notaire', 1.5, -0.8)); yield* h.scene('dehors', { plans: { 0: { cadre: 'face', sur: zef, avec: moi }, 1: { cadre: 'face', sur: moi, avec: zef }, 2: { cadre: 'face', sur: jo, avec: moi }, 4: { cadre: 'large', sur: zef, avec: jo, dist: 5 } } }); return h.fin(0, 'bilan');
  },
};

/** les pages : parapher calme l'acheteur mais rapproche de la fin ; relire fait durer, et l'agace */
function* pages(h, m, S, tours, essai, C) {
  const montre = () => { m.jauge('calme', { valeur: S.calme, texte: 'La patience de Valfleury', couleur: S.calme < 0.35 ? 'var(--rouge)' : '' }); m.jauge('page', { valeur: S.page / 41, texte: `Page ${S.page} sur 41` }); }; m.ligne = 'Fais durer. Pas trop'; montre();
  for (let i = 0; i < tours; i++) {
    S.tour++; h.un('page'); yield* m.attend(essai ? 0.1 : 3.4); const c = yield* m.choix(`Page ${S.page + 1}`, [{ cle: 'signe', texte: 'Parapher' }, { cle: 'relit', texte: 'Relire la clause à voix haute' }, { cle: 'stylo', texte: 'Changer de stylo' }], { secondes: 6, defaut: 'rien' }); if (c === 'signe') { S.page += 5 + (S.tour % 3); S.calme = Math.min(1, S.calme + 0.17); } else if (c === 'relit') { S.page += 1; S.calme -= 0.21; yield* h.un('relire', { urgent: true }); } else if (c === 'stylo') { S.page += 1; S.calme -= 0.13; } else { S.page += 3; S.calme -= 0.17; yield* h.un('tremble', { urgent: true }); } S.page = Math.min(40, S.page); montre(); yield* m.attend(essai ? 0.1 : 1.1); if (S.calme <= 0 && !essai) h.rate('echec_patience'); if (S.page >= 40 && S.tour < 7 && !essai) h.rate('echec_trop');
  } m.jauge('calme', null); m.jauge('page', null); void C; return 1;
}
