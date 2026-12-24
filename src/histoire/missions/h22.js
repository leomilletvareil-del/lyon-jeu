// h22 « Les trois patères » — une chambre sous la Presqu'île. Pas d'ennemi, pas de chrono. On touche à tout, dans l'ordre qu'on veut ; puis quelqu'un ferme la porte.
import { aide } from '../recit.js';
const xz = (p) => [p.x, p.z, p.cap, p.y];
/** ce qu'on peut toucher : [point, ce que dit l'invite, après quoi] */
const OBJETS = { lit: ['lit', 'Toucher la couverture'], rechaud: ['rechaud', 'Regarder le réchaud'], radio: ['radio', 'Tourner le bouton du poste'], projecteur: ['projecteur', 'Soulever le torchon'], etagere: ['etagere', 'Compter les boîtes'], table: ['table', 'Regarder les chaises'], horaire: ['table', 'Regarder le plan, sur la table', 'table'], facture: ['table', 'Déplier le papier, dessous', 'horaire'], tricot: ['lit', 'Regarder dans le panier', 'lit'], mur: ['etagere', 'Poser la main sur la voûte', 'etagere'] };

export default {
  id: 'h22', ossature: 'exploration libre', titre: 'Les trois patères', icone: 'M', de: 'leon', genre: 'histoire', une: true, apres: ['h21'], depart: 'quai_romain', desc: 'Quai Romain-Rolland, une porte que personne n’a mise sur aucune liste. Elle est balayée devant.',
  *recit(m) {
    const h = aide(m, 'h22'), J = m.P.J, C = (p) => 'chambre:' + p, moi = h.moi(), porte = (nom, geste) => { if (!m.rapide) try { Promise.resolve(h.I?.anime?.('chambre', nom, geste)).catch(() => {}); } catch { /* pièce simple */ } };
    yield* h.devient('fine', { texte: 'Nuit du samedi 28 novembre, 1 h', lieu: 'quai_romain', heure: 1, ambiance: 'nuit' }); h.meteo('brouillard', 0.8); h.huisClos(); h.range(); m.decor({ foule: 0.04, circulation: 0.1 }); const zef = h.acteur('zef', h.pres('quai_romain', 1.3, 2.2));
    yield* h.scene('quai', { plans: { 0: { cadre: 'large', sur: moi, avec: zef, dist: 6 }, 1: { cadre: 'face', sur: moi, avec: zef, h: 1.1 }, 4: { cadre: 'face', sur: zef, avec: moi, dist: 1.3 } } }); yield* h.agit('quai_romain', 'Ouvrir la porte de fer', { ligne: 'Encore une serrure', r: 2.4, maintien: 2.4, geste: 'interagit' });

    // sous la Saône, vingt-cinq mètres
    yield* h.ellipse('Sous la Saône', { lieu: C('entree_a') }); try { h.I?.verrouille?.('chambre', 'porte_b', 'Fermée, de l’autre côté'); m.defait.push(() => h.I?.verrouille?.('chambre', 'porte_b', null)); } catch { /* pièce simple */ } zef.place?.(...xz(h.pres(C('entree_a'), 0.9, Math.PI))); h.compagnon(zef, { d: 1.3 }); yield* h.point('couloir'); const mots = h.joue('couloir');
    yield* h.agit(C('porte_a'), 'Pousser la porte', { ligne: 'Au bout du couloir, de la lumière', r: 1.7 }); porte('porte_a', 'ouvre'); yield* h.finit(mots, 3); const P = h.repere(C('table'), 0.55, 27.95, 0); yield* m.attend(1); yield* h.scene('entree', { plans: { 0: { camera: h.vue(P(0.2, 24.6, 0, 1.75), P(0, 30, 0, 0.9), 58) }, 1: { cadre: 'face', sur: moi, avec: zef, dist: 1.2 }, 3: { cadre: 'duo', sur: moi, avec: zef } } }); yield* h.point('chambre');

    // dix choses, dans l'ordre qu'on veut ; au bout de six, un courant d'air
    const vus = new Set(), assez = () => vus.size >= 6; let souffle = false; m.jeu.bus.emet('piano', { joue: false }); while (vus.size < Object.keys(OBJETS).length || !m.rapide) {
      const L = Object.entries(OBJETS).filter(([k, [, , ap]]) => !vus.has(k) && (!ap || vus.has(ap))), choix = Object.fromEntries(L.map(([k, [p, texte]]) => [k, { ref: C(p), texte, r: 1.6 }])); if (assez()) { if (!souffle) { souffle = true; yield* h.joue('courant'); } choix.porte = { ref: P(0, 25.9, 180), texte: 'Fermer la porte', r: 1.6 }; }
      if (!Object.keys(choix).length) break; m.extra = assez() ? '' : ''; const k = yield* h.agitUn(choix, { ligne: assez() ? 'Il y a un courant d’air' : 'Rien ne presse. Regarde', r: 1.6 }); if (k === 'porte' || !k) break; vus.add(k); if (k !== 'mur') moi.joue(k === 'tricot' || k === 'lit' ? 'ramasse' : 'interagit', { duree: 1.4 }); if (k === 'radio') m.jeu.bus.emet('antenne', { actif: true, station: 'Quatre', ici: true }); zef.regarde?.(h.pt(C(OBJETS[k][0]))); yield* h.joue(k); if (k === 'horaire') h.save('monplaisir', true); if (k === 'mur') m.jeu.bus.emet('corde', { note: 'mi' }); yield* m.attend(0.6);
    }

    // la porte se ferme ; une petite lampe s'allume toute seule
    porte('porte_a', 'ferme'); m.jeu.son?.('portiere'); yield* h.point('porte'); const patere = (a, r = 3.3) => [r * Math.cos(a), 28.5 + r * Math.sin(a)], ROUGE = 2.35, GRISE = 2.6, JAUNE = 2.85, Q = P(...patere(GRISE, 2.95), 0, 2.02), lampe = m.rapide ? null : m.jeu.R?.lampes?.ajoute?.([{ x: Q.x, y: Q.y, z: Q.z, couleur: 0xffcf8a, portee: 4.2, intensite: 0.3, halo: 0.2, jour: 1 }]); m.defait.push(() => lampe?.retire?.());
    zef.libre = true; zef.place?.(...xz(P(-0.75, 28.35, -52))); if (!m.rapide) try { const q = P(-0.85, 29.55, -70); m.jeu.joueur.tp(q.x, q.z, q.cap, { pied: true }); } catch { /* joueur simple */ } yield* m.attend(0.8);
    const loin = h.vue(P(0.75, 29.75, 0, 1.62), P(...patere(GRISE), 0, 1.38), 46), pres = (a) => h.vue(P(...patere(a, 1.75), 0, 1.6), P(...patere(a, 3.36), 0, 1.42), 32); m.musique('trois_pateres'); yield* h.scene('pateres', { fixe: true, plans: { 0: { camera: loin }, 1: { cadre: 'face', sur: moi, dist: 1.2 }, 2: { camera: pres(ROUGE) }, 3: { cadre: 'face', sur: zef, dist: 1.2 }, 4: { camera: pres(GRISE) }, 5: { camera: pres(JAUNE), duree: 4.5 }, 6: { cadre: 'face', sur: zef, dist: 1.2 }, 7: { cadre: 'face', sur: moi, dist: 1.15 }, 9: { cadre: 'duo', sur: zef, avec: moi }, 10: { cadre: 'face', sur: moi, dist: 1.05, duree: 3 } }, passable: false });
    m.musique(null); h.save('tiers', true); yield* m.attend(1.2); yield* h.joue('pas'); return h.fin(0, 'bilan', { banniere: false });
  },
};
