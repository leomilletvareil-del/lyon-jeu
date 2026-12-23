// Planches d'images des particules : deux tableaux de textures. A = lumière venant de droite, du haut, de derrière + opacité ; B (demi-taille) = de gauche, du bas, de face + émission.
import * as THREE from 'three';
import { chargePaquet, oublie } from '../../core/paquet.js';
import { Quad } from '../quad.js';
const LIBRES = 4; // couches gardées pour les planches des autres équipes
export function creerPlanches(R, base, niveau) {
  const { renderer } = R, N = niveau === 'haute' ? 1024 : 512, noms = ['fumee', 'poussiere', 'feu', 'divers'], D = noms.length + LIBRES, planches = {}, vignettes = {};
  const cible = (n) => { const c = new THREE.WebGLArrayRenderTarget(n, n, D, { depthBuffer: false, type: THREE.UnsignedByteType, format: THREE.RGBAFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); c.texture.mipmapsAutoUpdate = false; c.texture.anisotropy = 1; return c; };
  const A = cible(N), B = cible(N / 2), u = { s: { value: null }, m: { value: 0 } }, vert = 'varying vec2 vUv; void main(){ vUv = vec2( uv.x, 1. - uv.y ); gl_Position = vec4( position.xy, 0., 1. ); }';
  const copie = new Quad('uniform sampler2D s; varying vec2 vUv; void main(){ gl_FragColor = texture2D( s, vUv ); }', u, vert, { blending: THREE.NoBlending });
  // en attendant les vraies planches : des boules molles, éclairées comme une sphère
  const doux = new Quad(`varying vec2 vUv; uniform float m; float h( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); } float b( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h( i ), h( i + vec2( 1., 0. ) ), f.x ), mix( h( i + vec2( 0., 1. ) ), h( i + 1. ), f.x ), f.y ); }
    void main() { vec2 g = vUv * 8., c = floor( g ), q = ( fract( g ) * 2. - 1. ) * vec2( 1., -1. ); float n = b( q * 2.6 + c * 7. ) * .6 + b( q * 5.3 + c * 3. ) * .4, r = length( q ), a = smoothstep( .95, .15, r + ( n - .5 ) * .7 ); vec3 p = vec3( q, sqrt( max( 1. - r * r, 0. ) ) ); vec3 l = .55 + .45 * vec3( p.x, p.y, - p.z );
      gl_FragColor = m < .5 ? vec4( l * .9, a ) : vec4( ( 1.1 - l ) * .9, a * smoothstep( .8, .1, r ) ); }`, u, vert, { blending: THREE.NoBlending });
  const gl = renderer.getContext(), mips = () => { for (const c of [A, B]) { renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, renderer.properties.get(c.texture).__webglTexture); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); } renderer.state.unbindTexture(); };
  const garde = (f) => { const rt = renderer.getRenderTarget(); f(); renderer.setRenderTarget(rt); };
  garde(() => { for (let i = 0; i < noms.length; i++) { u.m.value = 0; renderer.setRenderTarget(A, i); doux.rend(renderer); u.m.value = 1; renderer.setRenderTarget(B, i); doux.rend(renderer); planches[noms[i]] = { couche: i, cols: 8, lignes: 8, images: 64, provisoire: true }; } mips(); });
  const tex = (im) => { const t = new THREE.Texture(im); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.premultiplyAlpha = false; t.needsUpdate = true; return t; };
  let libre = noms.length;
  /** ajoute ou remplace une planche. a, b : ImageBitmap (décodés avec premultiplyAlpha: 'none') */
  const pose = (nom, { a, b, cols = 8, lignes = 8, images = cols * lignes, vignettes: v = null }) => {
    let p = planches[nom]; if (!p) { if (libre >= D) { console.warn('[particules] plus de place pour la planche', nom); return planches.fumee; } p = planches[nom] = { couche: libre++ }; }
    Object.assign(p, { cols, lignes, images, provisoire: false }); const ta = tex(a), tb = b ? tex(b) : null;
    garde(() => { u.s.value = ta; renderer.setRenderTarget(A, p.couche); copie.rend(renderer); u.s.value = tb || ta; renderer.setRenderTarget(B, p.couche); copie.rend(renderer); mips(); }); ta.dispose(); tb?.dispose();
    if (v) for (const k in v) vignettes[k] = v[k]; P.version++; return p;
  };
  const P = { A: { value: A.texture }, B: { value: B.texture }, planches, vignettes, pose, version: 0,
    pret: (async () => { const url = base + 'assets/mat/effets.pk'; let pk; try { pk = await chargePaquet(url); } catch { return false; } const meta = await pk.json('meta'); for (const nom in meta.planches) { const m = meta.planches[nom], [a, b] = await Promise.all([pk.image(nom + '.a'), pk.a(nom + '.b') ? pk.image(nom + '.b') : null]); pose(nom, { a, b, ...m }); a.close?.(); b?.close?.(); await new Promise((r) => setTimeout(r, 0)); } P.pk = pk; P.decalques = meta.decalques || null; oublie(url); return true; })() };
  return P;
}
