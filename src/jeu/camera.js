// Caméras de conduite : poursuite, proche, capot, intérieur, cinéma. La caméra à pied appartient au Marcheur.
import * as THREE from 'three';
import { borne, amorti, amortiAngle, ecartAngle, mele, lisse, pointSur } from './outils.js';
export const CAMERAS = ['poursuite', 'proche', 'capot', 'interieur', 'cinema'];
export const NOMS_CAMERAS = { poursuite: 'Poursuite', proche: 'Poursuite rapprochée', capot: 'Capot', interieur: 'Intérieur', cinema: 'Cinéma' };
const v = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), t4 = [0, 0, 0, 0];

export class Camera {
  constructor(cam, W) { this.cam = cam; this.W = W; this.mode = 'poursuite'; this.lacet = 0; this.regX = 0; this.regY = 0; this.tReg = 0; this.libre = 1; this.pos = new THREE.Vector3(); this.vise = new THREE.Vector3(); this.secousse = 0; this.roul = 0; this.fov = 58; this.saut = true; this.t = 0; this.poste = null; this.intensite = 1; this.recul = 0; this.fondu = 0; this.de = null; }
  suivante() { this.mode = CAMERAS[(CAMERAS.indexOf(this.mode) + 1) % CAMERAS.length]; this.saut = true; this.regX = this.regY = 0; return this.mode; }
  regle(m) { this.mode = typeof m === 'number' ? CAMERAS[m] || 'poursuite' : m; this.saut = true; }
  /** transition douce depuis la caméra actuelle (passage pied / voiture) */
  enchaine(duree = 0.9) { this.de = { p: this.cam.position.clone(), q: this.cam.quaternion.clone(), f: this.cam.fov }; this.fondu = duree; this.dureeF = duree; }
  secoue(k) { this.secousse = Math.min(1.6, this.secousse + k * this.intensite); }
  regard(dx, dy) { if (Math.abs(dx) + Math.abs(dy) > 1e-4) { this.tReg = 1.6; this.regX = borne(this.regX - dx, -3.1, 3.1); this.regY = borne(this.regY + dy, -0.35, 0.9); } }

  maj(dt, E) {                                                   // E = état affiché de la voiture { x, y, z, cap, tang, roul, vf, vl, L, l, h, axl, oeil, arriere }
    const cam = this.cam, W = this.W, sp = Math.abs(E.vf); this.t += dt; this.tReg -= dt; if (this.tReg < 0 && sp > 1.5) { this.regX = amorti(this.regX, 0, 3.2, dt); this.regY = amorti(this.regY, 0, 3.2, dt); }
    if (this.mode === 'cinema') this.cinema(dt, E);
    else if (this.mode === 'capot' || this.mode === 'interieur') this.embarquee(dt, E); else this.poursuite(dt, E, this.mode === 'proche');
    // secousses : chocs, pavés, vitesse
    const s = this.secousse + lisse(24, 55, sp) * 0.045 * this.intensite; if (s > 0.002) { const t = this.t; cam.position.x += Math.sin(t * 53) * s * 0.035; cam.position.y += Math.sin(t * 67 + 1) * s * 0.05; cam.rotateZ(Math.sin(t * 41) * s * 0.008); }
    this.secousse *= Math.exp(-6.5 * dt); cam.fov = this.fov; this.saut = false; this.transition(dt); cam.updateProjectionMatrix();
  }
  transition(dt) { if (this.fondu > 0 && this.de) { this.fondu -= dt; const k = lisse(0, 1, 1 - Math.max(0, this.fondu) / this.dureeF), cam = this.cam; cam.position.lerpVectors(this.de.p, v.copy(cam.position), k); cam.quaternion.slerpQuaternions(this.de.q, q.copy(cam.quaternion), k); cam.fov = mele(this.de.f, cam.fov, k); } }

  poursuite(dt, E, proche) {
    const W = this.W, sp = Math.abs(E.vf), cam = this.cam, S = this.saut, der = Math.atan2(E.vl, Math.max(4, sp));       // la caméra regarde un peu vers où va la voiture, pas où elle pointe
    const capV = E.cap + (sp > 5 ? borne(der, -0.7, 0.7) * 0.55 : 0) + (E.arriere ? Math.PI : 0);
    this.lacet = S ? capV : amortiAngle(this.lacet, capV, 2.6 + sp * 0.09, dt);
    const g = this.lacet + this.regX, base = (proche ? 2.3 : 3.55) + E.L / 2 + (E.L > 4.8 ? 0.6 : 0) + (cam.zoom < 0.95 ? (1 - cam.zoom) * 5 : 0) /* écran tenu droit */, dist0 = base + borne(sp * 0.012, 0, 0.5) + borne(E.axl * 0.05, -0.35, 0.45); this.recul = S ? dist0 : amorti(this.recul, dist0, 3.5, dt);
    const el = 0.185 + (proche ? -0.03 : 0) + this.regY * 0.75 - borne(E.tang * 0.5, -0.12, 0.12), dist = this.recul, haut = (proche ? 1.12 : 1.25) + (E.h - 1.4) * 0.7, s = Math.sin(g), k = Math.cos(g), ce = Math.cos(el);
    // les murs repoussent la caméra : trois rayons pour prévoir, l'avance est rapide, le recul est lent
    const px = E.x, pz = E.z, lx = k * 0.55, lz = -s * 0.55, L = dist * ce + 0.35; let t = W.murs.rayon(px, pz, px - s * L, pz - k * L); t = Math.min(t, W.murs.rayon(px, pz, px - s * L + lx, pz - k * L + lz), W.murs.rayon(px, pz, px - s * L - lx, pz - k * L - lz)); t = Math.max(0.24, t * 0.94);
    this.libre = S ? t : t < this.libre ? amorti(this.libre, t, 16, dt) : amorti(this.libre, t, 2.4, dt); const D = dist * Math.min(this.libre, t + 0.04), leve = (1 - this.libre) * 0.95;
    const y = S || this.yb === undefined ? E.y : amorti(this.yb, E.y, 9, dt); this.yb = y;
    v.set(px - s * D * ce, y + haut + Math.sin(el) * D + leve, pz - k * D * ce); const sol = W.h(v.x, v.z, y + 1.5) + 0.35; if (v.y < sol) v.y = sol;
    const gv = g + borne((E.ayl / Math.max(8, sp)) * 0.24, -0.2, 0.2); /* le regard va dans le virage : on en voit la sortie avant d'y être */
    c.set(px + Math.sin(gv) * (2.2 + sp * 0.05), y + haut * 0.86 - this.regY * 1.6 + E.tang * 1.5, pz + Math.cos(gv) * (2.2 + sp * 0.05));
    cam.up.set(0, 1, 0); cam.position.copy(v); cam.lookAt(c); this.roul = amorti(this.roul, borne(-E.ayl * 0.0022, -0.028, 0.028), 4, dt); cam.rotateZ(this.roul);
    this.fov = S ? 56 : amorti(this.fov, 54 + lisse(6, 50, sp) * 13 + (E.boost ? 5 : 0), 2.6, dt);
  }
  embarquee(dt, E) {
    const cam = this.cam, interieur = this.mode === 'interieur', o = interieur ? E.oeil || [0.36, 1.14, 0.12] : (E.capot && [E.capot[0], E.capot[1] + 0.05, Math.min(E.capot[2] + 0.42, E.L / 2 - 0.35)]) || [0, E.h > 1.7 ? 1.32 : 1.06, E.L * 0.17 + 0.35]; e.set(-E.tang, E.cap, E.roul); q.setFromEuler(e); v.set(...o).applyQuaternion(q); cam.position.set(E.x + v.x, E.y + v.y, E.z + v.z);
    const reg = interieur ? borne(this.regX, -1.9, 1.9) : this.regX; e.set(-E.tang * 0.6 + borne(this.regY, -0.4, 0.5) * 0.8 + (interieur ? 0.05 : 0.045), E.cap + reg + Math.PI + (E.arriere ? Math.PI : 0) + (interieur ? borne(E.braquage * 0.35, -0.14, 0.14) : 0), -E.roul * 0.6); cam.quaternion.setFromEuler(e); this.fov = S0(this, interieur ? 66 : 62, E, dt);
  }
  /** plans fixes au bord de la route, comme au cinéma */
  cinema(dt, E) {
    const cam = this.cam, P = this.poste, d = P ? Math.hypot(P.x - E.x, P.z - E.z) : 1e9; this.tPlan = (this.tPlan || 0) + dt;
    if (!P || d > P.max || this.tPlan > P.duree || (this.tPlan > 1 && !this.W.voit(P.x, P.z, E.x, E.z))) this.poste = this.plan(E);
    const p = this.poste; v.set(p.x, p.y, p.z); if (p.suit) { p.x += E.vx * dt * 0.86; p.z += E.vz * dt * 0.86; p.y = E.y + p.h; } cam.up.set(0, 1, 0); cam.position.copy(v); c.set(E.x + E.vx * 0.12, E.y + 0.75, E.z + E.vz * 0.12); cam.lookAt(c); const D = Math.max(3, Math.hypot(p.x - E.x, p.z - E.z)); this.fov = borne((2 * Math.atan(p.cadre / D) * 180) / Math.PI, 14, 62);
  }
  plan(E) {
    const W = this.W, s = Math.sin(E.cap), k = Math.cos(E.cap), sp = Math.abs(E.vf); this.tPlan = 0;
    for (let i = 0; i < 14; i++) { const suit = i % 3 === 0, av = suit ? (Math.random() - 0.3) * 7 : 12 + sp * 1.5 + Math.random() * 10, co = (Math.random() < 0.5 ? 1 : -1) * (suit ? 3.2 + Math.random() : 2.6 + Math.random() * 3.5), h = suit ? 0.6 + Math.random() * 0.6 : [0.45, 1.3, 1.7, 4.2][Math.floor(Math.random() * 4)], x = E.x + s * av + k * co, z = E.z + k * av - s * co; if (W.voit(E.x, E.z, x, z) && !W.batimentA(x, z)) return { x, z, h, y: W.h(x, z, E.y + 1) + h, suit, max: suit ? 40 : 46 + sp, duree: 5 + Math.random() * 4, cadre: suit ? 2.1 : 2.6 + Math.random() * 2 }; }
    return { x: E.x - s * 7, z: E.z - k * 7, y: E.y + 2.2, h: 2.2, suit: true, max: 40, duree: 3, cadre: 3 };
  }
}
function S0(o, f, E, dt) { return o.saut ? f : amorti(o.fov, f + lisse(8, 50, Math.abs(E.vf)) * 12, 3, dt); }
