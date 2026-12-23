// Viser : où regarde la caméra, ce qu'il y a au bout, grossissement, lunette, recul ressenti, aide à la visée (manette et tactile surtout), lampe et laser.
import * as THREE from 'three';
import { ACCESSOIRES } from './catalogue.js';
const borne = (v, a, b) => (v < a ? a : v > b ? b : v), v = new THREE.Vector3(), M = { t: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, matiere: '', quoi: '', objet: null }, o = { x: 0, y: 0, z: 0 }, d = { x: 0, y: 0, z: 0 }, ecart = (a, b) => { let q = (a - b) % (Math.PI * 2); if (q > Math.PI) q -= Math.PI * 2; if (q < -Math.PI) q += Math.PI * 2; return q; };
/** force de l'aide : 0 aucune, 1 forte */
export const AIDE = { clavier: 0.12, manette: 0.75, tactile: 1 };
export class Visee {
  constructor(S) { this.S = S; this.k = 0; this.point = { x: 0, y: 0, z: 0 }; this.dx = 0; this.dy = 0; this.dz = 1; this.lunette = false; this.dette = { h: 0, c: 0 }; this.cible = null; this.verrou = null; this.dist = 50; this.tv = 0; this.zoom = 0; this.voiture = false; }
  get reglage() { const r = this.S.jeu.reglages || {}; return r.aideVisee ?? 1; }
  maj(dt, c, pied, voit) {
    const S = this.S, jeu = S.jeu, a = S.etat.a, C = S.corps, En = jeu.entrees, feu = a.mode !== 'melee' && a.mode !== 'lancer', veut = c.vise && (pied || voit) && !jeu.figeUi && a.cle !== 'poing'; this.k = borne(this.k + (veut ? dt / (a.vise || 0.2) : -dt / 0.18), 0, 1); this.voiture = !!voit;
    const cam = S.R?.camera; if (S.pilote && S.vers) { d.x = S.vers.x - jeu.J.x; d.y = S.vers.y - jeu.J.y - 1.4; d.z = S.vers.z - jeu.J.z; const l = Math.hypot(d.x, d.y, d.z) || 1; this.dx = d.x / l; this.dy = d.y / l; this.dz = d.z / l; Object.assign(this.point, S.vers); this.dist = l; } else if (cam?.getWorldDirection) { cam.getWorldDirection(v); this.dx = v.x; this.dy = v.y; this.dz = v.z; this.vise(cam, pied, dt); }
    // grossissement : lunette = plein écran, sinon on se rapproche
    const zooms = a.zooms, lun = this.k > 0.85 && pied && (a.lunette || a.accessoires?.includes('lunette')); if (lun !== this.lunette) { this.lunette = lun; this.zoom = 0; S.affichage.lunette(lun); } const z = zooms ? zooms[this.zoom % zooms.length] : a.zoom || 1.3, fov = (2 * Math.atan(Math.tan((52 * Math.PI) / 360) / z) * 180) / Math.PI;
    if (C) { C.fovVise = feu ? fov : 47; C.lunette = lun; if (C.vis && pied && a.cle !== 'poing' && !jeu.jouePas) C.vis.p = this.point; } if (En) En.lunette = this.k > 0.5 ? (lun ? borne(1.6 / z, 0.1, 1) : 0.7) : 1;
    // le recul redescend en partie quand on cesse de tirer
    if (S.etat.t > 0.10 && (this.dette.h || this.dette.c)) { const q = 1 - Math.exp(-dt * 9), h = this.dette.h * q, k = this.dette.c * q; this.dette.h -= h; this.dette.c -= k; if (C) { C.camTan -= h; C.camCap -= k; } if (Math.abs(this.dette.h) < 1e-4) this.dette.h = this.dette.c = 0; }
    if (veut || c.tire) this.aide(dt, c, En, C, pied); else this.verrou = null; if (lun && C) { const s = Math.min(1, S.t); C.camCap += Math.sin(S.t * 0.9) * 0.00022 * s * (C.accVoulu ? 0.4 : 1); C.camTan += Math.sin(S.t * 1.37 + 1) * 0.00018 * s * (C.accVoulu ? 0.4 : 1); }
  }
  /** ce que montre le milieu de l'écran */
  vise(cam, pied, dt) {
    const S = this.S, J = S.jeu.J, p = cam.position; this.tv -= dt; o.x = p.x; o.y = p.y; o.z = p.z; d.x = this.dx; d.y = this.dy; d.z = this.dz; const saute = Math.max(0, (J.x - p.x) * d.x + (J.y + 1.4 - p.y) * d.y + (J.z - p.z) * d.z) * 0.9; o.x += d.x * saute; o.y += d.y * saute; o.z += d.z * saute;
    const m = S.W.rayon(o, d, 350, M), t = m ? m.t : 350, q = S.entites.rayon(o, d, t, { sauf: pied ? J.entite : [J.entite, J.vehicule?.entite] }); const D = q ? q.t : t; this.cible = q ? q.e : null; this.dist = D + saute; this.point.x = o.x + d.x * D; this.point.y = o.y + d.y * D; this.point.z = o.z + d.z * D;
    // canon contre un mur : de l'épaule au point visé, quelque chose arrête la balle à bout portant
    if ((this.tb = (this.tb || 0) - dt) <= 0) { this.tb = 0.1; let non = false; if (pied && this.dist > 2.2 && S.etat.a.mode !== 'melee' && S.etat.a.mode !== 'lancer') { const C = S.corps; o.x = J.x; o.y = J.y + (C?.accVoulu > 0 ? 0.95 : 1.4); o.z = J.z; const x = this.point.x - o.x, y = this.point.y - o.y, z = this.point.z - o.z, l = Math.hypot(x, y, z) || 1; d.x = x / l; d.y = y / l; d.z = z / l; const m2 = S.W.rayon(o, d, Math.min(l, 1.1), M); non = !!m2 && m2.quoi !== 'sol' && m2.matiere !== 'verre'; } this.bouchee = non; }
  }
  recul(r, a) { const C = this.S.corps, k = this.voiture ? 0.3 : 1, f = this.k > 0.5 ? 0.8 : 1; if (!C || this.voiture) return; const h = r.haut * k * f, c = r.cote * k * f; C.camTan += h; C.camCap -= c; this.dette.h += h * a.recul.retour; this.dette.c -= c * a.recul.retour; }
  /** freine le regard sur une cible et le tire doucement vers elle ; jamais à travers un mur */
  aide(dt, c, En, C, pied) {
    const S = this.S, F = (AIDE[En?.dernier] ?? 0.12) * this.reglage; if (F <= 0.13 || !C || !pied) return; const J = S.jeu.J, cam = S.R.camera.position; let best = null, bs = 0.16; for (const e of S.entites.pres(J.x + this.dx * 14, J.z + this.dz * 14, 26)) { if (e.mort || e === J.entite || e.L || e.camp === 'civil' || e.camp === 'joueur') continue; const x = e.x - cam.x, y = e.y + (e.h || 1.7) * 0.72 - cam.y, z = e.z - cam.z, l = Math.hypot(x, y, z), cos = (x * this.dx + y * this.dy + z * this.dz) / l, an = Math.acos(borne(cos, -1, 1)); if (an < bs && l < 60 && S.W.voit(cam.x, cam.z, e.x, e.z)) { bs = an; best = e; } }
    const neuf = best && best !== this.verrou && c.vise && this.k < 0.6; this.verrou = best; if (!best) return; const x = best.x + (best.vx || 0) * 0.08 - cam.x, y = best.y + (best.h || 1.7) * 0.72 - cam.y, z = best.z + (best.vz || 0) * 0.08 - cam.z, cap = Math.atan2(x, z), tan = Math.atan2(y, Math.hypot(x, z)), q = 1 - Math.exp(-dt * (neuf ? 16 : 3.2) * F); C.camCap += ecart(cap, C.camCap) * q; C.camTan += (tan - C.camTan) * q; if (En) En.lunette *= 1 - 0.35 * F;
  }
  zoomSuivant(s) { const z = this.S.etat.a.zooms; if (z) { this.zoom = borne(this.zoom + s, 0, z.length - 1); this.S.son.joue('molette', null); } }
  lache() { this.k = 0; this.dette.h = this.dette.c = 0; if (this.lunette) { this.lunette = false; this.S.affichage.lunette(false); } }
  /** lampe et laser montés sur l'arme */
  lampe(vue, on) {
    const S = this.S, a = S.etat.a, R = S.R, oui = on && a.lampe && S.lampeOn; if (oui && !this.L) this.L = R.eclair({ x: 0, y: 0, z: 0, couleur: 0xfff1dc, rayon: 26, intensite: 1.6, duree: Infinity, dir: [0, 0, 1], angle: 0.34 }); if (this.L) { if (!oui) { this.L.arrete?.(0); this.L = null; } else { vue.point('dessous', v); this.L.x = v.x; this.L.y = v.y; this.L.z = v.z; this.L.dir = [this.dx, this.dy, this.dz]; } }
    const las = on && a.laser && this.k > 0.1; if (las) { const p = this.point; if (!this.P && S.image) { const g = new THREE.SphereGeometry(1, 8, 6), m = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 0.5, 0.35), toneMapped: false }); this.P = new THREE.Mesh(g, m); this.P.layers.set(1); S.ctx.scene.add(this.P); } if (this.P) { this.P.visible = true; this.P.position.set(p.x - this.dx * 0.01, p.y - this.dy * 0.01, p.z - this.dz * 0.01); this.P.scale.setScalar(0.006 + this.dist * 0.0011); } } else if (this.P) this.P.visible = false;
  }
}
void ACCESSOIRES;
