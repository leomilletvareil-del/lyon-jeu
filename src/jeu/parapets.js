// Murets, parapets de quai, garde-corps et clôtures du vrai sol (jeu.M.sol.murets, équipe RUES), rangés autour du joueur dans W.murs avec leur hauteur.
// Voitures, marcheurs, balles et abris les voient (ils lisent W.murY) ; les regards à plat (W.murs.rayon : police, foule, caméra) passent au-dessus.
const PORTEE = 70, HAUT = 0.3, LOT = 40, ROULE = (e) => e.t <= 6 && !e.tunnel;
export class Parapets {
  constructor(jeu) { this.jeu = jeu; this.m = new Map(); this.vus = new Set(); this.x = this.z = 1e9; this.t = 0; this.force = 0; this.file = []; }
  maj(dt) {
    if (this.file.length) { for (let i = 0; i < LOT && this.file.length; i++) { const e = this.file.pop(); if (this.m.get(e) === 0) this.m.set(e, this.pose(e)); } return; }
    if ((this.t -= dt) > 0) return; this.t = 0.5; const { J, W, M } = this.jeu, S = M.sol; if (!S?.murets || W.salle || !W.monteMuret) return;
    if (Math.hypot(J.x - this.x, J.z - this.z) < 12 && (this.force -= 0.5) > 0) return; this.x = J.x; this.z = J.z; this.force = 3;
    const vus = this.vus; vus.clear(); for (const e of S.murets(J.x, J.z, PORTEE)) { vus.add(e); if (!this.m.has(e)) { this.m.set(e, 0); this.file.push(e); } }
    for (const [e, ids] of this.m) if (!vus.has(e)) { if (ids) W.murs.libere(ids); this.m.delete(e); }
  }
  /** un muret qui ne dépasse pas d'un trottoir ne gêne personne */
  pose(e) {
    const W = this.jeu.W, [x0, z0, x1, z1, haut] = e, L = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / L, nz = (x1 - x0) / L, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; let sol = -1e9;
    for (const k of [0.6, -0.6]) { const h = W.h(mx + nx * k, mz + nz * k, haut); if (h <= haut + 0.2 && h > sol) sol = h; } if (sol < -1e8) sol = haut - 1; if (haut - sol < HAUT) return null;
    /* relevé en travers d'une chaussée : aucune rue n'est barrée */ for (const u of [0.5, 0.05, 0.95]) { const x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u, q = W.reseau.proche(x, z, 7, ROULE); if (q && q.d < q.e.width / 2 - 0.7 && Math.abs(W.h(x, z, sol + 0.4) - sol) < 1.2) return null; }
    return W.monteMuret(x0, z0, x1, z1, Math.max(sol, haut - 3) - 0.8, haut);
  }
}
