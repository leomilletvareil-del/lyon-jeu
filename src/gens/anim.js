// Animations : lecture des clips, mélange de couches, squelette -> matrices de peau (3 lignes de 4 par os).
// Tout est calculé par le processeur dans des tableaux plats (≈ 5 µs par personne pour 22 os), sans objet THREE.
const NBMAX = 56;
export const NBCORPS = 22;                                             // les 22 premiers os : corps sans les doigts ni le visage
export const OS = { bassin: 0, dos: 1, dos1: 2, dos2: 3, cou: 4, tete: 5, epauleG: 6, brasG: 7, avantG: 8, mainG: 9, cuisseG: 10, molletG: 11, piedG: 12, orteilG: 13, epauleD: 14, brasD: 15, avantD: 16, mainD: 17, cuisseD: 18, molletD: 19, piedD: 20, orteilD: 21, machoire: 52, oeilG: 53, oeilD: 54, paupieres: 55 };
// Masques de couche : part prise par la couche « haut du corps » pour chaque os.
const masque = (f) => Float32Array.from({ length: NBMAX }, (_, i) => f(i));
const G = (i) => (i >= 6 && i <= 9) || (i >= 22 && i <= 36), D = (i) => (i >= 14 && i <= 17) || (i >= 37 && i <= 51);
export const MASQUES = {
  haut: masque((i) => (G(i) || D(i) ? 1 : [0, 0.25, 0.6, 0.9, 1, 1][i] || 0)),
  brasG: masque((i) => (G(i) ? 1 : 0)), brasD: masque((i) => (D(i) ? 1 : i === 4 || i === 5 ? 0.55 : i === 3 ? 0.2 : 0)), bras: masque((i) => (G(i) || D(i) ? 1 : 0)),
};
export class Anims {
  constructor(info, bin) {
    this.info = info; this.nb = info.nb; this.parents = Int8Array.from(info.parents); this.clips = {};
    const brut = new Int16Array(bin);
    for (const [nom, sx] of Object.entries(info.clips)) {
      this.clips[nom] = {};
      for (const s of ['h', 'f']) {
        const c = sx[s], n = c.n, q = new Int16Array(n * this.nb * 4); // défait le codage par différences, range par image
        for (let b = 0; b < this.nb; b++) for (let k = 0; k < 4; k++) { let v = 0; const o = c.off + (b * 4 + k) * n; for (let i = 0; i < n; i++) { v = (v + brut[o + i]) << 16 >> 16; q[(i * this.nb + b) * 4 + k] = v; } }
        this.clips[nom][s] = { nom, n, fps: c.fps, boucle: !!c.boucle, duree: c.boucle ? n / c.fps : (n - 1) / c.fps, vitesse: c.vitesse || 0, orteil: c.orteil || 0, q, t: Float32Array.from(c.t) };
      }
    }
    this.sq = {};
    for (const [s, d] of Object.entries(info.squelettes)) {
      const N = d.pos.length, rp = new Float32Array(N * 3), rq = new Float32Array(N * 4), l = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) { rp.set(d.pos[i], i * 3); rq.set(d.rot[i], i * 4); }
      for (let i = 1; i < N; i++) { const p = this.parents[i], v = [rp[i * 3] - rp[p * 3], rp[i * 3 + 1] - rp[p * 3 + 1], rp[i * 3 + 2] - rp[p * 3 + 2]]; tourneInv(rq, p * 4, v, l, i * 3); }
      const type = s;
      this.sq[s] = { nom: s, type, rp, rq, l, haut: rp[1], ratio: 1 };
    }
    for (const s of Object.values(this.sq)) s.ratio = s.haut / this.sq[s.type].haut;
  }
  clip(nom, sq) { const c = this.clips[nom]; if (!c) throw new Error('animation inconnue : ' + nom); return c[sq.type]; }
  /** Avancée du corps au fil d'un cycle (moyenne 1) : à chaque image, celle qui laisse le pied posé immobile. Calculée une fois par clip ; null si le clip ne se déplace pas. */
  profil(c, sq) {
    if (c.profil !== undefined) return c.profil; if (!c.boucle || !(c.vitesse > 0.4) || c.n < 8) return (c.profil = null); const s = this.sq[sq.type], n = c.n, X = [13, 21], y = new Float32Array(n * 2), z = new Float32Array(n * 2), bas = [9, 9], V = new Float32Array(n), W = new Float32Array(n);
    for (let i = 0; i < n; i++) { lit(c, i / c.fps, 22, this.nb, Q1, T1); for (let k = 0; k < 4; k++) GQ[k] = Q1[k]; GP[0] = T1[0]; GP[1] = T1[1]; GP[2] = T1[2]; for (const b of [10, 11, 12, 13, 18, 19, 20, 21]) suite(b, this.parents[b], s.l); X.forEach((b, j) => { y[i * 2 + j] = GP[b * 3 + 1]; z[i * 2 + j] = GP[b * 3 + 2]; bas[j] = Math.min(bas[j], GP[b * 3 + 1]); }); }
    for (let i = 0; i < n; i++) { const a = ((i + n - 1) % n) * 2, b = ((i + 1) % n) * 2; let v = 0, w = 0; for (let j = 0; j < 2; j++) { const h = (y[i * 2 + j] - bas[j]) / 0.009, p = Math.exp(-h * h); v += p * (z[a + j] - z[b + j]) * c.fps / 2; w += p; } V[i] = w > 0.02 ? v / w : c.vitesse; W[i] = Math.min(1, w); }
    const P = new Float32Array(n); let m = 0; for (let i = 0; i < n; i++) { let v = 0, w = 0; for (let k = -2; k <= 2; k++) { const j = (i + k + n) % n, p = [6, 4, 1][Math.abs(k)] * (0.05 + W[j]); v += p * V[j]; w += p; } P[i] = Math.min(1.7, Math.max(0.45, v / w / c.vitesse)); m += P[i]; } m /= n; for (let i = 0; i < n; i++) P[i] /= m;
    const glisse = (k) => { let g = 0; for (let j = 0; j < 2; j++) { let r = 0, mi = 0, ma = -1; for (let i = 0; i < 2 * n; i++) { r += c.vitesse / c.fps * (1 + (P[i % n] - 1) * k); const Z = r + z[(i % n) * 2 + j]; if (y[(i % n) * 2 + j] < bas[j] + 0.013) { if (ma < mi) mi = ma = Z; else { mi = Math.min(mi, Z); ma = Math.max(ma, Z); } } else { if (ma >= mi) g += ma - mi; mi = 0; ma = -1; } } } return g; }; // on garde la part de correction qui glisse le moins
    let mk = 0, mg = glisse(0) * 0.97; for (const k of [0.3, 0.5, 0.75, 1]) { const g = glisse(k); if (g < mg) { mg = g; mk = k; } } if (!mk) return (c.profil = null); for (let i = 0; i < n; i++) P[i] = 1 + (P[i] - 1) * mk; return (c.profil = P);
  }
}
function tourneInv(q, o, v, out, k) { const x = -q[o], y = -q[o + 1], z = -q[o + 2], w = q[o + 3]; const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); out[k] = v[0] + w * tx + y * tz - z * ty; out[k + 1] = v[1] + w * ty + z * tx - x * tz; out[k + 2] = v[2] + w * tz + x * ty - y * tx; }

const V1 = new Float32Array(3), V2 = new Float32Array(3);
const Q1 = new Float32Array(NBMAX * 4), Q2 = new Float32Array(NBMAX * 4), T1 = new Float32Array(3), T2 = new Float32Array(3), GQ = new Float32Array(NBMAX * 4), GP = new Float32Array(NBMAX * 3);
/** Échantillonne un clip au temps t (s) dans dst (quaternions locaux) et tr (bassin). */
function lit(c, t, nb, NB, dst, tr) {
  let f = t * c.fps; const n = c.n; if (c.boucle) { f %= n; if (f < 0) f += n; } else f = Math.min(Math.max(f, 0), n - 1.0001);
  const i = Math.floor(f), a = f - i, j = c.boucle ? (i + 1) % n : Math.min(i + 1, n - 1), q = c.q, u = i * NB * 4, v = j * NB * 4, e = nb * 4;
  for (let k = 0; k < e; k += 4) {
    const x0 = q[u + k], y0 = q[u + k + 1], z0 = q[u + k + 2], w0 = q[u + k + 3]; let x1 = q[v + k], y1 = q[v + k + 1], z1 = q[v + k + 2], w1 = q[v + k + 3];
    const s = x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 < 0 ? -a : a, r = 1 - a; x1 = x0 * r + x1 * s; y1 = y0 * r + y1 * s; z1 = z0 * r + z1 * s; w1 = w0 * r + w1 * s; const l = 1 / Math.sqrt(x1 * x1 + y1 * y1 + z1 * z1 + w1 * w1); dst[k] = x1 * l; dst[k + 1] = y1 * l; dst[k + 2] = z1 * l; dst[k + 3] = w1 * l;
  }
  const m = c.t; tr[0] = m[i * 3] * (1 - a) + m[j * 3] * a; tr[1] = m[i * 3 + 1] * (1 - a) + m[j * 3 + 1] * a; tr[2] = m[i * 3 + 2] * (1 - a) + m[j * 3 + 2] * a;
}
function mele(A, B, w, nb, M) { // A <- mélange(A, B, w·masque)
  for (let b = 0, k = 0; b < nb; b++, k += 4) {
    let a = M ? w * M[b] : w; if (a <= 0) continue; const r = 1 - a; if (A[k] * B[k] + A[k + 1] * B[k + 1] + A[k + 2] * B[k + 2] + A[k + 3] * B[k + 3] < 0) a = -a;
    const x = A[k] * r + B[k] * a, y = A[k + 1] * r + B[k + 1] * a, z = A[k + 2] * r + B[k + 2] * a, v = A[k + 3] * r + B[k + 3] * a, l = 1 / Math.sqrt(x * x + y * y + z * z + v * v); A[k] = x * l; A[k + 1] = y * l; A[k + 2] = z * l; A[k + 3] = v * l;
  }
}
export function surX(q, k, a) { const s = Math.sin(a / 2), c = Math.cos(a / 2), x = q[k], y = q[k + 1], z = q[k + 2], w = q[k + 3]; q[k] = w * s + x * c; q[k + 1] = y * c + z * s; q[k + 2] = z * c - y * s; q[k + 3] = w * c - x * s; }
export function surZ(q, k, a) { const s = Math.sin(a / 2), c = Math.cos(a / 2), x = q[k], y = q[k + 1], z = q[k + 2], w = q[k + 3]; q[k] = x * c + y * s; q[k + 1] = y * c - x * s; q[k + 2] = w * s + z * c; q[k + 3] = w * c - z * s; }

/** Tourne l'os b (rotations locales Q) d'un angle a autour d'un axe du repère de la personne. */
export function inclineOs(Q, b, parents, nx, ny, nz, a) {
  let x = 0, y = 0, z = 0, w = 1; // rotation globale du parent
  if (parents) { let n = 0; for (let p = parents[b]; p >= 0; p = parents[p]) CH[n++] = p; while (n--) { const k = CH[n] * 4, i = Q[k], j = Q[k + 1], m = Q[k + 2], r = Q[k + 3], X = w * i + x * r + y * m - z * j, Y = w * j - x * m + y * r + z * i, Z = w * m + x * j - y * i + z * r; w = w * r - x * i - y * j - z * m; x = X; y = Y; z = Z; } }
  const tx = 2 * (-y * nz + z * ny), ty = 2 * (-z * nx + x * nz), tz = 2 * (-x * ny + y * nx); tourneDe(Q, b * 4, (nx + w * tx - y * tz + z * ty) * a, (ny + w * ty - z * tx + x * tz) * a, (nz + w * tz - x * ty + y * tx) * a); // axe ramené dans le repère du parent
}
const CH = new Int8Array(16);
/** Enchaîne les os a..nb à partir de rotations locales données (doigts d'un corps inerte). */
export function prolonge(L, a, nb, l, P) { for (let k = a * 4; k < nb * 4; k++) Q1[k] = L[k]; for (let b = a; b < nb; b++) suite(b, P[b], l); }
/** Différence de rotation b -> a sous forme (axe × angle), écrite dans out[k..k+2]. */
function ecartRot(a, b, k, out, o) { // a · b⁻¹
  const bx = -b[k], by = -b[k + 1], bz = -b[k + 2], bw = b[k + 3], ax = a[k], ay = a[k + 1], az = a[k + 2], aw = a[k + 3];
  let x = aw * bx + ax * bw + ay * bz - az * by, y = aw * by - ax * bz + ay * bw + az * bx, z = aw * bz + ax * by - ay * bx + az * bw, w = aw * bw - ax * bx - ay * by - az * bz; if (w < 0) { x = -x; y = -y; z = -z; w = -w; }
  const s = Math.sqrt(x * x + y * y + z * z), f = s < 1e-6 ? 2 : (2 * Math.atan2(s, w)) / s; out[o] = x * f; out[o + 1] = y * f; out[o + 2] = z * f;
}
/** Applique une rotation (axe × angle) à gauche du quaternion Q[k..k+3]. */
function tourneDe(Q, k, x, y, z) {
  const t = Math.sqrt(x * x + y * y + z * z); let s = 0.5, w = 1; if (t > 1e-6) { s = Math.sin(t / 2) / t; w = Math.cos(t / 2); } x *= s; y *= s; z *= s; const a = Q[k], b = Q[k + 1], c = Q[k + 2], d = Q[k + 3];
  Q[k] = w * a + x * d + y * c - z * b; Q[k + 1] = w * b - x * c + y * d + z * a; Q[k + 2] = w * c + x * b - y * a + z * d; Q[k + 3] = w * d - x * a - y * b - z * c;
}
const Q3 = new Float32Array(NBMAX * 4), T3 = new Float32Array(3), LN2x2 = 4 * 0.69314718 / 2;

/** État d'animation d'une personne.
 *  joue() change de mouvement : aucun fondu entre deux clips, la pose garde sa vitesse et l'écart s'éteint (raccord inertiel).
 *  haut() pose une couche sur le haut du corps ; source : fournisseur de pose à la place d'un clip ({ lit(Q, T, nb) }), utilisé par les allures du joueur et des acteurs. */
export class Etat {
  constructor(anims, sq) {
    this.A = anims; this.sq = sq; this.a = null; this.ta = 0; this.va = 1; this.h = null; this.th = 0; this.vh = 1; this.ph = 0; this.ch = 0; this.mh = MASQUES.haut; this.lacet = 0; this.tangage = 0; this.oeilX = 0; this.oeilY = 0; this.regardX = 0; this.regardY = 0; this.cligne = 0; this.bouche = 0; this.ik = null; this.pente = [0, 0]; this.fini = false; this.poings = null; this.racine = null;
    this.source = null; this.apres = null; this.fige = null;                       // apres(Q, T) : retouche de la pose avant l'enchaînement des os ; fige(Q, P) : pose imposée (corps inerte)
    this.P = null; this.P0 = null; this.tr = new Float32Array(6); this.dtP = 0; this.age = 9; this.off = null; this.vof = null; this.ofT = new Float32Array(6); this.demi = 0.1; this.raccord = 0; this.vif = false; this.tours = 0;
  }
  /** Prochaine pose : raccord inertiel, demi-vie en secondes (0,1 s : l'écart est divisé par deux toutes les 0,1 s). */
  raccorde(demi = 0.1) { this.raccord = Math.max(this.raccord, demi, 0.02); return this; }
  joue(nom, { fondu = 0.3, t = null, vit = 1, phase = false } = {}) {
    const c = this.A.clip(nom, this.sq); if (this.a === c && !this.source) { this.va = vit; return this; }
    const pa = this.a ? this.ta / this.a.duree : 0; if ((this.a || this.source) && fondu > 0) this.raccorde(fondu * 0.38); this.source = null; this.a = c; this.ta = phase ? (pa % 1) * c.duree : t ?? (c.boucle ? Math.random() * c.duree : 0); this.va = vit; this.fini = false; return this;
  }
  /** Reprend le clip depuis le début (coups répétés). */
  rejoue(nom, o = {}) { const c = this.A.clip(nom, this.sq); if (this.a === c) { this.raccorde((o.fondu ?? 0.15) * 0.38); this.ta = o.t ?? 0; this.va = o.vit ?? 1; this.fini = false; return this; } return this.joue(nom, { t: 0, ...o }); }
  haut(nom, { masque = 'haut', poids = 1, vit = 1, t = null, fondu = 0.3 } = {}) {
    if (!nom) { if (this.ch) this.raccorde(fondu * 0.38); this.ch = 0; this.h = null; return this; } const c = this.A.clip(nom, this.sq); if (this.h !== c || this.ch !== poids || this.mh !== MASQUES[masque]) this.raccorde(fondu * 0.38); if (this.h !== c) { this.h = c; this.th = t ?? (c.boucle ? Math.random() * c.duree : 0); } this.mh = MASQUES[masque]; this.ch = poids; this.vh = vit; return this;
  }
  get nom() { return this.source ? this.source.nom : this.a?.nom; }
  get reste() { return this.a ? this.a.duree - this.ta : 0; }
  get hautFini() { return !this.h || (!this.h.boucle && this.th >= this.h.duree); }
  avance(dt) {
    this.ta += dt * this.va; if (this.a) { if (this.a.boucle) { if (this.ta >= this.a.duree) this.ta %= this.a.duree; else if (this.ta < 0) this.ta += this.a.duree; } else if (this.ta >= this.a.duree) { this.ta = this.a.duree; this.fini = true; } }
    if (this.h) { this.th += dt * this.vh; if (!this.h.boucle && this.th > this.h.duree) this.th = this.h.duree; } this.dtP += dt; this.age += dt;
  }
  /** Repart d'une pose imposée de l'extérieur (corps inerte) : rotations globales G des nb premiers os et bassin P, repère de la personne. Le mouvement suivant s'y raccorde. */
  reprend(G, P, nb) {
    const NB = this.A.nb, par = this.A.parents; if (!this.P) { this.P = new Float32Array(NBMAX * 4); this.P0 = new Float32Array(NBMAX * 4); } if (this.a || this.source) { this.base(Q3, T3, NB); this.P.set(Q3); } const L = this.P;
    for (let b = 0; b < nb; b++) { const k = b * 4, p = par[b] * 4; if (b === 0) { for (let i = 0; i < 4; i++) L[i] = G[i]; continue; } const x = -G[p], y = -G[p + 1], z = -G[p + 2], w = G[p + 3], a = G[k], c = G[k + 1], d = G[k + 2], e = G[k + 3]; L[k] = w * a + x * e + y * d - z * c; L[k + 1] = w * c - x * d + y * e + z * a; L[k + 2] = w * d + x * c - y * a + z * e; L[k + 3] = w * e - x * a - y * c - z * d; }
    this.P0.set(L); const r = this.sq.ratio; for (let c = 0; c < 3; c++) this.tr[c] = this.tr[c + 3] = P[c] / r; this.age = 0; this.tours = NBMAX; this.vif = false; this.dtA = 1 / 60;
  }
  /** pose demandée (clip ou source, puis couche du haut), avant raccord */
  base(Q, T, nb, d = 0) {
    const NB = this.A.nb; if (this.source) this.source.lit(Q, T, nb, d); else lit(this.a, this.ta + d * this.va, nb, NB, Q, T);
    if (this.h && this.ch > 0) { lit(this.h, this.th + d * this.vh, nb, NB, Q2, T2); mele(Q, Q2, this.ch, nb, this.mh); }
  }
  /** Raccord : l'écart entre la pose affichée et la nouvelle s'éteint en gardant sa vitesse (ressort amorti, sans rebond). */
  inertie(nb, dt) {
    const n4 = nb * 4;
    if (this.raccord && this.P && this.age < 0.35 && this.tours >= nb) {
      if (!this.off) { this.off = new Float32Array(NBMAX * 3); this.vof = new Float32Array(NBMAX * 3); } const e = 1 / 30; this.base(Q3, T3, nb, -e); // un instant plus tôt dans le nouveau mouvement : donne sa vitesse
      const off = this.off, vof = this.vof, h = Math.max(1 / 240, this.dtA || 1 / 60);
      for (let b = 0, k = 0, i = 0; b < nb; b++, k += 4, i += 3) {
        ecartRot(this.P, Q1, k, off, i); ecartRot(this.P, this.P0, k, V1, 0); ecartRot(Q1, Q3, k, V2, 0); // écart, vitesse affichée, vitesse visée
        for (let c = 0; c < 3; c++) { const v = V1[c] / h - V2[c] / e; vof[i + c] = v > 14 ? 14 : v < -14 ? -14 : v; }
      }
      const t = this.tr, o = this.ofT; for (let c = 0; c < 3; c++) { o[c] = t[c] - T1[c]; const v = (t[c] - t[c + 3]) / h - (T1[c] - T3[c]) / e; o[c + 3] = v > 3 ? 3 : v < -3 ? -3 : v; }
      this.demi = this.raccord; this.vif = true;
    }
    this.raccord = 0; if (!this.vif) return; const y = LN2x2 / this.demi, E = Math.exp(-y * dt), off = this.off, vof = this.vof; let m = 0;
    for (let i = 0; i < nb * 3; i++) { const x = off[i], v = vof[i], j = v + x * y; off[i] = E * (x + j * dt); vof[i] = E * (v - j * y * dt); m = Math.max(m, Math.abs(off[i])); }
    const o = this.ofT; for (let c = 0; c < 3; c++) { const x = o[c], v = o[c + 3], j = v + x * y; o[c] = E * (x + j * dt); o[c + 3] = E * (v - j * y * dt); m = Math.max(m, Math.abs(o[c]) * 3); T1[c] += o[c]; }
    for (let k = 0, i = 0; k < n4; k += 4, i += 3) tourneDe(Q1, k, off[i], off[i + 1], off[i + 2]); if (m < 0.0015) this.vif = false;
  }
  /** Calcule la pose et écrit nb os × 12 flottants dans out à partir de o (repère de la personne, échelle ech). */
  pose(out, o, complet, ech) {
    const NB = this.A.nb, nb = complet ? NB : 22, sq = this.sq, P = this.A.parents; if (!this.a && !this.source && !this.fige) return; const dt = this.dtP; this.dtP = 0; const l = sq.l, r = sq.ratio;
    if (this.fige) this.fige(GQ, GP, nb, sq);
    else {
      this.base(Q1, T1, nb); this.inertie(nb, dt);
      if (!this.P) { this.P = new Float32Array(NBMAX * 4); this.P0 = new Float32Array(NBMAX * 4); } if (dt > 0 || this.tours < nb) { const p = this.P0; this.P0 = this.P; this.P = p; this.tr.copyWithin(3, 0, 3); this.dtA = dt; } this.P.set(Q1.subarray(0, nb * 4)); this.tr[0] = T1[0]; this.tr[1] = T1[1]; this.tr[2] = T1[2]; this.age = 0; this.tours = nb;
      if (this.lacet || this.tangage) { surX(Q1, 12, this.lacet * 0.2); surX(Q1, 16, this.lacet * 0.35); surX(Q1, 20, this.lacet * 0.45); surZ(Q1, 16, this.tangage * 0.4); surZ(Q1, 20, this.tangage * 0.6); }
      if (this.apres) this.apres(Q1, T1, nb, dt);
      if (this.poings) for (let c = 0; c < 2; c++) { const w = this.poings[c]; if (w > 0 && nb > 22) for (let d = 0; d < 5; d++) for (let k = 0; k < 3; k++) surZ(Q1, (22 + c * 15 + d * 3 + k) * 4, w * (d ? PLI[k] : PLIP[k])); }
      GQ[0] = Q1[0]; GQ[1] = Q1[1]; GQ[2] = Q1[2]; GQ[3] = Q1[3]; GP[0] = T1[0] * r; GP[1] = T1[1] * r; GP[2] = T1[2] * r;
      if (this.ik?.avant) this.ik.avant(GQ, GP, Q1);
      for (let b = 1; b < nb; b++) suite(b, P[b], l);
      if (this.ik) { this.ik.milieu?.(GQ, GP, nb); for (const m of this.ik.membres) membre(m, P, l, nb, sq.rq); }
      if (this.racine) tourneTout(this.racine, nb);
    }
    this.ecrit(out, o, nb, ech);
    if (complet) this.visage(out, o, ech);
  }
  ecrit(out, o, nb, ech) {
    const rq = this.sq.rq, rp = this.sq.rp, gx = this.pente[0], gz = this.pente[1];
    for (let b = 0; b < nb; b++) {
      const k = b * 4, p = b * 3, ax = GQ[k], ay = GQ[k + 1], az = GQ[k + 2], aw = GQ[k + 3], bx = -rq[k], by = -rq[k + 1], bz = -rq[k + 2], bw = rq[k + 3];
      const x = aw * bx + ax * bw + ay * bz - az * by, y = aw * by - ax * bz + ay * bw + az * bx, z = aw * bz + ax * by - ay * bx + az * bw, w = aw * bw - ax * bx - ay * by - az * bz;
      const x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
      const m0 = 1 - yy - zz, m1 = xy - wz, m2 = xz + wy, m4 = xy + wz, m5 = 1 - xx - zz, m6 = yz - wx, m8 = xz - wy, m9 = yz + wx, m10 = 1 - xx - yy, X = rp[p], Y = rp[p + 1], Z = rp[p + 2], i = o + b * 12;
      const tx = GP[p] - (m0 * X + m1 * Y + m2 * Z), ty = GP[p + 1] - (m4 * X + m5 * Y + m6 * Z), tz = GP[p + 2] - (m8 * X + m9 * Y + m10 * Z);
      out[i] = m0 * ech; out[i + 1] = m1 * ech; out[i + 2] = m2 * ech; out[i + 3] = tx * ech; out[i + 8] = m8 * ech; out[i + 9] = m9 * ech; out[i + 10] = m10 * ech; out[i + 11] = tz * ech;
      if ((b >= 10 && b <= 13) || (b >= 18 && b <= 21)) { out[i + 4] = (m4 + gx * m0 + gz * m8) * ech; out[i + 5] = (m5 + gx * m1 + gz * m9) * ech; out[i + 6] = (m6 + gx * m2 + gz * m10) * ech; out[i + 7] = (ty + gx * tx + gz * tz) * ech; } // jambes inclinées avec la pente du sol
      else { out[i + 4] = m4 * ech; out[i + 5] = m5 * ech; out[i + 6] = m6 * ech; out[i + 7] = ty * ech; }
    }
  }
  visage(out, o, ech) { // mâchoire, yeux, paupières : rotations autour de leur centre, portées par la tête
    const rp = this.sq.rp, h = o + 5 * 12;
    for (const [b, ax, ay] of [[52, this.bouche, 0], [53, this.oeilY, this.oeilX], [54, this.oeilY, this.oeilX], [55, this.cligne, 0]]) {
      const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay), X = rp[b * 3], Y = rp[b * 3 + 1], Z = rp[b * 3 + 2]; // R = Ry·Rx
      const r = [cy, sy * sx, sy * cx, 0, cx, -sx, -sy, cy * sx, cy * cx], t = [X - (r[0] * X + r[1] * Y + r[2] * Z), Y - (r[3] * X + r[4] * Y + r[5] * Z), Z - (r[6] * X + r[7] * Y + r[8] * Z)], i = o + b * 12;
      for (let k = 0; k < 3; k++) { const a = out[h + k * 4], c = out[h + k * 4 + 1], d = out[h + k * 4 + 2]; out[i + k * 4] = a * r[0] + c * r[3] + d * r[6]; out[i + k * 4 + 1] = a * r[1] + c * r[4] + d * r[7]; out[i + k * 4 + 2] = a * r[2] + c * r[5] + d * r[8]; out[i + k * 4 + 3] = out[h + k * 4 + 3] + a * t[0] + c * t[1] + d * t[2]; }
    }
  }
}
const PLI = [0.75, 1.15, 0.7], PLIP = [0.15, 0.35, 0.4];                                   // flexion des doigts, du pouce
function tourneTout(q, nb) { const [x, y, z, w] = q; for (let b = 0; b < nb; b++) { applique(b, x, y, z, w); const i = b * 3, u = GP[i], v = GP[i + 1], n = GP[i + 2], tx = 2 * (y * n - z * v), ty = 2 * (z * u - x * n), tz = 2 * (x * v - y * u); GP[i] = u + w * tx + y * tz - z * ty; GP[i + 1] = v + w * ty + z * tx - x * tz; GP[i + 2] = n + w * tz + x * ty - y * tx; } }
function suite(b, p, l) { // global(b) = global(p) · local(b)
  const k = b * 4, q = p * 4, x = GQ[q], y = GQ[q + 1], z = GQ[q + 2], w = GQ[q + 3], a = Q1[k], c = Q1[k + 1], d = Q1[k + 2], e = Q1[k + 3];
  GQ[k] = w * a + x * e + y * d - z * c; GQ[k + 1] = w * c - x * d + y * e + z * a; GQ[k + 2] = w * d + x * c - y * a + z * e; GQ[k + 3] = w * e - x * a - y * c - z * d;
  const i = b * 3, j = p * 3, u = l[i], v = l[i + 1], n = l[i + 2], tx = 2 * (y * n - z * v), ty = 2 * (z * u - x * n), tz = 2 * (x * v - y * u); GP[i] = GP[j] + u + w * tx + y * tz - z * ty; GP[i + 1] = GP[j + 1] + v + w * ty + z * tx - x * tz; GP[i + 2] = GP[j + 2] + n + w * tz + x * ty - y * tx;
}
// ---- cinématique inverse à deux os (bras : épaule-coude-poignet ; jambe : hanche-genou-cheville) ----
const V = () => [0, 0, 0], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cro = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nor = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const gp = (b) => [GP[b * 3], GP[b * 3 + 1], GP[b * 3 + 2]];
function applique(b, ax, ay, az, aw) { const k = b * 4, x = GQ[k], y = GQ[k + 1], z = GQ[k + 2], w = GQ[k + 3]; GQ[k] = aw * x + ax * w + ay * z - az * y; GQ[k + 1] = aw * y - ax * z + ay * w + az * x; GQ[k + 2] = aw * z + ax * y - ay * x + az * w; GQ[k + 3] = aw * w - ax * x - ay * y - az * z; }
function vers(b, a, c) { // tourne l'os b pour amener la direction a sur c
  const v = cro(a, c), w = 1 + dot(a, c); const l = Math.hypot(v[0], v[1], v[2], w); if (l < 1e-6) return; applique(b, v[0] / l, v[1] / l, v[2] / l, w / l);
}
function matQ(X, Y, Z) { const t = X[0] + Y[1] + Z[2]; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(Y[2] - Z[1]) / s, (Z[0] - X[2]) / s, (X[1] - Y[0]) / s, s / 4]; } else if (X[0] > Y[1] && X[0] > Z[2]) { const s = Math.sqrt(1 + X[0] - Y[1] - Z[2]) * 2; q = [s / 4, (Y[0] + X[1]) / s, (Z[0] + X[2]) / s, (Y[2] - Z[1]) / s]; } else if (Y[1] > Z[2]) { const s = Math.sqrt(1 + Y[1] - X[0] - Z[2]) * 2; q = [(Y[0] + X[1]) / s, s / 4, (Z[1] + Y[2]) / s, (Z[0] - X[2]) / s]; } else { const s = Math.sqrt(1 + Z[2] - X[0] - Y[1]) * 2; q = [(Z[0] + X[2]) / s, (Z[1] + Y[2]) / s, s / 4, (X[1] - Y[0]) / s]; } return q; }
/** Repère d'un os redressé (identité au repos) : amène un vecteur ou un point exprimé dans le torse vers le repère de la personne. */
function depuis(b, rq, v, pt) { const k = b * 4, ax = GQ[k], ay = GQ[k + 1], az = GQ[k + 2], aw = GQ[k + 3], bx = -rq[k], by = -rq[k + 1], bz = -rq[k + 2], bw = rq[k + 3], x = aw * bx + ax * bw + ay * bz - az * by, y = aw * by - ax * bz + ay * bw + az * bx, z = aw * bz + ax * by - ay * bx + az * bw, w = aw * bw - ax * bx - ay * by - az * bz, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); const r = [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; return pt ? [r[0] + GP[b * 3], r[1] + GP[b * 3 + 1], r[2] + GP[b * 3 + 2]] : r; }
/** m = { os: [haut, milieu, bout], enfants: [os à recalculer], cible: [x,y,z], pole: [x,y,z] direction du coude/genou, main?: {X,Y,Z} axes voulus du bout, poids } en mètres, repère de la personne (avant l'échelle).
 *  decal : simple décalage vertical du bout (pieds sur une marche) ; rel : os dont cible, pole et main suivent le mouvement. */
function membre(m, P, l, nb, rq) {
  const [h, c, b] = m.os, w = m.poids ?? 1; if (w <= 0) { m.pv = null; return; } const p0 = gp(h), p1 = gp(c), p2 = gp(b); let t = m.decal !== undefined ? [p2[0] + (m.dx || 0), p2[1] + m.decal, p2[2] + (m.dz || 0)] : m.rel !== undefined ? depuis(m.rel, rq, m.cible, true) : m.cible; if (w < 1) t = [p2[0] + (t[0] - p2[0]) * w, p2[1] + (t[1] - p2[1]) * w, p2[2] + (t[2] - p2[2]) * w];
  const L1 = Math.hypot(...sub(p1, p0)), L2 = Math.hypot(...sub(p2, p1)); let d = sub(t, p0), D = Math.hypot(...d); const mx = (L1 + L2) * 0.998, so = m.doux ? (L1 + L2) * m.doux : 0; if (so && D > mx - so) D = mx - so * Math.exp((mx - so - D) / so); else if (D > mx) D = mx; /* doux : le genou ne claque pas près de l'extension */ d = nor(d);
  const ca = (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), a = Math.acos(Math.min(1, Math.max(-1, ca))); let po = m.pole === 'garde' ? (m.avant ? [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2] + m.avant] : sub(p1, p0)) : m.rel !== undefined ? depuis(m.rel, rq, m.pole) : m.pole; const pr = dot(po, d); po = nor([po[0] - d[0] * pr, po[1] - d[1] * pr, po[2] - d[2] * pr]);
  if (m.vif) { let q = m.pv; if (q) { const r = dot(q, d), n = [q[0] - d[0] * r, q[1] - d[1] * r, q[2] - d[2] * r]; if (Math.hypot(...n) > 0.05) { q = nor(n); const a = Math.acos(Math.max(-1, Math.min(1, dot(q, po)))); if (a > m.vif) { let t = sub(po, q.map((v) => v * Math.cos(a))); if (Math.hypot(...t) < 1e-3) t = cro(d, q); t = nor(t); const c = Math.cos(m.vif), s = Math.sin(m.vif); po = nor([q[0] * c + t[0] * s, q[1] * c + t[1] * s, q[2] * c + t[2] * s]); } } } m.pv = po; } // le coude ne se retourne jamais d'un coup
  const co = [p0[0] + (d[0] * Math.cos(a) + po[0] * Math.sin(a)) * L1, p0[1] + (d[1] * Math.cos(a) + po[1] * Math.sin(a)) * L1, p0[2] + (d[2] * Math.cos(a) + po[2] * Math.sin(a)) * L1], fin = [p0[0] + d[0] * D, p0[1] + d[1] * D, p0[2] + d[2] * D];
  const qb = [GQ[b * 4], GQ[b * 4 + 1], GQ[b * 4 + 2], GQ[b * 4 + 3]];
  vers(h, nor(sub(p1, p0)), nor(sub(co, p0))); GP[c * 3] = co[0]; GP[c * 3 + 1] = co[1]; GP[c * 3 + 2] = co[2]; suiteRot(c, P[c]); { // direction actuelle de l'avant-bras après rotation du haut
    const e = axeX(c); vers(c, e, nor(sub(fin, co))); }
  GP[b * 3] = fin[0]; GP[b * 3 + 1] = fin[1]; GP[b * 3 + 2] = fin[2];
  if (m.main) { const M = m.main, q = m.rel !== undefined ? matQ(depuis(m.rel, rq, M.X), depuis(m.rel, rq, M.Y), depuis(m.rel, rq, M.Z)) : matQ(M.X, M.Y, M.Z); let s = 0; for (let i = 0; i < 4; i++) s += q[i] * qb[i]; s = s < 0 ? -1 : 1; let n = 0; for (let i = 0; i < 4; i++) { q[i] = q[i] * s * w + qb[i] * (1 - w); n += q[i] * q[i]; } n = Math.sqrt(n); for (let i = 0; i < 4; i++) GQ[b * 4 + i] = q[i] / n; } else if (m.suit) suiteRot(b, P[b]); else for (let i = 0; i < 4; i++) GQ[b * 4 + i] = qb[i];
  for (const e of m.enfants) if (e < nb) suite(e, P[e], l);
}
function suiteRot(b, p) { const s = [GP[b * 3], GP[b * 3 + 1], GP[b * 3 + 2]]; suite(b, p, ZERO); GP[b * 3] = s[0]; GP[b * 3 + 1] = s[1]; GP[b * 3 + 2] = s[2]; }
const ZERO = new Float32Array(NBMAX * 3);
function axeX(b) { const k = b * 4, x = GQ[k], y = GQ[k + 1], z = GQ[k + 2], w = GQ[k + 3]; return [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)]; } // l'os Biped s'étend le long de son axe X
export const DOIGTS_G = Array.from({ length: 15 }, (_, i) => 22 + i), DOIGTS_D = Array.from({ length: 15 }, (_, i) => 37 + i);
export const position = (b) => gp(b);                                                  // dernière pose calculée (réglages, essais)
export const BRAS_G = { os: [7, 8, 9], enfants: DOIGTS_G }, BRAS_D = { os: [15, 16, 17], enfants: DOIGTS_D }, JAMBE_G = { os: [10, 11, 12], enfants: [13] }, JAMBE_D = { os: [18, 19, 20], enfants: [21] };
/** Bras croisés sur la poitrine : couche de cinématique inverse à poser dans etat.ik. */
export function brasCroises(epais = 0) { const z = epais; return { membres: [
  { ...BRAS_D, rel: 3, cible: [0.115, -0.085, 0.185 + z], pole: [-0.75, -0.75, 0.25], main: axes([0.93, 0.10, -0.30], [0.05, 0.98, 0.1]) },
  { ...BRAS_G, rel: 3, cible: [-0.13, -0.045, 0.165 + z], pole: [0.75, -0.75, 0.25], main: axes([-0.90, -0.05, -0.36], [0.05, -0.98, 0.1]) }] }; }
/** Repère de main à partir de la direction des doigts (X) et d'une direction approchée du pouce (Z ; côté gauche : opposée). */
export function axes(X, Z) { const x = nor(X), y = nor(cro(Z, x)); return { X: x, Y: y, Z: cro(x, y) }; }
