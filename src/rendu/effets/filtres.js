// États de l'image : mort, arrestation, ivresse, vision nocturne, sous l'eau, ralenti… et air chaud. Tout tient dans la passe de développement ; à zéro, le code n'est même pas compilé.
import * as THREE from 'three';
const NOMS = ['mort', 'arrete', 'blesse', 'ivre', 'nocturne', 'thermique', 'ralenti', 'eblouissement', 'souvenir', 'surveillance', 'sousEau'], MAXC = 6;
export const FILTRES = /* glsl */`
#ifdef FILTRES
uniform vec4 fA, fB, fC, fCh[ ${MAXC} ]; uniform float fZ[ ${MAXC} ], fT; uniform int fN; uniform vec3 fEau;
float fh( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float fb( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( fh( i ), fh( i + vec2( 1., 0. ) ), f.x ), mix( fh( i + vec2( 0., 1. ) ), fh( i + 1. ), f.x ), f.y ); }
vec2 lyDeforme( vec2 uv, float asp ) {
  vec2 c = uv - .5; if ( fC.y > 0. ) uv = .5 + c * ( 1. + fC.y * ( dot( c, c ) * .22 - .03 ) );
  if ( fA.w > 0. ) uv += fA.w * vec2( sin( fT * .9 + uv.y * 3.1 ) + .5 * sin( fT * 1.7 + uv.y * 7. ), .7 * cos( fT * .73 + uv.x * 2.7 ) ) * .011;
  if ( fC.z > 0. ) uv += fC.z * vec2( sin( uv.y * 21. + fT * 1.6 ) + .6 * sin( uv.y * 47. - fT * 2.3 ), cos( uv.x * 17. + fT * 1.3 ) ) * .0022;
  for ( int i = 0; i < ${MAXC}; i ++ ) { if ( i >= fN ) break; vec4 h = fCh[ i ]; vec2 d = ( uv - h.xy ) * vec2( asp, 1. ) / h.z; d.y -= .55; float w = smoothstep( 1., .15, length( d * vec2( 1., .62 ) ) ); if ( w <= 0. || zlin( uv ) < fZ[ i ] ) continue;
    vec2 q = uv * vec2( asp, 1. ) / h.z * 2.4; q.y -= fT * 1.35; uv += w * h.w * h.z * vec2( fb( q * 3. ) - .5 + .5 * ( fb( q * 7. ) - .5 ), .6 * ( fb( q * 3. + 9. ) - .5 ) ) * .055; }
  return clamp( uv, .001, .999 ); }
vec3 lyFiltreHDR( vec3 c, sampler2D s, sampler2D flou, vec2 uv ) {
  if ( fA.w > 0. ) { vec2 o = vec2( .022 * sin( fT * .61 ), .008 * cos( fT * .47 ) ) * fA.w; c = mix( c, texture2D( s, clamp( uv + o, 0., 1. ) ).rgb, .42 * min( fA.w * 1.6, 1. ) ); c = mix( c, texture2D( flou, uv ).rgb, .22 * fA.w ); }
  if ( fB.z > 0. ) { vec2 d = uv - .5; float r = dot( d, d ); vec3 a = c; for ( int i = 1; i < 6; i ++ ) a += min( texture2D( s, uv - d * r * .10 * fB.z * float( i ) ).rgb, vec3( 30. ) ); c = a / 6.; }
  if ( fC.z > 0. ) { float z = min( zlin( uv ), 400. ); vec3 t = exp( - z * vec3( .42, .16, .19 ) * .55 ); c = mix( c, texture2D( flou, uv ).rgb, .45 * fC.z * smoothstep( .5, 8., z ) ); c = mix( c, c * t * vec3( .75, .95, .82 ) + fEau * ( 1. - t ), fC.z ); }
  if ( fB.w > 0. ) c = mix( c, vec3( 0. ), min( fB.w * .3, .3 ) ) + vec3( 9., 8.8, 8.2 ) * fB.w * fB.w;
  if ( fC.x > 0. ) c = mix( c, texture2D( flou, uv ).rgb * vec3( 1.08, 1., .86 ), .32 * fC.x );
  return c; }
vec3 lyFiltreLDR( vec3 o, vec3 c, vec2 uv, float asp ) {
  vec2 d = ( uv - .5 ) * vec2( asp, 1. ); float r = length( d ), l = dot( o, vec3( .2126, .7152, .0722 ) ), g = fh( gl_FragCoord.xy * .37 + fract( fT * 7.3 ) * 91. );
  if ( fB.z > 0. ) { o = mix( o, vec3( l ), .30 * fB.z ); o *= 1. - fB.z * .45 * smoothstep( .35, 1.05, r ); }
  if ( fA.x > 0. ) { vec3 m = vec3( l ) * vec3( .94, .97, 1.02 ); m = mix( m, m * m * ( 3. - 2. * m ), .7 ); m *= 1. - .75 * smoothstep( .25, .95, r ); o = mix( o, m * .85, fA.x ); }
  if ( fA.y > 0. ) { vec3 m = mix( vec3( l ), o, .22 ) * vec3( .72, .86, 1.16 ); o = mix( o, m * ( 1. - .55 * smoothstep( .3, 1., r ) ), fA.y ); }
  if ( fA.z > 0. ) { float b = pow( .5 + .5 * sin( fT * 6.4 ), 6. ) * .5 + .5, v = smoothstep( .42 - .16 * fA.z, .98, r + ( fb( d * 5. ) - .5 ) * .12 ) * fA.z; o = mix( o, vec3( l ), .45 * fA.z ); o = mix( o, o * vec3( .55, .05, .04 ) + vec3( .075, 0., 0. ) * b, v * ( .55 + .45 * b ) ); }
  if ( fB.x > 0. ) { float e = dot( c, vec3( .30, .52, .18 ) ), n = log2( 1. + e * 900. ) / 9.2; n = clamp( n + ( g - .5 ) * .16 * ( 1.2 - n ), 0., 1. ); n = pow( n, 1.25 ); n *= .93 + .07 * sin( gl_FragCoord.y * 1.9 ); n *= 1. - smoothstep( .47, .56, r ) * .96; o = mix( o, vec3( .10, .95, .36 ) * n + vec3( .55, .75, .6 ) * pow( n, 6. ), fB.x ); }
  if ( fB.y > 0. ) { float e = clamp( log2( 1. + dot( c, vec3( .75, .3, .05 ) ) * 30. ) / 6.5 + ( g - .5 ) * .03, 0., 1. ); vec3 p = clamp( vec3( e * 2.1 - .35, e * e * 1.9 - .35, sin( e * 3.1416 ) * .8 * step( e, .55 ) + smoothstep( .8, 1., e ) ), 0., 1. ); o = mix( o, p, fB.y ); }
  if ( fC.x > 0. ) { vec3 m = mix( vec3( l ), o, .38 ) * vec3( 1.12, 1., .80 ) + vec3( .030, .022, .012 ); o = mix( o, m * ( 1. - .5 * smoothstep( .4, 1.05, r ) ) * ( .94 + .12 * g ), fC.x ); }
  if ( fC.y > 0. ) { vec3 m = mix( vec3( l ), o, .18 ) * vec3( .90, 1.03, 1. ); m = m * ( .86 + .14 * step( .5, fract( gl_FragCoord.y * .25 ) ) ) + ( g - .5 ) * .07; m *= 1. - .6 * smoothstep( .4, 1., r ); o = mix( o, m, fC.y ); }
  if ( fC.z > 0. ) o *= 1. - .35 * fC.z * smoothstep( .35, 1., r );
  return max( o, 0. ); }
#endif
`;
export function creerFiltres(R, U) {
  const val = Object.fromEntries(NOMS.map((n) => [n, 0])), but = { ...val }, vit = { ...val }, chauds = []; let t = 0;
  const v4 = () => ({ value: new THREE.Vector4() }), u = { fA: v4(), fB: v4(), fC: v4(), fCh: { value: Array.from({ length: MAXC }, () => new THREE.Vector4()) }, fZ: { value: new Array(MAXC).fill(0) }, fT: { value: 0 }, fN: { value: 0 }, fEau: { value: new THREE.Vector3(.02, .05, .035) } };
  const p = new THREE.Vector3(), connus = new Set(); const F = { val, u, chauds, actif: false,
    /** nom, force 0..1, durée du passage (s). « eblouissement » retombe tout seul. */
    regle(nom, force = 1, duree = .4) { if (!(nom in val)) { if (!connus.has(nom)) { connus.add(nom); console.warn('[rendu] filtre inconnu :', nom); } return; } if (nom === 'eblouissement') { val[nom] = Math.max(val[nom], force); but[nom] = 0; vit[nom] = 1 / Math.max(duree === .4 ? 3.2 : duree, .1); return; } but[nom] = Math.max(0, Math.min(1, force)); if (duree <= 0) val[nom] = but[nom]; vit[nom] = 1 / Math.max(duree, 1e-3); },
    efface(duree = .4) { for (const n of NOMS) F.regle(n, 0, duree); },
    /** air chaud : { x, y, z, rayon, force, duree } */
    chaleur(o) { const c = { rayon: 1, force: 1, duree: Infinity, ...o, age: 0, arrete(s = .5) { c.duree = c.age + s; c.fondu = s; } }; chauds.push(c); if (chauds.length > 32) chauds.shift(); return c; },
    maj(dt, camera) {
      t = (t + dt) % 1000; u.fT.value = t; let actif = false; for (const n of NOMS) { const d = but[n] - val[n]; if (d) val[n] += Math.sign(d) * Math.min(Math.abs(d), vit[n] * dt); if (val[n] > .001) actif = true; }
      let n = 0; const P = camera.projectionMatrix.elements; for (let i = chauds.length - 1; i >= 0; i--) { const c = chauds[i]; c.age += dt; if (c.age >= c.duree) { chauds.splice(i, 1); continue; } if (n >= MAXC) continue; p.set(c.x, c.y, c.z).applyMatrix4(camera.matrixWorldInverse); const z = -p.z; if (z < .3 || z > 70) continue; const x = p.x * P[0] / z * .5 + .5, y = p.y * P[5] / z * .5 + .5, r = c.rayon * P[5] / z * .5; if (x < -r || y < -r * 2 || x > 1 + r || y > 1 + r) continue; u.fCh.value[n].set(x, y, Math.max(r, .004), c.force * Math.min(1, c.age * 4) * (c.duree < Infinity ? Math.min(1, (c.duree - c.age) / (c.fondu || c.duree * .5)) : 1) * Math.min(1, 40 / z)); u.fZ.value[n] = z - c.rayon * .3; n++; } u.fN.value = n;
      const v = val; u.fA.value.set(v.mort, v.arrete, v.blesse, v.ivre); u.fB.value.set(v.nocturne, v.thermique, v.ralenti, v.eblouissement); u.fC.value.set(v.souvenir, v.surveillance, v.sousEau, 0); const e = U.lyCielC.value; u.fEau.value.set(.045 * e.x + .02, .10 * e.y + .03, .070 * e.z + .025).multiplyScalar(.25); F.actif = actif || n > 0;
    } }; return F;
}
