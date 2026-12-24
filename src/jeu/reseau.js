// Graphe des rues : nœuds, tronçons, sens uniques, feux. Lit public/ville/reseau.json, ou le réseau de secours (ancien city.json).
import { Segments, cumule, pointSur, borne, decale, ecartAngle } from './outils.js';

export const VITESSE = [13.5, 12.5, 11.5, 10, 8.5, 8, 5.2, 4.5, 3, 2];        // m/s par type de voie (0 rapide … 7 service, 8 piétonne, 9 passerelle)
const LARGEUR = [13, 11, 9.5, 8, 7, 6.5, 5.5, 4, 6.5, 3.6];
const tmp = [0, 0, 0, 0];

export class Reseau {
  /** brut : { e, nodes, names, signals } en décimètres, y vers le nord ; en plus dans reseau.json, en mètres : feux, stationnements, arrets, pietons */
  constructor(brut) {
    this.nodes = []; this.edges = []; this.sigs = []; this.lis(brut); this.brutFeux = brut.feux || null; this.prepare();
    this.pietons = brut.pietons?.aretes?.length ? brut.pietons : null; this.stationnements = brut.stationnements?.length ? brut.stationnements : null; this.arrets = brut.arrets || null; this.brutFeux = null;
  }
  /** réseau des trottoirs, escaliers et rues piétonnes, sous la même forme, pour le GPS à pied */
  static dePietons(P) {
    const R = new Reseau({ nodes: [], e: [], names: [''], signals: [] }); R.nodes = P.noeuds.map(([x, z]) => ({ x, z })); R.edges = P.aretes.map((a) => ({ t: a.type === 'passage' ? 5 : 8, name: '', o: 0, l: 0, width: a.largeur || 2, b: 0, a: a.a, b2: a.b, pts: Float32Array.from(a.points.flat()) })); R.sigs = []; R.brutFeux = null; R.prepare(); return R;
  }
  lis(C) {
    const U = 0.1;
    this.nodes = C.nodes.map((n) => ({ x: n[0] * U, z: -n[1] * U }));
    this.edges = C.e.map(([t, n, o, l, w, b, a, b2, fl, tunnel]) => {
      const pts = new Float32Array(fl.length); for (let i = 0; i < fl.length; i += 2) { pts[i] = fl[i] * U; pts[i + 1] = -fl[i + 1] * U; }
      const width = borne(w > 0 ? w * U : l > 0 ? l * 3.1 + 1.2 : LARGEUR[t], t === 9 ? 2.6 : 3.4, t === 9 ? 5 : 18);
      return { t, name: C.names[n], o, l, width, b, a, b2, pts, tunnel: !!tunnel };
    });
    for (let i = 0; i < C.signals.length; i += 2) this.sigs.push([C.signals[i] * U, -C.signals[i + 1] * U]);
  }
  prepare() {
    const N = this.nodes; let x0 = 1e9, z0 = 1e9;
    for (const n of N) { n.deg = 0; n.r = 0; n.t = 9; n.out = []; n.tous = []; n.feux = false; n.dedans = []; x0 = Math.min(x0, n.x); z0 = Math.min(z0, n.z); }
    this.hash = new Segments(30, x0 - 60, z0 - 60);
    this.edges.forEach((e, idx) => {
      e.idx = idx; e.cum = cumule(e.pts); e.len = e.cum[e.cum.length - 1]; e.sigs = e.sigs || []; e.files = [null, null];
      for (const k of [e.a, e.b2]) { const n = N[k]; n.deg++; if (e.t <= 7) n.r = Math.max(n.r, e.width / 2); n.t = Math.min(n.t, e.t); }
      N[e.a].tous.push({ e, dir: 1, o: e.b2 }); N[e.b2].tous.push({ e, dir: -1, o: e.a });
      if (e.t <= 7 && e.len > 1) { N[e.a].out.push({ e, dir: 1, o: e.b2 }); if (!e.o) N[e.b2].out.push({ e, dir: -1, o: e.a }); }
      const p = e.pts; for (let i = 0; i < p.length / 2 - 1; i++) this.hash.ajoute(p[i * 2], p[i * 2 + 1], p[i * 2 + 2], p[i * 2 + 3], idx * 4096 + Math.min(i, 4095));
    });
    // feux : rattachés au tronçon le plus proche ; phase 0 = axe nord-sud, 1 = est-ouest
    this.feux = [];
    if (this.brutFeux) for (const q of this.brutFeux) { const e = this.edges[q.e]; if (!e) continue; const f = { x: q.x, z: q.z, s: Math.min(q.s, e.len), e, phase: Math.abs(q.t[1]) > 0.707 ? 0 : 1, id: q.id, sens: q.sens }; e.sigs.push(f); this.feux.push(f); const bout = f.s < e.len / 2 ? e.a : e.b2; if (Math.min(f.s, e.len - f.s) < 26) N[bout].feux = true; }
    else for (const [x, z] of this.sigs) {
      const q = this.proche(x, z, 9, (e) => e.t <= 7); if (!q) continue;
      const e = q.e; pointSur(e.pts, e.cum, q.s, tmp);
      const f = { x, z, s: q.s, e, phase: Math.abs(tmp[3]) > 0.707 ? 0 : 1, id: this.feux.length };
      e.sigs.push(f); this.feux.push(f);
      const bout = q.s < e.len / 2 ? e.a : e.b2; if (Math.min(q.s, e.len - q.s) < 26) N[bout].feux = true;
    }
  }
  /** tronçon le plus proche : { e, s, d } */
  /** rue la plus proche. Les tunnels ne comptent que si le joueur est dessous (`sousTerre`, tenu par index.js) : au-dessus, sur la colline, on ne les voit pas */
  proche(x, z, rayon = 60, filtre = null) {
    const S = this.hash.s, M = this.hash.meta, dessous = this.sousTerre; let bd = rayon, bi = -1, bt = 0;
    this.hash.autour(x, z, rayon, (id) => {
      const o = this.edges[Math.floor(M[id] / 4096)]; if ((o.tunnel && !dessous) || (filtre && !filtre(o))) return;
      const ax = S[id * 4], az = S[id * 4 + 1], ex = S[id * 4 + 2] - ax, ez = S[id * 4 + 3] - az, t = borne(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1);
      const d = Math.hypot(x - ax - ex * t, z - az - ez * t); if (d < bd) { bd = d; bi = id; bt = t; }
    });
    if (bi < 0) return null;
    const e = this.edges[Math.floor(M[bi] / 4096)], i = M[bi] % 4096;
    return { e, s: e.cum[i] + bt * (e.cum[Math.min(i + 1, e.cum.length - 1)] - e.cum[i]), d: bd };
  }
  /** nombre de files dans un sens */
  nbFiles(e) { const n = e.o ? borne(e.l || Math.round(e.width / 3.4), 1, 3) : e.l >= 4 ? 2 : 1; return e.lu ? Math.min(n, Math.max(1, Math.floor(e.lu / (e.o ? 2.6 : 5.2)))) : n; }
  /** partie roulée d'une rue, une fois les voitures garées mises de côté : milieu (ax, mètres à droite du tracé) et largeur (lu) */
  axe(e, ax, lu) { e.ax = ax; e.lu = lu; e.files = []; e.pv = Math.abs(ax) > 0.15 ? decale(e.pts, ax) : null; }
  /** ligne suivie par une file (dir = 1 ou -1, k = 0 à droite) : { pts, cum, len }, raccourcie aux carrefours */
  file(e, dir, k = 0) {
    if (!e.gar) this.avant?.(e); const cle = (dir > 0 ? 0 : 1); let F = e.files[cle]; if (!F) F = e.files[cle] = [];
    if (F[k]) return F[k];
    let p = e.pts;
    if (dir < 0) { p = new Float32Array(p.length); for (let i = 0; i < p.length; i += 2) { p[i] = e.pts[e.pts.length - 2 - i]; p[i + 1] = e.pts[e.pts.length - 1 - i]; } }
    const n = this.nbFiles(e), large = e.lu || e.width, lf = Math.min(3.4, large / (e.o ? n : n * 2));
    const off = (e.o ? (n === 1 ? 0 : ((n - 1) / 2 - k) * lf) : borne(large / 2 - lf * (k + 0.5), 0.9, 6)) + (e.ax || 0) * (dir > 0 ? 1 : -1);
    const A = this.nodes[dir > 0 ? e.a : e.b2], B = this.nodes[dir > 0 ? e.b2 : e.a];
    let ra = A.deg > 2 ? A.r * 1.05 + 1.2 : A.deg === 2 ? 1 : 0, rb = B.deg > 2 ? B.r * 1.05 + 1.2 : B.deg === 2 ? 1 : 0;
    const dispo = e.len * 0.7; if (ra + rb > dispo) { const f = dispo / (ra + rb); ra *= f; rb *= f; }
    const q = decale(p, off), c = cumule(q), L = c[c.length - 1], out = [];
    pointSur(q, c, ra, tmp); out.push(tmp[0], tmp[1]);
    for (let i = 1; i < c.length - 1; i++) if (c[i] > ra + 0.3 && c[i] < L - rb - 0.3) out.push(q[i * 2], q[i * 2 + 1]);
    pointSur(q, c, L - rb, tmp); out.push(tmp[0], tmp[1]);
    const pts = new Float32Array(out), cum = cumule(pts);
    return (F[k] = { pts, cum, len: cum[cum.length - 1], ra, rb, e, dir, k });
  }
  /** courbe de carrefour entre deux files */
  liaison(f, g) {
    const cle = g.e.idx * 8 + (g.dir > 0 ? 0 : 4) + g.k; f.liens = f.liens || new Map();
    let L = f.liens.get(cle); if (L) return L;
    const n = f.pts.length, a = [0, 0, 0, 0], b = [0, 0, 0, 0];
    pointSur(f.pts, f.cum, f.len, a); pointSur(g.pts, g.cum, 0, b);
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]), h = Math.max(0.4, d * 0.42), pts = new Float32Array(26);
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, u = 1 - t, c0 = u * u * u, c1 = 3 * u * u * t, c2 = 3 * u * t * t, c3 = t * t * t;
      pts[i * 2] = c0 * a[0] + c1 * (a[0] + a[2] * h) + c2 * (b[0] - b[2] * h) + c3 * b[0];
      pts[i * 2 + 1] = c0 * a[1] + c1 * (a[1] + a[3] * h) + c2 * (b[1] - b[3] * h) + c3 * b[1];
    }
    const cum = cumule(pts), len = Math.max(0.05, cum[12]), virage = ecartAngle(Math.atan2(b[2], b[3]), Math.atan2(a[2], a[3]));
    const rayon = Math.abs(virage) < 0.12 ? 1e3 : Math.max(3.5, len / Math.abs(virage));
    L = { pts, cum, len, virage, vmax: Math.sqrt(2.4 * rayon) + 0.6, noeud: this.nodes[f.dir > 0 ? f.e.b2 : f.e.a], de: f, vers: g, lien: true };
    f.liens.set(cle, L); return L;
  }
}

// ---------- GPS : plus court chemin par les rues ----------
class Tas {
  constructor() { this.n = []; this.v = []; }
  mets(v, n) { let i = this.n.length; this.n.push(n); this.v.push(v); while (i > 0) { const p = (i - 1) >> 1; if (this.v[p] <= v) break; this.v[i] = this.v[p]; this.n[i] = this.n[p]; i = p; } this.v[i] = v; this.n[i] = n; }
  /** sort le plus petit : sa valeur dans pv, son nœud dans pn (rien n'est créé) */
  tire() {
    this.pv = this.v[0]; this.pn = this.n[0]; const v = this.v.pop(), n = this.n.pop(), L = this.n.length; if (!L) return;
    let i = 0; for (;;) { let c = i * 2 + 1; if (c >= L) break; if (c + 1 < L && this.v[c + 1] < this.v[c]) c++; if (this.v[c] >= v) break; this.v[i] = this.v[c]; this.n[i] = this.n[c]; i = c; }
    this.v[i] = v; this.n[i] = n;
  }
  vide() { this.n.length = this.v.length = 0; }
}
const COUT = { voiture: [0.9, 1, 1, 1.05, 1.1, 1.15, 1.5, 2, 9, 40, 60], pied: [1.6, 1.3, 1.15, 1.05, 1, 1, 0.92, 1, 0.85, 0.9, 1.05] };
/** Distances depuis un but, calculées de proche en proche et seulement jusqu'au joueur : le reste de la ville n'est pas visité. */
export class Gps {
  constructor(reseau) { this.R = reseau; this.dist = new Float32Array(reseau.nodes.length); this.tas = new Tas(); this.a = false; this.libre = false; this.mode = 'voiture'; this.pendante = false; }
  cout(e) { return e.len * (COUT[this.mode][e.t] ?? 3); }
  filtre() { return this.mode === 'voiture' ? (e) => e.t <= 7 : null; }
  /** repart du but ; libre : sans tenir compte des sens uniques */
  champ(libre) {
    const d = this.dist, e = this.te, k = this.cout(e) / e.len, tas = this.tas; d.fill(1e9); tas.vide(); this.libre = libre; const a = this.ts * k, b = (e.len - this.ts) * k; d[e.a] = a; tas.mets(a, e.a); if ((!e.o || libre || this.mode === 'pied') && b < d[e.b2]) { d[e.b2] = b; tas.mets(b, e.b2); }
  }
  /** étend le champ jusqu'aux deux bouts de ce tronçon ; faux si le temps (ms) n'a pas suffi */
  etend(e, ms = Infinity) {
    const d = this.dist, tas = this.tas, N = this.R.nodes, tous = this.libre || this.mode === 'pied', t0 = ms < Infinity ? performance.now() : 0;
    for (let n = 0; tas.n.length; n++) {
      const a = d[e.a], b = d[e.b2]; if (tas.v[0] >= (a < 1e8 && b < 1e8 ? Math.max(a, b) : Math.min(a, b) + 2500)) return true; if ((n & 127) === 127 && ms < Infinity && performance.now() - t0 > ms) return false;
      tas.tire(); const v = tas.pv, i = tas.pn; if (v > d[i] + 1e-3) continue; const l = N[i].tous; for (let k = 0; k < l.length; k++) { const o = l[k], q = o.e; if (q.len < 0.5 || (q.o && o.dir > 0 && !tous)) continue; const nv = v + this.cout(q); if (nv < d[o.o] - 0.01) { d[o.o] = nv; tas.mets(nv, o.o); } }
    } return true;
  }
  /** sens : faux pour une voiture de police, qui prend les sens interdits */
  vise(x, z, mode = 'voiture', sens = true) {
    this.mode = mode; const n = this.R.proche(x, z, 60, this.filtre()) || this.R.proche(x, z, 220, this.filtre()); if (!n) { this.a = false; return false; }
    this.te = n.e; this.ts = n.s; this.tx = x; this.tz = z; this.a = true; this.champ(!sens); return true;
  }
  /** itinéraire depuis (x, z) : { pts, len, restant } ou null */
  route(x, z, cap = null, ms = Infinity) {
    this.pendante = false; if (!this.a) return null; const f = this.filtre(), n = this.R.proche(x, z, 60, f) || this.R.proche(x, z, 220, f); if (!n) return null;
    if (!this.etend(n.e, ms)) { this.pendante = true; return null; } let r = this.trace(x, z, n, cap); if (!r && !this.libre) { this.champ(true); if (!this.etend(n.e, ms)) { this.pendante = true; return null; } r = this.trace(x, z, n, cap); }
    return r;
  }
  trace(x, z, n, cap) {
    const d = this.dist, libre = this.libre || this.mode === 'pied', te = this.te, pts = [x, z], virages = [];
    const long = (e, s0, s1) => {
      const c = e.cum, p = (this.mode !== 'pied' && e.pv) || e.pts, m = c.length; pointSur(p, c, s0, tmp); { const k = pts.length; if (k === 2 || Math.hypot(pts[k - 2] - tmp[0], pts[k - 1] - tmp[1]) > 0.3) pts.push(tmp[0], tmp[1]); } /* rue aux voitures garées : on se décale dès le carrefour */
      if (s1 >= s0) { for (let i = 0; i < m; i++) if (c[i] > s0 + 0.01 && c[i] < s1 - 0.01) pts.push(p[i * 2], p[i * 2 + 1]); } else for (let i = m - 1; i >= 0; i--) if (c[i] < s0 - 0.01 && c[i] > s1 + 0.01) pts.push(p[i * 2], p[i * 2 + 1]);
      pointSur(p, c, s1, tmp); pts.push(tmp[0], tmp[1]);
    };
    const fin = () => { const k = pts.length; if (this.mode === 'pied' || Math.hypot(pts[k - 2] - this.tx, pts[k - 1] - this.tz) < 3) pts.push(this.tx, this.tz); let len = 0; for (let i = 2; i < pts.length; i += 2) len += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]); return { pts, len, virages }; };
    const e = n.e, k = this.cout(e) / e.len;
    if (e === te && (this.ts >= n.s || !e.o || libre)) { long(e, n.s, this.ts); return fin(); }
    let cb = (e.len - n.s) * k + d[e.b2], ca = !e.o || libre ? n.s * k + d[e.a] : 1e9;
    if (cap !== null && ca < 1e8 && cb < 1e8) { pointSur(e.pts, e.cum, n.s, tmp); const av = Math.sin(cap) * tmp[2] + Math.cos(cap) * tmp[3]; if (av > 0.3) ca += 35; else if (av < -0.3) cb += 35; }  // évite un demi-tour pour rien
    if (Math.min(ca, cb) >= 1e8) return null;
    let noeud, pe = e, sens; if (cb <= ca) { long(e, n.s, e.len); noeud = e.b2; sens = 1; } else { long(e, n.s, 0); noeud = e.a; sens = -1; }
    for (let pas = 0; pas < 600; pas++) {
      const kt = this.cout(te) / te.len;
      if (noeud === te.a && Math.abs(d[noeud] - this.ts * kt) < 0.5) { long(te, 0, this.ts); return fin(); }
      if (noeud === te.b2 && (!te.o || libre) && Math.abs(d[noeud] - (te.len - this.ts) * kt) < 0.5) { long(te, te.len, this.ts); return fin(); }
      let b = 1e9, c = null; const T = this.R.nodes[noeud].tous;
      for (let i = 0; i < T.length; i++) { const o = T[i]; if (o.dir < 0 && o.e.o && !libre) continue; if (o.e.len < 0.5) continue; const v = this.cout(o.e) + d[o.o]; if (v < b) { b = v; c = o; } }
      if (!c || b >= 1e8) return null;
      if (c.e !== pe && this.R.nodes[noeud].deg > 2) {
        const a = [0, 0, 0, 0]; pointSur(pe.pts, pe.cum, sens > 0 ? pe.len : 0, a); const h0 = Math.atan2(a[2] * sens, a[3] * sens); pointSur(c.e.pts, c.e.cum, c.dir > 0 ? 0 : c.e.len, a);
        virages.push({ i: pts.length, a: ecartAngle(Math.atan2(a[2] * c.dir, a[3] * c.dir), h0), rue: c.e.name });
      }
      long(c.e, c.dir > 0 ? 0 : c.e.len, c.dir > 0 ? c.e.len : 0); noeud = c.o; pe = c.e; sens = c.dir;
    }
    return null;
  }
}

/** Plus court chemin d'un point à un autre (A*) : acteurs, véhicules dirigés. Mémoire réutilisée ; ne visite que ce qui se trouve entre les deux points.
 *  cherche(x0, z0, x1, z1, { cap, max }) -> [x, z, x, z…] ou null */
export class Itineraire {
  constructor(R, mode = 'pied') { const N = R.nodes.length; this.R = R; this.mode = mode; this.g = new Float32Array(N); this.vu = new Uint32Array(N); this.clos = new Uint32Array(N); this.par = new Int32Array(N); this.sens = new Int8Array(N); this.tour = 0; this.tas = new Tas(); this.k = mode === 'pied' ? 0.85 : 0.9; }
  cout(e) { return e.len * (COUT[this.mode][e.t] ?? 3); }
  cherche(x0, z0, x1, z1, { cap = null, max = 9000, rayon = 60 } = {}) {
    const R = this.R, pied = this.mode === 'pied', f = pied ? null : (e) => e.t <= 7, A = R.proche(x0, z0, rayon, f) || R.proche(x0, z0, 220, f), B = R.proche(x1, z1, rayon, f) || R.proche(x1, z1, 220, f); if (!A || !B) return null;
    const { g, vu, clos, par, sens, tas } = this, t = ++this.tour, N = R.nodes, ka = this.cout(A.e) / A.e.len, kb = this.cout(B.e) / B.e.len, H = (n) => Math.hypot(N[n].x - x1, N[n].z - z1) * this.k; tas.vide(); let best = 1e9, fin = -1, direct = false;
    if (A.e === B.e && (pied || !A.e.o || B.s >= A.s)) { best = Math.abs(B.s - A.s) * ka; direct = true; }
    const pose = (n, c, e, s) => { if (vu[n] === t && g[n] <= c) return; vu[n] = t; g[n] = c; par[n] = e; sens[n] = s; tas.mets(c + H(n), n); };
    let ca = 0, cb = 0; if (cap !== null) { pointSur(A.e.pts, A.e.cum, A.s, tmp); const av = Math.sin(cap) * tmp[2] + Math.cos(cap) * tmp[3]; if (av > 0.3) ca = 35; else if (av < -0.3) cb = 35; }
    pose(A.e.b2, (A.e.len - A.s) * ka + cb, -1, 1); if (pied || !A.e.o) pose(A.e.a, A.s * ka + ca, -1, -1);
    for (let n = 0; tas.n.length && n < max; n++) {
      tas.tire(); const v = tas.pv, i = tas.pn; if (v >= best) break; if (clos[i] === t) continue; clos[i] = t; const c = g[i];
      if (i === B.e.a) { const q = c + B.s * kb; if (q < best) { best = q; fin = i; direct = false; } } if (i === B.e.b2 && (pied || !B.e.o)) { const q = c + (B.e.len - B.s) * kb; if (q < best) { best = q; fin = i; direct = false; } }
      const l = pied ? N[i].tous : N[i].out; for (let k = 0; k < l.length; k++) { const o = l[k]; if (clos[o.o] !== t && o.e.len > 0.05) pose(o.o, c + this.cout(o.e), o.e.idx, o.dir); }
    }
    if (best >= 1e9) return null; const pts = [x1, z1], trace = (e, s0, s1) => { const c = e.cum, p = e.pts, m = c.length; pointSur(p, c, s1, tmp); pts.push(tmp[0], tmp[1]); if (s1 >= s0) { for (let i = m - 1; i >= 0; i--) if (c[i] > s0 + 0.05 && c[i] < s1 - 0.05) pts.push(p[i * 2], p[i * 2 + 1]); } else for (let i = 0; i < m; i++) if (c[i] < s0 - 0.05 && c[i] > s1 + 0.05) pts.push(p[i * 2], p[i * 2 + 1]); pointSur(p, c, s0, tmp); pts.push(tmp[0], tmp[1]); };
    if (direct) trace(A.e, A.s, B.s); else { trace(B.e, fin === B.e.a ? 0 : B.e.len, B.s); let i = fin; for (let n = 0; n < 4000; n++) { if (par[i] < 0) { trace(A.e, A.s, sens[i] > 0 ? A.e.len : 0); break; } const e = R.edges[par[i]], s = sens[i]; trace(e, s > 0 ? 0 : e.len, s > 0 ? e.len : 0); i = s > 0 ? e.a : e.b2; } } pts.push(x0, z0);
    const o = []; for (let i = pts.length - 2; i >= 0; i -= 2) { const n = o.length; if (n > 1 && Math.hypot(o[n - 2] - pts[i], o[n - 1] - pts[i + 1]) < 0.12) continue; o.push(pts[i], pts[i + 1]); } return o;
  }
}
