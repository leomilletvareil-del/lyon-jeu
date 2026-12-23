// Pluie : traits de gouttes autour de la caméra (en repère monde, elles restent derrière les immeubles et s'arrêtent sous les abris).
import * as THREE from 'three';
import { COMMUN } from './glsl.js';
export function creerPluie(R, U, niveau) {
  const N = { haute: 9000, moyenne: 5000, legere: 1800 }[niveau], g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const d = new Float32Array(N * 4); let s = 7; const al = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < N * 4; i++) d[i] = al(); g.setAttribute('graine', new THREE.InstancedBufferAttribute(d, 4)); g.instanceCount = N;
  const u = { ...U, boite: { value: new THREE.Vector3(26, 15, 26) }, lum: { value: new THREE.Vector3() } };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, toneMapped: niveau === 'legere', blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 graine; uniform vec4 lyTemps, lyVouteP, lyVouteQ; uniform highp sampler2D lyVouteT; uniform vec3 boite; varying vec2 vQ; varying float vA; varying highp vec3 vLyM;
    void main() { float vit = 8.5 + 2.5 * graine.w; vec3 v = vec3( .9, - vit, .35 ); vec3 p = graine.xyz * boite + v * lyTemps.x; p = mod( p - cameraPosition, boite ) - boite * .5; p.y += 2.; vec3 w = p + cameraPosition;
      vec4 h = texture( lyVouteT, clamp( vec2( w.x - lyVouteP.x, lyVouteP.y - w.z ) * lyVouteP.z, .004, .996 ) * lyVouteQ.xy ); vA = lyTemps.w * smoothstep( 13., 8., length( p.xz ) ) * smoothstep( .5, 1.4, length( p ) );
      vec3 ax = normalize( v ), c = normalize( cross( ax, normalize( p ) ) ); float dist = length( p ); w += - ax * position.y * vit * .030 + c * position.x * max( .0012, dist * .00085 ); vQ = vec2( position.x, position.y ); vLyM = w;
      gl_Position = projectionMatrix * viewMatrix * vec4( w, 1. ); if ( lyVouteP.w > .5 && w.y < h.x - .1 || graine.w > lyTemps.w * 1.05 ) gl_Position = vec4( 2., 2., 2., 1. ); }`,
    fragmentShader: COMMUN + `varying vec2 vQ; varying float vA; uniform vec3 lum; void main() { float a = vA * ( 1. - vQ.x * vQ.x ) * smoothstep( 0., .3, vQ.y ) * smoothstep( 1., .6, vQ.y ) * .17; gl_FragColor = vec4( lum * a, a * .45 ); ${niveau === 'legere' ? '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n' : ''} }` });
  // flocons : ronds, lents, ils dérivent ; jamais plus fins qu'un pixel
  const f = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...u, vent: { value: R.vent } }, toneMapped: niveau === 'legere',
    vertexShader: `attribute vec4 graine; uniform vec4 lyTemps, lyNeige, lyVouteP, lyVouteQ; uniform highp sampler2D lyVouteT; uniform vec3 boite, vent; varying vec2 vQ; varying float vA; varying highp vec3 vLyM;
    void main() { float t = lyTemps.x; vec3 B = boite * vec3( .85, .8, .85 ), v = vec3( vent.x * .8, - ( .85 + .6 * graine.w ), vent.z * .8 ), p = graine.xyz * B + v * t + vec3( sin( t * ( .7 + graine.x ) + graine.y * 40. ), 0., cos( t * ( .6 + graine.z ) + graine.w * 40. ) ) * .35; p = mod( p - cameraPosition, B ) - B * .5; p.y += 1.5; vec3 w = p + cameraPosition;
      vec4 h = texture( lyVouteT, clamp( vec2( w.x - lyVouteP.x, lyVouteP.y - w.z ) * lyVouteP.z, .004, .996 ) * lyVouteQ.xy ); float d = length( p ), r = .0045 + .0075 * graine.w * graine.w, s = max( r, d * .0010 ); vA = smoothstep( 11., 7., length( p.xz ) ) * smoothstep( .25, .8, d ) * min( 1., r * r / ( s * s ) * 2.2 );
      w += ( vec3( viewMatrix[ 0 ].x, viewMatrix[ 1 ].x, viewMatrix[ 2 ].x ) * position.x + vec3( viewMatrix[ 0 ].y, viewMatrix[ 1 ].y, viewMatrix[ 2 ].y ) * ( position.y * 2. - 1. ) ) * s; vQ = vec2( position.x, position.y * 2. - 1. ); vLyM = w; gl_Position = projectionMatrix * viewMatrix * vec4( w, 1. );
      if ( lyVouteP.w > .5 && w.y < h.x - .1 || graine.w > lyNeige.y * 1.05 ) gl_Position = vec4( 2., 2., 2., 1. ); }`,
    fragmentShader: `varying vec2 vQ; varying float vA; uniform vec3 lum; void main() { float r = dot( vQ, vQ ); if ( r > 1. ) discard; gl_FragColor = vec4( lum, vA * ( 1. - r * r ) * .9 ); ${niveau === 'legere' ? '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n' : ''} }` });
  const o = new THREE.Mesh(g, m), fl = new THREE.Mesh(g, f); for (const [x, n] of [[o, 'pluie'], [fl, 'neige']]) { x.frustumCulled = false; x.layers.set(1); x.renderOrder = 9500; x.visible = false; x.name = n; R.scene.add(x); }
  return { maj() { fl.visible = U.lyNeige.value.y > .02; if (fl.visible && !o.visible) u.lum.value.copy(U.lyCielC.value).multiplyScalar(.30).addScaledVector(U.lySoleilC.value, .06).addScalar(R.ambiance.nuit * .06); o.visible = R.ambiance.pluie > .02; if (o.visible) u.lum.value.copy(U.lyBrumeB.value).multiplyScalar(1.9).addScalar(R.ambiance.nuit * .05); } };
}
