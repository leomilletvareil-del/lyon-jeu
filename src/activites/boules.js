// Physique des boules : vol, rebond sur le gravier, roulement, effet rétro, carreaux et mauvaises donnes. Aucun dessin ici : sert au jeu, aux adversaires (qui essaient leurs coups avant de jouer) et aux essais sous Node.
// Repère du terrain : u le long du jeu (vers le fond), w de côté (à droite), h la hauteur au-dessus du sol plan. Unités : mètres, secondes, kilos.
const G = 9.81; export const PAS = 1 / 240;                          // même pas de temps pour prévoir et pour jouer
export const BOULE = { r: 0.0375, m: 0.7, I: 0.55 }, BUT = { r: 0.015, m: 0.014, I: 0.4 };       // I : moment d'inertie rapporté à m r² (une boule est creuse)
/** sols : rebond, frottement, résistance au roulement, relief du grain (m) et sa taille (m), écart au rebond (rad) */
export const SOLS = {
  gravier: { rebond: 0.24, mu: 0.62, roule: 0.088, grain: 0.0017, taille: 0.34, ecart: 0.014 }, stabilise: { rebond: 0.33, mu: 0.55, roule: 0.062, grain: 0.0012, taille: 0.5, ecart: 0.010 },
  gore: { rebond: 0.29, mu: 0.58, roule: 0.072, grain: 0.0014, taille: 0.42, ecart: 0.012 }, bitume: { rebond: 0.46, mu: 0.48, roule: 0.034, grain: 0.0007, taille: 0.7, ecart: 0.006 },
};
/** relief du grain : bruit lisse, toujours le même pour une même graine */
function bruit(graine) { const h = (i, j) => { let n = Math.imul(i * 374761393 + j * 668265263 + graine * 69069, 1274126177); n ^= n >>> 13; n = Math.imul(n, 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967295 - 0.5; }, s = (t) => t * t * (3 - 2 * t); return (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = s(x - i), b = s(y - j), p = h(i, j) + (h(i + 1, j) - h(i, j)) * a, q = h(i, j + 1) + (h(i + 1, j + 1) - h(i, j + 1)) * a; return p + (q - p) * b; }; }

export class Terrain {
  /** o : { sol, penteU, penteW, L, l, graine, bord } ; bord : au-delà de L et l, plus cette marge, une boule est morte */
  constructor({ sol = 'gravier', penteU = 0, penteW = 0, L = 18, l = 4, graine = 1, bord = 0.5, libre = false } = {}) { this.s = SOLS[sol] || SOLS.gravier; this.pu = penteU; this.pw = penteW; this.L = L; this.l = l; this.b = bruit(graine); this.b2 = bruit(graine + 77); this.bord = bord; this.libre = libre; }
  h(u, w) { const s = this.s; return this.pu * u + this.pw * w + (this.lisse ? 0 : this.b(u / s.taille, w / s.taille) * s.grain * 2 + this.b2(u / (s.taille * 4.3), w / (s.taille * 4.3)) * s.grain * 5); }
  /** le même terrain sans son grain : ce qu'un joueur peut prévoir */
  get plan() { if (!this.p_) { this.p_ = Object.create(this); this.p_.lisse = true; } return this.p_; }
  dedans(u, w) { return this.libre || (u > -this.bord && u < this.L + this.bord && Math.abs(w) < this.l / 2 + this.bord); }
}
export const neuve = (g = BOULE, o = {}) => ({ u: 0, w: 0, h: g.r, vu: 0, vw: 0, vh: 0, ou: 0, ow: 0, oh: 0, r: g.r, m: g.m, I: g.I * g.m * g.r * g.r, repos: true, morte: false, air: false, bonds: 0, ...o });
export const copie = (b) => ({ ...b });

/** avance toutes les boules de dt ; quand(genre, force, a, b) : 'sol', 'boule' ; sur : tirage du hasard (null : sol parfait, pour prévoir) */
export function pas(L, T, dt, quand = null, hasard = null) {
  const s = T.s, e = 0.006;
  for (const b of L) {
    if (b.repos || b.morte) continue; b.vh -= G * dt; b.u += b.vu * dt; b.w += b.vw * dt; b.h += b.vh * dt; let sol = T.h(b.u, b.w), d = b.h - b.r - sol; if (d > 0) { b.air = d > 0.004; continue; }
    const recul = b.air && b.vh < -0.45 ? Math.min(dt, -d / -b.vh) : 0; if (recul) { b.u -= b.vu * recul; b.w -= b.vw * recul; b.h -= b.vh * recul; sol = T.h(b.u, b.w); } // instant exact du contact
    // normale au sol
    let nu = -(T.h(b.u + e, b.w) - T.h(b.u - e, b.w)) / (2 * e), nw = -(T.h(b.u, b.w + e) - T.h(b.u, b.w - e)) / (2 * e), nh = 1; const l = Math.hypot(nu, nw, 1); nu /= l; nw /= l; nh /= l; let vn = b.vu * nu + b.vw * nw + b.vh * nh, jn = 0;
    if (vn < 0) {
      const choc = vn < -0.45, k = choc ? s.rebond * (1 - Math.min(0.45, -vn * 0.035)) : 0; if (choc) { b.bonds++; if (hasard) { const g = s.ecart * Math.min(1.6, -vn / 3); nu += (hasard() - 0.5) * 2 * g; nw += (hasard() - 0.5) * 2 * g; const q = Math.hypot(nu, nw, nh); nu /= q; nw /= q; nh /= q; vn = b.vu * nu + b.vw * nw + b.vh * nh; } quand?.('sol', -vn, b); }
      jn = -(1 + k) * vn * b.m; b.vu -= (1 + k) * vn * nu; b.vw -= (1 + k) * vn * nw; b.vh -= (1 + k) * vn * nh;
      // glissement au point de contact : freine ou lance la rotation (effet rétro)
      const ru = -nu * b.r, rw = -nw * b.r, rh = -nh * b.r; let cu = b.vu + (b.ow * rh - b.oh * rw), cw = b.vw + (b.oh * ru - b.ou * rh), ch = b.vh + (b.ou * rw - b.ow * ru); const cn = cu * nu + cw * nw + ch * nh; cu -= cn * nu; cw -= cn * nw; ch -= cn * nh; const c = Math.hypot(cu, cw, ch);
      if (c > 1e-5) { const me = 1 / (1 / b.m + (b.r * b.r) / b.I), jt = Math.min(s.mu * jn, c * me), fu = (-cu / c) * jt, fw = (-cw / c) * jt, fh = (-ch / c) * jt; b.vu += fu / b.m; b.vw += fw / b.m; b.vh += fh / b.m; b.ou += (rw * fh - rh * fw) / b.I; b.ow += (rh * fu - ru * fh) / b.I; b.oh += (ru * fw - rw * fu) / b.I; }
    }
    b.air = false; if (recul) { b.u += b.vu * recul; b.w += b.vw * recul; b.h = Math.max(T.h(b.u, b.w) + b.r, sol + b.r + b.vh * recul); b.air = b.vh > 0.1; if (!T.dedans(b.u, b.w)) { b.morte = true; b.repos = true; } continue; } b.h = sol + b.r; const v = Math.hypot(b.vu, b.vw), f = s.roule * (b.r < 0.02 ? 1.5 : 1) * G * dt; if (v > f) { const k = 1 - f / v; b.vu *= k; b.vw *= k; b.ou *= k; b.ow *= k; b.oh *= 1 - dt * 3; } else { const pente = Math.hypot(nu, nw) * G; if (pente < s.roule * G * 1.35) { b.vu = b.vw = b.vh = b.ou = b.ow = b.oh = 0; b.repos = true; } }
    if (!T.dedans(b.u, b.w)) { b.morte = true; b.repos = true; }
  }
  // boules entre elles : acier contre acier, le bois du but est léger
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j]; if ((a.repos && b.repos) || a.morte || b.morte) continue; const R = a.r + b.r, au = b.vu - a.vu, aw = b.vw - a.vw, ah = b.vh - a.vh, V = Math.hypot(au, aw, ah), M = R + V * dt; let du = b.u - a.u, dw = b.w - a.w, dh = b.h - a.h; if (Math.abs(du) > M || Math.abs(dw) > M || Math.abs(dh) > M) continue;
    // premier instant du contact pendant ce pas (une boule tirée avance de quatre centimètres d'un pas à l'autre)
    const pu = du - au * dt, pw = dw - aw * dt, ph = dh - ah * dt, A = V * V, B = pu * au + pw * aw + ph * ah, C = pu * pu + pw * pw + ph * ph - R * R; let t0 = dt; if (C > 0) { if (B >= 0 || A < 1e-9) continue; const D = B * B - A * C; if (D < 0) continue; t0 = (-B - Math.sqrt(D)) / A; if (t0 > dt) continue; } const re = dt - t0; if (re > 0) { a.u -= a.vu * re; a.w -= a.vw * re; a.h -= a.vh * re; b.u -= b.vu * re; b.w -= b.vw * re; b.h -= b.vh * re; du = b.u - a.u; dw = b.w - a.w; dh = b.h - a.h; }
    const d = Math.hypot(du, dw, dh) || 1e-6, nu = du / d, nw = dw / d, nh = dh / d, x = Math.max(0, R - d), ma = b.m / (a.m + b.m), mb = 1 - ma; a.u -= nu * x * ma; a.w -= nw * x * ma; a.h -= nh * x * ma; b.u += nu * x * mb; b.w += nw * x * mb; b.h += nh * x * mb;
    const vn = (b.vu - a.vu) * nu + (b.vw - a.vw) * nw + (b.vh - a.vh) * nh; if (vn >= 0) { if (x > 1e-4) a.repos = b.repos = false; continue; } const k = a.m > 0.1 && b.m > 0.1 ? 0.64 : 0.5, J = (-(1 + k) * vn) / (1 / a.m + 1 / b.m); a.vu -= (J * nu) / a.m; a.vw -= (J * nw) / a.m; a.vh -= (J * nh) / a.m; b.vu += (J * nu) / b.m; b.vw += (J * nw) / b.m; b.vh += (J * nh) / b.m; if (re > 0) { a.u += a.vu * re; a.w += a.vw * re; a.h += a.vh * re; b.u += b.vu * re; b.w += b.vw * re; b.h += b.vh * re; } a.repos = b.repos = false; if (a.vh > 0.05) a.air = true; if (b.vh > 0.05) b.air = true; quand?.('boule', -vn, a, b);
  }
}
export const bouge = (L) => L.some((b) => !b.repos && !b.morte);

/** façons de jouer : angle de départ (rad), effet rétro (tours par seconde), nom */
export const FACONS = [{ nom: 'Rouler', angle: 0.16, retro: 1.5 }, { nom: 'Demi-portée', angle: 0.66, retro: 5 }, { nom: 'Portée', angle: 1.02, retro: 8 }, { nom: 'Tirer', angle: 0.56, retro: 4 }];
/** vitesse de départ pour retomber à la distance D (sol plan), lâchée à la hauteur H */
export function vitesse(D, angle, H, pente = 0) { const c = Math.cos(angle), t = Math.tan(angle), q = H + D * t - pente * D; return q <= 0.01 ? 14 : Math.sqrt((G * D * D) / (2 * c * c * q)); }
/** lance une boule : de {u, w, h}, direction (rad, 0 = tout droit, positif à droite), vitesse v, façon */
export function lance(b, de, dir, v, F) { const c = Math.cos(F.angle), s = Math.sin(F.angle), cu = Math.cos(dir), cw = Math.sin(dir); b.u = de.u; b.w = de.w; b.h = de.h; b.vu = v * c * cu; b.vw = v * c * cw; b.vh = v * s; /* rétro : l'axe est de côté, le dessus de la boule tourne vers le lanceur */ const o = F.retro * 2 * Math.PI; b.ou = o * cw; b.ow = -o * cu; b.oh = 0; b.repos = false; b.morte = false; b.bonds = 0; b.air = true; return b; }
/** joue un coup jusqu'au bout sans rien montrer ; rend les boules arrivées ; trace : points de la boule lancée */
export function prevoit(L, b, T, de, dir, v, F, { trace = null, max = 7, dt = PAS } = {}) { T = T.plan; const M = L.map(copie), q = copie(b); lance(q, de, dir, v, F); M.push(q); let n = 0; for (let t = 0; t < max; t += dt) { pas(M, T, dt); if (trace && n++ % 6 === 0) trace.push(q.u, q.w, q.h, q.air ? 1 : 0); if (!bouge(M)) break; } return M; }

/** classement d'une mène : distances au but, qui tient, combien de points */
export function compte(boules, but) { const d = (b) => Math.max(0, Math.hypot(b.u - but.u, b.w - but.w) - b.r - but.r), V = boules.filter((b) => !b.morte && b.jouee).map((b) => ({ b, d: d(b), eq: b.eq })).sort((x, y) => x.d - y.d); if (!V.length) return { eq: null, points: 0, rang: V }; const eq = V[0].eq; let n = 0; while (n < V.length && V[n].eq === eq) n++; return { eq, points: n, rang: V }; }
