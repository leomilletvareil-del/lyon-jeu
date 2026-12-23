// Barrages : deux voitures en travers d'une rue, loin devant le joueur et hors de sa vue, des agents derrière, une herse devant.
import * as THREE from 'three';
import { pointSur } from '../outils.js';
const t4 = [0, 0, 0, 0];
export class Barrages {
  constructor(forces) { this.F = forces; this.jeu = forces.jeu; this.l = []; this.t = 14; this.geo = null; }
  vide() { for (const b of [...this.l]) this.leve(b); } rentre() { for (const b of this.l) b.part = true; this.t = 14; }
  leve(b) { const i = this.l.indexOf(b); if (i >= 0) this.l.splice(i, 1); if (b.herse) { this.jeu.scene.remove(b.herse); } }
  /** rue où passera sans doute le joueur : on suit la chaussée devant lui */
  devant() {
    const { W, J, camera } = this.jeu, R = W.reseau, q = R.proche(J.x, J.z, 25, (e) => e.t <= 5); if (!q || J.v < 7) return null; pointSur(q.e.pts, q.e.cum, q.s, t4); let e = q.e, dir = (J.vx * t4[2] + J.vz * t4[3]) >= 0 ? 1 : -1, L = dir > 0 ? e.len - q.s : q.s, cap = Math.atan2(J.vx, J.vz);
    for (let n = 0; n < 9; n++) { const N = R.nodes[dir > 0 ? e.b2 : e.a]; let b = null, bs = -9; for (const o of N.out) { if (o.e === e) continue; pointSur(o.e.pts, o.e.cum, o.dir > 0 ? 0 : o.e.len, t4); const s = Math.cos(Math.atan2(t4[2] * o.dir, t4[3] * o.dir) - cap) - o.e.t * 0.1; if (s > bs) { bs = s; b = o; } } if (!b) return null; e = b.e; dir = b.dir; if (L > 95 && e.len > 34 && e.width > 5 && !e.b && e.t <= 5) { const s = dir > 0 ? e.len * 0.55 : e.len * 0.45; pointSur(e.pts, e.cum, s, t4); const x = t4[0], z = t4[1]; if (!W.voit(camera.position.x, camera.position.z, x, z) && W.dedans(x, z, 20)) return { e, x, z, cap: Math.atan2(t4[2] * dir, t4[3] * dir) }; } L += e.len; pointSur(e.pts, e.cum, dir > 0 ? e.len : 0, t4); cap = Math.atan2(t4[2] * dir, t4[3] * dir); if (L > 330) return null; } return null;
  }
  dresse() {
    const p = this.devant(); if (!p || this.l.length > 1) return false; const j = this.jeu, W = j.W, s = Math.sin(p.cap), c = Math.cos(p.cap), l = p.e.width; if (j.vehicules.pres(p.x, p.z, 9, (v) => v !== j.vehicules.joueur).length) return false; const autos = [];
    for (const k of l > 7.5 ? [-1, 1] : [0]) { const x = p.x + c * k * (l / 4 + 0.4), z = p.z - s * k * (l / 4 + 0.4), v = this.F.pose('barrage', x, z, p.cap + Math.PI / 2 + k * 0.25, W.h(x, z)); v.equipage = 0; v.conducteur = null; j.vehicules.gare(v); v.gyro = true; v.eteint = false; autos.push(v); }
    for (const v of autos) { v.equipage = 1; const a = this.F.debarque(v); if (a) { const x = v.x + s * 2.2, z = v.z + c * 2.2; a.place?.(x, z, p.cap + Math.PI); a.etatP = 'tient'; } }
    const hx = p.x - s * 13, hz = p.z - c * 13, b = { ...p, l, hx, hz, s, c, autos, crevees: 0, herse: this.mesh(l) }; b.herse.position.set(hx, W.h(hx, hz) + 0.02, hz); b.herse.rotation.y = p.cap; j.scene.add(b.herse); this.l.push(b); return true;
  }
  /** herse : bande articulée et pointes, en travers de la rue */
  mesh(l) { const n = Math.ceil(l / 0.22), M = this.jeu.ctx.mat, G = new THREE.Group(); this.geo ||= new THREE.ConeGeometry(0.018, 0.075, 5).translate(0, 0.045, 0); const p = new THREE.InstancedMesh(this.geo, M.get('metal'), n * 2), m = new THREE.Matrix4(); for (let i = 0; i < n * 2; i++) p.setMatrixAt(i, m.makeTranslation(((i >> 1) / n - 0.5) * l + 0.05, 0, i % 2 ? 0.07 : -0.07)); p.castShadow = true; const b = new THREE.Mesh(new THREE.BoxGeometry(l, 0.016, 0.24), M.variante('plastique', { color: new THREE.Color('#1a1b1e') })); b.receiveShadow = true; G.add(p, b); return G; }
  maj(dt, n) {
    const j = this.jeu, J = j.J; if (n >= 3 && !J.pied) { if ((this.t -= dt) <= 0) this.t = this.dresse() ? 24 - n * 2 : 3; }
    for (const b of [...this.l]) {
      const d = Math.hypot(b.x - J.x, b.z - J.z); if (d > 260 || (b.part && d > 70)) { this.leve(b); for (const v of b.autos) v.part = true; continue; }
      for (const v of [j.vehicules.joueur, ...j.pilotes.l]) { if (!v || v.police || Math.abs(v.x - b.hx) + Math.abs(v.z - b.hz) > 14) continue; const V = v === j.vehicules.joueur ? j.V : v.V; if (!V) continue; const s = Math.sin(v.cap), c = Math.cos(v.cap); for (let i = 0; i < 4; i++) { if (!v.pneus[i]) continue; const u = i < 2 ? V.f.emp / 2 : -V.f.emp / 2, w = i % 2 ? -V.f.voie / 2 : V.f.voie / 2, x = v.x + s * u + c * w - b.hx, z = v.z + c * u - s * w - b.hz, a = x * b.s + z * b.c, q = x * b.c - z * b.s; if (Math.abs(a) < 0.35 && Math.abs(q) < b.l / 2) { j.vehicules.creve(v, i); if (v === j.vehicules.joueur && !b.crevees++) j.ui.toast('Herse ! Tes pneus sont crevés.'); } } }
    }
  }
}
