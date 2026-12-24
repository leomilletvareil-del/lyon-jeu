// La foule : apparition hors champ autour de la caméra, marche sur le graphe des trottoirs, groupes, terrasses, réactions aux voitures.
// Rien ici ne connaît la ville : tout vient de regle({ graphe, attente, … }) et de ctx.monde.hAt.
import { Pas } from './pas.js';
import { brasCroises } from './anim.js';
import { Panique, entitePassant } from './civils.js';
export const EFFECTIF = { haute: 120, moyenne: 60, legere: 24 };
const POIDS = { trottoir: 1, pietonne: 2.6, passage: 0, place: 2.2 };
const PAL = {
  manteau: [0xa07548, 0x1a1b1e, 0x1a1b1e, 0x55575b, 0x1f2a40, 0xb3a084, 0x4a1c22, 0x26382f, 0x46331f, 0xc9beab, 0x3a3b40], doudoune: [0x17181a, 0x17181a, 0x1c1d20, 0x1d2740, 0x1f2c49, 0x494b34, 0x4b1d22, 0xa3772c, 0x4d5a66, 0x2a4236, 0xc6c1b6, 0x8a3423, 0x6d7276], parka: [0x4b4e36, 0x54563c, 0x1b1c1f, 0x212b40, 0x95835f, 0x4a4c4f, 0x5b4632],
  echarpe: [0x5d5f63, 0x5a1f26, 0xa67b2c, 0xcbbfa9, 0x2a3b5c, 0x8a2b26, 0x2f4a3c, 0x202226, 0x9a8f85, 0x7a4b5c], haut: [0x1c1d20, 0x2a3650, 0x54565a, 0x6a2a2e, 0x8b7a5e, 0x33463a, 0xb9ad99, 0x4a3a30, 0x7a7f86, 0x97623a], bas: [0x17181a, 0x1d1e22, 0x232d42, 0x2a3750, 0x3f526f, 0x5b5d60, 0x4b4736, 0x43352a, 0x8a7a5f], divers: [0x18191b, 0x1f2024, 0x232b3a, 0x4a4b4e, 0x7c5a38, 0x40452f, 0x5a2529, 0x8a8c8e],
};
const MARCHES = ['marche', 'marche', 'marche2', 'marche2', 'marche_vive', 'marche_vive', 'marche_style', 'marche_lente'], ATTENTES = ['attente', 'attente2', 'attente3', 'regarde', 'souffle'], PARLE = ['parle', 'parle2', 'parle3'], ECOUTE = ['ecoute', 'ecoute2', 'ecoute', 'rit'];
const ecart = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const AGES = new Set(['business-male-07', 'female-adult-13', 'female-agee-02', 'female-agee-09', 'female-agee-03']);              // personnes âgées : plus lentes, ne se battent pas
export class Foule {
  constructor(ctx, figures, graine = 7) {
    this.ctx = ctx; this.F = figures; this.gens = []; this.actif = false; this.densite = 1; this.r = alea(graine); this.max = EFFECTIF[ctx.niveau] || 60; this.portee = Math.min(figures.N.dLoin, 125); this.grille = new Map(); this.vehicules = []; this.menace = null; this.peutTraverser = () => true; this.im = 0; this.usage = figures.info.avatars.map(() => 0); this.pluie = 0; this.lots = []; this.ms = 0; this.entites = null; this.promeut = null; this.joueur = null; this.zone = null;
    const L = figures.info.avatars.map((a, i) => ({ a, i })); for (const { a } of L) if (AGES.has(a.id)) a.age = 1; this.adultes = L.filter(({ a }) => !a.role).map((x) => x.i); if (figures.logis < L.length) { const n = Math.max(6, figures.logis - 10), H = ['h', 'f'].map((t) => this.adultes.filter((i) => figures.anims.sq[L[i].a.sexe].type === t)), P = []; for (let k = 0; P.length < n && k < 40; k++) for (const l of H) { const i = l[Math.floor((k + 0.5) * l.length / (n / 2))]; if (i !== undefined && P.length < n) P.push(i); } this.adultes = P; } /* téléphone : une douzaine de modèles suffit à la rue */ this.role = Object.fromEntries(L.filter(({ a }) => a.role).map(({ a, i }) => [a.role, i]));
  }
  /** graphe : { noeuds:[[x,z]…], aretes:[{a,b,points,largeur,type}] } ; attente : [{x,z,cap,type,y?}] ; densite 0..1.5 ;
   *  peutTraverser(arete) -> bool ; menace(x,z) -> null | {x,z,urgence} (direction où fuir) ; vehicules : tableau vivant [{x,z,cap,l,w,vx,vz}] */
  regle(o) {
    if (o.densite !== undefined) this.densite = o.densite; for (const k of ['peutTraverser', 'menace', 'vehicules']) if (o[k] !== undefined) this[k] = o[k];
    const g = o.graphe; if (g) {
      // un nouveau morceau de ville : ceux qui sont là restent sur leur trottoir (reconnu à ses bouts), avec ce qu'on savait déjà de lui
      const avant = new Map(); if (this.gens.length) for (const q of this.aretes || []) avant.set(q.cle, q);
      this.noeuds = g.noeuds.map(([x, z]) => ({ x, z, l: [] })); this.cases = new Map(); this.aretes = [];
      for (const e of g.aretes) { const P = e.points && e.points.length > 1 ? e.points : [g.noeuds[e.a], g.noeuds[e.b]], n = P.length, pts = new Float32Array(n * 2), cum = new Float32Array(n); for (let i = 0; i < n; i++) { pts[i * 2] = P[i][0]; pts[i * 2 + 1] = P[i][1]; if (i) cum[i] = cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); }
        const q = { i: this.aretes.length, o: e, a: e.a, b: e.b, pts, cum, L: cum[n - 1], demi: Math.max(0.15, (e.largeur || 2) / 2 - 0.35), type: e.type || 'trottoir' }; if (q.L < 0.05) continue; q.cle = `${pts[0].toFixed(1)}_${pts[1].toFixed(1)}_${pts[n * 2 - 2].toFixed(1)}_${pts[n * 2 - 1].toFixed(1)}_${q.L.toFixed(1)}`; { const v = avant.get(q.cle); if (v) { v.neuf = q; if (v.ok !== undefined) { q.ok = v.ok; q.dec = v.dec; q.demi = v.demi; q.co = v.co; } } } this.aretes.push(q); this.noeuds[e.a].l.push(q); this.noeuds[e.b].l.push(q);
        if (POIDS[q.type]) for (let s = Math.min(12, q.L / 2); s < q.L; s += 24) { const p = point(q, s); const c = cle(p.x, p.z, 48); let l = this.cases.get(c); if (!l) this.cases.set(c, l = []); l.push({ q, s, x: p.x, z: p.z, w: POIDS[q.type] * Math.min(24, q.L) * Math.sqrt(q.demi + 0.5) }); } }
      for (const p of [...this.gens]) { p.sv = p.passe = null; if (!p.q) continue; const q = p.q.neuf; if (q) { p.q = q; continue; } p.q = null; const b = this.proche(p.x, p.z); if (b && !p.lieu) this.raccroche(p); else if (!p.lieu) this.ote(p); }
      for (const q of avant.values()) q.neuf = null; this.actif = true; if (this.gens.length < 8) { this.premier = true; this.tPrem = 1.2; }
    }
    if (o.attente || g?.attente) { // les places déjà occupées gardent leur occupant
      const avant = new Map((this.lieux || []).map((l) => [l.cle, l])); this.lieux = (o.attente || g.attente || []).map((l) => { const c = Math.round(l.x * 4) + '_' + Math.round(l.z * 4), v = avant.get(c); if (v) { avant.delete(c); return Object.assign(v, { cap: l.cap, type: l.type }); } return { ...l, t0: this.t || 0, cle: c, h: hasard(l.x * 3.7 + l.z * 9.1), p: null }; }); for (const l of avant.values()) if (l.p) this.ote(l.p); this.il = 0; }
    return this;
  }
  /** Un tronçon peut-il servir ? Fermé s'il traverse un immeuble ; décalé vers la rue (q.dec) et rétréci si ses bords mordent dans un mur. Vérifié à la première visite. */
  ouvert(q) {
    if (q.ok !== undefined) return q.ok; const W = this.ctx.monde; if (!W.batimentA) return (q.ok = true); const dans = (l) => { for (let s = Math.min(0.3, q.L / 2); s <= q.L; s += 1.3) { const c = pointR(q, s, l); if (W.batimentA(c.x, c.z)) return true; } return false; }; q.dec = 0;
    for (const d of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3]) { if (dans(d) || dans(d + 0.28) || dans(d - 0.28)) continue; q.dec = d; for (const f of [1, 0.7, 0.45, 0.2, 0]) { const m = q.demi * f; if (f === 0 || (!dans(m + 0.3) && !dans(-m - 0.3))) { q.demi = Math.max(0.04, m); break; } } return (q.ok = true); } return (q.ok = false);
  }
  /** Où passer entre arbres, potelets, bancs et tables : pour chaque tranche de 0,8 m du tronçon, un bit par couloir de 30 cm occupé. Refait (trois tronçons par image) quand le décor proche change. */
  couloirs(q) {
    const W = this.ctx.monde, H = W.obstacles, vu = q.co; if (vu && vu.h === H) return vu; if (!H?.autour || !(H.n > 0) || !W.poteaux || this.aFaire-- <= 0) return vu || null;
    const B = q.demi + 0.9, n = Math.min(31, Math.max(3, Math.ceil(2 * B / 0.3))), pas = 2 * B / n, m = Math.floor(q.L / 0.8) + 1, M = vu?.M.length === m ? vu.M.fill(0) : new Uint32Array(m); let vide = true;
    for (let i = 0; i < m; i++) { const s = Math.min(q.L, i * 0.8), a = pointR(q, s, 0), ax = a.x, az = a.z, lx = a.dz, lz = -a.dx; let bits = 0;
      H.autour(ax, az, B + 0.8, (id) => { const o = W.poteaux[H.meta[id]]; if (!o || o.tombe || o.h < 0.25) return; const dx = o.x - ax, dz = o.z - az, t = Math.abs(dx * lz - dz * lx), r = Math.min(o.r || 0.15, 2.5) + 0.27; if (t >= r) return; const l = dx * lx + dz * lz, w = Math.sqrt(r * r - t * t); for (let k = Math.max(0, Math.round((l - w + B) / pas)); k < Math.min(n, Math.round((l + w + B) / pas)); k++) bits |= 1 << k; });
      M[i] = bits; if (bits) vide = false; }
    return (q.co = { h: H, M, n, pas, B, vide });
  }
  /** Décalage à prendre (p.lo) pour contourner ce qui est sur le trottoir devant ; lat : position voulue en travers, dans le sens de la marche. */
  esquive(p, lat, dt) {
    const q = p.q, co = p.d < 80 ? this.couloirs(q) : null; let veut = 0;
    if (co && !co.vide) {
      const { M, n, pas, B } = co, S = p.sens, s = S > 0 ? p.s : q.L - p.s, l = lat * S, K = Math.max(0, Math.min(n - 1, Math.floor((l + B) / pas))), cote = Math.sign((p.lo || 0) * S) || (l > 0 ? -1 : 1); let c = -1, pris = false;
      for (const [d0, d1] of [[1.6, 1.2 + p.v * 0.5], [0.8, 0.6]]) { // d'abord tout ce qui vient, sinon le plus proche seulement
        const a = Math.floor((s - S * d0) / 0.8), b = Math.floor((s + S * d1) / 0.8), fin = Math.min(M.length - 1, Math.max(a, b)); let bits = 0; for (let i = Math.max(0, Math.min(a, b)); i <= fin; i++) bits |= M[i]; if (!(bits >> K & 1)) { if (pris) break; c = K; break; } pris = true;
        for (const bord of [q.demi, B]) { for (let d = 1; d < n && c < 0; d++) for (const e of [cote, -cote]) { const k = K + d * e; if (k < 0 || k >= n || bits >> k & 1) continue; const x = (k + 0.5) * pas - B; if (Math.abs(x) > bord + 0.05) continue; if (bord === B && this.ctx.monde.batimentA) { const w = pointR(q, Math.max(0, Math.min(q.L, s)), x); if (this.ctx.monde.batimentA(w.x, w.z)) continue; } c = k; break; } if (c >= 0) break; }
        if (c >= 0) break;
      }
      if (c >= 0 && c !== K) veut = ((c + 0.5) * pas - B - l) * S; else if (c < 0) p.coince = 0.3;
    }
    p.lo = (p.lo || 0) + (veut - (p.lo || 0)) * Math.min(1, dt * (veut ? 4.5 : 1.6)); return p.lo;
  }
  /** Un endroit où se tenir ou apparaître : rien à moins de r. */
  degage(x, z, r = 0.32) { const W = this.ctx.monde, H = W.obstacles; let ok = true; if (H?.autour && H.n > 0 && W.poteaux) H.autour(x, z, r + 2, (id) => { const o = W.poteaux[H.meta[id]]; if (o && !o.tombe && Math.hypot(x - o.x, z - o.z) < (o.r || 0.15) + r) ok = false; }); return ok; }
  vide() { for (const p of [...this.gens]) this.ote(p); }
  // ---- habillage ----
  choix(l) { return l[(this.r() * l.length) | 0]; }
  /** Couleur tirée sans reprendre les dernières portées : pas deux manteaux identiques côte à côte. */
  neuve(l) { const R = this.recents || (this.recents = []); let c = this.choix(l); for (let k = 0; k < 6 && R.includes(c); k++) c = this.choix(l); R.push(c); if (R.length > 7) R.shift(); return c; }
  avatar(filtre) { // le modèle le moins présent en ce moment, pour éviter les sosies
    let b = -1, m = 1e9; for (const i of this.adultes) { if (filtre && !filtre(this.F.info.avatars[i])) continue; const v = this.usage[i] + this.r() * 0.9; if (v < m) { m = v; b = i; } } return b;
  }
  tenue(av) {
    const a = this.F.info.avatars[av], r = this.r, c = {}; const man = !!a.genre && (a.couvert || r() < 0.72); c.manteau = this.neuve(PAL[a.genre] || PAL.manteau); c.echarpe = this.choix(PAL.echarpe); const g = a.genre, m = r(), motif = g === 'manteau' ? (m < 0.14 ? 1 : m < 0.24 ? 2 : m < 0.46 ? 3 : 0) : m < 0.22 ? 4 : m < 0.30 && g === 'parka' ? 1 : m > 0.88 ? 5 : 0; const longueur = g === 'manteau' ? 0.14 + r() * 0.30 : g === 'parka' ? 0.34 + r() * 0.24 : r() < 0.6 ? 0.36 + r() * 0.12 : 0.55 + r() * 0.24; c.divers = this.choix(PAL.divers); if (r() < 0.55) c.haut = this.choix(PAL.haut); if (r() < 0.55) c.bas = this.choix(PAL.bas); const s = r();
    if (a.role === 'agent') { c.haut = 0x18203a; c.bas = 0x161a28; }
    return { motif, longueur, manteau: man, echarpe: man && r() < 0.42, bonnet: r() < 0.38, sacados: s < 0.24, sac: s >= 0.24 && s < 0.5, couleurs: c };
  }
  met(av, x, z, cap) {
    const a = this.F.info.avatars[av], f = this.F.cree({ avatar: av, echelle: 0.945 + this.r() * 0.10, habits: this.tenue(av) }); if (!f) return null; this.usage[f.av]++;
    const p = { f, x, z, y: 0, cap, v: 0, but: 1.2, etat: 'marche', q: null, sens: 1, s: 0, lat: 0, dev: 0, groupe: null, t: 0, style: this.choix(MARCHES), alt: this.r() < 0.5, k: this.r(), fuite: null, humeur: 0, pg: (this.r() * 8) | 0 }; p.y = this.ctx.monde.hAt(x, z) || 0; p.ne = this.t || 0; const c = this.F.anims.clip(p.style, f.sq); p.but = c.vitesse * f.ech * f.sq.ratio * (0.96 + this.r() * 0.12) * (f.inf.age ? 0.8 : 1); this.gens.push(p); if (this.entites) p.entite = this.entites.ajoute(entitePassant(p, this.F, this)); this.place(p, 0); return p;
  }
  /** branche la foule au jeu : chaque passant devient une cible ; promeut(p) -> acteur */
  relie({ entites, promeut, joueur, bus }) { this.entites = entites; this.promeut = promeut; this.joueur = joueur; this.bus = bus; for (const p of this.gens) if (!p.entite) p.entite = entites.ajoute(entitePassant(p, this.F, this)); }
  ote(p) { const f = p.f; if (this.lache(p)) { if (p.entite) { p.entite.mort = true; this.entites?.retire(p.entite); } this.F.retire(f); } }
  /** retire un passant de la foule en laissant sa silhouette (elle passe à un acteur) */
  lache(p) { const i = this.gens.indexOf(p); if (i < 0) return false; this.gens.splice(i, 1); this.usage[p.f.av]--; if (p.lieu) p.lieu.p = null; if (p.groupe) { p.groupe.l = p.groupe.l.filter((q) => q !== p); if (p.groupe.chef === p) p.groupe.chef = p.groupe.l[0]; } return true; }
  // ---- apparition ----
  arete(cx, cz, rmin, rmax, cone = null) { // tire un endroit du graphe autour de la caméra, pondéré par la largeur ; cone { fx, fz, cos } : seulement de ce côté
    const a0 = Math.max(0, rmin - 8) ** 2, a1 = (rmax + 8) ** 2, c0 = Math.floor((cx - rmax) / 48), c1 = Math.floor((cx + rmax) / 48), d0 = Math.floor((cz - rmax) / 48), d1 = Math.floor((cz + rmax) / 48); let tot = 0, b = null;
    for (let i = c0; i <= c1; i++) for (let j = d0; j <= d1; j++) { const l = this.cases.get(i * 73856093 ^ j * 19349663); if (l) for (const e of l) { const dx = e.x - cx, dz = e.z - cz, r2 = dx * dx + dz * dz; if (r2 < a0 || r2 > a1 || e.q.ok === false || (cone && dx * cone.fx + dz * cone.fz < cone.cos * Math.sqrt(r2))) continue; tot += e.w; if (this.r() * tot < e.w) b = e; } }
    if (!b || !this.ouvert(b.q)) return null; const s = Math.min(b.q.L - 0.1, Math.max(0.1, b.s + (this.r() - 0.5) * 24)), p = point(b.q, s), d = Math.hypot(p.x - cx, p.z - cz); return d < rmin || d > rmax ? null : { q: b.q, s, d, x: p.x, z: p.z };
  }
  /** habitudes selon l'heure : part de gens seuls, entrain, groupes arrêtés, coureurs, personnes âgées */
  moment() { const h = this.ctx.jeu?.heure ?? 14; return h >= 6.5 && h < 9.5 ? { seul: 0.82, vite: 1.10, cercle: 0.12, court: 0.03, age: 0.5 } : h >= 11.5 && h < 14 ? { seul: 0.55, vite: 1, cercle: 0.5, court: 0.01, age: 1 } : h >= 16.5 && h < 19.5 ? { seul: 0.62, vite: 1.05, cercle: 0.45, court: 0.02, age: 0.8 } : h >= 20 || h < 1.5 ? { seul: 0.42, vite: 0.98, cercle: 0.6, court: 0, age: 0.1 } : h < 6.5 ? { seul: 0.85, vite: 1.08, cercle: 0.05, court: 0.02, age: 0 } : { seul: 0.62, vite: 1, cercle: 0.45, court: 0.012, age: 1.2 }; }
  /** Où faire naître : au premier remplissage partout (surtout devant la caméra) ; ensuite jamais sous les yeux à moins de dApp : loin dans la rue regardée, ou caché derrière un angle d'où l'on va déboucher. */
  endroit(cx, cz, premier) {
    const W = this.ctx.monde, R = this.portee, Z = this.zone, voit = (x, z) => !W.voit || W.voit(x, z, cx, cz), A = premier ? this.r() < 0.55 : this.nA < this.voulA, C = this.cone || (this.cone = { fx: 0, fz: 1, cos: 0.7 }), u = this.r(), [r0, r1] = premier ? (u < 0.32 ? [4, 22] : u < 0.68 ? [15, Math.min(R, 48)] : [Math.min(38, R * 0.6), R]) : A ? [12, Math.min(R, this.dApp * 1.6)] : [10, Math.min(R, 60)];
    for (let k = 0; k < 18; k++) {
      const a = this.arete(cx, cz, r0, r1, A ? C : null); if (!a || (Z && Math.hypot(a.x - Z.x, a.z - Z.z) < Z.r)) continue; const v = voit(a.x, a.z); if (premier) { if (v || k > 13) return a; continue; }
      if (v && a.d < this.dApp && this.visible(a.x, a.z)) continue; if (A && !v && a.d > 70) continue; if (!A && v && this.visible(a.x, a.z)) continue;
      // sens de marche : vers la caméra quand on naît au loin, vers la rue qu'elle voit quand on naît caché
      if (this.r() < 0.8) { const p = point(a.q, a.s), t = Math.min(14, a.q.L * 0.5); if (v) a.sens = p.dx * (cx - a.x) + p.dz * (cz - a.z) > 0 ? 1 : -1; else { const b = point(a.q, Math.min(a.q.L, a.s + t)), c = point(a.q, Math.max(0, a.s - t)), vb = voit(b.x, b.z), vc = voit(c.x, c.z); a.sens = vb !== vc ? (vb ? 1 : -1) : Math.hypot(b.x - cx, b.z - cz) < Math.hypot(c.x - cx, c.z - cz) ? 1 : -1; } }
      return a;
    }
    return null;
  }
  /** Recensement continu : combien de gens devant la caméra et en vue (dix lancers de rayon par image). */
  recense(dt, cx, cz, e) {
    const G = this.gens, W = this.ctx.monde, n = G.length, l = Math.hypot(e[8], e[10]) || 1, C = this.cone || (this.cone = { fx: 0, fz: 1, cos: 0.7 }); C.fx = -e[8] / l; C.fz = -e[10] / l; if (W.voit) for (let k = Math.min(n, 10); k > 0; k--) { const p = G[(this.ig = ((this.ig || 0) + 1) % n)]; p.voit = W.voit(p.x, p.z, cx, cz); }
    let a = 0, places = 0; for (const p of G) { p.cache = p.voit === false ? (p.cache || 0) + dt : 0; const dx = p.x - cx, dz = p.z - cz; p.d = Math.hypot(dx, dz); p.av = (dx * C.fx + dz * C.fz) / (p.d || 1); if (p.lieu) places++; if (p.voit !== false && p.av > 0.72) a++; } this.nA = a; this.nPlaces = places;
  }
  /** Ceux qu'on ne voit plus (derrière à plus de 25 m, ou cachés depuis 3 s) laissent la place à d'autres, devant. */
  recycle(cible) {
    const G = this.gens; if (G.length < cible * 0.97 || this.nA >= this.voulA || (this.im & 1)) return; let b = null, m = 0;
    for (const p of G) { if (p.lieu || p.pan || p.fuite || p.arret > 0 || (p.f.vu && p.voit !== false)) continue; const derriere = p.av < 0.35 && p.d > 25, cache = p.cache > 3 && p.d > 14 && this.t - (p.ne || 0) > 11; if (!derriere && !cache) continue; const v = p.d * (1.4 - p.av) + Math.min(p.cache, 20) * 3; if (v > m) { m = v; b = p; } }
    if (!b) return; const g = b.groupe?.cercle ? b.groupe.l : null; if (g && g.some((q) => q.f.vu && q.voit !== false)) return; for (const q of g ? [...g] : [b]) this.ote(q);
  }
  nait(cam, premier) {
    const e = cam.matrixWorld.elements, cx = e[12], cz = e[14], a = this.endroit(cx, cz, premier); if (!a) return 0;
    const r = this.r(), q = a.q, lat = (this.r() * 2 - 1) * q.demi, sens = a.sens || (this.r() < 0.5 ? 1 : -1); const H = this.moment(); let n = r < H.seul ? 1 : r < H.seul + (1 - H.seul) * 0.74 ? 2 : 3; if (q.demi < 0.45) n = 1; else if (q.demi < 0.85) n = Math.min(2, n);
    if (n > 1 && (q.type === 'place' || q.type === 'pietonne') && this.r() < H.cercle) return this.cercle(a, n + (this.r() < 0.4 ? 1 : 0), lat);
    const agent = this.role.agent !== undefined && this.usage[this.role.agent] === 0 && this.r() < 0.03; const g = n > 1 ? { l: [], chef: null, parle: 0, t: 0 } : null; let v0 = 0;
    for (let i = 0; i < n; i++) { const av = agent ? this.role.agent : this.avatar(H.age < 1 && this.r() > H.age ? (a) => !a.age : null), o = g ? (i - (n - 1) / 2) * 0.70 : 0, c = Math.max(-q.demi, Math.min(q.demi, lat)), p0 = point(q, a.s, c + o); if (!this.degage(p0.x, p0.z)) { if (g?.l.length) break; return 0; } const p = this.met(av, p0.x, p0.z, Math.atan2(p0.dx * sens, p0.dz * sens)); if (!p) break; p.q = q; p.sens = sens; p.s = sens > 0 ? a.s : q.L - a.s; p.lat = c * sens; p.dl = o * sens; if (g) { p.groupe = g; g.l.push(p); g.chef = g.chef || p; if (i === 0) v0 = Math.min(p.but, 1.25); p.but = v0; p.style = v0 < 1.02 ? 'marche_lente' : 'marche'; } if (!g && !agent && !premier && H.court && p.k < H.court * 1.6 && !p.f.inf.age && this.pluie < 0.3) { p.style = 'course'; p.but = 2.9 + this.r() * 0.5; p.f.porte('sac', false); p.f.porte('manteau', false); p.f.porte('echarpe', false); } else if (!g) p.but *= H.vite; p.f.etat.joue(p.style); p.v = p.but; if (this.pluie > 0.25) this.abri(p); if (!g && !agent && !p.para) { if (p.k < 0.13) this.occupe(p, 'texto'); else if (p.k < 0.19) this.occupe(p, 'appel'); } }
    return n;
  }
  occupe(p, quoi) { p.occ = quoi; if (!quoi) { p.f.etat.haut(null); p.f.porte('telephone', false); this.abri(p); return; } p.f.porte('telephone', true); p.f.etat.haut(quoi, { masque: quoi === 'texto' ? 'haut' : 'brasD' }); if (quoi === 'texto') { p.but *= 0.85; } }
  abri(p) { const oui = this.pluie > 0.25 && !p.lieu && p.k * 7.3 % 1 < 0.62 && p.f.inf.options[6]; p.f.porte('parapluie', oui); p.para = oui; if (oui && !p.occ) p.f.etat.haut('parapluie', { masque: 'brasG' }); else if (!oui && !p.occ) p.f.etat.haut(null); }
  cercle(a, n, lat) { // petit groupe arrêté qui discute
    const W = this.ctx.monde, B = (x, z) => !!W.batimentA && [0, 1, 2, 3, 4, 5, 6, 7].some((k) => W.batimentA(x + Math.sin(k * 0.785) * 0.95, z + Math.cos(k * 0.785) * 0.95)); let c = point(a.q, a.s, lat < 0 ? -a.q.demi : a.q.demi); if (B(c.x, c.z)) { c = point(a.q, a.s, lat < 0 ? a.q.demi : -a.q.demi); if (B(c.x, c.z)) { c = point(a.q, a.s, 0); if (B(c.x, c.z)) return 0; } } if (!this.degage(c.x, c.z, 1.05)) return 0; const g = { l: [], cercle: true, t: 0, parle: 0 }, R = n < 3 ? 0.50 : 0.62, a0 = this.r() * 6.28; for (let i = 0; i < n; i++) { const t = a0 + i / n * Math.PI * 2 + (this.r() - 0.5) * 0.3, p = this.met(this.avatar(), c.x + Math.sin(t) * R, c.z + Math.cos(t) * R, t + Math.PI); if (!p) break; p.etat = 'cercle'; p.groupe = g; p.cap0 = p.cap; g.l.push(p); p.f.etat.joue(i ? this.choix(ECOUTE) : this.choix(PARLE)); } return n;
  }
  installe(l) { // quelqu'un à une place d'attente : terrasse, banc, vitrine, arrêt, serveur
    const T = l.type, assis = T === 'terrasse' || T === 'banc', av = T === 'serveur' && this.role.serveur !== undefined ? this.role.serveur : this.avatar(assis ? (a) => a.genre !== 'manteau' : null), p = this.met(av, l.x, l.z, l.cap || 0); if (!p) return; l.p = p; p.lieu = l; p.etat = assis ? 'assis' : 'attend'; p.cap0 = p.cap; if (l.y !== undefined) p.y = l.y; const e = p.f.etat, r = this.r();
    if (assis) { p.f.porte('sacados', false); p.f.porte('sac', false); if (p.f.inf.genre === 'manteau') p.f.porte('manteau', false); e.joue(T === 'banc' ? this.choix(['assis', 'assis2']) : this.choix(['attable', 'attable', 'attable2'])); if (r < 0.22) this.occupe(p, 'texto'); else if (T === 'terrasse' && r < 0.75) p.cause = true; }
    else if (T === 'serveur') e.joue('attente2'); else { e.joue(this.choix(T === 'vitrine' ? ['regarde', 'attente', 'attente3'] : ATTENTES)); if ((T === 'arret' && r < 0.4) || (T === 'file' && r < 0.3)) this.occupe(p, 'texto'); else if (T === 'arret' && r < 0.5) this.occupe(p, 'appel'); }
  }
  visible(x, z) { const s = this.F.sph; s.center.set(x, (this.ctx.monde.hAt(x, z) || 0) + 1, z); s.radius = 1.6; return this.F.fr.intersectsSphere(s); }
  // ---- chaque image ----
  maj(dt, cam) {
    if (!this.actif) return; const t0 = performance.now(), e = cam.matrixWorld.elements, cx = e[12], cz = e[14], G = this.gens; this.im++; const cible = Math.min(this.F.N.max - 6, Math.round(this.max * this.densite)); this.t = (this.t || 0) + dt; this.voulA = cible * 0.42; this.dApp = Math.max(38, this.portee * 0.5);
    if (this.px !== undefined && Math.hypot(cx - this.px, cz - this.pz) > 60) { for (let i = G.length - 1; i >= 0; i--) if (G[i] && Math.hypot(G[i].x - cx, G[i].z - cz) > this.portee * 0.75) this.ote(G[i]); this.premier = true; this.tPrem = 1.2; } this.px = cx; this.pz = cz; // la caméra a sauté ailleurs : on repeuple d'un coup
    this.recense(dt, cx, cz, e); { const o = this.obstacles || (this.obstacles = [{ x: 0, z: 0, r: 0.75 }]); o[0].x = cx; o[0].z = cz; } /* personne ne passe à travers la caméra */ if (this.premier) { this.tNeuf = 5; this.F.fr.setFromProjectionMatrix(this.F.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); }
    // places d'attente proches (quelques-unes par image)
    const L = this.lieux || [], nb = this.premier ? L.length : Math.min(L.length, 24); for (let k = 0; k < nb; k++) { this.il = ((this.il || 0) + 1) % L.length; const l = L[this.il], d = Math.hypot(l.x - cx, l.z - cz), taux = l.type === 'serveur' || l.type === 'file' ? 1 : (l.type === 'vitrine' ? 0.4 : l.type === 'arret' ? 0.75 : 0.62) * Math.min(1.2, this.densite) * (this.pluie > 0.25 && l.type !== 'arret' && l.type !== 'vitrine' ? 0.15 : 1); if (!l.p && l.h < taux && d < this.portee * 0.92 && this.nPlaces < cible * 0.34 && G.length < cible * 1.05 && (this.premier || this.tNeuf > 0 || this.t - l.t0 < 2.5 || d > this.dApp || !this.visible(l.x, l.z))) { this.installe(l); if (l.p) this.nPlaces++; } else if (l.p && d > this.portee * 1.05) this.ote(l.p); }
    for (let k = this.premier ? 400 : 2; k > 0 && G.length < cible; k--) this.nait(cam, this.premier); if (this.premier) this.premier = G.length < cible * 0.5 && (this.tPrem = (this.tPrem ?? 0) - dt) > 0;
    if (this.tNeuf > 0) this.tNeuf -= dt; this.recycle(cible); this.aFaire = 3; this.mobiles ||= []; this.mobiles.length = 0; const GV = this.gv || (this.gv = new Map()); for (const l of GV.values()) l.length = 0; if (GV.size > 900) GV.clear(); // véhicules : ceux qui roulent à part, tous rangés par cases de 10 m
    for (const v of this.vehicules) { if (Math.abs(v.vx || 0) + Math.abs(v.vz || 0) > 1.2) this.mobiles.push(v); const a0 = Math.floor((v.x - 4) / 10), a1 = Math.floor((v.x + 4) / 10), b0 = Math.floor((v.z - 4) / 10), b1 = Math.floor((v.z + 4) / 10); for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const k = a * 65536 + b; let l = GV.get(k); if (!l) GV.set(k, (l = [])); l.push(v); } }
    this.grille.clear(); for (const p of G) { const c = cle(p.x, p.z, 2.4), l = this.grille.get(c); if (l) l.push(p); else this.grille.set(c, [p]); }
    for (let i = G.length - 1; i >= 0; i--) { const p = G[i]; const d = Math.hypot(p.x - cx, p.z - cz); p.d = d; if (!p.lieu && (d > this.portee * 1.12 || (d > this.portee * 0.62 && !p.f.vu && G.length > cible)) || p.mort) { this.ote(p); continue; } if (this.joueur?.pied && d < 9) this.bouscule(p, this.joueur, dt); if (this.gens[i] !== p) continue; const loin = d > 48 && !p.pan; if (loin && (this.im + p.pg) & 1) { p.dtR = (p.dtR || 0) + dt; continue; } const dq = loin ? Math.min(0.1, dt + (p.dtR || 0)) : dt; p.dtR = 0; /* au loin : une image sur deux */ this.vit(p, dq); if (this.gens[i] === p) this.place(p, dq); }
    if (this.zone && (this.zone.t -= dt) <= 0) this.zone = null;
    this.ms += (performance.now() - t0 - this.ms) * 0.1;
  }
  vit(p, dt) {
    const e = p.f.etat; p.t += dt; if (p.pan && Panique.maj(this, p, dt)) return; if (typeof p.fuite === 'number') { p.fuite = null; p.pr = p.tg = 1.2; p.rl = p.alt ? 0.9 : -0.9; p.dev += p.alt ? 0.4 : -0.4; } if (p.fuite) { this.fuit(p, dt); return; } if (p.d < 40 || (this.im + p.pg) % 4 === 0) if (this.danger(p)) return;
    if (p.etat === 'marche') this.marche(p, dt); else if (p.etat === 'cercle') this.discute(p, dt); else if (p.etat === 'attend' || p.etat === 'assis') this.patiente(p, dt); else if (p.etat === 'reagit') { p.v = 0; this.croise(p, false, dt); if (p.t > p.duree) { p.etat = p.avant; p.t = 0; if (p.etat === 'marche') { p.arret = 0; } else e.joue(p.clip0 || 'attente'); } }
    p.f.parle = p.f.etat.nom?.startsWith('parle') || p.cause && p.tour || p.occ === 'appel';
  }
  danger(p) {
    let m = this.menace ? this.menace(p.x, p.z) : null; if (!m) m = this.vehiculeProche(p); if (!m) return false; const l = Math.hypot(m.x, m.z) || 1; const u = m.urgence ?? 1; if (u < 0.15) return false;
    p.avant = p.avant && p.etat === 'reagit' ? p.avant : p.etat; p.clip0 = p.f.etat.nom; p.fuite = { x: m.x / l, z: m.z / l, t: 0.55 + 0.5 * u, v: 2.4 + 2.6 * u }; if (p.occ) this.occupe(p, null); p.f.etat.ik = null; p.ck = null; if (p.etat === 'assis') { p.fuite = null; return false; } p.f.etat.haut(null); p.f.etat.joue(u > 0.6 ? 'sprint' : 'course', { fondu: 0.12, t: 0 }); return true;
  }
  /** Voiture qui arrive sur la personne : direction où s'écarter. */
  vehiculeProche(p) {
    for (const v of this.mobiles || this.vehicules) { const dx = p.x - v.x, dz = p.z - v.z, d2 = dx * dx + dz * dz; if (d2 > 900) continue; const sp = Math.hypot(v.vx || 0, v.vz || 0); if (sp < 1.2) continue; const ux = v.vx / sp, uz = v.vz / sp, av = dx * ux + dz * uz, la = -dx * uz + dz * ux, w = (v.w || 1.9) / 2 + 0.75; if (av < -1 || av > 3 + sp * 1.35 || Math.abs(la) > w) continue; const s = la >= 0 ? 1 : -1; return { x: -uz * s, z: ux * s, urgence: Math.min(1, 0.35 + (1 - av / (3 + sp * 1.35)) * 0.9) }; } return null;
  }
  fuit(p, dt) {
    const f = p.fuite; f.t -= dt; p.v += (f.v - p.v) * Math.min(1, dt * 9); p.cap += ecart(Math.atan2(f.x, f.z), p.cap) * Math.min(1, dt * 12); const nx = p.x + f.x * p.v * dt, nz = p.z + f.z * p.v * dt, W = this.ctx.monde; if (W.batimentA && W.batimentA(nx + f.x * 0.3, nz + f.z * 0.3)) { const q = f.x; f.x = p.alt ? f.z : -f.z; f.z = p.alt ? -q : q; } else { p.x = nx; p.z = nz; } this.cadence(p, 'fuite'); if (f.t > 0) return; const v = this.vehiculeProche(p); if (v) { f.t = 0.3; return; }
    p.fuite = null; p.etat = 'reagit'; p.t = 0; p.v = 0; if (p.avant === 'assis' || p.avant === 'attend') { p.avant = 'marche'; if (p.lieu) { p.lieu.p = null; p.lieu = null; } } if (p.avant === 'cercle') p.avant = 'marche'; if (p.avant === 'marche' && !p.q) this.raccroche(p); p.duree = p.k < 0.62 ? 2.2 + p.k * 3 : 0.6; if (p.k < 0.62) { p.cap = Math.atan2(-f.x, -f.z); p.f.etat.joue(p.k < 0.42 ? 'proteste' : 'fache', { fondu: 0.25 }); } else p.f.etat.joue('attente', { fondu: 0.25 });
  }
  /** tronçon le plus proche d'un point (par cases de 48 m) : [tronçon, abscisse, distance] */
  proche(x, z) { let b = null, m = 1e9; const i0 = Math.floor(x / 48), j0 = Math.floor(z / 48); for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) for (const { q } of this.cases?.get(i * 73856093 ^ j * 19349663) || []) if (q.ok !== false) for (let k = 0; k < q.cum.length - 1; k++) { const ax = q.pts[k * 2], az = q.pts[k * 2 + 1], ex = q.pts[k * 2 + 2] - ax, ez = q.pts[k * 2 + 3] - az, L = ex * ex + ez * ez || 1, u = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L)), d = Math.hypot(x - ax - ex * u, z - az - ez * u); if (d < m) { m = d; b = [q, q.cum[k] + Math.sqrt(L) * u, d]; } } return b; }
  horsRoute(p) { const c = p.q && point(p.q, p.sens > 0 ? p.s : p.q.L - p.s); return !c || Math.hypot(c.x - p.x, c.z - p.z) > p.q.demi + 3; }
  /** choisit le sens du tronçon qui éloigne du danger */
  demiTourLoin(p, N) { const s = p.sens > 0 ? p.s : p.q.L - p.s, a = point(p.q, Math.max(0, s - 4)), b = point(p.q, Math.min(p.q.L, s + 4)), da = Math.hypot(a.x - N.x, a.z - N.z), db = Math.hypot(b.x - N.x, b.z - N.z); p.sens = db >= da ? 1 : -1; p.s = p.sens > 0 ? s : p.q.L - s; p.sv = null; p.lat = Math.max(-p.q.demi, Math.min(p.q.demi, (p.k - 0.5) * 2 * p.q.demi)); p.dl = 0; }
  /** point de trottoir à 30-60 m, plutôt loin de X */
  loinDe(x, z, X) { let b = null, m = -1e9; for (let k = 0; k < 8; k++) { const a = this.arete(x, z, 18, 60); if (!a) continue; const s = (X ? Math.hypot(a.x - X.x, a.z - X.z) : 0) + this.r() * 12; if (s > m) { m = s; b = a; } } return b; }
  /** Danger soudain (tir, explosion, bagarre) : chacun réagit selon sa distance et son caractère. force : 0.4 dispute, 1 coup de feu, 2 explosion */
  alarme(x, z, { rayon = 60, force = 1, mode = null } = {}) { let n = 0; for (const p of this.gens) { const d = Math.hypot(p.x - x, p.z - z); if (d > rayon || p.mort || (d > rayon * 0.6 && this.r() < 0.35)) continue; Panique.commence(this, p, x, z, force, mode); n++; } if (force >= 1) this.zone = { x, z, r: Math.min(55, rayon * 0.7), t: 22 }; return n; }
  /** un témoin appelle la police (événement « temoin ») */
  telephone(p, duree = 8) { if (p.pan) Panique.fin(this, p); p.f.etat.haut(null); p.but0 = p.but; this.occupe(p, 'appel'); p.arret = duree; p.tAppel = duree; }
  crie(p) { this.bus?.emet('cri', { x: p.x, y: p.y + 1.6, z: p.z, e: p.entite, genre: 'peur', sexe: p.f.sq.nom }); }
  /** bond de côté devant une voiture de la circulation */
  ecarte(p, v) { const s = Math.sin(v.cap), c = Math.cos(v.cap), w = (p.x - v.x) * c - (p.z - v.z) * s, k = w >= 0 ? 1 : -1, m = Math.max(0, (v.l || 1.8) / 2 + 0.35 - Math.abs(w)); p.x += c * k * m * 0.6; p.z -= s * k * m * 0.6; p.avant = p.etat === 'reagit' ? p.avant : p.etat === 'assis' ? 'marche' : p.etat; p.clip0 = p.f.etat.nom; if (p.occ) this.occupe(p, null); p.f.etat.haut(null); p.f.etat.ik = null; p.ck = null; p.fuite = { x: c * k, z: -s * k, t: 0.7, v: 3.6 }; p.f.etat.joue('sprint', { fondu: 0.12, t: 0 }); }
  /** le joueur bouscule quelqu'un */
  bouscule(p, J, dt) { const dx = p.x - J.x, dz = p.z - J.z, d = Math.hypot(dx, dz) || 1e-3; if (d > 0.52 || Math.abs(p.y - J.y) > 1.2) return; const k = (0.52 - d) / d; p.x += dx * k; p.z += dz * k; if ((p.tBouscule || 0) > p.t && p.tBouscule - p.t < 3) return; p.tBouscule = p.t + 1.2; const v = Math.hypot(J.vx || 0, J.vz || 0); if (v > 4.1 && this.promeut) { const a = this.promeut(p); if (a) { const vx = J.vx / v, vz = J.vz / v; if (v > 5 && a.k < 0.5) a.encaisse({ type: 'choc', degats: 2, force: 2.4, dx: vx, dy: 0.1, dz: vz, x: a.x, y: a.y + 1.1, z: a.z, de: J.entite }); else a.actions.chancelle(vx, vz, 1.7); a.civil?.touche({ type: 'choc', degats: 2, de: J.entite }); this.bus?.emet('bouscule', { e: a.entite, v }); } return; } p.rl = ecart(Math.atan2(-dx, -dz), p.cap); p.pr = p.tg = 1.6; p.dev += p.alt ? 0.35 : -0.35; void dt; }
  raccroche(p) { let b = this.proche(p.x, p.z), m = 1e9; if (!b) for (const q of this.aretes) { if (!POIDS[q.type]) continue; for (let i = 0; i < q.cum.length; i++) { const d = Math.hypot(q.pts[i * 2] - p.x, q.pts[i * 2 + 1] - p.z); if (d < m) { m = d; b = [q, q.cum[i]]; } } } if (!b) { p.mort = true; return; } p.q = b[0]; p.s = b[1]; p.sens = 1; p.lat = 0; p.dl = 0; if (p.groupe) { p.groupe.l = p.groupe.l.filter((x) => x !== p); p.groupe = null; } }
  /** Choisit la suite au bout d'un tronçon. */
  suite(p) {
    const n = this.noeuds[p.sens > 0 ? p.q.b : p.q.a], a = point(p.q, p.sens > 0 ? p.q.L : 0), dx = a.dx * p.sens, dz = a.dz * p.sens; let tot = 0, b = null; for (const q of n.l) { if ((q === p.q && n.l.length > 1) || !this.ouvert(q)) continue; const s = this.noeuds[q.a] === n ? 1 : -1, t = point(q, s > 0 ? 0 : q.L), c = p.pan ? this.eloigne(q, s, p.pan) : (t.dx * dx + t.dz * dz) * s; if (q === p.q) { b = { q, s: -p.sens }; break; } const w = Math.exp(c * 1.3) * (q.type === 'passage' ? 0.55 : q.type === 'pietonne' ? 1.5 : 1); tot += w; if (this.r() * tot < w) b = { q, s }; } return b || { q: p.q, s: -p.sens }; // impasse : on revient sur ses pas
  }
  /** note d'un tronçon pour quelqu'un qui fuit : s'éloigne-t-on du danger ? */
  eloigne(q, s, N) { const a = point(q, s > 0 ? 0 : q.L), b = point(q, s > 0 ? Math.min(q.L, 25) : Math.max(0, q.L - 25)); return Math.max(-2, Math.min(2.5, (Math.hypot(b.x - N.x, b.z - N.z) - Math.hypot(a.x - N.x, a.z - N.z)) / 6)); }
  marche(p, dt) {
    const g = p.groupe, chef = g && g.chef && g.chef !== p && g.chef.etat === 'marche' ? g.chef : null; let v = p.but; const q = p.q; if (!q) { this.raccroche(p); return; }
    // point visé, un peu en avant sur le tronçon
    const dl = p.dl || 0, lo = this.esquive(p, Math.max(-q.demi, Math.min(q.demi, p.lat)) + dl + p.dev, dt); let lat = Math.max(-q.demi, Math.min(q.demi, p.lat)) + dl + p.dev + lo, c = pointR(q, p.sens > 0 ? p.s : q.L - p.s, lat * p.sens), dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz); let garde = 0; const vise = 0.9 + v * 0.35;
    while (d < vise && garde++ < 40) {
      if (p.s >= p.q.L) { if (!p.sv) p.sv = chef && chef.passe && chef.passe.de === p.q ? { q: chef.passe.q, s: chef.passe.s } : this.suite(p); const n = p.sv; if (!n) { p.mort = true; return; }
        if (n.q.type === 'passage' && !p.pan && !this.peutTraverser(n.q.o)) { p.bloc = 0.4; break; } p.passe = { de: p.q, q: n.q, s: n.s }; p.q = n.q; p.sens = n.s; p.s = 0; p.sv = null; p.traverse = n.q.type === 'passage'; if (n.q.demi < 0.6) p.dl = dl * 0.55; else if (g) p.dl = Math.sign(dl) * Math.max(Math.abs(dl), Math.abs(dl) > 0.01 ? (g.l.length > 2 ? 0.7 : 0.35) : 0); }
      p.s = Math.min(p.q.L, p.s + 0.2); lat = Math.max(-p.q.demi, Math.min(p.q.demi, p.lat)) + (p.dl || 0) + p.dev + lo; c = pointR(p.q, p.sens > 0 ? p.s : p.q.L - p.s, lat * p.sens); dx = c.x - p.x; dz = c.z - p.z; d = Math.hypot(dx, dz); if (p.s >= p.q.L && d < vise) continue; 
    }
    if (p.bloc > 0) { p.bloc -= dt; if (d < 0.55) v = 0; else v = Math.min(v, 0.5 + d); } if (p.traverse) { v = Math.max(v, 1.45); if (!this.peutTraverser(p.q.o)) v = 2.5; } if (p.kp && p.d < 32) v *= p.kp; if (p.arret > 0) { p.arret -= dt; v = 0; } if (p.coince > 0) { p.coince -= dt; v *= 0.6; }
    if (chef) { const e = (chef.x - p.x) * Math.sin(chef.cap) + (chef.z - p.z) * Math.cos(chef.cap); v *= Math.max(0.55, Math.min(1.3, 1 + e * 0.6)); if (chef.v < 0.2 && e < 0.4) v = 0; }
    // voisins : on se décale, on ralentit derrière quelqu'un
    const sc = Math.sin(p.cap), cc = Math.cos(p.cap); let pousse = 0, frein = 1; if (p.d < 70) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = this.grille.get(cle(p.x + i * 2.4, p.z + j * 2.4, 2.4)); if (l) for (const o of l) { if (o === p || (g && o.groupe === g)) continue; const ax = o.x - p.x, az = o.z - p.z, av = ax * sc + az * cc, co = ax * cc - az * sc; if (av < -0.3 || av > 2.6 || Math.abs(co) > 0.78) continue; const face = Math.cos(o.cap - p.cap) < 0.3 || o.v < 0.2, f = (1 - Math.max(0, av) / 2.6) * (1 - Math.abs(co) / 0.78); pousse -= (Math.abs(co) < 0.08 ? (face ? 1 : p.alt ? 1 : -1) : Math.sign(co)) * f * (face ? 2.6 : 1.3); if (av > 0 && av < 1.0 && Math.abs(co) < 0.42) frein = Math.min(frein, face ? 0.45 : Math.max(0.15, o.v / Math.max(0.3, p.but) * 0.9)); } }
    for (const o of this.obstacles || []) { const ax = o.x - p.x, az = o.z - p.z, av = ax * sc + az * cc, co = ax * cc - az * sc, r = o.r + 0.35; if (av > -0.3 && av < 2.4 + r && Math.abs(co) < r) pousse -= (Math.sign(co) || 1) * (1 - Math.abs(co) / r) * 3; }
    p.dev += (-pousse * -1 * dt) * 1.0; p.dev *= Math.exp(-dt * 0.55); const lc = Math.max(-p.q.demi, Math.min(p.q.demi, p.lat)), lim = Math.max(0.2, p.q.demi + 0.25 - Math.abs(lc)); p.dev = Math.max(-p.q.demi - 0.2 - lc, Math.min(p.q.demi + 0.2 - lc, p.dev)); if (Math.abs(p.dev) > lim + 1.5) p.dev *= 0.9; v *= frein;
    const vc = Math.atan2(dx, dz), da = d > 0.05 ? ecart(vc, p.cap) : 0; if (Math.abs(da) > 1.1 && v > 0) v *= 0.45; p.cap += Math.max(-dt * 3.2, Math.min(dt * 3.2, da * Math.min(1, dt * 5))); p.v += Math.max(-dt * 3.5, Math.min(dt * (p.pan ? 6 : 2.6), v - p.v)); if (v === 0 && p.v < 0.12) p.v = 0; { const k = p.v * dt * this.elan(p, dt); p.x += Math.sin(p.cap) * k; p.z += Math.cos(p.cap) * k; } this.cadence(p);
    // gestes en marchant
    const e = p.f.etat; if (g && !p.occ && !p.para) { g.t -= dt / g.l.length; if (g.t < 0) { g.t = 3 + this.r() * 5; g.parle = this.r() < 0.75 ? (this.r() * g.l.length) | 0 : -1; } const moi = g.l[g.parle] === p, vo = g.l[(g.l.indexOf(p) + 1) % g.l.length]; p.cause = true; p.tour = moi; if (moi && p.v > 0.3) e.haut('parle2', { poids: 0.62 }); else e.haut(null); if (vo && vo !== p) { const a = ecart(Math.atan2(vo.x - p.x, vo.z - p.z), p.cap); this.regarde(p, Math.abs(a) < 2 && g.parle >= 0 ? a * 0.55 : 0, 0, dt); } } else { if (p.pr === undefined) p.pr = 0; p.pr -= dt; if (p.pr < 0) { p.pr = 2 + this.r() * 6; p.rl = this.r() < 0.4 ? (this.r() - 0.5) * 1.3 : 0; } this.regarde(p, p.occ === 'texto' ? 0 : p.rl || 0, 0, dt); }
  }
  /** À chaque instant du cycle, le corps avance comme le pied posé le demande (de près ; au loin, vitesse constante). */
  elan(p, dt) { if (p.d > 45 || p.v < 0.25) return 1; const e = p.f.etat, a = e.a; if (!a || e.source || !a.vitesse) return 1; const P = this.F.anims.profil(a, p.f.sq); if (!P) return 1; const f = (e.ta + dt * e.va * 0.5) * a.fps, i = Math.floor(f), n = P.length, u = P[((i % n) + n) % n], v = P[(((i + 1) % n) + n) % n]; return u + (v - u) * (f - i); }
  /** Accorde l'animation à la vitesse réelle : jamais de glissade. */
  cadence(p, mode) {
    const e = p.f.etat, A = this.F.anims, k = p.f.ech * p.f.sq.ratio; if (p.v < 0.18 && mode !== 'fuite') { if (e.nom !== p.repos) { p.repos = p.repos || this.choix(ATTENTES); e.joue(p.repos, { fondu: 0.28 }); } return; }
    let n = p.style; const v0 = A.clip(n, p.f.sq).vitesse * k; if (p.pan && mode !== 'fuite') n = p.v > 4 ? 'sprint' : p.v > 2.75 ? 'course' : p.v > 1.75 ? 'trottine' : 'marche_vive'; else if (mode === 'fuite') n = p.fuite.v > 3.9 ? 'sprint' : 'course'; else if (p.v > v0 * 1.28) n = p.v > 2.9 ? 'course' : p.v > 1.95 ? 'trottine' : 'marche_vive'; else if (p.v < v0 * 0.62) n = 'marche_lente';
    const c = A.clip(n, p.f.sq), en = e.a; if (en !== c && en?.vitesse && mode !== 'fuite') { const r = p.v / (en.vitesse * k); if (r > 0.72 && r < 1.22) { e.va = r; return; } } e.joue(n, { fondu: 0.25, phase: !!en?.vitesse }); e.va = Math.max(0.45, p.v / (c.vitesse * k));
  }
  regarde(p, l, t, dt) { const e = p.f.etat, k = Math.min(1, dt * 3.5); e.lacet += (Math.max(-1.1, Math.min(1.1, l)) - e.lacet) * k; e.tangage += (t - e.tangage) * k; e.regardX = Math.max(-0.4, Math.min(0.4, l - e.lacet)); }
  /** Bras croisés, en fondu. */
  croise(p, oui, dt) { const e = p.f.etat; if (oui && !p.ck) { p.ck = brasCroises(p.f.seg & 8 ? 0.045 : 0.012); p.cw = 0; } if (!p.ck) return; p.cw = Math.max(0, Math.min(1, p.cw + (oui ? dt : -dt) * 2.2)); const w = p.cw * p.cw * (3 - 2 * p.cw); for (const m of p.ck.membres) m.poids = w; e.ik = w > 0 ? p.ck : null; if (w === 0) p.ck = null; }
  discute(p, dt) {
    const g = p.groupe; if (!g || g.l.length < 2) { p.etat = 'marche'; p.groupe = null; this.raccroche(p); return; } if (g.l[0] === p) { g.t -= dt; if (g.t < 0) { g.t = 4 + this.r() * 6; g.parle = (this.r() * g.l.length) | 0; g.l.forEach((o, i) => o.f.etat.joue(i === g.parle ? this.choix(PARLE) : this.choix(ECOUTE), { fondu: 0.6 })); } }
    this.croise(p, g.l[g.parle] !== p && p.k > 0.55 && !p.para, dt); const o = g.l[g.parle] === p ? g.l[(g.parle + 1) % g.l.length] : g.l[g.parle]; if (o && o !== p) this.regarde(p, ecart(Math.atan2(o.x - p.x, o.z - p.z), p.cap), 0, dt);
  }
  patiente(p, dt) {
    const e = p.f.etat, l = p.lieu; if (p.etat === 'attend') this.croise(p, p.k > 0.72 && !p.occ && !p.para && l?.type !== 'serveur', dt); p.tg = (p.tg ?? this.r() * 5) - dt; if (p.tg < 0) { p.tg = 4 + this.r() * 8; p.rl = (this.r() - 0.5) * 1.1; if (p.cause && !p.occ) { p.tour = this.r() < 0.5; e.haut(p.tour ? this.choix(PARLE) : this.r() < 0.4 && l?.type === 'terrasse' ? 'boit' : null, { poids: p.tour ? 0.85 : 0.9, masque: p.tour ? 'bras' : 'brasD' }); } else if (p.etat === 'attend' && !p.occ && l?.type !== 'vitrine') e.joue(this.choix(ATTENTES), { fondu: 0.7 }); } this.regarde(p, p.occ === 'texto' ? 0 : l?.type === 'vitrine' ? (p.rl || 0) * 0.5 : p.rl || 0, l?.type === 'vitrine' ? -0.08 : 0, dt);
  }
  /** Réaction collective : 'applaudit', 'proteste', 'salue', 'photo' autour d'un point. */
  reagit(quoi, x, z, rayon = 14, duree = 4) { for (const p of this.gens) { const d = Math.hypot(p.x - x, p.z - z); if (d > rayon || p.fuite || p.etat === 'assis' || this.r() < 0.25) continue; p.avant = p.etat === 'reagit' ? p.avant : p.etat; p.clip0 = p.f.etat.nom; p.etat = 'reagit'; p.t = 0; p.duree = duree * (0.7 + this.r() * 0.6); p.v = 0; p.cap = Math.atan2(x - p.x, z - p.z); if (p.occ) this.occupe(p, null); p.f.etat.haut(null); p.f.etat.ik = null; p.ck = null; p.f.etat.joue(quoi, { fondu: 0.35 }); } }
  /** Passants à moins de r mètres. Mettre `fuite = secondes` sur l'un d'eux le fait sursauter (voir vit). */
  proches(x, z, r = 12) { return this.gens.filter((p) => Math.hypot(p.x - x, p.z - z) < r); }
  /** Klaxon : les gens regardent, ceux de devant s'écartent. */
  klaxon(x, z, rayon = 12) { for (const p of this.gens) if (Math.hypot(p.x - x, p.z - z) < rayon) { p.rl = ecart(Math.atan2(x - p.x, z - p.z), p.cap); p.pr = p.tg = 1.5; p.dev += p.alt ? 0.5 : -0.5; } }
  /** de près : pied posé = pied immobile (pas.js) */
  appuie(p, dt) {
    const f = p.f, e = f.etat; let q = p.pas; const oui = p.d < 24 && f.vu && p.v > 0.28 && !p.lieu && !!e.a?.vitesse && !e.source; if (!q) { if (!oui || e.ik || !dt) return; q = p.pas = new Pas(p, this.ctx); q.t = p.tt = 0; } p.tt += dt; q.k = Math.max(0, Math.min(1, q.k + (oui ? dt : -dt) * 5)); if (q.k > 0) { if (!e.ik) e.ik = q.ik; } else { if (e.ik === q.ik) e.ik = null; p.pas = null; }
  }
  place(p, dt) {
    const lv = this.gv ? this.gv.get(Math.floor(p.x / 10) * 65536 + Math.floor(p.z / 10)) : this.vehicules; if (lv) for (const v of lv) { const dx = p.x - v.x, dz = p.z - v.z; if (dx * dx + dz * dz > 49) continue; const s = Math.sin(v.cap || 0), c = Math.cos(v.cap || 0), a = dx * s + dz * c, b = dx * c - dz * s, L = (v.l || 4.3) / 2 + 0.30, W = (v.w || 1.8) / 2 + 0.30; if (Math.abs(a) < L && Math.abs(b) < W) { if (W - Math.abs(b) < L - Math.abs(a)) { const k = (W - Math.abs(b)) * (b < 0 ? -1 : 1); p.x += c * k; p.z -= s * k; } else { const k = (L - Math.abs(a)) * (a < 0 ? -1 : 1); p.x += s * k; p.z += c * k; } } } // jamais dans une voiture
    const f = p.f, h = this.ctx.monde.hAt; if (!p.lieu || p.lieu.y === undefined) { const W = this.ctx.monde, y = (p.d < 45 && dt && W.h ? W.h(p.x, p.z, p.y) : h(p.x, p.z)) || 0; /* de près : la hauteur exacte du sol dessiné */ p.y += Math.abs(y - p.y) > 1.2 || !dt ? y - p.y : (y - p.y) * Math.min(1, dt * 12); } f.x = p.x; f.z = p.z; f.cap = p.cap; this.appuie(p, dt); f.y = p.y + (p.pas ? p.pas.bas * p.pas.k : 0); const E = p.entite; if (E) { E.x = p.x; E.y = p.y; E.z = p.z; E.cap = p.cap; E.vx = Math.sin(p.cap) * p.v; E.vz = Math.cos(p.cap) * p.v; E.h = p.pan && (p.pan.mode === 'baisse' || p.pan.mode === 'couche') ? 0.9 : p.etat === 'assis' ? 1.3 : 1.72 * f.ech; }
    if (p.d < 32 && (this.im + p.pg) % 5 === 0) { const e = 0.35, gx = ((h(p.x + e, p.z) || 0) - (h(p.x - e, p.z) || 0)) / (2 * e), gz = ((h(p.x, p.z + e) || 0) - (h(p.x, p.z - e) || 0)) / (2 * e), s = Math.sin(p.cap), c = Math.cos(p.cap), M = p.pas ? 0.28 * (1 - p.pas.k) : 0.28, b = (v) => Math.max(-M, Math.min(M, v)), q = f.etat.pente; q[0] += (b(gx * c - gz * s) - q[0]) * 0.4; q[1] += (b(gx * s + gz * c) - q[1]) * 0.4; { const m = gx * s + gz * c, w = m > 0.1 ? 1 - Math.min(0.42, (m - 0.1) * 1.05) : m < -0.1 ? 1 - Math.min(0.34, (-m - 0.1) * 0.85) : 1; p.kp = (p.kp ?? 1) + (w - (p.kp ?? 1)) * 0.4; } /* foulée plus courte dans les escaliers */ }
  }
  ambiance(a) { const avant = this.pluie > 0.25; this.pluie = a.pluie || 0; if (avant !== this.pluie > 0.25) for (const p of this.gens) this.abri(p); }
}
const T = { x: 0, z: 0, dx: 0, dz: 1 };
/** Point à l'abscisse s d'un tronçon, décalé de lat vers la gauche du sens a -> b. */
const point = (q, s, lat) => ({ ...pointR(q, s, lat) });
/** même chose, dans un objet réutilisé (boucle de chaque image) */
function pointR(q, s, lat = 0) { const c = q.cum, p = q.pts; let i = 0; const n = c.length - 1; while (i < n - 1 && c[i + 1] < s) i++; const L = c[i + 1] - c[i] || 1, t = Math.min(1, Math.max(0, (s - c[i]) / L)), dx = (p[i * 2 + 2] - p[i * 2]) / L, dz = (p[i * 2 + 3] - p[i * 2 + 1]) / L; if (q.dec) lat += q.dec; T.x = p[i * 2] + dx * L * t + dz * lat; T.z = p[i * 2 + 1] + dz * L * t - dx * lat; T.dx = dx; T.dz = dz; return T; }
const cle = (x, z, c) => Math.floor(x / c) * 73856093 ^ Math.floor(z / c) * 19349663;
const hasard = (i) => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); };
function alea(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
