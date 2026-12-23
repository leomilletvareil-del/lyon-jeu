// Physique d'un hélicoptère accessible : on commande des vitesses, l'assiette suit. Lancement du rotor, effet de sol, toits, façades, atterrissage dur. Pur calcul, marche sous Node.
// cmd = { avance -1..1, cote -1..1 (glissade, + à gauche), lacet -1..1 (+ à gauche), monte -1..1, vite }. V garde les champs de la classe Voiture.
const G = 9.81, borne = (x, a, b) => (x < a ? a : x > b ? b : x), vers = (a, b, d) => a + borne(b - a, -d, d);
export const HELICO = { vmax: 42, vite: 58, monte: 8.5, descend: 7, acc: 7.5, lacet: 1.25, rayon: 2.1, haut: 2.5, plafond: 420, lancement: 3.2 };
const o_ = { x: 0, y: 0, z: 0 }, d_ = { x: 0, y: -1, z: 0 };
/** sol ou toit sous l'appareil */
function plancher(V) { const W = V.W; if (!W.rayon) return W.h(V.x, V.z, V.y); o_.x = V.x; o_.y = V.y + 1.2; o_.z = V.z; d_.x = d_.z = 0; d_.y = -1; const r = W.rayon(o_, d_, 460); if (r) return r.y; const eau = W.surEau?.(V.x, V.z); return eau ? W.YEAU : W.h(V.x, V.z, V.y); }
export function pas(V, dt, e) {
  const W = V.W, f = HELICO, au = V.auSol ?? true; let ev = null; const veut = (e.monte || 0) > .1; V.rotor = borne((V.rotor || 0) + (veut || !au ? dt / f.lancement : V.arret ? -dt / 6 : dt * 0), 0, 1); if (V.rotor > .98) V.pret = true; const force = V.pret && !V.arret ? 1 : 0, casse = V.puissance < .35 ? .35 : 1;
  if ((V.tPl = (V.tPl || 0) - dt) <= 0 || V.pl === undefined) { V.tPl = .06; V.pl = plancher(V); } const haut = V.y - V.pl; let s = Math.sin(V.cap), c = Math.cos(V.cap), vf = V.vx * s + V.vz * c, vg = V.vx * c - V.vz * s; const vmax = e.vite ? f.vite : f.vmax;
  // en vol : vitesses voulues ; l'accélération possible vient de l'inclinaison du rotor
  const lib = au ? 0 : force * casse, cf = borne(e.avance || 0, -1, 1) * (e.avance < 0 ? vmax * .45 : vmax), cg = borne(e.cote || 0, -1, 1) * vmax * .38, freine = !e.avance && !e.cote ? .55 : 1, av = borne((cf - vf) * .9, -f.acc, f.acc) * lib * freine, ag = borne((cg - vg) * 1.1, -f.acc * .8, f.acc * .8) * lib * freine;
  vf += (av - vf * Math.abs(vf) * .0004) * dt; vg += (ag - vg * .12) * dt; if (au) { const q = Math.exp(-dt * 3.2); vf *= q; vg *= q; }
  const lac = borne(e.lacet || 0, -1, 1) * f.lacet * (1 - .45 * Math.min(1, Math.abs(vf) / f.vmax)) * (au ? 0 : force); V.w = vers(V.w, lac, 2.6 * dt); vg -= V.w * vf * .55 * dt; V.cap += V.w * dt; s = Math.sin(V.cap); c = Math.cos(V.cap); V.vx = s * vf + c * vg; V.vz = c * vf - s * vg;
  // montée : le rotor porte dès qu'il est lancé ; près du sol il porte mieux
  const m = borne(e.monte || 0, -1, 1), vyc = m > 0 ? m * f.monte * casse - (casse < 1 ? 3 : 0) : m * Math.min(f.descend, 1.6 + Math.max(0, haut) * .75) - (casse < 1 ? 3 : 0); if (force) { if (!au || m > .1) V.vy = vers(V.vy, vyc, (m > 0 ? 6.5 : 8) * dt); } else if (!au) V.vy = Math.max(-26, V.vy - (G - Math.abs(V.vy) * .22) * dt); else V.vy = 0; if (V.y > f.plafond) V.vy = Math.min(V.vy, 0);
  V.x += V.vx * dt; V.z += V.vz * dt; V.y += V.vy * dt; facades(V, f, dt);
  if (V.y <= V.pl + .001) { const ch = -V.vy, lat = Math.hypot(V.vx, V.vz); if (!au && (ch > 4.5 || lat > 9)) { V.choc = Math.max(V.choc, ch * 1.6 + lat * .5); V.chocN = [0, 0]; V.secousse = 1; if (ch > 9 || lat > 16) ev = 'ecrase'; } V.y = V.pl; V.vy = Math.max(0, V.vy); V.auSol = !(m > .1 && force); if (W.surEau?.(V.x, V.z) && Math.abs(V.pl - W.YEAU) < .3 && !(W.pontAt?.(V.x, V.z) > V.pl + .5)) ev = 'eau'; } else if (haut > .12) V.auSol = false;
  // assiette : vers l'avant quand on accélère, couché dans le virage
  const tC = V.auSol ? 0 : borne(-av / G * .75 - vf * .0042, -.42, .38), rC = V.auSol ? 0 : borne(-(ag + V.w * vf * .9) / G * .8, -.62, .62); V.vt += (16 * (tC - V.tang) - 6.4 * V.vt) * dt; V.vr += (18 * (rC - V.roul) - 6.8 * V.vr) * dt; V.tang += V.vt * dt; V.roul += V.vr * dt; V.solT = V.tang; V.solR = V.roul; V.vf = vf; V.vl = vg; V.axl = av; V.ayl = ag; V.gaz = Math.max(0, m); V.freine = 0; V.braquage = 0; V.contact = V.auSol ? 1 : 0; V.glisse = 0; V.patine = 0; V.tour = (V.tour + dt * 40 * V.rotor) % 6283; V.regime += (V.rotor * (.62 + .28 * Math.max(0, m) + .10 * Math.abs(vf) / f.vmax) - V.regime) * Math.min(1, dt * 3); V.rapport = 1; V.altitude = haut;
  if (V.x < W.minX + 3 || V.x > W.maxX - 3 || V.z < W.minZ + 3 || V.z > W.maxZ - 3) { V.x = borne(V.x, W.minX + 4, W.maxX - 4); V.z = borne(V.z, W.minZ + 4, W.maxZ - 4); V.vx *= -.2; V.vz *= -.2; ev = ev || 'bord'; } if (V.auSol && (V.tSur += dt) > 1) { V.tSur = 0; V.sur = { x: V.x, z: V.z, cap: V.cap, y: V.y }; } return ev;
}
/** façades : quatre sondes devant, derrière et sur les côtés, à hauteur de cabine et de rotor */
function facades(V, f, dt) {
  const W = V.W; if (!W.rayon || V.auSol) return; if ((V.tFa = (V.tFa || 0) - dt) > 0) return; V.tFa = .05; const v = Math.hypot(V.vx, V.vz), k = (V.kFa = ((V.kFa || 0) + 1) % 4);
  for (const [dx, dz, L] of v > 1 ? [[V.vx / v, V.vz / v, 5.2 + v * .06], [Math.sin(V.cap + k * 1.571 + .4), Math.cos(V.cap + k * 1.571 + .4), 4.7]] : [[Math.sin(V.cap + k * 1.571), Math.cos(V.cap + k * 1.571), 4.7]]) for (const h of [1.1, 2.3]) {
    o_.x = V.x; o_.y = V.y + h; o_.z = V.z; d_.x = dx; d_.y = 0; d_.z = dz; const r = W.rayon(o_, d_, L); if (!r) continue; let nx = r.nx ?? -dx, nz = r.nz ?? -dz; const l = Math.hypot(nx, nz); if (l < .3) continue; nx /= l; nz /= l; if (nx * dx + nz * dz > 0) { nx = -nx; nz = -nz; } const pen = Math.min(.6, L - r.t), vn = V.vx * nx + V.vz * nz; V.x += nx * pen * .5; V.z += nz * pen * .5; if (vn < 0) { V.vx -= nx * vn * 1.25; V.vz -= nz * vn * 1.25; if (-vn > 2.5) { V.choc = Math.max(V.choc, -vn); V.chocN = [nx, nz]; V.w += (Math.random() - .5) * -vn * .12; } } return; }
}
export function place(V, x, z, cap, y) { V.x = x; V.z = z; V.cap = cap; V.vx = V.vz = V.vy = V.w = V.tang = V.roul = V.vt = V.vr = V.solT = V.solR = 0; V.pl = undefined; V.y = y ?? 1e3; V.y = plancher(V); V.auSol = true; V.pret = false; V.rotor = 0; }
export default { pas, place };
