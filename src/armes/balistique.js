// Balles : dispersion, recul, chute, traversées, ricochets, dégâts. Calcul pur (aucune image, aucun son) : le système branche ses effets par `sur`.
import { matiere, CORPS, estVitre } from './matieres.js';
export const G = 9.81, RAD = Math.PI / 180;
const borne = (v, a, b) => (v < a ? a : v > b ? b : v);
/** part des dégâts qui reste à la distance d */
export function attenue(a, d) { const [p0, p1, k] = a.portee; return d <= p0 ? 1 : d >= p1 ? k : 1 - ((1 - k) * (d - p0)) / (p1 - p0); }

/** Une arme dans la main de quelqu'un : chargeur, cadence, dispersion et recul. Même règles pour le joueur et les autres. */
export class Etat {
  constructor(a, { chargeur = a.chargeur || 0 } = {}) { this.a = a; this.chargeur = chargeur; this.chaud = 0; this.i = 0; this.t = 99; this.attente = 0; this.recharge = null; this.vis = 0; }
  regle(a) { this.a = a; if (this.chargeur > a.chargeur) this.chargeur = a.chargeur; }
  /** demi-angle du cône en radians. e = { vise 0..1, v m/s, accroupi, air, couvert } */
  cone(e = {}) {
    const d = this.a.disp; if (!d) return 0; const k = e.vise || 0, bouge = Math.min(1, (e.v || 0) / 1.8) * d.marche + borne(((e.v || 0) - 2.2) / 3, 0, 1) * d.course;
    let c = d.hanche + (d.base - d.hanche) * k + bouge * (1 - 0.55 * k) + this.chaud * (1 - 0.35 * k) + (e.air ? 3.5 : 0); if (e.accroupi) c *= 0.72; if (e.couvert) c *= 0.85; return Math.min(c, d.max + d.hanche * (1 - k)) * RAD;
  }
  peut() { return this.attente <= 0 && this.chargeur > 0 && !this.recharge; }
  /** compte le coup ; rend { haut, cote } en radians */
  tir(out = {}) {
    const a = this.a, r = a.recul; if (this.t > 0.42) this.i = 0; const m = r.motif[this.i % r.motif.length], prem = this.i ? 1 : 1.15, monte = Math.min(1.35, 1 + this.i * 0.03); this.i++; this.t = 0; this.attente += 60 / a.cadence; if (this.attente < 0) this.attente = 0; this.chargeur--; this.chaud = Math.min(a.disp.max, this.chaud + a.disp.tir);
    out.haut = r.haut * prem * monte * RAD; out.cote = r.cote * m * RAD; return out;
  }
  maj(dt) { this.t += dt; if (this.attente > 0) this.attente = Math.max(this.t < 0.3 ? -0.02 : 0, this.attente - dt); const c = this.a.disp?.calme || 6; if (this.t > 0.06) this.chaud = Math.max(0, this.chaud - c * dt * (this.t < 0.2 ? 0.35 : 1)); }
}
/** écarte une direction unité dans un cône ; u, w tirés dans 0..1 (r : resserre vers le centre) */
export function devie(d, cone, u, w, out = {}) {
  const r = Math.tan(cone) * Math.sqrt(u) * (0.55 + 0.45 * u), t = w * Math.PI * 2, hx = Math.abs(d.y) > 0.95 ? 1 : 0, hy = hx ? 0 : 1; let ax = hy * d.z, ay = -hx * d.z, az = hx * d.y - hy * d.x; let l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l; const bx = d.y * az - d.z * ay, by = d.z * ax - d.x * az, bz = d.x * ay - d.y * ax, c = Math.cos(t) * r, s = Math.sin(t) * r;
  const x = d.x + ax * c + bx * s, y = d.y + ay * c + by * s, z = d.z + az * c + bz * s; l = Math.hypot(x, y, z); out.x = x / l; out.y = y / l; out.z = z / l; return out;
}
/** plomb n sur N : gerbe régulière plutôt que hasard pur */
export function plomb(n, N, alea) { if (!n) return [alea() * 0.05, alea()]; const k = N - 1, ext = n > k * 0.38; return [ext ? 0.55 + alea() * 0.45 : 0.12 + alea() * 0.22, (n * 0.61803 + alea() * 0.09) % 1]; }

const M = { t: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, matiere: '', quoi: '', objet: null }, p = { x: 0, y: 0, z: 0 }, v = { x: 0, y: 0, z: 0 };
/**
 * Suit une balle. c = { W, entites, alea } ; o origine, d direction unité ; a réglages de l'arme ; de = entité du tireur ; sauf = entités ignorées
 * sur = { impact(m, force, traverse), touche(entite, coup, detail), vitre(m), ricochet(m), eau(m) } (tout est facultatif). Rend { x, y, z, d } : bout de la course.
 */
export function balle(c, o, d, a, { de = null, sauf = [], sur = {}, degats = a.degats, type = 'balle' } = {}) {
  const { W, entites } = c, alea = c.alea || Math.random, exclus = c._ex || (c._ex = []); exclus.length = 0; if (de) exclus.push(de); for (const s of sauf) exclus.push(s); p.x = o.x; p.y = o.y; p.z = o.z; v.x = d.x; v.y = d.y; v.z = d.z; let reste = Math.min(900, a.portee[1] * 1.5 + 20), fait = 0, force = 1, rico = 0; const vit2 = (a.vit || 600) ** 2;
  for (let n = 0; n < 14 && reste > 0.05 && force > 0.07; n++) {
    const L = Math.min(reste, 80), m = W.rayon(p, v, L, M), tm = m ? m.t : L, q = entites?.rayon(p, v, tm, { sauf: exclus });
    if (q) {
      const e = q.e; fait += q.t; reste -= q.t; let g = degats * force * attenue(a, fait); const veh = e.genre === 'vehicule' || !!e.L;
      if (veh) { // tôle et vitres ; ce qui est derrière la première paroi (conducteur, moteur) est appliqué par le véhicule lui-même d'après coup.detail
        const part = q.partie || 'caisse', coup = fait_coup(type, g, de, a, part, q, force); coup.detail = q.detail; coup.calibre = a.calibre || (a.degats > 45 ? 2 : 1); entites.frappe(e, coup); sur.touche?.(e, coup, q.detail);
        const T = estVitre(part) ? 0.3 : /^pneu/.test(part) ? 99 : /^(moteur|roue)/.test(part) ? 6 : 1.5, P = a.perce * force; exclus.push(e); if (P <= T || type !== 'balle') return bout(q.x, q.y, q.z, fait); force *= borne(1 - (T / P) * 0.6, 0.15, 0.9); avance(q.t + 0.3); continue;
      }
      const part = q.partie || 'torse'; g *= CORPS[part] ?? 1; const coup = fait_coup(type, g, de, a, part, q, force); entites.frappe(e, coup); sur.touche?.(e, coup, null); exclus.push(e); const P = a.perce * force; if (P < 1.9 || type !== 'balle') return bout(q.x, q.y, q.z, fait); force *= 0.5; avance(q.t + 0.02); continue;
    }
    if (!m) { fait += L; reste -= L; avance(L); v.y -= (G * L) / vit2; const l = Math.hypot(v.x, v.y, v.z); v.x /= l; v.y /= l; v.z /= l; continue; }
    const f = matiere(m.matiere || m.quoi); fait += m.t; reste -= m.t; if (f.eau) { sur.eau?.(m, force); return bout(m.x, m.y, m.z, fait); }
    const cos = -(v.x * m.nx + v.y * m.ny + v.z * m.nz), P = a.perce * force;
    if (f.verre) { sur.vitre?.(m, force); if (P <= f.perce) return bout(m.x, m.y, m.z, fait); force *= 0.9; reste = Math.min(reste, 9); avance(m.t + 0.06); continue; }
    if (rico < 2 && cos > 0 && cos < f.rico && alea() < f.pRico && force > 0.2 && type === 'balle') { sur.ricochet?.(m, force); sur.impact?.(m, force * 0.5, f, true); const k = 1.7 * cos; avance(m.t - 0.02); v.x += m.nx * k + (alea() - 0.5) * 0.12; v.y += m.ny * k + (alea() - 0.5) * 0.12; v.z += m.nz * k + (alea() - 0.5) * 0.12; const l = Math.hypot(v.x, v.y, v.z); v.x /= l; v.y /= l; v.z /= l; force *= 0.42; reste = Math.min(reste, 60); rico++; exclus.length = 0; continue; }
    sur.impact?.(m, force, f, false); if (f.perce === Infinity || P <= f.perce) return bout(m.x, m.y, m.z, fait); force *= borne(1 - f.perce / P, 0.1, 0.85); avance(m.t + 0.12);
  }
  return bout(p.x, p.y, p.z, fait);
}
function avance(t) { p.x += v.x * t; p.y += v.y * t; p.z += v.z * t; }
const B = { x: 0, y: 0, z: 0, d: 0 }; const bout = (x, y, z, d) => { B.x = x; B.y = y; B.z = z; B.d = d; return B; };
const fait_coup = (type, degats, de, a, partie, q, force) => ({ type, degats, de, arme: a.cle, partie, x: q.x, y: q.y, z: q.z, dx: v.x, dy: v.y, dz: v.z, force: type === 'balle' ? Math.min(4.5, 0.6 + (a.degats * (a.plombs ? 2.4 : 1)) / 32) * force : 1 });
/** hauteur à viser en plus pour toucher à la distance d (chute) */
export const chute = (a, d) => (G * d * d) / (2 * (a.vit || 600) ** 2);
/** vitesse initiale d'un lancer pour atteindre (dx, dy, dz) en cloche : { vx, vy, vz } ou null (hors de portée) */
export function lance(dx, dy, dz, vmax, g = G) {
  const h = Math.hypot(dx, dz) || 0.01, v2 = vmax * vmax, D = v2 * v2 - g * (g * h * h + 2 * dy * v2); let ang, vit = vmax; if (D >= 0) { ang = Math.atan2(v2 - Math.sqrt(D), g * h); if (ang < 0.45) { ang = 0.45; const k = h * Math.tan(ang) - dy; vit = k > 0 ? Math.min(vmax, Math.sqrt((g * h * h) / (2 * Math.cos(ang) ** 2 * k))) : vmax; } } else return null;
  return { vx: (dx / h) * Math.cos(ang) * vit, vy: Math.sin(ang) * vit, vz: (dz / h) * Math.cos(ang) * vit };
}
