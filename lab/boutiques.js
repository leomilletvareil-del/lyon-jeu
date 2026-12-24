// Page d'essai des rez-de-chaussée, sur les vraies rues, avec le vrai sol et les vraies façades s'ils sont prêts.
//   node tools/photo.mjs lab/boutiques.js [vues] [--q haute|moyenne|legere] [--amb nuit] [--p "lot=Nom du commerce@dist@décalage@champ;…"] [--p "vues=nom,x,h,z,cx,ch,cz,champ;…"] [--p sans=facades,sol]
import { labo, THREE } from './commun.js';
import { chargeRelief } from '../src/core/relief.js';
import { chargePaquet } from '../src/core/paquet.js';
import { creer } from '../src/boutiques/index.js';
import { creer as creerFacades } from '../src/facades/index.js';
import { creer as creerSol } from '../src/sol/index.js';
/** textures lues par chacun de nos programmes : 16 au plus (iPhone et bien des cartes) */
export function compteTextures(r) { const gl = r.getContext(), S = new Set([gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_SHADOW, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_ARRAY_SHADOW, gl.SAMPLER_CUBE_SHADOW, gl.INT_SAMPLER_2D, gl.UNSIGNED_INT_SAMPLER_2D, gl.UNSIGNED_INT_SAMPLER_2D_ARRAY]), L = []; for (const p of r.info.programs || []) { const g = p.program; let n = 0; const N = []; const k = gl.getProgramParameter(g, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < k; i++) { const u = gl.getActiveUniform(g, i); if (S.has(u.type)) { n += u.size; N.push(u.name.replace('[0]', u.size > 1 ? '×' + u.size : '')); } } L.push(String(n).padStart(2) + ' '+ `${p.name} : ${n}${gl.getProgramParameter(g, gl.LINK_STATUS) ? '' : ' NON LIÉ'} (${N.join(' ')})`); } return `textures par programme, limite ${gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)} (sommets ${gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)}, total ${gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS)}), variables ${gl.getParameter(gl.MAX_VARYING_VECTORS)} : ` + [...new Set(L)].sort().reverse().slice(0, 4).join(' | '); }
const RUES = [ // nom, x, hauteur, z, cible, champ
  ['merciere_nord', 40.6, 1.65, -535, 35.4, 2.1, -575, 58], ['merciere_sud', 34.2, 1.65, -584, 41.5, 2.3, -540, 58], ['victor_hugo', -61, 1.65, 164, -79, 2.4, 208, 58], ['victor_hugo_large', -100, 1.65, 262, -128, 3, 330, 62],
  ['republique', 262, 1.65, -515, 268, 2.6, -545, 60], ['saint_jean', -360.5, 1.65, -482, -345.5, 3, -520, 62], ['boeuf', -392, 1.65, -420, -386, 2.2, -455, 60], ['herriot', 147.5, 1.65, -455, 150.5, 3, -510, 60],
];
const LOTS = [ // vue, nom, distance, décalage, champ
  ['bouchon3', 'Le Layon', 3.4, .6, 66], ['resto8', 'La Mère Cottivet', 4.6, 1.0, 74], ['tabac', 'Tabac Cigarestore', 6, 1.2, 58], ['pharmacie', 'Pharmacie Victor Hugo', 7, 2, 58], ['glace', 'Régal Glace', 5, -1, 60], ['caviste', 'Nicolas', 5, 1, 60], ['bijoux', 'Koumal', 4, .5, 62], ['optique', 'Krys', 4, -.8, 62],
];
labo({}, async (L) => {
  const { scene, R, params: P, camera } = L, relief = await chargeRelief('/ville/'), monde = relief, sans = (P.get('sans') || '').split(',');
  const ctx = { ...L, monde, renderer: R.renderer, boutiques: true, secteurs: (P.get('secteurs') || '1_3,1_4,2_3,2_4').split(',') };
  const modules = []; let F = null, S = null; if (!sans.includes('sol')) { S = await creerSol(ctx).catch((e) => (console.warn('sol :', e.message), null)); if (S) modules.push(S); } if (!sans.includes('facades')) { F = await creerFacades(ctx).catch((e) => (console.warn('façades :', e.message), null)); if (F) { modules.push(F); ctx.facades = F; } }
  const t = performance.now(), B = await creer(ctx); modules.push(B); window.__B = B; console.log(`boutiques prêtes en ${((performance.now() - t) / 1000).toFixed(1)} s`);
  // annuaire des lots, pour viser un commerce par son nom
  const lots = new Map(); for (const s of ctx.secteurs) { const pk = await chargePaquet(`/ville/facades/s_${s}.pk`).catch(() => null); if (!pk) continue; for (const k in pk.index) if (k.startsWith('t_')) for (const b of (await pk.json(k)).im) for (const f of b.f) if (f.c === 0 && f.rd) for (const l of f.rd.lots) if (l.nom || l.t !== 'boutique') { const n = l.nom || l.t + ' ' + b.id; if (!lots.has(n)) lots.set(n, { f, l, b }); } }
  window.__lots = lots; const V = [];
  const vise = (nom, q, d, dec, fov) => { const e = lots.get(q); if (!e) { console.warn('commerce introuvable : ' + q); return; } const { f, l } = e, u = (l.u0 + l.u1) / 2, [dx, dz] = f.d, nx = -dz, nz = dx, x = f.o[0] + dx * (u + dec) + nx * d, z = f.o[1] + dz * (u + dec) + nz * d, cx = f.o[0] + dx * u, cz = f.o[1] + dz * u; V.push([nom, x, 1.65, z, cx, d < 5 ? 1.55 : 1.9, cz, fov]); };
  if (P.get('lot')) P.get('lot').split(';').forEach((q, i) => { const [n, d = 4, e = 0, f = 60] = q.split('@'); vise('lot' + (i + 1), n, +d, +e, +f); });
  if (P.get('vues')) for (const q of P.get('vues').split(';')) { const [n, ...a] = q.split(','); V.push([n, ...a.map(Number)]); }
  if (!V.length) { for (const [n, q, ...a] of LOTS) vise(n, q, ...a); V.push(...RUES); }
  for (const [n, x, h, z, cx, ch, cz, fov = 58] of V) {
    const y = relief.hAt(x, z) + h + .1, c = [cx, relief.hAt(cx, cz) + ch, cz];
    L.vue(n, [x, y, z], c, fov, null, async () => { const p = new THREE.Vector3(x, y, z), t0 = performance.now(); if (S) { S.ambiance(R.ambiance); await S.pret(x, z); } if (F) { F.ambiance(R.ambiance); await F.force(p); } const t1 = performance.now(); B.ambiance(R.ambiance); await B.force(p); console.log(`${n} : boutiques montées en ${((performance.now() - t1) / 1000).toFixed(1)} s (tout : ${((performance.now() - t0) / 1000).toFixed(1)} s)`, JSON.stringify(B.stats)); });
  }
  const pl = window.__photo; if (pl) { let dit = false; window.__photo = async (...a) => { const r = await pl(...a); if (!dit) { dit = true; console.log(compteTextures(R.renderer)); } return r; }; }
  window.__nan = () => { const L = []; scene.traverse((o) => { const p = o.geometry?.attributes?.position; if (p?.array && !L.includes(o.name)) for (let i = 0; i < p.array.length; i++) if (Number.isNaN(p.array[i])) { L.push(o.name + '#' + i); break; } }); return L; };
  return (dt) => { for (const m of modules) m.maj?.(dt, camera); };
});
