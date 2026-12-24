// Pièce simple d'un lieu pas encore fabriqué : murs, sols, meubles et rayons garnis tirés du plan, lumière calculée au chargement (lampes avec ombres, recoins assombris).
import * as THREE from 'three';
import { eclairePar, auDehors } from './dessin.js';
import { maille, empreinte } from './formes.js';
export { maille, empreinte, graineDe, NOMS } from './formes.js';
const c3 = (h) => new THREE.Color(h), D = Math.PI / 180;
/** lumière par sommet : lampes avec ombre portée des meubles, plus un ambiant qui baisse dans les recoins. Valeur 1 = feuille blanche au soleil. */
export function cuisson(g, plan, salle, F) {
  const n = g.P.length / 3, vite = n > 9000, L = new Uint8Array(n * 3), am = plan.ambiance, // vite : pièce très meublée sans lumière rangée, on se passe des ombres plutôt que d'arrêter le jeu une seconde
     co = am.couleur, k0 = am.lumiere, dirs = []; for (let i = 0; i < 9; i++) { const u = (i + .5) / 9, a = i * 2.39996, r = Math.sqrt(u); dirs.push([r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]); }
  const la = plan.lampes.map(([x, y, z, f = 3, p = 7, c = null]) => ({ x, y, z, f, p2: p * p, c: c || co })), o = { x: 0, y: 0, z: 0 }, d = { x: 0, y: 0, z: 0 }, vers = (X, Y, Z) => { d.x = X * F.rx - Y * F.nx; d.y = Z; d.z = X * F.rz - Y * F.nz; }, memo = new Map();
  for (let i = 0; i < n; i++) {
    const X = g.P[i * 3], Y = g.P[i * 3 + 1], Z = g.P[i * 3 + 2], nx = g.N[i * 3], ny = g.N[i * 3 + 1], nz = g.N[i * 3 + 2]; if (g.A[i] < 0) { L[i * 3] = L[i * 3 + 1] = L[i * 3 + 2] = g.A[i] < -1 ? 253 : 255; continue; } const cle = Math.round(X * 20) + ',' + Math.round(Y * 20) + ',' + Math.round(Z * 20) + ',' + Math.round(nx * 3) + Math.round(ny * 3) + Math.round(nz * 3); let e = memo.get(cle);
    if (!e) {
      const p = F.monde(X + nx * .06, Y + ny * .06, Z + nz * .06); o.x = p.x; o.y = p.y; o.z = p.z; const h = Math.abs(nz) > .9 ? [1, 0, 0] : [0, 0, 1]; let tx = h[1] * nz - h[2] * ny, ty = h[2] * nx - h[0] * nz, tz = h[0] * ny - h[1] * nx; const l = Math.hypot(tx, ty, tz); tx /= l; ty /= l; tz /= l; const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx; let ao = 0;
      if (vite) ao = dirs.length * .8; else for (const q of dirs) { vers(tx * q[0] + bx * q[1] + nx * q[2], ty * q[0] + by * q[1] + ny * q[2], tz * q[0] + bz * q[1] + nz * q[2]); const t = salle.rayon(o, d, 2.2); ao += t ? Math.min(1, t.t / 2.2) : 1; } ao /= dirs.length;
      const b = k0 * (.16 + .84 * ao * ao) * (.86 + .14 * nz); e = [co[0] * b, co[1] * b, co[2] * b];
      for (const q of la) { const ex = q.x - X, ey = q.y - Y, ez = q.z - Z, d2 = ex * ex + ey * ey + ez * ez; if (d2 > q.p2) continue; const dl = Math.sqrt(d2), cs = (ex * nx + ey * ny + ez * nz) / dl; if (cs <= 0) continue; const f0 = 1 - d2 / q.p2, f = (q.f * .16 * cs * f0 * f0) / (d2 * .35 + .5); if (f < .004) continue; vers(ex / dl, ey / dl, ez / dl); if (!vite && salle.rayon(o, d, dl - .12)) continue; e[0] += q.c[0] * f; e[1] += q.c[1] * f; e[2] += q.c[2] * f; }
      memo.set(cle, e);
    }
    for (let k = 0; k < 3; k++) L[i * 3 + k] = Math.min(250, Math.sqrt(e[k] / 4) * 255 + .5);
  } return L;
}
/** repère du lieu (x droite, y fond, z haut) -> repère three du groupe (x droite, y haut, -z fond) */
/** couleur moyenne de chaque matière de la bibliothèque : la teinte voulue est divisée par elle, sinon le bois et la brique sortent deux fois trop sombres et trop rouges */
let MOY = null; const moyennes = (ctx) => { MOY = (ctx.mat.noms || []).map((n) => ctx.mat.table?.[n]?.moy || [1, 1, 1]); };
function geometrie(g, L, tri = null) {
  const n = g.P.length / 3, P = new Float32Array(n * 3), N = new Float32Array(n * 3), geo = new THREE.BufferGeometry(), A = g.A.map((a) => Math.max(0, a)); for (let i = 0; i < n; i++) { if (g.A[i] < 0) g.C[i * 3] = g.C[i * 3 + 1] = g.C[i * 3 + 2] = 1; else if (MOY && !g.normee) { const m = MOY[g.A[i]]; if (m) for (let e = 0; e < 3; e++) g.C[i * 3 + e] = Math.min(5, g.C[i * 3 + e] / Math.max(.06, m[e])); } P[i * 3] = g.P[i * 3]; P[i * 3 + 1] = g.P[i * 3 + 2]; P[i * 3 + 2] = -g.P[i * 3 + 1]; N[i * 3] = g.N[i * 3]; N[i * 3 + 1] = g.N[i * 3 + 2]; N[i * 3 + 2] = -g.N[i * 3 + 1]; }
  g.normee = true; geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(g.U, 2)); geo.setAttribute('color', new THREE.BufferAttribute(g.C, 3)); geo.setAttribute('aMat', new THREE.BufferAttribute(A, 1)); geo.setAttribute('aLum', new THREE.BufferAttribute(L, 3, true)); geo.setIndex(new THREE.BufferAttribute(tri || g.I, 1)); return geo;
}
/** morceau de décor qui tombe d'un bloc : il pivote sur son pied, casse en deux contre la façade d'en face, et s'abat */
class Pan {
  constructor(m, g, L, mat) {
    this.sens = m.sens; this.h = m.h; this.zc = m.coupe; const [ax] = m.axe, bas = [], haut = []; for (let i = 0; i < g.I.length; i += 3) { const z = (g.P[g.I[i] * 3 + 2] + g.P[g.I[i + 1] * 3 + 2] + g.P[g.I[i + 2] * 3 + 2]) / 3; (z < m.coupe ? bas : haut).push(g.I[i], g.I[i + 1], g.I[i + 2]); }
    this.pied = new THREE.Group(); this.pied.position.set(ax, 0, 0); this.joint = new THREE.Group(); this.joint.position.set(0, m.coupe, 0); this.pied.add(this.joint); const a = new THREE.Mesh(geometrie(g, L, new Uint32Array(bas)), mat), b = new THREE.Mesh(geometrie(g, L, new Uint32Array(haut)), mat); a.position.set(-ax, 0, 0); b.position.set(-ax, -m.coupe, 0); for (const q of [a, b]) q.castShadow = q.receiveShadow = false; this.pied.add(a); this.joint.add(b); this.geos = [a.geometry, b.geometry]; this.t = -1;
  }
  tombe() { if (this.t >= 0) return this.fin; this.t = .035; this.v = 0; return (this.fin = new Promise((ok) => (this.ok = ok))); }
  maj(dt) { // pendule renversé ; le haut se replie quand il touche en face
    if (this.t < 0 || this.t >= Math.PI / 2) return false; this.v += 1.5 * 9.81 / this.h * Math.sin(this.t) * dt; this.t = Math.min(Math.PI / 2, this.t + this.v * dt); const k = Math.min(1, Math.max(0, (this.t - .62) / .9)); this.pied.rotation.z = -this.sens * this.t; this.joint.rotation.z = this.sens * k * k * (3 - 2 * k) * 3.02; if (this.t >= Math.PI / 2) { this.ok?.(); return true; } return false;
  }
}
/** portail d'un lieu sans immeuble, vu de la rue (l.porte = 'tole' | 'service') */
export function portail(ctx, quoi) { moyennes(ctx); const g = maille({ H: 3, sols: [], plafonds: [], murs: [], blocs: [], lampes: [], portes: [], decor: 'portail_' + quoi }, ctx.mat.noms, 5), geo = geometrie(g, new Uint8Array(g.P.length)), m = new THREE.Mesh(geo, auDehors(ctx)); m.name = 'portail ' + quoi; m.castShadow = m.receiveShadow = true; return m; }
/** vantail : pivote sur ses gonds */
class Battant {
  constructor(m, g, L, mat) { const [x, y] = m.battant; this.pied = new THREE.Group(); this.pied.position.set(x, 0, -y); const a = new THREE.Mesh(geometrie(g, L), mat); a.position.set(-x, 0, y); this.pied.add(a); this.geos = [a.geometry]; this.t = this.but = 0; }
  va(but) { this.but = but; if (this.t === but) return null; return (this.fin = new Promise((ok) => (this.ok = ok))); }
  maj(dt) { if (this.t === this.but) return false; const d = this.but - this.t, p = dt * 2.1; this.t = Math.abs(d) <= p ? this.but : this.t + Math.sign(d) * p; this.pied.rotation.y = this.t; if (this.t === this.but) this.ok?.(); return false; }
}
/** lumière rangée par tools/interieurs/lumieres.mjs : { meta: { h, n }, l: [octets par morceau] } */
const range = (lum, G) => { if (!lum || lum.meta.h !== empreinte(G)) return null; return lum.l.map((D, j) => { const n = G[j].P.length / 3, L = new Uint8Array(n * 3); for (let e = 0; e < 3; e++) { let v = 0; for (let i = 0; i < n; i++) L[i * 3 + e] = v = (v + D[e * n + i]) & 255; } return L; }); };
/** g : formes déjà fabriquées par l'ouvrier ; sinon elles le sont ici */
export function dessinSimple(ctx, plan, salle, F, graine, lum = null, g = null) { moyennes(ctx);
  g ||= maille(plan, ctx.mat.noms, graine); const pret = range(lum, [g, ...g.mobiles.map((m) => m.g)]), mat = eclairePar(ctx, 'bibliotheque'), gr = new THREE.Group(), geos = [geometrie(g, pret?.[0] || cuisson(g, plan, salle, F))], me = new THREE.Mesh(geos[0], mat); me.name = 'piece simple'; me.castShadow = false; me.receiveShadow = false; gr.add(me); let tri = g.I.length / 3; const mobiles = new Map();
  for (const [j, m] of g.mobiles.entries()) { const p = new (m.battant ? Battant : Pan)(m, m.g, pret?.[j + 1] || cuisson(m.g, plan, salle, F), mat); mobiles.set(m.nom, p); gr.add(p.pied); geos.push(...p.geos); tri += m.g.I.length / 3; }
  let ecran = null; if (plan.ecran) { const [x, y, z, l, h] = plan.ecran; ecran = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshBasicMaterial({ color: 0x8f8c84 })); ecran.name = 'ecran'; ecran.position.set(x, z, -y); ecran.rotation.y = Math.PI; gr.add(ecran); geos.push(ecran.geometry, ecran.material); } // toile blanche : l'image projetée se pose dans material.map
  return { groupe: gr, triangles: tri, mobiles, ecran, lumiere: pret ? 'rangée' : 'calculée', anime(nom, geste) { const p = mobiles.get(nom); return !p ? null : p.tombe ? (geste === 'tombe' ? p.tombe() : null) : p.va(geste === 'ferme' ? 0 : /arrache|casse/.test(geste) ? 2.5 : 1.75); }, maj: mobiles.size ? (dt, chute) => { for (const [nom, p] of mobiles) if (p.maj(dt)) chute?.(nom, p); } : null, dispose() { for (const q of geos) q.dispose(); } };
}
