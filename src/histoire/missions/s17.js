// s17 « Ça retombe » — Quatre bagues à reprendre sans que personne s'en aperçoive. On approche dans le dos, on fait glisser, on lâche dès que la tête se tourne.
import { aide } from '../recit.js';
import { objet } from '../accessoires.js';
const CIBLES = [['josiane', 'terme', 'passante', 'Josiane', 'female-agee-03', 'telephone', 'Rue Terme : une femme au téléphone, la main tendue'], ['bernard', 'chardonnet', 'passant', 'Bernard', 'male-adult-13', 'boit', 'Place Chardonnet : un monsieur qui parle à son sandwich'], ['agente', 'rue_burdeau', 'passante', 'L’agente', 'female-adult-05', 'telephone', 'Rue Burdeau : une agente de très bonne humeur']], angle = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));

export default {
  id: 's17', libres: ['retour_dit', 'apres'], ossature: 'pickpocket à l’envers, un deux trois soleil', titre: 'Ça retombe', icone: 'M', de: 'gontran', genre: 'annexe', une: true, apres: ['h08'], personnage: 'fine', depart: 'sathonay', desc: 'Le vent du midi souffle, Gontran s’ouvre. Il a demandé quatre personnes en mariage en une heure. Le vent est tombé. Elles ont dit oui.',
  *recit(m) {
    const h = aide(m, 's17'), J = m.P.J, j = m.jeu, essai = !!(m.P.muet || j.faux); if (h.d('sathonay') > 60 || j.heure < 8 || j.heure > 18) yield* h.ellipse('Place Sathonay, quinze heures', { lieu: 'sathonay', heure: 15 }); h.range(); m.decor({ foule: 0.5 }); const go = h.acteur('gontran', h.pres('sathonay', 1.6, 0.3)); yield* h.scene('rendezvous', { plans: { 0: { cadre: 'face', sur: go, avec: h.moi(), dist: 1.4 }, 1: { cadre: 'face', sur: h.moi(), avec: go }, 2: { cadre: 'duo', sur: go, avec: h.moi() }, 3: { cadre: 'face', sur: h.moi(), avec: go }, 6: { cadre: 'face', sur: go, avec: h.moi(), dist: 1.2 }, 8: { cadre: 'face', sur: h.moi(), avec: go, dist: 1.15 } } }); h.cause('consigne', { apres: 1 }); yield* h.point('parti');

    // trois personnes qui ne se doutent de rien
    for (const [i, [bloc, lieu, qui, nom, avatar, geste, ligne]] of CIBLES.entries()) {
      const Q = h.pt(lieu), p = h.pres(lieu, 1.2, 2.4), a = h.acteur(qui, { ...p, cap: adosse(j.W, p, (Q.cap || 0) + 0.4) }, { nom, avatar }); try { a.joue?.(geste, { duree: 900, boucle: true }); } catch { /* corps simple */ } yield* m.va({ x: Q.x, z: Q.z }, { libre: true, rayon: 11, texte: ligne }); yield* bague(h, a, bloc, essai); yield* h.point('bague_' + i, () => {}); try { a.finGeste?.(true); } catch { /* corps simple */ } j.son?.('metal', 0.25); if (!m.rapide) { m.P.ui.toast?.(`${i + 1} bague${i ? 's' : ''} sur 4`, 3); yield* m.attend(essai ? 0.1 : 1.1); a.regarde?.(null); } yield* h.joue(bloc + '_fait');
    }
    // la quatrième l'attendait
    const Q = h.pt('colbert'), si = h.acteur('passante', { x: Q.x, z: Q.z, cap: Q.cap }, { nom: 'Simone', avatar: 'female-agee-09' }); objet(h, 'banc', { x: Q.x - Math.sin(Q.cap) * 0.12, z: Q.z - Math.cos(Q.cap) * 0.12, cap: Q.cap }); try { si.posture = 'assis'; } catch { /* corps simple */ } si.fixe = true; yield* h.marche({ x: Q.x + Math.sin(Q.cap) * 1.5, z: Q.z + Math.cos(Q.cap) * 1.5, cap: Q.cap + Math.PI }, 'Place Colbert : une dame sur un banc', { rayon: 1.9 });
    yield* h.scene('simone', { plans: { 0: { cadre: 'face', sur: si, avec: h.moi(), dist: 1.5 }, 1: { cadre: 'face', sur: h.moi(), avec: si }, 2: { cadre: 'face', sur: si, avec: h.moi(), dist: 1.3 }, 3: { cadre: 'face', sur: h.moi(), avec: si, dist: 1.2 }, 4: { cadre: 'face', sur: si, avec: h.moi(), dist: 1.15 } } }); yield* h.point('quatre');

    yield* h.marche(go, 'Rapporte les bagues à Gontran', { rayon: 3 }); const G = { cadre: 'face', sur: go, avec: h.moi(), dist: 1.3 }, F = { cadre: 'face', sur: h.moi(), avec: go, dist: 1.25 }; yield* h.scene('retour', { plans: { 0: G, 1: F, 2: G, 3: F, 4: { ...G, dist: 1.1 }, 5: F } }); const dit = (yield* m.choix('Elle a dit : dites-lui rien', [{ cle: 'tait', texte: 'Ne rien dire' }, { cle: 'dit', texte: 'Lui dire quand même' }], { defaut: 'tait' })) === 'dit'; if (dit) { yield* h.scene('retour_dit', { plans: { 0: { ...G, dist: 1.1 }, 1: F, 2: { ...G, dist: 1.05 } } }); h.apres('apres', 600); } h.save('simone', dit ? 'dit' : 'tait'); return h.fin(1100);
  },
};

/** le cap le plus proche de c qui laisse deux mètres libres derrière : il faut pouvoir passer dans son dos */
const adosse = (W, p, c) => { for (let i = 0; i < 16; i++) { const g = c + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4, x = p.x - Math.sin(g) * 1.9, z = p.z - Math.cos(g) * 1.9; if (!W.batimentA(x, z) && !W.surEau?.(x, z) && W.murs.rayon(p.x, p.z, x, z) > 0.99) return g; } return c; };

/** elle vaque ; de temps en temps, elle se méfie (les yeux d'abord), puis elle se retourne. On tient tant qu'elle ne regarde pas. */
function* bague(h, a, bloc, essai) {
  const m = h.m, J = h.J, cap = a.cap || 0; if (m.rapide) return; let prog = 0, vus = 0, etat = 'calme', t = 3.4; const f = h.fond(bloc, { ecart: 5, r: 16 }), vie = h.chaque((dt) => { if (h.jeu.sceneActive || (t -= dt) > 0) return; if (etat === 'calme') { etat = 'alerte'; t = 0.8; a.regarde?.(J); } else if (etat === 'alerte') { etat = 'regarde'; t = 1.2 + m.hasard(); } else { etat = 'calme'; t = 2.4 + m.hasard() * 3.2; a.regarde?.(null); } });
  const ici = { x: a.x - Math.sin(cap) * 0.95, z: a.z - Math.cos(cap) * 0.95, cap }; yield* h.tient(ici, (dt, tenu) => {
    const d = Math.hypot(J.x - a.x, J.z - a.z), dos = angle(Math.atan2(J.x - a.x, J.z - a.z) - cap) > 1.15; if (tenu && d < 2.1) { if (etat === 'regarde' || !dos) { vus++; etat = 'calme'; t = 4.5; prog = Math.max(0, prog - 0.4); a.regarde?.(J); h.un('vu', { urgent: true }); if (vus >= 4 && !essai) h.rate('echec_vu'); } else prog += dt / 2.8; } else prog = Math.max(0, prog - dt * 0.02);
    m.jauge('bague', d < 6 ? { valeur: Math.min(1, prog), texte: etat === 'calme' ? (dos ? 'Doucement' : 'Passe dans son dos') : etat === 'alerte' ? 'Attention' : 'Ne bouge plus', couleur: etat === 'calme' ? '' : 'var(--rouge)' } : null); return prog >= 1;
  }, { ligne: 'Fais glisser la bague, dans son dos', texte: 'Faire glisser la bague (reste appuyé)', lache: 'Lâche si on te regarde', r: 1.35, doux: () => etat !== 'calme' });
  vie(); f.arrete?.(); m.jauge('bague', null); a.regarde?.(null);
}
