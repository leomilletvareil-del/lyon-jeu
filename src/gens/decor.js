// Ce qui entoure un corps : appuis en hauteur (sol, véhicules, toits bas, mobilier), murs avec leur hauteur, obstacle devant soi, eau.
// La collision ordinaire du jeu (jeu.collision) est en plan ; celle-ci sert dès que le corps quitte le sol, grimpe ou tombe.
const borne = (x, a, b) => (x < a ? a : x > b ? b : x), PAS = 0.07;
/** hauteur du dessus d'un véhicule au-dessus de ses roues ; u : -1 arrière .. 1 avant */
export function dessus(v, u) { const H = v.h || 1.45; if (v.L < 2.6) return 9; if (H > 1.75) return H; return u > 0.44 ? H * 0.64 : u > 0.18 ? H * (0.64 + (0.36 * (0.44 - u)) / 0.26) : u > -0.58 ? H : u > -0.76 ? H * (0.72 + (0.28 * (u + 0.76)) / 0.18) : H * 0.70; }
export class Decor {
  constructor(jeu, W) { this.jeu = jeu; this.W = W; this.tv = []; this.sur = null; this.R = { d: 0, haut: 0, ep: 0, apres: 0, cap: 0, sur: null, libre: true }; }
  get salle() { return this.W.salle || null; }
  /** sol seul */
  sol(x, z, y) { const W = this.W; return (W.h ? W.h(x, z, y) : W.hAt(x, z, y)) || 0; }
  vehicules(x, z, r) { const V = this.jeu?.vehicules; this.tv.length = 0; return V?.pres ? V.pres(x, z, r, null, this.tv) : this.tv; }
  /** murets, parapets, garde-corps donnés par l'équipe RUES (M.sol.murets), relus tous les 8 m */
  murets(x, z) { const f = this.jeu?.M?.sol?.murets; if (!f) return VIDES; if (!this.lm || Math.hypot(x - this.mx, z - this.mz) > 8) { this.mx = x; this.mz = z; try { this.lm = this.jeu.M.sol.murets(x, z, 14) || []; } catch (e) { console.warn('[gens] murets', e.message); this.lm = []; } } return this.lm; }
  /** échelle à portée : celles de l'équipe RUES (M.sol.echelles) et celles posées par les autres dans jeu.echelles ; { x, z, cap (vers le mur), y0, y1 } */
  echelle(x, z, y, r = 1.0) { const f = this.jeu?.M?.sol?.echelles, L = []; if (f) { if (!this.le || Math.hypot(x - this.ex, z - this.ez) > 8) { this.ex = x; this.ez = z; try { this.le = f.call(this.jeu.M.sol, x, z, 14) || []; } catch { this.le = []; } } L.push(...this.le); } if (this.jeu?.echelles) L.push(...this.jeu.echelles); let b = null, m = r; for (const e of L) { const d = Math.hypot(e.x - Math.sin(e.cap) * 0.45 - x, e.z - Math.cos(e.cap) * 0.45 - z); if (d < m && y > e.y0 - 1.2 && y < e.y1 + 0.6) { m = d; b = e; } } return b; }
  eau(x, z, y) { const W = this.W; return !!W.surEau && !W.salle && W.surEau(x, z) && this.sol(x, z, y) < W.YEAU + 0.4; }
  /** Plus haut appui dont le dessus est sous y + marge. this.sur : ce qui porte (null : le sol). */
  appui(x, z, y, marge = 0.45) {
    let h = this.sol(x, z, y); this.sur = null; if (this.W.salle) return h; const lim = y + marge, W = this.W;
    for (const v of this.vehicules(x, z, 5)) { const s = Math.sin(v.cap), c = Math.cos(v.cap), dx = x - v.x, dz = z - v.z, u = dx * s + dz * c, w = dx * c - dz * s; if (Math.abs(u) > v.L / 2 || Math.abs(w) > v.l / 2) continue; const t = (v.y || 0) + dessus(v, u / (v.L / 2)); if (t > h && t <= lim) { h = t; this.sur = v; } }
    for (const [ax, az, bx, bz, t, ep] of this.murets(x, z)) { if (t <= h || t > lim) continue; const ex = bx - ax, ez = bz - az, u = borne(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1); if (Math.hypot(x - ax - ex * u, z - az - ez * u) <= (ep || 0.1) / 2 + 0.02) { h = t; this.sur = MURET; } }
    const B = W.batimentA?.(x, z); if (B) { const t = B.y0 + B.h; if (t > h && t <= lim) { h = t; this.sur = B; } }
    if (W.obstacles?.n) W.obstacles.autour(x, z, 0.9, (id) => { const q = W.poteaux[W.obstacles.meta[id]]; if (!q || q.tombe || !(q.h < 3) || q.r < 0.14 || Math.hypot(x - q.x, z - q.z) > q.r + 0.1) return; if (q.y == null) q.y = W.hAt(q.x, q.z); const t = q.y + q.h; if (t > h && t <= lim) { h = t; this.sur = q; } }); return h;
  }
  /** Dessus de ce qui barre la route en ce point (sol compris), sans limite de hauteur. */
  crete(x, z, y) { return this.appui(x, z, y, 60); }
  /** Déplace p { x, y, z } de (dx, dz) en tenant compte des hauteurs. vol : en l'air (rien ne remonte p) ; bord : dénivelé vers le bas accepté. p.mur : arrêté. */
  bouge(p, dx, dz, r = 0.3, { vol = false, bord = 99, eau = true } = {}) {
    const W = this.W, passe = vol ? 0.30 : 0.42, M = W.murs || SANS, S = M.s, Y = W.murY, L = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(L / 0.18)); p.mur = false;
    const contre = (ax, az, bx, bz, ray) => { const ex = bx - ax, ez = bz - az, t = borne(((p.x - ax) * ex + (p.z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1), nx = p.x - ax - ex * t, nz = p.z - az - ez * t, d = Math.hypot(nx, nz); if (d < ray && d > 1e-5) { p.x += (nx / d) * (ray - d); p.z += (nz / d) * (ray - d); p.mur = true; } };
    for (let k = 0; k < n; k++) {
      const ox = p.x, oz = p.z; p.x += dx / n; p.z += dz / n;
      for (let i = 0; i < 2; i++) M.autour(p.x, p.z, r, (id) => { if (Y && (Y[id * 2 + 1] <= p.y + passe || Y[id * 2] > p.y + 1.7)) return; contre(S[id * 4], S[id * 4 + 1], S[id * 4 + 2], S[id * 4 + 3], r); });
      for (const [ax, az, bx, bz, t, ep] of this.murets(p.x, p.z)) if (t > p.y + passe && t < p.y + 4) contre(ax, az, bx, bz, r + (ep || 0.1) / 2);
      if (W.obstacles?.n) W.obstacles.autour(p.x, p.z, r + 0.5, (id) => { const q = W.poteaux[W.obstacles.meta[id]]; if (!q || q.tombe) return; if (q.y == null) q.y = W.hAt(q.x, q.z); if (q.y + (q.h ?? 4) <= p.y + passe) return; contre(q.x, q.z, q.x, q.z, r + q.r); });
      for (const v of this.vehicules(p.x, p.z, 8)) {
        if (Math.abs((v.y || 0) - p.y) > 2.6) continue; const f0 = Math.sin(v.cap), f1 = Math.cos(v.cap), ax = p.x - v.x, az = p.z - v.z, u = ax * f0 + az * f1, w = ax * f1 - az * f0, hu = v.L / 2 + r, hw = v.l / 2 + r; if (Math.abs(u) >= hu || Math.abs(w) >= hw) continue; if ((v.y || 0) + dessus(v, borne(u / (v.L / 2), -1, 1)) <= p.y + passe) continue;
        const eu = hu - Math.abs(u), ew = hw - Math.abs(w), s = Math.sign(eu < ew ? u : w) || 1; if (eu < ew) { p.x += f0 * eu * s; p.z += f1 * eu * s; } else { p.x += f1 * ew * s; p.z -= f0 * ew * s; } p.mur = true;
      }
      const h = this.appui(p.x, p.z, p.y, passe), g = this.sol(p.x, p.z, p.y), dh = Math.max(h, g) - p.y, pas = Math.hypot(p.x - ox, p.z - oz), trop = W.dedans && !W.dedans(p.x, p.z, 2);
      if ((dh > passe && (vol || dh > pas * 1.6)) || (!vol && dh < -bord && -dh > pas * 2) || (!eau && this.eau(p.x, p.z, p.y)) || trop) { // paroi du terrain, bord du vide : on glisse le long
        const e = 0.35, gx = this.sol(p.x + e, p.z, p.y) - this.sol(p.x - e, p.z, p.y), gz = this.sol(p.x, p.z + e, p.y) - this.sol(p.x, p.z - e, p.y), G = Math.hypot(gx, gz) || 1, mx = p.x - ox, mz = p.z - oz, q = (mx * gx + mz * gz) / (G * G), nx = ox + mx - gx * q, nz = oz + mz - gz * q, h2 = this.appui(nx, nz, p.y, passe) - p.y;
        if (!trop && h2 < passe && (vol || h2 > -Math.min(bord, 0.9)) && (eau || !this.eau(nx, nz, p.y))) { p.x = nx; p.z = nz; } else { p.x = ox; p.z = oz; } p.mur = true;
      }
      if (!vol) p.y += borne(this.appui(p.x, p.z, p.y, passe) - p.y, -0.5, 0.35);
    } return p;
  }
  /** Obstacle devant soi (direction s, c) à moins de `portee` : { d : distance du corps au bord, haut : dessus au-dessus de y, ep : épaisseur, apres : sol derrière / y, cap : direction qui lui fait face, sur }. null si la voie est libre. */
  devant(x, z, y, s, c, portee = 1.2, mini = 0.45) {
    if (this.salle) return null; const R = this.R; let d0 = -1, haut = 0, fin = -1, sur = null, prec = this.crete(x, z, y);
    for (let d = 0.12; d < portee + 1.9; d += PAS) {
      const h = this.crete(x + s * d, z + c * d, y) - y; if (d0 < 0) { if (d > portee) return null; if (h > mini && h - (prec - y) > 0.3) { d0 = d; haut = h; sur = this.sur; } prec = h + y; }
      else if (h > haut + 0.35 && d < d0 + 0.5) { haut = h; sur = this.sur; } else if (h < haut - 0.32) { fin = d; R.apres = h; break; } else if (h > haut) haut = h;
    }
    if (d0 < 0) return null; const l = (o) => { for (let d = 0.12; d < d0 + 0.9; d += PAS) if (this.crete(x + s * d + c * o, z + c * d - s * o, y) - y > Math.max(mini, haut - 0.35)) return d; return -1; }, a = l(-0.2), b = l(0.2); // bord vu un peu à droite et un peu à gauche : donne l'orientation
    R.d = d0; R.haut = haut; R.sur = sur; R.ep = fin < 0 ? 9 : fin - d0; if (fin < 0) R.apres = haut; R.cap = Math.atan2(s, c) + (a > 0 && b > 0 && Math.abs(a - b) < 0.42 ? Math.atan2(a - b, 0.4) : 0); return R;
  }
}
const VIDES = [], MURET = { muret: true }, SANS = { s: [], autour() {} }, FAITS = new WeakMap(); /** un seul Decor par monde */
export const decorDe = (ctx) => { const W = ctx.monde; let d = FAITS.get(W); if (!d) FAITS.set(W, (d = new Decor(ctx.jeu, W))); if (!d.jeu && ctx.jeu) d.jeu = ctx.jeu; return d; };
