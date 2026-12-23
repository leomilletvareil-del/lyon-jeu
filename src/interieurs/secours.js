// Pièce simple d'un lieu pas encore fabriqué : murs, sols, meubles et rayons garnis tirés du plan, lumière calculée au chargement (lampes avec ombres, recoins assombris).
import * as THREE from 'three';
import { eclairePar } from './dessin.js';
const c3 = (h) => new THREE.Color(h), D = Math.PI / 180;
/** matière du plan -> [couche de la bibliothèque, teinte sRGB] */
const M = {
  parquet: ['bois', 0xc79a6b], carrelage: ['plastique', 0xd9d8d2], carreaux: ['marbre', 0xe6e2d8], tomette: ['brique', 0xc87a56], marbre: ['marbre', 0xf2efe8], beton: ['beton', 0xc9c8c4], dalle: ['dalle_granit', 0xd8d2c6], pave: ['pave_vieux', 0xcfc8bc], terre: ['terre', 0xb9a58c], tapis: ['tissu', 0x7a1f28], lino: ['plastique', 0x9fb0b2], ballast: ['gravier', 0x8d877e], tole: ['metal_peint', 0x9aa3a6],
  platre: ['enduit', 0xf1ece1], enduit: ['enduit_vieux', 0xece2cf], boiserie: ['bois', 0x7d5234], brique: ['brique', 0xc98d6c], pierre: ['pierre_doree_assise', 0xe6d6b4], velours: ['tissu', 0x6b1a24], soie: ['tissu', 0x7f9380], casiers: ['metal_peint', 0xb0a58d], noir: ['enduit', 0x26262a], blanc: ['enduit', 0xf6f3ec], poutres: ['enduit', 0xf3ecdd], dalles: ['enduit', 0xf4f4f1], voute: ['enduit_vieux', 0xeee3cf],
  bois: ['bois', 0xa5764b], tissu: ['tissu', 0xc9bfae], cuir: ['tissu', 0x5a3424], metal: ['metal_peint', 0x7f878b], inox: ['metal', 0xd2d6d8], acier: ['metal', 0xa9adb0], zinc: ['zinc', 0xc9cdce], fonte: ['fonte', 0x3a3b3d], email: ['plastique', 0xf4f4f0], laque: ['plastique', 0x17181b], nappe: ['tissu', 0xe9e2d2], verre: ['plastique', 0x9fb6ba], miroir: ['plastique', 0xb9c6ca], rayon: ['bois', 0x9a7450], caisse: ['bois', 0xb98f5e], affiche: ['tissu', 0xd8c9a0], cible: ['tissu', 0xf0ead8], bas: ['enduit', 0x101012],
};
const PRODUITS = [0xc8372d, 0xe8a72f, 0x2f6e8a, 0xf2ead8, 0x4f8a4a, 0x7a3e86, 0xe06a3c, 0x23303a, 0xd9c9a4, 0xb8b4a8], HABITS = [0x2b3442, 0x7a2d2a, 0xc9b58f, 0x46594a, 0x1d1d20, 0xb9b6ae, 0x86603c, 0x5a6f8c];
function hasard(g) { let s = g >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** maillage dans le repère du lieu : { P, N, U, C, A, I } */
export function maille(plan, noms, graine = 1) {
  const P = [], N = [], U = [], C = [], A = [], I = [], r = hasard(graine), col = new THREE.Color();
  /** rectangle o + u·a + v·b, découpé tous les `pas` mètres ; a × b = normale */
  const quad = (o, a, b, m, pas = .7, teinte = null, varie = 0) => {
    const [couche, tc] = M[m] || M.platre, la = Math.hypot(...a), lb = Math.hypot(...b); if (la < 1e-3 || lb < 1e-3) return; const na = Math.max(1, Math.min(60, Math.ceil(la / pas))), nb = Math.max(1, Math.min(60, Math.ceil(lb / pas))), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], ln = Math.hypot(...n), b0 = P.length / 3, k = Math.max(0, noms.indexOf(couche)); col.copy(c3(teinte ?? tc)); if (varie) col.multiplyScalar(1 + (r() - .5) * varie);
    for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) { const u = i / na, v = j / nb; P.push(o[0] + a[0] * u + b[0] * v, o[1] + a[1] * u + b[1] * v, o[2] + a[2] * u + b[2] * v); N.push(n[0] / ln, n[1] / ln, n[2] / ln); U.push(u * la + o[0] * .37 + o[2] * .11, v * lb + o[1] * .29); C.push(col.r, col.g, col.b); A.push(k); }
    for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) { const p = b0 + j * (na + 1) + i; I.push(p, p + 1, p + na + 2, p, p + na + 2, p + na + 1); }
  };
  const boite = (cx, cy, z0, z1, hx, hy, rot, m, pas = .8, teinte = null, varie = 0, dessous = false) => {
    const s = Math.sin(rot), c = Math.cos(rot), q = (u, v, z) => [cx + u * c - v * s, cy + u * s + v * c, z], a = [2 * hx * c, 2 * hx * s, 0], b = [-2 * hy * s, 2 * hy * c, 0], h = [0, 0, z1 - z0], ng = (v) => v.map((x) => -x);
    quad(q(-hx, -hy, z0), a, h, m, pas, teinte, varie); quad(q(hx, hy, z0), ng(a), h, m, pas, teinte, varie); quad(q(hx, -hy, z0), b, h, m, pas, teinte, varie); quad(q(-hx, hy, z0), ng(b), h, m, pas, teinte, varie); quad(q(-hx, -hy, z1), a, b, m, pas, teinte, varie); if (dessous) quad(q(-hx, hy, z0), a, ng(b), m, pas, teinte, varie);
  };
  for (const s of plan.sols) {
    const [x0, x1, y0, y1, z0, z1, axe, m = 'parquet'] = s; if (z0 === z1) { quad([x0, y0, z0], [x1 - x0, 0, 0], [0, y1 - y0, 0], m, .6); continue; }
    const n = Math.max(2, Math.round(Math.abs(z1 - z0) / .17)), h = (z1 - z0) / n; for (let k = 0; k < n; k++) { const u0 = k / n, u1 = (k + 1) / n, za = Math.max(z0 + h * k, z0 + h * (k + 1)), Y0 = axe === 'x' ? y0 : y0 + (y1 - y0) * u0, Y1 = axe === 'x' ? y1 : y0 + (y1 - y0) * u1, X0 = axe === 'x' ? x0 + (x1 - x0) * u0 : x0, X1 = axe === 'x' ? x0 + (x1 - x0) * u1 : x1; boite((X0 + X1) / 2, (Y0 + Y1) / 2, za - Math.abs(h) - .02, za, (X1 - X0) / 2, (Y1 - Y0) / 2, 0, m, 1.2); }
  }
  for (const p of plan.plafonds) { quad([p[0], p[3], p[4]], [p[1] - p[0], 0, 0], [0, p[2] - p[3], 0], p[5] || 'blanc', .8); if (p[5] === 'poutres') for (let y = p[2] + .4; y < p[3]; y += .62) boite((p[0] + p[1]) / 2, y, p[4] - .2, p[4], (p[1] - p[0]) / 2, .08, 0, 'bois', 1.2, 0x5a3f28, .3, true); }
  for (const m of plan.murs) { const [x0, y0, x1, y1, b, h, mat] = m; quad([x1, y1, b], [x0 - x1, y0 - y1, 0], [0, 0, h - b], mat, .6); if (h - b > 2 && !/carrel|tole|casiers|pierre|noir/.test(mat)) { const l = Math.hypot(x1 - x0, y1 - y0), nx = (y0 - y1) / l, ny = (x1 - x0) / l; quad([x1 + nx * .02, y1 + ny * .02, b], [x0 - x1, y0 - y1, 0], [0, 0, .11], 'bois', 1.4, 0xe4ddd0); } }
  for (const b of plan.blocs) {
    const [x0, x1, y0, y1, z0, z1, rot, mat, nom] = b, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hx = (x1 - x0) / 2, hy = (y1 - y0) / 2, a = (rot || 0) * D, s = Math.sin(a), c = Math.cos(a), h = z1 - z0;
    const dans = (u, v, zz0, zz1, hu, hv, m, t = null, va = 0) => boite(cx + u * c - v * s, cy + u * s + v * c, zz0, zz1, hu, hv, a, m, 2, t, va);
    if (/^rayon$|^casiers$/.test(mat) || (mat === 'verre' && h > 1.6)) { // étagères garnies, ouvertes du grand côté
      const long = hx >= hy, L = long ? hx : hy, E = long ? hy : hx, n = Math.max(2, Math.round(h / .42)), un = plan.murs.some((m) => Math.abs(m[0] - m[2]) < .01 ? Math.abs(m[0] - (long ? 1e9 : cx < 0 ? x0 : x1)) < .1 : Math.abs(m[1] - (long ? y1 : 1e9)) < .1), froid = mat === 'verre';
      const met = (u, v, z, z2, hu, hv, m, t, va) => (long ? dans(u, v, z, z2, hu, hv, m, t, va) : dans(v, u, z, z2, hv, hu, m, t, va)); met(0, un ? E * .8 * (long ? 1 : cx < 0 ? -1 : 1) : 0, z0, z1, L, .02, froid ? 'email' : 'bois', froid ? 0xf2f6f6 : 0x8a6846); for (const q of [-1, 1]) met(q * L, 0, z0, z1, .02, E, froid ? 'metal' : 'bois', froid ? 0x3a4144 : 0x8a6846);
      for (let k = 0; k < n; k++) { const z = z0 + .06 + (k * (h - .06)) / n; met(0, 0, z - .025, z, L, E, froid ? 'metal' : 'bois', froid ? 0xdfe6e6 : 0xa07a52); if (mat === 'casiers') { for (let u = -L + .16; u < L - .1; u += .32) met(u, 0, z + .02, z + (h - .06) / n - .04, .145, E, 'metal_', 0xb0a58d, .1); continue; }
        for (const q of un ? [long ? -1 : cx < 0 ? 1 : -1] : [-1, 1]) { let u = -L + .05; while (u < L - .08) { const w = .05 + r() * .11, hh = Math.min((h - .06) / n - .07, .1 + r() * .2), t = PRODUITS[Math.floor(r() * PRODUITS.length)], serie = 1 + Math.floor(r() * 4); for (let i = 0; i < serie && u < L - .08; i++) { met(u + w / 2, q * E * .48, z, z + hh, w / 2 - .004, E * .42, froid ? 'plastique' : 'nappe', t, .12); u += w; } u += r() * .03; } } }
    } else if (mat === 'tissu' && /portant/.test(nom)) { const long = hx >= hy, L = long ? hx : hy; for (let u = -L; u < L; u += .055) { const t = HABITS[Math.floor(r() * HABITS.length)], hh = .7 + r() * .35; long ? dans(u, 0, z1 - .12 - hh, z1 - .12, .018, hy * .8, 'tissu', t, .2) : dans(0, u, z1 - .12 - hh, z1 - .12, hx * .8, .018, 'tissu', t, .2); } long ? dans(0, 0, z1 - .1, z1 - .07, L, .015, 'inox') : dans(0, 0, z1 - .1, z1 - .07, .015, L, 'inox'); for (const q of [-1, 1]) long ? dans(q * L, 0, z0, z1 - .07, .015, .015, 'inox') : dans(0, q * L, z0, z1 - .07, .015, .015, 'inox');
    } else if (h < .82 && h > .6 && /bois|nappe|marbre|metal|laque/.test(mat) && z0 < .1 + Math.min(...plan.sols.map((q) => q[4]).concat(0)) + 9 && hx * hy > .1) { dans(0, 0, z1 - .035, z1, hx, hy, mat); for (const u of [-1, 1]) for (const v of [-1, 1]) dans(u * (hx - .05), v * (hy - .05), z0, z1 - .035, .025, .025, 'bois', 0x5a3f28); // table
    } else { boite(cx, cy, z0, z1, hx, hy, a, mat, .7); if (/comptoir|guichets|bar$/.test(nom) && mat !== 'zinc') dans(0, 0, z1, z1 + .035, hx + .03, hy + .03, 'marbre', 0x6a5a4a); }
  }
  // globes au plafond, seulement là où il y a une lampe
  for (const l of plan.lampes) dans3(l[0], l[1], l[2] + .06); function dans3(x, y, z) { const b0 = P.length / 3; boite(x, y, z, z + .05, .16, .16, 0, 'email', 2, 0xffffff, 0, true); for (let i = b0; i < P.length / 3; i++) A[i] = -1; }
  return { P: new Float32Array(P), N: new Float32Array(N), U: new Float32Array(U), C: new Float32Array(C), A: new Float32Array(A), I: new Uint32Array(I) };
}
/** lumière par sommet : lampes avec ombre portée des meubles, plus un ambiant qui baisse dans les recoins. Valeur 1 = feuille blanche au soleil. */
export function cuisson(g, plan, salle, F) {
  const n = g.P.length / 3, L = new Uint8Array(n * 3), am = plan.ambiance, co = am.couleur, k0 = am.lumiere, dirs = []; for (let i = 0; i < 9; i++) { const u = (i + .5) / 9, a = i * 2.39996, r = Math.sqrt(u); dirs.push([r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]); }
  const la = plan.lampes.map(([x, y, z, f = 3, p = 7, c = null]) => ({ x, y, z, f, p2: p * p, c: c || co })), o = { x: 0, y: 0, z: 0 }, d = { x: 0, y: 0, z: 0 }, vers = (X, Y, Z) => { d.x = X * F.rx - Y * F.nx; d.y = Z; d.z = X * F.rz - Y * F.nz; }, memo = new Map();
  for (let i = 0; i < n; i++) {
    const X = g.P[i * 3], Y = g.P[i * 3 + 1], Z = g.P[i * 3 + 2], nx = g.N[i * 3], ny = g.N[i * 3 + 1], nz = g.N[i * 3 + 2]; if (g.A[i] < 0) { L[i * 3] = L[i * 3 + 1] = L[i * 3 + 2] = 255; continue; } const cle = Math.round(X * 20) + ',' + Math.round(Y * 20) + ',' + Math.round(Z * 20) + ',' + Math.round(nx * 3) + Math.round(ny * 3) + Math.round(nz * 3); let e = memo.get(cle);
    if (!e) {
      const p = F.monde(X + nx * .06, Y + ny * .06, Z + nz * .06); o.x = p.x; o.y = p.y; o.z = p.z; const h = Math.abs(nz) > .9 ? [1, 0, 0] : [0, 0, 1]; let tx = h[1] * nz - h[2] * ny, ty = h[2] * nx - h[0] * nz, tz = h[0] * ny - h[1] * nx; const l = Math.hypot(tx, ty, tz); tx /= l; ty /= l; tz /= l; const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx; let ao = 0;
      for (const q of dirs) { vers(tx * q[0] + bx * q[1] + nx * q[2], ty * q[0] + by * q[1] + ny * q[2], tz * q[0] + bz * q[1] + nz * q[2]); const t = salle.rayon(o, d, 2.2); ao += t ? Math.min(1, t.t / 2.2) : 1; } ao /= dirs.length;
      const b = k0 * (.16 + .84 * ao * ao) * (.86 + .14 * nz); e = [co[0] * b, co[1] * b, co[2] * b];
      for (const q of la) { const ex = q.x - X, ey = q.y - Y, ez = q.z - Z, d2 = ex * ex + ey * ey + ez * ez; if (d2 > q.p2) continue; const dl = Math.sqrt(d2), cs = (ex * nx + ey * ny + ez * nz) / dl; if (cs <= 0) continue; const f0 = 1 - d2 / q.p2, f = (q.f * .16 * cs * f0 * f0) / (d2 * .35 + .5); if (f < .004) continue; vers(ex / dl, ey / dl, ez / dl); const t = salle.rayon(o, d, dl - .12); if (t) continue; e[0] += q.c[0] * f; e[1] += q.c[1] * f; e[2] += q.c[2] * f; }
      memo.set(cle, e);
    }
    for (let k = 0; k < 3; k++) L[i * 3 + k] = Math.min(255, Math.sqrt(e[k] / 4) * 255 + .5);
  } return L;
}
export function dessinSimple(ctx, plan, salle, F, graine) {
  const g = maille(plan, ctx.mat.noms, graine), L = cuisson(g, plan, salle, F), geo = new THREE.BufferGeometry(); const A = g.A.map((a) => Math.max(0, a)); for (let i = 0; i < A.length; i++) if (g.A[i] < 0) { g.C[i * 3] = g.C[i * 3 + 1] = g.C[i * 3 + 2] = 1; }
  // repère du lieu (x droite, y fond, z haut) -> repère three du groupe (x droite, y haut, -z fond)
  const n = g.P.length / 3, P = new Float32Array(n * 3), N = new Float32Array(n * 3); for (let i = 0; i < n; i++) { P[i * 3] = g.P[i * 3]; P[i * 3 + 1] = g.P[i * 3 + 2]; P[i * 3 + 2] = -g.P[i * 3 + 1]; N[i * 3] = g.N[i * 3]; N[i * 3 + 1] = g.N[i * 3 + 2]; N[i * 3 + 2] = -g.N[i * 3 + 1]; }
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(g.U, 2)); geo.setAttribute('color', new THREE.BufferAttribute(g.C, 3)); geo.setAttribute('aMat', new THREE.BufferAttribute(A, 1)); geo.setAttribute('aLum', new THREE.BufferAttribute(L, 3, true)); geo.setIndex(new THREE.BufferAttribute(g.I, 1));
  const gr = new THREE.Group(), me = new THREE.Mesh(geo, eclairePar(ctx, 'bibliotheque')); me.name = 'piece simple'; me.castShadow = false; me.receiveShadow = false; gr.add(me); return { groupe: gr, triangles: g.I.length / 3, dispose() { geo.dispose(); } };
}
