// Gens assis dans ou sur les véhicules : mains sur le volant ou le guidon, pieds aux pédales, par cinématique inverse.
// Le bassin est posé sur places.conducteur ; le corps suit l'assiette du véhicule (pente, roulis).
import * as THREE from 'three';
import { BRAS_G, BRAS_D, JAMBE_G, JAMBE_D, axes } from './anim.js';
const Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), E = new THREE.Euler(), M = new THREE.Matrix4();
const DEFAUT = { // positions par rapport au bassin (x à gauche, y en haut, z devant), en mètres
  voiture: { volant: { x: 0, y: 0.285, z: 0.41, rayon: 0.18, incline: 0.42 }, pieds: [[0.14, -0.23, 0.70], [-0.10, -0.22, 0.74]], dossier: -0.30, tete: 0.22 },
  scooter: { guidon: [[0.30, 0.33, 0.50], [-0.30, 0.33, 0.50]], pieds: [[0.13, -0.43, 0.36], [-0.13, -0.43, 0.36]], dossier: 0.05, tete: -0.02 },
  velo: { guidon: [[0.27, 0.20, 0.52], [-0.27, 0.20, 0.52]], pedalier: { x: 0, y: -0.72, z: 0.20, manivelle: 0.17, ecart: 0.12 }, dossier: 0.42, tete: -0.32 },
};
/** n'importe quel nom de véhicule (velo_libre, scooter_gt, moto…) -> une des trois façons de s'asseoir */
const GENRE = (t) => (DEFAUT[t] ? t : /velo|cycle(?!mo)|tandem/i.test(t) ? 'velo' : /scoot|moto|mob|trott/i.test(t) ? 'scooter' : 'voiture');
const tourne = (v, q) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
export class Conducteurs {
  constructor(ctx, figures) { this.ctx = ctx; this.F = figures; this.liste = []; }
  /** v = { objet: Object3D, type: 'voiture' | 'velo' | 'scooter', places: { conducteur:{x,y,z}, volant?, guidon?, pieds?, pedalier? }, braquage: rad (volant ou guidon, positif vers la gauche), pedales: rad } */
  prepare(v, fig) {
    const type = GENRE(v.type || 'voiture'), D = { ...DEFAUT[type], ...pick(v.places, ['volant', 'guidon', 'pieds', 'pedalier', 'dossier', 'tete']) }, h = { v, fig, type, D, poids: 1, t: Math.random() * 9 }, H = 0.5, k = 1 / fig.ech; // bassin à 0,5 m au-dessus de l'origine de la personne
    const mg = { ...BRAS_G, cible: [0, 0, 0], pole: [0.75, -0.8, -0.1], main: axes([0, 0, 1], [0, -1, 0]) }, md = { ...BRAS_D, cible: [0, 0, 0], pole: [-0.75, -0.8, -0.1], main: axes([0, 0, 1], [0, 1, 0]) }, jg = { ...JAMBE_G, cible: [0, 0, 0], pole: [0.18, 1, 0.55], suit: true }, jd = { ...JAMBE_D, cible: [0, 0, 0], pole: [-0.18, 1, 0.55], suit: true };
    if (D.volant) { const o = D.volant; let d = D.dossier; while (d < 0.12 && Math.hypot(o.y - 0.53 * Math.cos(d), o.z - 0.05 - 0.53 * Math.sin(d)) > 0.505) d += 0.02; D.tete += (D.dossier - d) * 0.8; D.dossier = d; } // dossier redressé jusqu'à ce que les mains atteignent le volant
    else if (D.guidon) { const g = D.guidon[0]; let d = D.dossier; while (d < 0.95 && Math.hypot(g[1] - 0.53 * Math.cos(d), g[2] - 0.05 - 0.53 * Math.sin(d)) > 0.47) d += 0.02; D.tete -= (d - D.dossier) * 0.8; D.dossier = d; } // le dos se penche jusqu'à ce que les mains atteignent le guidon
    const Y = (p) => [p[0] * k, H + p[1] * k, p[2] * k]; h.ik = { membres: [mg, md, jg, jd], avant: (GQ, GP) => { const w = h.poids, a = D.dossier * w / 2, s = Math.sin(a), c = Math.cos(a), x = GQ[0], y = GQ[1], z = GQ[2], q = GQ[3]; GQ[0] = c * x + s * q; GQ[1] = c * y - s * z; GQ[2] = c * z + s * y; GQ[3] = c * q - s * x; GP[0] *= 1 - w; GP[1] += (H - GP[1]) * w; GP[2] *= 1 - w; for (const m of h.ik.membres) m.poids = w; } };
    h.regle = () => { const b = v.braquage || 0;
      if (D.volant) { const o = D.volant, r = o.rayon || 0.18, ci = Math.cos(o.incline ?? 0.42), si = Math.sin(o.incline ?? 0.42), n = Math.max(-1.25, Math.min(1.25, b)); for (const [m, c, a0] of [[mg, 1, 2.75], [md, -1, 0.39]]) { const a = a0 + n, x = -Math.cos(a), y = Math.sin(a); m.cible = Y([o.x + x * r + c * 0.020, o.y + y * r * ci - 0.036, o.z + y * r * si - 0.088]); let T = [Math.sin(a), Math.cos(a), 0]; if (T[1] < 0) T = [-T[0], -T[1], 0]; const th = [T[0], T[1] * ci, T[1] * si]; m.main = axes([-c * 0.34, 0.42, 0.84], c > 0 ? [-th[0], -th[1], -th[2]] : th); } }
      else if (D.guidon) { const s = Math.sin(b), c = Math.cos(b); D.guidon.forEach((g, i) => { const m = i ? md : mg, cote = i ? -1 : 1; m.cible = Y([g[0] * c + 0.0, g[1] + 0.035, g[2] - g[0] * s - 0.075]); m.pole = [cote * 0.7, -0.6, -0.35]; m.main = axes([-cote * 0.12, -0.20, 0.97], [1, 0.08, 0]); }); }
      if (D.pedalier) { const p = D.pedalier, a = v.pedales || 0; [jg, jd].forEach((m, i) => { const t = a + i * Math.PI, c = i ? -1 : 1; m.cible = Y([p.x + c * p.ecart, p.y + Math.cos(t) * p.manivelle + 0.115, p.z + Math.sin(t) * p.manivelle - 0.07]); m.pole = [c * 0.12, 0.5, 1]; m.main = axes([0, -0.98, 0.18], [1, 0, 0]); m.suit = false; m.main = piedPlat(0.12 * Math.sin(t)); }); }
      else { jg.cible = Y(D.pieds[0]); jd.cible = Y(D.pieds[1]); const pp = piedPlat(type === 'voiture' ? -0.55 : 0); jg.main = jd.main = pp; } };
    h.siege = () => { const p = v.places.conducteur; v.objet.updateMatrixWorld(); const e = v.objet.matrixWorld.elements; return { x: e[0] * p.x + e[4] * p.y + e[8] * p.z + e[12], y: e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13] - H * fig.ech, z: e[2] * p.x + e[6] * p.y + e[10] * p.z + e[14], cap: Math.atan2(e[8], e[10]) }; }; h.H = H; h.regle(); return h;
  }
  /** Installe une personne déjà créée (joueur). */
  assoit(h) { const e = h.fig.etat; h.poids = 1; e.joue('assis', { fondu: 0.2 }); e.ik = h.ik; e.haut(null); e.poings = h.type === 'voiture' ? [0.85, 0.85] : [1, 1]; e.tangage = h.D.tete; h.fig.porte('sacados', false); this.liste.push(h); this.suit(h, 0); return h; }
  /** Crée un conducteur pour un véhicule de la circulation, un cycliste ou un scooter. */
  cree(v, { avatar, habits } = {}) { const L = this.F.info.avatars, l = L.map((a, i) => i).filter((i) => !L[i].role && (v.type === 'velo' || v.type === 'scooter' ? L[i].genre !== 'manteau' : true)); const f = this.F.cree({ avatar: avatar ?? l[(Math.random() * l.length) | 0], habits: habits || { manteau: Math.random() < 0.6 && v.type !== undefined, bonnet: v.type === 'velo', couleurs: { manteau: [0x17181a, 0x1f2a40, 0x4b4e36, 0x4a1c22, 0x5d5f63][(Math.random() * 5) | 0] } }, echelle: 0.98 }); if (!f) return null; return this.assoit(this.prepare(v, f)); }
  libere(fig) { const i = this.liste.findIndex((h) => h.fig === fig), h = this.liste[i]; if (i >= 0) this.liste.splice(i, 1); return h; }
  retire(h) { const i = this.liste.indexOf(h); if (i >= 0) this.liste.splice(i, 1); this.F.retire(h.fig); }
  suit(h, dt) { // suit la matrice du véhicule, assiette comprise
    const f = h.fig, o = h.v.objet, p = h.v.places.conducteur; o.updateMatrixWorld(); M.copy(o.matrixWorld).decompose(V, Q, S); E.setFromQuaternion(Q, 'YXZ'); const cap = E.y; V.set(p.x, p.y, p.z).applyMatrix4(o.matrixWorld); const a = E.x / 2, b = E.z / 2, sx = Math.sin(a), cx = Math.cos(a), sz = Math.sin(b), cz = Math.cos(b), r = [sx * cz, -sx * sz, cx * sz, cx * cz], d = tourne([0, h.H, 0], r); f.etat.racine = Math.abs(E.x) + Math.abs(E.z) > 0.002 ? r : null; const s = Math.sin(cap), c = Math.cos(cap); f.x = V.x - (d[0] * c + d[2] * s) * f.ech; f.y = V.y - d[1] * f.ech; f.z = V.z - (d[2] * c - d[0] * s) * f.ech; f.cap = cap; f.visible = o.visible !== false;
    h.t += dt; h.regle(); if (h.fils > 0) { h.fils -= dt; const w = Math.min(1, h.fils * 4, (1.9 - h.fils) * 4), [md, mg] = [h.ik.membres[1], h.ik.membres[0]], o = h.D.volant; if (o) for (const [m, c] of [[md, -1], [mg, 1]]) { const B = [o.x + c * 0.05 + Math.sin(h.t * 9 + c) * 0.012, h.H + o.y - 0.24 + Math.sin(h.t * 7) * 0.01, o.z + 0.02]; for (let i = 0; i < 3; i++) m.cible[i] += (B[i] - m.cible[i]) * w; } } // les mains cherchent les fils sous le volant
     const e = f.etat, k = Math.min(1, dt * 4), vise = Math.max(-0.7, Math.min(0.7, (h.v.braquage || 0) * 0.45)) + Math.sin(h.t * 0.37) * 0.06; e.lacet += (vise - e.lacet) * k; e.tangage = h.D.tete;
  }
  maj(dt) { for (const h of this.liste) this.suit(h, dt); }
}
function piedPlat(pointe) { // orientation du pied : l'os du pied Biped a son axe X vers le bas (cheville -> semelle), Y vers la pointe
  const s = Math.sin(pointe), c = Math.cos(pointe), X = [0, -c, -s], Y = [0, -s, c]; return { X, Y, Z: [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]] };
}
const pick = (o, l) => Object.fromEntries(l.filter((k) => o && o[k] !== undefined).map((k) => [k, o[k]]));
