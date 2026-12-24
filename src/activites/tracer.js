// Tracés sur le vrai plan de rues : une ligne continue passant par des points donnés, sens uniques évités si possible mais pas obligatoires (une course de nuit s'en moque).
import { pointSur, cumule } from '../jeu/outils.js';
const CONTRE = 1.7, TYPES = [1, 1, 1.02, 1.05, 1.12, 1.2, 1.6, 2.4];   // coût d'un sens interdit ; préférence des grandes voies
class Tas { constructor() { this.a = []; } get n() { return this.a.length; } met(k, v) { const a = this.a; let i = a.push([k, v]) - 1; while (i) { const p = (i - 1) >> 1; if (a[p][0] <= k) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } } ote() { const a = this.a, r = a[0], f = a.pop(); if (a.length) { a[0] = f; let i = 0; for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < a.length && a[c][0] < a[m][0]) m = c; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } } return r; } }
const morceau = (e, a, b, out) => { const t = [0, 0, 0, 0], p = e.pts, c = e.cum; pointSur(p, c, a, t); out.push(t[0], t[1]); if (a < b) { for (let i = 0; i < c.length; i++) if (c[i] > a + 0.5 && c[i] < b - 0.5) out.push(p[i * 2], p[i * 2 + 1]); } else for (let i = c.length - 1; i >= 0; i--) if (c[i] < a - 0.5 && c[i] > b + 0.5) out.push(p[i * 2], p[i * 2 + 1]); pointSur(p, c, b, t); out.push(t[0], t[1]); };

/** points : [[x, z, rue?], …] ; boucle : revient au premier ; pied : rues piétonnes et escaliers permis ; rend { pts: Float32Array, cum, len } ou null */
export function tracer(W, points, { boucle = false, pied = false, tmax = 6 } = {}) {
  const ok = (e) => (pied ? e.t >= 2 : e.t <= tmax) && e.len > 1 && !(e.t === 0 && !pied), N = W.nodes, Q = points.map(([x, z, rue]) => W.reseau.proche(x, z, 70, (e) => ok(e) && (!rue || e.name === rue)) || W.reseau.proche(x, z, 140, ok)); if (Q.some((q) => !q)) return null; if (boucle) Q.push(Q[0]); const out = [];
  for (let i = 0; i + 1 < Q.length; i++) {
    const A = Q[i], B = Q[i + 1], k = (e, avant) => (TYPES[e.t] || 1.5) * (e.o && !avant && !pied ? CONTRE : 1); if (A.e === B.e && Math.abs(A.s - B.s) > 0.5 && k(A.e, B.s > A.s) < 1.7) { morceau(A.e, A.s, B.s, out); continue; }
    const D = new Map(), T = new Tas(), pose = (n, d, de) => { const v = D.get(n); if (v && v.d <= d) return; D.set(n, { d, de, fait: false }); T.met(d, n); }; pose(A.e.b2, (A.e.len - A.s) * k(A.e, true), { e: A.e, dir: 1, n: -1 }); pose(A.e.a, A.s * k(A.e, false), { e: A.e, dir: -1, n: -1 }); let fin = null, best = 1e18;
    while (T.n) { const [d, n] = T.ote(), v = D.get(n); if (v.fait || d > best) continue; v.fait = true; if (n === B.e.a) { const q = d + B.s * k(B.e, true); if (q < best) { best = q; fin = { n, dir: 1 }; } } if (n === B.e.b2) { const q = d + (B.e.len - B.s) * k(B.e, false); if (q < best) { best = q; fin = { n, dir: -1 }; } } for (const o of N[n].tous) if (ok(o.e)) pose(o.o, d + o.e.len * k(o.e, o.dir > 0), { e: o.e, dir: o.dir, n }); }
    if (!fin) return null; const suite = []; for (let n = fin.n; n !== -1;) { const v = D.get(n); suite.push(v.de); n = v.de.n; } suite.reverse(); suite.forEach((q, j) => (j ? morceau(q.e, q.dir > 0 ? 0 : q.e.len, q.dir > 0 ? q.e.len : 0, out) : morceau(q.e, A.s, q.dir > 0 ? q.e.len : 0, out))); morceau(B.e, fin.dir > 0 ? 0 : B.e.len, B.s, out);
  }
  const p = [out[0], out[1]]; for (let i = 2; i < out.length; i += 2) if (Math.hypot(out[i] - p[p.length - 2], out[i + 1] - p[p.length - 1]) > 0.6) p.push(out[i], out[i + 1]); epines(p, boucle); const pts = Float32Array.from(p), cum = cumule(pts); return { pts, cum, len: cum[cum.length - 1] };
}
/** enlève les allers-retours : un point de passage au milieu d'une rue où l'on fait demi-tour sur place */
function epines(p, boucle) {
  if (boucle && p.length > 4 && Math.hypot(p[0] - p[p.length - 2], p[1] - p[p.length - 1]) < 1) p.length -= 2;
  for (let i = 0, n = p.length / 2, sans = 0; n > 4 && sans <= n; i++) { n = p.length / 2; i %= n; if (!boucle && (i === 0 || i === n - 1)) { sans++; continue; } const a = ((i + n - 1) % n) * 2, b = i * 2, c = ((i + 1) % n) * 2, ux = p[b] - p[a], uz = p[b + 1] - p[a + 1], vx = p[c] - p[b], vz = p[c + 1] - p[b + 1], l = Math.hypot(ux, uz) * Math.hypot(vx, vz); if (l < 1e-6 || (ux * vx + uz * vz) / l < -0.96) { p.splice(b, 2); i = Math.max(-1, i - 2); sans = 0; } else sans++; }
  if (boucle) p.push(p[0], p[1]);
}
/** place sur un tracé : [x, z, dx, dz] */
export const surTrace = (T, s, o = [0, 0, 0, 0]) => pointSur(T.pts, T.cum, ((s % T.len) + T.len) % T.len, o);
/** abscisse la plus proche de (x, z), cherchée autour de s0 : [s, distance] */
export function proche(T, x, z, s0, avant = 60, apres = 30) { let bs = s0, bd = 1e9; const o = [0, 0, 0, 0]; for (let d = -apres; d <= avant; d += 3) { surTrace(T, s0 + d, o); const q = Math.hypot(o[0] - x, o[1] - z); if (q < bd) { bd = q; bs = s0 + d; } } return [bs, bd]; }
/** ressauts qui arrêteraient une voiture sur ce tracé (raccord de pont, mur mal lu) : [[s, hauteur], …], vide si tout roule */
export function ressauts(W, T, { pas = 2, max = 0.24 } = {}) { const o = [0, 0, 0, 0], L = []; surTrace(T, 0, o); let y = W.h(o[0], o[1]), sd = -99; for (let s = pas; s < T.len; s += pas) { surTrace(T, s, o); const h = W.h(o[0], o[1], y); if (Math.abs(h - y) > max * pas && s - sd > 6) { L.push([Math.round(s), Math.round((h - y) * 100) / 100, Math.round(o[0]), Math.round(o[1])]); sd = s; } y = h; } return L; }
/** ligne décalée sur le côté (part de -1 à 1 de la demi-chaussée libre), ramenée au milieu là où la rue est étroite : [x, z, x, z…] */
export function cote(W, T, s0, s1, part, { pas = 6, marge = 1.5, boucle = true } = {}) { const o = [0, 0, 0, 0], P = []; let w = 0; for (let s = s0; s < s1; s += pas) { if (!boucle && s > T.len) break; surTrace(T, s, o); const q = W.reseau.proche(o[0], o[1], 12, (e) => e.t <= 8), l = Math.max(0, Math.min(2.6, (q?.e.width || 4) / 2 - marge)) * part, m = l ? W.murs.rayon(o[0], o[1], o[0] - o[3] * (l + Math.sign(l) * marge), o[1] + o[2] * (l + Math.sign(l) * marge)) : 1, b = m < 1 ? l * Math.max(0, m - 0.35) : l; w += (b - w) * 0.45; P.push(o[0] - o[3] * w, o[1] + o[2] * w); } return P; }
