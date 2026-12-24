// Une poursuite à deux étages : quelqu'un court au bord des toits, le joueur dans la rue, la tête en l'air.
// Le tracé suit une vraie rue ; la hauteur est celle des vrais toits (M.facades.toitA, sinon W.rayon). Le coureur est un corps placé à la main.
import * as THREE from 'three';
import { cumule, pointSur, projette, borne } from '../jeu/outils.js';

export class Toiture {
  /** ligne : [[x, z], …] milieu de la rue ; cote : 1 à droite, -1 à gauche du sens de marche ; qui : avatar et habits */
  constructor(h, { ligne, cote = -1, avatar, habits = {} }) {
    this.h = h; const j = (this.jeu = h.jeu); this.P = new Float32Array(ligne.flat()); this.C = cumule(this.P); this.L = this.C[this.C.length - 1]; this.T = this.trace(cote); this.s = 6; this.v = 4.6; this.tT = 3; this.tuiles = []; this.f = null;
    const F = j.M?.gens?.figures; if (F?.cree && !h.rapide) try { this.f = F.cree({ avatar, habits, toujoursPres: true }); this.f?.etat?.joue?.('course'); } catch { this.f = null; } h.m.defait.push(() => this.retire()); this.pose();
  }
  haut(x, z) { const F = this.jeu.M?.facades, y = F?.toitA?.(x, z); if (typeof y === 'number' && isFinite(y)) return y; const r = this.jeu.W.rayon({ x, y: 260, z }, { x: 0, y: -1, z: 0 }, 400, this.r || (this.r = {})); return r && r.quoi === 'toit' ? r.y : null; }
  /** échantillons tous les 2 m : bord du toit le plus proche de la rue, ou vide (on saute) */
  trace(cote) { const t = [0, 0, 0, 0], o = []; for (let s = 0; s <= this.L; s += 2) { pointSur(this.P, this.C, s, t); let b = null; for (let d = 4; d < 13 && !b; d += 0.8) { const x = t[0] - t[3] * cote * d, z = t[1] + t[2] * cote * d, y = this.haut(x, z); if (y !== null) { const X = x - t[3] * cote * 0.7, Z = z + t[2] * cote * 0.7; b = { x: X, z: Z, y: this.haut(X, Z) ?? y }; } } o.push(b ? { s, ...b } : null); } return o; }
  /** place à l'abscisse s ; entre deux toits, un saut en cloche */
  a(s) { const T = this.T, i = borne(Math.floor(s / 2), 0, T.length - 1); let a = i, b = i + 1; while (a > 0 && !T[a]) a--; while (b < T.length - 1 && !T[b]) b++; const A = T[a] || T.find(Boolean), B = T[b] || A; if (!A) return { x: 0, y: 0, z: 0 }; const k = borne((s - A.s) / Math.max(0.1, B.s - A.s), 0, 1), saut = B.s - A.s > 3 || Math.abs(B.y - A.y) > 0.8 ? Math.sin(k * Math.PI) * borne((B.s - A.s) * 0.16 + Math.abs(B.y - A.y) * 0.25, 0.3, 2.2) : 0; return { x: A.x + (B.x - A.x) * k, y: A.y + (B.y - A.y) * k + saut, z: A.z + (B.z - A.z) * k, cap: Math.atan2(B.x - A.x, B.z - A.z) }; }
  pose() { const q = this.a(this.s); this.x = q.x; this.y = q.y; this.z = q.z; const f = this.f; if (!f) return; f.x = q.x; f.y = q.y; f.z = q.z; f.cap = q.cap; f.visible = true; }
  get fini() { return this.s >= this.L - 2; }
  /** avance du coureur sur le joueur, en mètres de rue */
  avance(J) { const [s] = projette(this.P, this.C, J.x, J.z); return this.s - s; }
  maj(dt, J) {
    const e = this.avance(J), but = e < 7 ? 6.3 : e < 13 ? 5 : e < 24 ? 3.7 : e < 36 ? 1.9 : 0; /* il ne se presse pas : si l'on traîne, il attend, debout au bord du toit */ this.v += (but - this.v) * Math.min(1, dt * 1.6); const i = Math.floor(this.s / 2), A = this.T[i], B = this.T[i + 1], m = A && B ? B.y - A.y : 0; this.s = Math.min(this.L, this.s + (this.v * dt * 2) / (2 + Math.max(0, m > 1.5 ? m : 0))); /* un mur à grimper prend le temps qu'il faut */ this.pose(); const pas = this.v < 0.45 ? 'souffle' : m > 1.5 || this.v < 2.4 ? 'trottine' : 'course'; if (this.f?.etat && pas !== (this.pas_ || 'course')) { this.pas_ = pas; try { this.f.etat.joue(pas, { fondu: 0.25 }); } catch { /* geste inconnu */ } } const G = 9.8;
    if ((this.tT -= dt) <= 0 && e < 26) { this.tT = 3.5 + Math.random() * 4; this.lache(); } for (let i = this.tuiles.length - 1; i >= 0; i--) { const t = this.tuiles[i]; t.vy -= G * dt; t.o.position.y += t.vy * dt; t.o.position.x += t.vx * dt; t.o.position.z += t.vz * dt; t.o.rotation.x += dt * 7; const y = this.jeu.W.h(t.o.position.x, t.o.position.z); if (t.o.position.y < y) { this.jeu.scene.remove(t.o); this.tuiles.splice(i, 1); this.jeu.son?.('choc', 0.35); const d = Math.hypot(t.o.position.x - J.x, t.o.position.z - J.z); this.jeu.R?.particules?.emet?.('eclat', { x: t.o.position.x, y, z: t.o.position.z, n: 8 }); if (d < 1.1) this.jeu.entites.frappe(J.entite, { type: 'objet', degats: 8, partie: 'tete', dx: 0, dy: -1, dz: 0, force: 1 }); } }
    return e;
  }
  /** une tuile glisse sous son pied et tombe dans la rue */
  lache() { const g = (this.geo ||= new THREE.BoxGeometry(0.2, 0.02, 0.4)), M = this.jeu.ctx.mat, m = (this.mat ||= M.variante ? M.variante('tissu', { color: new THREE.Color('#9a4a32') }) : new THREE.MeshStandardMaterial({ color: '#9a4a32' })), o = new THREE.Mesh(g, m), t = [0, 0, 0, 0]; pointSur(this.P, this.C, borne(this.s, 0, this.L), t); const l = Math.hypot(t[0] - this.x, t[1] - this.z) || 1; o.position.set(this.x, this.y, this.z); this.jeu.scene.add(o); this.tuiles.push({ o, vx: ((t[0] - this.x) / l) * 1.7, vz: ((t[1] - this.z) / l) * 1.7, vy: 0.4 }); }
  retire() { if (this.f) { try { this.jeu.M.gens.figures.retire(this.f); } catch { /* déjà parti */ } this.f = null; } for (const t of this.tuiles) this.jeu.scene.remove(t.o); this.tuiles = []; }
}
