// Jours de marché : aux vraies places et aux vrais jours (Métropole de Lyon, par assets/son/lieux.json), quelques camions-magasins remplacent des voitures garées, volet levé côté trottoir,
// un vendeur derrière le comptoir et des clients devant. Ils plient bagage à treize heures et demie, hors de la vue du joueur. Rien d'inventé : ni enseigne ni nom de commerçant.
import { pointSur } from '../jeu/outils.js';
const TOILES = [['#ece7da', '#2f5d3a'], ['#f0eee6', '#a3171c'], ['#e6e2d3', '#1f3557'], ['#efe9d2', '#c7a019'], ['#e9e9e6', '#7a2f1c']].map(([couleur, couleur2]) => ({ couleur, couleur2, motif: 'toit' })), t4 = [0, 0, 0, 0];
export class Marche {
  constructor(jeu) { this.jeu = jeu; this.lieux = null; this.t = 2; this.l = new Set(); this.fin = null; }
  async charge() { this.lieux = []; try { const r = await fetch((this.jeu.ctx?.base || '') + 'assets/son/lieux.json'); if (r.ok) this.lieux = ((await r.json()).R || []).filter((m) => typeof m[4] === 'string'); } catch { /* pas de liste : pas de marché */ } }
  /** marchés de la journée autour du joueur */
  ouverts() { const j = this.jeu, h = j.heure ?? 12; if (h < 6.4 || h > 13.4) return []; const d = (((j.jour ?? 1) % 7) + 7) % 7; return this.lieux.filter((m) => m[4][d] === '1' && Math.hypot(m[0] - j.J.x, m[1] - j.J.z) < m[2] + 110); }
  /** hors de la vue du joueur, ou assez loin pour que rien n'apparaisse sous son nez */
  cache(c) { const j = this.jeu, k = j.camera, d = Math.hypot(c.x - j.J.x, c.z - j.J.z); if (d > 85) return true; if (d < 24) return false; if (!k?.matrixWorld) return d > 40; const e = k.matrixWorld.elements; return -(c.x - e[12]) * e[8] - (c.z - e[14]) * e[10] < 0; }
  maj(dt) {
    if ((this.t -= dt) > 0) return; this.t = .8; const j = this.jeu, G = j.garees, F = j.M.vehicules.flotte; if (!G?.gare || !G.l || !F?.articule || !j.M.vehicules.modeles?.marche || j.J.salle) return; if (!this.lieux) { this.charge(); return; }
    const L = this.ouverts(); for (const c of this.l) { if (!(c.id >= 0) || !G.l.includes(c)) { this.l.delete(c); continue; } if (!L.length && this.cache(c)) { G.enleve(c); this.l.delete(c); } }
    const max = { haute: 6, moyenne: 4 }[j.niveau] || 2; for (const m of L) {
      const ici = [...this.l].filter((c) => Math.hypot(c.x - m[0], c.z - m[1]) < m[2] + 16); if (ici.length >= max) continue;
      const P = G.l.filter((c) => typeof c.cle === 'number' && !c.perso && !c.garde && !c.etal && !c.deux && c.L > 3.6 && Math.hypot(c.x - m[0], c.z - m[1]) < m[2] + 10 && this.cache(c) && ici.every((o) => Math.hypot(o.x - c.x, o.z - c.z) > 12)); if (!P.length) continue;
      P.sort((a, b) => Math.hypot(a.x - m[0], a.z - m[1]) - Math.hypot(b.x - m[0], b.z - m[1])); this.pose(P[0]); return; // un à la fois
    }
  }
  /** le camion prend la place d'une voiture garée, et celles qui le gêneraient s'en vont */
  pose(c) {
    const j = this.jeu, G = j.garees, F = j.M.vehicules.flotte, { cle, x, z } = c; let cap = c.cap; const s = Math.sin(cap), k = Math.cos(cap); for (const o of [...G.l]) { if (o === c || o.perso || o.garde || typeof o.cle !== 'number') continue; const dx = o.x - x, dz = o.z - z; if (Math.abs(dx * k - dz * s) < 1.7 && Math.abs(dx * s + dz * k) < 3.3 + o.L / 2) G.enleve(o); }
    const q = j.W.reseau?.proche?.(x, z, 16); if (q?.e?.pts) { pointSur(q.e.pts, q.e.cum, q.s, t4); if ((t4[0] - x) * k - (t4[1] - z) * s < 0) cap += Math.PI; } // la chaussée doit être à sa gauche, le trottoir devant le comptoir
    j.parc.retire(c.id); c.id = -1; G.quandPart?.(c); const v = G.gare(cle, 'marche', TOILES[Math.abs(Math.round(x * 3 + z)) % TOILES.length], x, z, cap, { etal: true }); if (!v || !(v.id >= 0)) return null; v.verrou = false; for (const p of ['mobile1', 'mobile2']) F.articule(v.id, p, 1); this.l.add(v);
    if (!this.fin && typeof j.attente === 'function') { const f = j.attente; j.attente = (l) => f([...l, ...this.clients()]); this.fin = () => { j.attente = f; }; } return v;
  }
  /** deux ou trois personnes devant chaque comptoir */
  clients() { const L = []; for (const c of this.l) { const s = Math.sin(c.cap), k = Math.cos(c.cap), n = 2 + (Math.abs(Math.round(c.x)) % 2); for (let i = 0; i < n; i++) { const u = -.9 + (i - (n - 1) / 2) * .85, w = -(c.l / 2 + .62 + .1 * (i % 2)); L.push({ x: c.x + k * w + s * u, z: c.z - s * w + k * u, cap: c.cap + Math.PI / 2, type: 'vitrine' }); } } return L; }
  /** le vendeur, tant que l'étal est ouvert */
  occupe(occ) { for (const c of this.l) if (c.id >= 0 && c.garee) occ.set(c.id, 2); }
  dispose() { this.fin?.(); const G = this.jeu.garees; for (const c of this.l) if (c.id >= 0) try { G.enleve(c); } catch { /* déjà parti */ } this.l.clear(); }
}
