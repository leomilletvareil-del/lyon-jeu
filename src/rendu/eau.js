// Eau de la Saône (vert sombre, lente) et du Rhône (plus clair, rapide).
//   const eau = creerEau(ctx, geometrie | polygones, { type: 'saone' | 'rhone', courant: [vx, vz], y })
//   geometrie : BufferGeometry posée en repère monde, à plat. polygones : [{ contour: [[x, z], …], trous: [[[x, z], …], …] }] ou simplement [[x, z], …]
//   Rend { mesh, materiau, dispose }. Le temps vient de R (rien à appeler à chaque image). Reflets : ciel, façades (voûte), écran en « haute », lampes la nuit.
import * as THREE from 'three';
const TYPES = {
  saone: { couleur: [.020, .032, .022], courant: [.04, .35], force: .75, trouble: 1 },
  rhone: { couleur: [.030, .062, .064], courant: [.10, 1.25], force: 1.15, trouble: .7 },
};
let ondes = null;
function carteOndes(n = 256) { // pentes x, z et hauteur d'une houle courte répétable : somme de sinusoïdes entières
  if (ondes) return ondes; const h = new Float32Array(n * n); let g = 77; const al = () => ((g = (g * 48271) % 2147483647) / 2147483647);
  for (let k = 0; k < 90; k++) { const f = 2 + Math.floor(26 * al() ** 1.6), a = (al() - .5) * 2.4 + Math.PI / 2, u = Math.round(Math.cos(a) * f), v = Math.round(Math.sin(a) * f), ph = al() * 6.283, m = Math.hypot(u, v) || 1, am = 1 / m ** 1.25, w = 2 * Math.PI / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] += am * (1 - 2 * Math.abs(Math.sin((u * x + v * y) * w * .5 + ph)) + .2); }
  const d = new Uint8Array(n * n * 4); let mx = 0; for (const v of h) mx = Math.max(mx, Math.abs(v));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, a = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n], b = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]; d[4 * i] = Math.max(0, Math.min(255, 128 + a * 150)); d[4 * i + 1] = Math.max(0, Math.min(255, 128 + b * 150)); d[4 * i + 2] = 128 + h[i] / mx * 127; d[4 * i + 3] = 255; }
  ondes = new THREE.DataTexture(d, n, n); ondes.wrapS = ondes.wrapT = THREE.RepeatWrapping; ondes.minFilter = THREE.LinearMipmapLinearFilter; ondes.magFilter = THREE.LinearFilter; ondes.generateMipmaps = true; ondes.anisotropy = 8; ondes.needsUpdate = true; return ondes;
}
export function geometrieEau(polygones, y = 0) {
  const P = [], I = []; for (const p of polygones) { const c = (p.contour || p).map((q) => new THREE.Vector2(q[0], q[1])), t = (p.trous || []).map((r) => r.map((q) => new THREE.Vector2(q[0], q[1]))), k = P.length / 3, tous = [c, ...t].flat();
    if (THREE.ShapeUtils.isClockWise(c)) c.reverse(); for (const r of t) if (!THREE.ShapeUtils.isClockWise(r)) r.reverse(); const l = [c, ...t].flat(); for (const q of l) P.push(q.x, p.y ?? y, q.y); for (const f of THREE.ShapeUtils.triangulateShape(c, t)) I.push(k + f[0], k + f[2], k + f[1]); void tous; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I); return g;
}
export function creerEau(ctx, source, opts = {}) {
  const T = TYPES[opts.type || 'saone'], g = source.isBufferGeometry ? source : geometrieEau(source, opts.y ?? 0), c = opts.courant || T.courant, u = { tOnde: { value: carteOndes() }, eauC: { value: new THREE.Vector4(c[0], c[1], T.force, T.trouble) } };
  const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color().setRGB(...(opts.couleur || T.couleur)), roughness: .045, metalness: 0, ior: 1.333, name: 'eau_' + (opts.type || 'saone') });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform sampler2D tOnde; uniform vec4 eauC;\nvec2 lyOnde( vec2 p, float e, float v, float a ) { float c = cos( a ), s = sin( a ); mat2 m = mat2( c, s, -s, c ); vec2 q = m * ( p - eauC.xy * lyTemps.x * v ) / e; vec2 g = texture( tOnde, q ).xy * 2. - 1.; return g * m; }\nvoid main() {')
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
      { vec2 p = vLyM.xz; float t = lyTemps.x, L = length( vLyM - cameraPosition ), cal = texture( lyBruit, ( p - eauC.xy * t * .6 ) * .0061 ).r * .65 + texture( lyBruit, ( p - eauC.xy * t ) * .021 ).g * .35; cal = mix( .35, 1.25, smoothstep( .25, .75, cal ) ) * eauC.z; // risées : zones lisses et zones ridées
        vec2 a = lyOnde( p + vec2( t * .35, t * .22 ), 17., .9, .15 ) * .055 + lyOnde( p - vec2( t * .28, - t * .12 ), 7.3, 1., -.35 ) * .060 + lyOnde( p + vec2( - t * .16, t * .3 ), 2.9, 1.1, .5 ) * .055 * smoothstep( 260., 60., L ) + lyOnde( p + vec2( t * .11, t * .14 ), 1.05, 1.15, -.2 ) * .045 * smoothstep( 90., 15., L );
        #ifdef LY_MOUILLE
          if ( lyTemps.w > .02 && L < 45. ) a += lyRonds( p, t ).xy * .22 * lyTemps.w * smoothstep( 45., 12., L );
        #endif
        a *= cal; vec3 n = normalize( vec3( - a.x, 1., - a.y ) ); vec3 V = normalize( cameraPosition - vLyM ); float nv = dot( n, V ); if ( nv < .02 ) n = normalize( n + V * ( .02 - nv ) ); normal = normalize( ( viewMatrix * vec4( n, 0. ) ).xyz );
        roughnessFactor = .045 + .10 * smoothstep( 20., 260., L ) * cal + .05 * lyTemps.w; // les rides trop lointaines deviennent de la rugosité
        diffuseColor.rgb *= 1. + .5 * ( texture( lyBruit, ( p - eauC.xy * t ) * .013 ).g - .5 );
        // écume et feuilles retenues le long des quais, traînées d'écume dans le courant
        float y0 = vLyM.y + .3, bord = 0.; for ( int k = 0; k < 6; k ++ ) { float an = float( k ) * 1.0472; bord = max( bord, smoothstep( y0, y0 + 3., texture( lyVouteT, lyVouteUv( p + vec2( cos( an ), sin( an ) ) * 1.5 ) ).x ) ); } bord *= lyVouteP.w;
        vec2 e = p - eauC.xy * t * .8 + a * 3.; float gr = texture( lyBruit, e * .55 ).a, f = smoothstep( .90, 1., texture( lyBruit, vec2( e.x * .09, e.y * .013 ) ).g ) * smoothstep( .55, .95, gr ) * .16 + bord * smoothstep( .55, 1.05, gr * .5 + texture( lyBruit, e * .19 ).g * .6 ) * .42;
        f *= eauC.w * smoothstep( 160., 30., L ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .42, .44, .40 ), f ); roughnessFactor = mix( roughnessFactor, .6, f ); }`);
  };
  m.customProgramCacheKey = () => 'eau';
  ctx.mat.prepare(m, { sol: false, reflets: true, large: true, mouille: false });
  const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = false; o.name = m.name; (opts.scene || ctx.scene).add(o);
  return { mesh: o, materiau: m, dispose() { o.removeFromParent(); m.dispose(); if (!source.isBufferGeometry) g.dispose(); } };
}
