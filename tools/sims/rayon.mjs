// Essai de W.rayon : justesse contre un calcul lent, matières, hauteur des murs, toits, coût. node tools/sims/rayon.mjs
import { monde } from './noyau.mjs';
const W = await monde(); let ko = 0; const dit = (n, ok, v) => { if (!ok) ko++; console.log(ok ? 'ok   ' : 'ÉCHEC', n, v ?? ''); };
const R = (x, z, h, vx, vy, vz, p = 200) => { const l = Math.hypot(vx, vy, vz); return W.rayon({ x, y: W.h(x, z) + h, z }, { x: vx / l, y: vy / l, z: vz / l }, p); };
const f = (r) => r && `${r.quoi} ${r.matiere} t ${r.t.toFixed(1)} (${r.x.toFixed(1)}, ${r.y.toFixed(1)}, ${r.z.toFixed(1)}) n ${r.nx.toFixed(2)} ${r.ny.toFixed(2)} ${r.nz.toFixed(2)}`;
{ const r = R(0, -60, 1.6, 0, -1, 0); dit('vers le bas, Bellecour', r?.quoi === 'sol' && Math.abs(r.t - 1.6) < 0.05, f(r)); }
{ const r = R(60, 40, 1.6, 1, -0.1, 0); dit('sol à 16 m', r?.quoi === 'sol' && r.t > 12 && r.t < 20, f(r)); }
{ const r = R(-20, 10, 1.6, 20, 0.3, -10); dit('statue de Louis XIV', r?.quoi === 'mur' && r.objet?.monument === 'louis_xiv', f(r)); }
{ const r = R(-180, -250, 1.6, 0.3, -0.35, 1, 300); dit('Saône ou quai', !!r, f(r)); }
{ // tir horizontal dans la rue de la République : touche une façade ; très haut : passe au-dessus
  const a = R(274, -452, 1.6, 1, 0, 0.05), b = R(274, -452, 1.6, 1, 6, 0.05), c = R(274, -452, 60, 1, -1.4, 0.05); dit('façade', a?.quoi === 'mur' && a.t < 20, f(a)); dit('au-dessus des toits', !b, f(b)); dit('toit vu de haut', c?.quoi === 'toit' || c?.quoi === 'mur' || c?.quoi === 'sol', f(c)); }
// comparaison avec un pas à pas très fin
let n = 0, ecarts = 0, pire = 0; const h = (i) => { const s = Math.sin(i * 91.7) * 43758.5; return s - Math.floor(s); };
for (let i = 0; i < 400; i++) {
  const x = -700 + h(i) * 1400, z = -1700 + h(i + 0.3) * 2000; if (W.batimentA(x, z) || W.surEau(x, z)) continue; const y = W.h(x, z) + 1.5, a = h(i + 0.7) * 6.283, e = (h(i + 0.9) - 0.6) * 0.35, d = { x: Math.sin(a) * Math.cos(e), y: Math.sin(e), z: Math.cos(a) * Math.cos(e) }, r = W.rayon({ x, y, z }, d, 120); let t = 0, v = null;
  while (t < 120) { t += 0.05; const px = x + d.x * t, py = y + d.y * t, pz = z + d.z * t; if (py < W.hAt(px, pz, py + 0.5)) { v = 'sol'; break; } const B = W.batimentA(px, pz); if (B && py < B.y0 + B.h && py > B.y0 - 6) { v = 'mur'; break; } } n++;
  const tr = r ? r.t : 120, tv = v ? t : 120; if (Math.abs(tr - tv) > 1.2) { ecarts++; pire = Math.max(pire, Math.abs(tr - tv)); if (ecarts < 6) console.log('   écart', x.toFixed(0), z.toFixed(0), 'rapide', f(r), '| lent', v, tv.toFixed(1)); }
}
dit(`accord avec le calcul lent (${n} rayons)`, ecarts < n * 0.03, `${ecarts} écarts, pire ${pire.toFixed(1)} m`);
const out = W.rayon({ x: 0, y: 5, z: 0 }, { x: 0, y: -1, z: 0 }, 50), o = { x: 0, y: 0, z: 0 }, d = { x: 0, y: 0, z: 0 }; let t0 = performance.now(), m = 0; for (let i = 0; i < 20000; i++) { const x = -300 + (i % 700), z = -900 + (i % 811), a = i * 0.77; o.x = x; o.z = z; o.y = W.hAt(x, z) + 1.5; d.x = Math.sin(a) * 0.999; d.z = Math.cos(a) * 0.999; d.y = 0.03 * Math.sin(i); if (W.rayon(o, d, 100, out)) m++; } const us = ((performance.now() - t0) / 20000) * 1000;
dit('coût', us < 40, `${us.toFixed(1)} µs par rayon de 100 m, ${((m / 20000) * 100).toFixed(0)} % touchent`); console.log(ko ? `ÉCHEC : ${ko}` : 'OK'); process.exit(ko ? 1 : 0);
