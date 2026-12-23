// Physique des bateaux : flottaison sur la houle, coque qui déjauge, gîte dans les virages, berges, quais et piles de pont. Pur calcul, marche sous Node.
// Même forme que les autres physiques du jeu : pas(V, dt, cmd) écrit dans les champs de la classe Voiture (src/jeu/conduite.js). Pas fixe conseillé : 1/120 s.
const G = 9.81, borne = (x, a, b) => (x < a ? a : x > b ? b : x), lisse = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** masse (kg), pousse (m/s²), vmax (m/s), tirant (m), larg et long de coque (m), dejauge (m/s, 0 = jamais), braq (rad), rame : avance par coups d'avirons */
export const BATEAUX = {
  zodiac: { masse: 780, pousse: 5.2, vmax: 19, tirant: .32, long: 4.7, larg: 1.95, dejauge: 6.5, braq: .60, houle: 1.15, frein: 2.6 },
  vedette: { masse: 1650, pousse: 4.8, vmax: 23, tirant: .42, long: 6.8, larg: 2.35, dejauge: 7.5, braq: .52, houle: .85, frein: 2.4 },
  barque: { masse: 260, pousse: .85, vmax: 2.3, tirant: .16, long: 4.2, larg: 1.45, dejauge: 0, braq: .9, houle: 1.1, frein: .8, rame: 1.7 },
  aviron: { masse: 105, pousse: 1.5, vmax: 5.4, tirant: .08, long: 8, larg: .3, dejauge: 0, braq: .5, houle: .6, frein: .9, rame: 1.9 },
  peniche: { masse: 250000, pousse: .10, vmax: 3.6, tirant: 1.5, long: 38, larg: 5, dejauge: 0, braq: .75, houle: .05, frein: .06 },
};
export const ficheBateau = (m) => BATEAUX[m] || BATEAUX[/peniche/.test(m) ? 'peniche' : /barque|canot/.test(m) ? 'barque' : /aviron|skiff/.test(m) ? 'aviron' : /zodiac|semi/.test(m) ? 'zodiac' : 'vedette'];
/** houle de rivière (m) au point (x, z) à l'instant t ; vent 0..1. Rend aussi ses pentes. Quatre trains de vagues croisés, à faire suivre au dessin de l'eau. */
const ONDES = [[.42, .26, .034], [-.31, .55, .024], [.95, -.38, .014], [-.8, -1.15, .009]], o_ = { y: 0, dx: 0, dz: 0 };
export function houle(x, z, t, vent = .35) { let y = 0, dx = 0, dz = 0; const k = .55 + vent * 1.9; for (const [a, b, h] of ONDES) { const l = Math.hypot(a, b), f = a * x + b * z - Math.sqrt(G * l) * t, s = Math.sin(f), c = Math.cos(f) * h * k; y += s * h * k; dx += c * a; dz += c * b; } o_.y = y; o_.dx = dx; o_.dz = dz; return o_; }
/** niveau de l'eau au point donné, ou null hors de l'eau */
export function niveauEau(W, x, z) { const n = W.niveauEau?.(x, z); if (n !== undefined && n !== null) return n; return W.surEau(x, z) ? W.YEAU : null; }
export function pas(V, dt, e) {
  if (V.bat?.nom !== V.modele) { V.bat = { ...ficheBateau(V.modele), nom: V.modele }; const n = niveauEau(V.W, V.x, V.z); if (n !== null && Math.abs(V.y - n) > .8) { V.y = n; V.vy = 0; } V.coule = 0; V.dansEau = 1; }
  const W = V.W, f = V.bat, n0 = niveauEau(W, V.x, V.z); V.tEau = (V.tEau || 0) + dt; if (n0 !== null) V.nEau = n0; const eau = V.nEau ?? W.YEAU, vent = W.vent ?? .35; let ev = null;
  let gaz = e.gaz || 0, fr = e.frein || 0, vol = borne(e.volant || 0, -1, 1); if (V.fige > 0) { V.fige -= dt; gaz = 0; fr = 0; vol = 0; } let s = Math.sin(V.cap), c = Math.cos(V.cap), vf = V.vx * s + V.vz * c, vg = V.vx * c - V.vz * s; const v = Math.abs(vf);
  V.volant += borne(vol - V.volant, -3.2 * dt, 3.2 * dt); V.braquage += (V.volant * f.braq - V.braquage) * Math.min(1, dt * 9); const boost = (V.enBoost = !!e.boost && V.boost > .02 && gaz > .1); V.boost = borne(V.boost + (boost ? -.22 : .05) * dt, 0, 1); V.gaz = gaz; V.freine = fr;
  // à la rame, l'effort vient par coups
  let k = 1; if (f.rame) { V.coup = (V.coup || 0) + dt * (gaz || fr ? f.rame * (boost ? 1.35 : 1) : 0); const p = V.coup % 1; k = p < .45 ? 3.5 * Math.sin((p / .45) * Math.PI) : 0; }
  const vmax = f.vmax * (boost ? 1.18 : 1) * V.puissance, dej = f.dejauge ? lisse(f.dejauge * .65, f.dejauge * 1.35, v) : 0, moteur = (gaz * f.pousse * (boost ? 1.3 : 1) * k - fr * f.pousse * (vf > .5 ? 1 : .45) * k) * (V.dansEau ?? 1), sec = V.dansEau ?? 1;
  // traînée : quadratique, plus une bosse avant de déjauger ; la coque refuse de glisser de côté
  const cx = f.pousse / (vmax * vmax), bosse = f.dejauge ? .55 * Math.exp(-(((v - f.dejauge * .8) / (f.dejauge * .35)) ** 2)) : 0; let ax = moteur * Math.cos(V.braquage) - Math.sign(vf) * (cx * vf * vf + bosse * Math.min(1, v) + Math.min(.10, f.pousse * .12) * lisse(0, .4, v)) * sec, ay = -vg * (1.1 + v * (.16 + .10 * (1 - dej))) * sec;
  const gite = V.roul; vf += ax * dt; vg += ay * dt; const F = moteur * Math.sin(V.braquage), couple = (F * .46 * f.long + vf * v * Math.sin(V.braquage) * .075 * f.long) / (f.long * f.long * .11 + 1); V.w += (couple * sec - V.w * (1.5 + v * .10) * sec) * dt; { const wm = Math.min(1.7, 7.5 / Math.max(3.5, v)); V.w = borne(V.w, -wm, wm); } vg -= V.w * vf * .22 * dt;
  V.cap += V.w * dt; s = Math.sin(V.cap); c = Math.cos(V.cap); V.vx = s * vf + c * vg; V.vz = c * vf - s * vg; V.x += V.vx * dt; V.z += V.vz * dt; V.axl += (ax - V.axl) * Math.min(1, dt * 8); V.ayl += (V.w * vf - V.ayl) * Math.min(1, dt * 8);
  V.tour += (gaz * 30 + v) * dt; V.regime += (borne(.12 + gaz * .75 + v / vmax * .12, .1, 1.05) - V.regime) * Math.min(1, dt * 5); V.rapport = 1; V.patine = 0; V.glisse = 0;
  // flottaison : trois points de la coque suivent la houle ; l'élan fait décoller à la crête
  const a = f.long * .33, b = f.larg * .36, H = f.houle, hv = houle(V.x + s * a, V.z + c * a, V.tEau, vent).y, ha = houle(V.x - s * a, V.z - c * a, V.tEau, vent).y, hg = houle(V.x + c * b, V.z - s * b, V.tEau, vent).y, hd = houle(V.x - c * b, V.z + s * b, V.tEau, vent).y, yT = eau + (hv + ha + hg + hd) * .25 * H + dej * f.tirant * .42;
  const enf = yT - V.y, ap = borne(1 + enf / (f.tirant * 1.3), 0, 2.2); V.dansEau = Math.min(1, ap * 1.6); if (ap > .02) V.vy += (G * (ap - 1) * 1.0 - V.vy * (2.6 + v * .10) * V.dansEau) * dt; else V.vy -= G * dt; V.y += V.vy * dt; const tape = V.dansEauAv < .25 && V.dansEau > .5 && V.vy < -1; if (tape) V.secousse = Math.max(V.secousse, Math.min(1, -V.vy * .22)); V.dansEauAv = V.dansEau; V.contact = V.dansEau;
  const tC = Math.atan2(hv - ha, 2 * a) * H + (f.dejauge ? .16 * Math.exp(-(((v - f.dejauge * .85) / (f.dejauge * .45)) ** 2)) + .045 * dej : .01 * v) * Math.sign(vf || 1) + borne(ax * .010, -.06, .06), rC = Math.atan2(hg - hd, 2 * b) * H * .7 - borne(V.w * vf * (f.dejauge ? .045 : -.012), -.42, .42); // une coque qui déjauge se couche vers l'intérieur
  const kt = 26 / Math.sqrt(1 + f.masse / 4000), kr = 34 / Math.sqrt(1 + f.masse / 4000); V.vt += (kt * (tC - V.tang) - 5.2 * V.vt) * dt * (.3 + .7 * V.dansEau); V.vr += (kr * (rC - V.roul) - 6.2 * V.vr) * dt * (.3 + .7 * V.dansEau); V.tang += V.vt * dt; V.roul += V.vr * dt; V.solT = V.tang; V.solR = V.roul; void gite;
  rives(V, f, eau); V.murs?.(); s = Math.sin(V.cap); c = Math.cos(V.cap); V.vf = V.vx * s + V.vz * c; V.vl = V.vx * c - V.vz * s; V.ecume = lisse(1.2, 8, V.vitesse) * V.dansEau; if ((V.tSur += dt) > 1 && n0 !== null) { V.tSur = 0; V.sur = { x: V.x, z: V.z, cap: V.cap, y: eau }; }
  if (n0 === null) { V.sec = (V.sec || 0) + dt; if (V.sec > 1.5 && V.vitesse < .5) { ev = 'echoue'; V.sec = 0; } } else V.sec = 0; if (V.x < W.minX + 3 || V.x > W.maxX - 3 || V.z < W.minZ + 3 || V.z > W.maxZ - 3) { V.vx *= -.3; V.vz *= -.3; V.x = borne(V.x, W.minX + 4, W.maxX - 4); V.z = borne(V.z, W.minZ + 4, W.maxZ - 4); ev = 'bord'; } return ev;
}
/** berges, quais et hauts-fonds : huit points du contour ; le fond qui remonte repousse la coque le long de sa pente */
function rives(V, f, eau) {
  const W = V.W, sol = W.solAt || W.h, s = Math.sin(V.cap), c = Math.cos(V.cap), A = f.long / 2, B = f.larg / 2, lim = eau - Math.min(.25, f.tirant * .5);
  for (let i = 0; i < 8; i++) { const u = [1, .72, .72, 0, 0, -.9, -.9, -1][i] * A, w = [0, .72, -.72, 1, -1, .8, -.8, 0][i] * B, rx = s * u + c * w, rz = c * u - s * w, px = V.x + rx, pz = V.z + rz, h = sol.call(W, px, pz); if (h < lim) continue; const E = .9, gx = sol.call(W, px + E, pz) - sol.call(W, px - E, pz), gz = sol.call(W, px, pz + E) - sol.call(W, px, pz - E), l = Math.hypot(gx, gz); if (l < 1e-3) continue; V.heurte(rx, rz, -gx / l, -gz / l, Math.min(.12, (h - lim) * .2 + .01), h - lim > .6 ? .15 : 0, h - lim > .6 ? .15 : .5); }
}
/** pose un bateau à l'eau */
export function place(V, x, z, cap) { V.x = x; V.z = z; V.cap = cap; V.vx = V.vz = V.vy = V.w = V.tang = V.roul = V.vt = V.vr = V.solT = V.solR = 0; V.nEau = niveauEau(V.W, x, z) ?? V.W.YEAU; V.y = V.nEau; V.dansEau = 1; V.sur = { x, z, cap, y: V.y }; }
export default { pas, place };
