// Circulation : une soixantaine de véhicules autour du joueur. Chaque conducteur suit sa file, regarde devant lui, respecte feux et priorités.
import { pointSur, projette, borne, hasard, ecartAngle, amortiAngle, cumule } from './outils.js';
import { VITESSE } from './reseau.js';
import { neuf } from './vehicules.js';

const COULEURS = ['#e9e9e6', '#dcdcd8', '#1b1c1f', '#2a2d31', '#8d9096', '#a9abad', '#3a4046', '#1f3566', '#6f1d22', '#c9c2b0', '#27463a', '#555a61', '#7d3f22', '#b8bcc0'];
const t4 = [0, 0, 0, 0], u4 = [0, 0, 0, 0], long = (x, z) => Math.sqrt(x * x + z * z);
/** vitesse permise à d mètres d'un point où il faut rouler à vc */
const approche = (d, vc, b) => Math.sqrt(vc * vc + 2 * b * Math.max(0, d));
/** regard d'un conducteur devant lui, réutilisé d'une décision à l'autre (rien n'est créé en route) */
const V = { c: null, x: 0, z: 0, f0: 0, f1: 1, av: 0, h2: 0, N: 0, gap: 1e9, vd: 0, hit: null, px: new Float32Array(26), pz: new Float32Array(26) }, PAS = 2;
/** o est-il sur le chemin ? genre : 0 véhicule qui roule, 1 obstacle, 2 piéton */
function voit(o, genre) {
  const dx = o.x - V.x, dz = o.z - V.z, L = genre === 2 ? 0.7 : o.L; if (dx * dx + dz * dz > V.h2 + L * L || dx * V.f0 + dz * V.f1 < -V.av * 0.5) return; const c = V.c, px = V.px, pz = V.pz, N = V.N, oc = genre === 2 ? c.cap : o.cap, ov = genre === 2 || (!genre && o.choc) ? 0 : o.v || 0;
  const memeSens = Math.cos(oc - c.cap), r = (genre === 2 ? 0.7 : o.l) / 2, lib = c.l / 2 + r + (memeSens < -0.5 ? 0.06 : 0.28) - (c.deux || L < 2.2 ? 0.12 : 0), so = Math.sin(oc), co = Math.cos(oc), m = L > 2.4 ? Math.ceil(L / 3.2) : 0, lib2 = lib * lib;
  for (let i = 0; i <= N; i++) { const q = i * PAS; if (q > V.gap) return; for (let k = -m; k <= m; k++) { const u = m ? ((L / 2 - r) * k) / m : 0, ex = o.x + so * u - px[i], ez = o.z + co * u - pz[i]; if (ex * ex + ez * ez < lib2) { V.gap = Math.max(0.05, q - 0.9); V.vd = Math.max(0, ov * memeSens); V.hit = o; c.gene = o; return; } } }
}
/** points du chemin de c, tous les PAS mètres à partir de son pare-chocs, dans V.px et V.pz */
function trace(c) {
  let P = c.F, s = c.s + V.av, i = 0; const dec = c.dec, px = V.px, pz = V.pz, N = V.N; let k = 0;
  for (let n = 0; n <= N; n++, s += PAS) {
    let t = 0; while (s > P.len && t++ < 3) { const q = P.lien ? P.vers : P === c.F ? c.suiv : null; if (!q) break; s -= P.len - (P.sVers || 0); P = q; i = 0; } const cum = P.cum, pts = P.pts, d = cum.length - 2; while (i < d && cum[i + 1] < s) i++;
    const a = cum[i], l = cum[i + 1] - a || 1, x0 = pts[i * 2], z0 = pts[i * 2 + 1], ux = (pts[i * 2 + 2] - x0) / l, uz = (pts[i * 2 + 3] - z0) / l, u = s - a; px[k] = x0 + ux * u - uz * dec; pz[k] = z0 + uz * u + ux * dec; k++;
  }
}

export class Circulation {
  constructor({ W, parc, nombre = 60, graine = 321 }) {
    this.W = W; this.R = W.reseau; this.parc = parc; this.max = nombre; this.actif = nombre; this.cars = []; this.r = hasard(graine); this.tic = 0; this.tPeuple = 0; this.cand = []; this.densite = 1; this.pluie = 0; this.nuit = 0;
    this.vert = 0; this.orange = false; this.tFeux = 0; this.quandKlaxon = null; this.quandNait = null; this.quandPart = null; this.obstacles = []; this.gens = []; this.sirenes = []; this.quandSort = null;
    this.modeles = parc.modeles;
    for (const [nom, x, z] of W.reseau.arrets ? W.reseau.arrets.map((a) => [a.nom, a.x, a.z]) : W.carte.bus) {                      // arrêts de bus : accrochés au sens de circulation qui passe devant
      const q = this.R.proche(x, z, 16, (e) => e.t <= 5 && !e.arretsPleins); if (!q) continue;
      pointSur(q.e.pts, q.e.cum, q.s, t4); const adroite = (x - t4[0]) * -t4[3] + (z - t4[1]) * t4[2] > 0; const dir = q.e.o ? 1 : adroite ? 1 : -1;
      (q.e.arrets = q.e.arrets || []).push({ s: q.s, dir, nom });
    }
    for (const n of this.R.nodes) { n.dedans = []; n.approche = []; }
  }
  // ---------- feux : cycle de 27 s (10 s de vert, 2,5 s d'orange, 1 s tout au rouge, pour chaque axe) : attente moyenne de 5 s, au lieu de 7 avec 36 s
  feux(dt) {
    this.tFeux = (this.tFeux + dt) % 27; const t = this.tFeux;
    this.vert = t < 10 ? 0 : t < 13.5 ? -1 : t < 23.5 ? 1 : -1; this.orange = (t >= 10 && t < 12.5) || (t >= 23.5 && t < 26); this.axeOrange = t < 13.5 ? 0 : 1;
  }
  etatFeu(phase) { return this.vert === phase ? 'vert' : this.orange && this.axeOrange === phase ? 'orange' : 'rouge'; }

  choisitModele(e) {
    const a = this.r(), M = this.modeles, a2 = (l) => { const q = l.filter((m) => M.includes(m)); return q.length ? q[Math.floor(this.r() * q.length)] : M[0]; };
    if (a < 0.1 && M.includes('velo')) return 'velo'; if (a < 0.18 && M.includes('scooter')) return 'scooter';
    if (e.t <= 3 && a < 0.24 && M.includes('bus') && this.cars.filter((c) => c.modele === 'bus').length < 4) return 'bus';
    if (a < 0.27) return a2(['taxi', 'berline']); if (this.parc.tire) { const q = this.parc.tire('roule', this.r, { route: e.t, quartier: this.quartier, heure: this.heure, postures: true }); if (q && this.parc.connait(q.modele)) { this.tirage = q; return q.modele; } }
    if (a < 0.36) return a2(['utilitaire', 'camionnette', 'fourgon']); if (a < 0.41) return a2(['taxi', 'berline']); if (a < 0.43) return a2(['sportive', 'cabriolet']);
    return a2(['citadine', 'citadine', 'compacte', 'berline', 'suv', 'break']);
  }
  couleur(m) { return m === 'bus' ? '#f1f1ee' : m === 'taxi' ? '#17181b' : /utilitaire|camionnette|fourgon/.test(m) && this.r() < 0.7 ? '#eeeeea' : COULEURS[Math.floor(this.r() * COULEURS.length)]; }

  // ---------- peuplement
  peuple(J, cam) {
    const rMax = 225, poids = (d) => (d < 90 ? 1 : Math.max(0.16, 1 - (d - 90) / 130));   // la ville est plus dense près du joueur : c'est là qu'on la regarde
    if (!this.cand.length || Math.hypot(J.x - this.cx, J.z - this.cz) > 35) {
      this.cx = J.x; this.cz = J.z; const vu = new Set(), out = []; let tot = 0; for (const c of [...this.cars]) if (c.F?.e?.b && this.absent(c.F.e)) this.enleve(c); const M = this.R.hash.meta;
      this.R.hash.autour(J.x, J.z, rMax, (id) => { const e = this.R.edges[Math.floor(M[id] / 4096)]; if (vu.has(e) || e.t > 7 || e.len < 14 || ((e.b || e.t === 0 || e.tunnel) && this.absent(e)) || (e.tunnel && e.len > 500 && !this.R.sousTerre)) return; vu.add(e); pointSur(e.pts, e.cum, e.len / 2, t4); const p = e.len * [2.6, 2.9, 2.4, 1.5, 0.8, 0.32, 0.10, 0.03][e.t] * (e.o ? this.R.nbFiles(e) : this.R.nbFiles(e) * 2) / 2 * poids(Math.hypot(t4[0] - J.x, t4[1] - J.z)); tot += p; out.push([tot, e]); });
      this.cand = out; this.tot = tot;
    }
    if (!this.cand.length) { this.premier = false; return; }
    const voulu = Math.min(this.actif, Math.round(this.actif * (this.part ?? 1) * this.densite * borne(this.tot / 950, 0.15, 1)));
    let essais = 0; const lot = this.premier ? 50 : 6; while (this.cars.length < voulu && essais++ < lot) this.apparait(J, cam, this.premier); if (this.premier && (this.cars.length >= voulu || (this.nPremier = (this.nPremier || 0) + 1) >= 8)) { this.premier = false; this.nPremier = 0; }
  }
  apparait(J, cam, partout) {
    const a = this.r() * this.tot; let lo = 0, hi = this.cand.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (this.cand[m][0] < a) lo = m + 1; else hi = m; }
    this.tirage = null; const e = this.cand[lo][1], modele = this.choisitModele(e), tirage = this.tirage, [L, l] = this.parc.gabarit(modele); if (modele === 'bus' && (e.width < 6 || e.len < 30)) return false;
    const dir = e.o ? 1 : this.r() < 0.5 ? 1 : -1, k = Math.floor(this.r() * this.R.nbFiles(e)), f = this.R.file(e, dir, modele === 'bus' || modele === 'velo' ? 0 : k), s = this.r() * f.len; if (f.len < L * 0.8) return false;
    pointSur(f.pts, f.cum, s, t4); const x = t4[0], z = t4[1], d = Math.hypot(x - J.x, z - J.z); if (d > 235 || d < (partout ? 16 : 45) || !this.W.dedans(x, z, 6)) return false;
    if (!partout && d < 185) { const dx = x - cam.x, dz = z - cam.z, dv = dx * cam.fx + dz * cam.fz; if (dv > 0 && dv / (Math.hypot(dx, dz) || 1) > 0.35 && (d < 90 || this.W.voit(cam.x, cam.z, x, z))) return false; }
    for (const o of this.cars) if (Math.hypot(o.x - x, o.z - z) < 6 + (o.L + L) / 2) return false;
    for (const o of this.obstacles) if (Math.hypot(o.x - x, o.z - z) < 5 + (o.L + L) / 2) return false;
    const c = neuf(this.parc, modele, tirage?.couleur || this.couleur(modele), x, 0, z, Math.atan2(t4[2], t4[3])); c.etat = 'roule'; c.eteint = false; c.conducteur = true; c.F = f; c.s = s; c.v = VITESSE[e.t] * 0.6; c.T = 1 + this.r() * 0.7; c.tDec = this.r() * 0.07;
    c.humeur = modele === 'bus' ? 0.78 : modele === 'velo' ? 0.42 : modele === 'scooter' ? 0.95 : 0.84 + this.r() * 0.3;
    c.base = c.deux ? borne(e.width / (e.o ? this.R.nbFiles(e) : this.R.nbFiles(e) * 2) / 2 - 0.55, 0, 1.2) : 0; c.dec = c.decC = c.base;
    c.tLivre = 20 + this.r() * 80; this.suite(c); if (!c.suiv) return false;
    if (tirage?.options) c.identite = { options: tirage.options }; c.id = this.parc.ajoute(modele, c.coul, c.identite); this.cars.push(c); this.bouge(c, 0); this.quandNait?.(c); return true;
  }
  /** le retire de la circulation sans l'effacer (il se gare, on le vole, un pilote le prend) */
  lache(c) { if (c.noeud) this.sort(c); const i = this.cars.indexOf(c); if (i >= 0) this.cars.splice(i, 1); }
  enleve(c) { this.lache(c); this.parc.retire(c.id); c.id = -1; this.quandPart?.(c); }
  sort(c) { const n = c.noeud; if (!n) return; let i = n.dedans.indexOf(c); if (i >= 0) n.dedans.splice(i, 1); i = n.approche.indexOf(c); if (i >= 0) n.approche.splice(i, 1); c.noeud = null; }

  /** choisit le tronçon suivant et la file */
  /** l'ancien sol ne dessine ni les viaducs de l'autoroute ni les trémies : personne n'y roule tant que le nouveau n'est pas là */
  neuf() { return this.W?.modules?.sol?.version === 2; }
  /** un pont que le sol ne dessine pas (bretelles d'autoroute de la Quarantaine) : personne ne roule dans le vide. Vérifié dès qu'il est assez près pour être chargé */
  absent(e) {
    if (!this.neuf()) return e.t === 0 || !!e.tunnel; if (!e.b || e.tunnel) return false;
    if (e.vu === undefined) { pointSur(e.pts, e.cum, e.len / 2, t4); const p = this.W.relief.pontAt(t4[0], t4[1]); if (p === null) e.vu = 1; else { const h = this.W.modules.sol.hauteur(t4[0], t4[1], p + 0.5, 0.4); if (h !== null && h !== undefined) e.vu = Math.abs(h - p) < 1.3 ? 1 : -1; } }
    return e.vu === undefined ? e.t === 0 : e.vu < 0;
  }
  suite(c) {
    const f = c.F, n = this.R.nodes[f.dir > 0 ? f.e.b2 : f.e.a]; pointSur(f.pts, f.cum, f.len, t4); const h = Math.atan2(t4[2], t4[3]); let b = -9, pick = null; const hv = [0, 0, 0, 0];
    for (const o of n.out) {
      if (o.e === f.e && n.out.length > 1) continue; const g = this.R.file(o.e, o.dir, 0); pointSur(g.pts, g.cum, 0, hv); const vir = ecartAngle(Math.atan2(hv[2], hv[3]), h);
      if (c.modele === 'bus' && (o.e.width < 5 || Math.abs(vir) > 1.9)) continue; if (Math.abs(vir) > 2.7 && n.out.length > 1) continue;
      let q = Math.cos(vir) + this.r() * 1.15 - (o.e.t === 7 ? 1 : o.e.t === 6 ? 0.9 : 0) + (o.e.t < f.e.t ? 0.35 : 0); if (c.modele === 'bus' && o.e.t > 4) q -= 2; if ((o.e.b || o.e.t === 0 || o.e.tunnel) && this.absent(o.e)) q -= 4; if (o.e.len < 10 && this.R.nodes[o.o].out.length < 2) q -= 3;
      if (q > b) { b = q; pick = [o, vir]; }
    }
    if (!pick) { c.suiv = null; return; }
    const [o, vir] = pick, nf = this.R.nbFiles(o.e), kv = c.modele === 'bus' || c.deux || vir < -0.5 ? 0 : vir > 0.5 ? nf - 1 : Math.min(f.k, nf - 1);
    c.suiv = this.R.liaison(f, this.R.file(o.e, o.dir, kv)); c.virage = vir;
    // se ranger dans la bonne file avant de tourner
    const nb = this.R.nbFiles(f.e); c.kVoulu = nb > 1 && !c.deux && c.modele !== 'bus' ? (vir < -0.5 ? 0 : vir > 0.5 ? nb - 1 : f.k) : f.k;
  }
  /** point du chemin à ds mètres de la position actuelle */
  chemin(c, ds, out) {
    let P = c.F, s = c.s + ds; if (s < 0 && c.prec) { P = c.prec; s += P.len; if (s < 0) s = 0; } else { let n = 0; while (s > P.len && n++ < 3) { const q = P.lien ? P.vers : P === c.F ? c.suiv : null; if (!q) break; s -= P.len - (P.sVers || 0); P = q; } }
    pointSur(P.pts, P.cum, s, out); if (s > P.len) { out[0] += out[2] * (s - P.len); out[1] += out[3] * (s - P.len); }
    if (c.dec) { out[0] += -out[3] * c.dec; out[1] += out[2] * c.dec; } return out;
  }

  /** décision : vitesse maximale et distance de l'obstacle devant */
  decide(c, J) {
    const v = c.v, P = c.F, W = this.W, e = P.lien ? P.vers.e : P.e; let v0 = VITESSE[e.t] * c.humeur * (1 - this.pluie * 0.15); const affole = c.peur > 0; if (affole) v0 = Math.max(v0 * 1.75, 9); if (c.deux && c.modele === 'velo') v0 = 5.4 * (0.8 + c.T * 0.2);
    let vl = v0, gap = 1e9, vd = 0; const D = P.lien ? 0 : P.len - c.s, av = c.L / 2;
    // virages
    this.chemin(c, 1, t4); this.chemin(c, 5 + v * 0.8, u4); const cour = Math.abs(ecartAngle(Math.atan2(t4[2], t4[3]), Math.atan2(u4[2], u4[3])));
    if (cour > 0.1) vl = Math.min(vl, Math.max(2.6, Math.sqrt((2.2 * (4 + v * 0.8)) / cour)));
    if (P.lien) vl = Math.min(vl, P.vmax); else if (c.suiv) vl = Math.min(vl, approche(D, c.suiv.vmax, 1.9));
    c.rouge = false; c.cede = false;
    if (!P.lien) {
      // feu
      for (const f of P.e.sigs) {
        if (f.sens && !f.sens.includes(P.dir)) continue; let sf = (P.dir > 0 ? f.s - P.ra : P.e.len - f.s - P.rb); if (!f.sens && sf < 9 && P.len > 24) continue; if (f.sens && sf < 3 && P.len > 24) continue; sf = Math.min(sf, P.len) - 1.2; const d = sf - c.s - av; if (d < -1.5 || d > 60) continue;
        const et = affole ? 'vert' : this.etatFeu(f.phase); if (et === 'rouge' || (et === 'orange' && d > (v * v) / 5)) { c.rouge = d < 40; if (d < gap) { gap = Math.max(0.05, d); vd = 0; c.gene = 'feu'; } }
      }
      const n = c.suiv?.noeud;
      if (n && D < 34) {
        if (c.noeud !== n) { this.sort(c); c.noeud = n; n.approche.push(c); }
        if (n.out.length + n.deg > 3 && !affole && !this.libre(c, n, D)) { const d = D - av - 0.4; c.cede = true; if (d > -1.5 && d < gap) { gap = Math.max(0.05, d); vd = 0; c.gene = 'priorite'; } }
      }
      // arrêt de bus
      if (c.modele === 'bus' && P.e.arrets) for (const q of P.e.arrets) if (q.dir === P.dir && !c.vusArrets?.includes(q)) { const d = (P.dir > 0 ? q.s - P.ra : P.e.len - q.s - P.rb) - c.s; if (d > -1 && d < 40) { if (d < 1.2 && v < 0.6) { (c.vusArrets ||= []).push(q); if (c.vusArrets.length > 6) c.vusArrets.shift(); /* deux poteaux côte à côte : le bus ne repartait jamais, il s'arrêtait à l'un puis à l'autre */ c.arret = 7 + this.r() * 6; } else vl = Math.min(vl, approche(d - 0.6, 0, 1.3)); } }
    }
    if (c.arret > 0) { c.lim = 0; c.gap = 1e9; return; }
    // obstacles sur le chemin
    const hor = Math.max(9, Math.min(46, (v * v) / 4.2 + v * 1.1 + 7)), x0 = c.x, z0 = c.z, f0 = Math.sin(c.cap), f1 = Math.cos(c.cap), N = Math.min(24, Math.ceil(hor / PAS));
    V.c = c; V.x = x0; V.z = z0; V.f0 = f0; V.f1 = f1; V.av = av; V.N = N; V.h2 = (hor + 9) * (hor + 9); V.gap = gap; V.vd = vd; V.hit = null; trace(c);
    for (let i = 0, l = this.cars; i < l.length; i++) { const o = l[i]; if (o === c || (c.ign === o && c.tIgn > 0)) continue; if (o.gene === c && c.v < 0.4 && c.bloc > 1.2 && (o.v > 0.4 ? c.bloc > 1.5 : c.F.len - c.s < o.F.len - o.s - 0.01 || (Math.abs(c.F.len - c.s - o.F.len + o.s) <= 0.01 && c.plaque < o.plaque))) { c.ign = o; c.tIgn = 3; continue; } /* face à face immobile : le plus avancé passe, et on l'oublie le temps qu'il passe */ voit(o, 0); }
    if (c.tIgn > 0) c.tIgn -= c.dts;
    for (let i = 0, l = this.obstacles; i < l.length; i++) voit(l[i], 1);
    for (let i = 0, l = this.gens; i < l.length; i++) voit(l[i], 2);
    gap = V.gap; vd = V.vd; const hit = V.hit; V.hit = V.c = null; c.gap = gap; c.vd = vd; c.hit = hit; c.lim = vl;
    // impatience : klaxon, puis contournement à cheval sur l'autre file
    const cale = c.v < 0.5 && hit && gap < 5 && (hit.v || 0) < 0.4 && !hit.rouge && !hit.cede; c.bloc = cale ? c.bloc + c.dts : Math.max(0, c.bloc - c.dts * 2);
    if (cale && c.bloc > 2.8 && c.tKlax <= 0 && (hit.joueur || c.bloc > 6)) { c.tKlax = 5 + this.r() * 5; this.quandKlaxon?.(c, hit); }
    // sirène derrière : on se range et on ralentit
    if (this.sirenes.length && !c.deux && !P.lien && !affole) for (const o of this.sirenes) { const dx = o.x - x0, dz = o.z - z0, u = dx * f0 + dz * f1; if (u < -2 && u > -48 && Math.abs(dx * f1 - dz * f0) < 7 && Math.cos(o.cap - c.cap) > 0.4) { c.lim = Math.min(c.lim, 2.6); c.serre = 1.4; } }
    // dépasser ce qui traîne ou stationne en double file, s'il n'y a personne en face
    if (hit && hit !== c.double && c.passe <= 0 && !P.lien && !c.deux && c.modele !== 'bus' && gap < 15 && !c.rouge && P.len - c.s > 34 && (hit.livre > 0 || (hit.arret > 4 && c.bloc > 0.8) || (hit.deux && (hit.v || 0) < v0 * 0.62) || (hit.garee && c.bloc > 1) || (hit.etat === 'epave' && c.bloc > 1))) this.depasse(c, hit);
    if (c.double && c.passe > 0) { const o = c.double, u = (o.x - x0) * f0 + (o.z - z0) * f1; if (u > -(o.L + c.L) / 2 - 1) c.passe = Math.max(c.passe, 0.8); else { c.double = null; c.passe = 0; } }
    if (c.passe < 0.4 && Math.abs(c.dec - c.base) > 0.7) for (let i = 0, l = this.cars, o; i < l.length; i++) if ((o = l[i]) !== c && o.F === c.F && Math.abs(o.s - c.s) < (o.L + c.L) / 2 + 1.2 && Math.abs(o.dec - c.base) < 1.2) { c.passe = 0.6; break; }      /* pas de rabattement sur quelqu'un */
    if (cale && c.bloc > 10 && c.passe <= 0 && !P.lien && !c.deux && c.modele !== 'bus' && hit !== c.jamais && this.demiTour(c)) { c.bloc = 0; return; }
    if (cale && c.bloc > 5 && c.passe <= 0 && !P.lien) { const g = -((hit.l || 1.8) / 2 + c.l / 2 + 0.7); if (P.len - c.s > 14 && this.passageLibre(c, g)) { c.decC = g; c.passe = 4.5; c.bloc = 0; } }
    if (cale && c.bloc > (Math.cos((hit.cap ?? c.cap + 1.6) - c.cap) > 0.6 ? 40 : 13)) { c.fantome = 2.2; c.bloc = 5; } /* jamais au travers de celui qui attend devant, dans le même sens : c'est lui qu'il faut débloquer */
  }
  /** déboîte vers la gauche si la voie d'en face est libre assez loin */
  depasse(c, o) {
    if (this.R.nbFiles(c.F.e) > 1) return false; const P = c.F, e = P.e, v = Math.max(4, c.v), long = Math.min(P.len - c.s - 4, 16 + o.L + v * 2.2); if (e.width < 5.4 && !e.o) return false; const g = -(o.l / 2 + c.l / 2 + 0.55) + (o.dec || 0) * (o.F === P ? 1 : 0); if (!this.passageLibre(c, g, Math.min(13, Math.ceil(long / 3)))) return false;
    if (!e.o) for (const q of this.cars) { if (q === c || q === o) continue; const dx = q.x - c.x, dz = q.z - c.z, f0 = Math.sin(c.cap), f1 = Math.cos(c.cap), u = dx * f0 + dz * f1; if (u > 0 && u < long + 14 + q.v * 3 && Math.abs(dx * f1 - dz * f0) < 5 && Math.cos(q.cap - c.cap) < -0.3) return false; }
    c.decC = g; c.passe = 2.5; c.double = o; c.bloc = 0; return true;
  }
  /** demi-tour sur place : une courbe vers la file d'en face */
  demiTour(c) {
    const P = c.F, e = P.e; if (e.o || e.width < 6.4 || P.len < 22) return false; const G = this.R.file(e, -P.dir, 0), [s1] = projette(G.pts, G.cum, c.x, c.z), s2 = s1 + 4.5; if (s2 > G.len - 3) return false; pointSur(G.pts, G.cum, s2, t4); const f0 = Math.sin(c.cap), f1 = Math.cos(c.cap), h = 5.2, bx = t4[0], bz = t4[1];
    for (const o of this.cars) if (o !== c && Math.hypot(o.x - bx, o.z - bz) < 9) return false; for (const o of this.obstacles) if (Math.hypot(o.x - bx, o.z - bz) < 6) return false;
    const pts = new Float32Array(26); for (let i = 0; i <= 12; i++) { const t = i / 12, u = 1 - t, c0 = u * u * u, c1 = 3 * u * u * t, c2 = 3 * u * t * t, c3 = t * t * t; pts[i * 2] = c0 * c.x + c1 * (c.x + f0 * h) + c2 * (bx - t4[2] * h) + c3 * bx; pts[i * 2 + 1] = c0 * c.z + c1 * (c.z + f1 * h) + c2 * (bz - t4[3] * h) + c3 * bz; }
    const cum = cumule(pts); this.sort(c); c.F = { pts, cum, len: cum[12], virage: Math.PI, vmax: 2.7, noeud: null, de: P, vers: G, lien: true, sVers: s2 }; c.prec = null; c.s = 0; c.dec = c.decC = 0; c.passe = 0; c.suiv = null; c.gap = 1e9; c.lim = 2.7; c.hit = null; return true;
  }
  passageLibre(c, dec, n = 8) {
    const s = c.dec; let ok = true; c.dec = dec;
    for (let i = 1; i <= n && ok; i++) { this.chemin(c, i * 3, t4); for (const o of this.cars) if (o !== c && o !== c.hit && Math.hypot(o.x - t4[0], o.z - t4[1]) < (o.deux ? 1.6 : 2.6)) { ok = false; break; } if (ok) this.W.murs.autour(t4[0], t4[1], c.l / 2 + 0.2, (id) => { const S = this.W.murs.s, ax = S[id * 4], az = S[id * 4 + 1], ex = S[id * 4 + 2] - ax, ez = S[id * 4 + 3] - az, t = borne(((t4[0] - ax) * ex + (t4[1] - az) * ez) / (ex * ex + ez * ez || 1), 0, 1); if (Math.hypot(t4[0] - ax - ex * t, t4[1] - az - ez * t) < c.l / 2 + 0.2) ok = false; }); }
    c.dec = s; return ok;
  }
  /** priorité au carrefour : feu, rang de la rue, priorité à droite, tourne-à-gauche */
  libre(c, n, D) {
    const L = c.suiv; if (D < 1.5 && c.v > 3) return true; const feu = n.feux && c.F.e.sigs.length > 0, m = (c.tAtt = (c.tAtt || 0) + (c.v < 0.6 && !c.rouge ? c.dts : 0));
    for (const o of n.dedans) if (o !== c && !o.choc && this.croise(L, o.F)) return false;
    if (feu) { for (const o of n.approche) if (o !== c && o.F !== c.F && !o.F.lien && o.F.e === c.F.e && o.suiv && !o.choc) { const a = o.F.len - o.s; if ((a < D - 0.4 || (a <= D + 0.4 && o.plaque < c.plaque)) && a < 9 && this.croise(L, o.suiv)) return false; } /* deux files qui se rejoignent : une voiture après l'autre */ for (const o of n.approche) if (o !== c && !o.F.lien && o.suiv && !o.choc && !o.F.e.sigs.length && (o.tAtt || 0) > 4 && o.F.len - o.s < 6 && this.croise(L, o.suiv)) return false; /* quelqu'un attend au milieu du carrefour, sans feu à lui : on le laisse sortir */ if (c.virage > 0.6) { for (const o of n.approche) if (o !== c && o.suiv && !o.rouge && o.v > 1 && Math.cos(o.cap - c.cap) < -0.5 && (o.F.len - o.s) / Math.max(1, o.v) < 3.2 && this.croise(L, o.suiv) && c.tAtt < 9) return false; } return true; }
    const tc = c.F.e.t; if (m > (n.feux ? 4 : 7)) { for (const o of n.approche) if (o !== c && !o.F.lien && o.suiv && !(n.feux && o.F.e.sigs.length) && (o.tAtt > m || (o.tAtt === m && o.plaque < c.plaque)) && o.F.len - o.s < 5 && this.croise(L, o.suiv)) return false; return true; } /* chacun son tour : celui qui attend depuis le plus longtemps */
    for (const o of n.approche) {
      if (o === c || o.F.lien || !o.suiv || o.choc || o.F.e === c.F.e) continue; const to = o.F.e.t, dO = o.F.len - o.s, tta = dO / Math.max(1.5, o.v); if (tta > 3.4 || (o.v < 0.5 && dO > 4)) continue; if (!this.croise(L, o.suiv)) continue;
      const cote = ecartAngle(o.cap, c.cap); let prio = false;                                    // l'autre passe-t-il avant ?
      if (to < tc - 1) prio = true; else if (to > tc + 1) prio = false; else if (Math.cos(cote) < -0.6) prio = c.virage > 0.6 && !(o.virage > 0.6); else prio = cote > 0;    // il vient de la droite
      if (prio) return false;
    }
    return true;
  }
  croise(A, B) {
    if (!A || !B || A === B || !A.lien || !B.lien) return false; if (A.de === B.de) return false; if (A.vers === B.vers) return true; A.cr = A.cr || new Map(); let r = A.cr.get(B); if (r !== undefined) return r; r = false;
    for (let i = 0; i <= 12 && !r; i++) for (let j = 0; j <= 12; j++) if (Math.hypot(A.pts[i * 2] - B.pts[j * 2], A.pts[i * 2 + 1] - B.pts[j * 2 + 1]) < 2) { r = true; break; }
    A.cr.set(B, r); return r;
  }

  bouge(c, dt) {
    // avance le long du chemin
    c.s += c.v * dt; let n = 0;
    while (c.s > c.F.len && n++ < 4) {
      const reste = c.s - c.F.len, P = c.F; let q = P.lien ? P.vers : c.suiv; if (!q) { c.s = P.len; c.v = 0; c.perdu = true; break; }
      if (!P.lien) { this.sort(c); c.noeud = q.noeud; q.noeud.dedans.push(c); c.tAtt = 0; } else this.sort(c);
      c.prec = P; c.F = q; c.s = reste + (P.sVers || 0); if (!q.lien) { c.vuArret = null; this.suite(c); if (c.deux) c.base = Math.max(0, Math.min(1.2, q.e.width / (q.e.o ? this.R.nbFiles(q.e) : this.R.nbFiles(q.e) * 2) / 2 - 0.55)); }
    }
    // décalage latéral
    const cible = c.passe > 0 ? c.decC : c.livre > 0 ? c.base + 0.95 : c.serre > 0 ? c.base + 0.8 : c.base, dv = Math.max(-1, Math.min(1, cible - c.dec)) * Math.max(0, Math.min(1.5, 0.25 + c.v * 0.2)); c.dec += Math.max(-Math.abs(cible - c.dec), Math.min(Math.abs(cible - c.dec), dv * dt));
    const e2 = c.emp / 2; this.chemin(c, e2, t4); this.chemin(c, -e2, u4); const dx = t4[0] - u4[0], dz = t4[1] - u4[1], cap = dx * dx + dz * dz > 0.04 ? Math.atan2(dx, dz) : c.cap;
    const dc = ecartAngle(cap, c.cap); c.cap = dt ? amortiAngle(c.cap, cap, c.v > 0.3 ? 14 : 0, dt) : cap; c.vx = Math.sin(c.cap) * c.v; c.vz = Math.cos(c.cap) * c.v; c.x = (t4[0] + u4[0]) / 2; c.z = (t4[1] + u4[1]) / 2;
    c.braq = Math.max(-0.6, Math.min(0.6, ecartAngle(Math.atan2(t4[2], t4[3]), c.cap) * 1.3)); if (dt) { c.roul += (Math.max(-0.05, Math.min(0.05, (dc / dt) * c.v * 0.004)) - c.roul) * Math.min(1, dt * 4); }
  }

  /** choc : le véhicule quitte sa trajectoire et glisse */
  pousse(c, jx, jz, rx, rz, force) {
    const I = c.m * (c.L * c.L * 0.1); if (!c.choc) { const f0 = Math.sin(c.cap), f1 = Math.cos(c.cap); c.choc = { vx: f0 * c.v, vz: f1 * c.v, w: 0, t: 0 }; this.sort(c); }
    c.choc.vx += jx / c.m; c.choc.vz += jz / c.m; c.choc.w = borne(c.choc.w + ((jx * rz - jz * rx) / I) * 0.8, -4, 4); c.choc.t = Math.max(c.choc.t, 1.3 + Math.min(4, force * 0.35)); c.v = 0; if (force > 3) c.enfonce = Math.min(1, c.enfonce + force * 0.05);
  }
  glisse(c, dt) {
    const k = c.choc, v = Math.hypot(k.vx, k.vz), f = Math.min(1, (7.5 * dt) / (v || 1)); k.vx -= k.vx * f; k.vz -= k.vz * f; c.vx = k.vx; c.vz = k.vz; k.w *= Math.exp(-2.6 * dt); if (v < 0.3) k.w *= Math.exp(-8 * dt);
    const nx = c.x + k.vx * dt, nz = c.z + k.vz * dt; if (v > 0.2 && this.W.murs.rayon(c.x, c.z, nx + (k.vx / v) * c.l, nz + (k.vz / v) * c.l) < 1) { k.vx *= -0.2; k.vz *= -0.2; } else { c.x = nx; c.z = nz; }
    c.cap += k.w * dt; k.t -= dt;
    if (k.t <= 0 && v < 0.3) {
      if (c.garee) { c.choc = null; return; }
      const P = c.F.lien ? c.F.vers : c.F, [s, d] = projette(P.pts, P.cum, c.x, c.z); pointSur(P.pts, P.cum, s, t4); const cote = (c.x - t4[0]) * -t4[3] + (c.z - t4[1]) * t4[2], ali = Math.cos(Math.atan2(t4[2], t4[3]) - c.cap);
      if (d < 4.5 && ali > 0.6 && c.enfonce < 0.6) { c.F = P; c.prec = null; c.s = s; c.dec = cote; c.choc = null; this.suite(c); } else { k.t = 2; c.nEpave++; }
    }
  }

  maj(dt, J, cam) {
    this.feux(dt); this.tPeuple -= dt; if (this.tPeuple <= 0) { this.peuple(J, cam); this.tPeuple = this.premier ? 0 : 0.12; }
    const cars = this.cars;
    for (let i = cars.length - 1; i >= 0; i--) {
      const c = cars[i], d = long(c.x - J.x, c.z - J.z);
      if (d > 270 || c.perdu || (c.nEpave > 3 && d > 60) || !this.W.dedans(c.x, c.z, 2)) { this.enleve(c); continue; }
      if (i >= this.actif + 6 && d > 100) { this.enleve(c); continue; }
      if (!c.conducteur && !c.choc) { c.lim = 0; c.arret = Math.max(c.arret, 0.5); } if (c.peur > 0) c.peur -= dt; if (c.serre > 0) c.serre -= dt; if (c.klaxonne > 0) { c.klaxonne -= dt; if (c.tKlax <= 0) { c.tKlax = 0.55; this.quandKlaxon?.(c, null); } }
      if (c.colere > 0 && (c.colere -= dt) <= 0 && c.conducteur && d < 60) { c.choc = null; c.arret = 40; if (!this.quandSort?.(c, 'colere')) c.arret = 0; }
      if (c.livre > 0) { c.livre -= dt; c.arret = Math.max(c.arret, 0.3); } else if (c.modele === 'utilitaire' && (c.tLivre -= dt) < 0) { c.tLivre = 45 + this.r() * 90; const P = c.F; if (!P.lien && !c.rouge && P.len - c.s > 26 && c.s > 12 && P.e.t >= 3 && P.e.t <= 5 && this.R.nbFiles(P.e) === 1 && P.e.width > 6 && !P.e.b) c.livre = 18 + this.r() * 30; }
      c.tKlax -= dt; if (c.passe > 0) c.passe -= dt * Math.min(1, c.v / 3); if (c.fantome > 0) c.fantome -= dt;
      if (c.choc) { this.glisse(c, dt); c.clign = 2; c.frein = 1; this.montre(c, dt, d); continue; }
      c.tDec -= dt; if (c.tDec <= 0) { c.dts = d < 90 ? 0.07 : 0.17; c.tDec += c.dts; if (c.tDec < 0) c.tDec = 0; this.decide(c, J); this.file(c); }
      if (c.arret > 0) c.arret -= dt;
      // accélération : modèle du conducteur intelligent (Treiber), freinages doux
      const v = c.v, v0 = Math.max(0.1, c.lim), am = c.deux ? 1.3 : c.modele === 'bus' ? 1.1 : 2.1, b = 2.3; let a;
      if (c.lim < 0.05) a = -2.2; else { const g = c.fantome > 0 && c.hit && !c.hit.joueur ? 1e9 : Math.max(0.1, c.gap ?? 1e9), se = (c.gene === 'feu' ? 0.8 : 1.7) + Math.max(0, v * c.T + (v * (v - (c.vd || 0))) / (2 * Math.sqrt(am * b))); a = am * (v > v0 ? 1 - (v / v0) * (v / v0) : 1 - Math.pow(v / v0, 4)) - am * Math.pow(se / g, 2); if (v > v0) a = Math.max(a, -3.2 + (se / g > 1 ? -am * Math.pow(se / g, 2) : 0)); if (g < 0.7 && v < 0.6) a = Math.min(a, -4); }
      a = Math.max(-8.5, Math.min(am, a)); c.a += (a - c.a) * Math.min(1, dt * 9); c.v = Math.max(0, v + c.a * dt); if (c.v < 0.05 && a <= 0.05) { c.v = 0; }
      if (c.gap !== undefined && c.gap < 1e8) c.gap = Math.max(0.05, c.gap - (c.v - (c.vd || 0)) * dt);
      c.frein = c.a < -0.7 || c.v < 0.2 ? 1 : 0;
      c.clign = c.livre > 0 || (!c.conducteur && c.arret > 0) ? 2 : c.arret > 0 ? -1 : c.passe > 2.5 ? 1 : !c.F.lien && c.F.len - c.s < 32 && Math.abs(c.virage || 0) > 0.45 ? Math.sign(c.virage) : c.F.lien && Math.abs(c.F.virage) > 0.45 ? Math.sign(c.F.virage) : c.clignF > 0 ? c.clignS : 0; if (c.clignF > 0) c.clignF -= dt;
      this.bouge(c, dt); this.montre(c, dt, d);
    }
  }
  /** changement de file simple */
  file(c) {
    const P = c.F; if (P.lien || c.deux || c.dec !== c.base) return; const nb = this.R.nbFiles(P.e); if (nb < 2) return; let k = c.kVoulu;
    if (P.len - c.s > 70 && c.hit && (c.hit.v || 0) < c.v - 1 && c.gap < 25 && c.modele !== 'bus') k = P.k + 1 < nb ? P.k + 1 : P.k - 1;
    if (k === undefined || k === P.k || P.len - c.s < 22 || c.v < 1.5) return; k = P.k + Math.sign(k - P.k); const Q = this.R.file(P.e, P.dir, k);
    for (const o of this.cars) if (o !== c && !o.F.lien && o.F === Q && o.s - c.s > -9 - o.v * 0.4 && o.s - c.s < 9 + c.v * 0.5) return;
    if (!(c.clignF > 0) || c.clignK !== k) { c.clignF = 3.2; c.clignK = k; c.clignS = k > P.k ? 1 : -1; c.tFile = 0.9; return; } if ((c.tFile -= c.dts) > 0) return;
    pointSur(P.pts, P.cum, c.s, t4); const [s] = projette(Q.pts, Q.cum, t4[0], t4[1]); pointSur(Q.pts, Q.cum, s, u4); c.dec = (t4[0] - u4[0]) * -u4[3] + (t4[1] - u4[1]) * u4[2] + 1e-4; c.F = Q; c.s = s; this.suite(c);
  }
  montre(c, dt, d) {
    const W = this.W, f0 = Math.sin(c.cap), f1 = Math.cos(c.cap), e = c.F?.lien ? c.F.vers.e : c.F?.e, pont = e && !e.tunnel && (e.b || (c.F?.lien && c.F.de.e.b));
    const a = c.emp / 2, y = c.poseY ? c.y : e?.tunnel ? W.souterrains?.sol(c.x, c.z) ?? undefined : undefined;
    if (d < 180 || !c.poseY || (this.tic + c.id) % 3 === 0) { const ax = c.x + f0 * a, az = c.z + f1 * a, bx = c.x - f0 * a, bz = c.z - f1 * a, ha = pont ? W.hAt(ax, az) : W.h(ax, az, y), hb = pont ? W.hAt(bx, bz) : W.h(bx, bz, y), yy = (ha + hb) / 2; c.y = c.poseY ? c.y + (yy - c.y) * Math.min(1, dt * 18) : yy; const p = Math.atan2(ha - hb, c.emp); c.tangS = c.poseY ? c.tangS + (p - c.tangS) * Math.min(1, dt * 10) : p; c.poseY = true; }
    c.tang = c.tangS + Math.max(-0.03, Math.min(0.02, c.a * 0.006)); c.tour += (c.v / 0.33) * dt;
    this.parc.pose(c.id, c);
  }
  alentour(x, z, r) { return this.cars.filter((c) => Math.hypot(c.x - x, c.z - z) < r); }
  /** coups de feu, explosion : on fonce, on se fige ou on abandonne sa voiture */
  panique(x, z, r = 45) { for (const c of this.cars) { const d = Math.hypot(c.x - x, c.z - z); if (d > r || c.peur > 2 || !c.conducteur) continue; const a = this.r(); if (a < 0.62 || c.deux) c.peur = 5 + this.r() * 5; else if (a < 0.8 && c.v < 7 && d < 32 && c.modele !== 'bus') this.abandonne(c); else { c.arret = Math.max(c.arret, 2 + this.r() * 3); c.peur = 8; } } }
  effraie(c, coup) { if (c.peur > 2) return; if (coup.type === 'balle' || coup.type === 'explosion') this.panique(c.x, c.z, 4); }
  /** le conducteur s'enfuit à pied, la voiture reste où elle est */
  abandonne(c) { const a = this.quandSort?.(c, 'peur'); c.arret = 1e9; c.lim = 0; if (!a) c.conducteur = null; }
  klaxonne(x, z) { for (const c of this.cars) if (Math.hypot(c.x - x, c.z - z) < 28 && c.v < 1) { c.bloc = Math.max(c.bloc, 5.2); } }
  vide() { while (this.cars.length) this.enleve(this.cars[0]); this.cand = []; }
}
