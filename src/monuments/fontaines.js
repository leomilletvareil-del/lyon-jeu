// Eau vive des fontaines : jets en arc, filets qui tombent des vasques et ronds d'écume. Un seul mesh par fontaine, tout est animé dans le shader.
import * as THREE from 'three';
import { commun } from './matieres.js';
const TAU = Math.PI * 2;
/** jets : { a: [x,y,z] départ, b: [x,y,z] arrivée, h: hauteur de l'arc au-dessus du départ, r: épaisseur (m) } ; ronds : { c: [x,y,z], r } */
function geometrie(jets, ronds) {
  const P = [], D = [], I = []; const N = 14; let g = 0;
  for (const j of jets) {
    g += 0.37; const a = new THREE.Vector3(...j.a), b = new THREE.Vector3(...j.b), d = b.clone().sub(a), l = new THREE.Vector3(-d.z, 0, d.x); if (l.lengthSq() < 1e-6) l.set(1, 0, 0); l.normalize(); const up = new THREE.Vector3(0, 1, 0);
    for (const k of [l, up.clone().addScaledVector(d.clone().setY(0).normalize(), -0.4).normalize()]) {
      const i0 = P.length / 3;
      for (let i = 0; i <= N; i++) { const t = i / N, y = a.y + (b.y - a.y) * t * t + (j.h ?? 0.4) * 4 * t * (1 - t) * (1 - t * 0.35), w = (j.r ?? 0.05) * (0.55 + 1.5 * t); // l'arc s'effiloche en tombant
        for (const s of [-1, 1]) { P.push(a.x + d.x * t + k.x * w * s, y + k.y * w * s, a.z + d.z * t + k.z * w * s); D.push(t, s, g % 1, 0); } }
      for (let i = 0; i < N; i++) { const q = i0 + i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
  }
  for (const r of ronds) { const i0 = P.length / 3; g += 0.31; P.push(r.c[0], r.c[1] + 0.025, r.c[2]); D.push(0, 0, g % 1, 1); for (let i = 0; i <= 12; i++) { const a = (i / 12) * TAU; P.push(r.c[0] + Math.cos(a) * r.r, r.c[1] + 0.025, r.c[2] + Math.sin(a) * r.r); D.push(1, 0, g % 1, 1); if (i) I.push(i0, i0 + i + 1, i0 + i); } }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('aEau', new THREE.Float32BufferAttribute(D, 4)); G.setIndex(I);
  const n = new Float32Array(P.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; G.setAttribute('normal', new THREE.BufferAttribute(n, 3)); return G;
}
function matiereEau(ctx) {
  const m = new THREE.MeshLambertMaterial({ color: 0xe8f2f4, transparent: true, depthWrite: false, side: THREE.DoubleSide, name: 'eau_vive' });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTemps = commun.uTemps; s.uniforms.uNuit = commun.uNuit;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aEau; varying vec4 vEau; uniform float uTemps;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEau = aEau; if (aEau.w < .5) transformed.xz += sin(uTemps * 9. + aEau.x * 14. + aEau.z * 40.) * .018 * aEau.x;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vEau; uniform float uTemps, uNuit; float eH(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float eB(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(eH(i), eH(i + vec2(1, 0)), f.x), mix(eH(i + vec2(0, 1)), eH(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
if (vEau.w < .5) { float t = vEau.x, n = eB(vec2(vEau.y * 3. + vEau.z * 50., t * 16. - uTemps * 9.)) * .6 + eB(vec2(vEau.y * 9. + vEau.z * 90., t * 42. - uTemps * 17.)) * .4; float b = 1. - vEau.y * vEau.y; diffuseColor.a = b * smoothstep(.25 + .3 * t, .8, n + .25 * (1. - t)) * mix(.85, .5, t); }
else { float r = vEau.x, o = sin(r * 26. - uTemps * 9. + vEau.z * 9.) * .5 + .5; diffuseColor.a = (1. - r) * (1. - r) * (.35 + .5 * o * eB(vec2(r * 9. - uTemps * 3., vEau.z * 60. + uTemps))); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1., .84, .62) * .55 * uNuit;');
  };
  m.customProgramCacheKey = () => 'eau_vive1'; return ctx.mat.prepare(m) || m;
}
const JACOBINS = (() => { const c = [108.49, -303.52], J = [], O = [], p = (a, r, y) => [c[0] + Math.sin(a) * r, y, c[1] + Math.cos(a) * r];
  for (let i = 0; i < 4; i++) { const a0 = Math.PI / 4 + (i * Math.PI) / 2 + 0.27; for (const e of [-0.16, 0.16]) { const b = p(a0 + e, 6.6, -0.38); J.push({ a: p(a0 + e * 0.4, 4.2, 1.25), b, h: 0.75, r: 0.05 }); O.push({ c: b, r: 0.42 }); } // sirènes
    for (let k = 0; k < 7; k++) { const a = a0 + Math.PI / 4 + (k - 3) * 0.17, b = p(a, 2.75, 0.32); J.push({ a: p(a, 2.42, 1.86), b, h: 0.03, r: 0.035 }); O.push({ c: b, r: 0.16 }); } }
  return { jets: J, ronds: O, centre: c }; })();
const BARTHOLDI = (() => { const c = [85.3, -1096.2], J = [], O = []; // jets couchés autour du rocher et cascade de l'arrière
  for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU, r0 = 4.15, r1 = 5.3 + (i % 3) * 0.28; const b = [c[0] + Math.sin(a) * r1, 2.09, c[1] + Math.cos(a) * r1]; J.push({ a: [c[0] + Math.sin(a) * r0, 2.75, c[1] + Math.cos(a) * r0], b, h: 0.28, r: 0.045 }); O.push({ c: b, r: 0.32 }); }
  return { jets: J, ronds: O, centre: c }; })();
export function creerFontaines(ctx, groupe) {
  if (ctx.niveau === 'legere') return { maj() {}, ambiance() {}, dispose() {} };
  const mat = matiereEau(ctx), F = [JACOBINS, BARTHOLDI].map((f) => { const m = new THREE.Mesh(geometrie(f.jets, f.ronds), mat); m.renderOrder = 3; m.visible = false; m.userData.centre = f.centre; m.matrixAutoUpdate = false; groupe.add(m); return m; });
  return { maj(dt, p) { for (const m of F) m.visible = Math.hypot(p.x - m.userData.centre[0], p.z - m.userData.centre[1]) < 140; }, ambiance() {}, dispose() { for (const m of F) m.geometry.dispose(); mat.dispose(); } };
}
