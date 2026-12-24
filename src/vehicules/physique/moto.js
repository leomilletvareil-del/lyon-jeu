// Deux-roues : la base (pneus, relief, chocs, inclinaison) est celle du jeu ; on ajoute la roue arrière, la roue avant au freinage, le dérapage tenu et la chute. Pur calcul, marche sous Node.
// pas(V, dt, cmd) : boost + gaz = cabrer ; frein avant trop fort = lever l'arrière ; frein à main = glisse. V.cabre (rad) : positif, l'avant se lève. V.chute = force d'une chute sans obstacle.
const borne = (x, a, b) => (x < a ? a : x > b ? b : x), lisse = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** cabre : facilité à lever la roue avant ; pique : à lever l'arrière ; stable : tenue ; assis : hauteur du centre de gravité */
export const DEUX_ROUES = { moto: { cabre: 1, pique: .8 }, moto_sport: { cabre: 1.15, pique: 1 }, moto_trail: { cabre: .85, pique: .55 }, scooter: { cabre: .35, pique: .5 }, scooter_gt: { cabre: .3, pique: .4 }, velo: { cabre: .8, pique: .7, velo: true }, velo_course: { cabre: .6, pique: .9, velo: true }, velo_libre: { cabre: .3, pique: .4, velo: true }, trottinette: { cabre: .1, pique: .9, velo: true } };
const de = (m) => DEUX_ROUES[m] || (/sport/.test(m) ? DEUX_ROUES.moto_sport : /scooter/.test(m) ? DEUX_ROUES.scooter : /velo/.test(m) ? DEUX_ROUES.velo : DEUX_ROUES.moto);
const levee = (V, a) => Math.sin(Math.abs(a)) * V.f.emp * .5;
import { sol } from './voiture.js';
export function pas(V, dt, e) { const ad = V.adherence; V.adherence = ad * sol(V, dt); const ev = pas_(V, dt, e); V.adherence = ad; return ev; }
function pas_(V, dt, e) {
  if (V.cabM !== V.modele) { V.cabM = V.modele; V.cabre = V.vCabre = 0; } const d = de(V.modele), a0 = V.cabre || 0; V.solT -= a0; V.tang -= a0; V.y -= levee(V, a0); const enl = a0 > .08, cmd = (V.cmdM ||= {}); cmd.gaz = e.gaz || 0; cmd.frein = e.frein || 0; cmd.volant = (e.volant || 0) * (enl ? .35 : 1); cmd.main = e.main; cmd.boost = e.boost; const ev = V.pas(dt, cmd), v = Math.abs(V.vf), au = V.contact > .5;
  // roue arrière : couple du moteur contre poids ; au-delà du point d'équilibre (≈ 55°) elle retombe en arrière
  let a = a0, w = V.vCabre || 0; const tire = cmd.gaz > .85 && e.boost && V.vf > .8 && v < 34, frein = cmd.frein > .92 && V.vf > 7 && !e.main && Math.abs(V.braquage) < .12; if (au) { let c = 0; if (tire) c += 7.2 * d.cabre * (1 - lisse(20, 36, v)) * (a < .75 ? 1 : .35); else if (a > .03 && cmd.gaz > .3) c += 3.4 * cmd.gaz * d.cabre; if (cmd.frein > .1 && a > 0) c -= 9; if (frein) c -= 6.0 * d.pique * lisse(6, 13, v); c -= a > 0 ? 5.2 * Math.cos(a + .62) : a < 0 ? -9.5 : 0; w += (c - w * 1.7) * dt; a += w * dt; if (Math.sign(a) !== Math.sign(a0) && a0) { a = 0; w = 0; if (Math.abs(V.vCabre) > 1) V.secousse = Math.max(V.secousse, .3); } if (!tire && !frein && Math.abs(a) < .012) { a = 0; w = 0; } } else { w *= 1 - dt; a += w * dt * .4; }
  a = borne(a, -.55, 1.45); V.vCabre = w; V.cabre = a; if (a > 1.32) tombe(V, 5 + v * .35); // retourné
  // adhérence perdue très penché sur le mouillé, ou guidon braqué à fond freins bloqués
  const pen = Math.abs(V.roul); if (au && v > 5 && pen > .72 + .12 * V.adherence && V.glisse > .55 && V.adherence < .85) { V.tGlis = (V.tGlis || 0) + dt; if (V.tGlis > .35) tombe(V, 5 + v * .3); } else V.tGlis = 0;
  if (!au && (V.tVol = (V.tVol || 0) + dt) > 0) V.volMax = Math.max(V.volMax || 0, -V.vy); else { if (V.tVol > .5 && (V.volMax > 9 || pen > .7)) tombe(V, 6 + V.volMax * .5); V.tVol = 0; V.volMax = 0; }
  V.solT += V.cabre; V.tang += V.cabre; V.y += levee(V, V.cabre); return ev;
}
/** le pilote tombe : JEU lit V.choc (> 4,6 sur un deux-roues = désarçonné) */
function tombe(V, k) { V.choc = Math.max(V.choc, k); V.chocN ||= [0, 0]; V.chute = k; V.cabre = 0; V.vCabre = 0; V.tGlis = 0; }
export default { pas };
