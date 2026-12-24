// Corps d'une personne dirigée (joueur ou acteur) : appuis au sol, allure, regard, visée, arme en main, coups reçus.
// Repère de la personne : x à gauche, y en haut, z devant. Tout ce qui est « monde » le dit.
import * as THREE from 'three';
import { BRAS_G, BRAS_D, JAMBE_G, JAMBE_D, axes, inclineOs, surX, surZ } from './anim.js';
import { LP } from './figures.js';
import { Inerte } from './inerte.js';
import { priseDe } from './prises.js';
import { Allures, Geste } from './allures.js';
import { decorDe } from './decor.js';
export const PI2 = Math.PI * 2, borne = (x, a, b) => (x < a ? a : x > b ? b : x), lisse = (t) => t * t * (3 - 2 * t);
export const ecart = (a, b) => { let d = (a - b) % PI2; if (d > Math.PI) d -= PI2; if (d < -Math.PI) d += PI2; return d; };
const PAUME = [0.088, 0.026, 0.004];                                   // creux de la paume dans le repère de l'os de la main (X : doigts, Y : côté paume pour la droite, Z : pouce)
const LN = 4 * 0.69314718 / 2, HZ = [0.2, 13 / 30, 0.8];               // amortissement d'un ressort critique = LN / demi-vie ; horizon du trajet prévu
const V = [0, 0, 0], W2 = [0, 0, 0], D1 = [0, 0, 0], CQ = new THREE.Matrix4();
/** capsules des parties du corps : os de départ, os d'arrivée, rayon, partie, côté */
const PARTIES = [[5, 5, 0.118, 'tete', ''], [3, 4, 0.150, 'torse', ''], [0, 3, 0.155, 'torse', ''], [7, 8, 0.062, 'bras', 'G'], [8, 9, 0.052, 'bras', 'G'], [15, 16, 0.062, 'bras', 'D'], [16, 17, 0.052, 'bras', 'D'], [10, 11, 0.088, 'jambe', 'G'], [11, 12, 0.066, 'jambe', 'G'], [18, 19, 0.088, 'jambe', 'D'], [19, 20, 0.066, 'jambe', 'D']];
export const PALIERS = [['marche_lente', 0, 0.95], ['marche2', 0.85, 1.75], ['trottine', 1.6, 2.65], ['course', 2.45, 3.75], ['sprint', 3.5, 99]];

export class Corps {
  constructor(ctx, figures, { avatar, habits, toujoursPres = false, echelle = 1, fig = null }) {
    this.ctx = ctx; this.F = figures; this.fig = fig || figures.cree({ avatar, habits: habits || {}, toujoursPres, echelle }); if (!this.fig) { this.vide = true; return; }
    this.e = this.fig.etat; if (fig) { this.e.ik = null; this.e.haut(null); fig.porte('telephone', false); fig.porte('parapluie', false); this.e.lacet *= 0.5; this.e.pente[0] = this.e.pente[1] = 0; } else this.e.joue('souffle'); this.x = this.y = this.z = 0; this.cap = 0; this.v = 0; this.vx = this.vz = 0; this.vr = 0; this.dh = [0, 0]; this.bassin = 0; this.repos = 0; this.penche = 0; this.hanches = 0; this.tour = 0;
    this.acc = 0; this.accVoulu = 0;                                               // accroupi 0..1
    this.regardP = null; this.lacetV = 0; this.nuque = 0;                                          // point regardé
    this.vis = { oui: false, k: 0, p: null, lacet: 0, tangage: 0, lx: 0, ty: 0, rz: 0, rvz: 0, rt: 0, rvt: 0, rl: 0 }; // visée et recul
    this.armeNom = null; this.prise = null; this.basse = 0; this.tRecharge = 0; this.choc = [0, 0, 0, 0, 0, 0]; this.geste = null; this.inerte = null; this.alloue = 0;
    const jg = { ...JAMBE_G, decal: 0, pole: 'garde', suit: false, doux: 0.02 }, jd = { ...JAMBE_D, decal: 0, pole: 'garde', suit: false, doux: 0.02 }; this.mg = { ...BRAS_G, vif: 0.28, cible: [0, 0, 0], pole: [0.7, -0.7, -0.15], main: axes([0, 0, 1], [0, -1, 0]), poids: 0 }; this.md = { ...BRAS_D, vif: 0.28, cible: [0, 0, 0], pole: [-0.7, -0.7, -0.15], main: axes([0, 0, 1], [0, 1, 0]), poids: 0 };
    this.acx = this.acz = 0; this.vcap = 0; this.al = figures.mvt ? new Allures(figures.mvt, this.fig.sq) : null; this.traj = { v: 0, px: [0, 0, 0], pz: [0, 0, 0], dx: [0, 0, 0], dz: [1, 1, 1] }; this.dtP = 0; this.tArret = 9; this.vy = 0; this.demiV = 0.16; this.demiC = 0.11; this.tCorps = 0;
    this.D = [0, 0, 0]; this.P = [0, 1].map(() => ({ pose: false, x: 0, y: 0, z: 0, cap: 0, ox: 0, oz: 0, oc: 0, h: 0, dh: 0, refus: 0, pas: 0, ax: 0, az: 0, ac: 0, wx: 0, wz: 0, vu: false, sx: 0, sz: 0, sy: 0 })); // appuis
    this.jambes = { membres: [jg, jd, this.md, this.mg], avant: (Q, P) => this.avantOs(Q, P), milieu: (Q, P) => { this.appuis(Q, P); this.bras(Q, P); } }; this.e.ik = this.jambes; this.e.apres = (Q, T, nb, dt) => this.buste(Q, T, nb, dt);
  }
  // ---------- position, os, attaches (monde)
  place(x, z, cap = 0, y) { this.leve0(); this.yc = undefined; this.x = x; this.z = z; this.cap = cap; this.v = this.vr = this.vx = this.vz = 0; this.y = y ?? (this.sol(x, z) || 0); this.dh[0] = this.dh[1] = this.bassin = 0; this.D.fill(0); this.acx = this.acz = this.vcap = 0; for (const p of this.P) p.vu = p.pose = false; this.synchro(); return this; }
  sol(x, z, y) { if (this.perche) return decorDe(this.ctx).appui(x, z, y ?? this.y, 0.45); const M = this.ctx.monde; return (M.h ? M.h(x, z, y) : M.hAt(x, z, y)) || 0; }
  /** La figure suit la capture d'un peu plus près que la position de jeu : écart D (m, rad), qui s'efface en continu. */
  synchro() { const f = this.fig, D = this.D; f.x = this.x + D[0]; f.y = this.y; f.z = this.z + D[1]; f.cap = this.cap + D[2]; }
  /** position d'un os dans le monde (dernière pose calculée) */
  os(i, out = [0, 0, 0]) { const f = this.fig, P = this.F.poses, o = f.ligne * LP * 4 + i * 12, rp = f.sq.rp, X = rp[i * 3], Y = rp[i * 3 + 1], Z = rp[i * 3 + 2], x = P[o] * X + P[o + 1] * Y + P[o + 2] * Z + P[o + 3], y = P[o + 4] * X + P[o + 5] * Y + P[o + 6] * Z + P[o + 7], z = P[o + 8] * X + P[o + 9] * Y + P[o + 10] * Z + P[o + 11], s = Math.sin(f.cap), c = Math.cos(f.cap); out[0] = f.x + x * c + z * s; out[1] = f.y + y; out[2] = f.z + z * c - x * s; return out; }
  /** repère d'un os (rotation réelle, position) dans une Matrix4 du monde */
  matriceOs(i, m) {
    const f = this.fig, P = this.F.poses, o = f.ligne * LP * 4 + i * 12, k = i * 4, rq = f.sq.rq, x = rq[k], y = rq[k + 1], z = rq[k + 2], w = rq[k + 3], e = 1 / f.ech, s = Math.sin(f.cap), c = Math.cos(f.cap), R = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], t = m.elements; this.os(i, V);
    for (let a = 0; a < 3; a++) { const u = (P[o] * R[a] + P[o + 1] * R[a + 3] + P[o + 2] * R[a + 6]) * e, v = (P[o + 4] * R[a] + P[o + 5] * R[a + 3] + P[o + 6] * R[a + 6]) * e, n = (P[o + 8] * R[a] + P[o + 9] * R[a + 3] + P[o + 10] * R[a + 6]) * e; t[a * 4] = u * c + n * s; t[a * 4 + 1] = v; t[a * 4 + 2] = n * c - u * s; t[a * 4 + 3] = 0; }
    t[12] = V[0]; t[13] = V[1]; t[14] = V[2]; t[15] = 1; return m;
  }
  /** Points d'attache, dans le monde. Repère d'un objet tenu : z = canon ou lame vers l'avant, y = haut, x = gauche, origine = creux de la paume.
   *  'mainD' | 'mainG' | 'epaule' | 'oeil' | 'holster' | 'dos' | 'ceinture' */
  attache(nom, m = new THREE.Matrix4()) {
    const G = nom === 'mainG'; if (nom === 'mainD' || G) { this.matriceOs(G ? 9 : 17, CQ); const a = CQ.elements, t = m.elements, s = G ? -1 : 1; for (let k = 0; k < 3; k++) { const X = a[k], Y = a[4 + k], Z = a[8 + k]; t[k] = Y * s; t[4 + k] = Z * s; t[8 + k] = X; t[12 + k] = a[12 + k] + (X * PAUME[0] + Y * PAUME[1] + Z * s * PAUME[2]) * this.fig.ech; } t[3] = t[7] = t[11] = 0; t[15] = 1; return m; }
    const A = ATTACHES[nom] || ATTACHES.oeil; this.matriceOs(A.os, CQ); const f = this.fig, rq = f.sq.rq, k = A.os * 4, inv = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(-rq[k], -rq[k + 1], -rq[k + 2], rq[k + 3])); return m.copy(CQ).multiply(inv).multiply(A.m); // repère redressé : comme au repos
  }
  /** Point d'où partent les yeux (monde). */
  oeil(out = [0, 0, 0]) { this.os(5, out); const s = Math.sin(this.cap), c = Math.cos(this.cap); out[0] += s * 0.09; out[1] += 0.075; out[2] += c * 0.09; return out; }
  // ---------- ce qu'une balle ou un coup touche
  parties(o, d, tm) {
    this.os(0, V); const bx = V[0] - o.x, by = V[1] + 0.1 - o.y, bz = V[2] - o.z, tc = bx * d.x + by * d.y + bz * d.z, R = 1.15; if (bx * bx + by * by + bz * bz - tc * tc > R * R || tc < -R || tc - R > tm) return null; let best = null, bt = tm;
    for (const [a, b, r, nom, cote] of PARTIES) { this.os(a, V); this.os(b, W2); if (a === b) { V[1] += 0.055; W2[1] += 0.11; } const t = capsule(o, d, V, W2, r * this.fig.ech, bt); if (t !== null && t < bt) { bt = t; best = REP; REP.t = t; REP.partie = nom; REP.cote = cote; REP.os = a; } } return best;
  }
  /** balle ou lame : le sang gagne le tissu autour de l'endroit exact */
  saigne(c, os = null) { if ((c.type !== 'balle' && c.type !== 'lame') || c.x === undefined || c.legere) return; const q = os === null ? this.partieProche(c.x, c.y, c.z) : { os, partie: c.partie }; if (!q || q.partie === 'tete' || q.os === 4 || q.os === 5) return; this.F.tache?.(this.fig, q.os, c.x, c.y, c.z, (c.type === 'lame' ? 0.060 : 0.046) + Math.random() * 0.022, !!this.joueur); }
  /** partie la plus proche d'un point du monde : { os, partie, cote, d } */
  partieProche(x, y, z) { let m = 1e9, r = null; for (const [a, b, ray, nom, cote] of PARTIES) { this.os(a, V); this.os(b, W2); const ex = W2[0] - V[0], ey = W2[1] - V[1], ez = W2[2] - V[2], u = borne(((x - V[0]) * ex + (y - V[1]) * ey + (z - V[2]) * ez) / (ex * ex + ey * ey + ez * ez || 1), 0, 1), d = Math.hypot(x - V[0] - ex * u, y - V[1] - ey * u, z - V[2] - ez * u) - ray; if (d < m) { m = d; r = { os: a, partie: nom, cote, d }; } } return r; }
  // ---------- allure : vitesse voulue (monde, m/s) et cap voulu (null : dans le sens de la marche)
  /** Escaliers et fortes pentes : foulée plus courte, comme tout le monde (deux marches à la fois au plus). 1 à plat, 0,58 en montant des marches. */
  foulPente(dt, ux, uz) {
    const v = Math.hypot(ux, uz); let but = 1; if (v > 0.4 && this.auSol !== false) { const a = ux / v, b = uz / v, h = this.sol(this.x + a * 1.1, this.z + b * 1.1, this.y) - this.sol(this.x - a * 0.3, this.z - b * 0.3, this.y), p = Math.abs(h) < 1.4 ? h / 1.4 : 0; but = p > 0.1 ? 1 - Math.min(0.42, (p - 0.1) * 1.05) : p < -0.1 ? 1 - Math.min(0.34, (-p - 0.1) * 0.85) : 1; }
    const k = this.kPente ?? 1; return (this.kPente = k + (but - k) * Math.min(1, dt * (but < k ? 10 : 4)));
  }
  deplace(dt, ux, uz, cap = null) {
    { const k = this.foulPente(dt, ux, uz); ux *= k; uz *= k; }
    this.xs = this.x; this.zs = this.z; this.cs = this.cap; this.dvu = false;
    const vm = Math.hypot(ux, uz), t = this.traj; if (dt <= 0) return; const sens = vm > 0.05 ? Math.atan2(ux, uz) : this.cap, vise = cap ?? sens, d = ecart(this.cap, vise); this.tour = -d; if (vm < 0.05 && cap === null) this.capV = this.cap; else this.capV = vise;
    // demi-tour en course : on freine d'abord, puis on repart (le corps ne glisse pas de côté)
    let gx = ux, gz = uz; if (cap === null && vm > 0.05 && Math.abs(d) > 1.9 && this.v > 1.2) { gx *= 0.12; gz *= 0.12; }
    const arret = vm < 0.05, yv = LN / (arret ? 0.10 + Math.min(this.v, 6) * 0.018 : this.demiV + Math.max(0, vm - 3) * 0.03), yc = LN / (this.v > 3.5 ? this.demiC * 1.35 : this.demiC); const cx = this.cap, vx = this.vx, vz = this.vz, ax = this.acx, az = this.acz, wc = this.vcap;
    { const s0 = Math.sin(cx), c0 = Math.cos(cx); for (let k = 0; k < 3; k++) { const h = HZ[k], E = Math.exp(-yv * h), ec = Math.exp(-yc * h), px = trajet(vx, ax, gx, yv, h, E), pz = trajet(vz, az, gz, yv, h, E), dc = ec * (d + (wc + d * yc) * h) - d; t.px[k] = px * c0 - pz * s0; t.pz[k] = px * s0 + pz * c0; t.dx[k] = Math.sin(dc); t.dz[k] = Math.cos(dc); } t.v = Math.hypot(vx, vz); } // trajet prévu, dans le repère de la personne
    { const E = Math.exp(-yv * dt), jx = vx - gx, jz = vz - gz, kx = ax + jx * yv, kz = az + jz * yv; this.vx = E * (jx + kx * dt) + gx; this.vz = E * (jz + kz * dt) + gz; this.acx = E * (ax - kx * yv * dt); this.acz = E * (az - kz * yv * dt); const Ec = Math.exp(-yc * dt), j1 = wc + d * yc; this.cap += Ec * (d + j1 * dt) - d; this.vcap = Ec * (wc - j1 * yc * dt); }
    const x0 = this.x, z0 = this.z, mx = this.vx * dt, mz = this.vz * dt; this.pousse(mx, mz); const rx = (this.x - x0) / dt, rz = (this.z - z0) / dt, e = Math.hypot(rx - this.vx, rz - this.vz); if (e > 0.05) { this.vx = rx; this.vz = rz; this.acx *= 0.3; this.acz *= 0.3; } // un mur a arrêté une partie du mouvement
    this.v = Math.hypot(this.vx, this.vz); if (this.v < 0.02 && arret) { this.v = this.vx = this.vz = 0; this.acx = this.acz = 0; } this.vr += (Math.hypot(rx, rz) - this.vr) * Math.min(1, dt * 14); if (this.al && this.fin !== false) this.allureCapturee(dt, vm); else this.allure(dt); if (!this.dvu) { const k = Math.exp((-LN / 0.12) * dt), D = this.D; D[0] *= k; D[1] *= k; D[2] *= k; }
  }
  /** Correspondance de poses : la base capturée fournit la pose, l'image de jeu fournit la position. */
  allureCapturee(dt, vm) {
    const e = this.e, A = this.al; if (this.geste) { this.tCorps += dt; return; } const bouge = vm > 0.05 || this.v > 0.12 || Math.abs(this.vcap) > 0.8; this.hanches = 0; if (bouge) this.tArret = 0; else this.tArret += dt; const E = this.boite > 0 ? 'B' : this.accVoulu ? 'A' : this.vis.oui || this.enGarde ? 'V' : 'N'; if (A.ensemble(E)) e.raccorde(0.12);
    if (this.tArret > (this.v0 > 2 ? 0.5 : 0.25) && E !== 'V' && E !== 'A') { this.repos += dt; const n = this.clipRepos || (this.repos < 7 ? 'souffle' : this.repos % 26 < 13 ? 'regarde' : 'attente'); if (e.nom !== n) e.joue(n, { fondu: this.repos < 0.4 ? 0.45 : 0.9 }); return; }
    if (bouge) this.v0 = this.v; this.repos = 0; let p = null; if (e.source !== A) { e.source = A; e.raccorde(0.09); A.force = true; p = e.tours ? { pieds: this.piedsVus() } : null; } if (this.commande !== undefined) { const c = this.commande; if (Math.hypot(c[0] - (this.cx0 || 0), c[1] - (this.cz0 || 0)) > 0.8) A.force = true; this.cx0 = c[0]; this.cz0 = c[1]; }
    const x0 = this.xs ?? this.x, z0 = this.zs ?? this.z, c0 = this.cs ?? this.cap; if (A.avance(dt, this.traj, p)) e.raccorde(this.v > 3 ? 0.075 : 0.1);
    // ce que la capture parcourt, moins ce que la position de jeu a parcouru
    const D = this.D, C = c0 + D[2], s = Math.sin(C), c = Math.cos(C); D[0] += A.ax * c + A.az * s - (this.x - x0); D[1] += A.az * c - A.ax * s - (this.z - z0); D[2] += A.aw - ecart(this.cap, c0); const k = Math.exp((-LN / (bouge ? 0.22 : 0.12)) * dt), kc = Math.exp((-LN / 0.2) * dt); D[0] *= k; D[1] *= k; D[2] *= kc; const l = Math.hypot(D[0], D[1]), mx = 0.12 + Math.min(0.20, this.v * 0.06); if (l > mx) { D[0] *= mx / l; D[1] *= mx / l; } D[2] = borne(D[2], -0.8, 0.8); this.dvu = true;
  }
  /** pointes des pieds et vitesses réelles, dans le repère de la personne : départ d'une recherche quand on sort d'un geste */
  piedsVus() { const o = new Float32Array(15), s = Math.sin(this.cap), c = Math.cos(this.cap), k = 1 / (this.fig.ech * this.al.haut); for (let j = 0; j < 2; j++) { this.os(j ? 21 : 13, V); const x = V[0] - this.x, z = V[2] - this.z; o[j * 3] = (x * c - z * s) * k; o[j * 3 + 1] = (V[1] - this.y) * k; o[j * 3 + 2] = (x * s + z * c) * k; } o[12] = this.vx * c - this.vz * s; o[14] = this.vx * s + this.vz * c; return o; }
  /** hauteur du dernier pas : la figure la rejoint en douceur, mais les marches se comptent à partir d'elle */
  pasSol() { return this.yc !== undefined && Math.abs(this.yc - this.y) < 0.9 ? this.yc : this.y; }
  /** déplacement avec les murs (jeu.collision) ; remplacé par le joueur */
  pousse(dx, dz) { const C = this.ctx.jeu?.collision; if (C) { const p = this.cp || (this.cp = { x: 0, y: 0, z: 0 }); p.x = this.x; p.y = this.pasSol(); p.z = this.z; C.bouge(p, dx, dz, 0.3); this.x = p.x; this.z = p.z; this.yc = p.y; this.bute = p.mur; } else { this.x += dx; this.z += dz; } }
  allure(dt) { // clip accordé à la vitesse réelle ; de côté, le bassin tourne et le buste reste en face ; en arrière, la marche se joue à l'envers
    const e = this.e, v = this.vr, k = this.fig.ech * this.fig.sq.ratio; let but = 0, sens = 1; if (this.geste) { this.hanches *= Math.exp(-dt * 8); return; }
    if (v > 0.22) { let rel = ecart(Math.atan2(this.vx, this.vz), this.cap); if (Math.abs(rel) > (this.arriere ? 1.45 : 1.85)) { rel = ecart(rel, Math.PI); sens = -1; } this.arriere = sens < 0; but = borne(rel, -1.2, 1.2); } this.hanches += (but - this.hanches) * Math.min(1, dt * 9);
    if (v < 0.22) { this.repos += dt; const n = this.clipRepos || (this.vis.oui || this.accVoulu ? 'souffle' : this.repos < 7 ? 'souffle' : this.repos % 26 < 13 ? 'regarde' : 'attente'); if (e.nom !== n) e.joue(n, { fondu: this.repos < 0.4 ? 0.3 : 0.8 }); else e.va = 1; return; } this.repos = 0;
    let p = PALIERS.find((q) => q[0] === e.nom); if (!p || v < p[1] || v > p[2]) { p = PALIERS.find((q, i) => v <= (q[2] + (PALIERS[i + 1]?.[1] ?? 99)) / 2) || PALIERS[4]; e.joue(p[0], { fondu: 0.28, phase: !!e.a?.vitesse, t: 0 }); } e.va = (sens * v) / (this.F.anims.clip(p[0], this.fig.sq).vitesse * k);
  }
  /** Hauteur du corps : suit la moyenne des deux appuis (marches, bordures, pentes). */
  pieds(dt) {
    this.dtP += dt; if (this.perche) { const D = decorDe(this.ctx); D.appui(this.x, this.z, this.y, 0.45); if (D.sur) this.tPerche = 0; else if ((this.tPerche = (this.tPerche || 0) + dt) > 0.4) this.perche = false; } const P = this.P, y0 = this.sol(this.x, this.z, this.y); let y = y0; if (P[0].vu && P[1].vu) { const a = P[0].h, b = P[1].h; if (Math.abs(a - y0) < 0.5 && Math.abs(b - y0) < 0.5) y = (a + b) / 2; } if (this.auSol === false) return; if (this.actions && this.F.mvt && this.y - y0 > 0.62) return; /* le vide : actions.js fait tomber */ if (Math.abs(y - this.y) > 1.5) { this.y = y; this.vy = 0; } else { const yy = LN / 0.07, E = Math.exp(-yy * dt), j = this.y - y, k = this.vy + j * yy; this.y = E * (j + k * dt) + y; this.vy = E * (this.vy - k * yy * dt); }
    this.acc += borne(this.accVoulu - this.acc, -dt * 3.6, dt * 3.6);
  }
  avantOs(Q, P) { const S = this.e.source, a = S && S === this.gs ? 0 : lisse(this.acc), k = this.al && S === this.al ? 0.45 : 1; this.baisse = a * 0.38 * k; P[1] += this.bassin - this.baisse; P[2] -= a * 0.10 * k; this.a0 = a * (k < 1 ? 0.35 : 1); this.by = P[1]; }
  /** Pose des pieds. Un pied annoncé posé par la capture est cloué au sol là où il se trouve ; quand il se lève, l'écart s'efface pendant le pas.
   *  À l'arrêt, un pied trop loin de sa place fait un petit pas. Aucun pied posé ne glisse. */
  appuis(GQ, GP) {
    const dt = Math.min(this.dtP, 0.1), J = this.jambes.membres, f = this.fig, e = f.ech, X0 = f.x, Z0 = f.z, CA = f.cap, s = Math.sin(CA), c = Math.cos(CA), A = this.e.source?.appui ? this.e.source : null, mm = A && A === this.al, lent = this.v < 0.25; this.dtP = 0; if (this.auSol === false || this.inerte) { for (let j = 0; j < 2; j++) { J[j].decal = 0; J[j].dx = J[j].dz = 0; J[j].cible = null; this.P[j].vu = false; this.P[j].pose = false; } return; }
    let bas = 0, reste = 1; const L = this.lj || (this.lj = longueurs(f.sq)); const rv = mm && !lent ? borne(this.v / Math.max(0.3, A.vitesse() * A.taux), 0.75, 1.35) : 1, r = (this.foulee = (this.foulee ?? 1) + (rv - (this.foulee ?? 1)) * (1 - Math.exp(-dt * 9))), mx = this.v > 0.2 ? (this.vx * c - this.vz * s) / this.v : 0, mz = this.v > 0.2 ? (this.vx * s + this.vz * c) / this.v : 1;
    for (let j = 0; j < 2; j++) {
      const p = this.P[j], b = j ? 20 : 12, o = b + 1, h = j ? 18 : 10; let tx = GP[o * 3], ty = GP[o * 3 + 1], tz = GP[o * 3 + 2]; const a0 = tx, a2 = tz; if (r !== 1) { const u = (tx * mx + tz * mz) * (r - 1); tx += mx * u; tz += mz * u; } // foulée étirée ou raccourcie selon la vitesse réelle
      const bx = GP[b * 3] - a0, by = GP[b * 3 + 1] - ty, bz = GP[b * 3 + 2] - a2; ty += this.baisse - this.bassin; // hauteur de la pointe dans la capture
      const wx = X0 + e * (tx * c + tz * s), wz = Z0 + e * (tz * c - tx * s), cp = CA + capPied(GQ, b, f.sq.rq), pose = A ? A.appui(j) : this.appuiClip ? this.appuiClip(j) : ty < 0.045 || (!this.geste && lent); p.refus = Math.max(0, p.refus - dt);
      if (!p.vu) { p.vu = true; p.pose = false; p.ox = p.oz = p.oc = 0; p.h = this.sol(wx, wz, this.y); p.pas = 0; }
      let X, Z, C, leve = 0; if (pose && !p.refus) {
        if (!p.pose) { p.pose = true; p.pas = 0; p.x = wx + p.ox; p.z = wz + p.oz; p.cap = cp + p.oc; this.place1(p); }
        const dx = p.x - wx, dz = p.z - wz, d = Math.hypot(dx, dz), dc = ecart(p.cap, cp);
        if (p.pas > 0 || (lent && (d > 0.10 || Math.abs(dc) > 0.55) && !(this.P[1 - j].pas > 0) && this.v < 0.12)) { // petit pas de remise en place
          if (!(p.pas > 0)) { p.ax = p.x; p.az = p.z; p.ac = p.cap; p.pas = 1e-4; } p.pas += dt / (0.24 + d * 0.35); const q = lisse(Math.min(1, p.pas)); p.x = p.ax + (wx - p.ax) * q; p.z = p.az + (wz - p.az) * q; p.cap = p.ac + ecart(cp, p.ac) * q; leve = Math.sin(Math.min(1, p.pas) * Math.PI) * (0.035 + Math.min(0.05, d * 0.2)); if (p.pas >= 1) { p.pas = 0; this.place1(p); } }
        else if (d > (lent ? 0.42 : 0.17 + this.v * 0.035) || Math.abs(dc) > 1.0) { p.pose = false; p.refus = 0.14; }
        X = p.x; Z = p.z; C = p.cap; p.ox = X - wx; p.oz = Z - wz; p.oc = ecart(C, cp); p.sx = p.sz = 0;
      } else { p.pose = false; p.pas = 0; const y = LN / 0.075, E = Math.exp(-y * dt); for (const [k, q] of [['ox', 'sx'], ['oz', 'sz'], ['oc', 'sc']]) { const u = p[k], w = p[q] || 0, n = w + u * y; p[k] = E * (u + n * dt); p[q] = E * (w - n * y * dt); } X = wx + p.ox; Z = wz + p.oz; C = cp + p.oc; }
      // un pied qui se déplace est en l'air : levé d'autant plus qu'il va vite
      { const w = dt > 0 && p.X !== undefined ? Math.hypot(X - p.X, Z - p.Z) / dt : 0, l = p.pose ? 0 : borne((w - 0.35) * 0.024, 0, 0.05); p.leve = (p.leve || 0) + (l - (p.leve || 0)) * Math.min(1, dt * (l > (p.leve || 0) ? 45 : 16)); if (!leve) leve = Math.max(0, p.leve - Math.max(0, ty) * e); }
      // hauteur : le sol sous la pointe ; en l'air, on anticipe la marche suivante
      let g = this.sol(X, Z, this.y); if (!p.pose && this.v > 0.4) g = Math.max(g, this.sol(X + this.vx * 0.10, Z + this.vz * 0.10, this.y)); if (Math.abs(g - this.y) > 0.6) g = this.y; if (p.pose && !p.pas) g = p.y; const yh = LN / (p.pose ? 0.025 : 0.05), Eh = Math.exp(-yh * dt), jh = p.h - g, kh = (p.dh || 0) + jh * yh; p.h = Eh * (jh + kh * dt) + g; p.dh = Eh * ((p.dh || 0) - kh * yh * dt); if (p.h < this.sol(X, Z, this.y) - 0.012 && !p.pose) p.h = this.sol(X, Z, this.y) - 0.012;
      // pente sous le pied : la semelle s'y pose
      let pe = 0; const sc = Math.sin(C), cc = Math.cos(C); if (ty < 0.10) { const ha = this.sol(X - sc * 0.17, Z - cc * 0.17, this.y); pe = Math.abs(ha - p.h) < 0.075 ? Math.atan2(p.h - ha, 0.17) : 0; pe = borne(pe, -0.45, 0.45) * borne(1.4 - ty / 0.08, 0, 1); } p.pe = (p.pe || 0) + (pe - (p.pe || 0)) * Math.min(1, dt * 14);
      // cheville : la pointe est placée, le reste du pied suit (cap et pente)
      const dl = ecart(C, cp), cd = Math.cos(dl), sd = Math.sin(dl); let vx = bx * cd + bz * sd, vz = bz * cd - bx * sd, vy = by; if (p.pe) { const lc = ecart(C, CA), fx = Math.sin(lc), fz = Math.cos(lc), u = vx * fx + vz * fz, cq = Math.cos(p.pe), sq = Math.sin(p.pe), un = u * cq - vy * sq, vn = u * sq + vy * cq; vx += fx * (un - u); vz += fz * (un - u); vy = vn; pivote(GQ, b, fz, 0, -fx, -p.pe); }
      if (dl) pivote(GQ, b, 0, 1, 0, dl); const lx = (X - X0) / e, lz = (Z - Z0) / e, m = J[j]; m.doux += ((lent ? 0.004 : 0.02) - m.doux) * Math.min(1, dt * 6); m.cible = m.but || (m.but = [0, 0, 0]); m.cible[0] = lx * c - lz * s + vx; m.cible[1] = (p.h - this.y + leve) / e + ty + vy; m.cible[2] = lx * s + lz * c + vz; m.avant = 0.05; m.decal = undefined; p.X = X; p.Z = Z; p.Y = p.h + (ty + leve / e) * e;
      const ux = m.cible[0] - GP[h * 3], uy = m.cible[1] - (GP[h * 3 + 1] - this.bassin), uz = m.cible[2] - GP[h * 3 + 2], hz = ux * ux + uz * uz, R = L * (lent ? 0.9985 : 0.992); /* debout, la jambe d'appui est presque tendue ; */ if (R * R > hz) { const q = Math.sqrt(R * R - hz) + uy; bas = Math.min(bas, q); reste = Math.min(reste, q); } else { bas = Math.min(bas, uy + 0.05); reste = 0; } // la jambe doit pouvoir l'atteindre
    }
    if (reste > 0 && lent && !this.geste && !this.accVoulu && !this.vis.oui && !this.enGarde) bas = reste * borne((0.055 - reste) / 0.02, 0, 1); /* debout sur une pente : le bassin remonte jusqu'à tendre la jambe d'appui */
    bas = borne(bas, -(this.basMax ?? 0.38), 0.035); const yb = Math.min(1, dt * (bas < this.bassin ? 16 : 9)); this.bassin += (bas - this.bassin) * yb;
  }
  /** choisit l'endroit exact d'un appui : hauteur du sol, et pied entier sur la même marche */
  place1(p) { const s = Math.sin(p.cap), c = Math.cos(p.cap); let h = this.sol(p.x, p.z, this.y); const t = this.sol(p.x - s * 0.16, p.z - c * 0.16, this.y); if (Math.abs(h - t) > 0.075) for (const q of [0.05, -0.05, 0.10, -0.10, 0.15, -0.15]) { const x = p.x + s * q, z = p.z + c * q, a = this.sol(x, z, this.y), b = this.sol(x - s * 0.16, z - c * 0.16, this.y); if (Math.abs(a - b) < 0.05) { p.x = x; p.z = z; h = a; break; } } p.y = h; }
  // ---------- buste : visée, regard, coups reçus (rotations ajoutées à la pose, avant l'enchaînement des os)
  buste(Q, T, nb, dt) {
    if (this.plis) { const [h, g, d] = this.plis; surZ(Q, 40, h + d); surZ(Q, 44, g); surZ(Q, 72, h - d); surZ(Q, 76, g); } /* cuisses et genoux pliés par le jeu (parachute) */
    if (this.incl) { inclineOs(Q, 0, null, 1, 0, 0, this.incl[0]); if (this.incl[1]) inclineOs(Q, 0, null, 0, 0, 1, this.incl[1]); } const v = this.vis, h = this.hanches; if (Math.abs(h) > 0.002) { inclineOs(Q, 0, null, 0, 1, 0, h); const t = -h / 3; surX(Q, 4, t); surX(Q, 8, t); surX(Q, 12, t); }
    const a = this.a0 || 0; if (a > 0) { surZ(Q, 4, -0.24 * a); surZ(Q, 8, -0.14 * a); surZ(Q, 16, 0.18 * a); surZ(Q, 20, 0.16 * a); }
    if (this.fatigue > 0.15) { const h2 = Math.sin(this.tHalete * 2.2) * 0.035 * this.fatigue * (this.v < 1 ? 1.5 : 0.6), b = 0.10 * this.fatigue * (this.v < 0.4 ? 1 : 0.3); surZ(Q, 8, h2 + b); surZ(Q, 12, h2 + b * 0.6); surZ(Q, 20, -h2 - b); } // hors d'haleine : la poitrine se soulève
    const k = lisse(v.k); if (k > 0) { const y = v.lx * k, p = -v.ty * k; /* surZ positif penche en avant : on vise haut en se cambrant */ surX(Q, 4, y * 0.28); surX(Q, 8, y * 0.32); surX(Q, 12, y * 0.25); surX(Q, 16, y * 0.10); surX(Q, 20, y * 0.05); surZ(Q, 4, p * 0.16); surZ(Q, 8, p * 0.20); surZ(Q, 12, p * 0.20); surZ(Q, 16, p * 0.18); surZ(Q, 20, p * 0.18); if (v.rt) surZ(Q, 12, v.rt * -0.35 * k); const d = 0.05 * k * (1 - lisse(this.acc)); surZ(Q, 4, -d); surZ(Q, 8, -d); surZ(Q, 16, d); } /* la capture de tir debout est voûtée : 6 degrés de moins */
    // arme longue en joue : le buste se met de profil, épaule gauche en avant ; sinon la capture peut avancer l'épaule droite et la main gauche n'atteint plus le fût
    if (k > 0 && this.prise?.haute.epaule) { const G = QB; G[0] = Q[0]; G[1] = Q[1]; G[2] = Q[2]; G[3] = Q[3]; for (let b = 4; b < 16; b += 4) { const x = G[0], y = G[1], z = G[2], w = G[3], X = Q[b], Y = Q[b + 1], Z = Q[b + 2], W = Q[b + 3]; G[0] = w * X + x * W + y * Z - z * Y; G[1] = w * Y - x * Z + y * W + z * X; G[2] = w * Z + x * Y - y * X + z * W; G[3] = w * W - x * X - y * Y - z * Z; } GB.set(G, 12); const f = tourne(redresse(GB, 3, this.fig.sq.rq), DEVANT), d = borne(ecart(v.lx - 0.45, Math.atan2(f[0], f[2])), -1.1, 1.1) * k; surX(Q, 4, d * 0.30); surX(Q, 8, d * 0.35); surX(Q, 12, d * 0.35); surX(Q, 16, -d * 0.45); surX(Q, 20, -d * 0.55); }
    // secousse d'un coup : ressort amorti autour d'un axe horizontal
    const c = this.choc; if (c[0] || c[1] || c[2] || c[3]) { const K = 95, A = 13, n = Math.min(3, Math.ceil(dt / 0.012)) || 1, s = Math.min(dt, 0.05) / n; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { c[j + 3] += (-K * c[j] - A * c[j + 3]) * s; c[j] += c[j + 3] * s; } const m = Math.hypot(c[0], c[1]), L = Math.min(m, 0.55); if (m > 1e-4) { const P = this.e.A.parents, u = c[0] / m, w = c[1] / m; inclineOs(Q, 1, P, u, 0, w, L * 0.45); inclineOs(Q, 2, P, u, 0, w, L * 0.35); inclineOs(Q, 4, P, u, 0, w, -L * 0.30); } if (c[2]) { surX(Q, 4, c[2] * 0.5); surX(Q, 8, c[2] * 0.4); } if (m < 1e-4 && Math.abs(c[2]) < 1e-4 && Math.hypot(c[3], c[4], c[5]) < 1e-3) c.fill(0); }
  }
  /** Regard et visée, à appeler chaque image avant l'affichage. */
  regarde(dt) {
    const e = this.e, v = this.vis; let l = 0, t = 0;
    if (v.oui && v.p) { this.epauleM(W2); const dx = v.p.x - W2[0], dy = (v.p.y ?? this.y + 1.35) - W2[1], dz = v.p.z - W2[2], dl = Math.hypot(dx, dz); v.lacet = dl > 0.4 ? ecart(Math.atan2(dx, dz), this.cap + this.D[2]) : v.lacet; v.tangage = Math.atan2(dy, Math.max(dl, 0.4)); }
    const kv = 1 - Math.exp(-dt * 22); v.lx += (borne(ecart(v.lacet, 0), -1.35, 1.35) - v.lx) * kv; v.ty += (borne(v.tangage, -1.1, 1.0) - v.ty) * kv; v.k = borne(v.k + (v.oui && !this.tRecharge ? dt / 0.16 : -dt / 0.24), 0, 1);
    { const K = 260, A = 24, s = Math.min(dt, 0.033); v.rvz += (-K * v.rz - A * v.rvz) * s; v.rz += v.rvz * s; v.rvt += (-K * 0.7 * v.rt - A * 0.85 * v.rvt) * s; v.rt += v.rvt * s; }
    if (!v.oui && this.regardP) { this.oeil(V); const p = this.regardP, dx = p.x - V[0], dz = p.z - V[2], a = ecart(Math.atan2(dx, dz), this.cap); if (Math.abs(a) < 2.2) { l = borne(a, -1.15, 1.15); t = borne(Math.atan2((p.y ?? p.h ?? V[1] - 0.05) - V[1], Math.hypot(dx, dz)), -0.6, 0.6); } } else if (!v.oui) { l = this.regardL || 0; t = this.regardT || 0; }
    // la capture baisse souvent la tête (assis : 10 à 20 degrés) : on mesure l'inclinaison de la dernière pose et on la rattrape, pour que les yeux arrivent vraiment sur la personne regardée
    { const a = Math.asin(borne(this.F.poses[this.fig.ligne * LP * 4 + 66] || 0, -1, 1)) + e.tangage; if (a > -0.8 && a < 0.4) this.nuque += (a - this.nuque) * Math.min(1, dt * 2.5); const n = e.h?.nom || e.nom; if (!v.oui && n !== 'texto' && n !== 'photo') { if (this.regardP) t = borne(t - this.nuque, -0.7, 0.75); else if (/^(assis|attable)/.test(e.nom || '')) t -= borne(this.nuque, -0.5, 0) * 0.6; } }
    const k = Math.min(1, dt * 5); e.lacet += (l - e.lacet) * k; e.tangage += (-t - e.tangage) * k; /* e.tangage positif baisse la tête */ e.regardX = borne(l - e.lacet, -0.4, 0.4); if (this.tRecharge > 0) this.tRecharge = Math.max(0, this.tRecharge - dt); this.kr = borne((this.kr || 0) + (this.tRecharge > 0.12 ? dt / 0.16 : -dt / 0.20), 0, 1); if (this.tSort > 0) this.tSort = Math.max(0, this.tSort - dt); const fa = this.fatigue || 0; { const g = this.enGarde && !this.prise ? 1 : 0; this.gardeK = borne((this.gardeK || 0) + (g ? dt / 0.18 : -dt / 0.3), 0, 1); if (g) { if (!this.poingsG) { this.poingsG = true; this.e.poings = [1, 1]; } } else if (this.poingsG && this.gardeK <= 0) { this.poingsG = false; if (!this.prise) this.e.poings = null; } } this.tHalete = (this.tHalete || 0) + dt * (1.6 + fa * 2.6);
  }
  epauleM(out) { const s = Math.sin(this.cap), c = Math.cos(this.cap); out[0] = this.x + s * 0.05; out[1] = this.y + (1.43 - 0.42 * lisse(this.acc)) * this.fig.ech; out[2] = this.z + c * 0.05; return out; }
  /** Mains sur l'arme : appelé une fois les os du buste placés. */
  bras(GQ, GP) {
    const p = this.prise, v = this.vis, md = this.md, mg = this.mg, G = this.brasForce; if (G) { G(md, mg, GQ, GP); return; } if (!p) { // mains nues : garde de boxe, poings devant le menton
      const w = lisse(this.gardeK || 0) * (this.actions?.occupe ? 0 : 1); md.poids = mg.poids = w; if (w < 0.01) return; const re = redresse(GQ, 3, this.fig.sq.rq), b = Math.sin(this.tHalete * 1.7) * 0.012; for (const [m, q, M] of [[md, GARDE.d, GARDE.md], [mg, GARDE.g, GARDE.mg]]) { const c = tourne(re, q); m.cible[0] = GP[9] + c[0]; m.cible[1] = GP[10] + c[1] + b; m.cible[2] = GP[11] + c[2]; m.pole = m === md ? [-0.55, -0.85, 0.1] : [0.55, -0.85, 0.1]; m.main = M; } return; }
    const k = lisse(v.k), rec = this.tRecharge > 0 ? 1 : 0, yeux = this.vue === 'yeux', A = yeux ? (p.basse.deux ? BASSE_YEUX2 : BASSE_YEUX) : p.basse, B = p.haute; // position au repos (attachée au buste) et position de visée
    // --- arme au repos : repère du buste
    const s3 = 3 * 3, bx = GP[s3], by = GP[s3 + 1], bz = GP[s3 + 2], dv = [0, 0, 1]; void dv;
    const re = redresse(GQ, 3, this.fig.sq.rq), P0 = tourne(re, A.p), Z0 = tourne(re, A.z), Y0 = tourne(re, A.y); P0[0] += bx; P0[1] += by; P0[2] += bz;
    const kr = p.charge ? lisse(this.kr || 0) : 0; if (kr > 0) { const R = p.charge, Pr = tourne(re, R.p), Zr = tourne(re, R.z), Yr = tourne(re, R.y); Pr[0] += bx; Pr[1] += by; Pr[2] += bz; for (let i = 0; i < 3; i++) { P0[i] += (Pr[i] - P0[i]) * kr; Z0[i] += (Zr[i] - Z0[i]) * kr; Y0[i] += (Yr[i] - Y0[i]) * kr; } } // recharge : l'arme devant la poitrine, basculée vers la main gauche
    // --- arme en visée : direction exacte, indépendante des mouvements du buste
    const cy = Math.cos(v.lx), sy = Math.sin(v.lx), pt = v.ty + v.rt, cp = Math.cos(pt), sp = Math.sin(pt), Z1 = [sy * cp, sp, cy * cp], X1 = [cy, 0, -sy], Y1 = [-sy * sp, cp, -cy * sp]; let O;
    if (B.epaule) { const j = 15 * 3; O = [GP[j] + X1[0] * 0.055 + Z1[0] * 0.075, GP[j + 1] - 0.015 + Z1[1] * 0.075, GP[j + 2] + X1[2] * 0.055 + Z1[2] * 0.075]; const E = B.epaule; for (let i = 0; i < 3; i++) O[i] -= X1[i] * E[0] + Y1[i] * E[1] + Z1[i] * E[2]; if (yeux) { O[1] += 0.045; O[0] += 0.03; } }
    else { const cx = (GP[21] + GP[45]) / 2, ch = (GP[22] + GP[46]) / 2, cz = (GP[23] + GP[47]) / 2, q = yeux ? [B.p[0] + 0.025, B.p[1] + 0.07, B.p[2] - 0.02] : B.p; O = [cx + X1[0] * q[0] + Z1[0] * q[2], ch + q[1] + Z1[1] * q[2], cz + X1[2] * q[0] + Z1[2] * q[2]]; }
    // par ses yeux : le cran de mire vient sur l'axe de la caméra, à portée de bras (arme de poing) ou contre la joue (arme longue)
    if (yeux && k > 0 && p.visee && this.axeYeux) { const Y = this.axeYeux, e = this.fig.ech, dx = (Y.x - this.fig.x) / e, dz = (Y.z - this.fig.z) / e, C = this.fig.cap, c = Math.cos(C), s = Math.sin(C), l = ecart(Y.cap, C), t = Y.tan + v.rt * 0.6, ct = Math.cos(t), st = Math.sin(t), cl = Math.cos(l), sl = Math.sin(l), W = p.visee, D = B.epaule ? 0.15 : 0.30 + W[2]; Z1[0] = sl * ct; Z1[1] = st; Z1[2] = cl * ct; X1[0] = cl; X1[1] = 0; X1[2] = -sl; Y1[0] = -sl * st; Y1[1] = ct; Y1[2] = -cl * st; const t0 = Y.tan, c0 = Math.cos(t0); O = [dx * c - dz * s + sl * c0 * D, (Y.y - this.y) / e + Math.sin(t0) * D, dx * s + dz * c + cl * c0 * D]; for (let i = 0; i < 3; i++) O[i] -= X1[i] * W[0] + Y1[i] * W[1] + Z1[i] * W[2]; }
    for (let i = 0; i < 3; i++) O[i] -= Z1[i] * v.rz; const w = k, P = [0, 0, 0], Z = [0, 0, 0], Y = [0, 0, 0]; for (let i = 0; i < 3; i++) { P[i] = P0[i] + (O[i] - P0[i]) * w; Z[i] = Z0[i] + (Z1[i] - Z0[i]) * w; Y[i] = Y0[i] + (Y1[i] - Y0[i]) * w; }
    if (this.tSort > 0) { const q = Math.sin(Math.min(1, this.tSort / 0.32) * Math.PI / 2), g = p.tenue === 'epaule' || p.tenue === 'hanche' || p.tenue === 'roquette', H0 = tourne(re, g ? [-0.12, 0.18, -0.16] : [-0.21, -0.34, -0.06]); P[0] += (H0[0] + bx - P[0]) * q; P[1] += (H0[1] + by - P[1]) * q; P[2] += (H0[2] + bz - P[2]) * q; Z[1] -= 1.2 * q; } /* l'arme sort de la ceinture ou du dos */ const M = repere(Z, Y); md.main.X = M.Z; md.main.Z = M.Y; md.main.Y = M.X; for (let i = 0; i < 3; i++) md.cible[i] = P[i] - (M.Z[i] * PAUME[0] + M.X[i] * PAUME[1] + M.Y[i] * PAUME[2]); md.poids = Math.max(k, kr, A.poids ?? 1, this.tSort > 0 ? Math.min(1, this.tSort * 9) : 0) * (this.brasLibre ? 0 : 1); md.pole = p.coudeD;
    const g = p.gauche, wg = (g ? (A.deux ? 1 : Math.max(k, kr)) : 0) * (this.brasLibre ? 0 : 1); mg.poids = rec ? wg * this.gaucheRecharge() : wg; if (mg.poids > 0) { const gx = this.gaucheX || g, N = p.mainG, mx = lie(M, N.x), mz = lie(M, N.z), hy = [mz[1] * mx[2] - mz[2] * mx[1], mz[2] * mx[0] - mz[0] * mx[2], mz[0] * mx[1] - mz[1] * mx[0]]; const c = lie(M, gx); mg.main.X = mx; mg.main.Y = hy; mg.main.Z = mz; for (let i = 0; i < 3; i++) mg.cible[i] = P[i] + c[i] - (mx[i] * PAUME[0] + hy[i] * PAUME[1]); mg.pole = p.coudeG; }
    { const dt = Math.min(this.dtP || 0.016, 0.1); for (const m of [md, mg]) { const w = m.w0 ?? 0; m.poids = m.w0 = w + borne(m.poids - w, -dt / 0.15, dt / 0.16); } } // la main rejoint l'arme, elle n'y saute pas
  }
  /** Main gauche pendant la recharge : quitte l'arme, va à la ceinture, revient (0..1). */
  gaucheRecharge() { const u = 1 - this.tRecharge / (this.rechargeD || 1); this.gaucheX = null; if (u < 0.18) return 1; const p = this.prise, g = p.gauche, A = p.chargeur || [0, -0.09, 0.03], B = [0.02, -0.34, 0.02], k = (a, b) => lisse(borne((u - a) / (b - a), 0, 1)), q = u < 0.45 ? k(0.18, 0.45) : 1 - k(0.45, 0.80), r = [0, 0, 0]; for (let i = 0; i < 3; i++) { const a = u < 0.45 ? g[i] : A[i]; r[i] = a + (B[i] - a) * q; } if (u > 0.8) { const z = k(0.8, 1); for (let i = 0; i < 3; i++) r[i] += (g[i] - r[i]) * z; } this.gaucheX = r; return 1; }
  /** Arme en main (null : mains vides). */
  get arme() { return this.armeNom; }
  set arme(nom) { this.prend(nom); }
  prend(nom) { if ((nom || null) === this.armeNom) return; this.e.raccorde(0.09); this.tSort = nom && this.e.tours ? 0.32 : 0; this.armeNom = nom || null; this.prise = nom ? priseDe(nom) : null; this.e.poings = nom ? [this.prise.gauche ? 0.8 : 0.35, 0.95] : null; this.fig.arme = this.armeNom; }
  /** Recul d'un tir : force 1 = pistolet. */
  recule(f = 1) { const p = this.prise?.recul || {}, v = this.vis; v.rvz += (p.arriere ?? 1.1) * f; v.rvt += (p.monte ?? 1.7) * f; this.choc[3] -= Math.cos(v.lx) * 0.25 * f; this.choc[4] += Math.sin(v.lx) * 0.25 * f; }
  /** Coup reçu : le buste part dans le sens du coup. dx, dz : direction dans le monde. */
  secoue(dx, dz, force = 1, haut = 1, cote = 0) { const s = Math.sin(this.cap), c = Math.cos(this.cap), av = dx * s + dz * c, ga = dx * c - dz * s, k = borne(force, 0, 3) * 2.6 * haut; this.choc[3] += av * k; this.choc[4] -= ga * k; this.choc[5] += cote * k * 0.8; }
  // ---------- corps inerte
  /** Tombe : vitesse (monde, m/s) et choc facultatif { x, y, z, dx, dy, dz, force }. */
  tombe({ vx = this.vx, vy = 0, vz = this.vz, coup = null, tonus = 0.5, duree = 0.5 } = {}) { if (this.inerte) { if (coup) this.inerte.pousse(coup); return this.inerte; } this.inerte = new Inerte(this, { vx, vy, vz, tonus, duree }); if (coup) this.inerte.pousse(coup); this.e.fige = (Q, P, nb, sq) => this.inerte.pose(Q, P, nb, sq); return this.inerte; }
  /** Joue une action capturée (tools/gens/mvt/actions.py) ; options de Geste.pose, plus demi : durée du raccord. Renvoie la lecture, ou null. */
  capture(nom, o = {}) { if (!this.F.mvt) return null; const g = this.gs || (this.gs = new Geste(this.F.mvt, this.fig.sq)); if (!g.a(nom)) return null; this.e.raccorde(o.demi ?? 0.08); g.pose(nom, o); this.e.source = g; return g; }
  /** Passe du corps inerte à la capture d'un relevé, sans saut : la pose du corps inerte devient le point de départ du raccord. */
  depuisInerte() {
    const I = this.inerte, f = this.fig; if (!I) return null; const a = I.allonge(), Q = new Float32Array(56 * 4), P = new Float32Array(56 * 3); I.pose(Q, P, 22, f.sq); const dos = a.face > 0, cap = Math.abs(a.debout) > 0.7 ? this.cap : a.capTete + (dos ? Math.PI : 0), s = Math.sin(f.cap), c = Math.cos(f.cap), dc = f.cap - cap;
    this.x = f.x + f.ech * (P[0] * c + P[2] * s); this.z = f.z + f.ech * (P[2] * c - P[0] * s); this.y = this.sol(this.x, this.z, f.y + 0.2); P[1] += (f.y - this.y) / f.ech; const qs = Math.sin(dc / 2), qc = Math.cos(dc / 2); for (let b = 0; b < 22; b++) { const k = b * 4, x = Q[k], y = Q[k + 1], z = Q[k + 2], w = Q[k + 3]; Q[k] = qc * x + qs * z; Q[k + 1] = qc * y + qs * w; Q[k + 2] = qc * z - qs * x; Q[k + 3] = qc * w - qs * y; }
    P[0] = P[2] = 0; this.leve0(); this.cap = f.cap = cap; f.statique = false; this.D.fill(0); this.bassin = 0; this.vy = 0; this.auSol = undefined; for (const p of this.P) { p.vu = p.pose = false; } this.e.reprend(Q, P, 22); this.synchro(); return this.capture(dos ? (Math.random() < 0.5 ? 'releve_dos' : 'releve_dos2') : 'releve_ventre', { demi: 0.17 });
  }
  /** écart image/jeu qui s'efface pendant une action */
  calme(dt) { const k = Math.exp((-LN / 0.12) * dt), D = this.D; D[0] *= k; D[1] *= k; D[2] *= k; }
  leve0() { if (!this.inerte) return; this.inerte = null; this.e.fige = null; }
  retire() { this.F.retire(this.fig); this.mort = true; }
}
/** distance parcourue en h secondes par un ressort de vitesse critique */
const trajet = (v, a, g, y, h, E) => { const j0 = v - g, j1 = a + j0 * y; return E * (-j1 / (y * y) + (-j0 - j1 * h) / y) + j1 / (y * y) + j0 / y + g * h; };
const longueurs = (sq) => { const r = sq.rp, d = (a, b) => Math.hypot(r[a * 3] - r[b * 3], r[a * 3 + 1] - r[b * 3 + 1], r[a * 3 + 2] - r[b * 3 + 2]); return d(10, 11) + d(11, 12); };
/** cap d'un pied, lu sur son axe transversal (stable même talon levé) */
function capPied(GQ, b, rq) { const [x, y, z, w] = redresse(GQ, b, rq); return Math.atan2(-2 * (x * z - w * y), 1 - 2 * (y * y + z * z)); }
/** tourne la rotation globale de l'os b autour d'un axe */
function pivote(GQ, b, nx, ny, nz, a) { const k = b * 4, s = Math.sin(a / 2), ax = nx * s, ay = ny * s, az = nz * s, aw = Math.cos(a / 2), x = GQ[k], y = GQ[k + 1], z = GQ[k + 2], w = GQ[k + 3]; GQ[k] = aw * x + ax * w + ay * z - az * y; GQ[k + 1] = aw * y - ax * z + ay * w + az * x; GQ[k + 2] = aw * z + ax * y - ay * x + az * w; GQ[k + 3] = aw * w - ax * x - ay * y - az * z; }
const BASSE_YEUX2 = { p: [-0.14, 0.10, 0.34], z: [0.16, 0.06, 0.98], y: [0.05, 0.99, 0], poids: 1, deux: true };
const BASSE_YEUX = { p: [-0.15, 0.09, 0.40], z: [0.10, 0.02, 0.99], y: [0, 0.99, 0], poids: 1 };          // par ses yeux, l'arme reste dans le bas de l'image
const GARDE = { d: [-0.10, 0.19, 0.25], g: [0.12, 0.17, 0.35], md: axes([0.12, 0.82, 0.55], [0.6, 0.25, -0.75]), mg: axes([-0.12, 0.80, 0.58], [0.6, -0.25, 0.75]) };
const GB = new Float32Array(16), QB = [0, 0, 0, 1], DEVANT = [0, 0, 1];
const REP = { t: 0, partie: null, cote: '', os: 0 };
const pos = (x, y, z, cap = 0) => new THREE.Matrix4().makeRotationY(cap).setPosition(x, y, z);
const ATTACHES = { oeil: { os: 5, m: pos(0, 0.075, 0.09) }, epaule: { os: 15, m: pos(0.04, 0, 0.07) }, holster: { os: 0, m: pos(-0.19, -0.05, 0.02).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)) }, ceinture: { os: 0, m: pos(0.06, 0.03, -0.14) }, dos: { os: 3, m: pos(0, 0.0, -0.17).multiply(new THREE.Matrix4().makeRotationZ(0.6)) } };
const tourne = (q, v) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
/** rotation d'un os par rapport au repos */
function redresse(GQ, b, rq) { const k = b * 4, ax = GQ[k], ay = GQ[k + 1], az = GQ[k + 2], aw = GQ[k + 3], bx = -rq[k], by = -rq[k + 1], bz = -rq[k + 2], bw = rq[k + 3]; return [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz]; }
/** repère orthonormé à partir de Z (canon) et d'un haut approché */
function repere(Z, Y) { let l = Math.hypot(Z[0], Z[1], Z[2]) || 1; const z = [Z[0] / l, Z[1] / l, Z[2] / l], x = [Y[1] * z[2] - Y[2] * z[1], Y[2] * z[0] - Y[0] * z[2], Y[0] * z[1] - Y[1] * z[0]]; l = Math.hypot(x[0], x[1], x[2]) || 1; x[0] /= l; x[1] /= l; x[2] /= l; return { X: x, Y: [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], Z: z }; }
const lie = (M, v) => [M.X[0] * v[0] + M.Y[0] * v[1] + M.Z[0] * v[2], M.X[1] * v[0] + M.Y[1] * v[1] + M.Z[1] * v[2], M.X[2] * v[0] + M.Y[2] * v[1] + M.Z[2] * v[2]];
/** demi-droite et capsule : distance d'entrée ou null */
function capsule(o, d, a, b, r, tm) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], L2 = ux * ux + uy * uy + uz * uz, wx = o.x - a[0], wy = o.y - a[1], wz = o.z - a[2]; let t = null;
  if (L2 > 1e-8) { const du = d.x * ux + d.y * uy + d.z * uz, wu = wx * ux + wy * uy + wz * uz, A = 1 - (du * du) / L2, B = wx * d.x + wy * d.y + wz * d.z - (wu * du) / L2, C = wx * wx + wy * wy + wz * wz - (wu * wu) / L2 - r * r, D = B * B - A * C; if (D >= 0 && A > 1e-9) { const q = (-B - Math.sqrt(D)) / A, h = (wu + q * du) / L2; if (h >= 0 && h <= 1 && q >= 0 && q < tm) t = q; } }
  for (const c of [a, b]) { const x = o.x - c[0], y = o.y - c[1], z = o.z - c[2], B = x * d.x + y * d.y + z * d.z, C = x * x + y * y + z * z - r * r, D = B * B - C; if (D >= 0) { const q = -B - Math.sqrt(D); if (q >= 0 && q < tm && (t === null || q < t)) t = q; } } return t;
}
export { V as _V, D1 as _D };
