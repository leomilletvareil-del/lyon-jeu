// Essai du relief : la plus forte pente carrossable montée avec chaque voiture, démarrage en côte, frein à main en côte. node tools/sims/relief.mjs
import { monde } from './noyau.mjs';
const { Voiture, Pilote, FICHES } = await import('../../src/jeu/conduite.js'), W = await monde(), DT = 1 / 120; let ko = 0;
const pente = (e) => { let m = 0, L = e.len; for (let i = 0; i + 3 < e.pts.length; i += 2) { const d = Math.hypot(e.pts[i + 2] - e.pts[i], e.pts[i + 3] - e.pts[i + 1]); if (d > 6) m = Math.max(m, Math.abs(W.hAt(e.pts[i + 2], e.pts[i + 3]) - W.hAt(e.pts[i], e.pts[i + 1])) / d); } return { e, dh: W.hAt(e.pts.at(-2), e.pts.at(-1)) - W.hAt(e.pts[0], e.pts[1]), m, L }; };
const dedans = (e) => { for (let i = 0; i < e.pts.length; i += 2) if (!W.dedans(e.pts[i], e.pts[i + 1], 8)) return false; return true; };
const l = W.reseau.edges.filter((e) => e.t <= 5 && e.len > 120 && !e.b && dedans(e)).map(pente).sort((a, b) => Math.abs(b.dh / b.L) - Math.abs(a.dh / a.L)).slice(0, 8);
for (const { e, dh, L } of l) for (const modele of Object.keys(FICHES)) {
  const pts = []; for (let i = 0; i < e.pts.length; i += 2) pts.push([e.pts[i], e.pts[i + 1]]); if (dh < 0) pts.reverse();
  const V = new Voiture(W, modele), P = new Pilote(V), a = pts[0], b = pts[1], f = pts.at(-1); V.place(a[0], a[1], Math.atan2(b[0] - a[0], b[1] - a[1])); P.nouvelle(pts.flat()); let t = 0; while (t < 90 && Math.hypot(V.x - f[0], V.z - f[1]) > 8) { V.pas(DT, P.entree(DT, 12)); t += DT; }
  const haut = Math.hypot(V.x - f[0], V.z - f[1]) <= 8, m = Math.floor(pts.length / 2), q = pts[m - 1], r = pts[m] || f; V.place((q[0] + r[0]) / 2, (q[1] + r[1]) / 2, Math.atan2(r[0] - q[0], r[1] - q[1])); const x = V.x, z = V.z; for (let i = 0; i < 600; i++) V.pas(DT, { gaz: 0, frein: 0, volant: 0, main: true }); const g = Math.hypot(V.x - x, V.z - z);
  if (!haut || g > 0.6 || isNaN(V.y)) ko++; console.log(`${(e.name || 'sans nom').padEnd(30)} ${(Math.abs(dh / L) * 100).toFixed(0).padStart(2)} % sur ${L.toFixed(0)} m  ${modele.padEnd(10)} ${haut ? 'monté en ' + t.toFixed(0) + ' s' : 'PAS MONTÉ'}, frein à main : glisse de ${g.toFixed(2)} m`);
}
console.log(ko ? `ÉCHEC : ${ko}` : 'OK'); process.exit(ko ? 1 : 0);
