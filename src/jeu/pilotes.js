// Véhicules dirigés par le jeu avec la vraie physique : police, fuyards, escortes, clans. Un ordre par véhicule :
//   { vers: {x, z} | route: [[x, z]…] | suit: cible, distance | fuit: cible, vitesse, style: 'calme' | 'presse' | 'furieux', arret, contact, fini, perdu }
import { Voiture, Pilote, ficheDe } from './conduite.js';
import { Gps } from './reseau.js';
import { chocs } from './stationnement.js';
import { borne, ecartAngle, pointSur } from './outils.js';

const ALLURES = { calme: [9.5, 3.4], presse: [15, 4.6], furieux: [23, 5.8] };   // vitesse maximale (m/s), accélération latérale acceptée
const t4 = [0, 0, 0, 0], h4 = [0, 0, 0, 0];

export class Pilotes {
  constructor({ W, parc }) { this.W = W; this.parc = parc; this.l = []; this.gps = new Map(); this.gpsP = new Map(); this.pousse = null; this.autour = () => []; this.adherence = 1; this.joueur = null; this.proches = []; }
  /** passe un véhicule sous pilote automatique, à sa vitesse actuelle */
  prend(v) {
    const V = (v.V = new Voiture(this.W, v.modele)), f = v.police ? { ...ficheDe('berline'), acc: 6.6, puis: 118, vmax: 60, adh: 1.42 } : this.parc.fiche?.(v.modele) || ficheDe(v.modele); V.fiche(v.modele, f); V.place(v.x, v.z, v.cap, v.y);
    const s = Math.sin(v.cap), c = Math.cos(v.cap); V.vx = s * v.v; V.vz = c * v.v; for (let i = 0; i < 4; i++) V.pneus[i] = v.pneus[i]; v.P = new Pilote(V); v.choc = null; v.tR = 0; v.tVu = Math.random() * 0.3; v.voit = false; v.dist = 0; v.age = 0; v.tFixe = 0; v.xF = v.x; v.zF = v.z; this.l.push(v); return v;
  }
  lache(v) { const i = this.l.indexOf(v); if (i >= 0) this.l.splice(i, 1); this.synchro(v); v.V = v.P = v.ordre = null; }
  ordonne(v, o) { v.ordre = { vitesse: ALLURES[o.style || 'presse'][0], arret: true, ...o }; v.P.lat = o.lat || ALLURES[o.style || 'presse'][1]; v.tR = 0; v.P.pts = null; v.finOrdre = false; if (o.route) v.P.nouvelle(o.route.flat()); }
  /** itinéraire vers une cible, partagé par tous ceux qui la visent */
  chemin(cible, V, x = cible.x, z = cible.z, police = false) {
    const G = police ? this.gpsP : this.gps; let g = G.get(cible); if (!g) G.set(cible, (g = { gps: new Gps(this.W.reseau), t: -9, x: 1e9, z: 1e9 })); g.vu = this.t;
    if (this.t - g.t > 0.7 && Math.hypot(g.x - x, g.z - z) > 6) { g.t = this.t; g.x = x; g.z = z; g.ok = g.gps.vise(x, z, 'voiture', !police); } return g.ok ? g.gps.route(V.x, V.z, V.cap) : null;
  }
  /** suite de rues qui s'éloigne de quelqu'un */
  fuite(V, de, long = 260) {
    const R = this.W.reseau, q = R.proche(V.x, V.z, 40, (e) => e.t <= 7); if (!q) return null; pointSur(q.e.pts, q.e.cum, q.s, t4); let av = Math.sin(V.cap) * t4[2] + Math.cos(V.cap) * t4[3] >= 0 ? 1 : -1; if (q.e.o && av < 0 && V.vitesse < 3) av = 1;
    const pts = [V.x, V.z]; let e = q.e, dir = av, s0 = q.s, L = 0, cap = V.cap;
    for (let n = 0; n < 9 && L < long; n++) {
      const c = e.cum, p = e.pts, m = c.length; if (dir > 0) { for (let i = 0; i < m; i++) if (c[i] > s0 + 2) pts.push(p[i * 2], p[i * 2 + 1]); } else for (let i = m - 1; i >= 0; i--) if (c[i] < s0 - 2) pts.push(p[i * 2], p[i * 2 + 1]);
      L += dir > 0 ? e.len - s0 : s0; const N = R.nodes[dir > 0 ? e.b2 : e.a]; pointSur(e.pts, e.cum, dir > 0 ? e.len : 0, t4); cap = Math.atan2(t4[2] * dir, t4[3] * dir); let b = null, bs = -1e9;
      for (const o of N.out) { if (o.e === e && N.out.length > 1) continue; pointSur(o.e.pts, o.e.cum, o.dir > 0 ? 0 : o.e.len, h4); const a = Math.atan2(h4[2] * o.dir, h4[3] * o.dir), F = R.nodes[o.o], loin = (Math.hypot(F.x - de.x, F.z - de.z) - Math.hypot(N.x - de.x, N.z - de.z)) / (o.e.len + 5), k = Math.cos(ecartAngle(a, cap)) * 1.2 + loin * 1.5 - o.e.t * 0.12 + Math.random() * 0.5 - (F.out.length < 2 ? 4 : 0) - (o.e.len < 8 ? 0.6 : 0); if (k > bs) { bs = k; b = o; } }
      if (!b) break; e = b.e; dir = b.dir; s0 = dir > 0 ? 0 : e.len;
    }
    return pts.length > 4 ? pts : null;
  }
  /** commande de conduite selon l'ordre du moment */
  commande(v, dt) {
    const o = v.ordre, V = v.V, P = v.P; if (!o || o.stop) return P.arrete();
    if (o.roueLibre) { if (V.vitesse < 0.6) v.finOrdre = true; const e = P.e; e.gaz = 0; e.frein = 0.12; e.volant = Math.sin(v.age * 0.9) * 0.3; e.main = false; return e; }
    v.tR -= dt; const T = o.suit || o.fuit;
    if (o.suit) {
      const d = (v.dist = Math.hypot(T.x - V.x, T.z - V.z)); v.tVu -= dt; if (v.tVu <= 0) { v.tVu = 0.28; v.voit = d < (o.vue || 90) && (d < 18 || this.W.voit(V.x, V.z, T.x, T.z)); }
      const vt = Math.hypot(T.vx || 0, T.vz || 0), garde = o.distance || 0;
      if (o.contact && v.voit && d < 46) {                       // au contact : droit sur la cible, en visant un peu devant elle
        const k = borne(d / 18, 0, 1.1); v.tR = 0; if (vt < 3 && d < 7.5) return P.arrete(); return P.fonce(dt, T.x + (T.vx || 0) * k, T.z + (T.vz || 0) * k, vt < 3 ? (d > 12 ? 9 : 4) : vt + 8);
      }
      if (v.tR <= 0) { v.tR = 0.8 + Math.random() * 0.4; const r = this.chemin(T, V, o.x ?? T.x, o.z ?? T.z, !!v.police && o.style !== 'calme'); if (r) P.nouvelle(r.pts); }
      return P.entree(dt, garde ? borne(vt + (d - garde) * 0.5, 0, o.vitesse) : o.vitesse, o.arret);
    }
    if (o.fuit) { if (!P.pts || P.reste < 45 || v.tR <= 0) { v.tR = 9; const p = this.fuite(V, T); if (p) P.nouvelle(p); } v.dist = Math.hypot(T.x - V.x, T.z - V.z); return P.entree(dt, v.dist > 160 ? o.vitesse * 0.72 : o.vitesse, false); }
    if (o.vers && (!P.pts || (v.tR <= 0 && P.loin > 9))) { v.tR = 2; const r = this.chemin(o.vers, V, o.vers.x, o.vers.z, !!v.police && o.style !== 'calme'); if (r) P.nouvelle(r.pts); else if (!P.pts) { v.finOrdre = true; o.perdu?.(); } }
    const e = P.entree(dt, o.vitesse, o.arret); if (P.pts && P.reste < 4 && (!o.arret || V.vitesse < 1)) v.finOrdre = true; return e;
  }
  /** contourne ou freine derrière ce qui est devant */
  evite(v, e) {
    const V = v.V, sp = V.vitesse; if (sp < 1.5) return e; const s = Math.sin(V.cap), c = Math.cos(V.cap), port = 5 + sp * 1.15, cible = v.ordre?.contact ? v.ordre.suit : null; let b = null, bu = port;
    for (const o of this.proches) { if (o === v || o === cible || o.v === cible) continue; const dx = o.x - V.x, dz = o.z - V.z, u = dx * s + dz * c, w = dx * c - dz * s; if (u < 1 || u - o.L / 2 - V.f.L / 2 > port || Math.abs(w) > (o.l + V.f.l) / 2 + 0.35 + Math.abs(Math.sin(o.cap - V.cap)) * o.L * 0.35) continue; const q = u - o.L / 2 - V.f.L / 2; if (q < bu) { bu = q; b = o; b.wE = w; } }
    if (!b) return e; const cote = b.wE > 0.1 ? -1 : 1, x = V.x + s * (bu + 2) + c * cote * 2.6, z = V.z + c * (bu + 2) - s * cote * 2.6, libre = this.W.murs.rayon(V.x, V.z, x, z) > 0.98, dv = sp - ((b.vx || 0) * s + (b.vz || 0) * c);
    if (libre && (v.ordre?.style !== 'calme' || v.tFixe > 5)) e.volant = borne(e.volant + cote * borne((port - bu) / port, 0, 1) * 0.75, -1, 1); if (dv > 0 && bu < (dv * dv) / 9 + 1.5) { e.gaz = 0; e.frein = Math.max(e.frein, libre && v.ordre?.style === 'furieux' ? 0.35 : 0.85); } return e;
  }
  /** coincé (voiture en travers, file immobile) : au bout de quelques secondes il contourne ; au-delà, hors de la vue du joueur, il reprend plus loin sur sa route */
  coince(v, dt) {
    const V = v.V, o = v.ordre, P = v.P; if (!o || o.stop || o.roueLibre || (o.suit && v.dist < (o.distance || 0) + 14) || (V.x - v.xF) ** 2 + (V.z - v.zF) ** 2 > 36) { v.tFixe = 0; v.xF = V.x; v.zF = V.z; return; }
    v.tFixe += dt; if (v.tFixe < 13 || !P.pts || this.vu?.(V.x, V.z)) return; const p = P.pts, n = p.length / 2;
    for (let i = P.i + 4; i < Math.min(n - 1, P.i + 22); i += 2) { const x = p[i * 2], z = p[i * 2 + 1]; if (this.vu?.(x, z) || this.W.batimentA(x, z)) continue; this.proches.length = 0; this.autour(x, z, 6, this.proches); if (this.proches.some((q) => q !== v)) continue; V.place(x, z, Math.atan2(p[i * 2 + 2] - x, p[i * 2 + 3] - z)); V.vx = Math.sin(V.cap) * 4; V.vz = Math.cos(V.cap) * 4; P.i = i; P.recule = P.bloque = 0; v.tFixe = 0; v.xF = x; v.zF = z; return; } v.tFixe = 9;
  }
  synchro(v) { const V = v.V; if (!V) return; v.x = V.x; v.z = V.z; v.y = V.y; v.cap = V.cap; v.v = V.vitesse; v.vx = V.vx; v.vz = V.vz; v.tang = V.tang; v.roul = V.roul; v.braq = V.braquage; v.tour = V.tour; v.frein = V.freine > 0 ? 1 : 0; }
  maj(dt) {
    this.t = (this.t || 0) + dt; for (const G of [this.gps, this.gpsP]) if (G.size > 12) for (const [k, g] of G) if (this.t - g.vu > 6) G.delete(k);
    for (let i = this.l.length - 1; i >= 0; i--) {
      const v = this.l[i], V = v.V; v.age += dt; this.proches.length = 0; this.autour(V.x, V.z, 34, this.proches);
      this.coince(v, dt); const e = this.evite(v, this.commande(v, dt)); if (v.vie < 25) e.gaz *= 0.45;
      const n = Math.max(1, Math.min(4, Math.round(dt * 90))); V.adherence = this.adherence; for (let k = 0; k < n; k++) V.pas(dt / n, e);
      const t = chocs(V, this.proches, this.pousse, v); if (t && t.force > 3) this.heurt?.(v, t); if (V.choc > 4) this.heurtMur?.(v, V.choc, V.chocN); V.choc = 0; V.secousse = 0;
      this.synchro(v); this.parc.pose(v.id, v); if (v.finOrdre) { v.finOrdre = false; const o = v.ordre; v.ordre = { stop: true }; o.fini?.(v); }
    }
  }
}
