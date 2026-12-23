// Que vaut un point de la carte pour une scène ?   node tools/histoire/place.mjs "nom:x,z" "nom2:x,z"…
// Rend : rue et quartier, dans un immeuble ?, dans l'eau ?, hauteur, chaussée la plus proche (voiture), rue la plus proche (à pied), trottoir devant.
import { monde } from '../sims/noyau.mjs';
export async function outilsDePlace() {
  const W = await monde(), { Partie } = await import('../../src/jeu/partie.js'), P = new Partie({ W, J: {}, police: {}, circulation: null, save: {} });
  const r1 = (v) => Math.round(v * 10) / 10;
  return { W, P, regarde(x, z) { const l = W.lieu(x, z), v = P.accroche(x, z), p = P.accroche(x, z, true), d = P.devant(x, z); return { rue: l.rue, quartier: l.quartier, dedans: W.dedans(x, z, 2), mur: !!W.batimentA(x, z), eau: W.surEau(x, z), h: r1(W.h(x, z)), voiture: [r1(v.x), r1(v.z), v.rue, r1(Math.hypot(v.x - x, v.z - z)), r1(v.cap)], pied: [r1(p.x), r1(p.z), p.rue, r1(Math.hypot(p.x - x, p.z - z))], devant: [r1(d.x), r1(d.z), d.ok, !!W.batimentA(d.x, d.z)] }; } };
}
if (process.argv[1]?.endsWith('place.mjs')) { const O = await outilsDePlace(); for (const a of process.argv.slice(2)) { const [n, c] = a.includes(':') ? a.split(':') : ['', a], [x, z] = c.split(',').map(Number), q = O.regarde(x, z); console.log(`${n.padEnd(20)} ${x},${z} h ${q.h} ${q.mur ? 'IMMEUBLE ' : ''}${q.eau ? 'EAU ' : ''}${q.dedans ? '' : 'HORS '}| ${q.rue} (${q.quartier}) | voiture ${q.voiture.join(' ')} | pied ${q.pied.join(' ')} | devant ${q.devant.join(' ')}`); } process.exit(0); }
