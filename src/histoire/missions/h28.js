// h28 « Façadisme » — une fusillade dans une rue de décor : ce sont les câbles qui tiennent les maisons. Au bout, un homme assis devant la seule qu'il ait jamais aimée.
import { aide } from '../recit.js';
import { objet, toile } from '../accessoires.js';
const xz = (p) => [p.x, p.z, p.cap, p.y];
/** les six façades qu'on peut coucher : numéro de l'intérieur, étendue le long de la rue, côté (-1 gauche) */
const MAISONS = [[4, 15, 18.8, 1], [1, 18.7, 22.4, -1], [5, 25.8, 29.2, 1], [2, 28.9, 32.6, -1], [6, 33.2, 37, 1], [3, 39.1, 42.1, -1]];

export default {
  id: 'h28', ossature: 'fusillade où le décor tombe, puis un choix', titre: 'Façadisme', icone: 'J', de: 'jo', genre: 'histoire', une: true, apres: ['h27'], depart: 'carriere', desc: 'La rue qui n’existe pas, de nuit, sans y être invités.',
  *recit(m) {
    const h = aide(m, 'h28'), J = m.P.J, j = m.jeu, moi = h.moi(), essai = !!(m.P.muet || j.faux), K = (p) => 'carriere:' + p; yield* h.devient('zef', { texte: 'Jeudi 3 décembre, 23 heures', lieu: 'carriere', heure: 23, ambiance: 'nuit' }); h.meteo('brouillard', 0); h.huisClos(); h.arme('assaut', 90); h.arme('pistolet', 60, { prend: false }); h.range(); const fine = h.acteur('fine', h.pres('carriere', 1.5, 0.6), { camp: 'joueur' });
    yield* h.scene('porte', { plans: { 0: { cadre: 'duo', sur: moi, avec: fine } } }); fine.suit?.(J, 2); yield* h.entre('carriere', 'Entre par la porte de tôle'); const P = h.repere(K('entree'), 0, 7, 0); if (!m.rapide) fine.place?.(...xz(P(-0.8, 6.2, 180))); fine.arme = 'pistolet'; yield* h.marche(P(0, 11.5), 'La rue qui n’existe pas', { rayon: 2 });
    j.son?.('interrupteur'); yield* h.scene('rue', { plans: { 0: { cadre: 'face', sur: moi, avec: fine }, 1: { camera: h.vue(P(-1.1, 10.4, 0, 1.6), P(0.6, 26, 0, 5.2), 52, P(-0.6, 12, 0, 1.9)) }, 2: { cadre: 'duo', sur: moi, avec: fine }, 3: { camera: h.vue(P(0.8, 14, 0, 1.4), P(-0.4, 40, 0, 11.4), 46) } } }); yield* h.point('rue', () => { fine.place?.(...xz(P(-0.8, 10.6, 180))); h.arme('assaut', 90); });

    // la fusillade ; couper un câble couche onze mètres de maison en travers de la rue
    const R = rue(h, P, essai); h.arme('assaut', 60); h.fil(function* () { yield* this.m.attend(4); yield* this.joue('cables'); }); const fond = h.fond('ravaleurs', { ecart: 6, r: 60 }); fine.suit?.(J, 2.4); const E = (X, Y, o) => h.ennemi('ravaleur', P(X, Y, 180), { arme: 'pistolet', precision: 0.3, ...o });
    yield* m.combat({ camp: 'ravaleurs', texte: 'Vide la rue. Ce sont les câbles qui tiennent les maisons', vagues: [[E(-1.2, 18.5), E(1.4, 20.8, { arme: 'pm' }), E(-0.4, 23.5)], [E(1.2, 27.8, { arme: 'pm' }), E(-1.4, 30.6), E(1.4, 33, { arme: 'pompe' }), E(0, 35.2)], [E(-1, 35.8, { arme: 'assaut' }), E(1.5, 36.6), E(-1.6, 40.4, { arme: 'pm' }), E(0.8, 43.4), E(-0.3, 45.6, { arme: 'pompe' })]] }); fond.arrete(); R.ferme(); h.range(); fine.arme = null; yield* h.point('bout', () => {});

    // la plus petite façade
    const A = P(0, 46.9, 180), aime = h.acteur('aime', P(0, 46, 0)); try { aime.posture = 'assis'; } catch { /* corps simple */ } aime.fixe = true; objet(h, 'chaise', P(0, 46, 0)); toile(h, 'ficelle', { ...P(0, 47.4, 0), cap: P(0, 0, 0).cap }, { L: 3.4, H: 4.1 }); void A; yield* h.marche(aime, 'Au bout de la rue, quelqu’un est assis', { rayon: 2.8 }); if (!m.rapide) fine.place?.(...xz(P(-1.4, 43.9, 180))); const Ai = { cadre: 'face', sur: aime, avec: moi, dist: 1.4 };
    yield* h.scene('aime', { fixe: true, plans: { 0: { camera: h.vue(P(1.6, 42.6, 0, 1.5), P(0, 46.8, 0, 1.6), 46, P(1.2, 43.2, 0, 1.5)) }, 1: { cadre: 'face', sur: fine, avec: aime }, 2: Ai, 3: { cadre: 'face', sur: moi, avec: aime }, 4: Ai, 5: { cadre: 'face', sur: moi, avec: aime, dist: 1.2 }, 6: { ...Ai, dist: 1.1 }, 7: { cadre: 'face', sur: fine, avec: aime }, 8: { ...Ai, dist: 1.15 } } });
    const c = (yield* m.choix('Aimé', [{ cle: 'emmene', texte: 'L’emmener' }, { cle: 'laisse', texte: 'Le laisser devant sa façade' }, { cle: 'rend', texte: 'Lui laisser la casquette' }], { secondes: 14, defaut: 'laisse' })) || 'laisse'; h.save('aime', c); j.bus.emet('decision', { cle: 'aime', valeur: c }); yield* h.scene('aime_' + c, { fixe: true, plans: { 0: c === 'emmene' ? { cadre: 'face', sur: fine, avec: aime } : { cadre: 'face', sur: moi, avec: aime }, 1: { ...Ai, dist: 1.1 } } }); yield* h.point('choix'); if (c === 'emmene') { try { aime.posture = 'debout'; } catch { /* corps simple */ } aime.fixe = false; aime.suit?.(fine, 1.4); }

    // le Crépi, sur le faîte
    const cr = h.acteur('crepi', P(-3.62, 40.6, 90, 12.2)); cr.auSol = false; cr.fixe = true; cr.place?.(...xz(P(-3.62, 40.6, 90, 12.2))); yield* h.scene('crepi', { fixe: true, plans: { 0: { camera: h.vue(P(1.5, 44.6, 0, 1.3), P(-3.4, 40.8, 0, 12.6), 40) }, 1: { cadre: 'face', sur: moi, dist: 1.3 }, 2: { camera: h.vue(P(0.6, 43.6, 0, 6.4), P(-3.4, 40.8, 0, 12.8), 30) } } });
    if (c === 'emmene') { h.joue('rideau_seul'); yield* h.agit(P(-2.75, 42.9, -90), 'Couper le dernier câble', { ligne: 'Le dernier câble, au pied de la maison', r: 1.8, geste: 'interagit' }); } else yield* h.scene('rideau', { fixe: true, plans: { 0: { ...Ai, dist: 1.2 } } }); R.tombe(5, () => { cr.auSol = true; try { cr.tombe?.({ vx: Math.cos(0) * 1.5, vz: 0, tonus: 0.1, duree: 4 }); } catch { /* corps simple */ } }); if (!m.rapide) { try { j.joueur.tp(P(0.6, 45.1).x, P(0.6, 45.1).z, P(0, 0, 0).cap, { pied: true }); } catch { /* joueur simple */ } } yield* m.attend(m.rapide ? 0 : essai ? 0.4 : 5); cr.retire?.(); if (!m.rapide && !essai) for (const k of [4, 3, 2, 1, 0]) { if (R.tombe(k)) yield* m.attend(0.7); } yield* m.attend(m.rapide || essai ? 0 : 3.2); yield* h.scene('apres', { plans: { 0: { cadre: 'large', sur: moi, avec: fine, dist: 6 }, 1: { cadre: 'face', sur: fine, avec: moi } } }); yield* h.point('apres');

    // sous la cloche à fromage
    yield* h.agit(K('table'), 'Soulever la cloche à fromage', { ligne: 'Sa table est encore dressée', r: 2.4, geste: 'ramasse' }); if (!m.rapide) { const f = P(0.9, 24.6, 200); fine.place?.(...xz(f)); } yield* h.scene('registre', { plans: { 0: { cadre: 'face', sur: fine, avec: moi }, 1: { cadre: 'face', sur: moi, avec: fine }, 3: { cadre: 'duo', sur: fine, avec: moi }, 4: { cadre: 'face', sur: moi, avec: fine, dist: 1.1 }, 5: { cadre: 'face', sur: fine, avec: moi, dist: 1.2 } } }); h.save('registre', true); yield* h.sort(); return h.fin(0);
  },
};

/** les câbles : un point devant chaque façade encore debout. tombe(k) la couche ; ceux qui sont dessous n'en sortent pas */
function rue(h, P, essai) {
  const m = h.m, j = h.jeu, J = m.P.J, la = new Set([0, 1, 2, 3, 4, 5]), O = P(0, 0), u = P(0, 1), nx = u.x - O.x, nz = u.z - O.z, ou = (q) => (q.x - O.x) * nx + (q.z - O.z) * nz, inv = []; let ouvert = true;
  const tombe = (k, au = null) => {
    if (!la.has(k)) return false; la.delete(k); const [n, a, b, s] = MAISONS[k]; if (h.rapide) return true; j.son?.('choc', 0.5); au?.(); j.cam?.secoue?.(0.3); let fini = false; const choc = () => {
      if (fini) return; fini = true; j.cam?.secoue?.(1.4); j.son?.('explosion', 0.35); j.bus.emet('bruit', { x: P(0, (a + b) / 2).x, z: P(0, (a + b) / 2).z, rayon: 60, genre: 'choc' }); const E = j.R?.particules; for (let i = 0; i < 26; i++) { const q = P((Math.random() - 0.5) * 6, a + Math.random() * (b - a), 0, 0.2 + Math.random() * 1.4); try { E?.emet?.('poussiere', { x: q.x, y: q.y, z: q.z }); } catch { /* sans particules */ } }
      for (const q of [...m.acteurs]) if (!q.entite?.mort && !q.entite?.invincible && q.qui === 'ravaleur') { const y = ou(q); if (y > a - 0.4 && y < b + 0.4) j.entites.frappe(q.entite, { type: 'choc', degats: 400, partie: 'torse', de: null, x: q.x, y: (q.y || 0) + 1, z: q.z, dx: -s, dy: -1, dz: 0, force: 4 }); } const y = ou(J); if (y > a - 0.1 && y < b + 0.1 && !essai && !j.sceneActive && ouvert) h.rate('echec_ecrase'); if (ouvert) h.un('chute', { repos: 5 }); };
    try { const r = h.I?.anime?.('carriere', 'facade_' + n, 'tombe'); if (r?.then) r.then(choc, choc); } catch { /* pièce simple */ } h.fil(function* () { yield* this.m.attend(2.7); choc(); }); return true;
  };
  MAISONS.forEach(([, a, , s], k) => { if (h.rapide || k === 5) return; const p = P(s * 2.75, a - 0.55); inv.push(j.invites.point({ x: p.x, z: p.z, y: p.y, r: 1.35, priorite: 3, texte: 'Couper le câble', si: () => ouvert && la.has(k), action: () => { h.moi().joue('interagit', { duree: 0.8 }); tombe(k); } })); }); const ferme = () => { ouvert = false; for (const q of inv) q.retire(); }; m.defait.push(ferme); return { tombe, ferme };
}
