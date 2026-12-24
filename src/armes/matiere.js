// Matière commune à toutes les armes : seize matériaux dans un seul programme. Le numéro du matériau est porté par le sommet (_mat.x),
// le grain vient d'un petit tableau d'images posé en repère de la pièce (sans couture visible), l'usure et l'ombre des creux du masque cuit de chaque arme.
import * as THREE from 'three';
export const NOMS = ['bruni', 'acier', 'poly', 'lisse', 'gomme', 'bois', 'laiton', 'alu', 'peint', 'cuir', 'optique', 'lueur', 'tissu', 'verre', 'papier', 'marque'];
//            couleur linéaire, métal          rugosité, vignette, mètres par vignette, relief     métal mis à nu : part, éclaircie du bord
const TABLE = {
  bruni: [[.072, .069, .066, .82], [.38, 0, .055, .55], [1, .0]], acier: [[.50, .49, .47, 1], [.30, 1, .070, .75], [.35, .25]], poly: [[.026, .026, .026, 0], [.62, 2, .020, .85], [0, .55]], lisse: [[.036, .036, .037, 0], [.47, 3, .060, .6], [0, .6]],
  gomme: [[.021, .021, .021, 0], [.84, 4, .045, .8], [0, .35]], bois: [[.215, .100, .043, 0], [.50, 5, .190, .35], [0, .24]], laiton: [[.78, .52, .22, 1], [.26, 1, .050, .4], [0, .25]], alu: [[.085, .088, .094, .85], [.42, 0, .035, .45], [.8, .2]],
  peint: [[.055, .058, .045, 0], [.44, 3, .035, .8], [1, .15]], cuir: [[.060, .036, .022, 0], [.66, 6, .060, 1.], [0, .5]], optique: [[.03, .02, .06, .6], [.045, 3, .1, 0], [0, 0]], lueur: [[.02, .02, .02, 0], [.35, 3, .1, 0], [0, 0]],
  tissu: [[.50, .44, .34, 0], [.95, 7, .050, 1.1], [0, .2]], verre: [[.018, .060, .030, 0], [.05, 3, .1, 0], [0, .1]], papier: [[.70, .63, .48, 0], [.82, 4, .06, .2], [0, .1]], marque: [[.55, .55, .52, 0], [.55, 3, .05, 0], [0, .1]],
};
const v4 = (f) => `vec4[16](${NOMS.map((n) => `vec4(${f(TABLE[n]).map((x) => (+x).toFixed(4)).join(',')})`).join(',')})`;
const TETE = /* glsl */`
uniform sampler2D aMasque; uniform mediump sampler2DArray aDetail; uniform vec4 aTeinte0, aTeinte1; uniform vec3 aLueur; uniform float aUsure; uniform mat3 normalMatrix;
varying vec3 vAp; varying vec3 vAn; flat varying int vAm; varying vec2 vAuv;
const vec4 A_COUL[16] = ${v4((t) => t[0])}; const vec4 A_REG[16] = ${v4((t) => t[1])}; const vec4 A_USE[16] = ${v4((t) => [...t[2], 0, 0])};
float aRug, aMet, aOcc; vec3 aNorm;
void armeMatiere( inout vec3 col ) {
  vec4 C = A_COUL[ vAm ], G = A_REG[ vAm ], U = A_USE[ vAm ]; vec3 n = normalize( vAn ), a = abs( n ), m = texture2D( aMasque, vAuv ).rgb;
  // plan de projection dominant, fondu avec le deuxième sur les arrondis
  vec3 w = pow( a, vec3( 9. ) ); w /= w.x + w.y + w.z; float k = 1. / G.z, L = G.y; vec4 d = vec4( 0. ); vec3 dn = vec3( 0. );
  if ( w.x > .02 ) { vec4 t = texture( aDetail, vec3( vAp.zy * k, L ) ); d += t * w.x; vec2 q = ( t.xy * 2. - 1. ) * w.x; dn += vec3( 0., q.y, q.x ); }
  if ( w.y > .02 ) { vec4 t = texture( aDetail, vec3( vAp.zx * k + .37, L ) ); d += t * w.y; vec2 q = ( t.xy * 2. - 1. ) * w.y; dn += vec3( q.y, 0., q.x ); }
  if ( w.z > .02 ) { vec4 t = texture( aDetail, vec3( vAp.yx * k + .71, L ) ); d += t * w.z; vec2 q = ( t.xy * 2. - 1. ) * w.z; dn += vec3( q.y, q.x, 0. ); }
  float grand = texture( aDetail, vec3( ( a.x > a.y ? vAp.zy : vAp.zx ) * 9., 3. ) ).a, fin = texture( aDetail, vec3( ( a.x > a.y ? vAp.zy : vAp.zx ) * 34. + .2, 0. ) ).a;
  vec3 c = C.rgb; aMet = C.a; aRug = clamp( G.x + ( d.b - .5 ) * .30 + ( grand - .5 ) * .16, .03, 1. );
  if ( vAm == 8 ) { c = mix( c, aTeinte0.rgb, step( .5, aTeinte0.a ) ); aMet = mix( aMet, 1., step( 1.5, aTeinte0.a ) ); aRug = mix( aRug, .22, step( 1.5, aTeinte0.a ) ); }
  if ( vAm == 3 ) c = mix( c, aTeinte1.rgb, step( .5, aTeinte1.a ) ); if ( vAm == 7 ) c = mix( c, aTeinte0.rgb * .8, step( .5, aTeinte0.a ) );
  if ( vAm == 0 && aTeinte0.a > 1.5 ) { c = aTeinte0.rgb; aRug *= .7; }
  if ( vAm == 5 ) { float v = smoothstep( .05, .95, d.a ); c = mix( c * vec3( .16, .13, .13 ), c * vec3( .92, .95, 1. ), v * .75 + .25 * grand ); c *= .75 + .5 * grand; aRug += ( 1. - v ) * .12; }
  else if ( vAm == 1 || vAm == 6 ) c *= .84 + .32 * d.a; else if ( vAm == 12 || vAm == 9 ) c *= .45 + 1.1 * d.a; else c *= .88 + .24 * d.a;
  // arêtes : l'acier reparaît sous le bronzage ou la peinture, le polymère et le bois s'éclaircissent
  float us = clamp( ( m.g * 1.35 + ( fin - .5 ) * .85 + ( grand - .5 ) * .5 - ( .62 - .42 * aUsure ) ) * 3.2, 0., 1. ) * smoothstep( .06, .22, m.g );
  c = mix( c, vec3( .46, .45, .43 ), us * U.x * .85 ); aMet = mix( aMet, 1., us * U.x ); aRug = mix( aRug, .30, us * U.x * .8 ); c = mix( c, c * 1.9 + .012, us * U.y );
  // creux : poussière et graisse
  float cr = 1. - m.b; c = mix( c, c * .42 + vec3( .004, .0035, .003 ), cr * .75 ); aRug = min( 1., aRug + cr * .22 ); aMet *= 1. - cr * .25;
  aOcc = m.r; aNorm = normalize( n + ( dn - n * dot( dn, n ) ) * G.w );
  if ( vAm == 10 ) { vec3 v = normalize( vViewPosition ); float f = 1. - abs( dot( v, normalize( normalMatrix * n ) ) ); c = mix( vec3( .16, .03, .22 ), vec3( .03, .16, .12 ), smoothstep( .05, .5, f ) ); aMet = 1.; }
  col = c;
}
`;
/** opts : { masque: Texture, teinte: [couleur, couleur], metal, usure 0..1, lueur: couleur } */
export function creerMatiere(ctx, details, opts = {}) {
  const u = { aMasque: { value: opts.masque || BLANC() }, aDetail: { value: details }, aTeinte0: { value: new THREE.Vector4() }, aTeinte1: { value: new THREE.Vector4() }, aLueur: { value: new THREE.Color(opts.lueur ?? 0xff3a18).multiplyScalar(opts.force ?? 6) }, aUsure: { value: opts.usure ?? 0.5 } };
  const m = new THREE.MeshStandardMaterial({ name: 'arme', roughness: 1, metalness: 1, side: opts.double ? THREE.DoubleSide : THREE.FrontSide });
  if (opts.transparent) { m.transparent = true; m.opacity = opts.opacite ?? 0.5; m.depthWrite = false; }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute vec4 _mat; varying vec3 vAp; varying vec3 vAn; flat varying int vAm; varying vec2 vAuv;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vAp = position; vAn = normal; vAm = int( _mat.x + .5 ); vAuv = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + TETE)
      .replace('#include <map_fragment>', 'armeMatiere( diffuseColor.rgb );\n#ifdef LY_VOUTE\n lyOcc *= aOcc;\n#endif')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = aRug;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = aMet;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize( normalMatrix * aNorm );\n #ifdef DOUBLE_SIDED\n normal *= faceDirection;\n #endif')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if ( vAm == 11 ) totalEmissiveRadiance += aLueur;');
  };
  m.customProgramCacheKey = () => 'arme'; m.defaultAttributeValues = { uv: [0, 0], color: [1, 1, 1] };
  regleTeinte(u, opts.teinte, opts.metal); ctx.mat.prepare(m, { mouille: true }); m.userData.u = u; return m;
}
export function regleTeinte(u, t, metal = 0) { const c = new THREE.Color(); [u.aTeinte0.value, u.aTeinte1.value].forEach((v, i) => { if (t?.[i] === undefined || t?.[i] === null) v.set(0, 0, 0, 0); else { c.set(t[i]); v.set(c.r, c.g, c.b, metal && !i ? 2 : 1); } }); }
let blanc = null; const BLANC = () => { if (!blanc) { blanc = new THREE.DataTexture(new Uint8Array([255, 40, 255, 255]), 1, 1); blanc.needsUpdate = true; } return blanc; };

/** details.webp (bande de 8 vignettes, deux rangées) -> tableau de textures RGBA */
export async function chargeDetails(url, renderer) {
  const b = await fetch(url).then((r) => { if (!r.ok) throw new Error(url + ' : ' + r.status); return r.blob(); }), im = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), N = im.height / 2, D = im.width / N, d = new Uint8Array(N * N * D * 4), c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(N, N * 2) : Object.assign(document.createElement('canvas'), { width: N, height: N * 2 }), g = c.getContext('2d', { willReadFrequently: true });
  for (let k = 0; k < D; k++) { g.drawImage(im, k * N, 0, N, N * 2, 0, 0, N, N * 2); const p = g.getImageData(0, 0, N, N * 2).data, o = k * N * N * 4, q = N * N * 4; for (let i = 0; i < q; i += 4) { d[o + i] = p[i]; d[o + i + 1] = p[i + 1]; d[o + i + 2] = p[i + 2]; d[o + i + 3] = p[q + i]; } if (k & 1) await new Promise((r) => setTimeout(r)); }
  im.close(); const t = new THREE.DataArrayTexture(d, N, N, D); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() || 1); t.needsUpdate = true; return t;
}
