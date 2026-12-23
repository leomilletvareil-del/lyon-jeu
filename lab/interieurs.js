// Le vrai jeu, caméra libre : devantures et lieux où l'on entre.
//   node tools/photo.mjs lab/interieurs.js [vues] --t 960x540 --n 3 [--p "sans=gens,vegetation&v=nom:x,h,z,cx,ch,cz,champ,ambiance;…"]
//   vue « lieu.cadrage » (carriere.0) : entre dans le lieu et photographie depuis les cadrages de VUES_LIEUX ; v=... : h et ch au-dessus du sol
import * as THREE from 'three';
import { creerRendu } from '../src/rendu/index.js';
import { creerJeu } from '../src/jeu/jeu.js';
const q = new URLSearchParams(location.search), niveau = q.get('q') || 'haute', [LA, HA] = (q.get('t') || '960x540').split('x').map(Number);
document.body.style.cssText = 'margin:0;background:#000;overflow:hidden'; const canvas = document.createElement('canvas'); document.body.append(canvas);
const choix = {}; for (const n of (q.get('sans') || '').split(',').filter(Boolean)) choix[n] = false;
// « devant_<clé> » et « devant_<clé>_nuit » : la porte d'un lieu vue de la rue
export const VUES = { // nom : [x, h, z, vers x, h, z, champ, ambiance]
  victor_hugo: [-61, 1.65, 164, -79, 2.4, 208, 58, 'matin'], victor_hugo_sud: [-100, 1.65, 262, -128, 2.6, 330, 60, 'apresmidi'], merciere: [40.6, 1.65, -535, 35.4, 2.1, -575, 60, 'apresmidi'], merciere_sud: [34.2, 1.65, -584, 41.5, 2.3, -540, 58, 'matin'], herriot: [147.5, 1.65, -455, 150.5, 2.8, -510, 60, 'apresmidi'], saint_jean: [-360.5, 1.65, -482, -345.5, 3, -520, 62, 'matin'], boeuf: [-392, 1.65, -420, -386, 2.2, -455, 60, 'apresmidi'], paul_chenavard: [30, 1.65, -985, 40, 2.4, -940, 60, 'apresmidi'],
  victor_hugo_nuit: [-61, 1.65, 164, -79, 2.4, 208, 58, 'nuit'], merciere_nuit: [40.6, 1.65, -535, 35.4, 2.1, -575, 60, 'nuit'], saint_jean_nuit: [-360.5, 1.65, -482, -345.5, 3, -520, 62, 'nuit'],
};
for (const v of (q.get('v') || '').split(';').filter(Boolean)) { const [n, r] = v.split(':'), a = r.split(','); VUES[n] = [...a.slice(0, 7).map(Number), a[7] || 'apresmidi']; }
const R = await creerRendu({ canvas, niveau, ambiance: q.get('amb') || 'apresmidi', base: '/' }); R.taille(LA, HA);
const t0 = performance.now(), jeu = await creerJeu({ R, base: '/', niveau, ouvrier: (c) => new Worker('/__w/' + c, { type: 'module' }), choix, limite: 400000 });
console.log('modules :', JSON.stringify(jeu.M.etat), 'systèmes :', JSON.stringify(jeu.systemes?.etat || {}), Math.round(performance.now() - t0), 'ms'); jeu.cycle = false; jeu.partie.muet = true; window.__jeu = jeu; window.THREE = THREE;
const vit = (s) => { for (let i = 0; i < s * 20; i++) jeu.pas(1 / 20); }, dort = (ms) => new Promise((ok) => setTimeout(ok, ms));
window.__vues = q.get('vues') ? q.get('vues').split(',') : ['merciere', 'epi_nuit'];
const devant = (nom) => { const m = /^devant_(\w+?)(_nuit)?$/.exec(nom), l = m && jeu.systemes?.get('interieurs')?.lieu(m[1]); if (!l) return null; const s = Math.sin(l.cap), c = Math.cos(l.cap), r = jeu.W.rayon?.({ x: l.x + s * .8, y: jeu.W.h(l.x + s, l.z + c) + 1.7, z: l.z + c * .8 }, { x: s, y: 0, z: c }, 14), d = Math.min(l.devanture?.l > 6 ? 9.5 : 7.5, r ? r.t + .1 : 14); return [l.x + s * d + c * 3, 1.65, l.z + c * d - s * 3, l.x, 2.1, l.z, 62, m[2] ? 'nuit' : 'apresmidi']; };
window.__photo = async (nom, images = 3) => {
  VUES[nom] ||= devant(nom); if (!VUES[nom]) delete VUES[nom]; const I = jeu.systemes?.get('interieurs'), [cle, cadre = '0'] = nom.split(/[/.]/), C = I?.cadrages?.(cle); let i;
  if (C && !VUES[nom]) { // dans un lieu
    const c = C[cadre] || Object.values(C)[0]; jeu.regleAmbiance(q.get('amb') || c.ambiance || 'matin', 0); if (I.courant !== cle) { const L = I.lieu(cle); jeu.libre = null; if (I.courant) await I.sort({ fondu: false }); await jeu.tp(L.x + Math.sin(L.cap) * 2, L.z + Math.cos(L.cap) * 2, L.cap + Math.PI, { pied: true }); vit(.3); await jeu.force(jeu.J); await I.prepare(cle); await I.entre(cle, { fondu: false }); } if (q.has('seul')) jeu.marcheur.montre?.(false); vit(.4); await jeu.force(jeu.J); const m = I.monde(cle, c.de), n = I.monde(cle, c.vers); jeu.libre = [m.x, m.y, m.z, n.x, n.y, n.z, c.fov || 62];
  } else { const [x, h, z, cx, ch, cz, fov, amb] = VUES[nom]; jeu.regleAmbiance(q.get('amb') || amb || 'apresmidi', 0); if (I?.courant) await I.sort({ fondu: false }); const W = jeu.W, a = jeu.partie.accroche(x, z, true); const oeil = () => (jeu.libre = [x, W.h(x, z) + h, z, cx, W.h(cx, cz) + ch, cz, fov]); jeu.libre = null; await jeu.tp(a.x, a.z, 0, { pied: true }); jeu.marcheur.montre?.(false); oeil(); vit(.6); await jeu.force({ x, y: W.h(x, z), z }); oeil(); vit(.4); oeil(); await jeu.force({ x, y: W.h(x, z), z }); }
  jeu.pas(1 / 60); await dort(60); for (let k = 0; k < images; k++) { jeu.pas(1 / 60); jeu.rend(); i = R.renderer.info.render; } console.log(nom, JSON.stringify(jeu.M.boutiques.stats || {}), I ? JSON.stringify(I.stats || {}) : ''); return { url: canvas.toDataURL('image/jpeg', 0.92), triangles: i.triangles, appels: i.calls };
};
/** textures lues par chacun de nos programmes : 16 au plus (iPhone et bien des cartes) */
function compteTextures(r) { const gl = r.getContext(), S = new Set([gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_SHADOW, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_ARRAY_SHADOW, gl.SAMPLER_CUBE_SHADOW, gl.INT_SAMPLER_2D, gl.UNSIGNED_INT_SAMPLER_2D, gl.UNSIGNED_INT_SAMPLER_2D_ARRAY]), L = []; for (const p of r.info.programs || []) { const g = p.program; let n = 0; const N = []; const k = gl.getProgramParameter(g, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < k; i++) { const u = gl.getActiveUniform(g, i); if (S.has(u.type)) { n += u.size; N.push(u.name.replace('[0]', u.size > 1 ? '×' + u.size : '')); } } L.push(String(n).padStart(2) + ' '+ `${p.name} : ${n}${gl.getProgramParameter(g, gl.LINK_STATUS) ? '' : ' NON LIÉ'} (${N.join(' ')})`); } return `textures par programme, limite ${gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)} (sommets ${gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)}, total ${gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS)}), variables ${gl.getParameter(gl.MAX_VARYING_VECTORS)} : ` + [...new Set(L)].sort().reverse().slice(0, 4).join(' | '); }
{ const pl = window.__photo; let n = 0; window.__photo = async (...a) => { const r = await pl(...a); if (n++ < 1) console.log(compteTextures(R.renderer)); return r; }; }
window.__pret = true;
if (!q.has('photo')) { let t = performance.now(); R.renderer.setAnimationLoop(() => { const n = performance.now(), d = Math.min(0.05, (n - t) / 1000); t = n; jeu.pas(d); jeu.rend(); }); }
