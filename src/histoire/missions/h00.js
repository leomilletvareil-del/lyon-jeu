// h00 « Mardi » — prologue. On joue Lucien Passot, dit la Navette, le soir de sa dernière tournée. Personne ne le sait.
import { aide } from '../recit.js';
import { objet } from '../accessoires.js';

export default {
  id: 'h00', ossature: 'tournée, puis calme', titre: 'Mardi', icone: 'T', de: 'mado', genre: 'histoire', une: true, desc: 'Le premier mardi du mois, un homme fait sa tournée. Quatre enveloppes, quatre politesses.',
  *recit(m) {
    const h = aide(m, 'h00'), PARC = [h.modele('populaire', 'ancienne'), h.modele('artisan', 'utilitaire')]; m.decor({ foule: 0.5, circulation: 0.5 }); try { m.jeu.M.vehicules.precharge?.(PARC); } catch { /* parc simple */ } yield* h.ellipse('Mardi 3 novembre, 20 h 40', { lieu: 'bouchon', heure: 20.66, ambiance: 'nuit', qui: 'lucien' }); h.meteo('brouillard', 1);

    // le seuil : elle lui noue son écharpe
    const mado = h.acteur('mado', h.pres('bouchon', 0.95, 0)); yield* h.scene('seuil', { plans: { 0: { cadre: 'duo', sur: h.moi(), avec: mado, dist: 2.4 }, 1: { cadre: 'face', sur: h.moi(), avec: mado }, 2: { cadre: 'face', sur: mado, avec: h.moi(), dist: 1.4 }, 3: { cadre: 'face', sur: h.moi(), avec: mado }, 4: { cadre: 'epaule', sur: mado, avec: h.moi() }, 5: { cadre: 'face', sur: h.moi(), avec: mado, dist: 1.2 }, 6: { cadre: 'large', sur: mado, dist: 6 } } }); mado.va?.(...xz(h.pt('bouchon:comptoir')), { allure: 'marche' });

    // le passage, puis la voiture
    h.cause('passage', { apres: 1.5, ecart: 0.8 }); yield* h.marche('thiaffait_bas', 'Va jusqu’au passage Thiaffait'); const co = h.voiture('cave_burdeau@auto', { modele: PARC[0], couleur: '#17181b', identite: { usure: 0.06, salete: 0.05 } });
    yield* h.traboule('thiaffait', 'Monte par le passage, jusqu’à la rue Burdeau (E)', { sens: 'b' }); yield* m.vole(co, { texte: 'Monte dans Colette, ta voiture' }); h.joue('colette'); h.conseil('voiture', 1); h.conseil('chemin', 14); yield* h.point('colette', () => m.jeu.joueur.attache?.(co));

    // première enveloppe : la Mutuelle
    yield* h.trajet('voraces', 'Première enveloppe : cour des Voraces', { cause: 'route_pentes', apres: 6, ecart: 2, coupe: 75, rayon: 14 }); const V = h.troupe({ solene: h.pres('voraces', 1.7, 0.3), bebert: h.pres('voraces', 2.6, -0.5) }), eux = h.figurants(7, 'voraces', { qui: 'mutualiste', rayon: 6, avatar: undefined });
    yield* h.agit(V.solene, 'Prendre l’enveloppe', { ligne: 'Va voir Solène, devant la cour', r: 2.6 }); yield* h.scene('voraces', { plans: { 0: { cadre: 'large', sur: V.bebert, avec: h.moi(), dist: 7 }, 3: { cadre: 'face', sur: h.moi(), avec: V.solene }, 10: { cadre: 'face', sur: V.solene, avec: h.moi() } } });

    // un jeune homme essoufflé, et toute la cour qui se lève
    const p = h.pres(co, 3.2, Math.PI / 2), basile = h.acteur('basile', p, { role: 'Un jeune homme' }); basile.regarde(m.P.J); yield* h.marche(p, 'Retourne à la voiture', { rayon: 3.4 }); yield* h.scene('voleur', { vers: basile });
    for (const [i, a] of [...eux, V.solene, V.bebert].entries()) { a.regarde?.(basile); a.va?.(...xz(h.pres(basile, 4.5 + (i % 3), i * 0.8)), { allure: 'marche' }); }
    yield* h.scene('fenetres', { plans: { 0: { cadre: 'dessus', sur: basile, dist: 8 }, 1: { cadre: 'face', sur: h.moi(), avec: basile }, 3: { cadre: 'profil', sur: basile, avec: h.moi() } } }); basile.fuit?.(m.P.J, 12); yield* h.point('voraces', () => { for (const a of [...eux, basile]) a.retire?.(); });

    // deuxième : Bienveillance
    const O = h.troupe({ clarisse: h.pres('opera_cote', 1.5, 0.2), loic: h.pres('opera_cote', 2.3, -0.5) }); yield* h.trajet('opera_cote', 'Deuxième enveloppe : derrière l’Opéra', { cause: 'route_opera', apres: 4, ecart: 1.6, coupe: 22, titre: '21 h 15', heure: 21.25 });
    yield* h.agit(O.clarisse, 'Prendre l’enveloppe', { ligne: 'Va voir la jeune femme au grand sourire', r: 2.6 }); yield* h.scene('opera', { plans: { 0: { cadre: 'duo', sur: O.clarisse, avec: h.moi() }, 10: { cadre: 'face', sur: h.moi(), avec: O.clarisse, h: 1.2 } } });

    // troisième : les Mariniers
    const gaston = h.acteur('gaston', h.pres('quai_antoine', 1.4, 0)); yield* h.trajet('quai_antoine', 'Troisième enveloppe : quai Saint-Antoine', { coupe: 18, titre: '21 h 40', heure: 21.66 }); yield* h.agit(gaston, 'Prendre l’enveloppe', { ligne: 'Rejoins Gaston Ravat au bord de l’eau', r: 2.8 }); const Q = h.pt('quai_antoine'); yield* h.scene('gaston', { plans: { 0: { camera: { de: [Q.x + 7.4, 1.9, Q.z + 4.2], a: [Q.x + 5.8, 1.75, Q.z + 2.8], vers: [Q.x - 2, 1.55, Q.z - 0.6], fov: 38 } }, 5: { cadre: 'duo', sur: h.moi(), avec: gaston, dist: 2.6 } } }); yield* h.point('gaston');

    // quatrième : les Soyeux, sous un parapluie
    const edmond = h.acteur('edmond', h.pres('gourju', 1.5, 0)); h.abrite(edmond);
    // un fourgon d'artisan, une échelle, les phares éteints : on ne saura qui c'était que bien plus tard
    m.ligne = 'Quatrième enveloppe : place Antonin-Gourju'; if (!m.rapide) { m.P.but(h.pt('gourju@auto'), {}); const J = m.P.J; while (J.pied) yield; const T = h.trace(); let tT = 0; while (T.L < 62 && !((m.P.muet || m.jeu.faux) && (tT += m.dt) > 9)) yield; const F = [h.suiveur(44, { trace: T })]; T.fin(); F[0].eteint = true; m.musique('poursuite'); h.joue('fourgon'); h.fil(function* () { yield* this.m.attend(9); yield* this.un('fourgon_rue'); }); let choc = 0; const o = h.surChoc(() => { if (m.t > choc && F[0] && Math.hypot(F[0].x - J.x, F[0].z - J.z) < 9) { choc = m.t + 7; h.un('fourgon_choc', { urgent: true }); } }, 2); yield* h.echappe(F, { ligne: 'Sème le fourgon blanc', but: 'gourju@auto', bloque: () => h.rate('fourgon_sac') }); o(); m.musique(null); h.joue('fourgon_seme'); }
    yield* h.roule('gourju', 'Quatrième enveloppe : place Antonin-Gourju'); yield* h.agit(edmond, 'Prendre l’enveloppe', { ligne: 'Rejoins l’homme au parapluie', r: 2.8 }); yield* h.scene('edmond');

    // la petite porte ; la caméra reste dehors
    yield* h.ellipse('', { lieu: [-31.5, -178, -1.6], heure: 22.1, fn: (r) => { if (!r) { const c = h.pt('celestins@auto'); Object.assign(co, { x: c.x, z: c.z, cap: c.cap }); } } }); const D = h.mur('porte_celestins'); objet(h, 'petite_porte', { x: D[0], z: D[1], cap: D[2], y: m.jeu.W.h(D[0] + Math.sin(D[2]) * 0.6, D[1] + Math.cos(D[2]) * 0.6) - 0.02 }); yield* h.agit([D[0] + Math.sin(D[2]) * 0.95, D[1] + Math.cos(D[2]) * 0.95, D[2] + Math.PI], 'Ouvrir la petite porte', { ligne: 'La petite porte, rue de Pazzi', r: 1.8 });
    yield* m.scene([{ camera: { de: [D[0] + Math.sin(D[2]) * 5 + 1.4, 1.5, D[1] + Math.cos(D[2]) * 5], vers: [D[0], 1.3, D[1]], fov: 38 }, duree: 2.4, action: () => { m.jeu.son?.('portiere'); } }, ...h.plans(h.l('porte'), { camera: { de: [D[0] + Math.sin(D[2]) * 3.4 + 0.8, 1.5, D[1] + Math.cos(D[2]) * 3.4], vers: [D[0], 1.4, D[1]], fov: 34 } })]); yield* h.point('porte', () => m.jeu.joueur.attache?.(co));

    // un crochet : une cuisine éclairée, une voix
    yield* h.trajet('helene', 'Reprends la voiture, monte jusqu’à la montée Saint-Barthélemy', { cause: 'route_fourviere', apres: 4, ecart: 2, coupe: 24, titre: '22 h 25', heure: 22.4, rayon: 14 }); const F = h.mur('helene'); yield* h.agit([F[0] + Math.sin(F[2]) * 1.2, F[1] + Math.cos(F[2]) * 1.2, F[2] + Math.PI], 'Sonner', { ligne: 'On t’attend dans une cuisine', r: 2.4 });
    yield* h.facade('cuisine', { porte: F, h: 4.4, recul: 8.5, fenetre: true }); yield* h.ellipse('', { heure: 22.72, ambiance: 'nuit' }); h.joue('dehors'); yield* h.marche('haut_chazeaux', 'Rentre à pied, par la montée des Chazeaux', { rayon: 3 });

    // le téléphone, sous les cloches : on ne saura ce qu'il a dit qu'à la toute fin
    const L = h.l('telephone'), moi = h.moi(), dit = (r) => [{ qui: 'lucien', nom: 'Lucien', voix: 'lucien', parle: moi.parle }, r.texte, { cle: r.cle }], B = h.pt('haut_chazeaux'); m.jeu.bus.emet('cloches', { x: B.x, z: B.z, moins: 15 });
    yield* m.scene([{ camera: { cadre: 'face', sur: moi, dist: 1.5 }, texte: [dit(L[0])], action: () => { moi.joue('telephone', { duree: 14 }); } }, { camera: { de: [B.x + 1.5, 1.7, B.z + 2.6], a: [B.x + 6, 5.5, B.z + 9], vers: [B.x, 1.4, B.z], fov: 38 }, duree: 9, action: () => { moi.parle('…', { duree: 9, muet: true }); m.jeu.son?.('cloches'); } }, { camera: { cadre: 'profil', sur: moi, dist: 1.6 }, texte: [dit(L[1])], duree: 1.2 }]);

    // on descend avec lui
    m.musique('deux_notes'); m.jeu.bus.emet('siffle', { qui: 'lucien', notes: 2, x: B.x, z: B.z }); m.ligne = 'Rentre'; if (!m.rapide) { const x0 = m.P.J.x, z0 = m.P.J.z; m.P.but(h.pt('bas_chazeaux'), { pied: true, libre: true }); let t = 0; while (t < 14 && Math.hypot(m.P.J.x - x0, m.P.J.z - z0) < 17) { t += m.dt; yield; } m.P.but(null); m.jeu.bus.emet('eclairage', { actif: false, raison: '22 h 45' }); yield* m.attend(1.1); }
    m.musique(null); yield* h.ellipse('LYON ENTRE DEUX COLLINES', { fn: () => { m.jeu.bus.emet('titre', {}); } }); yield* h.ellipse('Trois jours plus tard', { lieu: 'garage_paulo', heure: 9.66, ambiance: 'pluie', qui: 'zef' });
    return { gain: 0, banniere: false, texte: 'Il ne garde jamais rien.' };
  },
};
const xz = (p) => [p.x, p.z];
