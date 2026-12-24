// Tunnels et trémies : altitude de leur chaussée (public/ville/relief/tunnels.json, équipe LASER). Près du joueur, le sol dessiné fait foi (M.sol.hauteur) ;
// au loin, la circulation roule sur ces axes. On n'est dedans que si l'on y est entré : sous le toit et à moins d'une demi-largeur de l'axe.
const C = 16, cle = (i, j) => (i + 4000) * 8192 + j + 4000;
export class Souterrains {
  constructor() { this.m = new Map(); this.n = 0; }
  charge(d) {
    for (const t of d?.tunnels || []) {
      if (t.genre !== 'route' && t.genre !== 'doux') continue; const demi = t.largeur / 2 + 0.6, A = t.axe;
      for (let k = 0; k + 1 < A.length; k++) {
        const [x0, z0, y0] = A[k], [x1, z1, y1] = A[k + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.05) continue; const s = [x0, z0, (x1 - x0) / L, (z1 - z0) / L, L, y0, (y1 - y0) / L, demi, t.hauteur || 4.3], vus = new Set(); this.n++;
        for (let u = -demi; u <= L + demi; u += 5) for (const v of [-demi, 0, demi]) vus.add(cle(Math.floor((x0 + s[2] * u - s[3] * v) / C), Math.floor((z0 + s[3] * u + s[2] * v) / C))); for (const q of vus) { const l = this.m.get(q); if (l) l.push(s); else this.m.set(q, [s]); }
      }
    } return this;
  }
  /** chaussée du tunnel sous (x, z) quand on est dedans à la hauteur y (sans y : la plus proche de l'axe) ; null ailleurs */
  sol(x, z, y) {
    const l = this.m.get(cle(Math.floor(x / C), Math.floor(z / C))); if (!l) return null; let b = null, bd = 1e9;
    for (let i = 0; i < l.length; i++) { const s = l[i], dx = x - s[0], dz = z - s[1], u = dx * s[2] + dz * s[3]; if (u < -0.8 || u > s[4] + 0.8) continue; const v = Math.abs(dz * s[2] - dx * s[3]); if (v > s[7]) continue; const h = s[5] + s[6] * Math.max(0, Math.min(s[4], u)); if (y !== undefined && (y < h - 2 || y > h + s[8] - 1.2)) continue; const d = y === undefined ? v : Math.abs(h - y); if (d < bd) { bd = d; b = h; } }
    return b;
  }
}
