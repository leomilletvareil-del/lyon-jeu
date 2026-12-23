// Une voiture parcourt chaque rue carrossable de la carte, dans les sens permis, et note où elle reste bloquée. node tools/sims/rues.mjs [type maximal, 6 par défaut]
import { monde } from './noyau.mjs';
const { Voiture, Pilote } = await import('../../src/jeu/conduite.js'), W = await monde(), DT = 1 / 120, T = +(process.argv[2] || 6), bloques = []; let n = 0, km = 0; const t0 = Date.now();
const dedans = (e) => { for (let i = 0; i < e.pts.length; i += 2) if (!W.dedans(e.pts[i], e.pts[i + 1], 8)) return false; return true; };
for (const e of W.reseau.edges) {
  if (e.t > T || e.len < 14 || !dedans(e)) continue;
  for (const dir of e.o ? [1] : [1, -1]) {
    const f = W.reseau.file(e, dir, 0), pts = [...f.pts]; if (f.len < 10) continue; n++; km += f.len / 1000;
    const V = new Voiture(W, 'berline'), P = new Pilote(V), fx = pts.at(-2), fz = pts.at(-1); V.place(pts[0], pts[1], Math.atan2(pts[2] - pts[0], pts[3] - pts[1])); P.nouvelle(pts); let t = 0, ar = 0, max = f.len / 2.5 + 15;
    while (t < max && ar < 6 && Math.hypot(V.x - fx, V.z - fz) > 6) { V.pas(DT, P.entree(DT, 10)); t += DT; ar = V.vitesse < 0.25 ? ar + DT : 0; }
    const d = Math.hypot(V.x - fx, V.z - fz); if (d > 9) bloques.push({ rue: e.name || '?', t: e.t, dir, x: Math.round(V.x), z: Math.round(V.z), reste: Math.round(d), largeur: +e.width.toFixed(1), pont: e.b, y: +V.y.toFixed(1) });
  }
}
console.log(`${n} parcours, ${km.toFixed(1)} km, ${((Date.now() - t0) / 1000).toFixed(0)} s de calcul, ${W.rampes.length} rampes, ${bloques.length} blocages`); for (const b of bloques) console.log('  ', JSON.stringify(b)); process.exit(bloques.length ? 1 : 0);
