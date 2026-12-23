// Le Gros Caillou : une pierre de vingt tonnes descendue des Alpes à pied, son socle, son double de onze kilos, et la seule promenade qu'elle ait faite seule.
//   const C = new Caillou(jeu, { faux, nez })     C.pose(x, z, cap, y?)   C.sur(vehicule)   C.roule([x, z, …])   C.maj(dt)   C.retire()
//   jeu.histoire.caillou : celui de l'esplanade (posé par systeme.js), avec son socle ; .montre(false) pendant qu'on le vole.
import * as THREE from 'three';
import { borne, ecartAngle } from '../jeu/outils.js';
export const SOCLE = { x: 187.4, z: -1868.1, cap: 0.5, h: 0.95 };
const RAYON = 1.46, VERS = new THREE.Vector3(), AXE = new THREE.Vector3(), Q = new THREE.Quaternion();
const onde = (x, y, z) => Math.sin(x * 2.1 + y * 1.3) * 0.5 + Math.sin(y * 2.9 - z * 1.7 + 1.2) * 0.3 + Math.sin(z * 3.7 + x * 2.3 + 2.1) * 0.2;
/** cassures : la pierre est ronde, mais elle a pris des coups en chemin */
const PLANS = [[0.55, 0.62, 0.56, 0.86], [-0.72, 0.5, 0.48, 0.9], [0.2, 0.42, -0.88, 0.84], [-0.35, -0.86, 0.37, 0.8], [0.9, -0.2, -0.38, 0.92], [-0.86, 0.1, -0.5, 0.88]];
const forme = (u, nez, o) => {
  let k = 1 + 0.085 * onde(u.x * 1.7, u.y * 1.7, u.z * 1.7) + 0.03 * onde(u.x * 5.3 + 3, u.y * 5.1, u.z * 4.7) + 0.012 * onde(u.x * 15, u.y * 14, u.z * 16); if (nez) { const c = u.z * 0.97 + u.y * 0.1 + u.x * 0.05; k += 0.34 * Math.exp(-(1 - c) * 46); for (const s of [-1, 1]) k -= 0.1 * Math.exp(-(1 - (u.z * 0.86 + u.y * 0.36 + u.x * 0.36 * s)) * 90); k -= 0.09 * Math.exp(-((u.y + 0.3) ** 2) * 190) * (u.z > 0.55 && Math.abs(u.x) < 0.42 ? 1 : 0); }
  o.set(u.x * k, u.y * k, u.z * k); if (!nez) for (const [a, b, c, d] of PLANS) { const e = o.x * a + o.y * b + o.z * c - d; if (e > 0) { o.x -= a * e * 0.82; o.y -= b * e * 0.82; o.z -= c * e * 0.82; } } o.x *= 1.98; o.y *= 1.5; o.z *= 1.62; return o;
};
function pierre(nez) {
  const g = new THREE.IcosahedronGeometry(1, 15), P = g.attributes.position, n = P.count, N = new Float32Array(n * 3), UV = new Float32Array(n * 2), u = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), t = new THREE.Vector3(), s = new THREE.Vector3();
  for (let i = 0; i < n; i++) { u.fromBufferAttribute(P, i).normalize(); forme(u, nez, a); t.set(-u.z, 0, u.x); if (t.lengthSq() < 1e-4) t.set(1, 0, 0); t.normalize(); s.crossVectors(u, t); forme(VERS.copy(u).addScaledVector(t, 0.02).normalize(), nez, b).sub(a); forme(VERS.copy(u).addScaledVector(s, 0.02).normalize(), nez, c).sub(a); b.cross(c).normalize(); if (b.dot(u) < 0) b.negate(); P.setXYZ(i, a.x, a.y, a.z); N[i * 3] = b.x; N[i * 3 + 1] = b.y; N[i * 3 + 2] = b.z; const X = Math.abs(b.x), Y = Math.abs(b.y), Z = Math.abs(b.z); UV[i * 2] = (X > Y && X > Z ? a.z : a.x) * 0.5; UV[i * 2 + 1] = (Y > X && Y > Z ? a.z : a.y) * 0.5; }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); g.computeBoundingSphere(); return g;
}
const matiere = (jeu, noms, o) => { const M = jeu.R?.mat || jeu.ctx?.mat, n = noms.find((k) => M?.noms?.includes(k)); try { if (n) return M.variante(n, o); } catch { /* matière simple */ } return new THREE.MeshStandardMaterial({ color: o.color ?? 0x9a8f86, roughness: 0.94, metalness: 0 }); };

export class Caillou {
  constructor(jeu, { faux = false, nez = false } = {}) {
    Object.assign(this, { jeu, faux, nez, x: 0, y: 0, z: 0, cap: 0, v: 0, h: 3, s: 0, route: null, porteur: null, touche: 0, chocs: 0, arrive: false }); this.groupe = new THREE.Group(); this.corps = null; this.tA = 0; this.vus = new Set();
    if (jeu.scene?.add && typeof document !== 'undefined') { this.corps = new THREE.Mesh(pierre(nez), matiere(jeu, ['granit', 'pierre_grise', 'pierre_doree'], { color: faux ? 0xc4bdb4 : 0xc7b3a4, roughness: 0.96 })); this.corps.castShadow = this.corps.receiveShadow = true; this.groupe.add(this.corps); jeu.scene.add(this.groupe); }
  }
  get rayon() { return RAYON; }
  pose(x, z, cap = 0, y = null) { this.route = this.porteur = null; this.v = 0; Object.assign(this, { x, z, cap }); this.y = (y ?? this.jeu.W.h(x, z)) + RAYON; this.corps?.quaternion.setFromAxisAngle(AXE.set(0, 1, 0), cap); this.maj(0); return this; }
  /** posé sur le plateau d'un véhicule ; il le suit */
  sur(v, { recul = 0.9, haut = 0.95 } = {}) { this.route = null; this.porteur = v; this.recul = recul; this.haut = haut; this.maj(0); return this; }
  roule(points, { surChoc = null } = {}) { this.porteur = null; this.route = points; this.surChoc = surChoc; this.s = 0; this.v = 0.6; this.arrive = false; this.elan = 0; let L = 0; this.cum = [0]; for (let i = 2; i < points.length; i += 2) this.cum.push((L += Math.hypot(points[i] - points[i - 2], points[i + 1] - points[i - 1]))); this.L = L; return this; }
  /** point de la route à s mètres */
  a(s, o = {}) { const c = this.cum, p = this.route; let i = this.i || 0; if (c[i] > s) i = 0; while (i < c.length - 2 && c[i + 1] < s) i++; this.i = i; const k = borne((s - c[i]) / Math.max(0.01, c[i + 1] - c[i]), 0, 1); o.x = p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * k; o.z = p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * k; o.cap = Math.atan2(p[i * 2 + 2] - p[i * 2], p[i * 2 + 3] - p[i * 2 + 1]); return o; }
  maj(dt) {
    const j = this.jeu, W = j.W; if (this.porteur) { const v = this.porteur, s = Math.sin(v.cap), c = Math.cos(v.cap); this.x = v.x - s * this.recul; this.z = v.z - c * this.recul; this.y = (v.y ?? W.h(v.x, v.z)) + this.haut + RAYON; this.cap = v.cap; this.corps?.quaternion.setFromAxisAngle(AXE.set(0, 1, 0), v.cap + Math.PI / 2); }
    else if (this.route && !this.arrive && dt > 0) {
      const p = this.a(this.s, (this.p ||= {})), q = this.a(Math.min(this.L, this.s + 7), (this.q ||= {})), pente = borne((W.h(p.x, p.z, this.y) - W.h(q.x, q.z, this.y)) / 7, -0.12, 0.3); this.v = borne(this.v + (6.6 * pente - 0.05 * this.v + (this.v < 9 ? 1.7 : 0) - (this.freine || 0)) * dt, this.freine ? Math.min(4, this.v) : Math.min(3, this.v), 14.5); this.freine = 0;
      const ds = this.v * dt; this.s += ds; if (this.s >= this.L) { this.arrive = true; this.s = this.L; } const e = this.a(this.s, p), lat = (Math.sin(this.s * 0.083) * 1.1 + Math.sin(this.s * 0.031 + 2) * 0.8) * Math.min(1, this.v / 9), sx = Math.cos(e.cap), sz = -Math.sin(e.cap); this.x = e.x + sx * lat; this.z = e.z + sz * lat; this.cap += ecartAngle(e.cap, this.cap) * Math.min(1, dt * 5); this.tourne = (this.tourne || 0) + ds / RAYON; this.y = W.h(this.x, this.z, this.y) + RAYON * (0.97 + 0.12 * Math.abs(Math.sin(this.tourne * 1.5)) * Math.min(1, this.v / 6)); if (this.corps) this.corps.quaternion.premultiply(Q.setFromAxisAngle(AXE.set(Math.cos(this.cap), 0.06, -Math.sin(this.cap)).normalize(), ds / RAYON)); this.heurte(dt);
    }
    this.groupe.position.set(this.x, this.y, this.z);
  }
  /** ce qu'il rencontre : le camion du joueur (qui peut le retenir), les voitures, les gens qui s'écartent */
  heurte(dt) {
    const j = this.jeu, V = j.V, w = j.vehicules?.joueur, sx = Math.sin(this.cap), sz = Math.cos(this.cap); this.touche = Math.max(0, this.touche - dt);
    if (w && !j.J.pied) { const dx = this.x - w.x, dz = this.z - w.z, s = Math.sin(w.cap), c = Math.cos(w.cap), lx = dx * c - dz * s, lz = dx * s + dz * c, ex = (w.l || 2) / 2 + 1.55 - Math.abs(lx), ez = (w.L || 6) / 2 + 1.55 - Math.abs(lz); if (ex > 0 && ez > 0) { const devant = -(dx * sx + dz * sz) > 0.3, f = Math.min(1, dt * 6); this.touche = 0.4; if (devant) { this.freine = 6.5; V.vx += (sx * this.v * 1.02 - V.vx) * f; V.vz += (sz * this.v * 1.02 - V.vz) * f; } else { this.v = Math.min(14, this.v + 0.8 * dt); const vf = V.vx * sx + V.vz * sz; if (vf > this.v) { V.vx -= sx * (vf - this.v) * f; V.vz -= sz * (vf - this.v) * f; } } const k = Math.min(ex, ez) * f * 0.6, l = Math.hypot(dx, dz) || 1; V.x -= (dx / l) * k; V.z -= (dz / l) * k; j.cam?.secoue?.(0.05); } }
    if ((this.tA -= dt) > 0) return; this.tA = 0.12; for (const v of j.vehicules?.pres?.(this.x, this.z, 3.6) || []) { if (v === w || v.mission) continue; const n = !this.vus.has(v); this.vus.add(v); if (!n) continue; try { j.vehicules.abime(v, 65, 'caisse', null); if ('vx' in v) { v.vx += sx * this.v * 0.7; v.vz += sz * this.v * 0.7; } } catch { /* secours */ } this.v = Math.max(3, this.v - 1.4); this.chocs++; j.son?.('choc', 1); j.bus?.emet('bruit', { x: this.x, z: this.z, rayon: 60, genre: 'choc' }); this.surChoc?.(v); }
    const F = j.systemes?.get?.('gens')?.foule; F?.alarme?.(this.x + sx * 12, this.z + sz * 12, { rayon: 16, force: 0.6 });
  }
  montre(oui) { this.groupe.visible = oui; return this; }
  retire() { this.jeu.scene?.remove?.(this.groupe); this.corps?.geometry.dispose(); this.corps = null; }
}

/** le monument de l'esplanade : le socle, et la pierre dessus */
export function esplanade(jeu, { faux = false, nez = false } = {}) {
  const y = jeu.W.h(SOCLE.x, SOCLE.z), C = new Caillou(jeu, { faux, nez }); C.pose(SOCLE.x, SOCLE.z, SOCLE.cap, y + SOCLE.h - 0.12); if (C.corps) { const g = new THREE.BoxGeometry(2.7, SOCLE.h + 0.5, 2.1), s = new THREE.Mesh(g, matiere(jeu, ['pierre_doree_assise', 'pierre_grise_assise', 'pierre_doree'], { color: 0xffffff })); s.position.set(SOCLE.x, y + SOCLE.h / 2 - 0.25, SOCLE.z); s.rotation.y = SOCLE.cap; s.castShadow = s.receiveShadow = true; jeu.scene.add(s); C.socle = s; } return C;
}
