// Pieds d'un passant : de près, le pied posé reste exactement où il s'est posé (virages, ralentissements, marches), par une cinématique inverse légère (≈ 6 µs par personne).
import { JAMBE_G, JAMBE_D } from './anim.js';
const borne = (x, a, b) => (x < a ? a : x > b ? b : x), pied = () => ({ pose: false, x: 0, z: 0, ox: 0, oz: 0, h: 0 });
export class Pas {
  constructor(p, ctx) {
    this.p = p; this.k = 0; this.t = 0; this.bas = 0; const W = ctx.monde; this.sol = W.h ? (x, z, y) => W.h(x, z, y) : (x, z) => W.hAt(x, z) || 0;
    this.P = [pied(), pied()]; const m = { decal: 0, dx: 0, dz: 0, pole: 'garde', suit: false, doux: 0.02 }; this.membres = [{ ...JAMBE_G, ...m }, { ...JAMBE_D, ...m }]; this.ik = { membres: this.membres, milieu: (GQ, GP) => this.cale(GP) };
  }
  /** appelé pendant le calcul de la pose, avant les jambes */
  cale(GP) {
    const p = this.p, f = p.f, dt = borne(p.tt - this.t, 0, 0.1), e = f.ech, s = Math.sin(f.cap), c = Math.cos(f.cap), bas = (f.etat.a?.orteil || 0.02) + 0.020, k = this.k; this.t = p.tt; let mi = 0;
    for (let j = 0; j < 2; j++) {
      const m = this.membres[j], q = this.P[j], b = j ? 63 : 39, tx = GP[b], ty = GP[b + 1], tz = GP[b + 2], X = f.x + (tx * c + tz * s) * e, Z = f.z + (tz * c - tx * s) * e;
      if (ty < bas) { if (!q.pose) { q.pose = true; q.x = X + q.ox; q.z = Z + q.oz; } let ox = q.x - X, oz = q.z - Z; const d = Math.hypot(ox, oz); if (d > 0.14) { const r = 0.14 / d; ox *= r; oz *= r; q.x = X + ox; q.z = Z + oz; } q.ox = ox; q.oz = oz; } else { q.pose = false; const a = Math.exp(-dt * 11); q.ox *= a; q.oz *= a; }
      const g = borne(this.sol(X + q.ox, Z + q.oz, p.y + 0.1) - p.y, -0.32, 0.32); q.h += (g - q.h) * Math.min(1, dt * (q.pose ? 24 : 13)); mi = Math.min(mi, q.h); m.dx = (q.ox * c - q.oz * s) / e * k; m.dz = (q.ox * s + q.oz * c) / e * k; m.decal = (q.h - this.bas) / e * k;
    }
    this.but = mi * 0.7; this.bas += (this.but - this.bas) * Math.min(1, dt * 9); // le bassin descend un peu quand un pied cherche la marche d'en dessous
  }
}
