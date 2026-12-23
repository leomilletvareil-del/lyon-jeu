// h14 « Coup de cœur » — Trois visites d'appartement, un métier à tisser au-dessus. On contredit chaque promesse au moment où elle est faite. Ou bien l'on tend un stylo.
import { aide } from '../recit.js';
import { frappe, metier, siffle } from '../notes.js';

const Z = (p) => 'canut_zelie:' + p;
/** ce que l'on peut déclencher dans l'atelier : où, quoi, et ce que ça contredit */
const TRUCS = { metier: ['banc_metier', 'Un grand coup de métier'], evier: ['cuisine', 'Ouvrir l’évier en grand'], fenetre: ['fenetre', 'Siffler Bébert'], compteur: ['bobines', 'Couper le courant'], poele: ['poele', 'Jeter des bugnes dans le poêle'] };
const VISITES = [
  { bloc: 'v1', phrases: [['v1_calme', 'metier'], ['v1_sec', 'evier'], ['v1_vis', 'fenetre']], montre: true, fin: 'v1_fin' },
  { bloc: 'v2', phrases: [['v2_lumiere', 'compteur'], ['v2_silence', 'metier'], ['v2_air', 'poele'], ['v2_vis', 'fenetre']], fin: 'v2_fin' },
  { bloc: 'v3', phrases: [['v3_calme', 'metier'], ['v3_sec', 'evier'], ['v3_vis', 'fenetre']], adorables: true },
];

export default {
  id: 'h14', ossature: 'sabotage à contretemps, choix moral', titre: 'Coup de cœur', icone: 'M', de: 'valfleury', genre: 'histoire', une: true, apres: ['h13'], depart: 'zelie', desc: 'Un petit service pour un homme généreux : convaincre une vieille dame de déménager. L’adresse est dans l’enveloppe.',
  *recit(m) {
    const h = aide(m, 'h14'), J = m.P.J; yield* h.devient('zef', { texte: 'Samedi 21 novembre, dix heures', lieu: 'zelie', heure: 10, ambiance: 'matin' }); h.range(); let fine = h.acteur('fine', h.pres('zelie', 1.3, 0.4)); yield* h.scene('porte', { plans: { 0: { cadre: 'large', sur: h.moi(), avec: fine, dist: 7 }, 2: { cadre: 'duo', sur: h.moi(), avec: fine } } });
    yield* h.entre('canut_zelie', 'Monte chez Zélie. La porte qui crie, ce n’est pas celle qui crie'); const zelie = h.acteur('zelie', Z('table')); fine.place?.(...xz(h.pres(J, 1.3, 1.4))); yield* h.marche(zelie, 'Va embrasser Zélie', { rayon: 2.6 }); yield* h.scene('chez_elle', { plans: { 0: { cadre: 'large', sur: zelie, avec: h.moi(), dist: 5 }, 9: { cadre: 'face', sur: h.moi(), avec: zelie }, 10: { cadre: 'face', sur: zelie, avec: h.moi(), dist: 1.1 } } });
    yield* h.point('papier'); yield* h.scene('papier', { vers: fine }); const c = yield* m.choix('Vingt mille euros pour une signature', [{ cle: 'ranger', texte: 'Ranger le papier', detail: 'Et tant pis pour lui' }, { cle: 'signer', texte: 'Lui tendre le stylo', detail: '20 000 €' }]); h.save('zelie', c === 'signer' ? 'partie' : 'restee'); m.jeu.bus.emet('decision', { cle: 'zelie', valeur: c });

    // on peut obéir. C'est même très simple
    if (c === 'signer') {
      yield* h.scene('signe', { vers: zelie, a: 7, plans: { 2: { cadre: 'dessus', sur: zelie, avec: h.moi(), dist: 2.6 }, 3: { cadre: 'face', sur: zelie, avec: h.moi(), dist: 1.1 } } }); h.joue('signe', { de: 7 }); yield* h.sort(); fine.place?.(...xz(h.pres('zelie', 1.6, 2.4))); const [r1, r2] = deux(h); yield* h.scene('palier_signe', { vers: h.moi(), plans: { 0: { cadre: 'duo', sur: r1, avec: r2 } } }); yield* h.tel('merci'); m.jeu.histoire?.relation?.('mutuelle', -15, 'h14'); return h.fin(20000, 'bilan_signe');
    }
    yield* h.scene('range', { vers: zelie }); yield* h.scene('talons', { plans: { 0: { cadre: 'duo', sur: fine, avec: zelie }, 2: { cadre: 'face', sur: fine, avec: zelie }, 5: { cadre: 'face', sur: h.moi(), avec: zelie, dist: 1.2 }, 7: { cadre: 'face', sur: h.moi(), avec: zelie, dist: 0.95 } } }); yield* h.scene('lecon', { vers: fine, plans: { 0: { cadre: 'duo', sur: fine, avec: h.moi() }, 5: { cadre: 'profil', sur: fine, avec: h.moi() } } }); zelie.place?.(...xz(h.pt(Z('fauteuil')))); try { zelie.posture = 'assis'; } catch { /* corps simple */ } fine.place?.(...xz(h.pt(Z('metier'))));

    // trois visites, au-dessus de leurs têtes
    let coeur = 0.4; for (const [i, V] of VISITES.entries()) {
      yield* h.point(V.bloc); m.jauge('coeur', { valeur: coeur, texte: 'Coup de cœur', couleur: '#d08aa0' }); m.ligne = 'Écoute ce qu’elle promet, en dessous'; yield* h.joue(V.bloc); yield* m.attend(h.muet ? 0.1 : 1.2);
      for (const [b, bon] of V.phrases) { const r = yield* m.note(phrase(m, h, b, bon, V), 'ok'); if (V.adorables) { coeur = Math.min(0.94, coeur + 0.18); yield* h.joue(b + '_ok'); } else if (r === 'ok') { coeur -= 0.16; yield* h.joue(b + '_ok'); } else if (r === 'non') { coeur += 0.2; yield* h.joue(b + '_non'); } else { coeur += 0.1; yield* h.un(r); if (r === 'tot') yield* h.joue(b + '_non'); } coeur = m.borne(coeur, 0.02, 1); m.jauge('coeur', { valeur: coeur, texte: 'Coup de cœur', couleur: coeur > 0.72 ? 'var(--rouge)' : '#d08aa0' }); if (coeur >= 1) h.rate('echec_achat'); yield* m.attend(h.muet ? 0.1 : 0.9); }
      if (V.fin) { yield* h.joue(V.fin); coeur = Math.max(0.3, coeur); yield* m.attend(h.muet ? 0.1 : 1.5); } void i;
    }
    zelie.posture = 'debout'; yield* h.scene('panique', { plans: { 0: { cadre: 'duo', sur: h.moi(), avec: fine }, 4: { cadre: 'large', sur: fine, avec: h.moi(), dist: 4 }, 7: { cadre: 'face', sur: zelie, avec: fine, dist: 1.1 } } });

    // un accord, un seul
    yield* h.ellipse('', { qui: 'fine', lieu: Z('cachette'), fn: () => { fine.retire?.(); } }); const zef = h.acteur('zef', h.pres(Z('metier'), 1.4)); yield* h.point('accord'); yield* h.agit(Z('cachette'), 'S’asseoir à l’harmonium', { ligne: 'Un accord. Un seul', r: 2.2 }); const essais = new Set(); let joue = null;
    while (joue !== 'accord_vide') { const op = [{ cle: 'accord_gai', texte: 'Do majeur', detail: 'Gai' }, { cle: 'accord_triste', texte: 'La mineur', detail: 'Triste' }, { cle: 'accord_vide', texte: 'Mi, si', detail: 'Rien au milieu' }].filter((o) => !essais.has(o.cle)); joue = (yield* m.choix('Lequel ?', op)) || 'accord_vide'; essais.add(joue); if (!m.rapide) ({ accord_gai: [261.6, 329.6, 392], accord_triste: [220, 261.6, 329.6], accord_vide: [164.8, 247, 329.6] })[joue].forEach((f) => frappe(f, { duree: 5, v: 0.12 })); yield* m.attend(h.muet ? 0.1 : joue === 'accord_vide' ? 3 : 1.2); yield* h.scene(joue, { plans: Object.fromEntries([0, 1, 2, 3].map((i) => [i, i % 2 ? { cadre: 'duo', sur: zef, avec: h.moi() } : { cadre: 'profil', sur: h.moi(), avec: zef, dist: 1.9 }])) }); }
    m.jauge('coeur', null); yield* h.scene('tierce', { vers: h.moi(), plans: { 0: { cadre: 'duo', sur: zef, avec: h.moi() }, 4: { cadre: 'face', sur: h.moi(), avec: zef, dist: 1.3 }, 5: { cadre: 'face', sur: zelie, avec: h.moi(), dist: 1.1 } } });

    // celle qui vend, et ceux qui attendent
    const ph = h.acteur('philomene', h.pres(Z('table'), 1.6, 2)); yield* h.scene('philomene', { plans: { 0: { cadre: 'large', sur: ph, avec: h.moi(), dist: 4.5 }, 6: { cadre: 'face', sur: ph, avec: zelie, dist: 1.2 }, 12: { cadre: 'epaule', sur: ph, avec: h.moi() } } }); h.save('philomene', true);
    yield* h.sort(); zef.place?.(...xz(h.pres('zelie', 1.5, 0.7))); const [r1, r2] = deux(h); yield* h.scene('palier', { plans: { 0: { cadre: 'large', sur: r1, avec: h.moi(), dist: 6 }, 1: { cadre: 'duo', sur: r1, avec: r2 }, 5: { cadre: 'face', sur: r2, avec: h.moi() } } }); r1.va?.(...xz(h.pres('zelie', 16, 1.6))); r2.va?.(...xz(h.pres('zelie', 17, 1.5)));
    yield* h.tel('horloge'); m.jeu.histoire?.relation?.('mutuelle', 8, 'h14'); h.apres('apres_bebert', 60); return h.fin(0);
  },
};
/** une promesse de Philomène : elle la dit ; la bonne réponse vaut du milieu de la phrase à deux secondes et demie après. -> 'ok' | 'non' | 'faux' | 'tot' */
function* phrase(m, h, b, bon, V) {
  if (m.rapide) return 'ok'; const j = m.jeu, J = m.P.J, T = Object.entries(TRUCS).filter(([k]) => V.montre || V.adorables ? VISITES[V.adorables ? 2 : 0].phrases.some((p) => p[1] === k) : true); let geste = null, t = 0; const essai = j.faux || m.P.muet, P = T.map(([k, [p, texte]]) => { const c = h.pt(Z(p)); return j.invites.point({ x: c.x, z: c.z, y: c.y, r: 1.9, priorite: 3, texte, si: () => !essai, action: () => { if (geste) return; geste = k; bruit(m, h, k); } }); }), otes = () => { for (const q of P) q.retire(); }; m.defait.push(otes);
  const L = h.l(b)[0], d = 0.95 + L.texte.length * 0.058, dit = h.dis(L), ouvre = d * 0.45, ferme = d + (V.montre ? 4.2 : 3.1); if (V.montre) m.P.but(h.pt(Z(TRUCS[bon][0])), { pied: true, libre: true }); m.ligne = V.montre ? `Contredis-la : ${TRUCS[bon][1].toLowerCase()}` : 'Contredis-la, au bon moment'; const n = (h.promesses = (h.promesses || 0) + 1), D = j.faux ? j.save.recit?.distrait || 0 : 0; m.epreuveEssai = () => { if (D && n % 2 === D - 1) return; if (!geste && t > ouvre + 0.3) { geste = bon; bruit(m, h, bon); } };
  while (!geste && t < ferme) { t += m.dt; yield; } m.epreuveEssai = null; otes(); m.P.but(null); void dit; void J; if (!geste) return 'non'; if (V.adorables) return 'ok'; if (t < ouvre) { yield* m.attend(0.8); return 'tot'; } yield* m.attend(0.7); return geste === bon ? 'ok' : 'faux';
}
/** le bruit que ça fait */
function bruit(m, h, k) { const j = m.jeu; if (k === 'metier') { for (let i = 0; i < 8; i++) setTimeout(() => metier(i % 4, 0.5), i * 210); h.moi().joue('attable', { duree: 1.6 }); j.cam?.secoue?.(0.25); } else if (k === 'fenetre') siffle([880, 1174.7, 1174.7], { v: 0.1, pas: 0.2 }); else { j.son?.({ evier: 'eau', compteur: 'tic', poele: 'feu' }[k]); h.moi().joue('cherche', { duree: 1.2 }); } h.un('remue', { repos: 16 }); }
const deux = (h) => [h.acteur('ravaleur', h.pres('zelie', 2.6, -0.5)), h.acteur('ravaleur', h.pres('zelie', 2.9, -0.9), { nom: 'L’autre', role: 'L’autre' })];
const xz = (p) => [p.x, p.z, p.cap, p.y];
