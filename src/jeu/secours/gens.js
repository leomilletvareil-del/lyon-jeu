// Personnages de secours : silhouettes articulées simples, si src/gens manque. Même interface : Marcheur et foule.
import * as THREE from 'three';
import { amorti, amortiAngle, borne, hasard, pointSur, ecartAngle } from '../outils.js';

function corps(mat, tenue) {
  const G = new THREE.Group(), m = (c, r = 0.85) => mat.prepare(new THREE.MeshStandardMaterial({ color: c, roughness: r })), peau = m(tenue.peau, 0.6), haut = m(tenue.haut), bas = m(tenue.bas), noir = m(0x1a1a1c), cap = (r, h, mt, x, y, z = 0) => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, h, 5, 12), mt); o.position.set(x, y, z); o.castShadow = true; return o; };
  const bassin = new THREE.Group(); bassin.position.y = 0.92; G.add(bassin); const t = cap(0.16, 0.34, haut, 0, 0.32); t.scale.set(1.15, 1, 0.78); bassin.add(t, cap(0.14, 0.06, bas, 0, 0.02)); const tete = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 14), peau); tete.scale.set(0.9, 1.12, 1); tete.position.y = 0.75; tete.castShadow = true; const ch = new THREE.Mesh(new THREE.SphereGeometry(0.122, 18, 14, 0, 7, 0, 1.75), m(tenue.cheveux, 0.7)); ch.scale.set(0.95, 1.1, 1.05); ch.position.set(0, 0.77, -0.012); bassin.add(tete, ch, cap(0.05, 0.05, peau, 0, 0.61));
  const membre = (x, y, r, l1, l2, m1, m2, pied) => { const a = new THREE.Group(); a.position.set(x, y, 0); a.add(cap(r, l1 - r, m1, 0, -l1 / 2)); const b = new THREE.Group(); b.position.y = -l1; b.add(cap(r * 0.84, l2 - r, m2, 0, -l2 / 2)); if (pied) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.26), noir); p.position.set(0, -l2, 0.06); p.castShadow = true; b.add(p); } a.add(b); bassin.add(a); return [a, b]; };
  const jG = membre(0.09, -0.02, 0.075, 0.42, 0.42, bas, bas, 1), jD = membre(-0.09, -0.02, 0.075, 0.42, 0.42, bas, bas, 1), bG = membre(0.23, 0.5, 0.05, 0.28, 0.27, haut, tenue.manches ? haut : peau), bD = membre(-0.23, 0.5, 0.05, 0.28, 0.27, haut, tenue.manches ? haut : peau);
  let ph = 0;
  return { G, anime(dt, v) { ph += dt * (v > 3.2 ? 9.5 : 3.1 + v * 2.6); const k = borne(v / 1.4, 0, 1), c = borne((v - 2.4) / 2.5, 0, 1), A = (0.5 + c * 0.45) * k, s = Math.sin(ph); jG[0].rotation.x = -s * A; jD[0].rotation.x = s * A; jG[1].rotation.x = Math.max(0, Math.sin(ph - 1.1)) * (0.7 + c) * k; jD[1].rotation.x = Math.max(0, -Math.sin(ph - 1.1)) * (0.7 + c) * k; bG[0].rotation.x = s * A * 0.8; bD[0].rotation.x = -s * A * 0.8; bG[0].rotation.z = 0.08; bD[0].rotation.z = -0.08; bG[1].rotation.x = bD[1].rotation.x = -0.25 - c * 1.1; bassin.position.y = 0.92 + Math.abs(Math.cos(ph)) * 0.03 * k; bassin.rotation.x = c * 0.16; return s; } };
}

export class Marcheur {
  constructor({ ctx, collision }) {
    this.c = collision; this.corps = corps(ctx.mat, { peau: 0xd2a07c, haut: 0x2c3a4b, bas: 0x23262c, cheveux: 0x2a1c14, manches: true }); this.groupe = this.corps.G; ctx.scene.add(this.groupe); this.position = this.groupe.position; this.cap = 0; this.vitesse = 0; this.lacet = 0; this.hauteur = 0.12; this.dist = 2.9; this.visible = true; this.cible = new THREE.Vector3(); this.p = { x: 0, y: 0, z: 0 };
  }
  place(x, y, z, cap) { Object.assign(this.p, { x, y, z }); this.position.set(x, y, z); this.cap = cap; this.lacet = cap; this.vitesse = 0; }
  montre(v) { this.visible = this.groupe.visible = v; }
  maj(dt, e) {
    this.lacet -= e.regardX || 0; this.hauteur = borne(this.hauteur + (e.regardY || 0), -0.6, 1.1); const mv = Math.min(1, Math.hypot(e.avance || 0, e.cote || 0)), v = mv * (e.course ? 5.6 : 1.75) * (mv > 0 ? 1 : 0); this.vitesse = amorti(this.vitesse, v, v > this.vitesse ? 7 : 11, dt);
    if (mv > 0.05) { const a = this.lacet + Math.atan2(-(e.cote || 0), e.avance || 0) ; this.cap = amortiAngle(this.cap, a, 11, dt); }
    if (this.vitesse > 0.02) { const ox = this.p.x, oz = this.p.z; this.c.bouge(this.p, Math.sin(this.cap) * this.vitesse * dt, Math.cos(this.cap) * this.vitesse * dt); const r = Math.hypot(this.p.x - ox, this.p.z - oz) / dt; if (r < this.vitesse * 0.5) this.vitesse = amorti(this.vitesse, r, 8, dt); }
    this.position.set(this.p.x, amorti(this.position.y, this.p.y, 18, dt), this.p.z); this.groupe.rotation.y = this.cap; const s = this.corps.anime(dt, this.vitesse); this.pas = this.vitesse > 0.4 && Math.sign(s) !== Math.sign(this.s0 || 1); this.s0 = s;
  }
  camera(cam, dt) {
    const s = Math.sin(this.lacet), c = Math.cos(this.lacet), d = this.dist, ep = 0.42, h = 1.55; const ax = this.position.x - c * ep, az = this.position.z + s * ep, k = Math.cos(this.hauteur), tx = ax - s * d * k, tz = az - c * d * k, l = Math.max(0.16, this.c.vue(ax, az, tx, tz) * 0.92); this.lc = Math.min(l, amorti(this.lc ?? 1, l, 5, dt)); const D = d * this.lc;
    cam.position.set(ax - s * D * k, this.position.y + h + Math.sin(this.hauteur) * D + 0.12, az - c * D * k); const g = this.c.h(cam.position.x, cam.position.z, this.position.y + 1) + 0.25; if (cam.position.y < g) cam.position.y = g; cam.lookAt(ax + s * 6, this.position.y + h - Math.sin(this.hauteur) * 6 * 0.9, az + c * 6); const f = 52 + borne(this.vitesse - 2, 0, 4) * 1.6; cam.fov = amorti(cam.fov, f, 5, dt); cam.updateProjectionMatrix();
  }
  async entre() { this.montre(false); } async sort() { this.montre(true); }
  dispose() { this.groupe.removeFromParent(); }
}

export async function creer(ctx) {
  const N = { haute: 26, moyenne: 14, legere: 6 }[ctx.niveau] || 14, W = ctx.monde, r = hasard(5), L = [], t = [0, 0, 0, 0]; let reg = {};
  const T = [[0x2b3a55, 0x23262c], [0x7a2f2a, 0x3a3f4a], [0xc9c2b0, 0x2c3440], [0x33473a, 0x1d1e22], [0xb58a3a, 0x31415c], [0x55585e, 0x20242b]], P = [0xf0d0b4, 0xe2b792, 0xc99670, 0xa9744f, 0x7d5237, 0x5a3a28];
  for (let i = 0; i < N; i++) { const a = T[i % T.length], c = corps(ctx.mat, { peau: P[(i * 5) % 6], haut: a[0], bas: a[1], cheveux: [0x1b1410, 0x3a2516, 0x6b5a49, 0x8a8580][i % 4], manches: i % 3 !== 0 }); c.G.visible = false; ctx.scene.add(c.G); L.push({ c, e: null, v: 1.1 + r() * 0.5, x: 0, y: 0, z: 0, cap: 0, fuite: 0, tr: 0 }); }
  const nait = (p, J, loin) => { const M = W.reseau.hash.meta, l = []; W.reseau.hash.autour(J.x, J.z, 75, (id) => { const e = W.edges[Math.floor(M[id] / 4096)]; if (e.t >= 3 && e.len > 14 && !l.includes(e)) l.push(e); }); for (let k = 0; k < 8 && l.length; k++) { const e = l[Math.floor(r() * l.length)], s = r() * e.len; pointSur(e.pts, e.cum, s, t); const d = Math.hypot(t[0] - J.x, t[1] - J.z); if (d > 90 || d < (loin ? 40 : 7)) continue; p.e = e; p.dir = r() < 0.5 ? 1 : -1; p.s = s; p.off = (r() < 0.5 ? 1 : -1) * (e.t >= 8 ? r() * e.width * 0.35 : e.width / 2 + 1); p.neuf = true; return; } p.e = null; p.c.G.visible = false; };
  const gens = {
    secours: true, Marcheur, foule: { regle(o) { Object.assign(reg, o); }, proches: (x, z, d) => L.filter((p) => p.e && Math.hypot(p.x - x, p.z - z) < d) },
    maj(dt, cam) {
      const J = reg.joueur || cam.position, me = reg.menace; for (const p of L) {
        if (!p.e) { if (r() < dt * 3) nait(p, J, gens.vu); continue; } p.s += p.dir * p.v * (p.fuite > 0 ? 2.6 : 1) * dt; if (p.s < 1 || p.s > p.e.len - 1) p.dir *= -1; pointSur(p.e.pts, p.e.cum, p.s, t); let tx = t[0] - t[3] * p.off, tz = t[1] + t[2] * p.off; const d = Math.hypot(tx - J.x, tz - J.z); if (d > 110) { p.e = null; p.c.G.visible = false; continue; }
        if (me && me.v > 3) { const dx = p.x - me.x, dz = p.z - me.z, q = Math.hypot(dx, dz); if (q < 5 + me.v * 0.6 && (dx * me.vx + dz * me.vz) / (q * me.v) > 0.75) { p.fuite = 1; p.cote = Math.sign(dx * -me.vz + dz * me.vx) || 1; p.fx = (-me.vz / me.v) * p.cote; p.fz = (me.vx / me.v) * p.cote; } }
        if (p.fuite > 0) { p.fuite -= dt; p.x += (p.fx || 0) * 4.5 * dt; p.z += (p.fz || 0) * 4.5 * dt; } else { const k = p.neuf ? 1 : 1 - Math.exp(-3 * dt); p.x += (tx - p.x) * k; p.z += (tz - p.z) * k; } p.neuf = false; if (me) { const dx = p.x - me.x, dz = p.z - me.z, q = Math.hypot(dx, dz); if (q < 1.7 && q > 0.01) { p.x += (dx / q) * (1.7 - q); p.z += (dz / q) * (1.7 - q); } }
        p.cap = amortiAngle(p.cap, Math.atan2(t[2] * p.dir, t[3] * p.dir), 5, dt); p.y = W.h(p.x, p.z); p.c.G.visible = true; p.c.G.position.set(p.x, p.y, p.z); p.c.G.rotation.y = p.cap; p.c.anime(dt, p.v * (p.fuite > 0 ? 3 : 1));
      } gens.vu = true;
    }, ambiance() {}, dispose() {},
  };
  return gens;
}
