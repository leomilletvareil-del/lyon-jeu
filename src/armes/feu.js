// Feu qui prend, s'étend sur ce qui brûle, blesse, éclaire et s'éteint (temps, pluie, eau). Foyers d'environ 1 m, 28 au plus.
import { matiere } from './matieres.js';
const M = { t: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, matiere: '', quoi: '', objet: null }, BAS = { x: 0, y: -1, z: 0 };
export class Feux {
  constructor({ W, entites, R = null, bus = null, max = 28 }) { this.W = W; this.entites = entites; this.R = R; this.bus = bus; this.max = max; this.l = []; this.corps = new Map(); this.t = 0; }
  /** flaque enflammée : rayon en m, duree en s */
  flaque(x, y, z, rayon, duree, de) { const n = Math.max(1, Math.min(9, Math.round(rayon * rayon * 1.25))); for (let i = 0; i < n; i++) { const a = i * 2.39996, r = rayon * Math.sqrt((i + 0.3) / n); this.foyer(x + Math.sin(a) * r, y, z + Math.cos(a) * r, duree * (0.75 + Math.random() * 0.4), de, i); } this.bus?.emet('feu', { x, y, z, rayon, de }); }
  foyer(x, y, z, duree, de = null, rang = 0) {
    if (this.W.surEau?.(x, z)) return null; const h = this.W.hAt(x, z, y + 1); if (Math.abs(h - y) > 1.4) y = h; else y = h; if (this.l.length >= this.max) this.eteint(this.l[0]); const f = { x, y, z, t: -rang * 0.03, duree, de, force: 0, s: null, e: null, tP: 1 + Math.random() }; this.l.push(f); return f;
  }
  eteint(f) { const i = this.l.indexOf(f); if (i >= 0) this.l.splice(i, 1); f.s?.arrete(); f.p?.arrete(); f.fu?.arrete(); f.e?.arrete?.(0.5); if (this.R && !f.net) this.R.decalques?.pose({ x: f.x, y: f.y, z: f.z, nx: 0, ny: 1, nz: 0, type: 'brulure', taille: 1.3 + Math.random() * 0.5, angle: Math.random() * 6.28, duree: 240 }); }
  /** quelqu'un prend feu */
  enflamme(e, de, s = 5) { if (!e || e.mort || e.L) return; const q = this.corps.get(e); if (q) { q.t = Math.max(q.t, s); return; } this.corps.set(e, { t: s, de, s: this.R?.particules?.source(this.R.particules.recettes?.flammes ? 'flammes' : 'feu', { x: e.x, y: e.y + 0.9, z: e.z, debit: 18, taille: 0.6, etale: 0.8, duree: Infinity }) }); }
  pres(x, z) { let b = 99; for (const f of this.l) if (f.force > 0.2) b = Math.min(b, Math.hypot(f.x - x, f.z - z)); return b; }
  maj(dt) {
    const pluie = this.R?.ambiance?.pluie || 0, P = this.R?.particules; this.t += dt; const mord = this.t > 0.25; if (mord) this.t = 0; let lum = 0;
    for (let i = this.l.length - 1; i >= 0; i--) {
      const f = this.l[i]; f.t += dt * (1 + pluie * 2.2); if (f.t < 0) continue; const k = Math.min(1, f.t / 0.5) * Math.min(1, Math.max(0, (f.duree - f.t) / 2.5)); f.force = k; if (f.t > f.duree) { this.eteint(f); continue; }
      if (P) { const c = this.R.camera?.position, loin = c ? Math.min(1, Math.max(0.3, 26 / Math.max(1, Math.hypot(c.x - f.x, c.z - f.z)))) : 1; if (!f.s) { f.k = 0.8 + Math.random() * 0.45; f.s = P.source(P.recettes?.flammes ? 'flammes' : 'feu', { x: f.x, y: f.y + 0.05, z: f.z, debit: 26, taille: f.k, duree: Infinity }); if (P.recettes?.flammes_pied && i % 2 === 0) f.p = P.source('flammes_pied', { x: f.x, y: f.y + 0.05, z: f.z, debit: 9, taille: f.k, duree: Infinity }); if (i % 3 === 0) f.fu = P.source('fumee_noire', { x: f.x, y: f.y + 1, z: f.z, debit: 2.2, taille: 0.8, opacite: 0.45, duree: Infinity }); } { const j = 0.8 + 0.8 * (1 - (this.R.ambiance?.nuit || 0)); f.s.debit = 26 * k * loin; f.s.taille = f.k * (0.5 + 0.5 * k); f.s.emission = j; if (f.p) { f.p.debit = 9 * k * loin; f.p.emission = j; } } if (f.fu) f.fu.debit = 2.2 * k; if (i % 4 === 0 && lum < 4) { lum++; if (!f.e) f.e = this.R.eclair({ x: f.x, y: f.y + 0.7, z: f.z, couleur: 0xff8a34, rayon: 8, intensite: 0.8, duree: Infinity, vacille: 0.35 }); if (f.e) f.e.intensite = 0.8 * k; } }
      if (mord && k > 0.25) for (const e of this.entites.pres(f.x, f.z, 0.75)) { if (e.mort || Math.abs((e.y || 0) - f.y) > 1.6) continue; this.entites.frappe(e, { type: 'feu', degats: (e.L ? 5 : 8) * 0.25, de: f.de, arme: 'feu', partie: e.L ? 'caisse' : 'jambe', x: f.x, y: f.y + 0.3, z: f.z, dx: 0, dy: 1, dz: 0, force: 0 }); if (!e.L) this.enflamme(e, f.de); }
      f.tP -= dt; if (f.tP < 0 && k > 0.6) { f.tP = 1.6 + Math.random() * 2; const a = Math.random() * 6.283, x = f.x + Math.sin(a), z = f.z + Math.cos(a); if (!this.l.some((g) => Math.hypot(g.x - x, g.z - z) < 0.8)) { const m = this.W.rayon({ x, y: f.y + 1, z }, BAS, 2, M), b = m ? matiere(m.matiere).brule || 0 : 0; if (Math.random() < b * (1 - pluie)) this.foyer(x, f.y, z, 7 + Math.random() * 6, f.de); } }
    }
    for (const [e, q] of this.corps) { q.t -= dt * (1 + pluie); if (q.s) { q.s.x = e.x; q.s.y = e.y + (e.mort ? 0.3 : 0.9); q.s.z = e.z; } if (this.W.surEau?.(e.x, e.z)) q.t = 0; if (mord && !e.mort) this.entites.frappe(e, { type: 'feu', degats: 2.2, de: q.de, arme: 'feu', partie: 'torse', x: e.x, y: e.y + 1, z: e.z, dx: 0, dy: 1, dz: 0, force: 0 }); if (q.t <= 0) { q.s?.arrete(); this.corps.delete(e); } }
  }
  vide() { for (const f of [...this.l]) { f.net = true; this.eteint(f); } for (const q of this.corps.values()) q.s?.arrete(); this.corps.clear(); }
}
