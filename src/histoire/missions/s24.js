// s24 « Contrejour » — L'aube, un dimanche. Fine et Inès photographient une ville sans personne. Il suffit d'attendre que les gens sortent du cadre.
import { aide } from '../recit.js';
const xz = (p) => [p.x, p.z, p.cap, p.y];
const VUES = [
  { lieu: 'palais', heure: 6.75, vise: { nom: 'la Saône, sans personne', x: -238, z: -300, h: 5 }, bloc: 'vue_un', titre: '' },
  { lieu: 'terreaux', heure: 7.05, vise: { nom: 'la place des Terreaux, sans personne', x: 206, z: -1096, h: 14 }, bloc: 'vue_deux', titre: 'Sept heures, place des Terreaux' },
  { lieu: 'esplanade', heure: 7.35, vise: { nom: 'la ville, sans personne', x: -120, z: -420, h: 4 }, bloc: 'vue_trois', titre: 'Sept heures vingt, tout en haut' },
];

export default {
  id: 's24', ossature: 'photographie, attente', titre: 'Contrejour', icone: 'P', de: 'ines', genre: 'annexe', une: true, apres: ['h11a'], personnage: 'fine', depart: 'palais', desc: 'Inès Carle fait un livre sur une ville où il n’y a personne. Il y a douze minutes pour ça, le dimanche, à l’aube.',
  *recit(m) {
    const h = aide(m, 's24'), J = m.P.J; yield* h.devient('fine', { texte: 'Dimanche, six heures quarante', lieu: 'palais', heure: 6.66, ambiance: 'matin' }); m.decor({ foule: 0.05, circulation: 0.04 }); h.range(); const ines = h.acteur('ines', h.pres('palais', 1.5, 0.6)); yield* h.scene('rendezvous', { plans: { 0: { cadre: 'large', sur: ines, avec: h.moi(), dist: 6 }, 3: { cadre: 'face', sur: h.moi(), avec: ines }, 13: { cadre: 'face', sur: ines, avec: h.moi(), dist: 1.3 } } }); yield* h.scene('consigne', { vers: ines });
    for (const [i, V] of VUES.entries()) {
      if (i) yield* h.ellipse(V.titre, { lieu: V.lieu, heure: V.heure, ambiance: 'matin' }); yield* h.point('vue_' + (i + 1)); const P = h.pres(J, 1.6, 1.3); ines.place?.(...xz(P)); ines.regarde?.(V.vise); const f = h.cause(V.bloc, { apres: 3, ecart: 1.4 }); let ok = false;
      while (!ok) { yield* m.photo(V.vise, { texte: i === 2 ? 'Toute la ville, et personne dedans (G)' : 'Attends que le cadre soit vide, puis photographie (G)' }); const n = m.rapide || m.jeu.faux || m.P.muet ? 0 : dedans(m); ok = !n; if (!ok) { yield* h.un('intrus'); m.extra = n > 1 ? `${n} personnes dans l’image` : 'Quelqu’un dans l’image'; } } m.extra = ''; yield* h.finit(f, 6);
    }
    // dix secondes
    yield* h.point('retardateur'); const R = h.pt('esplanade'), a = h.pres('esplanade', 1.1, 1.6); ines.place?.(...xz(h.pres('esplanade', 3.2, 0))); void R; yield* h.scene('retardateur', { plans: { 0: { cadre: 'duo', sur: ines, avec: h.moi() }, 4: { camera: { cadre: 'large', sur: h.moi(), avec: ines, dist: 5.5 }, action: () => { ines.va?.(...xz(a), { allure: 'marche' }); } }, 5: { cadre: 'large', sur: h.moi(), dist: 5.5 } } }); m.jeu.son?.('photo'); m.jeu.bus.emet('photo', { titre: 'Contrejour', retardateur: true }); yield* h.scene('apres_vue', { vers: ines, plans: { 0: { cadre: 'face', sur: ines, avec: h.moi(), dist: 1.3 }, 2: { cadre: 'face', sur: ines, avec: h.moi(), dist: 1.1 } } });
    h.save('ines', 2); h.apres('apres_ines', 80); return h.fin(300);
  },
};
/** combien de gens, et de voitures en route, sont dans l'image */
function dedans(m) {
  const j = m.jeu, c = j.camera, F = j.systemes?.get?.('gens')?.foule || j.M?.gens?.foule, e = c?.matrixWorldInverse?.elements, p = c?.projectionMatrix?.elements, W = j.W; if (!e || !p) return 0;
  const vu = (x, y, z) => { const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14]; if (Z > -1) return false; return Math.abs((X * p[0]) / -Z) < 0.96 && Math.abs((Y * p[5]) / -Z) < 0.96; }; let n = 0;
  for (const q of F?.gens || []) if (Math.hypot(q.x - c.position.x, q.z - c.position.z) < 55 && vu(q.x, (q.y || 0) + 1, q.z) && W.voit(c.position.x, c.position.z, q.x, q.z)) n++; return n;
}
