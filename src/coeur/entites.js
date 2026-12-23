// Registre de tout ce qui se vise, se touche, se blesse : passants, acteurs, policiers, joueur, véhicules, objets.
// Une entité est un objet vivant de son équipe ; elle garde ses champs à jour, le registre les lit.
//   { genre: 'passant'|'acteur'|'police'|'joueur'|'vehicule'|'objet', camp: 'civil'|'joueur'|'police'|<clan>,
//     x, y, z (pieds ou sol), cap, r (rayon au sol), h (hauteur), vx, vz,
//     vie, vieMax, gilet?, mort: bool, invincible?: bool,
//     L?, l? (véhicule ou objet allongé : longueur et largeur, avant = +z local),
//     parties?(o, d, tmax) -> { t, partie } | null    test fin facultatif (tête, pneu, vitre…),
//     touche?(coup) -> bool    réaction ; renvoie true si l'équipe gère elle-même la vie }
// Un coup : { degats, type: 'balle'|'lame'|'poing'|'objet'|'explosion'|'feu'|'choc'|'chute'|'noyade'|'impulsion', de, arme, partie, x, y, z, dx, dy, dz, force }
const CASE = 16;
/** retire e d'une liste sans la décaler */
const vide = (l, e) => { const i = l.indexOf(e); if (i >= 0) { l[i] = l[l.length - 1]; l.pop(); } };
export class Entites {
  constructor(bus) { this.bus = bus; this.tout = new Set(); this.l = []; this.grille = new Map(); this.n = 0; this.tour = 0; }
  ajoute(e) { e.id ??= 'e' + ++this.n; if (!this.tout.has(e)) { this.tout.add(e); this.l.push(e); } return e; }
  retire(e) { if (!this.tout.delete(e)) return; vide(this.l, e); if (e.case_) { vide(e.case_, e); e.case_ = null; } }
  /** une fois par image, avant les tirs : ne range de nouveau que ce qui a changé de case ; ce qui est posé (véhicule garé, objet) n'est revu qu'une image sur huit */
  maj() {
    const g = this.grille, T = this.l, tour = (this.tour = (this.tour + 1) & 7);
    for (let i = 0; i < T.length; i++) { const e = T[i]; if (e.case_ && e.pose_ && ((i + tour) & 7)) continue; const k = Math.floor(e.x / CASE) * 65536 + Math.floor(e.z / CASE); if (k === e.k_) continue; if (e.case_) vide(e.case_, e); let l = g.get(k); if (!l) g.set(k, (l = [])); l.push(e); e.case_ = l; e.k_ = k; }
  }
  /** entités à moins de r mètres (plan), filtre facultatif */
  pres(x, z, r, si = null, out = []) {
    const a = Math.floor((x - r - 6) / CASE), b = Math.floor((x + r + 6) / CASE), c = Math.floor((z - r - 6) / CASE), d = Math.floor((z + r + 6) / CASE);
    for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const l = this.grille.get(i * 65536 + j); if (l) for (let q = 0; q < l.length; q++) { const e = l[q], dx = e.x - x, dz = e.z - z, R = r + (e.r || 0.4); if (dx * dx + dz * dz <= R * R && (!si || si(e))) out.push(e); } }
    return out;
  }
  /** premier touché par une demi-droite : { e, t, partie, x, y, z, detail } ou null ; detail = réponse complète de e.parties (vitre, ce qui est derrière…). o et d : {x,y,z}, d de longueur 1 */
  rayon(o, d, portee, { sauf = null, si = null } = {}) {
    let best = null, tm = portee; const vus = new Set(), lh = Math.hypot(d.x, d.z) || 1e-6, n = Math.ceil((portee * lh) / (CASE * 0.5)) + 1;
    for (let k = 0; k <= n; k++) {
      const s = Math.min(portee, (k * CASE * 0.5) / lh); if (s > tm + CASE) break; const i = Math.floor((o.x + d.x * s) / CASE), j = Math.floor((o.z + d.z * s) / CASE);
      for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const l = this.grille.get((i + u) * 65536 + j + v); if (l) for (const e of l) { if (vus.has(e)) continue; vus.add(e); if (e === sauf || (Array.isArray(sauf) && sauf.includes(e)) || (si && !si(e))) continue; const q = e.parties ? e.parties(o, d, tm) : e.L ? boite(e, o, d, tm) : capsule(e, o, d, tm); if (q && q.t < tm && q.t >= 0) { tm = q.t; best = { e, t: q.t, partie: q.partie || null, detail: q }; } } }
    }
    if (best) { best.x = o.x + d.x * tm; best.y = o.y + d.y * tm; best.z = o.z + d.z * tm; } return best;
  }
  /** seule porte d'entrée des dégâts : armes, chocs, explosions, chutes. Émet « degats » puis « mort ». */
  frappe(e, coup) {
    if (e.mort || e.invincible || e.increvable) return false; coup.cible = e; this.bus.emet('coup', coup); if (coup.annule) return false;
    let d = coup.degats; if (e.gilet > 0 && (coup.type === 'balle' || coup.type === 'explosion') && coup.partie !== 'tete') { const a = Math.min(e.gilet, d * 0.7); e.gilet -= a; d -= a; } coup.degats = d;
    const gere = e.touche?.(coup); if (!gere) e.vie = Math.max(0, (e.vie ?? 100) - d); this.bus.emet('degats', coup);
    if (e.vie <= 0 && !e.mort) { e.mort = true; this.bus.emet('mort', { cible: e, de: coup.de, coup }); } return true;
  }
}
/** personne debout : jambes, torse, tête */
function capsule(e, o, d, tm) {
  const h = e.h || 1.75, r = e.r || 0.3, ax = o.x - e.x, az = o.z - e.z, A = d.x * d.x + d.z * d.z; if (A < 1e-9) return null; const B = ax * d.x + az * d.z, C = ax * ax + az * az - r * r, D = B * B - A * C; if (D < 0) return null; let t = (-B - Math.sqrt(D)) / A; if (t < 0) t = 0; if (t > tm) return null; const y = o.y + d.y * t - e.y; if (y < -0.05 || y > h + 0.05) return null; return { t, partie: y > h * 0.87 ? 'tete' : y > h * 0.48 ? 'torse' : 'jambe' };
}
function boite(e, o, d, tm) {
  const s = Math.sin(e.cap || 0), c = Math.cos(e.cap || 0), px = o.x - e.x, pz = o.z - e.z, u0 = px * s + pz * c, w0 = px * c - pz * s, du = d.x * s + d.z * c, dw = d.x * c - d.z * s; let a = 0, b = tm; for (const [p, q, m, M] of [[u0, du, -e.L / 2, e.L / 2], [w0, dw, -e.l / 2, e.l / 2], [o.y - e.y, d.y, 0, e.h || 1.5]]) { if (Math.abs(q) < 1e-9) { if (p < m || p > M) return null; continue; } let t0 = (m - p) / q, t1 = (M - p) / q; if (t0 > t1) [t0, t1] = [t1, t0]; a = Math.max(a, t0); b = Math.min(b, t1); if (a > b) return null; } return { t: a, partie: 'caisse' };
}
