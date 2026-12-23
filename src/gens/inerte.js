// Corps inerte : dix-huit points reliés par des tiges, des butées aux articulations, le sol, les murs et les véhicules.
// Solveur à petits pas (positions corrigées, vitesses déduites) : stable, il s'endort dès que le corps ne bouge plus.
// Tout est calculé dans le repère de la personne au moment de la chute (x à gauche, y en haut, z devant), en mètres.
import { prolonge } from './anim.js';
// points : bassin, hanches, poitrine, cou, tête, épaules, coudes, poignets, genoux, chevilles, orteils
const BA = 0, HG = 1, HD = 2, PO = 3, CO = 4, TE = 5, EG = 6, ED = 7, CG = 8, CD = 9, MG = 10, MD = 11, GG = 12, GD = 13, PG = 14, PD = 15, OG = 16, OD = 17, N = 18;
const OS_DE = [0, 10, 18, 3, 4, 5, 7, 15, 8, 16, 9, 17, 11, 19, 12, 20, 13, 21];
const LEGER = Float64Array.from([0.08, 0.17, 0.17, 0.07, 0.30, 0.22, 0.19, 0.19, 0.55, 0.55, 0.95, 0.95, 0.24, 0.24, 0.55, 0.55, 1.3, 1.3]); // inverse des masses
const RAYON = Float64Array.from([0.115, 0.10, 0.10, 0.125, 0.08, 0.105, 0.08, 0.08, 0.045, 0.045, 0.035, 0.035, 0.058, 0.058, 0.055, 0.055, 0, 0]);
// tiges : [a, b, mini, maxi] en fraction de la longueur d'origine
const TIGES = [
  [BA, HG, 1, 1], [BA, HD, 1, 1], [HG, HD, 1, 1], [BA, PO, 0.97, 1.01], [PO, CO, 1, 1], [PO, EG, 1, 1], [PO, ED, 1, 1], [CO, EG, 0.97, 1.03], [CO, ED, 0.97, 1.03], [EG, ED, 0.98, 1.02],
  [EG, HG, 0.80, 1.07], [ED, HD, 0.80, 1.07], [EG, HD, 0.82, 1.06], [ED, HG, 0.82, 1.06], [CO, BA, 0.90, 1.01], [CO, TE, 1, 1], [TE, EG, 0.82, 1.15], [TE, ED, 0.82, 1.15], [TE, PO, 0.90, 1.01],
  [EG, CG, 1, 1], [CG, MG, 1, 1], [ED, CD, 1, 1], [CD, MD, 1, 1], [HG, GG, 1, 1], [GG, PG, 1, 1], [HD, GD, 1, 1], [GD, PD, 1, 1], [PG, OG, 1, 1], [PD, OD, 1, 1], [GG, OG, 0.80, 1.06], [GD, OD, 0.80, 1.06],
];
// écarts minimaux absolus : [a, b, mètres]
const ECARTS = [[EG, MG, 0.16], [ED, MD, 0.16], [HG, PG, 0.30], [HD, PD, 0.30], [GG, GD, 0.12], [PG, PD, 0.10], [GG, PO, 0.30], [GD, PO, 0.30], [GG, PD, 0.12], [GD, PG, 0.12], [MG, MD, 0.07], [TE, GG, 0.22], [TE, GD, 0.22]];
const MEMBRES_TRONC = [CG, CD, MG, MD]; const PAS = 1 / 240;
const Z0 = [0, 0, 1];

export class Inerte {
  /** corps : { os(i), sol(x, z, y), x, y, z, cap, fig, e, ctx } ; tonus : raideur des muscles au début (0 : pantin, 1 : raide), qui s'éteint en `duree` secondes */
  constructor(corps, { vx = 0, vy = 0, vz = 0, tonus = 0.5, duree = 0.5, jambes = 0.35 } = {}) {
    this.c = corps; const f = corps.fig, s = Math.sin(corps.cap), c = Math.cos(corps.cap); this.s = s; this.co = c; this.ox = corps.x; this.oy = corps.y; this.oz = corps.z; this.ech = f.ech; this.t = 0; this.calme = 0; this.endormi = false; this.tonus = tonus; this.duree = Math.max(duree, 0.01); this.toniqueJambes = jambes; this.reste = 0; this.protege = 0;
    const X = (this.X = new Float64Array(N * 3)), V = (this.V = new Float64Array(N * 3)); this.A = new Float64Array(N * 3); this.contact = new Uint8Array(N);
    const lx = vx * c - vz * s, lz = vx * s + vz * c, o = [0, 0, 0];
    for (let i = 0; i < N; i++) { corps.os(OS_DE[i], o); const dx = o[0] - this.ox, dz = o[2] - this.oz; X[i * 3] = dx * c - dz * s; X[i * 3 + 1] = o[1] - this.oy; X[i * 3 + 2] = dx * s + dz * c; V[i * 3] = lx; V[i * 3 + 1] = vy; V[i * 3 + 2] = lz; }
    { const u = [0, 0, 0]; for (let k = 0; k < 3; k++) u[k] = X[TE * 3 + k] - X[CO * 3 + k]; const l = Math.hypot(...u) || 1; for (let k = 0; k < 3; k++) X[TE * 3 + k] += (u[k] / l) * 0.085; } // centre de la tête
    this.L = TIGES.map(([a, b]) => Math.hypot(X[a * 3] - X[b * 3], X[a * 3 + 1] - X[b * 3 + 1], X[a * 3 + 2] - X[b * 3 + 2]));
    this.corrige(f); // longueurs mesurées sur le squelette au repos, pas sur la pose
    // orientations de départ
    const G = (this.G0 = new Float64Array(22 * 4)), P = corps.F.poses, rq = f.sq.rq, base = f.ligne * 57 * 3 * 4; for (let b = 0; b < 22; b++) { const q = matQ(P, base + b * 12, 1 / f.ech); mul(q, [rq[b * 4], rq[b * 4 + 1], rq[b * 4 + 2], rq[b * 4 + 3]], G, b * 4); }
    this.G = Float64Array.from(G); this.doigts = new Float32Array(56 * 4); { const L = corps.e.P; if (L) this.doigts.set(L); else for (let b = 0; b < 56; b++) this.doigts[b * 4 + 3] = 1; }
    this.R0 = this.repereTronc(BA, HG, HD, PO, []); this.R1 = this.repereTronc(PO, EG, ED, CO, []);
    this.lien = {}; for (const [a, b] of [[7, 8], [8, 9], [15, 16], [16, 17], [10, 11], [11, 12], [12, 13], [18, 19], [19, 20], [20, 21], [4, 5]]) this.lien[b] = mulq(conj(G, a), at(G, b));
    this.dir0 = { 5: this.dir(CO, TE) }; this.semelle = { 10: applique(conj(G, 12), this.dir(PG, OG)), 18: applique(conj(G, 20), this.dir(PD, OD)) }; this.pli = {}; // sens de la charnière (coude, genou) autour de l'axe Z de l'os
    for (const [u, i, j, k] of [[7, EG, CG, MG], [15, ED, CD, MD], [10, HG, GG, PG], [18, HD, GD, PD]]) this.pli[u] = { i, j, k, s: PLI_Z[u] };
    // cibles musculaires : position de chaque membre par rapport au tronc
    this.but = new Float64Array(N * 3); this.memorise(); if (f.etat) f.etat.pente[0] = f.etat.pente[1] = 0; this.pas(0);
  }
  corrige(f) { const rp = f.sq.rp, e = f.ech, r = (i) => { const b = OS_DE[i]; return [rp[b * 3] * e, rp[b * 3 + 1] * e, rp[b * 3 + 2] * e]; }; TIGES.forEach(([a, b], k) => { const p = r(a), q = r(b); if (a === TE || b === TE) { if (k === 15) this.L[k] = 0.066 * e + 0.085; return; } this.L[k] = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }); }
  memorise() { const X = this.X, B = this.but; for (let i = 0; i < N; i++) { const h = i === GG || i === GD || i >= PG, o = (h ? BA : PO) * 3, R = h ? this.R0 : this.R1, x = X[i * 3] - X[o], y = X[i * 3 + 1] - X[o + 1], z = X[i * 3 + 2] - X[o + 2]; for (let k = 0; k < 3; k++) B[i * 3 + k] = R[k * 3] * x + R[k * 3 + 1] * y + R[k * 3 + 2] * z; } }
  /** repère [gauche, haut, devant] (lignes) du bassin ou de la poitrine */
  repereTronc(a, g, d, h, R = []) {
    const X = this.X; let x = X[g * 3] - X[d * 3], y = X[g * 3 + 1] - X[d * 3 + 1], z = X[g * 3 + 2] - X[d * 3 + 2], l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; const u = X[h * 3] - X[a * 3], v = X[h * 3 + 1] - X[a * 3 + 1], w = X[h * 3 + 2] - X[a * 3 + 2];
    let fx = y * w - z * v, fy = z * u - x * w, fz = x * v - y * u; l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l; R[0] = x; R[1] = y; R[2] = z; R[3] = fy * z - fz * y; R[4] = fz * x - fx * z; R[5] = fx * y - fy * x; R[6] = fx; R[7] = fy; R[8] = fz; return R;
  }
  dir(a, b) { const X = this.X, x = X[b * 3] - X[a * 3], y = X[b * 3 + 1] - X[a * 3 + 1], z = X[b * 3 + 2] - X[a * 3 + 2], l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; }
  versMonde(i, o = [0, 0, 0]) { const X = this.X, x = X[i * 3], z = X[i * 3 + 2]; o[0] = this.ox + x * this.co + z * this.s; o[1] = this.oy + X[i * 3 + 1]; o[2] = this.oz + z * this.co - x * this.s; return o; }
  /** Pousse le corps : { x, y, z (monde, facultatif), dx, dy, dz, force } ; force = vitesse donnée au point touché, en m/s. */
  pousse({ x, y, z, dx = 0, dy = 0, dz = 0, force = 3 }) {
    this.endormi = false; this.calme = 0; const c = this.co, s = this.s, gx = dx * c - dz * s, gz = dx * s + dz * c, V = this.V, X = this.X; let px, py, pz; if (x === undefined) { px = X[9]; py = X[10]; pz = X[11]; } else { const u = x - this.ox, w = z - this.oz; px = u * c - w * s; py = y - this.oy; pz = u * s + w * c; }
    for (let i = 0; i < N; i++) { const d2 = (X[i * 3] - px) ** 2 + (X[i * 3 + 1] - py) ** 2 + (X[i * 3 + 2] - pz) ** 2, k = force * (Math.exp(-d2 / 0.05) * 0.75 + Math.exp(-d2 / 0.45) * 0.25); V[i * 3] += gx * k; V[i * 3 + 1] += dy * k; V[i * 3 + 2] += gz * k; }
  }
  /** Avance de dt secondes. */
  maj(dt) {
    if (this.endormi) return; this.t += dt; this.reste = Math.min(this.reste + dt, 0.05); const W = this.c.ctx.monde, jeu = this.c.ctx.jeu; this.murs(W); this.voitures(jeu); let n = 0; while (this.reste >= PAS && n++ < 12) { this.pas(PAS); this.reste -= PAS; }
    let m = 0; const V = this.V; for (let i = 0; i < N; i++) m = Math.max(m, V[i * 3] ** 2 + V[i * 3 + 1] ** 2 + V[i * 3 + 2] ** 2); if (m < 0.010) this.calme += dt; else if (m > 0.05) this.calme = 0; if (this.calme > 0.45 || (this.t > 7 && m < 0.6)) { this.endormi = true; V.fill(0); }
  }
  /** segments de murs et boîtes de véhicules proches, relevés une fois par image dans le repère de chute */
  murs(W) { const L = (this.lm ||= []); L.length = 0; const o = this.versMonde(BA), SA = W?.salle, M = SA && SA.dans(o[0], o[2], o[1]) ? SA.murs : W?.murs; if (!M) return; const S = M.s, c = this.co, s = this.s; M.autour(o[0], o[2], 1.6, (id) => { const a = S[id * 4] - this.ox, b = S[id * 4 + 1] - this.oz, d = S[id * 4 + 2] - this.ox, e = S[id * 4 + 3] - this.oz; L.push(a * c - b * s, a * s + b * c, d * c - e * s, d * s + e * c); }); }
  voitures(jeu) { const L = (this.lv ||= []); L.length = 0; const V = jeu?.vehicules; if (!V?.pres) return; const o = this.versMonde(BA), c = this.co, s = this.s; for (const v of V.pres(o[0], o[2], 7)) { if (v.deux) continue; const u = v.x - this.ox, w = v.z - this.oz, k = v.cap - this.c.fig.cap, vx = v.vx || 0, vz = v.vz || 0; L.push({ x: u * c - w * s, z: u * s + w * c, y: (v.y || 0) - this.oy, s: Math.sin(k), c: Math.cos(k), L: v.L / 2, l: v.l / 2, h: v.h || 1.45, vx: vx * c - vz * s, vz: vx * s + vz * c }); } }
  pas(dt) {
    const X = this.X, V = this.V, A = this.A, C = this.contact; A.set(X); if (dt > 0) for (let i = 0; i < N * 3; i += 3) { V[i + 1] -= 9.81 * dt; X[i] += V[i] * dt; X[i + 1] += V[i + 1] * dt; X[i + 2] += V[i + 2] * dt; } C.fill(0);
    for (let it = 0; it < 4; it++) {
      if (it === 0 && dt > 0) this.muscles();
      for (let k = 0; k < TIGES.length; k++) { const T = TIGES[k], a = T[0] * 3, b = T[1] * 3, x = X[b] - X[a], y = X[b + 1] - X[a + 1], z = X[b + 2] - X[a + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-6, L = this.L[k], lo = L * T[2], hi = L * T[3], but = l < lo ? lo : l > hi ? hi : l; if (but === l) continue; const wa = LEGER[T[0]], wb = LEGER[T[1]], q = (l - but) / (l * (wa + wb)); X[a] += x * q * wa; X[a + 1] += y * q * wa; X[a + 2] += z * q * wa; X[b] -= x * q * wb; X[b + 1] -= y * q * wb; X[b + 2] -= z * q * wb; }
      for (let k = 0; k < ECARTS.length; k++) { const T = ECARTS[k], a = T[0] * 3, b = T[1] * 3, x = X[b] - X[a], y = X[b + 1] - X[a + 1], z = X[b + 2] - X[a + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-6; if (l >= T[2]) continue; const wa = LEGER[T[0]], wb = LEGER[T[1]], q = ((l - T[2]) / (l * (wa + wb))) * 0.6; X[a] += x * q * wa; X[a + 1] += y * q * wa; X[a + 2] += z * q * wa; X[b] -= x * q * wb; X[b + 1] -= y * q * wb; X[b + 2] -= z * q * wb; }
      this.butees(); this.sol(it, dt);
    }
    if (!(dt > 0)) return; let nc = 0; for (let i = 0; i < N; i++) nc += C[i]; this.pose0 = nc > 4 ? (this.pose0 || 0) + dt : 0; const f = 1 / dt, am = Math.exp(-(0.35 + Math.max(0, this.pose0 - 0.5) * 5) * dt); /* posé au sol : le corps se calme */ for (let i = 0; i < N; i++) { const k = i * 3; for (let j = 0; j < 3; j++) V[k + j] = (X[k + j] - A[k + j]) * f * am; if (C[i]) { if (V[k + 1] > 0.25) V[k + 1] = 0.25; } const v = Math.hypot(V[k], V[k + 1], V[k + 2]); if (v > 14) { const q = 14 / v; V[k] *= q; V[k + 1] *= q; V[k + 2] *= q; } }
    for (let k = 19; k < 31; k++) { const T = TIGES[k], a = T[0] * 3, b = T[1] * 3, wa = LEGER[T[0]], wb = LEGER[T[1]], q = Math.min(0.5, 5.5 * dt) / (wa + wb); for (let j = 0; j < 3; j++) { const d = V[b + j] - V[a + j]; V[a + j] += d * q * wa; V[b + j] -= d * q * wb; } } // frottement des articulations
    { const q = Math.min(0.5, 7 * dt); { const L = TRONC; let x = 0, y = 0, z = 0, m = 0; for (const i of L) { const w = 1 / LEGER[i]; x += V[i * 3] * w; y += V[i * 3 + 1] * w; z += V[i * 3 + 2] * w; m += w; } x /= m; y /= m; z /= m; for (const i of L) { V[i * 3] += (x - V[i * 3]) * q * 0.35; V[i * 3 + 1] += (y - V[i * 3 + 1]) * q * 0.35; V[i * 3 + 2] += (z - V[i * 3 + 2]) * q * 0.35; } } }
  }
  muscles() { // les membres gardent un peu leur pose au début de la chute ; le tronc reçoit la réaction
    const u = 1 - this.t / this.duree; if (u <= 0 || this.tonus <= 0) return; const X = this.X, B = this.but, k0 = this.tonus * u * u * 0.09, Ra = this.repereTronc(BA, HG, HD, PO, this.ra ||= []), Rb = this.repereTronc(PO, EG, ED, CO, this.rb ||= []); let sx = 0, sy = 0, sz = 0;
    for (let i = TE; i < N; i++) { if (i === EG || i === ED) continue; const h = i >= GG, R = h ? Ra : Rb, o = (h ? BA : PO) * 3, k = k0 * (h ? this.toniqueJambes : 1), a = B[i * 3], b = B[i * 3 + 1], c = B[i * 3 + 2], m = 1 / LEGER[i]; const dx = (X[o] + R[0] * a + R[3] * b + R[6] * c - X[i * 3]) * k, dy = (X[o + 1] + R[1] * a + R[4] * b + R[7] * c - X[i * 3 + 1]) * k, dz = (X[o + 2] + R[2] * a + R[5] * b + R[8] * c - X[i * 3 + 2]) * k; X[i * 3] += dx; X[i * 3 + 1] += dy; X[i * 3 + 2] += dz; sx += dx * m; sy += dy * m; sz += dz * m; }
    sx /= M_TRONC; sy /= M_TRONC; sz /= M_TRONC; for (const i of TRONC) { X[i * 3] -= sx; X[i * 3 + 1] -= sy; X[i * 3 + 2] -= sz; }
  }
  /** déplace un point en ne gardant qu'une partie de la vitesse correspondante (fond : part oubliée) */
  glisse(k, x, y, z) { const X = this.X, A = this.A; X[k] += x; X[k + 1] += y; X[k + 2] += z; const f = this.fond; A[k] += x * f; A[k + 1] += y * f; A[k + 2] += z * f; }
  butees() { // genoux qui ne plient que vers l'arrière, cuisses qui ne partent pas trop derrière ni en écart, bras hors du tronc
    const X = this.X, R = this.repereTronc(BA, HG, HD, PO, this.ra ||= []);
    for (const [a, b, c] of JAMBES) {
      const A = a * 3, B = b * 3, C = c * 3, wa = LEGER[a], wb = LEGER[b], wc = LEGER[c]; let x = X[B] - X[A], y = X[B + 1] - X[A + 1], z = X[B + 2] - X[A + 2], l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      let fx = y * R[2] - z * R[1], fy = z * R[0] - x * R[2], fz = x * R[1] - y * R[0]; l = Math.hypot(fx, fy, fz); if (l > 0.25) { fx /= l; fy /= l; fz /= l; const ux = X[C] - X[A], uy = X[C + 1] - X[A + 1], uz = X[C + 2] - X[A + 2], L2 = ux * ux + uy * uy + uz * uz || 1, bx = X[B] - X[A], by = X[B + 1] - X[A + 1], bz = X[B + 2] - X[A + 2], t = Math.max(0, Math.min(1, (bx * ux + by * uy + bz * uz) / L2)), o = (bx - ux * t) * fx + (by - uy * t) * fy + (bz - uz * t) * fz; if (o < -0.015) { this.fond = 0; const q = ((-0.015 - o) / (wb + wa * (1 - t) * (1 - t) + wc * t * t)) * 0.35, u = q * wb, v = -q * wa * (1 - t), w = -q * wc * t; this.glisse(B, fx * u, fy * u, fz * u); this.glisse(A, fx * v, fy * v, fz * v); this.glisse(C, fx * w, fy * w, fz * w); } }
      const g = a === HG ? 1 : -1, av = x * R[6] + y * R[7] + z * R[8], co = (x * R[0] + y * R[1] + z * R[2]) * g, m = 1 / (wb + wa); let nx = 0, ny = 0, nz = 0; if (av < -0.42) { const q = (-0.42 - av) * 0.05; nx += R[6] * q; ny += R[7] * q; nz += R[8] * q; } if (co > 0.76 || co < -0.45) { const q = (co > 0 ? 0.76 - co : -0.45 - co) * 0.05 * g; nx += R[0] * q; ny += R[1] * q; nz += R[2] * q; } if (nx || ny || nz) { this.fond = 0; this.glisse(B, nx * wb * m, ny * wb * m, nz * wb * m); this.glisse(A, -nx * wa * m, -ny * wa * m, -nz * wa * m); }
    }
    const bx = X[PO * 3] - X[0], by = X[PO * 3 + 1] - X[1], bz = X[PO * 3 + 2] - X[2], L2 = bx * bx + by * by + bz * bz || 1;
    for (const i of MEMBRES_TRONC) { const k = i * 3, x = X[k] - X[0], y = X[k + 1] - X[1], z = X[k + 2] - X[2], t = Math.max(0, Math.min(1.25, (x * bx + y * by + z * bz) / L2)); let u = x - bx * t, v = y - by * t, w = z - bz * t; const l = Math.hypot(u, v, w) || 1e-5, r = i < MG ? 0.185 : 0.165; if (l < r) { this.fond = 0; const wi = LEGER[i], wt = 1 / M_TRONC, q = ((r - l) / l / (wi + wt)) * 0.5; u *= q; v *= q; w *= q; this.glisse(k, u * wi, v * wi, w * wi); for (const j of TRONC) this.glisse(j * 3, -u * wt, -v * wt, -w * wt); } }
  }
  sol(it, dt) { // sol, murs, véhicules
    const X = this.X, A = this.A, C = this.contact, H = this.H || (this.H = new Float64Array(N)), c = this.co, s = this.s;
    if (it === 0) for (let i = 0; i < N; i++) { const x = X[i * 3], z = X[i * 3 + 2]; const h = this.c.sol(this.ox + x * c + z * s, this.oz + z * c - x * s, this.oy + X[i * 3 + 1] + 0.4) - this.oy; if (this.hp && h > H[i] + 0.09 && X[i * 3 + 1] < h + RAYON[i] - 0.04) { X[i * 3] = A[i * 3]; X[i * 3 + 2] = A[i * 3 + 2]; } else H[i] = h; } if (it === 0) this.hp = true; // contremarche : on bute, on ne monte pas
    for (let i = 0; i < N; i++) {
      const k = i * 3, r = RAYON[i]; let p = H[i] + r - X[k + 1]; if (p > 0) { if (p > 0.5) p = 0.5; X[k + 1] += p; if (p > 0.004) A[k + 1] += (p - 0.004) * 0.9; C[i] = 1; const dx = X[k] - A[k], dz = X[k + 2] - A[k + 2], d = Math.hypot(dx, dz); if (d > 1e-7) { const q = Math.min(1, ((i >= PG ? 1.1 : 0.75) * p) / d); X[k] -= dx * q; X[k + 2] -= dz * q; } }
      const L = this.lm; if (L && L.length) for (let j = 0; j < L.length; j += 4) { const ax = L[j], az = L[j + 1], ex = L[j + 2] - ax, ez = L[j + 3] - az, t = Math.max(0, Math.min(1, ((X[k] - ax) * ex + (X[k + 2] - az) * ez) / (ex * ex + ez * ez || 1))), nx = X[k] - ax - ex * t, nz = X[k + 2] - az - ez * t, d = Math.hypot(nx, nz); if (d < r && d > 1e-6) { X[k] += (nx / d) * (r - d); X[k + 2] += (nz / d) * (r - d); X[k + 1] -= (X[k + 1] - A[k + 1]) * 0.25; } }
    }
    const L = this.lv; if (L && L.length) for (const v of L) for (let i = 0; i < N; i++) {
      const k = i * 3, r = RAYON[i], dx = X[k] - v.x, dz = X[k + 2] - v.z, u = dx * v.s + dz * v.c, w = dx * v.c - dz * v.s, y = X[k + 1] - v.y; if (Math.abs(u) > v.L + r || Math.abs(w) > v.l + r || y < 0 || y > v.h + r) continue; const cab = u > -v.L * 0.74 - r && u < v.L * 0.42 + r && Math.abs(w) < v.l * 0.88 + r, top = (cab ? v.h : v.h * 0.60) + r; if (y > top) continue;
      const eu = v.L + r - Math.abs(u), ew = v.l + r - Math.abs(w), ey = top - y, vx = v.vx * dt, vz = v.vz * dt; if (ey < eu * 1.4 && ey < ew * 1.4) { X[k + 1] += ey; const tx = X[k] - A[k] - vx, tz = X[k + 2] - A[k + 2] - vz; X[k] -= tx * 0.12; X[k + 2] -= tz * 0.12; C[i] = 1; } else if (eu < ew) { const q = Math.sign(u) * eu; X[k] += v.s * q; X[k + 2] += v.c * q; } else { const q = Math.sign(w) * ew; X[k] += v.c * q; X[k + 2] -= v.s * q; }
    }
  }
  /** Position au sol de la personne (monde) ; à recopier dans la figure. */
  suit(f) { const X = this.X, x = X[0], z = X[2]; this.cx = x; this.cz = z; const wx = this.ox + x * this.co + z * this.s, wz = this.oz + z * this.co - x * this.s; f.x = wx; f.z = wz; f.y = this.oy; f.cap = this.c.cap; return f; }
  /** Écrit la pose (rotations et positions des os dans le repère de la figure). */
  pose(GQ, GP, nb, sq) {
    const X = this.X, G0 = this.G0, G = this.G, e = 1 / this.ech, cx = this.cx ?? X[0], cz = this.cz ?? X[2], A = this.repereTronc(BA, HG, HD, PO, this.ra ||= []), B = this.repereTronc(PO, EG, ED, CO, this.rb ||= []), Ra = rotDe(A, this.R0), Rb = rotDe(B, this.R1);
    const p = (b, i) => { GP[b * 3] = (X[i * 3] - cx) * e; GP[b * 3 + 1] = X[i * 3 + 1] * e; GP[b * 3 + 2] = (X[i * 3 + 2] - cz) * e; };
    mul(Ra, at(G0, 0), G, 0); mul(sler(Ra, Rb, 0.35), at(G0, 1), G, 4); mul(sler(Ra, Rb, 0.7), at(G0, 2), G, 8); mul(Rb, at(G0, 3), G, 12); mul(Rb, at(G0, 6), G, 24); mul(Rb, at(G0, 14), G, 56);
    { const d = this.dir(CO, TE), d0 = applique(Rb, this.dir0[5]), r = mini(d0, d); mul(mulq(sler(ID, r, 0.5), Rb), at(G0, 4), G, 16); mul(mulq(r, Rb), at(G0, 5), G, 20); }
    for (const u of [7, 15, 10, 18]) { // membre : l'os du haut suit sa direction sans vriller, puis sa charnière s'aligne sur le pli ; l'os du bas en découle
      const P = this.pli[u], d1 = this.dir(P.i, P.j), d2 = this.dir(P.j, P.k); let q = at(G, u); q = mulq(mini(axe(q, 0), d1), q); const n = [d1[1] * d2[2] - d1[2] * d2[1], d1[2] * d2[0] - d1[0] * d2[2], d1[0] * d2[1] - d1[1] * d2[0]], l = Math.hypot(...n);
      if (l > 0.16) { const h = axe(q, 2), a = P.s; let x = 0, y = 0; const m = [h[1] * d1[2] - h[2] * d1[1], h[2] * d1[0] - h[0] * d1[2], h[0] * d1[1] - h[1] * d1[0]]; for (let k = 0; k < 3; k++) { x += ((h[k] * n[k]) / l) * a; y -= ((m[k] * n[k]) / l) * a; } const an = Math.atan2(y, x) * Math.min(1, (l - 0.16) * 0.5), s = Math.sin(an / 2); q = mulq([d1[0] * s, d1[1] * s, d1[2] * s, Math.cos(an / 2)], q); }
      norme(q); G.set(q, u * 4); let f = mulq(q, this.lien[u + 1]); f = mulq(mini(axe(f, 0), d2), f); norme(f); G.set(f, (u + 1) * 4); let g = mulq(f, this.lien[u + 2]); if (u === 10 || u === 18) { const dv = u === 10 ? this.dir(PG, OG) : this.dir(PD, OD); g = mulq(mini(applique(g, this.semelle[u]), dv), g); G.set(mulq(g, this.lien[u + 3]), (u + 3) * 4); } G.set(norme(g), (u + 2) * 4);
    }
    for (let i = 0; i < 88; i++) GQ[i] = G[i]; p(0, BA); p(3, PO); p(4, CO); p(7, EG); p(15, ED); p(8, CG); p(16, CD); p(9, MG); p(17, MD); p(10, HG); p(18, HD); p(11, GG); p(19, GD); p(12, PG); p(20, PD); p(13, OG); p(21, OD);
    const rp = sq.rp, lx = (b, o) => { const v = [rp[b * 3] - rp[o * 3], rp[b * 3 + 1] - rp[o * 3 + 1], rp[b * 3 + 2] - rp[o * 3 + 2]], r = applique(mulq(at(G, o), conjq([sq.rq[o * 4], sq.rq[o * 4 + 1], sq.rq[o * 4 + 2], sq.rq[o * 4 + 3]])), v); GP[b * 3] = GP[o * 3] + r[0]; GP[b * 3 + 1] = GP[o * 3 + 1] + r[1]; GP[b * 3 + 2] = GP[o * 3 + 2] + r[2]; };
    for (const [b, t] of [[1, 0.28], [2, 0.64]]) for (let k = 0; k < 3; k++) GP[b * 3 + k] = GP[k] + (GP[9 + k] - GP[k]) * t; lx(6, 3); lx(14, 3); lx(5, 4); if (nb > 22) prolonge(this.doigts, 22, nb, sq.l, this.c.e.A.parents);
  }
  /** Face au ciel (1), face au sol (-1), sur le côté (≈ 0) ; et cap de la tête vers les pieds. */
  allonge() { const B = this.repereTronc(PO, EG, ED, CO, []), d = this.dir(BA, PO); return { face: B[7], capTete: Math.atan2(d[0], d[2]) + this.c.fig.cap, debout: d[1] }; }
}
const PLI_Z = { 7: 1, 15: 1, 10: -1, 18: -1 };                       // sens de la charnière autour de l'axe Z de l'os (squelette Biped)
const TRONC = [BA, HG, HD, PO, CO, EG, ED, TE], M_TRONC = TRONC.reduce((a, i) => a + 1 / LEGER[i], 0), JAMBES = [[HG, GG, PG], [HD, GD, PD]], ID = [0, 0, 0, 1];
const at = (G, b) => [G[b * 4], G[b * 4 + 1], G[b * 4 + 2], G[b * 4 + 3]], conj = (G, b) => [-G[b * 4], -G[b * 4 + 1], -G[b * 4 + 2], G[b * 4 + 3]], conjq = (q) => [-q[0], -q[1], -q[2], q[3]];
const mulq = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const mul = (a, b, o, k) => { const q = mulq(a, b); o[k] = q[0]; o[k + 1] = q[1]; o[k + 2] = q[2]; o[k + 3] = q[3]; };
const norme = (q) => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; q[0] /= l; q[1] /= l; q[2] /= l; q[3] /= l; return q; };
const applique = (q, v) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
const axe = (q, k) => applique(q, k === 0 ? [1, 0, 0] : k === 1 ? [0, 1, 0] : Z0);
const mini = (a, b) => { const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; if (d < -0.9999) { const p = Math.abs(a[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0], c = [a[1] * p[2] - a[2] * p[1], a[2] * p[0] - a[0] * p[2], a[0] * p[1] - a[1] * p[0]], l = Math.hypot(...c); return [c[0] / l, c[1] / l, c[2] / l, 0]; } return norme([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0], 1 + d]); };
const sler = (a, b, t) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -t : t, r = 1 - t; return norme([a[0] * r + b[0] * s, a[1] * r + b[1] * s, a[2] * r + b[2] * s, a[3] * r + b[3] * s]); };
/** rotation qui amène le repère R0 (lignes) sur A (lignes) */
function rotDe(A, R0) { const m = new Array(12).fill(0); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[i * 4 + j] = A[i] * R0[j] + A[3 + i] * R0[3 + j] + A[6 + i] * R0[6 + j]; return matQ(m, 0, 1); }
/** quaternion d'une matrice 3 lignes × 4 rangée à partir de o ; e : 1 / échelle */
function matQ(m, o, e) {
  const a = m[o] * e, b = m[o + 1] * e, c = m[o + 2] * e, d = m[o + 4] * e, f = m[o + 5] * e, g = m[o + 6] * e, h = m[o + 8] * e, i = m[o + 9] * e, j = m[o + 10] * e, t = a + f + j; let q;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(i - g) / s, (c - h) / s, (d - b) / s, s / 4]; } else if (a > f && a > j) { const s = Math.sqrt(1 + a - f - j) * 2; q = [s / 4, (b + d) / s, (c + h) / s, (i - g) / s]; } else if (f > j) { const s = Math.sqrt(1 + f - a - j) * 2; q = [(b + d) / s, s / 4, (g + i) / s, (c - h) / s]; } else { const s = Math.sqrt(1 + j - a - f) * 2; q = [(c + h) / s, (g + i) / s, s / 4, (d - b) / s]; } return norme(q);
}
