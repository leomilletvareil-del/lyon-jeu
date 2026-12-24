// s10 « Ruban » — Trois inaugurations en neuf minutes. L'adjoint ne sait pas s'arrêter de parler : on tousse quand il reprend son souffle, jamais au milieu d'une phrase, sinon il recommence.
import { aide } from '../recit.js';
import { objet, toile, chauffe } from '../accessoires.js';
const ETAPES = [['banc', 'sathonay', 'Place Sathonay : un banc', 'discours_banc'], ['vue', 'gourju', 'Place Antonin-Gourju : une vue', 'discours_vue'], ['rien', 'celestins', 'Place des Célestins : un emplacement', 'discours_rien']];

export default {
  id: 's10', ossature: 'conduite contre la montre, couper la parole', titre: 'Ruban', icone: 'O', de: 'clappier', genre: 'annexe', une: true, apres: ['h12'], personnage: 'zef', depart: 'terreaux', desc: 'Un adjoint, trois inaugurations, neuf minutes, une seule paire de ciseaux. L’ancien chauffeur a démissionné pendant le discours sur l’écoute.',
  *recit(m) {
    const h = aide(m, 's10'), J = m.P.J, j = m.jeu, essai = !!(m.P.muet || j.faux); if (h.d('terreaux') > 60) yield* h.ellipse('Place des Terreaux, dix heures cinquante', { lieu: 'terreaux', heure: 10.8 }); chauffe(h, 'potelet', 'banc', 'souche'); const cl = h.acteur('clappier', h.pres('terreaux', 1.7, 0.2)); h.range();
    yield* h.scene('rendezvous', { plans: { 0: { cadre: 'large', sur: cl, avec: h.moi(), dist: 4.5 }, 1: { cadre: 'face', sur: h.moi(), avec: cl }, 2: { cadre: 'face', sur: cl, avec: h.moi(), dist: 1.3 }, 5: { cadre: 'duo', sur: h.moi(), avec: cl }, 6: { cadre: 'face', sur: cl, avec: h.moi() }, 8: { cadre: 'face', sur: cl, avec: h.moi(), dist: 1.05 } } });
    let v = j.vehicules.joueur; if (!v || Math.hypot(v.x - J.x, v.z - J.z) > 70 || v.etat === 'epave' || /moto|scooter|velo/.test(v.modele || '')) v = h.voiture('terreaux@auto', { modele: ['berline', 'break', 'compacte'], couleur: '#16181c' }); if (J.pied) yield* m.vole(v, { texte: 'La voiture de l’adjoint' }); cl.monte?.(v, 'passager', { vite: true }); yield* h.point('depart', () => { j.joueur.attache?.(v); cl.monte?.(v, 'passager', { vite: true }); });
    const casse = h.chaque(() => { if (v.etat === 'epave' && !m.rapide) h.rate('echec_voiture'); }); let total = 0, x = J.x, z = J.z; for (const [, l] of ETAPES) { const p = h.pt(l + '@auto'); total += m.memo(() => m.P.trajet({ x, z }, p)) || Math.hypot(p.x - x, p.z - z) * 1.4; x = p.x; z = p.z; } m.chrono(Math.round(total / 8.2 + 3 * 27 + 40), { texte: 'La presse s’impatiente', echec: h.texte('echec_temps') });

    for (const [i, [cle, lieu, texte, bloc]] of ETAPES.entries()) {
      // le décor de l'inauguration : deux potelets, un ruban, onze personnes qui passaient par là
      const Q = h.pt(lieu), s = Math.sin(Q.cap), c = Math.cos(Q.cap), au = (a, b, cap = Q.cap) => ({ x: Q.x + s * a + c * b, z: Q.z + c * a - s * b, cap }), y = j.W.h(Q.x, Q.z), O = [objet(h, 'potelet', au(2.2, -1.5)), objet(h, 'potelet', au(2.2, 1.5)), toile(h, 'tricolore', { ...au(2.2, 0, Q.cap + Math.PI), y: y + 0.84 }, { L: 3, H: 0.1 }), cle === 'banc' ? objet(h, 'banc', au(3.4, 0, Q.cap + Math.PI)) : cle === 'vue' ? objet(h, 'souche', au(3.3, 0)) : null], foule = h.figurants(8, au(-1.6, 0), { rayon: 3.4 }), but = au(1.2, 0.9);
      const f = h.cause('route_' + cle, { apres: 2, ecart: 0.5, avec: cl }); yield* m.va(h.pt(lieu + '@auto'), { rayon: 13, arret: true, texte }); f.arrete?.(); yield* h.point('ruban_' + i, () => j.joueur.attache?.(v)); for (const a of foule) a.regarde?.({ x: au(2, 0).x, z: au(2, 0).z });
      if (!m.rapide) { cl.descend?.(); const p = au(1.35, -0.55, Q.cap + Math.PI); if (essai) cl.place?.(p.x, p.z, p.cap); else cl.va?.(p.x, p.z, { allure: 'trot', cap: p.cap }); } yield* h.marche(but, 'Rejoins le ruban', { rayon: 2.1 }); if (!m.rapide) { const p = au(1.35, -0.55, Q.cap + Math.PI); if (Math.hypot(cl.x - p.x, cl.z - p.z) > 2) cl.place?.(p.x, p.z, p.cap); h.vers(cl, { x: au(-2, 0).x, z: au(-2, 0).z }); }
      const fond = h.fond('foule', { ecart: 9, r: 20 }); yield* discours(h, bloc, cl, essai); fond.arrete?.();
      yield* h.agit(au(1.5, 0.2), 'Couper le ruban', { ligne: 'Maintenant ! Coupe !', r: 3.2, geste: 'ramasse' }); O[2]?.retire?.(); if (!m.rapide) { const g = toile(h, 'tricolore', { ...au(2.1, -0.9, Q.cap + Math.PI), y: y + 0.02 }, { L: 1.2, H: 0.1 }); void g; for (const a of foule) if (Math.random() < 0.6) a.joue?.('applaudit', { duree: 2.4 }); j.son?.('photo'); } yield* h.un('coupe', { urgent: true });
      if (i < 2) { yield* m.vole(v, { texte: 'En voiture ! Il parle encore' }); cl.monte?.(v, 'passager', { vite: true }); yield* h.point('suite_' + i, () => { j.joueur.attache?.(v); cl.monte?.(v, 'passager', { vite: true }); }); } if (i < 2) h.fil(function* () { yield* this.m.attend(9); for (const a of foule) a.retire?.(); for (const o of O) o?.retire?.(); });
    }
    m.chrono(null); casse(); yield* h.scene('fin', { plans: { 0: { cadre: 'face', sur: cl, avec: h.moi() }, 1: { cadre: 'face', sur: h.moi(), avec: cl }, 2: { cadre: 'face', sur: cl, avec: h.moi(), dist: 1.15 }, 3: { cadre: 'duo', sur: h.moi(), avec: cl } } }); return h.fin(800);
  },
};

/** Il parle. Entre deux phrases, il respire (un peu plus d'une seconde) : tousser à ce moment-là lui fait sauter la phrase suivante ; tousser pendant une phrase la lui fait recommencer. La dernière se dit toujours. */
function* discours(h, bloc, cl, essai) {
  const m = h.m, j = h.jeu, L = h.l(bloc); if (m.rapide) return; let appui = false, souffle = false; const inv = j.invites.point({ x: cl.x, z: cl.z, r: 7, priorite: 4, texte: 'Tousser', action: () => (appui = true) }); m.defait.push(() => inv.retire()); m.ligne = 'Tousse (E) quand il reprend son souffle';
  let reprises = 0; for (let i = 0; i < L.length; i++) {
    const dernier = i === L.length - 1; inv.x = cl.x; inv.z = cl.z; appui = false; souffle = false; inv.texte = 'Tousser'; const D = Math.max(1.4, L[i].texte.length * 0.062); let t = 0; cl.joue?.(i % 2 ? 'parle2' : 'parle', { duree: D }); const f = h.dis(L[i]);
    while (!f.fini) { t += m.dt; m.jauge('discours', { valeur: Math.min(1, t / D), texte: 'Il parle', couleur: 'var(--rouge)' }); if (appui && t > 0.5 && !dernier && reprises < 3) { reprises++; j.dialogues?.coupe?.(); yield* h.un('tousse', { urgent: true }); yield* h.un('reprend', { urgent: true }); i--; appui = false; t = -1; break; } yield; } if (t === -1) continue; if (dernier) break;
    souffle = true; inv.texte = 'Tousser, maintenant'; appui = false; let r = 0; const S = 1.35; while (r < S && !appui) { r += m.dt; m.jauge('discours', { valeur: 1 - r / S, texte: 'Il respire : tousse !', couleur: '#5fae7a' }); if (essai && r > 0.3 && i % 2) appui = true; yield; }
    if (appui) { souffle = false; m.jauge('discours', { valeur: 0, texte: 'Il a perdu le fil', couleur: '#5fae7a' }); yield* h.un('tousse', { urgent: true }); if (i < L.length - 2) i++; }
  } m.jauge('discours', null); inv.retire(); m.ligne = '';
}
