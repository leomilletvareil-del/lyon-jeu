// Rais de lumière : la poussière et la brume, éclairées par le soleil là où il passe entre les immeubles et les feuillages. Demi-définition, quelques pas par rayon, bruit tournant lissé ensuite.
// Ne tourne que quand on peut le voir (soleil bas, brume) ; à force nulle, la passe est sautée.
import * as THREE from 'three';
import { Quad } from './quad.js';
import { COMMUN, COLLINE } from './glsl.js';
export function creerRayons(R, U, niveau, prof) {
  const PAS = R.ultra ? 26 : niveau === 'haute' ? 14 : 9, cible = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  const u = { ...U, tProf: prof.tProf, prof: prof.prof, proj: prof.proj, invVue: { value: R.camera.matrixWorld }, dens: { value: new THREE.Vector4(0, 1 / 60, 0, 90) } }; // densité (1/m), 1 / hauteur, niveau, portée
  const defs = R.mat.prepare.defs.filter((d) => /LY_CASCADES|LY_ATLAS|LY_CASE|LY_VERS/.test(d)).join('\n') + '\n';
  const q = new Quad(defs + COMMUN.replace('varying highp vec3 vLyM;', '') + /* glsl */`
uniform highp sampler2DShadow lyOmbreT; uniform mat4 lyOmbreM[ LY_CASCADES ]; uniform vec4 lyOmbreP[ LY_CASCADES ]; uniform vec3 lySoleilC, lyCielC; uniform highp sampler2D tProf; uniform vec4 prof, dens; uniform vec2 proj; uniform mat4 invVue; varying vec2 vUv;
float passe( vec3 p ) { for ( int i = 0; i < LY_CASCADES; i ++ ) { vec2 a = ( lyOmbreM[ i ] * vec4( p, 1. ) ).xy * LY_ATLAS - LY_CASE( i ), e = abs( a - .5 ); if ( max( e.x, e.y ) < .5 - lyOmbreP[ i ].y ) return texture( lyOmbreT, ( lyOmbreM[ i ] * vec4( p, 1. ) ).xyz ); } return 1.; }
${COLLINE}
float hg( float c, float g ) { return ( 1. - g * g ) / ( 12.566 * pow( 1. + g * g - 2. * g * c, 1.5 ) ); }
void main() { float z = prof.x / ( textureLod( tProf, vUv, 0. ).x * prof.z + prof.y ); vec3 o = invVue[ 3 ].xyz, d = mat3( invVue ) * vec3( ( vUv * 2. - 1. ) / proj, - 1. ); float k = length( d ), L = min( z * k, dens.w ), co = lyColline( o + mat3( invVue ) * vec3( 0., 0., -30. ) ); d /= k; float mu = dot( d, lySoleilDir ), ph = hg( mu, .74 ) * .75 + hg( mu, .25 ) * .25, j = lyIgn( gl_FragCoord.xy ), T = 1., t0 = 0.; vec3 S = vec3( 0. ); float nu = lyNuage( o );
  for ( int i = 0; i < ${PAS}; i ++ ) { float a = ( float( i ) + j ) / ${PAS}., t = L * a * ( .35 + .65 * a ), b = ( float( i ) + 1. ) / ${PAS}., t1 = L * b * ( .35 + .65 * b ), dt = t1 - t0; t0 = t1; vec3 p = o + d * t; float s = dens.x * exp( - max( p.y - dens.z, 0. ) * dens.y ) * dt; S += T * s * ( lySoleilC * ( ph * passe( p ) * nu * co ) + lyCielC * .055 ); T *= 1. - s; }
  gl_FragColor = vec4( S, max( T, 0. ) ); }`, u);
  const c = new Quad(/* glsl */`uniform sampler2D s; uniform highp sampler2D tProf; uniform vec4 prof; uniform vec2 px; varying vec2 vUv; float Z( vec2 u ) { return prof.x / ( textureLod( tProf, u, 0. ).x * prof.z + prof.y ); }
void main() { float z = Z( vUv ), w = 0.; vec4 r = vec4( 0. ); for ( int j = -1; j <= 1; j ++ ) for ( int i = -1; i <= 1; i ++ ) { vec2 u = vUv + vec2( i, j ) * px * 1.35; float e = abs( Z( u ) - z ) / ( z * .06 + .15 ), a = exp( - e * e ) + .002; r += texture2D( s, u ) * a; w += a; } gl_FragColor = r / w; }`, { s: { value: cible.texture }, tProf: prof.tProf, prof: prof.prof, px: { value: new THREE.Vector2() } }, undefined, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor });
  return { dens: u.dens.value, taille(w, h) { cible.setSize(w >> 1, h >> 1); c.u.px.value.set(2 / w, 2 / h); }, /** calcule puis pose sur l'image (dessus = cible déjà réunie) */ rend(renderer, dessus) { if (u.dens.value.x < 2e-5 || this.coupe) return false; renderer.setRenderTarget(cible); q.rend(renderer); renderer.setRenderTarget(dessus); c.rend(renderer); return true; }, cible };
}
