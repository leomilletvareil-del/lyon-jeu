// Tunnels et trémies : intérieur maillé dans les tuiles (tools/sol/souterrains.py), bouches percées dans le terrain, lumière du lieu clos quand la caméra y est.
import * as THREE from 'three';
import { hauteurTuile } from './decode_v2.js';
const MAX = 8;
export function creerTunnels(ctx, tuiles, TX0, TZ0, TUILE) {
  const A = Array.from({ length: MAX }, () => new THREE.Vector4()), B = Array.from({ length: MAX }, () => new THREE.Vector4()), u = { uTrA: { value: A }, uTrB: { value: B }, uTrP: { value: new Float32Array(MAX) }, uTrN: { value: 0 } };
  const TETE = `uniform vec4 uTrA[${MAX}], uTrB[${MAX}]; uniform float uTrP[${MAX}]; uniform int uTrN;`, TROU = `
    for ( int i = 0; i < ${MAX}; i ++ ) { if ( i >= uTrN ) break; vec2 d = vLyM.xz - uTrA[ i ].xy; float t = dot( d, uTrA[ i ].zw ); if ( t < - 4. || t > uTrB[ i ].w || abs( dot( d, vec2( - uTrA[ i ].w, uTrA[ i ].z ) ) ) > uTrB[ i ].x ) continue; float y = vLyM.y - uTrB[ i ].y - uTrP[ i ] * t; if ( y < uTrB[ i ].z && y > ( t < 0. ? .45 : - .6 ) ) discard; }`;
  /** fait respecter les bouches de tunnel à une matière du sol ; copie : garder l'original intact (matière commune à tout le jeu) */
  function perce(m, copie = false) {
    const c = copie ? m.clone() : m, f = m.onBeforeCompile, k = m.customProgramCacheKey; if (copie) { c.defines = { ...m.defines }; c.defaultAttributeValues = m.defaultAttributeValues; }
    c.onBeforeCompile = function (s, r) { f?.call(m, s, r); Object.assign(s.uniforms, u); if (!s.fragmentShader.includes('uTrA[')) { const i = s.fragmentShader.indexOf('void main() {'); s.fragmentShader = s.fragmentShader.slice(0, i) + TETE + '\n' + s.fragmentShader.slice(i).replace('void main() {', 'void main() {\n' + TROU); } };
    c.customProgramCacheKey = function () { return 'tr|' + k.call(m); }; return c;
  }
  // ---------- matière de l'intérieur : tout l'éclairage est déjà dans la couleur du sommet ; phares et coups de feu s'y ajoutent ----------
  const m = new THREE.MeshStandardMaterial({ name: 'tunnel', color: 0xffffff, roughness: 0.75, side: THREE.DoubleSide }); m.defaultAttributeValues = { ...m.defaultAttributeValues, aTy: [0] };
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aMat; attribute vec3 color; varying vec4 vTun; varying float vTy;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTun = vec4( uv, color.r * 1.26, 0. ); vTy = aMat;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTun; varying float vTy;').replace('#include <color_fragment>', `#include <color_fragment>
      int ty = int( vTy + .5 ); float ab = vTun.x, la = vTun.y, lum = vTun.z, g1 = texture( lyBruit, vLyM.xz * .043 + vLyM.y * .031 ).r, g2 = texture( lyBruit, vLyM.zx * .13 + vLyM.y * .09 ).g, g3 = texture( lyBruit, vLyM.xz * 1.9 ).b; vec3 al;
      if ( ty == 0 ) { float v = la - 16., ax = fwidth( v ) + .01, d = smoothstep( .075 + ax, .075 - ax, abs( v ) ) * step( fract( ab / 16. ), .25 ); al = mix( vec3( .066, .065, .064 ) * ( .62 + .42 * g1 + .38 * g3 ), vec3( .52, .51, .48 ), d * .85 ); }
      else if ( ty == 1 ) al = vec3( .26, .255, .245 ) * ( .7 + .55 * g1 );
      else if ( ty == 2 ) { float jx = abs( fract( ab / 2. ) - .5 ) * 2., jy = abs( fract( la / 1.1 ) - .5 ) * 2., f = max( fwidth( ab ), fwidth( la ) ) * 1.2 + .012; al = la < 1.02 ? vec3( .20, .205, .21 ) : vec3( .60, .585, .535 ); al *= 1. - .30 * max( smoothstep( 1. - f, 1., jx ), smoothstep( 1. - f, 1., jy ) ); al *= ( .62 + .55 * g1 ) * mix( .72, 1., smoothstep( 0., 2.2, la + g2 * .8 ) ); }
      else if ( ty == 3 ) al = vec3( .27, .26, .24 ) * ( .60 + .5 * g1 + .15 * g3 ) * ( .80 + .4 * g2 );
      else al = vec3( 1., .93, .80 );
      diffuseColor.rgb = al;`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += ty == 4 ? al * 5.5 : al * lum * .95;');
  };
  m.customProgramCacheKey = () => 'tunnel-2'; ctx.mat.prepare(m, { interieur: true });
  // ---------- lecture ----------
  const tuileA = (x, z) => tuiles.get(Math.floor((x - TX0) / TUILE) + '_' + Math.floor((z - TZ0) / TUILE)), dansBouche = (t, x, z, y) => { for (const q of t.tr || []) { const dx = x - q[0], dz = z - q[1], a = dx * q[2] + dz * q[3]; if (a > -4 && a < q[7] && Math.abs(dz * q[2] - dx * q[3]) < q[4] && y < q[5] + (q[8] || 0) * a + q[6]) return true; } return false; };
  /** sol du tunnel sous (x, z), à moins de `pas` au-dessus de y ; null s'il n'y en a pas */
  function sol(x, z, y, pas = 0.55) { const t = tuileA(x, z); if (!t?.piedT) return null; const h = hauteurTuile(t.piedT, x - Math.floor((x - TX0) / TUILE) * TUILE - TX0, z - Math.floor((z - TZ0) / TUILE) * TUILE - TZ0, y + pas); return h === h && h > y - 8 ? h : null; }
  /** devant une bouche, le relief remonte trop tôt vers le dessus : niveau de la chaussée à la place (null ailleurs) */
  const devant = (x, z, y) => { const t = tuileA(x, z); for (const q of t?.tr || []) { const dx = x - q[0], dz = z - q[1], a = dx * q[2] + dz * q[3], h = q[5] + (q[8] || 0) * a; if (a > -4 && a <= 0 && Math.abs(dz * q[2] - dx * q[3]) < q[4] && y < h + q[6] && y > h - 2) return h; } return null; };
  let dedans = false, horloge = 0; const murs = new Map(), ecoute = [];
  /** parois d'une tuile qui arrive (l : 6 nombres par paroi, repère de la tuile) ou qui repart (null) */
  function range(k, l, x0, z0) { if (l?.length) { const q = new Float64Array(l); for (let i = 0; i < q.length; i += 6) { q[i] += x0; q[i + 1] += z0; q[i + 2] += x0; q[i + 3] += z0; } if (murs.has(k)) for (const e of ecoute) e[1](k); murs.set(k, q); for (const e of ecoute) e[0](k, q); } else if (murs.delete(k)) for (const e of ecoute) e[1](k); }
  return {
    materiau: m, perce, sol, devant, murs, range, /** ajoute(cle, liste) et retire(cle) : appelés pour les parois déjà là, puis à chaque changement */ suit(ajoute, retire) { ecoute.push([ajoute, retire]); for (const [k, q] of murs) ajoute(k, q); }, dansBouche: (x, z, y) => { const t = tuileA(x, z); return t ? dansBouche(t, x, z, y) : false; }, get dedans() { return dedans; },
    /** les bouches les plus proches de la caméra */
    choisit(x, z) { const L = []; for (const t of tuiles.values()) if (t.tr) for (const q of t.tr) L.push([Math.hypot(q[0] - x, q[1] - z), q]); L.sort((a, b) => a[0] - b[0]); const n = Math.min(MAX, L.length); for (let i = 0; i < n; i++) { const q = L[i][1]; A[i].set(q[0], q[1], q[2], q[3]); B[i].set(q[4] - 0.02, q[5], q[6], q[7]); u.uTrP.value[i] = q[8] || 0; } u.uTrN.value = n; },
    maj(dt, camera) {
      if ((horloge -= dt) > 0) return; horloge = 0.25; const p = camera.position, W = ctx.monde, f = sol(p.x, p.z, p.y, 0), oui = f !== null && p.y - f < 7 && (W.solAt ? W.solAt(p.x, p.z) : 0) > p.y + 0.8;
      if (oui && !W.salle) { ctx.R?.interieur?.(true, { boite: [p.x - 48, f - 1.6, p.z - 48, p.x + 48, f + 5.6, p.z + 48], couleur: 0xffe2bd, lumiere: 0.32, jour: 0, expo: 1.1, duree: 0.7 }); dedans = true; } else if (dedans && !oui) { dedans = false; if (!W.salle) ctx.R?.interieur?.(false, { duree: 0.7 }); }
    },
    dispose() { m.dispose(); },
  };
}
