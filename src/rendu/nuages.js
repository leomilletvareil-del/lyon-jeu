// Nuages volumétriques. Un lancer de rayons dans un panorama du ciel, refait par tranches (quelques lignes par image) : le coût ne dépend ni de l'écran ni de ce qu'on regarde.
// Le panorama garde des parts de lumière (soleil, ciel, sol) et non des couleurs : l'aube, le soir ou un éclair changent la teinte sans rien recalculer.
// Entre deux panoramas, le vent est appliqué par décalage : le mouvement est continu. Une seconde petite carte donne l'ombre des nuages sur la ville.
import * as THREE from 'three';
import { chargePaquet, oublie } from '../core/paquet.js';
import { Quad } from './quad.js';
export const PERIODE = 24000; // les nuages se répètent tous les 24 km
const CHAMP = (m) => /* glsl */`
precision highp sampler3D; uniform sampler3D nB; float nF( vec3 q ) { return ${m.a[0].toFixed(4)} + ${(m.a[1] - m.a[0]).toFixed(4)} * texture( nB, q ).r; } float nG( vec3 q ) { return ${m.b[0].toFixed(4)} + ${(m.b[1] - m.b[0]).toFixed(4)} * texture( nB, q ).g; } uniform vec4 nP, nQ; uniform vec3 solN; // base, haut, couverture, densité ; nappe 0..1, érosion, décalage x, z ; soleil
const float LB = ${PERIODE.toFixed(1)};
float rempart( float x, float a, float b ) { return clamp( ( x - a ) / ( b - a ), 0., 1. ); }
float couvN( vec2 p ) { vec2 q = p / LB; float c = nF( vec3( q.x, .13, q.y ) ) * .60 + nF( vec3( q.x * 3. + .37, .61, q.y * 3. ) ) * .40; return clamp( ( c - 1. + nP.z ) / .24, 0., 1. ); }
float densN( vec3 p, float cv, int fin ) { // p : mètres, y = altitude ; cv = couverture à cet endroit
  float h = ( p.y - nP.x ) / ( nP.y - nP.x ); if ( h <= 0. || h >= 1. || cv <= 0. ) return 0.; vec3 q = p / LB;
  float som = mix( .22 + .78 * cv * cv, 1., nQ.x ), g = smoothstep( 0., .045, h ) * ( 1. - smoothstep( som * .45, som, h ) );
  float n = nF( q * 6. ), d = clamp( ( n * g - 1. + cv * mix( .74, .97, nQ.x ) ) / ( cv * mix( .74, .97, nQ.x ) ), 0., 1. ); if ( d <= 0. ) return 0.;
  if ( fin > 0 ) { float e = nG( q * 25. + vec3( n * .05, 0., n * .05 ) ); e = mix( e, 1. - e, clamp( h * 5. - .15, 0., 1. ) ); d = clamp( ( d - e * nQ.y ) / ( 1. - e * nQ.y ), 0., 1. );
    if ( fin > 1 && d > 0. ) { float e2 = nG( q * 83. ); float k = ( 1. - e2 ) * nQ.y * .55 * ( 1. - d ); d = clamp( ( d - k ) / ( 1. - k ), 0., 1. ); } }
  return d * nP.w * mix( .55, 1.5, h ); }
`;
export const NUAGES_VUE = /* glsl */`
uniform sampler2D nuA, nuB, nuCi; uniform vec4 nuP, nuD, nuC, nuE; // base (m), épaisseur, fondu entre A et B, présence ; décalages de A et B ; cirrus, moutons, décalage x, z ; vent récent, clarté des hauteurs, -
uniform vec3 nuSol, nuSolH, nuCiel, nuBas; // luminance d'un nuage blanc : au soleil, au soleil en altitude, sous le ciel, sous la lumière du sol
vec2 nuUv( vec3 d ) { float e = asin( clamp( d.y, 0., 1. ) ) * .63661977; return vec2( atan( d.x, - d.z ) * .15915494 + 1., ( sqrt( .1225 + 2.6 * e ) - .35 ) / 1.3 ); }
float nuLoin( float s, float h ) { return - 6360. * s + sqrt( 40449600. * s * s + 12720. * h + h * h ); } // distance (km) à l'altitude h (km), Terre ronde
vec3 nuDecale( vec3 d, vec2 o, float h ) { vec3 q = d * ( h / max( d.y, .05 ) ); q.xz += o * smoothstep( .01, .10, d.y ); return normalize( q ); }
vec4 nuLit( sampler2D t, vec2 uv ) {
  #ifdef NU_DOUX
    vec2 T = vec2( textureSize( t, 0 ) ), q = uv * T - .5, f = fract( q ), i = q - f, f2 = f * f, f3 = f2 * f, w0 = ( 1. - f ) * ( 1. - f ) * ( 1. - f ) / 6., w1 = ( 4. - 6. * f2 + 3. * f3 ) / 6., w3 = f3 / 6., w2 = 1. - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3; vec4 o = vec4( ( i - .5 + w1 / g0 ) / T, ( i + 1.5 + w3 / g1 ) / T );
    return ( textureLod( t, o.xy, 0. ) * g0.x + textureLod( t, o.zy, 0. ) * g1.x ) * g0.y + ( textureLod( t, o.xw, 0. ) * g0.x + textureLod( t, o.zw, 0. ) * g1.x ) * g1.y;
  #else
    return textureLod( t, uv, 0. );
  #endif
}
/** pose les nuages sur le ciel pur c ; mu = cosinus avec le soleil */
vec3 nuPose( vec3 c, vec3 d, float mu ) {
  vec3 r = c; if ( d.y <= .0 ) return c;
  // cheveux d'ange (8 km) et moutons (4,5 km) : deux nappes minces, lues directement
  if ( nuC.x > .001 ) { float D = nuLoin( d.y, 8. ); vec2 u = ( d.xz * D * 1000. + nuC.zw * 1.4 ) / ${PERIODE.toFixed(1)}; float a = texture( nuCi, u * 1.0 + .13 ).r, b = texture( nuCi, u.yx * 2.7 + .61 ).r; a = clamp( a * ( .55 + .9 * b ) * nuC.x * 1.9, 0., 1. ) * exp( - D / 130. ) * smoothstep( .01, .09, d.y ); r = mix( r, nuSolH * ( .52 + .30 * pow( max( mu, 0. ), 3. ) + 1.1 * pow( max( mu, 0. ), 24. ) ) + nuCiel * .5, a * .78 ); }
  if ( nuC.y > .001 ) { float D = nuLoin( d.y, 4.5 ); vec2 u = ( d.xz * D * 1000. + nuC.zw * 1.15 ) / ${PERIODE.toFixed(1)}; float a = texture( nuCi, u * 5.1 + .37 ).g, b = texture( nuCi, u * .9 + .2 ).r, g = texture( nuCi, u.yx * 2.3 + .7 ).r; a = clamp( ( a * .62 + g * .30 + b * .55 - .72 + nuC.y * .75 ) * 1.35, 0., 1. ); a = a * a * ( 3. - 2. * a ) * smoothstep( .0, .30, b + nuC.y - .45 ) * exp( - D / 60. ) * smoothstep( .02, .12, d.y ); float e = 1. - a * .45; r = mix( r, nuSolH * ( .74 * e + .5 * pow( max( mu, 0. ), 10. ) * ( 1. - a ) ) + nuCiel * .42, a * .86 ); }
  if ( nuP.w > .001 ) {
    float h = ( nuP.x + nuP.y * .3 ) * .001; vec4 n = nuLit( nuA, nuUv( nuDecale( d, nuD.xy * .001, h ) ) ); if ( nuP.z > .001 ) n = mix( n, nuLit( nuB, nuUv( nuDecale( d, nuD.zw * .001, h ) ) ), nuP.z );
    float D = nuLoin( d.y, nuP.x * .001 + .1 ), T = clamp( n.a, 0., 1. ); vec3 Ta = exp( - D * nuE.y * vec3( .0125, .0165, .0245 ) ); // air devant les nuages : les plus lointains rejoignent l'horizon
    vec3 l = nuSol * n.r + nuCiel * n.g + nuBas * n.b; vec3 q = r * T + l * Ta + c * ( 1. - T ) * ( 1. - Ta ); r = mix( r, q, nuP.w * smoothstep( .0, .012, d.y ) ); }
  return r; }
`;
export async function creerNuages(R, U, { base, niveau, photo }) {
  const { renderer } = R, url = base + 'assets/ciel/nuages.pk', pk = await chargePaquet(url), meta = await pk.json('meta'), n = meta.n;
  // ---------- volume de bruit : 128 tranches rangées dans une image -> texture 3D
  const pixels = (b) => { const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(b.width, b.height) : Object.assign(document.createElement('canvas'), { width: b.width, height: b.height }), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); const d = g.getImageData(0, 0, b.width, b.height).data; b.close?.(); return d; };
  const [f, d, ci, mo] = await Promise.all([pk.image('forme'), pk.image('detail'), pk.image('cirrus'), pk.a('moutons') ? pk.image('moutons') : null]), CW = ci.width, W = f.width, F = pixels(f), G = pixels(d), V = new Uint8Array(n * n * n * 2); oublie(url);
  for (let k = 0; k < n; k++) { const ox = (k % 16) * n, oy = (k >> 4) * n; for (let j = 0; j < n; j++) { let q = ((oy + j) * W + ox) * 4, o = (k * n + j) * n * 2; for (let i = 0; i < n; i++, q += 4, o += 2) { V[o] = F[q]; V[o + 1] = G[q]; } } }
  const B = new THREE.Data3DTexture(V, n, n, n); B.format = THREE.RGFormat; B.type = THREE.UnsignedByteType; B.minFilter = THREE.LinearMipmapLinearFilter; B.magFilter = THREE.LinearFilter; B.wrapS = B.wrapT = B.wrapR = THREE.RepeatWrapping; B.generateMipmaps = true; B.unpackAlignment = 1; B.needsUpdate = true;
  const C0 = pixels(ci), C1 = mo ? pixels(mo) : null, Q = new Uint8Array(CW * CW * 2); for (let i = 0; i < CW * CW; i++) { Q[i * 2] = C0[i * 4]; Q[i * 2 + 1] = C1 ? C1[i * 4] : 0; }
  const tCi = new THREE.DataTexture(Q, CW, CW, THREE.RGFormat); tCi.wrapS = tCi.wrapT = THREE.RepeatWrapping; tCi.generateMipmaps = true; tCi.minFilter = THREE.LinearMipmapLinearFilter; tCi.magFilter = THREE.LinearFilter; tCi.anisotropy = 8; tCi.unpackAlignment = 1; tCi.needsUpdate = true;
  // ---------- panorama
  const [PW, PH, PAS, TR] = photo ? [2048, 512, 72, 16] : { haute: [3072, 768, 84, 64], moyenne: [2048, 512, 64, 48], legere: [1024, 256, 48, 32] }[niveau];
  const cible = (w, h, o = {}) => { const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, ...o }); t.texture.wrapS = THREE.RepeatWrapping; return t; };
  let pano = [cible(PW, PH), cible(PW, PH), cible(PW, PH)], deca = [[0, 0], [0, 0], [0, 0]]; const u = { nB: { value: B }, nP: { value: new THREE.Vector4() }, nQ: { value: new THREE.Vector4() }, solN: { value: new THREE.Vector3(0, 1, 0) }, image: { value: 0 } };
  const march = new Quad(CHAMP(meta) + /* glsl */`
varying vec2 vUv; uniform float image; float hg( float c, float g ) { return ( 1. - g * g ) / ( 12.566 * pow( max( 1. + g * g - 2. * g * c, 1e-3 ), 1.5 ) ); }
void main() {
  float e = ( .35 * vUv.y + .65 * vUv.y * vUv.y ) * 1.5707963, a = vUv.x * 6.2831853; vec3 d = vec3( sin( a ) * cos( e ), sin( e ), - cos( a ) * cos( e ) ); float s = max( d.y, .004 );
  const float RT = 6360000.; float b0 = - RT * s + sqrt( RT * RT * s * s + 2. * RT * nP.x + nP.x * nP.x ), b1 = - RT * s + sqrt( RT * RT * s * s + 2. * RT * nP.y + nP.y * nP.y ); b1 = min( b1, b0 + 16000. ); if ( b0 > 75000. ) { gl_FragColor = vec4( 0., 0., 0., 1. ); return; }
  float dl = ( b1 - b0 ) / ${PAS}., jit = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) + image * .618034 ), t = b0 + dl * jit, T = 1., mu = dot( d, solN ); vec3 L = vec3( 0. ); float av = .75 * 12.566 * mix( hg( mu, .80 ), hg( mu, .45 ), .35 ) * .25; int fin = b0 < 26000. ? 2 : b0 < 48000. ? 1 : 0;
  for ( int i = 0; i < ${PAS}; i ++ ) { if ( t > b1 || T < .012 ) break; vec3 p = d * t; p.y = sqrt( p.x * p.x + p.z * p.z + ( p.y + RT ) * ( p.y + RT ) ) - RT; p.xz += nQ.zw; float cv = couvN( p.xz ); if ( cv <= 0. ) { t += dl * 1.6; continue; }
    float r = densN( p, cv, fin ); if ( r > 0. ) {
      float od = 0., s0 = 0.; for ( int k = 0; k < 6; k ++ ) { float s1 = k == 0 ? 35. : k == 1 ? 95. : k == 2 ? 210. : k == 3 ? 430. : k == 4 ? 850. : 1650., m = ( s0 + s1 ) * .5; vec3 q = p + solN * m; od += densN( q, k < 3 ? cv : couvN( q.xz ), k < 2 ? 1 : 0 ) * ( s1 - s0 ); s0 = s1; }
      float h = clamp( ( p.y - nP.x ) / ( nP.y - nP.x ), 0., 1. ), oh = densN( p + vec3( 0., 90., 0. ), cv, 0 ) * 120. + densN( p + vec3( 0., 300., 0. ), cv, 0 ) * 300.;
      // une fois diffusée, puis la lumière qui a rebondi dans le nuage : c'est elle qui le rend blanc
      float creux = 1. - .55 * exp( - r * 85. ), sol = av * exp( - od ) + ( .62 * exp( - .36 * od ) + .34 * exp( - .085 * od ) ) * creux;
      float ciel = ( .30 + .50 * h ) * ( .32 + .68 * exp( - oh * .25 ) ), bas = pow( 1. - h, 1.6 ) * .75; float dT = exp( - r * dl ), w = T * ( 1. - dT ); L += w * vec3( sol, ciel, bas ); T *= dT; }
    t += dl; }
  float loin = smoothstep( 75000., 45000., b0 ); gl_FragColor = vec4( L * loin, mix( 1., T, loin ) );
}`, u);
  // ---------- ombre sur la ville : une carte répétable de 24 km ; R = part de soleil qui passe
  const ombre = new THREE.WebGLRenderTarget(512, 512, { type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); ombre.texture.wrapS = ombre.texture.wrapT = THREE.RepeatWrapping;
  const uo = { nB: u.nB, nP: u.nP, nQ: { value: new THREE.Vector4() }, solN: u.solN }, qo = new Quad(CHAMP(meta) + /* glsl */`varying vec2 vUv; void main() { vec3 p = vec3( vUv.x * LB, nP.x, vUv.y * LB ), v = solN / max( solN.y, .12 ); float H = nP.y - nP.x, od = 0.; for ( int i = 0; i < 14; i ++ ) { float k = ( float( i ) + .5 ) / 14.; vec3 q = p + v * H * k; od += densN( q, couvN( q.xz ), i % 2 ); } od *= H / 14. * length( v ); gl_FragColor = vec4( vec3( exp( - od * .55 ) ), 1. ); }`, uo);
  // dec : chemin du vent ; pos = dec + position de la caméra : endroit du champ de nuages qui est au-dessus de nous
  const dec = [0, 0], pos = [0, 0]; let tranche = 0, cours = false, plein = false, clef = '', ombreS = new THREE.Vector3(), age = 99, im = 0; const mod = (x) => ((x % PERIODE) + PERIODE) % PERIODE, ecart = (a, b) => { const e = (a - b) % PERIODE; return e > PERIODE / 2 ? e - PERIODE : e < -PERIODE / 2 ? e + PERIODE : e; };
  const vue = { nuA: { value: pano[0].texture }, nuB: { value: pano[1].texture }, nuCi: { value: tCi }, nuP: { value: new THREE.Vector4(1500, 900, 0, 0) }, nuD: { value: new THREE.Vector4() }, nuC: { value: new THREE.Vector4() }, nuE: { value: new THREE.Vector4(0, 1, 0, 0) }, nuSol: { value: new THREE.Vector3() }, nuSolH: { value: new THREE.Vector3() }, nuCiel: { value: new THREE.Vector3() }, nuBas: { value: new THREE.Vector3() } };
  const rends = (k0, k1) => { const c = pano[2], y0 = Math.floor(PH * k0 / TR), y1 = Math.floor(PH * k1 / TR); if (y1 <= y0) return; c.scissorTest = true; c.scissor.set(0, y0, PW, y1 - y0); const rt = renderer.getRenderTarget(); renderer.setRenderTarget(c); march.rend(renderer); renderer.setRenderTarget(rt); };
  const regle = (e) => { u.nP.value.set(e.base, e.base + e.epais, e.nuages, e.dens); vue.nuC.value.set(e.cirrus, e.moutons, pos[0], pos[1]); vue.nuP.value.x = e.base; vue.nuP.value.y = e.epais; };
  const debut = (e, sol) => { u.nQ.value.set(e.nappe, e.erosion, pos[0], pos[1]); u.solN.value.copy(sol); u.image.value = im++ % 16; deca[2] = [...pos]; tranche = 0; cours = true; };
  const finit = () => { pano = [pano[1], pano[2], pano[0]]; deca = [deca[1], deca[2], deca[0]]; vue.nuA.value = pano[0].texture; vue.nuB.value = pano[1].texture; cours = false; plein = false; };
  const situe = (cam) => { pos[0] = mod(dec[0] + cam.x); pos[1] = mod(dec[1] + cam.z); }, cale = () => { vue.nuD.value.set(ecart(pos[0], deca[0][0]), ecart(pos[1], deca[0][1]), ecart(pos[0], deca[1][0]), ecart(pos[1], deca[1][1])); U.lyNuageP.value.z = dec[0]; U.lyNuageP.value.w = dec[1]; };
  const ombrage = (e, sol) => { uo.nQ.value.set(e.nappe, e.erosion, 0, 0); ombreS.copy(sol); age = 0; const s = u.solN.value.clone(); u.solN.value.copy(sol); const rt = renderer.getRenderTarget(); renderer.setRenderTarget(ombre); qo.rend(renderer); renderer.setRenderTarget(rt); u.solN.value.copy(s); U.lyNuageP.value.x = e.base; };
  U.lyNuageT.value = ombre.texture;
  const N = { vue, ombre, pas: PAS, taille: [PW, PH], decalage: dec, refaits: 0,
    /** e : { nuages, nappe, base, epais, dens, erosion, cirrus, moutons } ; sol : direction du soleil (ou de la lune) ; vent (m/s) en altitude ; presse : tranches par image */
    maj(dt, e, sol, vent, cam, presse = 1) {
      dec[0] = mod(dec[0] - vent.x * dt); dec[1] = mod(dec[1] - vent.z * dt); situe(cam); regle(e); const la = e.nuages > .02 ? 1 : 0, w = vue.nuP.value.w; vue.nuP.value.w = w + Math.sign(la - w) * Math.min(Math.abs(la - w), dt * .8); age += dt;
      if (la) { if (!cours) debut(e, sol); const k = Math.min(TR, tranche + Math.max(1, Math.round(presse))); rends(tranche, k); tranche = k; vue.nuP.value.z = plein ? 1 : k / TR; if (k >= TR) { finit(); vue.nuP.value.z = 0; N.refaits++; } if (age > 12 || ombreS.angleTo(sol) > .03) ombrage(e, sol); }
      cale();
    },
    /** photos sans carte graphique : le panorama déjà calculé est repris sur le disque (tools/photo.mjs) ; rend vrai s'il a été trouvé */
    async reprise(e, sol) {
      situe({ x: 0, z: 0 }); regle(e); vue.nuP.value.w = e.nuages > .02 ? 1 : 0; if (e.nuages <= .02) { cale(); return true; } const t = march.m.fragmentShader + JSON.stringify([PW, PH, e.nuages, e.nappe, e.base, e.epais, e.dens, e.erosion].map((x) => Math.round(x * 1e4))) + sol.toArray().map((x) => x.toFixed(3)) + dec.map((x) => Math.round(x)); let h = 5381, g = 52711; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); h = Math.imul(h, 33) ^ c; g = Math.imul(g, 31) + c | 0; } const nom = `/__cache/nuages_${(h >>> 0).toString(36)}${(g >>> 0).toString(36)}`; clef = nom;
      const r = await fetch(nom).catch(() => null), b = r?.status === 200 ? await r.arrayBuffer() : null; debut(e, sol);
      if (b?.byteLength === PW * PH * 8) { const x = new THREE.DataTexture(new Uint16Array(b), PW, PH, THREE.RGBAFormat, THREE.HalfFloatType); x.needsUpdate = true; const q = new Quad('uniform sampler2D t; varying vec2 vUv; void main() { gl_FragColor = texture2D( t, vUv ); }', { t: { value: x } }, undefined, { blending: THREE.NoBlending }), rt = renderer.getRenderTarget(); renderer.setRenderTarget(pano[2]); pano[2].scissorTest = false; q.rend(renderer); renderer.setRenderTarget(rt); x.dispose(); q.dispose(); }
      else { rends(0, TR); const d = new Uint16Array(PW * PH * 4); renderer.readRenderTargetPixels(pano[2], 0, 0, PW, PH, d); await fetch(nom, { method: 'POST', body: d }).catch(() => null); }
      finit(); vue.nuP.value.z = 1; plein = true; cale(); ombrage(e, sol); cours = false; return !!b;
    },
    /** refait tout, tout de suite (départ, changement net, photo) */
    tout(e, sol, cam) {
      situe(cam); regle(e); vue.nuP.value.w = e.nuages > .02 ? 1 : 0; const c = JSON.stringify([e.nuages, e.nappe, e.base, e.epais, e.dens, e.erosion].map((x) => Math.round(x * 1e3))) + sol.toArray().map((x) => x.toFixed(3)); cale(); if (c === clef && Math.hypot(ecart(pos[0], deca[1][0]), ecart(pos[1], deca[1][1])) < 400) return false; clef = c;
      if (e.nuages > .02) { debut(e, sol); rends(0, TR); finit(); vue.nuP.value.z = 1; plein = true; cale(); ombrage(e, sol); } cours = false; return true;
    },
    decale(x, z) { dec[0] = mod(x); dec[1] = mod(z); },
  };
  return N;
}
