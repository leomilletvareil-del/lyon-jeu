// h05 « Assemblée générale » — la Mutuelle vote pour savoir si l'on jette Zef par la fenêtre. Suspension de séance : retourner trois voix.
import { aide } from '../recit.js';

export default {
  id: 'h05', ossature: 'services à rendre et vote', titre: 'Assemblée générale', icone: 'C', de: 'solene', genre: 'histoire', une: true, apres: ['h04'], depart: 'voraces', desc: 'Zef. Dix-sept heures, cour des Voraces. Point un, la fuite du toit. Point deux, le pot-au-feu. Point trois : lui.',
  *recit(m) {
    const h = aide(m, 'h05'), J = m.P.J, W = m.jeu.W; void W; yield* h.devient('zef', { texte: 'Lundi 9 novembre, 17 h', lieu: 'voraces', heure: 17, ambiance: 'heuredoree' }); m.decor({ foule: 0.15 }); h.huisClos(); const pt = (d, a) => h.pres('voraces', d, a);
    const S = h.troupe({ solene: pt(2.6, 0), bebert: pt(3.2, 0.6), ludivine: pt(3.4, -0.6), basile: pt(3, 1.1), claudius: pt(5.5, -1.1), ferlay: pt(3.6, -1.5) }); const eux = h.figurants(9, pt(4, 0.2), { qui: 'mutualiste', rayon: 5 }); eux.forEach((a, i) => { a.regarde?.(J); if (i % 2) a.joue?.('ecoute', { boucle: true }); });
    yield* h.scene('ouverture', { plans: { 0: { cadre: 'large', sur: S.solene, avec: h.moi(), dist: 8 }, 1: { cadre: 'face', sur: S.bebert, avec: S.solene }, 4: { cadre: 'large', sur: S.claudius, avec: S.solene, dist: 6 }, 7: { cadre: 'dessus', sur: h.moi(), dist: 8 }, 9: { cadre: 'face', sur: S.bebert, avec: h.moi(), dist: 1.3 }, 14: { cadre: 'duo', sur: S.solene, avec: h.moi() } } });
    yield* h.scene('couloir', { vers: S.basile }); const br = h.save('basile') || 'rendu'; yield* h.scene('basile_' + br, { vers: S.basile }); S.claudius.va?.(...xz(h.pt('gros_caillou'))); S.claudius.retire?.(); const velo = h.voiture([176.5, -1606, 2.6], { modele: 'velo', couleur: '#2c5b9a' }); let voix = br === 'rendu' ? 1 : 0; yield* h.point('suspension');

    // douze minutes, des gens qui ne demandent pas la même chose
    const vote = (n) => { if (n) { voix++; m.P.ui.toast(voix < 3 ? `Une voix de plus : ${voix} sur 3.` : 'Trois voix. Tu peux retourner à la séance.', 3); m.jeu.son?.('piece'); } }; m.chrono(722, { texte: 'Suspension de séance', echec: 'Séance levée. On a voté sans toi.' }); const sonne = () => m.tChrono !== null && m.tChrono < 2; const compte = h.chaque(() => { m.extra = `Voix : ${voix} sur 3`; }), fait = new Set(br === 'rendu' ? ['basile'] : br === 'frappe' ? ['basile'] : []);
    const T = {
      *ferlay() { // un fauteuil Voltaire, avec monsieur Ferlay dedans
        yield* h.joue('ferlay'); velo.x = J.x + 2; velo.z = J.z + 1; yield* m.vole(velo, { texte: 'Prends le vélo-cargo de madame Ferlay' }); let eq = 1, verse = false; const fin = h.chaque((dt) => { if (m.jeu.sceneActive) return; const a = eq; eq = m.borne(eq - (m.choc > 1.2 ? m.choc * 0.05 : 0) - Math.max(0, J.v - 7.5) * 0.05 * dt - Math.max(0, Math.abs(J.ayl || 0) - 3.4) * 0.05 * dt + 0.012 * dt, 0, 1); if (a - eq > 0.06) h.un('ferlay_route', { repos: 4 }); if (eq <= 0) verse = true; m.jauge('fauteuil', { valeur: eq, texte: 'Monsieur Ferlay dort', couleur: eq < 0.35 ? 'var(--rouge)' : '' }); });
        const va = m.va(h.pt('sathonay@auto'), { rayon: 12, texte: 'Descends le fauteuil place Sathonay, sans le verser' }); while (!verse && !va.next().done) yield; fin(); m.jauge('fauteuil', null); m.P.but(null); if (verse) { h.un('ferlay_echec'); return false; } h.acteur('passante', h.pres('sathonay', 2), { nom: 'La sœur', role: 'La sœur' }); yield* h.joue('ferlay_fin'); return true;
      },
      *bebert() { // le voleur est de la famille
        yield* h.joue('bebert'); const b = h.acteur('passant', h.pres('sathonay', 1.6), { nom: 'Le beau-frère', role: 'Le beau-frère' }), v = h.voiture([-150, -1244, 0.4], { modele: 'velo', couleur: '#2456a8' }); yield* m.va(b, { pied: true, libre: true, rayon: 3, texte: 'Un vélo bleu traîne place Sathonay' }); yield* h.joue('beaufrere'); yield* m.vole(v, { texte: 'Prends le vélo de Bébert' }); yield* m.conduit(v, h.pt('voraces@auto'), { texte: 'Rapporte le vélo à Bébert', rayon: 14 }); yield* h.joue('bebert_fin'); return true;
      },
      *ludivine() { // trois ans d'ardoise
        yield* h.joue('ludivine'); const p = h.acteur('passant', h.pres('boules', 1.5), { nom: 'Le président des boules', role: 'Le président des boules', avatar: 'male-adult-05' }); yield* m.va(p, { pied: true, libre: true, rayon: 2.8, texte: 'Va voir les boulistes, place Sathonay' }); yield* h.joue('bar'); const c = yield* m.choix('Deux cent quatorze euros', [{ cle: 'parle', texte: 'Lui expliquer ce que c’est, un vote' }, { cle: 'paie', texte: 'Payer à sa place', prix: 214, bloque: (m.jeu.save.money || 0) < 214 }, { cle: 'casse', texte: 'Casser une chaise' }]); if (c === 'paie' && !m.rapide) m.P.paie(-214, 'Cotisation des boulistes'); if (c === 'casse') m.jeu.son?.('choc', 0.4); yield* h.joue('bar_' + (c || 'parle')); h.save('ardoise', c); return true;
      },
      *claudius() { // une minute trente de géologie ; ne pas s'en aller
        const g = h.acteur('claudius', h.pres('banc_caillou', 1.2)); yield* m.va(h.pt('gros_caillou@auto'), { rayon: 14, texte: 'Claudius est au Gros Caillou' }); yield* m.va(g, { pied: true, libre: true, rayon: 3, texte: 'Écoute Claudius. Jusqu’au bout' }); h.sms('distractions', 9); const f = h.joue('claudius'); let loin = 0; while (!f.fini) { loin = Math.hypot(g.x - J.x, g.z - J.z) > 7 ? loin + m.dt : 0; m.ligne = loin ? 'Reste. Il parle' : 'Écoute Claudius. Jusqu’au bout'; if (loin > 5) { f.arrete(); h.D.vide(); return false; } yield; } yield* h.joue('claudius_fin'); return true;
      },
      *basile() { // quatre minutes avant la grille
        const ph = h.acteur('passante', h.pres('pharmacie', 1.2), { nom: 'La pharmacienne', role: 'La pharmacienne' }); let t = 0; const fin = h.chaque((dt) => (t += dt)); yield* m.va(ph, { pied: true, libre: true, rayon: 3, texte: 'La pharmacie ferme dans quatre minutes' }); fin(); if (t > 240) return false; yield* h.joue('pharmacie'); yield* m.va(S.basile, { pied: true, libre: true, rayon: 3, texte: 'Rapporte son souffle à Basile' }); yield* h.joue('basile_merci'); return true;
      },
    };
    while (fait.size < 5 && !(voix >= 3 && fait.has('assez'))) {
      const C = {}; for (const k of ['basile', 'ferlay', 'bebert', 'ludivine', 'claudius']) if (!fait.has(k)) C[k] = { ref: k === 'claudius' ? h.pres('voraces', 4.6, -1) : S[k], texte: { basile: 'Demander à Basile', ferlay: 'Demander à madame Ferlay', bebert: 'Demander à Bébert', ludivine: 'Demander à Ludivine', claudius: 'Chercher Claudius' }[k] }; if (voix >= 2) C.retour = { ref: S.solene, texte: voix >= 3 ? 'Reprendre la séance' : 'Reprendre la séance (il manque une voix)' };
      const k = yield* h.limite(h.agitUn(voix >= 3 ? { retour: C.retour } : C, { ligne: voix >= 3 ? 'Retourne à la séance' : 'Convaincs trois personnes', r: 2.2 }), sonne); if (!k || k === 'retour') break; fait.add(k); const ok = yield* m.note(h.limite(T[k](), sonne), true); vote(ok); if (sonne()) break; if (m.rapide && ok) void 0; yield* h.point('voix_' + k); if (voix < 3 && Math.hypot(J.x - 165, J.z + 1600) > 60) yield* h.trajet('voraces', 'Remonte à la cour des Voraces', { rayon: 16 });
    }
    const tard = sonne(); m.chrono(null); compte(); m.extra = ''; m.jauge('fauteuil', null); if (tard) yield* h.ellipse('Douze minutes, c’est douze minutes', { lieu: 'voraces' }); else if (Math.hypot(J.x - 165, J.z + 1600) > 40) yield* h.trajet('voraces', 'Retourne à la séance', { rayon: 16 }); yield* m.va(S.solene, { pied: true, libre: true, rayon: 4, texte: 'La séance reprend' });

    // dépouillement
    yield* h.scene('retour'); h.save('voix', voix); if (voix < 2) { yield* h.scene('vote_non'); m.echec('Rez-de-chaussée. Par mesure de clémence.'); } h.acteur('claudius', pt(5, -1)); yield* h.scene(voix >= 3 ? 'vote_large' : 'vote_juste'); if (!m.rapide) m.jeu.histoire?.apprend?.('velo');
    yield* h.ellipse('Plus tard', { lieu: 'voraces', heure: 19.6, ambiance: 'nuit' }); S.solene.place?.(...xz(h.pres(J, 1.3, 0.4))); yield* h.scene('confidence', { plans: { 0: { cadre: 'duo', sur: S.solene, avec: h.moi() }, 5: { cadre: 'face', sur: S.solene, avec: h.moi() } } }); h.apres('apres_basile', 90); return h.fin(0);
  },
};
const xz = (p) => [p.x, p.z, p.cap, p.y];
