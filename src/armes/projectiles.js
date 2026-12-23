// Tout ce qui vole lentement : grenades qui rebondissent et roulent, obus, roquettes, bouteilles, bombes collées. Sans image : l'affichage passe par `vue`.
import { matiere } from './matieres.js';
import { G } from './balistique.js';
const M = { t: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, matiere: '', quoi: '', objet: null }, d = { x: 0, y: 0, z: 0 }, o = { x: 0, y: 0, z: 0 };
// rayon, frein de l'air, rebond, contact : que faire quand ça touche
const GENRES = { grenade: { r: 0.045, air: 0.04, e: 1, contact: 'rebond' }, fumigene: { r: 0.04, air: 0.05, e: 0.8, contact: 'rebond' }, cocktail: { r: 0.045, air: 0.06, contact: 'casse' }, bombe: { r: 0.04, air: 0.05, contact: 'colle' }, obus: { r: 0.03, air: 0.02, contact: 'explose', arme: 6 }, roquette: { r: 0.05, air: 0, contact: 'explose', pousse: 34, vmax: 95, g: 0.12 } };
export class Projectiles {
  /** sur = { explose(p), casse(p, m), fume(p), rebond(p, force, matiere), colle(p) } */
  constructor({ W, entites, sur = {}, vue = null }) { this.W = W; this.entites = entites; this.sur = sur; this.vue = vue; this.l = []; this.n = 0; }
  /** { genre, x,y,z, vx,vy,vz, de, arme, meche, souffle } */
  lance(q) { const p = { id: ++this.n, t: 0, repos: false, colle: null, tour: 0, ax: Math.random() - 0.5, ay: Math.random() - 0.5, az: Math.random() - 0.5, spin: 9, meche: Infinity, ...q, K: GENRES[q.genre] || GENRES.grenade }; this.l.push(p); this.vue?.naissance(p); return p; }
  retire(p) { const i = this.l.indexOf(p); if (i >= 0) this.l.splice(i, 1); this.vue?.fin(p); }
  /** explose toutes les bombes collées par quelqu'un */
  declenche(de) { const l = this.l.filter((p) => p.genre === 'bombe' && p.de === de); l.forEach((p, i) => { p.meche = p.t + 0.05 + i * 0.12; }); return l.length; }
  maj(dt) { for (let i = this.l.length - 1; i >= 0; i--) { const p = this.l[i]; if (!p) continue; const n = Math.max(1, Math.min(6, Math.ceil(dt * 60))); for (let k = 0; k < n && this.l[i] === p; k++) this.pas(p, dt / n); if (this.l[i] === p) this.vue?.pose(p, dt); } }
  pas(p, dt) {
    const K = p.K; p.t += dt; if (p.t >= p.meche) { if (p.genre === 'fumigene') { if (!p.fume) { p.fume = true; this.sur.fume?.(p); p.fin = p.t + (p.duree || 20); } else if (p.t > p.fin) this.retire(p); } else { this.retire(p); this.sur.explose?.(p); return; } } if (p.t > 60 && p.genre !== 'bombe') { this.retire(p); return; }
    if (p.colle) { const e = p.colle.e; if (e) { if (e.retiree) { p.colle = null; return; } const s = Math.sin(e.cap || 0), c = Math.cos(e.cap || 0), q = p.colle; p.x = e.x + q.u * s + q.w * c; p.z = e.z + q.u * c - q.w * s; p.y = e.y + q.h; } return; }
    if (p.repos) { const h = this.W.hAt(p.x, p.z, p.y + 0.5); if (Math.abs(h - p.y) > 0.15) p.repos = false; else return; }
    if (K.pousse) { const v = Math.hypot(p.vx, p.vy, p.vz) || 1, a = v < K.vmax ? K.pousse * dt : 0; p.vx += (p.vx / v) * a; p.vy += (p.vy / v) * a; p.vz += (p.vz / v) * a; } p.vy -= G * (K.g ?? 1) * dt; const f = Math.exp(-K.air * dt); p.vx *= f; p.vz *= f; p.tour += p.spin * dt;
    let v = Math.hypot(p.vx, p.vy, p.vz), reste = v * dt; if (reste < 1e-6) return;
    for (let k = 0; k < 3 && reste > 1e-5; k++) {
      d.x = p.vx / v; d.y = p.vy / v; d.z = p.vz / v; o.x = p.x; o.y = p.y; o.z = p.z; const m = this.W.rayon(o, d, reste + K.r, M); let q = null; if (this.entites && (p.t > 0.06 || K.contact !== 'rebond')) q = this.entites.rayon(o, d, m ? m.t : reste + K.r, { sauf: p.t < 0.35 ? p.de : null });
      if (q) {
        const e = q.e; if (K.contact === 'explose' && (!K.arme || p.t > 0.10)) { p.x = q.x; p.y = q.y; p.z = q.z; this.retire(p); this.sur.explose?.(p, e); return; } if (K.contact === 'casse') { p.x = q.x; p.y = q.y; p.z = q.z; this.retire(p); this.sur.casse?.(p, e); return; }
        if (K.contact === 'colle') { const s = Math.sin(e.cap || 0), c = Math.cos(e.cap || 0), dx = q.x - e.x, dz = q.z - e.z; p.x = q.x; p.y = q.y; p.z = q.z; p.colle = { e, u: dx * s + dz * c, w: dx * c - dz * s, h: q.y - e.y }; this.sur.colle?.(p); return; }
        // une grenade tape une jambe ou une tôle et retombe
        p.x = q.x - d.x * 0.06; p.y = q.y - d.y * 0.06; p.z = q.z - d.z * 0.06; p.vx *= -0.22; p.vz *= -0.22; p.vy *= 0.3; this.sur.rebond?.(p, v * 0.4, 'tissu'); return;
      }
      if (!m) { p.x += d.x * reste; p.y += d.y * reste; p.z += d.z * reste; return; }
      const mt = matiere(m.matiere), a = Math.max(0, m.t - K.r); p.x += d.x * a; p.y += d.y * a; p.z += d.z * a; reste -= a;
      if (mt.eau || m.quoi === 'eau') { if (K.contact === 'explose') { this.retire(p); this.sur.explose?.(p); } else { this.sur.eau?.(p); this.retire(p); } return; }
      if (mt.verre && v > 5 && K.contact !== 'colle') { this.sur.vitre?.(m, 1); p.x += d.x * (K.r * 2 + 0.05); p.y += d.y * 0.1; p.z += d.z * (K.r * 2 + 0.05); p.vx *= 0.7; p.vz *= 0.7; if (K.contact !== 'casse') return; }
      if (K.contact === 'explose') { if (K.arme && p.t < 0.08) { this.retire(p); return; } this.retire(p); p.nx = m.nx; p.ny = m.ny; p.nz = m.nz; this.sur.explose?.(p); return; } if (K.contact === 'casse') { this.retire(p); p.nx = m.nx; p.ny = m.ny; p.nz = m.nz; this.sur.casse?.(p, null, m); return; }
      if (K.contact === 'colle') { p.colle = { e: null }; p.nx = m.nx; p.ny = m.ny; p.nz = m.nz; p.vx = p.vy = p.vz = 0; this.sur.colle?.(p); return; }
      const vn = p.vx * m.nx + p.vy * m.ny + p.vz * m.nz, e = mt.e * K.e, fr = m.ny > 0.7 ? 0.74 : 0.86; if (vn >= 0) { p.x += m.nx * 0.01; p.y += m.ny * 0.01; p.z += m.nz * 0.01; return; }
      let tx = p.vx - vn * m.nx, ty = p.vy - vn * m.ny, tz = p.vz - vn * m.nz; p.vx = tx * fr - vn * e * m.nx; p.vy = ty * fr - vn * e * m.ny; p.vz = tz * fr - vn * e * m.nz; if (-vn > 1.1) { this.sur.rebond?.(p, -vn, m.matiere); p.spin = Math.min(22, -vn * 3); }
      v = Math.hypot(p.vx, p.vy, p.vz); if (m.ny > 0.6 && v < 0.55) { p.repos = true; p.vx = p.vy = p.vz = 0; p.spin = 0; p.y = m.y + K.r * 0.6; return; } reste *= 0.6; if (v < 1e-4) return;
    }
  }
}
/** dégâts d'une explosion autour de (x, y, z). Rend les entités touchées. e = { x,y,z, rayon, force, de, arme } */
export function souffle({ W, entites }, e, { surVehicule = null } = {}) {
  const r = e.rayon || 6, F = e.force || 1, oy = e.y + 0.35, touches = []; for (const c of entites.pres(e.x, e.z, r)) {
    if (c.mort && c.genre !== 'vehicule') continue; const veh = c.genre === 'vehicule' || !!c.L; let dx = c.x - e.x, dz = c.z - e.z, h = Math.min(Math.max(oy, c.y + 0.2), c.y + (c.h || 1.7) * 0.8), dy = h - oy, D = Math.hypot(dx, dy, dz); if (veh) D = Math.max(0, D - Math.min(c.L, c.l) * 0.55); if (D > r) continue;
    const L = Math.hypot(dx, dy, dz) || 0.01; let k = (1 - D / r) ** 1.25; if (L > 0.6) { o.x = e.x; o.y = oy; o.z = e.z; d.x = dx / L; d.y = dy / L; d.z = dz / L; const m = W.rayon(o, d, L - 0.35, M); if (m && m.quoi !== 'sol' && !matiere(m.matiere).verre) k *= 0.12; }
    const g = 190 * F * k; if (g < 1.5) continue; const n = Math.hypot(dx, dz) || 0.01, haut = 0.55 + 0.35 * k; touches.push(c); entites.frappe(c, { type: 'explosion', degats: veh ? g * 1.15 : g, de: e.de || null, arme: e.arme || 'explosion', partie: veh ? 'caisse' : 'torse', x: e.x, y: e.y, z: e.z, dx: (dx / n) * 0.8, dy: haut, dz: (dz / n) * 0.8, force: 4 + 9 * k * F }); if (veh) surVehicule?.(c, k * F, dx / n, dz / n);
  } return touches;
}
