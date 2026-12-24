// Ce que la rue cache. Pour chaque direction autour de l'œil, la hauteur des murs déjà rencontrés ; tout ce qui est plus loin et plus bas est derrière eux et n'est pas dessiné.
// Seulement des murs entiers, vus de face, du sol à leur point le plus bas : on ne cache jamais une chose visible. Angles « en losange » (0..4) : ni sinus ni arc tangente. Environ 0,2 ms par image.
import * as THREE from 'three';
const N = 1024, K = N / 4, R = [9, 14, 20, 28, 40, 56, 80, 115, 160], NR = R.length, PORTEE = 175;
const UX = new Float32Array(N + 1), UZ = new Float32Array(N + 1); for (let i = 0; i <= N; i++) { const q = i / K, x = q < 1 ? 1 - q : q < 2 ? 1 - q : q < 3 ? q - 3 : q - 3, z = q < 1 ? q : q < 2 ? 2 - q : q < 3 ? 2 - q : q - 4, l = Math.hypot(x, z) || 1; UX[i] = x / l; UZ[i] = z / l; }
/** angle en losange, croissant avec l'angle, de 0 à 4 */
const angle = (x, z) => (z >= 0 ? (x >= 0 ? z / (x + z + 1e-9) : 1 - x / (z - x + 1e-9)) : x < 0 ? 2 - z / (-x - z + 1e-9) : 3 + x / (x - z + 1e-9));
export class Voile {
  constructor(col) { this.col = col; this.H = new Float32Array(NR * N); this.W = new Float32Array(0); this.nW = 0; this.x0 = this.z0 = 1e9; this.nS = -1; this.actif = true; this.x = this.y = this.z = 0; this.pret = false; this.refaits = 0; }
  /** le voile vaut-il pour cette caméra ? Si l'œil a bougé depuis le calcul (caméra lissée après coup, plan de cinéma), on le refait, trois fois au plus par image */
  pour(cam) { if (!this.actif || !cam.isPerspectiveCamera) return false; const e = cam.matrixWorld.elements; if (Math.abs(e[12] - this.x) + Math.abs(e[13] - this.y) + Math.abs(e[14] - this.z) > .02) { if (this.refaits > 2) return false; this.refaits++; this.maj({ x: e[12], y: e[13], z: e[14] }, true); } return this.pret; }
  /** une fois par image, avant de dessiner */
  maj(cam, encore = false) {
    if (!encore) this.refaits = 0;
    const { x, y, z } = cam, H = this.H; this.x = x; this.y = y; this.z = z; this.pret = false; if (!this.actif) return;
    if (Math.hypot(x - this.x0, z - this.z0) > 6 || this.nS !== this.col.tour) { const q = this.col.ecrans(x, z, PORTEE); this.W = q.W; this.nW = q.n; this.x0 = x; this.z0 = z; this.nS = this.col.tour; }
    if (!this.nW) return; H.fill(-1e9); const W = this.W;
    for (let w = 0, a = 0; w < this.nW; w++, a += 6) {
      const ox = W[a] - x, oz = W[a + 1] - z, dx = W[a + 2], dz = W[a + 3], L = W[a + 4], h = W[a + 5] - .15 - y, nx = -dz, nz = dx, D = ox * nx + oz * nz; if (D > -.25) continue;                    // vu de dos ou par la tranche
      const qa = angle(ox, oz); let qb = angle(ox + dx * L, oz + dz * L), q0 = qa, q1 = qb; if (q1 < q0) { const t = q0; q0 = q1; q1 = t; } if (q1 - q0 > 2) { const t = q0; q0 = q1; q1 = t + 4; }
      const i0 = Math.ceil(q0 * K), i1 = Math.floor(q1 * K); if (i1 <= i0) continue; let c = i0 & (N - 1), d = D / (nx * UX[c] + nz * UZ[c]);
      for (let i = i0; i < i1; i++) { c = (i + 1) & (N - 1); const e = D / (nx * UX[c] + nz * UZ[c]), far = d > e ? d : e, near = d > e ? e : d; d = e; if (!(near > 0) || far > R[NR - 1]) continue; let k = 0; while (R[k] < far) k++; const el = h > 0 ? h / far : h / near, j = k * N + (i & (N - 1)); if (el > H[j]) H[j] = el; }
    }
    for (let j = N; j < NR * N; j++) if (H[j - N] > H[j]) H[j] = H[j - N]; this.pret = true;
  }
  /** cette boîte est-elle entièrement derrière les murs de la rue ? */
  cache(x0, z0, x1, z1, haut) {
    if (!this.pret) return false; const { x, z, H } = this, ax = x0 - x, bx = x1 - x, az = z0 - z, bz = z1 - z, mx = ax > 0 ? ax : bx < 0 ? -bx : 0, mz = az > 0 ? az : bz < 0 ? -bz : 0, d2 = mx * mx + mz * mz; if (d2 < R[0] * R[0]) return false;
    let k = 0; const d = Math.sqrt(d2); while (k < NR - 1 && R[k + 1] <= d) k++; const h = haut + .1 - this.y; let el; if (h > 0) el = h / d; else { const fx = Math.max(-ax, bx), fz = Math.max(-az, bz); el = h / Math.sqrt(fx * fx + fz * fz); }
    const q = angle(ax, az); let q0 = 0, q1 = 0; for (let c = 1; c < 4; c++) { let e = angle(c & 1 ? bx : ax, c & 2 ? bz : az) - q; if (e > 2) e -= 4; else if (e < -2) e += 4; if (e < q0) q0 = e; else if (e > q1) q1 = e; }
    const i1 = Math.floor((q + q1) * K), o = k * N; for (let i = Math.floor((q + q0) * K); i <= i1; i++) if (H[o + (i & (N - 1))] <= el) return false; return true;
  }
}
/** Un seul appel de dessin pour beaucoup de morceaux (WEBGL_multi_draw) : un maillage ordinaire que three traite comme un BatchedMesh, avec nos propres listes de morceaux. */
let unite = null, zeros = null;
export function grappe(m, max, octets) {
  if (!unite) { const a = new Float32Array(16); a[0] = a[5] = a[10] = a[15] = 1; unite = new THREE.DataTexture(a, 4, 1, THREE.RGBAFormat, THREE.FloatType); unite.needsUpdate = true; zeros = new THREE.DataTexture(new Uint32Array(4096), 64, 64, THREE.RedIntegerFormat, THREE.UnsignedIntType); zeros.needsUpdate = true; }
  m.isBatchedMesh = true; m.frustumCulled = false; m._matricesTexture = unite; m._indirectTexture = zeros; m._colorsTexture = null; m._multiDrawInstances = null; m._multiDrawStarts = new Int32Array(max); m._multiDrawCounts = new Int32Array(max); m._multiDrawCount = 0; m.octetsIndice = octets; return m;
}
const PV = new THREE.Matrix4(), CH = new THREE.Frustum(), BO = new THREE.Box3();
export const champ = (cam) => CH.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth);
/** boîte dans le champ ? */
export const dansChamp = (x0, y0, z0, x1, y1, z1) => { BO.min.set(x0, y0, z0); BO.max.set(x1, y1, z1); return CH.intersectsBox(BO); };
/** ajoute une plage d'indices à la liste ; deux plages qui se suivent n'en font qu'une */
export function trace(m, debut, n) { const c = m._multiDrawCount, S = m._multiDrawStarts, C = m._multiDrawCounts, o = debut * m.octetsIndice; if (c && S[c - 1] + C[c - 1] * m.octetsIndice === o) { C[c - 1] += n; return; } if (c === S.length) return; S[c] = o; C[c] = n; m._multiDrawCount = c + 1; }
const BT = new THREE.Box3(), MT = new THREE.Matrix4();
/**
 * Pour les objets des autres équipes : ce que la rue cache n'est plus dessiné à l'écran, les ombres ne changent pas. À appeler une fois par objet.
 *   BatchedMesh : morceau par morceau. Mesh ou InstancedMesh immobile : d'un bloc, d'après sa boîte (ou sa sphère). Rend vrai si l'objet est pris en charge.
 */
export function sousVoile(V, o) {
  if (!o.isMesh || o.octetsIndice || o.sousVoile || o.isSkinnedMesh) return false;
  if (o.isBatchedMesh) {
    const dessine = o.onBeforeRender, C = []; o.sousVoile = true;
    o.onBeforeRender = function (r, s, cam, ...q) {
      if (V.pour(cam)) for (let i = 0; i < o._instanceInfo.length; i++) { const e = o._instanceInfo[i]; if (!e.active || !e.visible) continue; if (!o.getBoundingBoxAt(e.geometryIndex, BT)) continue; BT.applyMatrix4(MT.fromArray(o._matricesTexture.image.data, i * 16).premultiply(o.matrixWorld)); if (V.cache(BT.min.x, BT.min.z, BT.max.x, BT.max.z, BT.max.y)) { e.visible = false; C.push(e); } }
      o._visibilityChanged = true; dessine.call(o, r, s, cam, ...q); for (const e of C) e.visible = true; C.length = 0;
    }; return true;
  }
  const g = o.geometry; if (!o.frustumCulled || !g) return false; let boite = null; const S = o.isInstancedMesh ? o.boundingSphere : null;
  if (o.isInstancedMesh) { if (!S || !(S.radius < 90)) return false; boite = new THREE.Box3().setFromCenterAndSize(S.center, new THREE.Vector3(2, 2, 2).multiplyScalar(S.radius)); }
  else { if (!g.boundingBox && g.attributes.position?.array && g.attributes.position.count < 400000) g.computeBoundingBox(); if (g.boundingBox && !g.boundingBox.isEmpty()) boite = g.boundingBox; else if (g.boundingSphere) boite = new THREE.Box3().setFromCenterAndSize(g.boundingSphere.center, new THREE.Vector3(2, 2, 2).multiplyScalar(g.boundingSphere.radius)); }
  if (!boite || !(boite.max.x - boite.min.x < 400) || !(boite.max.z - boite.min.z < 400)) return false; o.sousVoile = true; const av = o.onBeforeRender, ap = o.onAfterRender; let n0 = null;
  // un compte négatif : three prépare l'objet mais n'envoie aucun ordre de dessin
  o.onBeforeRender = function (r, s, cam, geo, ...q) { av.call(o, r, s, cam, geo, ...q); if (!V.pour(cam)) return; BT.copy(boite).applyMatrix4(o.matrixWorld); if (V.cache(BT.min.x, BT.min.z, BT.max.x, BT.max.z, BT.max.y)) { n0 = geo.drawRange.count; geo.drawRange.count = -1; } };
  o.onAfterRender = function (r, s, cam, geo, ...q) { if (n0 !== null) { geo.drawRange.count = n0; n0 = null; } ap.call(o, r, s, cam, geo, ...q); }; return true;
}
/** tout ce qui est immobile sous cette racine */
export function voileTout(V, racine, sauf) { let n = 0; racine.traverse((o) => { if (o.isMesh && !o.sousVoile && o !== sauf && sousVoile(V, o)) n++; }); return n; }
