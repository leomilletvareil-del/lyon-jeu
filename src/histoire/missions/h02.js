// h02 « L'oreille » — Fine rentre à pied. On lui vole sa boîte, poliment. Elle entend tout, y compris une porte qui respire.
import { aide } from '../recit.js';

export default {
  id: 'h02', ossature: 'poursuite à pied et écoute', titre: 'L’oreille', icone: 'P', de: 'inconnu', genre: 'histoire', une: true, apres: ['h01'], desc: 'La pluie s’arrête, la nuit tombe. Fine rentre à pied, la boîte sous le bras. Derrière elle, trois pas.',
  *recit(m) {
    const h = aide(m, 'h02'), J = m.P.J; yield* h.devient('fine', { texte: 'Vendredi 6 novembre, 18 h 30', lieu: 'pont_bonaparte', heure: 18.5, ambiance: 'heuredoree' }); m.decor({ foule: 1 });
    // trois pas derrière elle
    const b0 = h.pres('pont_bonaparte', 13, Math.PI), S = h.figurants(2, b0, { rayon: 3 }), basile = h.acteur('basile', b0); for (const a of [...S, basile]) a.suit?.(J, 11); m.jeu.personnages && (m.jeu.histoire?.apprend?.('oreille')); h.joue('pont'); yield* h.marche([-331, -238, -2.6], 'Rentre à Saint-Georges par le pont. Tends l’oreille (X)', { rayon: 6 });
    // pardon, excusez-moi, je prends ça, merci
    basile.place?.(...xz(h.pres(J, 1.6, 0.6))); basile.regarde?.(J); yield* h.scene('arrache', { plans: { 0: { cadre: 'duo', sur: basile, avec: h.moi() }, 2: { cadre: 'large', sur: basile, dist: 6 } } }); for (const a of S) a.arrete?.(); h.save('boite', 'volee'); yield* h.point('vol', () => basile.place?.(...xz(h.pres(J, 6, 0))));
    h.cause('course', { apres: 1.2, ecart: 1.4 }); basile.place?.(...xz(h.pres(J, 5, 0))); yield* h.talonne(basile, [[-360, -352], [-363, -420], 'longue_a'], { ligne: 'Rattrape le jeune homme qui s’excuse' }); basile.place?.(...xz(h.pt('longue_b')));

    // trois portes, une seule respire
    h.bavarde?.arrete(); const L = h.pt('longue_a'), P = { nord: [L.x + 0.3, L.z - 5.2, L.cap], sud: [L.x - 0.5, L.z + 5.2, L.cap], longue: 'longue_a' }; yield* m.va(L, { pied: true, libre: true, rayon: 9, texte: 'Il est entré quelque part' }); yield* h.joue('trois_portes'); m.jeu.bus.emet('oreille', { indice: L });
    for (const vues = new Set(); ;) { const k = yield* h.agitUn(Object.fromEntries(Object.entries(P).map(([q, ref]) => [q, { ref, texte: 'Coller l’oreille à la porte', si: () => !vues.has(q) }])), { ligne: 'Écoute aux portes', r: 1.7 }); if (k === 'longue' || m.rapide) break; vues.add(k); yield* h.un('mauvaise_porte'); }
    yield* h.joue('bonne_porte');

    // la Longue Traboule, la rue du Bœuf, une cour sans issue
    yield* h.ellipse('La Longue Traboule', { lieu: 'longue_b' }); yield* h.point('traboule', () => basile.place?.(-436, -500)); basile.place?.(-438, -497); h.cause('traboule', { apres: 1.5, ecart: 1.2 }); yield* h.talonne(basile, [[-425, -516], [-406, -536], [-398, -547]], { ligne: 'Il fatigue. Toi non' }); basile.place?.(...xz(h.pres('cour_basile', 1.8, 0)));
    yield* h.agit([-398.5, -546, 0], 'Pousser la porte', { ligne: 'Il a poussé cette porte', r: 3.5 }); yield* h.ellipse('', { lieu: 'cour_basile' }); try { basile.posture = 'assis'; } catch { /* corps simple */ } yield* h.agit(basile, 'S’approcher', { ligne: 'Une cour en cul-de-sac', r: 4 }); yield* h.scene('cour', { plans: { 0: { cadre: 'dessus', sur: basile, avec: h.moi(), dist: 6 }, 1: { cadre: 'face', sur: h.moi(), avec: basile, h: 1.1 } } });
    const c = yield* m.choix('Son inhalateur est sous ton pied', [{ cle: 'rendu', texte: 'Le lui rendre' }, { cle: 'vide', texte: 'Prendre la boîte et partir' }, { cle: 'frappe', texte: 'Le frapper' }], { secondes: 9, defaut: 'rendu' }); h.save('basile', c || 'rendu'); m.jeu.bus.emet('decision', { cle: 'basile', valeur: c });
    if (c === 'frappe') { h.moi().joue('proteste', { duree: 1 }); try { basile.posture = 'a_terre'; } catch { /* corps simple */ } } yield* h.scene({ rendu: 'cour_rend', vide: 'cour_laisse', frappe: 'cour_frappe' }[c] || 'cour_rend'); yield* h.scene('aveux'); h.save('boite', 'rendue');

    // l'atelier : quelqu'un joue, juste, et mal
    yield* h.ellipse('Rue Saint-Georges', { lieu: [-512, -146, 0], heure: 21.4, ambiance: 'nuit' }); basile.retire?.(); m.jeu.bus.emet('piano', { x: -511, z: -99, joue: true }); yield* h.point('atelier'); h.joue('atelier'); const pts = ['atelier_fine:piano_1', 'atelier_fine:piano_2', 'atelier_fine:etabli', 'atelier_fine:bureau', 'atelier_fine:piano_3', 'atelier_fine:lit'];
    const G = [0, 1, 2].map((i) => h.acteur('portegant', pts[i * 2], { nom: 'Un homme en gants' })), edmond = h.acteur('edmond', h.pres('atelier_fine:piano_1', 0.8, Math.PI)); yield* h.entre('atelier_fine', 'Rentre chez toi, sans bruit'); G.forEach((a, i) => h.ronde(a, [pts[i * 2], pts[i * 2 + 1], pts[(i * 2 + 3) % 6]], { pause: 5 })); const fond = h.fond('gants', { ecart: 3 });
    const D = h.discret({ gardes: G, vue: 7.5, ouie: 3.6, dur: 0.85, mot: 'assomme', inquiet: () => h.un('repere', { repos: 9 }), vu: () => h.rate('echec_repere') }); yield* h.agit('atelier_fine:tabouret', 'Ouvrir le tabouret', { ligne: 'Reprends ton diapason et ton carnet, dans le tabouret. Lentement', maintien: 2.6, r: 1.6 }); fond.arrete(); h.joue('carnet'); D.arrete();
    for (const a of G) a.arrete?.(); yield* h.marche(edmond, 'L’homme au piano ne s’est pas retourné', { rayon: 2.4 }); yield* h.scene('edmond', { plans: { 0: { cadre: 'epaule', sur: h.moi(), avec: edmond }, 6: { cadre: 'face', sur: edmond, avec: h.moi() } } }); m.jeu.bus.emet('piano', { joue: false });
    const E = h.pt('comtesse'); for (const a of [...G, edmond]) if (!a.assomme) a.va?.(E.x, E.z); yield* h.agit('atelier_fine:telephone', 'Téléphoner', { ligne: 'Tu ne connais qu’un numéro', r: 1.8 }); yield* h.tel('appel'); if (c === 'rendu') h.apres('apres_basile', 70); yield* h.sort(); return h.fin(0);
  },
};
const xz = (p) => [p.x, p.z, p.cap, p.y];
