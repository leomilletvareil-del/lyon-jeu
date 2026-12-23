// s13 « Contenu » — Ben filme. Cinq cascades dans l'ordre que l'on veut, en quatre minutes, sans que Ben rende son petit déjeuner.
import { aide } from '../recit.js';
const LISTE = { escalier: 'un escalier', derape: 'un long dérapage', frole: 'cinq voitures frôlées', vite: 'quatre-vingt-dix à l’heure', recule: 'soixante mètres en marche arrière' };

export default {
  id: 's13', ossature: 'cascades libres, passager malade', titre: 'Contenu', icone: 'C', de: 'ben', genre: 'annexe', une: true, apres: ['h03'], personnage: 'zef', depart: 'colbert', desc: 'BenDérape, épisode quarante et un. Cinq cascades, quatre minutes, une seule prise. Il a mangé des céréales.',
  *recit(m) {
    const h = aide(m, 's13'), J = m.P.J, j = m.jeu; if (h.d('colbert') > 60) yield* h.ellipse('Place Colbert', { lieu: 'colbert' }); const ben = h.acteur('ben', h.pres('colbert', 1.6, 0.3)); h.range(); yield* h.scene('rendezvous', { plans: { 0: { cadre: 'face', sur: ben, avec: h.moi(), dist: 1.3 }, 1: { cadre: 'duo', sur: ben, avec: h.moi() }, 5: { cadre: 'face', sur: h.moi(), avec: ben } } });
    let v = j.vehicules.joueur; if (!v || Math.hypot(v.x - J.x, v.z - J.z) > 60 || v.etat === 'epave') v = h.voiture('colbert@auto', { modele: ['compacte', 'citadine', 'berline'], couleur: '#c0392b' }); if (J.pied) yield* m.vole(v, { texte: 'Au volant' }); ben.monte?.(v, 'passager', { vite: true }); yield* h.point('depart', () => { j.joueur.attache?.(v); ben.monte?.(v, 'passager', { vite: true }); }); h.huisClos(); m.chrono(240, { texte: 'La batterie', echec: h.texte('echec_temps') });
    const fait = new Set(); let mal = 0.12, tD = 0, tV = 0, dR = 0, n = 0, calme = 0, dernier = 0; const vus = new Map(), reussit = (k) => { if (fait.has(k)) return; fait.add(k); calme = 0; h.un(k, { urgent: true }); j.son?.('photo'); m.P.ui.toast?.(`Filmé : ${LISTE[k]}. ${fait.size} sur 5.`, 3); };
    m.epreuveEssai = () => { const k = Object.keys(LISTE).find((q) => !fait.has(q)); if (k && (dernier -= m.dt) <= 0) { dernier = j.faux ? 3 : 0.5; reussit(k); } };
    while (!m.rapide && fait.size < 5) {
      const dt = m.dt, a = Math.abs(J.v || 0), V = j.V, vf = V?.vf ?? J.v, e = j.W.surRue?.(J.x, J.z, 4)?.e; if (!J.pied) {
        if (e && e.t >= 8 && a > 4.5) reussit('escalier'); tD = (J.glisse || 0) > 0.32 && a > 8 ? tD + dt : Math.max(0, tD - dt * 0.4); if (tD > 2.4) reussit('derape'); tV = a > 25 ? tV + dt : 0; if (tV > 0.8) reussit('vite'); dR = vf < -2.5 ? dR - vf * dt : a > 6 && vf > 0 ? 0 : dR; if (dR > 60) reussit('recule');
        if (a > 11) for (const c of j.circulation?.cars || []) { const d = Math.hypot(c.x - J.x, c.z - J.z); if (d < 3.7 + ((c.L || 4.5) - 4) / 2) { if (!vus.has(c)) vus.set(c, true); } else if (vus.get(c) === true && d > 7) { vus.set(c, false); if (!c.choc && ++n >= 5) reussit('frole'); } }
        const lat = Math.abs(J.ayl || 0); mal += ((lat > 5 ? (lat - 5) * 0.012 : 0) + ((m.choc || 0) > 4 ? 0.05 / Math.max(dt, 0.01) * dt : 0) - 0.016) * dt * (lat > 5 ? 1.4 : 1); if (a < 3) mal -= 0.03 * dt; }
      mal = m.borne(mal, 0, 1); m.jauge('estomac', { valeur: mal, texte: 'L’estomac de Ben', couleur: mal > 0.7 ? 'var(--rouge)' : '#7fae7f' }); if (mal > 0.62) h.un('malaise', { repos: 15 }); if (mal >= 1 && !(j.faux || m.P.muet)) h.rate('echec_malaise'); if ((calme += dt) > 26) { calme = 6; h.un('relance', { repos: 18 }); } if (v.etat === 'epave') h.rate('echec_malaise');
      m.ligne = 'Fais-lui des images'; m.extra = Object.entries(LISTE).filter(([k]) => !fait.has(k)).map(([, t]) => t).join(', '); yield;
    }
    m.epreuveEssai = null; m.extra = ''; m.chrono(null); m.jauge('estomac', null); h.huisClos(false); yield* m.va({ x: J.x, z: J.z }, { rayon: 400, arret: true, texte: 'Arrête-toi. Vite' }); yield* h.point('fin', () => j.joueur.attache?.(v)); ben.descend?.(); yield* h.scene('fin', { vers: ben, camera: { cadre: 'large', sur: ben, dist: 4 } }); return h.fin(600);
  },
};
