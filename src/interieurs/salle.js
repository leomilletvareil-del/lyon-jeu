// Une pièce vue par le jeu : sols à plusieurs niveaux, murs et meubles pour la marche, rayon pour les tirs. Aucun affichage (sert aussi sous Node).
//   creerSalle(cle, plan, pose, hauteurJoueur) -> l'objet rangé dans W.salle : { cle, dans(x, z, y), h(x, z, y), murs, rayon(o, d, portee), plafond, monde(X, Y, Z), local(x, z) }
import { Segments } from '../jeu/outils.js';
const D = Math.PI / 180, MATIERE = { parquet: 'bois', bois: 'bois', boiserie: 'bois', poutres: 'bois', caisse: 'bois', rayon: 'bois', affiche: 'bois', cible: 'bois', carrelage: 'pierre', carreaux: 'pierre', tomette: 'brique', brique: 'brique', marbre: 'pierre', pierre: 'pierre', dalle: 'pierre', pave: 'pave', beton: 'beton', platre: 'enduit', blanc: 'enduit', noir: 'enduit', enduit: 'enduit', ocre: 'enduit', rose: 'enduit', voute: 'enduit', dalles: 'enduit', tissu: 'tissu', velours: 'tissu', soie: 'tissu', tapis: 'tissu', cuir: 'tissu', nappe: 'tissu', metal: 'metal', inox: 'metal', zinc: 'metal', acier: 'metal', fonte: 'metal', casiers: 'metal', email: 'metal', laque: 'bois', tole: 'tole', verre: 'verre', miroir: 'verre', terre: 'terre', ballast: 'terre', lino: 'tissu', cache: 'pierre', grille: 'metal' };
export const matiereDe = (m) => MATIERE[m] || 'enduit';
/** repère d'un lieu : { x, y, z, cap } de la porte (cap = vers la rue) */
export function repere(p) {
  const nx = Math.sin(p.cap), nz = Math.cos(p.cap), rx = nz, rz = -nx;
  return { ...p, nx, nz, rx, rz, monde: (X, Y, Z = 0) => ({ x: p.x + X * rx - Y * nx, y: p.y + Z, z: p.z + X * rz - Y * nz }), local: (x, z) => [(x - p.x) * rx + (z - p.z) * rz, -((x - p.x) * nx + (z - p.z) * nz)],
    cap: (c) => { const s = Math.sin(c * D), k = Math.cos(c * D); return Math.atan2(s * rx - k * nx, s * rz - k * nz); }, capPorte: p.cap };
}
export function creerSalle(cle, plan, F, niveau = () => F.y) {
  const S = plan.sols, B = plan.blocs.map((b) => { const a = (b[6] || 0) * D, cx = (b[0] + b[1]) / 2, cy = (b[2] + b[3]) / 2; return { b, cx, cy, hx: (b[1] - b[0]) / 2, hy: (b[3] - b[2]) / 2, z0: b[4], z1: b[5], s: Math.sin(a), c: Math.cos(a), mat: b[7], nom: b[8] || '', ote: false }; });
  let zb = 1e9, zh = -1e9; for (const s of S) { zb = Math.min(zb, s[4], s[5]); zh = Math.max(zh, s[4], s[5]); } for (const m of plan.murs) zh = Math.max(zh, m[5]);
  const zSol = (s, X, Y) => (s[4] === s[5] ? s[4] : s[4] + (s[5] - s[4]) * Math.min(1, Math.max(0, s[6] === 'x' ? (X - s[0]) / (s[1] - s[0]) : (Y - s[2]) / (s[3] - s[2])))), sur = (s, X, Y, m = 0) => X >= s[0] - m && X <= s[1] + m && Y >= s[2] - m && Y <= s[3] + m;
  /** sol à cet endroit : le plus haut sous Z + 0,6 m ; à défaut le plus proche */
  const sol = (X, Y, Z) => { let h = null, bas = null; for (const m of [.02, .3]) { for (const s of S) if (sur(s, X, Y, m)) { const z = zSol(s, X, Y); if (z <= Z + .6) { if (h === null || z > h) h = z; } else if (bas === null || z < bas) bas = z; } if (h !== null) return h; } return h ?? bas; };
  // --- murs et meubles à hauteur d'homme, par niveau (les étages se superposent en plan)
  const niveaux = new Map(), versSeg = (T, X0, Y0, X1, Y1) => { const a = F.monde(X0, Y0), b = F.monde(X1, Y1); T.ajoute(a.x, a.z, b.x, b.z); };
  const murs = (k) => {
    let T = niveaux.get(k); if (T) return T; const Z = k / 2; T = new Segments(2, F.x - 90, F.z - 90);
    for (const m of plan.murs) if (m[4] < Z + 1.4 && m[5] > Z + .45) versSeg(T, m[0], m[1], m[2], m[3]);
    for (const b of B) { if (b.ote || b.z0 > Z + 1.25 || b.z1 < Z + .38) continue; const P = [[-b.hx, -b.hy], [b.hx, -b.hy], [b.hx, b.hy], [-b.hx, b.hy]].map(([u, v]) => [b.cx + u * b.c - v * b.s, b.cy + u * b.s + v * b.c]); for (let i = 0; i < 4; i++) versSeg(T, ...P[i], ...P[(i + 1) % 4]); }
    niveaux.set(k, T); return T;
  };
  const neuf = () => ({ t: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, matiere: 'enduit', quoi: 'interieur', objet: null });
  const salle = {
    cle, plan, repere: F, blocs: B, plafond: plan.H, monde: F.monde, local: F.local,
    dans(x, z, y) { const [X, Y] = F.local(x, z); let ok = false; const m = y === undefined ? .05 : .6; for (const s of S) if (sur(s, X, Y, m)) { ok = true; break; } if (!ok) return false; return y === undefined || (y > F.y + zb - 1.5 && y < F.y + zh + 1); },
    h(x, z, y) { const [X, Y] = F.local(x, z), Z = (y ?? niveau()) - F.y, h = sol(X, Y, Z); return F.y + (h ?? (y === undefined ? 0 : Z)); },
    get murs() { return murs(Math.round((niveau() - F.y) * 2)); },
    /** un meuble qu'on retire (porte ouverte, vitrine détruite) ou qu'on remet */
    ote(nom, oui = true) { let n = 0; for (const b of B) if (b.nom === nom && b.ote !== oui) { b.ote = oui; n++; } if (n) niveaux.clear(); return n; },
    rayon(o, d, portee = 100) {
      const [X, Y] = F.local(o.x, o.z), Z = o.y - F.y, dX = d.x * F.rx + d.z * F.rz, dY = -(d.x * F.nx + d.z * F.nz), dZ = d.y; let t = portee, n = null, mat = '', objet = null, quoi = '';
      const garde = (k, a, b, c, m, q, ob = null) => { if (k > 1e-4 && k < t) { t = k; n = [a, b, c]; mat = m; quoi = q; objet = ob; } };
      for (const m of plan.murs) { // murs : rectangles debout ; on tire à travers un garde-corps
        if (m[6] === 'grille') continue; const ex = m[2] - m[0], ey = m[3] - m[1], den = dX * ey - dY * ex; if (Math.abs(den) < 1e-9) continue; const k = ((m[0] - X) * ey - (m[1] - Y) * ex) / den; if (k <= 1e-4 || k >= t) continue; const u = ((m[0] - X) * dY - (m[1] - Y) * dX) / den; if (u < -1e-3 || u > 1.001) continue; const z = Z + dZ * k; if (z < m[4] || z > m[5]) continue; const l = Math.hypot(ex, ey) || 1, s = den > 0 ? 1 : -1; garde(k, (-ey / l) * s, (ex / l) * s, 0, m[6], 'mur');
      }
      for (const b of B) { if (b.ote) continue; const px = X - b.cx, py = Y - b.cy, ox = px * b.c + py * b.s, oy = -px * b.s + py * b.c, ux = dX * b.c + dY * b.s, uy = -dX * b.s + dY * b.c; let a = -1e9, z = 1e9, ax = 0, sg = 1; const tr = (p, v, lo, hi, i) => { if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) z = -1e9; return; } let u = (lo - p) / v, w = (hi - p) / v, q = -1; if (u > w) { const e = u; u = w; w = e; q = 1; } if (u > a) { a = u; ax = i; sg = q; } if (w < z) z = w; }; tr(ox, ux, -b.hx, b.hx, 0); tr(oy, uy, -b.hy, b.hy, 1); tr(Z, dZ, b.z0, b.z1, 2); if (a > z || a <= 1e-4) continue; garde(a, ax === 0 ? sg * b.c : ax === 1 ? -sg * b.s : 0, ax === 0 ? sg * b.s : ax === 1 ? sg * b.c : 0, ax === 2 ? sg : 0, b.mat, 'meuble', b); }
      if (Math.abs(dZ) > 1e-6) { for (const s of S) { const pente = s[4] !== s[5], g = pente ? (s[5] - s[4]) / (s[6] === 'x' ? s[1] - s[0] : s[3] - s[2]) : 0, z0 = pente ? s[4] - g * (s[6] === 'x' ? s[0] : s[2]) : s[4], v = dZ - g * (s[6] === 'x' ? dX : dY), w = z0 + g * (s[6] === 'x' ? X : Y) - Z; if (v >= 0) continue; const k = w / v; if (k > 1e-4 && k < t && sur(s, X + dX * k, Y + dY * k)) garde(k, 0, 0, 1, s[7] || 'parquet', 'sol'); } if (dZ > 0) for (const p of plan.plafonds) { const k = (p[4] - Z) / dZ; if (k > 1e-4 && k < t && sur(p, X + dX * k, Y + dY * k)) garde(k, 0, 0, -1, p[5] || 'blanc', 'plafond'); } }
      if (!n) return null; const r = neuf(); r.t = t; r.x = o.x + d.x * t; r.y = o.y + d.y * t; r.z = o.z + d.z * t; r.nx = n[0] * F.rx - n[1] * F.nx; r.ny = n[2]; r.nz = n[0] * F.rz - n[1] * F.nz; r.matiere = matiereDe(mat); r.quoi = quoi; r.objet = objet ? { interieur: cle, nom: objet.nom, bloc: objet } : null; return r;
    },
  };
  return salle;
}
