// Débris : panneaux et roues arrachés. Chacun est le véhicule d'origine dont on ne montre qu'une pièce, avec sa propre ligne de données ; il vole, rebondit, glisse, puis reste au sol.
import * as THREE from 'three';
import { FIXE, PIECES } from './trame.js';
const q = new THREE.Quaternion(), w = new THREE.Vector3(), m = new THREE.Matrix4(), t = new THREE.Matrix4(), n = new THREE.Vector3(), haut = new THREE.Vector3(0, 1, 0), un = new THREE.Vector3(1, 1, 1);
/** centre et demi-tailles de chaque pièce, mesurés une fois sur le modèle */
export function mesurePieces(tab) { const P = tab.position, C = tab.aCanal, M = {}; for (let i = 0; i < tab.n; i++) { const k = C[i * 4 + 2]; if (!k || C[i * 4 + 1] % 16) continue; const b = M[k] ||= [9, 9, 9, -9, -9, -9]; for (let j = 0; j < 3; j++) { b[j] = Math.min(b[j], P[i * 3 + j]); b[j + 3] = Math.max(b[j + 3], P[i * 3 + j]); } } const o = {}; for (const k in M) { const b = M[k]; o[PIECES[k]] = { c: [0, 1, 2].map((j) => (b[j] + b[j + 3]) / 2), d: [0, 1, 2].map((j) => (b[j + 3] - b[j]) / 2) }; } return o; }
export class Debris {
  constructor(flotte, monde, max) { this.F = flotte; this.W = monde; this.max = max; this.l = []; flotte.debris.push(this); this.quandHeurte = null; }
  /** v : véhicule d'origine { l, mod, jante, fiche, M (matrice monde) } ; e : événement de Casse (« arrache » ou « roue ») ; vit : vitesse du véhicule (monde) */
  ajoute(v, e, vit = { x: 0, y: 0, z: 0 }, ligneOrigine = v.l) {
    if (!v.mod?.pret || this.max < 1) return null; const reg = this.F.reg; if (this.l.length >= this.max) this.enleve(this.l[0]); const l = reg.prend(); if (l < 0) return null; reg.copie(ligneOrigine, l); const T = FIXE, roue = e.type === 'roue'; let c, d, geo;
    if (roue) { const r = v.fiche.roues[e.roue], R = r[3] || v.fiche.rayonRoue; for (let i = 0; i < 8; i++) reg.met(l, T.ROUE + i, 0, 0, 0, i ? 0 : R); reg.met(l, T.GABARIT, 1, 1, 1, 0); c = r; d = [(v.fiche.rouesW || .2) / 2, R, R]; geo = this.F.charge.roues[v.jante] || this.F.charge.roues[v.fiche.style]; if (!geo) { reg.rend(l); return null; } }
    else { const i = PIECES.indexOf(e.piece); const b = v.mod.pieces[e.piece]; if (!b) { reg.rend(l); return null; } for (let k = 0; k < 16; k++) reg.met(l, T.PIECE + k * 2 + 1, 0, 1, 0, k === i ? 1 : 0); reg.met(l, T.PIECE + i * 2, 0, 0, 0, 0); for (let k = 0; k < 8; k++) reg.met(l, T.ROUE + k, 0, 0, 0, 0); c = b.c; d = b.d; geo = v.mod.L0; }
    m.fromArray(v.M); const p = new THREE.Vector3(...c).applyMatrix4(m), rot = new THREE.Quaternion().setFromRotationMatrix(m), el = e.elan || {}, z = new THREE.Vector3(el.x || 0, el.y ?? 2, el.z || 0).applyQuaternion(rot); reg.D.fill(0, l * 16, l * 16 + 16); const mince = d.indexOf(Math.min(...d));
    const x = { l, geo, roue: roue ? 1 : 0, vitre: !roue && v.mod.V0, c, p, rot, v: new THREE.Vector3(vit.x + z.x + (Math.random() - .5), vit.y + Math.max(z.y, .5), vit.z + z.z + (Math.random() - .5)), w: new THREE.Vector3((Math.random() - .5) * 7, (Math.random() - .5) * 5, (Math.random() - .5) * 7), d, mince, r: d[mince] * .6 + .02, R: Math.max(...d), age: 0, dort: false, sol: -1e3 }; this.l.push(x); return x;
  }
  enleve(x) { const i = this.l.indexOf(x); if (i >= 0) this.l.splice(i, 1); this.F.reg.rend(x.l); }
  maj(dt) {
    for (const x of [...this.l]) {
      x.age += dt; if (x.age > 90) { this.enleve(x); continue; } if (x.dort) continue; const h = this.W?.hAt ? this.W.hAt(x.p.x, x.p.z, x.p.y + .5) : 0, k = Math.max(1, Math.ceil(dt / .02)), s = dt / k; n.set(x.mince === 0 ? 1 : 0, x.mince === 1 ? 1 : 0, x.mince === 2 ? 1 : 0).applyQuaternion(x.rot);
      for (let i = 0; i < k; i++) {
        x.v.y -= 9.81 * s; if (!x.roue) x.v.multiplyScalar(1 - .10 * s); x.p.addScaledVector(x.v, s); const a = x.w.length(); if (a > 1e-3) { q.setFromAxisAngle(w.copy(x.w).divideScalar(a), a * s); x.rot.premultiply(q).normalize(); }
        const plat = Math.abs(n.y), ray = x.roue ? (plat > .8 ? x.d[0] : x.R) : x.r + x.R * .35 * (1 - plat); if (x.p.y < h + ray) { x.p.y = h + ray; const c = -x.v.y; if (c > .6) { x.v.y = c * .32; if (c > 1.4) this.quandHeurte?.(x, c); x.w.x += (Math.random() - .5) * c * 1.5; x.w.z += (Math.random() - .5) * c * 1.5; } else x.v.y = 0; const g = Math.exp(-(x.roue && plat < .5 ? .5 : 5) * s); x.v.x *= g; x.v.z *= g; x.w.multiplyScalar(Math.exp(-(x.roue ? 1.2 : 3.5) * s)); // se couche à plat
          w.copy(n).cross(haut.set(0, n.y >= 0 ? 1 : -1, 0)); x.w.addScaledVector(w, (x.roue ? 5 : 16) * s); }
      }
      if (x.age > 1.5 && x.v.lengthSq() < .02 && x.w.lengthSq() < .05 && Math.abs(n.y) > .97) x.dort = true;
    }
  }
  dessine(F, cx, cy, cz) { const lim = F.seuils[1] * 1.2; for (const x of this.l) { if (Math.hypot(x.p.x - cx, x.p.y - cy, x.p.z - cz) > lim) continue; m.compose(x.p, x.rot, un); if (!x.roue) m.multiply(t.makeTranslation(-x.c[0], -x.c[1], -x.c[2])); F.reg.M.set(m.elements, x.l * 16); F.P[0].met(x.geo, x.l, x.roue); if (x.vitre) F.V.met(x.vitre, x.l); F.effets.poseOmbre(x.p.x, x.p.y - .05, x.p.z, 0, x.R * 1.4, x.R * 1.2, 0, 0); } }
  vide() { while (this.l.length) this.enleve(this.l[0]); }
}
