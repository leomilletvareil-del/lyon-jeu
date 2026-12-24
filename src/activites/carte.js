// Les activités sur la mini-carte et la grande carte. Si l'équipe JEU lit `jeu.epingles`, on s'en sert ; sinon on dessine par-dessus, sans toucher à ses fichiers.
import { pastille } from '../jeu/interface/icones.js';
export function brancheCarte(jeu, A) {
  if (typeof document === 'undefined') return; if (Array.isArray(jeu.epingles)) { jeu.epingles.push(() => A.points()); return; }
  const mini = jeu.ui?.mini; if (mini?.dessine && !mini.activites) {
    mini.activites = true; const av = mini.dessine.bind(mini); mini.dessine = (dt) => {
      av(dt); if (jeu.partie.m || jeu.W.salle) return; const l = A.visibles; if (!l.length) return; const cv = mini.cv, g = mini.g, J = jeu.J, dpr = Math.min(2, globalThis.devicePixelRatio || 1), R = cv.width / 2, r = R - 7 * dpr, e = mini.e * dpr, rot = Math.PI + mini.a, dy = J.pied ? 0 : r * 0.3, c = Math.cos(rot), s = Math.sin(rot); g.setTransform(1, 0, 0, 1, 0, 0);
      for (const q of l) { if (q.carte === false) continue; const dx = (q.x - J.x) * e, dz = (q.z - J.z) * e, a = dx * c - dz * s, b = dx * s + dz * c + dy, d = Math.hypot(a, b); if (d > r - 9 * dpr || Math.hypot(a, b - dy) < 12 * dpr) continue; pastille(g, R + a, R + b, 7.5 * dpr, q.ic, q.couleur || (A.ouverte(q) ? '#c98a3c' : '#5a5348')); }
    };
  }
  const grande = () => { const G = globalThis.__game?.menu?.g; if (!G?.points || G.activites) return !!G; G.activites = true; G.filtres.activites = true; const av = G.points.bind(G); G.points = () => (G.filtres.activites ? [...av(), ...A.points()] : av()); return true; };
  if (!grande()) { let n = 0; const h = setInterval(() => { if (grande() || ++n > 60) clearInterval(h); }, 1000); }
}
