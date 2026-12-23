// h10 « La première porte » — Fine dessous, Zef dessus, dans le brouillard. Il klaxonne, elle écoute. On joue l'un, puis l'autre.
import { aide } from '../recit.js';
import { GISELE } from './h01.js';
import { ecartAngle } from '../../jeu/outils.js';

export default {
  id: 'h10', ossature: 'exploration au son, à deux', titre: 'La première porte', icone: 'T', de: 'solene', genre: 'histoire', une: true, apres: ['h09'], depart: 'cave_burdeau', desc: 'Deux heures du matin, rue Burdeau. Le père avait une cave, et payait ses charges. Zef n’aime pas les endroits étroits.',
  *recit(m) {
    const h = aide(m, 'h10'), J = m.P.J, C = (p) => 'cave:' + p; yield* h.devient('zef', { texte: 'Deux heures du matin', lieu: 'cave_burdeau', heure: 2, ambiance: 'nuit' }); m.decor({ foule: 0.04, circulation: 0.12 }); h.meteo('brouillard', 1); h.range(); const gi = h.voiture('rue_burdeau', GISELE); let fine = h.acteur('fine', h.pres('cave_burdeau', 1, 0.2));
    yield* h.scene('cave', { plans: { 0: { cadre: 'duo', sur: fine, avec: h.moi() }, 5: { cadre: 'face', sur: fine, avec: h.moi(), dist: 1.3 }, 6: { cadre: 'face', sur: h.moi(), avec: fine, dist: 1.4 } } }); fine.retire?.(); m.acteurs.splice(m.acteurs.indexOf(fine), 1); yield* m.vole(gi, { texte: 'Garde la voiture. Faut quelqu’un pour garder la voiture' }); yield* h.point('dessus', () => m.jeu.joueur.attache?.(gi)); yield* h.joue('dessous');

    // au klaxon : fa, un peu bas, à gauche
    const G = [[62, -1392], [122, -1330], [182, -1180]].map(([x, z]) => m.accroche(x, z)); let coups = 0, avant = 1e9, voisin = false, trouve = 0; const ecoute = (e) => {
      if (e.genre !== 'klaxon' || m.rapide) return; const g = G[trouve]; if (!g) return; coups++; const d = Math.hypot(g.x - J.x, g.z - J.z), L = h.l('klaxon'), a = ecartAngle(Math.atan2(g.x - J.x, g.z - J.z), J.cap), r = d < 13 ? L[3] : d > avant + 6 ? L[2] : Math.abs(a) > 0.7 && d < 160 && coups % 2 ? { ...L[0], texte: a > 0 ? L[0].texte : L[0].texte.replace('À gauche', 'À droite') } : L[1]; avant = d; h.dis(r, { urgent: !h.D.c || h.D.c.qui.cle === 'fine' }); if (d < 13) { trouve++; avant = 1e9; m.trouve = trouve; } if (coups === 5 && !voisin) { voisin = true; h.joue('voisin'); }
    }, fin = m.jeu.bus.on('bruit', ecoute); m.defait.push(fin); m.epreuveEssai = (jeu, t) => { if (!m.rapide && trouve < 3 && t - (m.tK || 0) > (m.jeu.faux ? 5 : 1.2)) { m.tK = t; const g = G[trouve], q = [70, 32, 0][(m.nK = (m.nK || 0) + 1) % 3]; if (jeu.J.pied) return; jeu.joueur.pose(g.x + q, g.z, g.cap); jeu.klaxonne(); } };
    h.cause('brouillard', { apres: 5, ecart: 6 }); m.ligne = 'Suis-la d’en haut : klaxonne (H), et écoute ce qu’elle répond'; let seul = 0; for (let k = 0; k < 3; k++) { if (m.rapide) { trouve = k + 1; } while (trouve <= k) { m.extra = coups < 1 ? 'Klaxonne' : `Grille ${k + 1} sur 3`; if (J.pied) m.extra = 'Remonte dans Gisèle'; seul = Math.hypot(G[k].x - J.x, G[k].z - J.z) > 330 ? seul + m.dt : 0; if (seul > 25) h.rate('echec_perdue'); yield; } yield* h.point('grille_' + (k + 1), () => m.jeu.joueur.attache?.(gi)); } m.extra = ''; fin(); m.epreuveEssai = null; h.bavarde?.arrete();

    // dessous : des pleurotes, et trois sociétaires qui les gardent
    yield* h.ellipse('Dessous', { qui: 'fine', lieu: C('escalier') }); const Gd = [C('tonneau_1'), C('tonneau_2'), C('table')].map((p) => h.acteur('mutualiste', p)); Gd.forEach((a, i) => h.ronde(a, [[C('tonneau_1'), C('etabli')], [C('tonneau_2'), C('coffre')], [C('table'), C('couvert_1')]][i], { pause: 7, geste: 'parle' })); const fond = h.fond('champi', { ecart: 3, r: 40 }); yield* h.point('champi');
    const D = h.discret({ gardes: Gd, vue: 6.5, ouie: 3, dur: 0.9, assomme: false, texte: 'Les pleurotes', vu: () => h.rate('echec_pleurote') }); yield* h.agit(C('passage'), 'Se glisser derrière', { ligne: 'Traverse la champignonnière sans rien écraser', r: 1.7 }); D.arrete(); fond.arrete();
    yield* h.joue('trace'); h.save('violette', true); yield* h.agit(C('coffre'), 'Toucher la porte de fer', { ligne: 'Une porte sans poignée', r: 2 }); yield* h.joue('fer'); h.save('ba69', true);

    // la vanne
    yield* h.point('eau'); for (const a of Gd) a.arrete?.(); h.joue('eau'); let eau = 0; const monte = h.chaque((dt) => { if (m.jeu.sceneActive) return; eau += dt / 38; m.jauge('eau', { valeur: eau, texte: 'L’eau monte', couleur: eau > 0.6 ? 'var(--rouge)' : '#6fa8c9' }); if (eau >= 1) h.rate('echec_eau'); }); m.jeu.bus.emet('inondation', { actif: true }); yield* h.agit(C('escalier'), 'Remonter', { ligne: 'Sors de là', r: 2.2, maintien: 1.6 }); monte(); m.jauge('eau', null); m.jeu.bus.emet('inondation', { actif: false });

    // une résurgence
    yield* h.ellipse('Place des Terreaux', { lieu: 'plaque_terreaux', heure: 7, ambiance: 'matin' }); const cl = h.acteur('clappier', h.pres('plaque_terreaux', 1.8, 0)); h.figurants(5, h.pres('plaque_terreaux', 4, 0), { rayon: 2.6 }).forEach((a) => { a.regarde?.(J); a.joue?.('photo', { boucle: true }); }); yield* h.scene('terreaux', { plans: { 0: { cadre: 'large', sur: cl, dist: 6 }, 1: { cadre: 'face', sur: cl, avec: h.moi(), dist: 1.6 }, 2: { cadre: 'duo', sur: h.moi(), avec: cl }, 3: { cadre: 'large', sur: cl, avec: h.moi(), dist: 5 }, 5: { cadre: 'face', sur: h.moi(), avec: cl, h: 1.3 } } });
    const T = h.pt('terreaux@auto'), g2 = h.voiture([T.x, T.z, T.cap], GISELE), zef = h.acteur('zef', h.pres([T.x, T.z, 0], 2)); yield* h.ellipse('', { fn: async (r) => { if (r) return; m.jeu.joueur.attache(g2); m.jeu.joueur.installe(); zef.monte?.(g2, 'passager', { vite: true }); m.jeu.cam.saut = true; } }); yield* h.scene('chauffage', { camera: h.cabine(g2) }); h.apres('apres_solene', 60); m.jeu.histoire?.apprend?.('portes'); return h.fin(0);
  },
};
