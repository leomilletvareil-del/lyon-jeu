// Un cadrage sur le personnage du joueur (essayage, sport, fauteuil du coiffeur) : la caméra cherche elle-même la direction dégagée, et laisse la place au panneau.
//   const c = cadre(jeu, { angle: 0.4, dist: 2.4, vise: 1.1, cote: 0.5, fov: 36 });  c.regle({ dist: 1.2 });  c.tourne(dx);  c.ferme()
import { borne, mele } from './noyau.js';
export function cadre(jeu, o = {}) {
  const R = { angle: 0.35, dist: 2.5, haut: 0.12, vise: 1.05, cote: 0, fov: 36, libre: true, ...o }, r = () => jeu.marcheur?.r || jeu.J, W = jeu.W, U = {}; let tour = 0, dv = null, ferme = false, a = null, vise = null; const place = (q, h, l) => ({ x: q.x + Math.sin(l) * 0, y: q.y + h, z: q.z });
  const distance = (q, cap, d) => { const s = Math.sin(cap), c = Math.cos(cap); try { const t = W.rayon?.({ x: q.x, y: q.y + R.vise, z: q.z }, { x: s, y: 0, z: c }, d + 0.4, U); if (t && t.t < d + 0.4) return Math.max(0.55, t.t - 0.3); } catch { /* pas de murs lus : on garde la distance voulue */ } return d; };
  /** le côté le plus dégagé autour du personnage, de préférence devant lui */
  const cherche = () => { const q = r(); let b = q.cap + R.angle, bs = -1; for (const d of [R.angle, -R.angle, R.angle + 0.5, -R.angle - 0.5, R.angle + 1.1, -R.angle - 1.1, 2.4, -2.4, Math.PI]) { const l = distance(q, q.cap + d, R.dist), s = l - Math.abs(d) * 0.35; if (s > bs) { bs = s; b = q.cap + d; } } return b; };
  const f = (cam, dt, brut) => {
    if (ferme) return; const q = r(), k = Math.min(1, (brut || dt || 0.016) * 6); if (a === null) { a = R.libre ? cherche() : q.cap + R.angle; if (R.face) q.cap = a - R.angle; /* le personnage se tourne vers nous, un peu de trois quarts */ } const cap = a + tour, d0 = distance(q, cap, R.dist); dv = dv === null ? d0 : d0 < dv ? d0 : mele(dv, d0, k); vise = vise === null ? R.vise : mele(vise, R.vise, k); const s = Math.sin(cap), c = Math.cos(cap), lx = c * R.cote, lz = -s * R.cote, p = place(q, 0, cap);
    cam.up.set(0, 1, 0); cam.position.set(p.x + s * dv, p.y + vise + R.haut, p.z + c * dv); cam.lookAt(p.x - lx * borne(dv / R.dist, 0.4, 1), p.y + vise, p.z - lz * borne(dv / R.dist, 0.4, 1)); if (Math.abs(cam.fov - R.fov) > 0.05) { cam.fov = R.fov; cam.updateProjectionMatrix?.(); }
  };
  jeu.cameraPrise = f; return { regle(n) { Object.assign(R, n); }, tourne(x) { tour += x; }, reprend() { a = null; dv = null; }, get cap() { return (a ?? r().cap + R.angle) + tour; }, ferme() { ferme = true; if (jeu.cameraPrise === f) jeu.cameraPrise = null; jeu.cam.saut = true; } };
}
