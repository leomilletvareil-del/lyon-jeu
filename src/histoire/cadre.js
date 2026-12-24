// Où poser la caméra d'une scène : on essaie une vingtaine de places par plan et l'on garde la première d'où l'on voit vraiment celui qui parle.
// Un mur, un plafond, un meuble, une voiture garée ou le dos d'un figurant entre la caméra et le visage : la place est refusée.
//   const K = new Cadreur(jeu, qui);   K.cadre({ cadre: 'face', sur, avec, cote, dist, h, fov }) -> { de: [x, y, z], vers: [x, y, z], fov, note }   (monde, y absolu ; note 0 = dégagé)
// Cadres : face, epaule, duo, profil, large, dessus (acteurs), cabine (véhicule), facade (point [x, y, z, cap] d'une fenêtre).
const { sin, cos, hypot, atan2, min, max, abs, PI } = Math, ECRAN = 1.6;
const TOURS = { face: [0.42, 0.62, 0.22, 0.9, -0.42, -0.62, -0.22, -0.9, 1.25, -1.25], profil: [1.35, 1.1, 1.6, -1.35, -1.1, -1.6, 0.8, -0.8], duo: [1.45, 1.15, 1.75, -1.45, -1.15, -1.75, 0.8, -0.8, 2.1, -2.1], large: [0.8, 0.45, 1.2, -0.8, -0.45, -1.2, 1.7, -1.7, 2.4, -2.4, 3.1], dessus: [0.6, 1.2, -0.6, -1.2, 0, 2, -2, 3.1] };
const RECULS = { face: [1, 0.82, 0.68], profil: [1, 0.8, 0.65], duo: [1, 0.82, 0.68, 0.55], large: [1, 0.8, 0.62, 0.48, 0.36], dessus: [1, 0.8, 0.6, 0.45] };
const BASE = { face: [1.35, 1.52, 34], epaule: [1.05, 1.62, 40], duo: [3.1, 1.45, 42], profil: [1.7, 1.5, 34], large: [7.5, 2.6, 48], dessus: [4.6, 5.3, 48] };

export class Cadreur {
  /** qui(cle) : l'acteur qui porte cette clé */
  constructor(jeu, qui = () => null) { this.jeu = jeu; this.qui = qui; this.L = []; }
  get salle() { const S = this.jeu.W.salle, J = this.jeu.J; return S && S.dans(J.x, J.z, J.y) ? S : null; }
  /** visage : l'os de la tête quand le corps est dessiné, sinon d'après la posture */
  tete(q) {
    const J = this.jeu.J, moi = q === J || q?.entite === J.entite, C = moi ? this.jeu.marcheur?.r : q, v = moi ? J.vehicule : q.vehicule, x = q.x, z = q.z, y = q.y ?? this.jeu.W.h(x, z);
    if (v) { const s = sin(v.cap), c = cos(v.cap), g = moi || q.placeV === 'conducteur' ? 1 : -1, h = (v.h || 1.45) > 1.8 ? 1.5 : 1.12; return { x: v.x + c * 0.36 * g + s * 0.1, y: (v.y || 0) + h, z: v.z - s * 0.36 * g + c * 0.1, cap: v.cap, pied: v.y || 0 }; }
    if (C?.os && C.fig && !C.inerte) try { const p = C.os(5, [0, 0, 0]); if (hypot(p[0] - x, p[2] - z) < 1.6 && p[1] - y > 0.25 && p[1] - y < 2.3) return { x: p[0], y: p[1] + 0.02, z: p[2], cap: q.cap || 0, pied: y }; } catch { /* corps pas encore posé */ }
    const p = q.posture, h = p === 'assis' ? 1.2 : p === 'accroupi' || p === 'couvert' ? 1.05 : p === 'a_terre' ? 0.3 : 1.58; return { x, y: y + h, z, cap: q.cap || 0, pied: y };
  }
  /** part de la ligne o -> p libre de murs, de plafond, de meubles, de sol (1 = tout) ; la caméra garde 25 cm de recul */
  libre(o, p, marge = 0.25) { const dx = p.x - o.x, dy = p.y - o.y, dz = p.z - o.z, L = hypot(dx, dy, dz); if (L < 0.05) return 1; const d = { x: dx / L, y: dy / L, z: dz / L }, R = this.salle || this.jeu.W; let r = null; try { r = R.rayon(o, d, L + marge); } catch { return this.jeu.W.murs.rayon(o.x, o.z, p.x, p.z); } return r ? max(0, min(1, (r.t - marge) / L)) : 1; }
  /** un véhicule entre les deux (ou la caméra dedans) */
  tole(o, p, sauf) {
    if (this.salle) return false; const l = this.jeu.vehicules?.pres?.((o.x + p.x) / 2, (o.z + p.z) / 2, hypot(p.x - o.x, p.z - o.z) / 2 + 5) || [];
    for (const v of l) {
      if (v === sauf || v.vide) continue; const s = sin(v.cap), c = cos(v.cap), hu = (v.L || 4.5) / 2 + 0.2, hw = (v.l || 1.8) / 2 + ((v.h || 1.5) > 1.7 ? 0.42 : 0.26) /* les rétroviseurs */, f = (q) => { const dx = q.x - v.x, dz = q.z - v.z; return [dx * s + dz * c, dx * c - dz * s]; }, [u0, w0] = f(o), [u1, w1] = f(p); if (abs(u0) < hu && abs(w0) < hw) { if (abs(u1) < hu + 0.3 && abs(w1) < hw + 0.3 && p.y < (v.y || 0) + (v.h || 1.5) + 0.3) return true; continue; } let a = 0, b = 1, hors = false;
      for (const [x, y, h] of [[u0, u1, hu], [w0, w1, hw]]) { const d = y - x; if (abs(d) < 1e-6) { if (abs(x) > h) hors = true; continue; } let i = (-h - x) / d, j = (h - x) / d; if (i > j) [i, j] = [j, i]; a = max(a, i); b = min(b, j); } if (hors || a > b) continue; const bas = min(o.y + (p.y - o.y) * a, o.y + (p.y - o.y) * b); if (bas < (v.y || 0) + (v.h || 1.5) + 0.1) return true;
    } return false;
  }
  /** un accessoire de la mission (barque, bâche, table…) entre les deux, ou la caméra dedans */
  meuble(o, p) {
    const G = this.jeu.partie?.m?.gabarits; if (!G?.length) return 0; let n = 0; for (const g of G) { if (g.parti || hypot(g.x - o.x, g.z - o.z) > 14) continue; const s = sin(g.cap), c = cos(g.cap), f = (q) => { const dx = q.x - g.x, dz = q.z - g.z; return [dx * c - dz * s, q.y - g.y, dx * s + dz * c]; }, A = f(o), B = f(p), m = 0.12; if (B.every((v, i) => v > g.a[i] - m && v < g.b[i] + m)) { n += 3; continue; } if (A.every((v, i) => v > g.a[i] && v < g.b[i])) continue;
      let t0 = 0.06, t1 = 1, hors = false; for (let i = 0; i < 3 && !hors; i++) { const d = B[i] - A[i], lo = g.a[i], hi = g.b[i]; if (abs(d) < 1e-6) { if (A[i] < lo || A[i] > hi) hors = true; continue; } let u = (lo - A[i]) / d, w = (hi - A[i]) / d; if (u > w) [u, w] = [w, u]; t0 = max(t0, u); t1 = min(t1, w); } if (!hors && t0 < t1) n += 1.2; } return n;
  }
  /** un mur ou un toit tout près, sur un bord de l'image : la moitié du plan est perdue. Deux coups d'œil, à gauche et à droite du sujet */
  bords(o, p) {
    const dx = o.x - p.x, dy = o.y - p.y, dz = o.z - p.z, D = hypot(dx, dz) || 0.1, L = hypot(D, dy); let n = 0; for (const e of [0.5, -0.5]) { const q = { x: p.x + dx * 0.92 + (dz / D) * L * e, y: p.y + dy * 0.92, z: p.z + dz * 0.92 - (dx / D) * L * e }, l = this.libre(p, q, 0.05); if (l < 0.55) n += (0.55 - l) * 1.7; } return min(1.3, n);
  }
  /** un panneau, un réverbère, un feu près de l'objectif : à moins de trois mètres, un poteau mange un quart de l'image */
  poteau(o, p) {
    if (!this.mob?.length) return 0; const dx = o.x - p.x, dz = o.z - p.z, L = hypot(dx, dz) || 1; let n = 0;
    for (const a of this.mob) { const ax = a.x - p.x, az = a.z - p.z, t = (ax * dx + az * dz) / L, e = abs(ax * dz - az * dx) / L, l = a.nom === 'poteau_panneau' ? 0.42 : max(0.08, min(1.2, a.r || 0.1)), haut = (a.y ?? p.y - 1.6) + (a.h ?? 3); if (haut < p.y - max(0, t) * 0.42) continue; if (hypot(ax, az) < l + 0.28) { n += 2.5; continue; } if (t < 0.1 || t > L - 0.15) continue; if (e < l + 0.14 && haut > p.y + ((o.y - p.y) * t) / L - 0.3) n += 1.7; else if (t < 3.2 && e < t * 0.72 + l) n += 1.4 * (1 - t / 3.6); }
    return min(3, n);
  }
  /** le mobilier de la rue autour d'un point (vide dans une pièce) */
  rue(x, z, r = 11) { this.mob = null; if (!this.salle) try { this.mob = (this.jeu.M?.mobilier?.obstacles?.(x, z, r) || []).filter((a) => (a.h ?? 3) > 1.25); } catch { /* sans mobilier */ } return this.mob; }
  /** une caméra posée à la main : si un poteau est devant, elle se décale un peu de côté */
  degage(de, vers) { if (!this.rue(de.x, de.z, 7)?.length || !this.poteau(vers, de)) return de; const dx = vers.x - de.x, dz = vers.z - de.z, L = hypot(dx, dz) || 1; let b = de, bn = this.poteau(vers, de); for (const e of [0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4]) { const q = { x: de.x + (dz / L) * e, y: de.y, z: de.z - (dx / L) * e }; if (this.libre(vers, q) < this.libre(vers, de) - 0.02 || this.jeu.W.batimentA?.(q.x, q.z)) continue; const n = this.poteau(vers, q); if (n < bn - 0.25) { b = q; bn = n; if (!n) break; } } return b; }
  /** quelqu'un devant l'objectif */
  dos(o, p, sauf) {
    let n = 0; const dx = p.x - o.x, dz = p.z - o.z, L2 = dx * dx + dz * dz || 1; for (const a of this.L) { if (sauf.includes(a) || a.vehicule || a.entite?.mort || a.fantome) continue; const t = ((a.x - o.x) * dx + (a.z - o.z) * dz) / L2; if (t < 0.08 || t > 1.12) continue; const u = min(1, t), e = hypot(a.x - o.x - dx * u, a.z - o.z - dz * u), y = o.y + (p.y - o.y) * u; if (y > (a.y || 0) + 1.85) continue; if (e < 0.34) n += 1; else if (t > 0.6 && e < 0.62) n += 0.5; } return n;
  }
  /** les feuilles : au-dessus de deux mètres soixante, à moins de trois mètres d'un tronc, on ne voit plus que des platanes */
  feuilles(o, p) { if (!this.arbres?.length) return 0; const W = this.jeu.W; let n = 0; for (const a of this.arbres) { a.y ??= W.h(a.x, a.z); const d = hypot(p.x - a.x, p.z - a.z), y = p.y - a.y; if (d < 3.4 && y > 2.6 && y < 12) n += 1.7; else for (let k = 0.25; k < 0.95; k += 0.17) { const x = o.x + (p.x - o.x) * k, z = o.z + (p.z - o.z) * k, h = o.y + (p.y - o.y) * k - a.y; if (h > 2.7 && h < 12 && hypot(x - a.x, z - a.z) < 2.9) { n += 0.3; } } } return min(2.4, n); }
  /** note d'une place : ce qui cache les visages, puis l'ordre de préférence */
  note(p, vus, sauf, rang, voit) { let s = rang * 0.012, l0 = 1; vus.forEach((v, i) => { const l = this.libre(v, p), g = this.meuble(v, p); s += i ? g * 0.5 : g; if (!i) { l0 = l; if (!this.salle && this.jeu.W.batimentA?.(p.x, p.z) && !this.jeu.W.batimentA(v.x, v.z)) s += 3; /* la caméra dans un immeuble */ if (l < 1 && hypot(p.x - v.x, p.z - v.z) * l < 0.75) s += 2.5; /* nez contre l'objectif */ } s += (1 - l) * (i ? 1.6 : 3) + (l < 1 ? 0.25 : 0) + (this.tole(v, p, Array.isArray(voit) ? voit[i] : voit) ? (i ? 1.2 : 2.5) : 0) + this.dos(v, p, sauf) * (i ? 0.5 : 0.8) + this.poteau(v, p) * (i ? 0.3 : 0.7); }); if (s < 1.2) s += this.bords(vus[0], p) * 0.75; p.l = l0; return s + this.feuilles(vus[0], p); }
  /** la première place dégagée, sinon la moins mauvaise ; une place trop loin derrière un mur est ramenée devant */
  choisit(places, vus, sauf, voit = null) { let b = null, bs = 1e9; const J = this.jeu.J, m = this.qui('*') || []; let F = null; try { F = this.salle ? null : this.jeu.systemes?.get?.('gens')?.foule?.proches?.(vus[0].x, vus[0].z, 9); } catch { /* pas de foule */ } this.L = [...m, ...(J.pied ? [J] : []), ...(F || [])]; this.arbres = null; if (!this.salle) try { this.arbres = this.jeu.M?.vegetation?.obstacles?.(vus[0].x, vus[0].z, 15) || null; } catch { /* sans arbres */ } this.rue(vus[0].x, vus[0].z); places.forEach((p, i) => { if (bs < 0.2) return; const s = this.note(p, vus, sauf, i, voit); if (s < bs) { bs = s; b = p; } }); if (b && b.l < 1) { const o = vus[0], k = max(0.25, b.l * 0.95); b = { ...b, x: o.x + (b.x - o.x) * k, y: o.y + (b.y - o.y) * k, z: o.z + (b.z - o.z) * k }; } return { p: b, note: bs }; }

  cadre(c) {
    if (c.cadre === 'cabine') return this.cabine(c); if (c.cadre === 'facade') return this.facade(c); const J = this.jeu.J, de = (q) => (typeof q === 'string' ? this.qui(q) : q) || null, A = de(c.sur) || J, B = de(c.avec), S = this.tete(A); let V = B && B !== A ? this.tete(B) : null, k = BASE[c.cadre] ? c.cadre : 'face', ample = 0; if (V && hypot(V.x - S.x, V.z - S.z) < 0.15) V = null;
    if (k === 'epaule' && !V) k = 'face'; if (k === 'duo') { const e = V ? hypot(V.x - S.x, V.z - S.z) : 0; if (!V || e >= 6.5) { k = 'large'; ample = max(4.5, e * 0.9); } }
    let cap = V ? atan2(V.x - S.x, V.z - S.z) : S.cap; if (V && k !== 'duo' && !A.vehicule) { const e = atan2(sin(cap - S.cap), cos(cap - S.cap)); if (k === 'epaule' && abs(e) > 1.7) { k = 'face'; } if (k === 'face' || k === 'profil') { if (abs(e) > 0.8) cap = S.cap + (e > 0 ? 0.8 : -0.8); } } /* celui qui ne peut pas se tourner (assis) est filmé de son côté */ const [d0, h0, f0] = BASE[k], g = V ? hypot(V.x - S.x, V.z - S.z) : 0, cote = A.gesteH?.nom === 'parapluie' && (k === 'face' || k === 'profil') ? -1 : c.cote || 1, /* le manche du parapluie est à main gauche : on filme de l'autre côté */ dh = (c.h ?? h0) - h0, plafond = this.salle ? S.pied + (this.salle.plafond || 2.7) - 0.22 : 1e9, sauf = [A, B].filter(Boolean); let d = c.dist || ample || d0, vise = { x: S.x, y: S.y - 0.08, z: S.z }, fov = c.fov || f0, l = [], vus = [S];
    if (k === 'epaule' && V) { for (const m of [cote, -cote]) for (const [r, e] of [[0.85, 0.42], [0.62, 0.45], [0.95, 0.7], [0.4, 0.5]]) l.push({ x: V.x + sin(cap) * r + cos(cap) * m * e, y: V.y + 0.06 + dh, z: V.z + cos(cap) * r - sin(cap) * m * e }); }
    else if (k === 'duo') {
      vise = { x: (S.x + V.x) / 2, y: (S.y + V.y) / 2 - 0.2, z: (S.z + V.z) / 2 }; vus = [S, V]; const besoin = g / 2 + 0.45; d = max(c.dist || 0, 2.1, besoin / 0.62); for (const r of RECULS.duo) for (const a of TOURS.duo) l.push({ x: vise.x + sin(cap + a * cote) * d * r, y: vise.y + 0.12 + dh, z: vise.z + cos(cap + a * cote) * d * r, r, a });
    } else {
      const loin = k === 'large' || k === 'dessus'; if (loin) { vise.y -= k === 'large' ? 0.25 : 0.5; if (V && g < 9) vise = { x: S.x * 0.65 + V.x * 0.35, y: vise.y, z: S.z * 0.65 + V.z * 0.35 }; if (V && k === 'large') vus.push(V); if (this.salle) d = min(d, k === 'dessus' ? 3.6 : 5.5); }
      for (const r of RECULS[k]) for (const a of TOURS[k]) { const D = d * r, o = loin ? vise : S, y = k === 'large' ? S.pied + (c.h ?? h0) * (0.55 + 0.45 * r) : k === 'dessus' ? S.pied + (c.h ?? max(3, d * 1.15)) * r : S.y - 0.03 + dh; l.push({ x: o.x + sin(cap + a * cote) * D, y: min(y, plafond), z: o.z + cos(cap + a * cote) * D, r }); }
      if (!loin) for (const H of [0.45, 0.85]) for (const a of TOURS[k].slice(0, 6)) l.push({ x: S.x + sin(cap + a * cote) * d * 1.15, y: min(S.y + H + dh, plafond), z: S.z + cos(cap + a * cote) * d * 1.15, r: 1 });   // par-dessus la voiture garée
    }
    const caisse = (q) => (!q ? null : q === J || q.joueur ? J.vehicule : q.vehicule) || null; /* chacun est vu à travers sa propre voiture, pas à travers celle de l'autre */ let { p, note } = this.choisit(l, vus, sauf, [caisse(A), caisse(B)]); if (note > 0.9 && k !== 'face' && k !== 'large') { const q = this.cadre({ ...c, cadre: 'face', dist: undefined, h: undefined, fov: undefined }); if (q.note < note - 0.3) return q; }
    if (k === 'duo') { const D = hypot(p.x - vise.x, p.z - vise.z), larg = (g / 2) * abs(sin(atan2(p.x - vise.x, p.z - vise.z) - cap)) + 0.42; fov = c.fov || min(60, max(30, ((2 * Math.atan(larg / (D * ECRAN))) * 180) / PI + 4)); } else if ((k === 'large' || k === 'dessus') && !c.fov) { const D = hypot(p.x - vise.x, p.y - vise.y, p.z - vise.z); fov = min(64, max(f0, f0 + (4.2 - D) * 6)); }
    return { de: [p.x, p.y, p.z], vers: [vise.x, vise.y, vise.z], fov, note };
  }
  /** devant le pare-brise : on voit ceux qui sont assis devant ; à défaut, par la vitre */
  cabine({ sur: v, cote = 1, d = 2.9, h = 1.5, fov = 34 }) {
    const s = sin(v.cap), c = cos(v.cap), y = v.y || 0, grand = (v.h || 1.45) > 1.8, o = { x: v.x + s * 0.55, y: y + (grand ? 1.45 : 1.12), z: v.z + c * 0.55 }, vise = { x: v.x + s * 0.35, y: y + 1.18 + (grand ? 0.12 : 0), z: v.z + c * 0.35 }, l = [], L = (v.L || 4.6) / 2;
    for (const [r, H] of [[1, 0], [0.8, 0], [1, 0.45], [0.72, 0.3], [1.1, 0.9]]) for (const m of [cote, -cote]) { const k = L + d * r - 1; l.push({ x: v.x + s * k + c * 0.9 * m, y: y + h + H, z: v.z + c * k - s * 0.9 * m }); } for (const m of [cote, -cote]) for (const a of [0.75, 1.15]) { const k = L * 0.4 + 2.1; l.push({ x: v.x + sin(v.cap + a * m) * k, y: y + h + 0.05, z: v.z + cos(v.cap + a * m) * k }); }
    const { p, note } = this.choisit(l, [o], [], v); return { de: [p.x, p.y, p.z], vers: [vise.x, vise.y, vise.z], fov, note };
  }
  /** une fenêtre vue de la rue, par-dessus les voitures garées s'il le faut */
  facade({ sur: [x, y, z, a], recul = 9, fov = 40 }) { const s = sin(a), c = cos(a), o = { x: x + s * 0.5, y, z: z + c * 0.5 }, sol = this.jeu.W.h(x + s * 1.2, z + c * 1.2), l = []; for (const H of [1.7, 2.9, 4.2]) for (const r of [1, 0.8, 0.62, 0.46]) for (const u of [2.2, -2.2, 0, 4, -4]) l.push({ x: x + s * recul * r + c * u, y: sol + H, z: z + c * recul * r - s * u }); const { p, note } = this.choisit(l, [o], [], null); return { de: [p.x, p.y, p.z], vers: [x, y, z], fov, note }; }
}
