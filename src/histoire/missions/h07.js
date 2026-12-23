// h07 « Menu dégustation » — on dîne d'abord. Ensuite on goûte les armes, plat après plat. Puis des gens arrivent, et ce n'est plus un menu.
import { aide } from '../recit.js';
import { Cibles } from '../cibles.js';
const MENU = [['entree', 'pistolet', 60, 5, 13], ['poisson', 'revolver', 24, 6, 15], ['viande', 'pompe', 24, 5, 12], ['fromage', 'precision', 12, 4, 17]];

export default {
  id: 'h07', ossature: 'stand de tir, puis fusillade', titre: 'Menu dégustation', icone: 'C', de: 'grenaille', genre: 'histoire', une: true, apres: ['h06'], depart: 'grenaille', desc: 'Rue du Griffon, tout est fermé sauf une quincaillerie. Le mot de passe est une question de cuisson.',
  *recit(m) {
    const h = aide(m, 'h07'), J = m.P.J, Q = (p) => 'quincaillerie:' + p; yield* h.devient('zef', { texte: 'Mercredi 11 novembre, 19 h', lieu: 'grenaille', heure: 19.1, ambiance: 'nuit' }); h.huisClos(); h.range(); const fine = h.acteur('fine', h.pres('grenaille', 1.3, 2), { camp: 'joueur' }), g = h.acteur('grenaille', h.pres('grenaille', 2, 0)); yield* h.scene('vitrine', { plans: { 0: { cadre: 'large', sur: h.moi(), avec: fine, dist: 5 }, 2: { cadre: 'duo', sur: h.moi(), avec: fine }, 4: { cadre: 'face', sur: g, avec: h.moi(), dist: 1.2 } } });
    yield* h.entre('quincaillerie', 'Entre'); g.place?.(...xz(h.pt(Q('employe')))); fine.place?.(...xz(h.pres(Q('comptoir'), 1, 1.4))); yield* h.marche(g, 'À table', { rayon: 3 }); yield* h.scene('table', { plans: { 0: { cadre: 'duo', sur: g, avec: h.moi() }, 3: { cadre: 'face', sur: g, avec: fine }, 4: { cadre: 'face', sur: h.moi(), avec: g, h: 1.3 }, 6: { cadre: 'face', sur: g, avec: h.moi(), dist: 1.2 } } });
    yield* h.agit(Q('escalier'), 'Descendre', { ligne: 'En bas. C’est un menu' }); yield* h.ellipse('', { lieu: Q('stand') }); g.place?.(...xz(h.pres(Q('stand'), 1.8, 1.7))); fine.place?.(...xz(h.pres(Q('stand'), 2, -1.7))); yield* h.point('stand');

    // le menu : une arme par plat, des assiettes dépareillées qui défilent
    let total = 0, servies = 0; const ass = new Cibles(h, [Q('cible_1'), Q('cible_2'), Q('cible_3')], Q('stand')); for (const [plat, arme, mun, n, s] of MENU) {
      yield* h.joue(plat); h.arme(arme, mun, { prete: plat !== 'entree' }); m.ligne = { entree: 'L’entrée : casse les assiettes', poisson: 'Le poisson : six coups, pas un de plus', viande: 'La viande : de près', fromage: 'Le fromage : prends ton temps' }[plat]; const b = yield* h.epreuve2(ass.service(n, s), n); total += b; servies += n; const k = b / n; yield* h.un(k < 0.4 ? 'note_cru' : k < 1 ? 'note_point' : 'note_cuit'); if (plat === 'poisson' || plat === 'fromage') h.un('conseils');
    } ass.retire(); yield* h.joue('dessert'); h.arme('fumigene', 2, { prend: false }); h.save('menu', servies ? total / servies : 0);

    // une offre publique d'achat
    yield* h.scene('clochette', { camera: { cadre: 'duo', sur: g, avec: h.moi() }, plans: { 1: { cadre: 'face', sur: g, avec: h.moi(), dist: 1.2 }, 7: { cadre: 'face', sur: g, avec: fine, dist: 1.1 } } }); h.arme('pompe', 30); yield* h.ellipse('', { lieu: Q('escalier') }); yield* h.point('fusillade', () => { h.arme('pompe', 30); h.arme('pistolet', 60, { prend: false }); });
    g.entite.invincible = false; g.entite.vie = g.entite.vieMax = 260; m.protege(g, h.texte('echec_grenaille')); g.arme = 'pompe'; fine.arme = 'pistolet'; const fond = h.fond('fusillade', { ecart: 3.4, r: 60 }), E = (p, o) => h.ennemi('portegant', Q(p), { arme: 'pistolet', precision: 0.32, ...o }); if (!m.rapide) { g.suit?.(J, 3); fine.suit?.(J, 2.6); } const aide2 = h.chaque(() => { const c = m.acteurs.find((a) => a.qui === 'portegant' && !a.entite?.mort); if (c && !m.rapide && !g.fantome && (h.tAide = (h.tAide || 0) + 1) % 90 === 0) { m.jeu.combats?.engage(fine, c); m.jeu.combats?.engage(g, c); } });
    yield* m.combat({ vagues: [[E('comptoir'), E('tiroirs'), E('couvert_1')], [E('couvert_2'), E('employe'), E('munitions')], [E('comptoir', { arme: 'pm', vie: 90 }), E('couvert_1')]], camp: 'soyeux', texte: 'Repousse les hommes en gants' }); aide2(); fond.arrete(); for (const a of [g, fine]) { m.jeu.combats?.arrete?.(a); a.arrete?.(); a.arme = null; }

    // dehors, un sourcil
    const f = h.acteur('foulques', h.pres('grenaille', 7, 0.6)); yield* h.sort(); f.fuit?.(J, 12); yield* h.joue('sourcil'); h.range();
    yield* h.ellipse('', { lieu: Q('employe'), heure: 21, ambiance: 'nuit' }); g.place?.(...xz(h.pres(Q('employe'), 1.4))); fine.place?.(...xz(h.pres(Q('employe'), 1.1, 1.3))); f.retire?.(); yield* h.scene('apres', { plans: { 0: { cadre: 'face', sur: h.moi(), avec: fine, h: 1.35 }, 1: { cadre: 'face', sur: fine, avec: h.moi(), dist: 1.5 }, 3: { cadre: 'duo', sur: fine, avec: h.moi(), dist: 3 }, 4: { cadre: 'large', sur: g, avec: h.moi(), dist: 4 }, 6: { cadre: 'duo', sur: g, avec: h.moi() } } });
    h.save('premier_mort', true); h.apres('apres_grenaille', 100); yield* h.sort(); return h.fin(0);
  },
};
const xz = (p) => [p.x, p.z, p.cap, p.y];
