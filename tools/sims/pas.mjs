// Les lieux de l'histoire sont-ils joignables à pied pour de bon ? Un marcheur suit l'itinéraire du jeu, avec la vraie collision, depuis la place de voiture (ou la rue à trente mètres).
//   node tools/sims/pas.mjs [cle,cle…]        node tools/sims/pas.mjs --trajet=-489,-603,-538,-540
import { jeuSansImage } from './jeu.mjs';
const arg = process.argv.slice(2), jeu = await jeuSansImage(), { J, W, partie: P } = jeu, DT = 1 / 30; jeu.circulation.actif = 0; jeu.circulation.vide(); jeu.cycle = false; console.info = () => {};
const suite = (n) => { for (let i = 0; i < n; i++) jeu.pas(DT); };
/** marche de `a` à `b` ; rend { ok, t, reste, coins } */
async function va(a, b, rayon = 1.6) {
  await jeu.tp(a.x, a.z, 0, { pied: true }); P.but({ x: b.x, z: b.z }, { pied: true }); suite(4); const m = jeu.marcheur, coins = []; let t = 0, bl = 0, det = 0, capD = 0, sens = 1, mieux = 1e9, tM = 0; const d0 = Math.hypot(b.x - J.x, b.z - J.z), max = Math.max(40, (P.route?.len || d0) / 2.2 + 30);
  jeu.piloteMarche = () => {
    const d = Math.hypot(b.x - J.x, b.z - J.z); let tx = b.x, tz = b.z; const r = P.route; if (r && d > 9) { let i = 0, bd = 1e9, L = 0, x = J.x, z = J.z; for (let q = 0; q < r.pts.length; q += 2) { const e = Math.hypot(r.pts[q] - J.x, r.pts[q + 1] - J.z); if (e < bd) { bd = e; i = q; } } for (; i < r.pts.length; i += 2) { L += Math.hypot(r.pts[i] - x, r.pts[i + 1] - z); x = tx = r.pts[i]; z = tz = r.pts[i + 1]; if (L > 4) break; } }
    if (det > 0) { det -= DT; m.lacet = capD; } else { m.lacet = Math.atan2(tx - J.x, tz - J.z); if (J.v < 0.5 && d > rayon) { if ((bl += DT) > 0.7) { bl = 0; det = 0.9; sens = -sens; capD = m.lacet + sens * 1.45; coins.push(`${J.x.toFixed(0)},${J.z.toFixed(0)}`); } } else bl = 0; } return { avance: 1, cote: 0, course: d > 6 };
  };
  while (t < max) { jeu.pas(DT); t += DT; const d = Math.hypot(b.x - J.x, b.z - J.z); if (d < mieux - 0.3) { mieux = d; tM = t; } if (d < rayon) break; if (t - tM > 25) break; if (((t * 30) | 0) % 90 === 0) await new Promise((r) => setTimeout(r)); } jeu.piloteMarche = null; P.but(null);
  const reste = Math.hypot(b.x - J.x, b.z - J.z); return { ok: reste < rayon, t, reste, coins, d0, ou: [J.x, J.z], route: P.route?.len };
}
const l = arg.find((a) => a.startsWith('--trajet=')); let ko = 0; const dit = (n, r) => { if (!r.ok) ko++; console.log(`${r.ok ? (r.coins.length > 3 ? 'pénible' : 'ok     ') : 'ÉCHEC  '} ${n.padEnd(22)} ${r.d0.toFixed(0)} m en ${r.t.toFixed(0)} s, reste ${r.reste.toFixed(1)} m${r.coins.length ? `, coincé ${r.coins.length} fois (${[...new Set(r.coins)].slice(0, 5).join(' ; ')})` : ''}${r.ok ? '' : `, arrêté en ${r.ou.map((v) => v.toFixed(1))}`}`); };
if (l) { const [x, z, u, v] = l.slice(9).split(',').map(Number); dit('trajet', await va({ x, z }, { x: u, z: v })); } else {
  const { LIEUX } = await import('../../src/histoire/lieux.js'), voulus = arg[0]?.split(',');
  if (!voulus) { dit('prologue : les Chazeaux', await va({ x: -491.6, z: -601.9 }, LIEUX.haut_chazeaux, 3)); dit('prologue : la descente', await va(LIEUX.haut_chazeaux, LIEUX.bas_chazeaux, 3)); }
  for (const [c, e] of Object.entries(LIEUX)) { if (voulus ? !voulus.includes(c) : e.cour || !Number.isFinite(e.x)) continue; if (!W.dedans(e.x, e.z, 0)) { console.log('hors zone', c); continue; } let a; if (e.auto && Math.hypot(e.auto[0] - e.x, e.auto[1] - e.z) > 5) a = { x: e.auto[0], z: e.auto[1] }; else a = P.accroche(e.x + 24, e.z + 18, true); dit(c, await va(a, e, e.interieur ? 2.4 : 1.8)); }
}
console.log(ko ? `${ko} lieu(x) hors d'atteinte` : 'OK'); process.exit(ko ? 1 : 0);
