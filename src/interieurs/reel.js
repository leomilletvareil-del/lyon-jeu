// Un lieu fabriqué (tools/interieurs/) : maille légère, lumière calculée hors ligne (jour, lampes, soleil), matières photographiées, reflets de la pièce.
import * as THREE from 'three';
import { chargePaquet } from '../core/paquet.js';
import { Quad } from '../rendu/quad.js';
import { branche } from './dessin.js';
import { parOctets } from './octets.js';
/** images envoyées en octets : une image donnée telle quelle arrête Safari de 40 à 220 ms, et il y en a jusqu'à 37 par pièce ; ?octets=0 reprend l'ancien envoi */
const OCTETS = typeof OffscreenCanvas !== 'undefined' && !/[?&]octets=0/.test(globalThis.location?.search || '');
const COTE = { haute: 768, moyenne: 512, legere: 256 }, TYPES = { i2: Int16Array, u2: Uint16Array, i1: Int8Array, u1: Uint8Array };
/** défait les flux de différences écrits par paquet_lieu.py */
function defait(b, L) {
  let o = 0; const X = {}; for (const [nom, [k, t]] of Object.entries(L.champs)) {
    const l = nom === 't' || nom === 'm' || k !== 3 ? k : 4, a = new TYPES[t](L.n * l), deux = t[1] === '2';
    for (let c = 0; c < k; c++) { let v = 0; if (deux) { const h = o + L.n; for (let i = 0; i < L.n; i++) { const z = b[o + i] | (b[h + i] << 8); v = t === 'i2' ? ((v + ((z >>> 1) ^ -(z & 1))) << 16) >> 16 : (v + z) & 65535; a[i * l + c] = v; } o += 2 * L.n; } else { for (let i = 0; i < L.n; i++) { v = (v + b[o + i]) & 255; a[i * l + c] = t === 'i1' ? (v << 24) >> 24 : v; } o += L.n; } } X[nom] = [a, l];
  }
  const I = L.n > 65535 ? new Uint32Array(L.i) : new Uint16Array(L.i); let v = 0; for (let i = 0; i < L.i; i++) { const z = (b[o + i] | (b[o + L.i + i] << 8) | (b[o + 2 * L.i + i] << 16) | (b[o + 3 * L.i + i] << 24)) >>> 0; v += (z >>> 1) ^ -(z & 1); I[i] = v; } return { X, I };
}
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0., 1. ); }';
/** laisse passer une image du jeu entre deux envois à la carte (deux mégaoctets à la fois : on approche de la porte, rien ne doit sauter), sauf si l'on attend derrière un écran noir */
const souffle = (e) => (e.presse ? null : new Promise((ok) => { (globalThis.requestAnimationFrame || ((h) => setTimeout(h, 16)))(ok); setTimeout(ok, 90); }));
/** images -> tableau de textures, par la carte graphique */
async function tableau(e, renderer, images, cote, srgb, aniso) {
  const D = Math.max(1, images.length), c = new THREE.WebGLArrayRenderTarget(cote, cote, D, { depthBuffer: false, type: THREE.UnsignedByteType, format: THREE.RGBAFormat, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), t = c.texture; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.mipmapsAutoUpdate = false;
  const u = { c: { value: null } }, q = new Quad('uniform sampler2D c; varying vec2 vUv; void main(){ gl_FragColor = vec4( texture2D( c, vec2( vUv.x, 1. - vUv.y ) ).rgb, 1. ); }', u, VERT);
  for (const [i, im] of images.entries()) { if (!im) continue; await souffle(e); const rt = renderer.getRenderTarget(), x = new THREE.Texture(im); x.flipY = false; x.generateMipmaps = false; x.minFilter = x.magFilter = THREE.LinearFilter; x.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; x.needsUpdate = true; u.c.value = x; renderer.setRenderTarget(c, i); q.rend(renderer); renderer.setRenderTarget(rt); x.dispose(); im.close?.(); } q.dispose();
  const gl = renderer.getContext(), w = renderer.properties.get(t).__webglTexture; if (w) { renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, w); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); renderer.state.unbindTexture(); } return c;
}
/** images de même taille -> couches d'une seule texture, sans retournement ni niveaux : les trois lumières cuites, puis les deux panoramas (une carte graphique de Mac ou de téléphone ne lit que seize textures à la fois) */
async function couches(e, renderer, images) {
  const v = images.find(Boolean), c = new THREE.WebGLArrayRenderTarget(v?.width || 1, v?.height || 1, images.length, { depthBuffer: false, type: THREE.UnsignedByteType, format: THREE.RGBAFormat, colorSpace: THREE.NoColorSpace, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const u = { c: { value: null } }, q = new Quad('uniform sampler2D c; varying vec2 vUv; void main(){ gl_FragColor = vec4( texture2D( c, vUv ).rgb, 1. ); }', u, VERT);
  for (const [i, im] of images.entries()) { if (!im) continue; await souffle(e); const rt = renderer.getRenderTarget(), x = plate(im); u.c.value = x; renderer.setRenderTarget(c, i); q.rend(renderer); renderer.setRenderTarget(rt); x.dispose(); im.close?.(); } q.dispose(); return c;
}
const plate = (im) => { const t = new THREE.Texture(im); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; };
const noir = () => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; };
const lit = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u + ' : ' + r.status); return r.blob(); }).then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
const TV = /* glsl */`attribute vec2 aU, aL; attribute vec4 aT, aM; attribute vec3 vJ, vL, vS; uniform vec2 uLmT;
varying vec2 vU, vLu; varying vec4 vT; flat varying vec4 vM; varying vec3 vLj, vLl, vLs;`;
const SV = /* glsl */`vU = aM.x > 254.5 ? aU / 32000. : aU / 512.; vLu = aL / 32. / uLmT; vT = aT; vM = aM; vLj = vJ * vJ * 4.; vLl = vL * vL * 4.; vLs = vS * vS * 4.;`;
const TF = /* glsl */`
uniform mediump sampler2DArray tMc, tMn; uniform mediump sampler2DArray tLm, tSo; uniform sampler2D tIm; uniform vec3 uGj, uGl, uGs, uSc, uSa, uSb; uniform vec4 uSr;
varying vec2 vU, vLu; varying vec4 vT; flat varying vec4 vM; varying vec3 vLj, vLl, vLs; vec3 iNg;
mat3 iRep( vec3 p, vec3 N, vec2 uv ) { vec3 a = dFdx( p ), b = dFdy( p ); vec2 s = dFdx( uv ), t = dFdy( uv ); vec3 u = cross( b, N ), w = cross( N, a ); vec3 T = u * s.x + w * t.x, B = u * s.y + w * t.y; float d = max( dot( T, T ), dot( B, B ) ); d = d == 0. ? 0. : inversesqrt( d ); return mat3( T * d, B * d, N ); }
vec3 iLoc( vec3 w ) { return vec3( dot( w.xz, uSr.xy ), - dot( w.xz, uSr.zw ), w.y ); }
/** panorama de la pièce, cinq niveaux de flou rangés l'un sous l'autre ; d en repère du lieu */
vec3 iPan( vec3 d, float n ) {
  d = normalize( d ); vec2 e = vec2( fract( atan( d.x, d.y ) * .15915494 ), acos( clamp( d.z, -1., 1. ) ) * .31830989 ); n = clamp( n, 0., 4. ); float a = floor( n ), k = n - a; vec3 r = vec3( 0. );
  for ( int i = 0; i < 2; i ++ ) { float q = min( a + float( i ), 4. ), s = exp2( - q ), y = 1. - s; vec2 t = vec2( clamp( e.x * 256. * s, .5, 256. * s - .5 ) / 256., ( 256. * y + clamp( e.y * 128. * s, .5, 128. * s - .5 ) ) / 256. ); vec3 j = texture( tSo, vec3( t, 0. ) ).rgb, l = texture( tSo, vec3( t, 1. ) ).rgb; r += ( i == 0 ? 1. - k : k ) * ( j * j * uGj + l * l * uGl ) * 4.; }
  return r;
}
/** direction corrigée : ce qu'on voit depuis p en regardant vers r, sur les murs de la boîte */
vec3 iBoite( vec3 p, vec3 r ) { vec3 v = 1. / ( r + vec3( equal( r, vec3( 0. ) ) ) * 1e-5 ), a = ( uSb - p ) * v, b = ( uSa - p ) * v, m = max( a, b ); return p + r * max( min( min( m.x, m.y ), m.z ), .05 ) - uSc; }
`;
const COULEUR = /* glsl */`
{ iNg = normalize( normal * mat3( viewMatrix ) ); vec3 c = vT.rgb * vT.rgb * 4.; float ru = vT.a; int la = int( vM.x + .5 ); float ex = vM.z;
  if ( la == 255 ) { vec3 q = texture( tIm, vU ).rgb; c *= pow( q, vec3( 2.2 ) ); }
  else if ( la > 0 ) { vec2 s = vec2( vU.x, - vU.y ), dx = dFdx( s ), dy = dFdy( s ); vec3 q = textureGrad( tMc, vec3( s, float( la - 1 ) ), dx, dy ).rgb, b = textureGrad( tMn, vec3( s, float( la - 1 ) ), dx, dy ).rgb; c *= q; if ( ru > .998 ) ru = b.b; else ru = clamp( ru * ( .72 + .56 * b.b ), 0., 1. ); vec2 n = b.rg * 2. - 1.; mat3 T = iRep( - vViewPosition, normal, vU ); normal = normalize( T * vec3( n, sqrt( max( 1. - dot( n, n ), .05 ) ) ) ); }
  diffuseColor.rgb = min( c, vec3( ex > .5 ? 4. : .92 ) ); roughnessFactor = clamp( ru, .04, 1. ); metalnessFactor = vM.y / 255.;
  if ( ex > 254.5 ) { totalEmissiveRadiance = c * uGj; diffuseColor.rgb = vec3( 0. ); } // la rue devinée par les vitres : elle suit le jour
  else if ( ex > .5 ) { totalEmissiveRadiance = c * exp2( ( ex - 1. ) / 24. - 3. ) * uLieu.w; diffuseColor.rgb *= .2; } }
`;
const LUM = /* glsl */`
vec3 iN = normalize( geometryNormal * mat3( viewMatrix ) ), iPl = iLoc( vLyM - vec3( uO ) );
if ( vM.w > .5 ) { vec3 j = texture( tLm, vec3( vLu, 0. ) ).rgb, l = texture( tLm, vec3( vLu, 1. ) ).rgb, s = texture( tLm, vec3( vLu, 2. ) ).rgb; gCuite = ( j * j * uGj + l * l * uGl + s * s * uGs ) * 4.; } else gCuite = vLj * uGj + vLl * uGl + vLs * uGs;
float iE = dot( iPan( iBoite( iPl, iLoc( iNg ) ), 4. ), vec3( .3, .6, .1 ) ), iL = dot( gCuite, vec3( .3, .6, .1 ) );
{ float a = dot( iPan( iBoite( iPl, iLoc( iN ) ), 4. ), vec3( .3, .6, .1 ) ); gCuite *= clamp( ( a + .02 ) / ( iE + .02 ), .55, 1.5 ); }
gCuite *= uLieu.xyz;
`;
const SONDE = /* glsl */`
{ float n = material.roughness < .02 ? 0. : clamp( sqrt( material.roughness ) * 4.6 - .9, 0., 4. ); vec3 r = iPan( iBoite( iPl, iLoc( lyRw ) ), n ); radiance = r * uLieu.xyz * clamp( ( iL + .02 ) / ( iE + .02 ), .18, 1.4 ); }
`;
const VERRE = 'float iF = .04 + .96 * pow( 1. - clamp( abs( dot( normal, normalize( vViewPosition ) ) ), 0., 1. ), 5. ); vec3 iSp = reflectedLight.directSpecular + reflectedLight.indirectSpecular; gl_FragColor = vec4( ( gl_FragColor.rgb - iSp ) * .16 + iSp, min( 1., .16 + iF ) );';

export async function dessinReel(ctx, e, entree) {
  const { renderer, R, niveau = 'haute', base = '', flux } = ctx, B = base + 'assets/interieurs/', pk = await chargePaquet(`${B}${e.cle}.pk`, flux, { garde: false }), meta = await pk.json('meta'), F = e.F, gr = new THREE.Group(), jete = [], cote = COTE[niveau] || 512;
  const an = Math.min(renderer.capabilities.getMaxAnisotropy(), niveau === 'haute' ? 8 : 4), O = OCTETS ? await parOctets(ctx, { B, meta, pk, cote, aniso: an, souffle: () => souffle(e) }).catch((x) => { console.warn('[interieurs] octets :', x.message); return null; }) : null, images = O ? null : await Promise.all(meta.mats.flatMap((m) => [lit(`${B}mat/${m.tex}_c.webp`), lit(`${B}mat/${m.tex}_n.webp`)])), Mc = O ? O.Mc : await tableau(e, renderer, images.filter((_, i) => !(i & 1)), cote, true, an), Mn = O ? O.Mn : await tableau(e, renderer, images.filter((_, i) => i & 1), cote, false, an); jete.push(...(O ? [O] : [Mc, Mn]));
  const im = async (n) => { const t = pk.a(n) ? plate(await pk.image(n)) : noir(); jete.push(t); return t; }, serie = async (...L) => { const c = await couches(e, renderer, await Promise.all(L.map((n) => (pk.a(n) ? pk.image(n) : null)))); jete.push(c); return c.texture; }, vide = new THREE.Vector3();
  const u = { tMc: { value: Mc.texture }, tMn: { value: Mn.texture }, tIm: { value: O ? O.Im.texture : await im('images') }, tLm: { value: O ? O.Lm.texture : await serie('lm_jour', 'lm_lampes', 'lm_soleil') }, tSo: { value: O ? O.So.texture : await serie('sonde_jour', 'sonde_lampes') }, uGj: { value: new THREE.Vector3(1, 1, 1) }, uGl: { value: new THREE.Vector3(1, 1, 1) }, uGs: { value: vide }, uLmT: { value: new THREE.Vector2(...meta.lm) }, uSc: { value: new THREE.Vector3(...meta.centre) }, uSa: { value: new THREE.Vector3(...meta.boite.slice(0, 3)) }, uSb: { value: new THREE.Vector3(...meta.boite.slice(3)) }, uSr: { value: new THREE.Vector4(F.rx, F.rz, F.nx, F.nz) }, uO: { value: new THREE.Vector3(F.x, F.y, F.z) }, uLieu: { value: new THREE.Vector4(1, 1, 1, 1) } };
  let tri = 0; for (const [q, L] of Object.entries(meta.lots)) {
    await souffle(e);
    const { X, I } = defait(new Uint8Array(await pk.bin(q)), L), g = new THREE.BufferGeometry(), at = (n, c, norm) => c && g.setAttribute(n, new THREE.BufferAttribute(c[0], c[1], norm)); at('position', X.p, false); at('normal', X.n, true); at('aU', X.u, false); at('aL', X.l, false); at('aT', X.t, true); at('aM', X.m, false); at('vJ', X.v_jour, true); at('vL', X.v_lampes, true); at('vS', X.v_soleil, true); g.setIndex(new THREE.BufferAttribute(I, 1)); const s = 33000 * L.f; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 33000 * 1.75); void s;
    const ver = q === 'v', m = new THREE.MeshStandardMaterial({ name: 'interieur ' + e.cle, color: 0xffffff, roughness: 1, metalness: 0, transparent: ver, depthWrite: !ver, ...(ver ? { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } : {}) }); m.defaultAttributeValues = { vJ: [0, 0, 0], vL: [0, 0, 0], vS: [0, 0, 0] };
    m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u); sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', (x) => COULEUR + x); if (ver) sh.fragmentShader = sh.fragmentShader.replace('#include <premultiplied_alpha_fragment>', VERRE); }; m.customProgramCacheKey = () => 'lieu' + (ver ? 'v' : '');
    ctx.mat.prepare(m, { interieur: true, reflets: !ver && niveau === 'haute' }); branche(m, { tetev: TV, som: SV, tetef: 'uniform vec3 uO; uniform vec4 uLieu;' + TF, lum: LUM, sonde: SONDE, uniforms: u, cle: 'reel' });
    const me = new THREE.Mesh(g, m); me.name = `lieu ${e.cle} ${q}`; me.scale.setScalar(L.f); me.position.set(L.o[0], L.o[2], -L.o[1]); me.castShadow = me.receiveShadow = false; me.renderOrder = ver ? 2 : 0; gr.add(me); jete.push(g, m); tri += L.i / 3;
  }
  const amb = meta.amb, c3 = [0, 0, 0];
  return {
    groupe: gr, triangles: tri, ouvert: meta.ouvert, mobiles: new Map(), u, meta,
    /** poids des trois lumières : jour (vec3), lampes, soleil (vec3) ; courant : 0 coupé */
    regle(j, l, s, courant = 1) { u.uGj.value.set(...j); u.uGl.value.set(l, l, l); u.uGs.value.set(...s); u.uLieu.value.w = l > .02 ? courant : 0; },
    /** lumière moyenne à hauteur de poitrine, pour éclairer les personnages : [r, v, b] en feuille blanche */
    ambiance(X, Y) { if (!amb) return null; const a = Math.min(amb.nx - 1.001, Math.max(0, ((X - amb.x0) / (amb.x1 - amb.x0)) * (amb.nx - 1))), b = Math.min(amb.ny - 1.001, Math.max(0, ((Y - amb.y0) / (amb.y1 - amb.y0)) * (amb.ny - 1))), i = Math.floor(a), k = Math.floor(b), fx = a - i, fy = b - k; c3[0] = c3[1] = c3[2] = 0; for (const [n, p] of [['jour', u.uGj.value], ['lampes', u.uGl.value], ['soleil', u.uGs.value]]) { const T = amb.g[n]; if (!T) continue; for (let c = 0; c < 3; c++) { const v = (x, y) => T[(y * amb.nx + x) * 3 + c]; c3[c] += ((v(i, k) * (1 - fx) + v(i + 1, k) * fx) * (1 - fy) + (v(i, k + 1) * (1 - fx) + v(i + 1, k + 1) * fx) * fy) * [p.x, p.y, p.z][c]; } } return c3; },
    dispose() { for (const x of jete) x.dispose?.(); },
  };
}
