// Matériaux des intérieurs : lumière cuite (par sommet ou par texture) branchée à la place de l'ambiance du dehors, reflets de la pièce, vraies lampes et éclairs en plus.
import * as THREE from 'three';
const MAIN = /void\s+main\s*\(\s*(?:void)?\s*\)\s*\{/;
/** matériau déjà passé par mat.prepare(m, { interieur: true, … }) : on lui donne sa lumière. `lum` = GLSL qui écrit gCuite (feuille blanche = 1), `tete`/`som` = déclarations et code de sommet, `sonde` = GLSL qui rend les reflets */
export function branche(m, { tetev = '', som = '', tetef = '', lum = '', couleur = '', sonde = '', uniforms = {}, cle = 'cuite' }) {
  const obc = m.onBeforeCompile, k0 = m.customProgramCacheKey;
  m.onBeforeCompile = function (sh, r) {
    obc.call(m, sh, r); Object.assign(sh.uniforms, uniforms); let v = sh.vertexShader, f = sh.fragmentShader;
    v = v.replace(MAIN, (x) => tetev + '\n' + x + '\n' + som); f = f.replace(MAIN, (x) => tetef + '\n' + x);
    if (couleur) f = f.replace('#include <emissivemap_fragment>', (x) => couleur + '\n' + x);
    // three lit ici sa lightMap ; quatre macros lui font lire gCuite, et LUMIÈRE (AMBIANTE) la prend comme toute lumière déjà cuite
    f = f.replace('#include <lights_fragment_maps>', (x) => `vec3 gCuite = vec3( .3 );\n${lum}\ngCuite *= PI;\n#define USE_LIGHTMAP\n#define lightMap lyBruit\n#define vLightMapUv vec2( 0. )\n#define lightMapIntensity 0. + gCuite\n${x}`);
    if (sonde) { const ou = '#if defined( RE_IndirectSpecular ) && defined( LY_REFLETS )'; if (f.includes(ou)) f = f.replace(ou, (x) => sonde + '\n' + x); else f = f.replace('#include <lights_fragment_end>', (x) => sonde + '\n' + x); }
    sh.vertexShader = v; sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => k0.call(m) + '|' + cle; m.needsUpdate = true; return m;
}
const cache = new WeakMap();
/** matériau des pièces simples : bibliothèque commune + lumière par sommet */
export function eclairePar(ctx) {
  if (cache.has(ctx.mat)) return cache.get(ctx.mat);
  const m = new THREE.MeshStandardMaterial({ name: 'interieur simple', color: 0xffffff, roughness: 1, metalness: 0, vertexColors: true }); m.defaultAttributeValues = { color: [1, 1, 1], uv: [0, 0], aMat: [0], aLum: [.3, .3, .3] };
  ctx.mat.prepare(m, { biblio: {}, multi: true, interieur: true, reflets: false });
  branche(m, { tetev: 'attribute vec3 aLum; varying vec3 vLum;', som: 'vLum = aLum * aLum * 4.;', tetef: 'uniform vec4 uLieu; varying vec3 vLum;', lum: 'gCuite = vLum * uLieu.xyz;', couleur: 'if ( vLum.g > 3.97 ) totalEmissiveRadiance = vec3( 1., .93, .82 ) * 1.6 * uLieu.w; else if ( vLum.g > 3.9 ) totalEmissiveRadiance = vec3( 1., .66, .34 ) * .5 * uLieu.w;', uniforms: { uLieu: ULIEU }, cle: 'simple' });
  cache.set(ctx.mat, m); return m;
}
const dehors = new WeakMap();
/** même bibliothèque, éclairée par le ciel et le soleil : portails vus de la rue */
export function auDehors(ctx) { if (dehors.has(ctx.mat)) return dehors.get(ctx.mat); const m = new THREE.MeshStandardMaterial({ name: 'portail', color: 0xffffff, roughness: 1, metalness: 0, vertexColors: true }); ctx.mat.prepare(m, { biblio: {}, multi: true }); dehors.set(ctx.mat, m); return m; }
/** courant de la pièce : rgb = facteur de lumière (coupure, alarme), w = lampes allumées */
export const ULIEU = { value: new THREE.Vector4(1, 1, 1, 1) };
