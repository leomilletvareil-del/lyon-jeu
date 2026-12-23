// Voitures garées : mêmes places à chaque partie, montrées autour du joueur. Elles gênent, se poussent, s'empruntent.
import { hasard, pointSur, borne } from './outils.js';
import { neuf } from './vehicules.js';
const TEINTES = ['#e9e9e6', '#1b1c1f', '#8d9096', '#3a4046', '#1f3566', '#6f1d22', '#c9c2b0', '#27463a', '#555a61', '#dcdcd8', '#7d3f22'];

export class Stationnement {
  constructor({ W, parc, max = 140 }) {
    this.W = W; this.parc = parc; this.max = max; this.cases = new Map(); this.vus = new Map(); this.l = []; this.t = 0; this.libres = new Set();
    const l = W.reseau.stationnements || this.devine(); this.n = l.length;
    l.forEach((p, i) => { const k = Math.floor(p[0] / 64) * 1000 + Math.floor(p[1] / 64); let a = this.cases.get(k); if (!a) this.cases.set(k, (a = [])); a.push([p[0], p[1], p[2], i, p[3]]); });
    this.reel = !!W.reseau.stationnements; this.bordes = new Set(); this.passages = new Map(); this.rang = new Map(W.reseau.edges.map((e, i) => [e, i]));
    for (const a of W.reseau.pietons?.aretes || []) if (a.type === 'passage') { const p = a.points[a.points.length >> 1]; this.ajoute(this.passages, p[0], p[1], p); }
    for (const p of W.reseau.arrets || []) this.ajoute(this.passages, p.x, p.z, [p.x, p.z, 11]);
  }
  ajoute(M, x, z, v) { const k = Math.floor(x / 64) * 1000 + Math.floor(z / 64); let a = M.get(k); if (!a) M.set(k, (a = [])); a.push(v); }
  pres(M, x, z, r) { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of M.get((Math.floor(x / 64) + i) * 1000 + Math.floor(z / 64) + j) || []) if (Math.hypot(p[0] - x, p[1] - z) < Math.max(r, p.length === 3 ? p[2] : 0)) return true; return false; }
  /** complète les places relevées : le long des bordures, là où la chaussée réelle laisse la largeur d'une voiture en dehors des files */
  borde(e) {
    const W = this.W, t = [0, 0, 0, 0], n = this.rang.get(e), r = hasard(n * 131 + 7); if (e.t < 3 || e.t > 6 || e.b || e.len < 30) return;
    for (const c of [1, -1]) { if (r() < 0.2) continue; for (let s = 12, k = 0; s < e.len - 12; s += 5.7, k++) {
      if (r() > 0.8) continue; pointSur(e.pts, e.cum, s, t); let d = 0; while (d < 9 && W.marche(t[0] - t[3] * d * c, t[1] + t[2] * d * c) < 0.06) d += 0.2; if (d > 8.5 && W.ville && W.murs.rayon(t[0], t[1], t[0] - t[3] * (e.width / 2 + 3.4) * c, t[1] + t[2] * (e.width / 2 + 3.4) * c) > 0.99) d = e.width / 2 + 2.1; /* bordures pas encore relevées dans ce secteur */ if (d > 8.5 || d < 2.6) continue;
      const o = d - 1.1, x = t[0] - t[3] * o * c, z = t[1] + t[2] * o * c; if (!W.dedans(x, z, 6) || this.pres(this.cases, x, z, 5.2) || this.pres(this.passages, x, z, 5.5)) continue;
      const q = [x, z, Math.atan2(t[2] * (e.o ? 1 : c), t[3] * (e.o ? 1 : c)), 1e6 + n * 400 + (c > 0 ? 0 : 200) + (k % 200), 'b']; this.ajoute(this.cases, x, z, q);
    } }
  }
  /** sans données : le long des rues assez larges, loin des carrefours et des murs */
  devine() {
    const out = [], W = this.W, r = hasard(99), t = [0, 0, 0, 0];
    for (const e of W.reseau.edges) {
      if (e.t < 3 || e.t > 5 || e.len < 32 || e.b) continue; const cotes = e.width > 6.8 ? [1, -1] : [r() < 0.5 ? 1 : -1];
      for (const c of cotes) { if (r() < 0.35) continue; const off = e.width / 2 + 1.05; for (let s = 13; s < e.len - 13; s += 5.7) { pointSur(e.pts, e.cum, s, t); const x = t[0] - t[3] * off * c, z = t[1] + t[2] * off * c; if (!W.dedans(x, z, 6) || W.batimentA(x, z)) continue; let ok = true; W.murs.autour(x, z, 1.9, (id) => { const S = W.murs.s, ax = S[id * 4], az = S[id * 4 + 1], ex = S[id * 4 + 2] - ax, ez = S[id * 4 + 3] - az, u = borne(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1); if (Math.hypot(x - ax - ex * u, z - az - ez * u) < 1.6) ok = false; }); if (!ok) continue; const q = W.reseau.proche(x, z, 8, (o) => o !== e && o.t <= 8); if (q && q.d < q.e.width / 2 + 1.4) continue; out.push([x, z, Math.atan2(t[2] * (e.o ? 1 : c), t[3] * (e.o ? 1 : c))]); } }
    }
    return out;
  }
  /** la place laisse-t-elle passer les files voisines ? (vérifié une fois, à la première apparition) */
  degage(x, z, cap) {
    const R = this.W.reseau, s = Math.sin(cap), c = Math.cos(cap), vus = new Set(); R.hash.autour(x, z, 8, (id) => vus.add(R.edges[Math.floor(R.hash.meta[id] / 4096)]));
    for (const e of vus) { if (e.t > 7) continue; for (const dir of e.o ? [1] : [1, -1]) for (let k = 0; k < R.nbFiles(e); k++) { const p = R.file(e, dir, k).pts; for (let i = 0; i < p.length - 3; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.8)); for (let j = 0; j <= n; j++) { const a = p[i] + (dx * j) / n - x, b = p[i + 1] + (dz * j) / n - z, u = Math.max(0, Math.abs(a * s + b * c) - 2.2), w = Math.max(0, Math.abs(a * c - b * s) - 0.9); if (u * u + w * w < 1.25) return false; } } } }
    return !this.W.batimentA(x, z);
  }
  maj(dt, J) {
    this.t -= dt; if (this.t > 0) return; this.t = 0.2; const R = 135, voulus = [];
    if (this.reel) { const H = this.W.reseau.hash; let n = 0; H.autour(J.x, J.z, R + 20, (id) => { const e = this.W.reseau.edges[Math.floor(H.meta[id] / 4096)]; if (!this.bordes.has(e) && (n < 3 || !this.pretes)) { this.bordes.add(e); this.borde(e); n++; } }); this.pretes = true; }
    for (let i = Math.floor((J.x - R) / 64); i <= Math.floor((J.x + R) / 64); i++) for (let j = Math.floor((J.z - R) / 64); j <= Math.floor((J.z + R) / 64); j++) { const a = this.cases.get(i * 1000 + j); if (a) for (const p of a) { const d = Math.hypot(p[0] - J.x, p[1] - J.z); if (d < R && !this.libres.has(p[3]) && !this.vus.has(p[3])) { const r = hasard(p[3] * 7919 + 13); if (r() < (p[4] === 'h' ? 0.4 : p[4] === 'l' ? 0.35 : p[4] === 'b' ? 0.8 : 0.86) && this.degage(p[0], p[1], p[2])) voulus.push([d, p, r]); else this.libres.add(p[3]); } } }
    for (let i = this.l.length - 1; i >= 0; i--) { const c = this.l[i], d = Math.hypot(c.x - J.x, c.z - J.z); if (d > R + 25 && !c.garde && !c.perso) { this.ote(c); this.parc.retire(c.id); c.id = -1; this.quandPart?.(c); } }
    voulus.sort((a, b) => a[0] - b[0]); let n = 0;
    for (const [, p, r] of voulus) { if (n >= 5 || this.vus.size >= this.max) break; n++; const ferme = r() < 0.88, gare = (...q) => { const c = this.gare(...q); c.verrou = ferme && !c.deux; return c; };      // fermée à clef, sauf quelques étourdis
      if (this.parc.tire && p[4] !== 'l') { const q = this.parc.tire('gare', r, { quartier: this.quartier, heure: this.heure }); if (q && this.parc.connait(q.modele)) { gare(p[3], q.modele, q.couleur, p[0], p[1], p[2] + (r() < 0.12 ? Math.PI : 0) + (r() - 0.5) * 0.04, q.options ? { identite: { options: q.options } } : undefined); continue; } } const M = this.parc.modeles.filter((m) => !/bus|velo|scooter|police|taxi/.test(m)), w = p[4] === 'l' ? r() * 0.17 : r(), modele = w < 0.14 && M.includes('utilitaire') ? 'utilitaire' : w < 0.17 && M.includes('sportive') ? 'sportive' : M.filter((m) => m !== 'sportive' && m !== 'utilitaire')[Math.floor(r() * M.filter((m) => m !== 'sportive' && m !== 'utilitaire').length)] || M[0]; gare(p[3], modele, TEINTES[Math.floor(r() * TEINTES.length)], p[0], p[1], p[2] + (r() < 0.12 ? Math.PI : 0) + (r() - 0.5) * 0.04); }
  }
  met(cle, c) { const a = this.vus.get(cle); if (a === c) return; if (a) this.ote(a); this.vus.set(cle, c); this.l.push(c); }
  ote(c) { if (this.vus.get(c.cle) !== c) return; this.vus.delete(c.cle); const l = this.l, i = l.indexOf(c); if (i >= 0) { l[i] = l[l.length - 1]; l.pop(); } }
  gare(cle, modele, coul, x, z, cap, plus = {}) {
    const c = neuf(this.parc, modele, coul, x, 0, z, cap); c.cle = cle; c.garee = true; c.eteint = true; if (plus.y === undefined) delete plus.y; Object.assign(c, plus); this.redresse(c, plus.y);
    c.id = this.parc.ajoute(modele, coul, c.identite); this.met(cle, c); this.parc.pose(c.id, c); this.quandNait?.(c); return c;
  }
  /** pose le véhicule sur le sol : hauteur et assiette */
  redresse(c, y0) {
    const W = this.W, f0 = Math.sin(c.cap), f1 = Math.cos(c.cap), a = c.L * 0.29, b = c.l * 0.41, ha = W.h(c.x + f0 * a, c.z + f1 * a, y0), hb = W.h(c.x - f0 * a, c.z - f1 * a, y0), hg = W.h(c.x + f1 * b, c.z - f0 * b, y0), hd = W.h(c.x - f1 * b, c.z + f0 * b, y0);
    c.y = (ha + hb) / 2; c.tang = Math.atan2(ha - hb, a * 2); c.roul = Math.atan2(hg - hd, b * 2);
  }
  /** reçoit un véhicule qui s'arrête là (abandonné par le joueur, un pilote ou un conducteur) */
  accueille(c, cle) { c.cle = cle; c.garee = true; c.eteint = true; c.v = c.vx = c.vz = 0; c.frein = 0; c.clign = 0; c.braq *= 0.6; if (c.id < 0) c.id = this.parc.ajoute(c.modele, c.coul, c.identite); this.met(cle, c); this.redresse(c, c.y); this.parc.pose(c.id, c); return c; }
  /** sort un véhicule de la liste sans l'effacer */
  lache(c) { this.ote(c); if (typeof c.cle === 'number') this.libres.add(c.cle); c.garee = false; c.alarme = 0; return c; }
  enleve(c) { this.lache(c); this.parc.retire(c.id); c.id = -1; this.quandPart?.(c); }
  glisse(dt, circ) { const l = this.l; for (let i = l.length - 1; i >= 0; i--) { const c = l[i]; if (c.choc) { circ.glisse(c, dt); this.redresse(c, c.y); } else if (!(c.alarme > 0)) continue; if (c.alarme > 0) { c.alarme -= dt; c.clign = c.alarme > 0 ? 2 : 0; } this.parc.pose(c.id, c); } }
  alentour(x, z, r) { const o = []; for (const c of this.l) if (Math.abs(c.x - x) < r && Math.abs(c.z - z) < r) o.push(c); return o; }
}

/** chocs entre la voiture pilotée V et les autres véhicules (rectangles) ; renvoie la liste des touchés */
export function chocs(V, autres, pousse, moi = null) {
  const R = V.f.l / 2, o = V.f.L / 2 - R, s = Math.sin(V.cap), c = Math.cos(V.cap); let touche = null;
  for (const a of autres) {
    if (a === moi) continue; const dx = V.x - a.x, dz = V.z - a.z, lim = (V.f.L + a.L) / 2 + 0.3; if (dx * dx + dz * dz > lim * lim || Math.abs((a.y || 0) - V.y) > 2.5) continue;
    const fa = Math.sin(a.cap), fb = Math.cos(a.cap);
    for (let k = -1; k <= 1; k++) {
      const rx = s * o * k, rz = c * o * k, px = V.x + rx - a.x, pz = V.z + rz - a.z, u = px * fa + pz * fb, w = px * fb - pz * fa, hu = a.L / 2, hw = a.l / 2, qu = borne(u, -hu, hu), qw = borne(w, -hw, hw);
      let nu = u - qu, nw = w - qw, d = Math.hypot(nu, nw), pen; if (d >= R) continue;
      if (d < 1e-4) { const eu = hu - Math.abs(u), ew = hw - Math.abs(w); if (eu < ew) { nu = Math.sign(u) || 1; nw = 0; pen = R + eu; } else { nw = Math.sign(w) || 1; nu = 0; pen = R + ew; } } else { nu /= d; nw /= d; pen = R - d; }
      const nx = nu * fa + nw * fb, nz = nu * fb - nw * fa, vax = a.choc ? a.choc.vx : a.vx ?? fa * (a.v || 0), vaz = a.choc ? a.choc.vz : a.vz ?? fb * (a.v || 0);
      const vr = -((V.vx - vax) * nx + (V.vz - vaz) * nz), j = V.heurte(rx - nx * R, rz - nz * R, nx, nz, Math.min(pen, 0.35) * 0.8, 0.18, 0.18, a.m || 1500, vax, vaz);
      if (j > 0 && vr > 0.4) { pousse(a, -nx * j, -nz * j, qu * fa + qw * fb, qu * fb - qw * fa, vr); if (!touche || vr > touche.force) touche = { a, force: vr, nx, nz }; }
    }
  }
  return touche;
}
