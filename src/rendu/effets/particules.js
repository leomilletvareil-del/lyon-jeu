// Un seul système de particules : des panneaux (fumée, feu, eau, sang, étincelles…) en un appel de dessin, des petits solides (éclats, douilles, feuilles) en un autre.
// Le processeur fait avancer quelques milliers de points ; l'éclairage (soleil et son ombre, ciel, lampes, éclairs) se fait dans le shader, d'après des planches éclairées de six côtés.
import * as THREE from 'three';
import { COMMUN, OMBRE_SOMMET, VOUTE, LAMPES, SIMPLE } from '../glsl.js';
import { RECETTES, IMPACTS, matiereDe } from './recettes.js';
const S = 34, F = 20; // champs par particule, flottants envoyés à la carte
const X = 0, Y = 1, Z = 2, VX = 3, VY = 4, VZ = 5, AGE = 6, VIE = 7, T0 = 8, T1 = 9, ROT = 10, VR = 11, CR = 12, CG = 13, CB = 14, AL = 15, REC = 16, GR = 17, SOL = 18, IMG = 19, AX = 20, AY = 21, AZ = 22, TSOL = 23, EM = 24, COU = 25, COL = 26, LIG = 27, NIM = 28, POSE = 29, SEM = 30;
const al = (a, b) => a + (b - a) * Math.random(), g0 = 9.81;
export function creerParticules(R, U, niveau, pl, prof) {
  const NP = { haute: 3600, moyenne: 1700, legere: 600 }[niveau] || 1700, NS = { haute: 480, moyenne: 240, legere: 80 }[niveau] || 240, QUANTITE = { haute: 1, moyenne: .7, legere: .4 }[niveau] || .7, apres = niveau !== 'legere';
  const P = new Float32Array(NP * S), recs = [], idx = new Map(), sources = new Set(); let n = 0, t = 0, perdu = 0;
  const api = { recettes: { ...RECETTES }, planches: pl, stats: { panneaux: 0, solides: 0 }, sol: null, mur: null, decalques: null, NP, NS };
  const inconnu = new Set(), rec = (nom) => { if (typeof nom === 'object') return nom; let r = api.recettes[nom]; if (!r) { if (!inconnu.has(nom)) { inconnu.add(nom); console.warn('[particules] recette inconnue :', nom); } r = api.recettes[String(nom).split('_')[0]] || api.recettes.poussiere; } return r; };
  const rang = (r) => { let i = idx.get(r); if (i === undefined) { i = recs.length; recs.push(r); idx.set(r, i); } return i; };
  const hSol = (x, z, y) => { try { return api.sol ? api.sol(x, z, y) : 0; } catch { return -1e3; } };
  // ---------- panneaux : géométrie et matière
  const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const D = new Float32Array(NP * F), ib = new THREE.InstancedInterleavedBuffer(D, F, 1); ib.setUsage(THREE.DynamicDrawUsage); ['iA', 'iB', 'iC', 'iD', 'iE'].forEach((k, i) => geo.setAttribute(k, new THREE.InterleavedBufferAttribute(ib, 4, i * 4))); geo.instanceCount = 0;
  const defs = R.mat.prepare.defs.filter((d) => !/LY_ECRAN|LY_MOUILLE/.test(d)).join('\n') + '\n';
  const m = new THREE.ShaderMaterial({ name: 'particules', transparent: true, depthWrite: false, depthTest: !apres, toneMapped: niveau === 'legere', blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...U, plA: pl.A, plB: pl.B, ...prof },
    vertexShader: defs + COMMUN + OMBRE_SOMMET + VOUTE + LAMPES + SIMPLE + /* glsl */`
attribute vec4 iA, iB, iC, iD, iE; // lieu et demi-taille ; axe et angle ; couleur et opacité ; couche, colonnes, lignes, image ; allongement, genre, fondu, émission (signe : miroir)
varying vec2 vQ; varying float vS; flat varying vec4 vIm, vCo, vEm; flat varying vec3 vL, vA0, vA1, vH, vLa, vLd; flat varying vec4 vAir;
void main() {
  vec3 c = iA.xyz, V = cameraPosition - c; float d = max( length( V ), 1e-3 ); V /= d; vec3 cu = vec3( viewMatrix[ 0 ].y, viewMatrix[ 1 ].y, viewMatrix[ 2 ].y ), D, H; float s = iA.w, lg = s; vec2 q = position.xy;
  float genre = floor( iE.y ), add = fract( iE.y ) * 1.0101;
  if ( genre > .5 && genre < 1.5 || genre > 2.5 ) { vec3 a = iB.xyz - V * dot( iB.xyz, V ); float l = length( a ); if ( l < 1e-4 ) { a = cu - V * dot( cu, V ); l = 0.; } H = normalize( a ); D = cross( H, V ); lg = s * ( 1. + ( genre > 2.5 ? iE.x * l : 0. ) ) + ( genre < 1.5 ? iE.x * l : 0. ); if ( genre > 2.5 ) c += normalize( iB.xyz ) * lg; }
  else { float co = cos( iB.w ), si = sin( iB.w ); if ( genre > 1.5 ) { D = vec3( co, 0., si ); H = vec3( si, 0., - co ); } else { D = normalize( cross( cu, V ) ); H = cross( V, D ); vec3 e = D * co + H * si; H = H * co - D * si; D = e; } }
  float mini = d * .0011; if ( s < mini ) { vCo = vec4( iC.rgb, iC.a * s / mini ); s = mini; lg = max( lg, mini ); } else vCo = iC;
  vec3 w = c + D * q.x * s + H * q.y * lg; vLyM = w; vQ = q; if ( iE.w < 0. ) vQ.x = - vQ.x; vIm = iD; vEm = vec4( abs( iE.w ) * ( .22 + .78 * lyJourC ), add, iE.z, d );
  // lumière, dans le repère du panneau (droite, haut, vers l'oeil)
  vec3 z = cross( D, H ); if ( dot( z, V ) < 0. ) z = - z; float mir = iE.w < 0. ? -1. : 1.;
  #define REP( v ) vec3( dot( v, D ) * mir, dot( v, H ), dot( v, z ) )
  vL = REP( lySoleilDir ); vS = lyOmbreSommet( w ); vec3 v0 = lyVoute( c, vec3( 0., 1., 0. ), vec3( 0., 1., 0. ), 1. ); float de = lyInt( c ), ci = v0.x * ( 1. - de ); vS *= 1. - de;
  vec3 haut = lyCielC * ci * .3183 + mix( lyRebond * ( 1. - v0.x ), lyDedans.rgb, de ), bas = lySolC * ci * .3183 + mix( lyRebond * ( 1. - v0.x ), lyDedans.rgb * .8, de ); vA0 = ( haut + bas ) * .5; vA1 = ( haut - bas ) * .5; vH = REP( vec3( 0., 1., 0. ) );
  // lampes et éclairs : réunis en une seule source moyenne
  vLa = vec3( 0. ); vec3 dir = vec3( 0. ); int G = int( lyGrille.w ); if ( G > 0 ) { ivec2 cs = ivec2( floor( ( c.xz - lyGrille.xy ) * lyGrille.z ) ); if ( cs.x >= 0 && cs.y >= 0 && cs.x < G && cs.y < G ) { int k0 = ( cs.y * G + cs.x ) * 2; for ( int k = 0; k < LY_LAMPES; k ++ ) { vec4 bl = lyLit( k0 + k / 4 ); int id = int( bl[ k & 3 ] ); if ( id < 0 ) break; vec4 a = lyLit( id ), b = lyLit( id + 1 ), e = lyLit( id + 2 ); vec3 l = a.xyz - c; float d2 = dot( l, l ), r = d2 * a.w; if ( r >= 1. ) continue; l *= inversesqrt( max( d2, 1e-4 ) ); float f = 1. - r * r, sp = clamp( ( dot( - l, e.xyz ) - e.w ) * b.w, 0., 1. ); f *= f * sp * sp / ( d2 + min( 14., .03 / a.w ) + s * s ); vLa += b.rgb * f; dir += l * f * dot( b.rgb, vec3( .3, .6, .1 ) ); } } }
  for ( int k = 0; k < LY_ECLAIRS; k ++ ) { if ( k >= lyEclN ) break; vec4 a = lyEclA[ k ]; vec3 l = a.xyz - c; float d2 = dot( l, l ), r = d2 * a.w; if ( r >= 1. ) continue; l *= inversesqrt( max( d2, 1e-4 ) ); float f = 1. - r * r, sp = clamp( ( dot( - l, lyEclC[ k ].xyz ) - lyEclC[ k ].w ) * lyEclB[ k ].w, 0., 1. ); f *= f * sp * sp / ( d2 + .3 + s * s ); vLa += lyEclB[ k ].rgb * f; dir += l * f * dot( lyEclB[ k ].rgb, vec3( .3, .6, .1 ) ); }
  vLa *= .3183; float lt = dot( vLa, vec3( .3, .6, .1 ) ) * 3.1416; vLd = REP( dir ) / max( lt, 1e-5 );
  vAir = lyAir( cameraPosition, c ); gl_Position = projectionMatrix * viewMatrix * vec4( w, 1. );
}`,
    fragmentShader: /* glsl */`
precision highp sampler2DArray; uniform sampler2DArray plA, plB; uniform vec3 lySoleilC; ${apres ? 'uniform highp sampler2D tProf; uniform vec4 prof; uniform vec2 taille;' : ''}
varying vec2 vQ; varying float vS; flat varying vec4 vIm, vCo, vEm; flat varying vec3 vL, vA0, vA1, vH, vLa, vLd; flat varying vec4 vAir; 
vec2 cel( float i, vec2 q ) { return ( vec2( mod( i, vIm.y ), vIm.z - 1. - floor( i / vIm.y ) ) + q ) / vIm.yz; }
void main() {
  vec2 q = clamp( vQ * .5 + .5, .004, .996 ); float i0 = floor( vIm.w ), f = vIm.w - i0; float N = vIm.y * vIm.z - 1.; vec3 u0 = vec3( cel( i0, q ), vIm.x ), u1 = vec3( cel( min( i0 + 1., N ), q ), vIm.x );
  vec4 a = texture( plA, u0 ), b = texture( plB, u0 ); if ( f > .02 ) { a = mix( a, texture( plA, u1 ), f ); b = mix( b, texture( plB, u1 ), f ); }
  float o = a.a * vCo.a, z = 1. / gl_FragCoord.w; if ( o < .003 ) discard;
  ${apres ? 'float zs = prof.x / ( texture2D( tProf, gl_FragCoord.xy / taille ).x * prof.z + prof.y ); o *= clamp( ( zs - z ) / max( vEm.z, .004 ), 0., 1. );' : ''}
  o *= smoothstep( .10, .10 + min( vEm.z * 1.6, .9 ), z ); if ( o < .002 ) discard;
  vec3 p = a.rgb, n = b.rgb; float moy = dot( p + n, vec3( .16667 ) );
  #define SIX( l ) ( dot( l * l, vec3( l.x > 0. ? p.r : n.r, l.y > 0. ? p.g : n.g, l.z > 0. ? n.b : p.b ) ) )
  vec3 e = lySoleilC * .3183 * vS * SIX( vL ) * 1.25 + vA0 * moy * 1.5 + vA1 * ( vH.x * ( p.r - n.r ) + vH.y * ( p.g - n.g ) + vH.z * ( n.b - p.b ) ) * .8 + vLa * ( moy * max( 1. - length( vLd ), 0. ) + SIX( vLd ) );
  vec3 c = vCo.rgb * e; float T = b.a, add = floor( vEm.y * 100. ) * .01;
  vec3 feu = vec3( pow( T, 2.2 ), pow( T, 3.6 ) * .62, pow( T, 6. ) * .26 ) * vEm.x; // rouge sombre, orange, jaune, blanc jaune : l'éclat monte bien plus vite que la chaleur
  vec3 r = c * o * ( 1. - add ) + feu * o; float voile = o * ( 1. - add ); r = r * ( 1. - vAir.a ) + vAir.rgb * vAir.a * voile;
  // en qualité légère l'image n'est pas étalonnée après coup : la courbe s'applique ici, avant de multiplier par l'opacité (sinon les fumées brûlent en blanc)
  gl_FragColor = vec4( min( ${niveau === 'legere' ? 'r / max( o, 1e-4 )' : 'r'}, vec3( 60. ) ), voile );
  ${niveau === 'legere' ? '#include <tonemapping_fragment>\n#include <colorspace_fragment>\n  gl_FragColor.rgb *= o;' : ''}
}` });
  const panneaux = new THREE.Mesh(geo, m); panneaux.frustumCulled = false; panneaux.name = 'particules'; panneaux.renderOrder = 100; panneaux.visible = false; panneaux.layers.set(apres ? 0 : 1); (apres ? R.apres : R.scene).add(panneaux);

  // ---------- solides : quatre formes dans une même géométrie, choisies par exemplaire
  const FORMES = ['caillou', 'echarde', 'tesson', 'douille', 'feuille', 'papier'], sg = new THREE.InstancedBufferGeometry(), pp = [], pn = [], pf = [], pi = [];
  { const ajoute = (g, k) => { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); const a = g.attributes.position, b = g.attributes.normal, o = pp.length / 3; for (let i = 0; i < a.count; i++) { pp.push(a.getX(i), a.getY(i), a.getZ(i)); pn.push(b.getX(i), b.getY(i), b.getZ(i)); pf.push(k); pi.push(o + i); } };
    const tord = (g, k, sx, sy, sz, gr) => { const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), h = Math.sin(x * 12.9 * gr + y * 78.2 + z * 37.7) * 43758.5; const q = 1 - k + 2 * k * (h - Math.floor(h)); a.setXYZ(i, x * sx * q, y * sy * q, z * sz * q); } return g; };
    ajoute(tord(new THREE.IcosahedronGeometry(1, 0), .35, 1, .72, .86, 1), 0); ajoute(tord(new THREE.TetrahedronGeometry(1, 0), .25, .22, 1.7, .16, 2), 1); { const g = new THREE.ConeGeometry(1, .16, 3, 1); g.rotateX(Math.PI / 2); ajoute(tord(g, .3, 1, .8, 1, 3), 2); }
    { const g = new THREE.CylinderGeometry(.42, .42, 2, 9, 1); ajoute(g, 3); const h = new THREE.CylinderGeometry(.48, .48, .12, 9, 1).translate(0, -.95, 0); ajoute(h, 3); }
    { const L = [[0, -1], [.32, -.55], [.62, -.1], [.44, .3], [.22, .62], [0, 1], [-.22, .62], [-.44, .3], [-.62, -.1], [-.32, -.55]], P = [], I = []; P.push(0, .06, 0); for (const [x, y] of L) P.push(x, Math.abs(x) * .28 - .03 + y * y * .10, y); for (let i = 0; i < L.length; i++) { const a = 1 + i, b = 1 + (i + 1) % L.length; I.push(0, a, b, 0, b, a); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); ajoute(g, 4); }
    { const P = [], I = [], m = 3; for (let j = 0; j <= m; j++) for (let i = 0; i <= 1; i++) { const v = j / m * 2 - 1; P.push((i * 2 - 1) * .7, .10 * Math.cos(v * 2.6), v); } for (let j = 0; j < m; j++) { const a = j * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3, a, a + 1, a + 2, a + 1, a + 3, a + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); ajoute(g, 5); }
    sg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); sg.setAttribute('normal', new THREE.Float32BufferAttribute(pn, 3)); sg.setAttribute('aForme', new THREE.Float32BufferAttribute(pf, 1)); }
  const SD = new Float32Array(NS * 16), sb = new THREE.InstancedInterleavedBuffer(SD, 16, 1); sb.setUsage(THREE.DynamicDrawUsage); ['sA', 'sQ', 'sC', 'sD'].forEach((k, i) => sg.setAttribute(k, new THREE.InterleavedBufferAttribute(sb, 4, i * 4))); sg.instanceCount = 0;
  const ms = new THREE.MeshStandardMaterial({ name: 'eclats', color: 0xffffff, roughness: 1, metalness: 1 }); ms.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aForme; attribute vec4 sA, sQ, sC, sD; varying vec4 vSo; varying float vMe; vec3 lyTourne( vec3 v ) { return v + 2. * cross( sQ.xyz, cross( sQ.xyz, v ) + sQ.w * v ); }').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = lyTourne( normal );').replace('#include <begin_vertex>', 'vec3 transformed = abs( aForme - sC.w ) < .5 ? sA.xyz + lyTourne( position * sA.w ) : vec3( 0., -1e4, 0. ); vSo = vec4( sC.rgb, sD.x ); vMe = sD.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vSo; varying float vMe;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vSo.rgb;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSo.a;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMe;'); }; ms.customProgramCacheKey = () => 'ly-eclats'; R.mat.prepare(ms);
  const eclats = new THREE.Mesh(sg, ms); eclats.frustumCulled = false; eclats.name = 'eclats'; eclats.receiveShadow = true; eclats.castShadow = false; eclats.visible = false; R.scene.add(eclats);
  const Q = 24, E = new Float32Array(NS * Q); let ne = 0, sale = true; // x y z vx vy vz age vie taille r g b forme rug metal qx qy qz qw wx wy wz sol recette

  // ---------- émission
  const N = [0, 1, 0], T = [1, 0, 0], B = [0, 0, 1], repere = (o) => { let x = o.nx ?? 0, y = o.ny ?? (o.nx === undefined && o.nz === undefined ? 1 : 0), z = o.nz ?? 0; const l = Math.hypot(x, y, z) || 1; N[0] = x /= l; N[1] = y /= l; N[2] = z /= l; const a = Math.abs(y) > .9 ? [1, 0, 0] : [0, 1, 0]; T[0] = a[1] * z - a[2] * y; T[1] = a[2] * x - a[0] * z; T[2] = a[0] * y - a[1] * x; const k = Math.hypot(...T) || 1; T[0] /= k; T[1] /= k; T[2] /= k; B[0] = y * T[2] - z * T[1]; B[1] = z * T[0] - x * T[2]; B[2] = x * T[1] - y * T[0]; };
  const dir = [0, 0, 0], tire = (cone, plat) => { const ph = Math.random() * 6.2832, a = cone * Math.sqrt(Math.random()), sa = plat ? 1 : Math.sin(a), ca = plat ? .12 + .2 * Math.random() : Math.cos(a), c = Math.cos(ph) * sa, s = Math.sin(ph) * sa; for (let i = 0; i < 3; i++) dir[i] = N[i] * ca + T[i] * c + B[i] * s; };
  const coul = new THREE.Color(), teinte = [0, 0, 0], couleurDe = (r, o) => { const c = o.couleur; teinte[0] = r.couleur[0]; teinte[1] = r.couleur[1]; teinte[2] = r.couleur[2]; if (c !== undefined && c !== null) { if (Array.isArray(c)) { teinte[0] = c[0]; teinte[1] = c[1]; teinte[2] = c[2]; } else { coul.set(c); teinte[0] = coul.r; teinte[1] = coul.g; teinte[2] = coul.b; } } };
  const cam = R.camera.position, combien = (r, o) => { const d = Math.hypot(o.x - cam.x, o.y - cam.y, o.z - cam.z), loin = r.solide ? 90 : 420; if (d > loin) return 0; const q = Math.min(r.n * (o.n ?? 1), r.max ?? 90) * QUANTITE * (d > loin * .35 ? .5 : 1), k = Math.floor(q); return k + (Math.random() < q - k ? 1 : 0); };
  api.emet = (nom, o) => {
    const r = rec(nom); let q = combien(r, o); if (!q) return 0; repere(o); couleurDe(r, o); if (r.solide) return solides(r, o, q);
    const ri = rang(r), f = o.force ?? 1, ta = o.taille ?? 1, du = o.duree ?? 1, et = (r.etale ?? 0) * (o.etale ?? 1), sol = o.sol ?? (r.sol ? hSol(o.x, o.z, o.y + .5) : -1e4); let couche, cols, lignes, im0 = 0, nim = 1; const p = r.planche ? pl.planches[r.planche] || pl.planches.fumee : null; if (p) { couche = p.couche; cols = p.cols; lignes = p.lignes; nim = p.images; } let faits = 0;
    for (; q > 0; q--) {
      if (n >= NP) { perdu++; break; } if (!p) { const s = Array.isArray(r.sprite) ? r.sprite[(Math.random() * r.sprite.length) | 0] : r.sprite, v = pl.vignettes[s], g = pl.planches.divers; couche = g.couche; cols = g.cols; lignes = g.lignes; im0 = v ?? 0; }
      const i = n++ * S, v = al(r.vitesse[0], r.vitesse[1]) * f; tire(r.cone ?? .5, r.plat); const e = et * Math.cbrt(Math.random()), a = Math.random() * 6.2832, u = Math.random() * 2 - 1, w = Math.sqrt(1 - u * u) * e;
      P[i + X] = o.x + Math.cos(a) * w + N[0] * .01; P[i + Y] = o.y + u * e * (r.plat ? .1 : 1) + N[1] * .01; P[i + Z] = o.z + Math.sin(a) * w + N[2] * .01; P[i + VX] = dir[0] * v + (o.vx || 0); P[i + VY] = dir[1] * v + (o.vy || 0); P[i + VZ] = dir[2] * v + (o.vz || 0);
      P[i + AGE] = 0; P[i + VIE] = al(r.vie[0], r.vie[1]) * du; P[i + T0] = al(r.taille0[0], r.taille0[1]) * ta; P[i + T1] = al(r.taille1[0], r.taille1[1]) * ta; P[i + ROT] = r.axe === 1 || r.axe === 3 ? 0 : Math.random() * 6.2832; P[i + VR] = (Math.random() * 2 - 1) * (r.vrot || 0); const va = .92 + .16 * Math.random(); P[i + CR] = teinte[0] * va; P[i + CG] = teinte[1] * va; P[i + CB] = teinte[2] * va; P[i + AL] = (r.alpha ?? 1) * (o.opacite ?? 1); P[i + REC] = ri; P[i + GR] = Math.random() * 1e3; P[i + SOL] = sol; P[i + IMG] = im0; P[i + AX] = N[0]; P[i + AY] = N[1]; P[i + AZ] = N[2]; P[i + TSOL] = .2 + Math.random() * .3; P[i + EM] = (o.emission ?? 1); P[i + COU] = couche; P[i + COL] = cols; P[i + LIG] = lignes; P[i + NIM] = nim; P[i + POSE] = 0; P[i + SEM] = Math.random(); faits++;
    }
    return faits;
  };
  const solides = (r, o, q) => {
    const f = o.force ?? 1, sol = o.sol ?? hSol(o.x, o.z, o.y + .5), k = FORMES.indexOf(r.solide); let faits = 0;
    for (; q > 0; q--) { if (ne >= NS) { let v = 0, m = -1; for (let j = 0; j < 12; j++) { const a = (Math.random() * NS) | 0, g = E[a * Q + 6] / E[a * Q + 7]; if (g > m) { m = g; v = a; } } E.copyWithin(v * Q, (ne - 1) * Q, ne * Q); ne--; }
      const i = ne++ * Q, v = al(r.vitesse[0], r.vitesse[1]) * f; tire(r.cone ?? .8); const e = (r.etale || 0) * (o.etale ?? 1); E[i] = o.x + (Math.random() * 2 - 1) * e + N[0] * .02; E[i + 1] = o.y + (Math.random() * 2 - 1) * e + N[1] * .02; E[i + 2] = o.z + (Math.random() * 2 - 1) * e + N[2] * .02; E[i + 3] = dir[0] * v + (o.vx || 0); E[i + 4] = dir[1] * v + (o.vy || 0); E[i + 5] = dir[2] * v + (o.vz || 0); E[i + 6] = 0; E[i + 7] = al(r.vie[0], r.vie[1]) * (o.duree ?? 1);
      const c = Math.random(); E[i + 8] = (r.taille0[0] + (r.taille0[1] - r.taille0[0]) * c * c) * (o.taille ?? 1); let cr = teinte[0], cg = teinte[1], cb = teinte[2]; const w = r.varie || .25; if (w > 5) { coul.setHSL(Math.random(), .85, .5); cr = coul.r; cg = coul.g; cb = coul.b; } else { const a = 1 + (Math.random() * 2 - 1) * w; cr *= a * (1 + w * .5 * (Math.random() - .3)); cg *= a; cb *= a; } E[i + 9] = cr; E[i + 10] = cg; E[i + 11] = cb; E[i + 12] = k; E[i + 13] = r.rug; E[i + 14] = r.metal;
      if (k === 3 && o.nx !== undefined) { const h = Math.SQRT1_2; E[i + 15] = N[2] * h; E[i + 16] = 0; E[i + 17] = -N[0] * h; E[i + 18] = h; } else { let a = Math.random() - .5, b = Math.random() - .5, g = Math.random() - .5, d = Math.random() - .5; const l = Math.hypot(a, b, g, d) || 1; E[i + 15] = a / l; E[i + 16] = b / l; E[i + 17] = g / l; E[i + 18] = d / l; } const to = r.tourne ?? 14; for (let j = 0; j < 3; j++) E[i + 19 + j] = (Math.random() * 2 - 1) * to; E[i + 22] = sol; E[i + 23] = rang(r); faits++; }
    sale = true; return faits;
  };
  /** source continue : { x, y, z, …, debit (bouffées par seconde), duree } ; rend l'objet, à déplacer, régler, arrêter */
  api.source = (nom, o) => { const s = { duree: Infinity, debit: 10, ...o, nom, age: 0, reste: Math.random(), arrete() { sources.delete(s); }, get active() { return sources.has(s); } }; if (o.duree === undefined) s.duree = Infinity; s.vie = o.vie; sources.add(s); return s; };
  api.impact = (matiere, o) => { const l = IMPACTS[matiereDe(matiere)], f = o.force ?? 1; let k = 0; for (const [nom, q, v] of l) k += api.emet(nom, { ...o, n: (o.n ?? 1) * q * (.6 + .4 * f), force: v * (.7 + .3 * f), taille: (o.taille ?? 1) * (.75 + .25 * f) }); return k; };
  api.recette = (nom, champs) => (api.recettes[nom] = { ...(api.recettes[nom] || api.recettes[champs.base] || RECETTES.fumee), ...champs }); api.planche = (nom, o) => pl.pose(nom, o); api.vide = () => { n = ne = 0; sources.clear(); retards.length = 0; sale = true; };

  // ---------- une image
  const ordre = new Uint16Array(NP), cles = new Uint8Array(NP), cpt = new Uint32Array(257), fw = new THREE.Vector3();
  const retards = []; /** f() dans s secondes, à l'heure des effets (juste même quand la partie avance sans dessiner) */ api.plusTard = (s, f) => { retards.push({ t: t + s, f }); };
  const semis = { x: 0, y: 0, z: 0, n: 1, taille: 1, sol: -1e4 }, avance = (dt) => {
    t += dt; for (let i = retards.length - 1; i >= 0; i--) if (retards[i].t <= t) retards.splice(i, 1)[0].f(); const V = R.vent, wx = V.x, wz = V.z;
    for (const s of sources) { s.age += dt; if (s.age > s.duree) { sources.delete(s); continue; } s.reste += dt * s.debit; let k = Math.floor(s.reste); s.reste -= k; if (k > 6) k = 6; if (k > 0) { const r = rec(s.nom), d = { ...s, duree: s.vie, n: k * (s.n ?? 1) / r.n }; api.emet(r, d); } }
    for (let j = 0; j < n; j++) {
      const i = j * S, r = recs[P[i + REC]]; P[i + AGE] += dt; const k = P[i + AGE] / P[i + VIE]; if (k >= 1) { n--; if (j < n) { P.copyWithin(i, n * S, n * S + S); j--; } continue; } if (P[i + POSE] > 0) continue;
      const fr = r.frein ? Math.exp(-r.frein * dt) : 1, ve = r.vent || 0, ax = wx * ve, az = wz * ve; let vx = ax + (P[i + VX] - ax) * fr, vy = P[i + VY] * fr, vz = az + (P[i + VZ] - az) * fr; vy += ((r.monte || 0) * (1 - k * .7) - (r.gravite || 0) * g0) * dt;
      if (r.turb) { const g = P[i + GR], a = t * 1.7 + g; vx += r.turb * Math.sin(a + P[i + Y] * 1.9) * dt; vz += r.turb * Math.cos(a * 1.13 + P[i + X] * 1.7) * dt; vy += r.turb * .5 * Math.sin(a * .83 + P[i + Z] * 2.1) * dt; }
      let x = P[i + X] + vx * dt, y = P[i + Y] + vy * dt, z = P[i + Z] + vz * dt;
      if (r.sol) { if ((P[i + TSOL] -= dt) < 0) { P[i + TSOL] = .35; P[i + SOL] = hSol(x, z, y + .4); } const s = P[i + SOL], ta = P[i + T0] + (P[i + T1] - P[i + T0]) * k, mi = r.sol === 1 ? ta * .42 : ta * .4; if (y < s + mi) { if (r.sol === 1) { y = s + mi; if (vy < 0) { const e = -vy; vy *= -.05; const h = Math.hypot(vx, vz) || 1; vx += vx / h * e * .4; vz += vz / h * e * .4; } } else if (r.sol === 3) { y = s + mi; vy = -vy * (r.rebond || .4); vx *= .7; vz *= .7; if (vy < .5) { P[i + AGE] = P[i + VIE]; } } else { if (r.trace && api.decalques && Math.random() < r.trace[1]) api.decalques.pose({ x, y: s, z, nx: 0, ny: 1, nz: 0, type: r.trace[0], taille: .05 + Math.random() * .16, opacite: .9, duree: 60 }); P[i + AGE] = P[i + VIE]; } } }
      P[i + X] = x; P[i + Y] = y; P[i + Z] = z; P[i + VX] = vx; P[i + VY] = vy; P[i + VZ] = vz;
      if (r.seme && (P[i + SEM] += dt * r.seme[1] * QUANTITE) >= 1 && k < .85) { let q = Math.floor(P[i + SEM]); P[i + SEM] -= q; if (q > 3) q = 3; const e = api.recettes[r.seme[0]]; for (let a = 0; a < q; a++) { const u = a / q; semis.x = x - vx * dt * u; semis.y = y - vy * dt * u; semis.z = z - vz * dt * u; semis.n = 1.001 / (e.n * QUANTITE); semis.taille = P[i + T0] / r.taille0[1]; api.emet(e, semis); } } // un brandon laisse un sillage
      P[i + ROT] += P[i + VR] * dt * (1 - k * .6);
    }
    // solides
    let bouge = false; for (let j = 0; j < ne; j++) {
      const i = j * Q; E[i + 6] += dt; if (E[i + 6] >= E[i + 7]) { ne--; if (j < ne) { E.copyWithin(i, ne * Q, ne * Q + Q); j--; } sale = true; continue; } if (E[i + 7] - E[i + 6] < 1) bouge = true; const r = recs[E[i + 23]]; let vx = E[i + 3], vy = E[i + 4], vz = E[i + 5]; if (vx === 0 && vy === 0 && vz === 0) continue; bouge = true;
      vy -= (r.gravite ?? 1) * g0 * dt; if (r.frein) { const f = Math.exp(-r.frein * dt), ax = wx * (r.vent || 0), az = wz * (r.vent || 0); vx = ax + (vx - ax) * f; vz = az + (vz - az) * f; vy *= f; } if (r.flotte) { const g = E[i + 8] * 9e3 + j, a = t * 3.1 + g; vx += Math.sin(a) * 2.6 * r.flotte * dt; vz += Math.cos(a * .9 + g) * 2.6 * r.flotte * dt; vy += Math.sin(a * 2) * 1.2 * dt; }
      const x0 = E[i], z0 = E[i + 2]; let x = x0 + vx * dt, y = E[i + 1] + vy * dt, z = z0 + vz * dt; if (api.mur && !r.flotte && vx * vx + vz * vz > 1.5) { const h = api.mur(x0, z0, x + vx * dt * .5, z + vz * dt * .5, y); if (h) { const q = -(1 + r.rebond) * (vx * h.nx + vz * h.nz); if (q > 0) { vx += q * h.nx; vz += q * h.nz; } x = x0; z = z0; } }
      if ((j + (t * 30 | 0)) % 6 === 0) E[i + 22] = hSol(x, z, y + .3); const s = E[i + 22] + E[i + 8] * (E[i + 12] === 3 ? .42 : E[i + 12] > 3 ? .08 : .3); let w = 1; if (y <= s) { y = s; const c = -vy; vy = c * r.rebond; vx *= .62; vz *= .62; w = .55; if (vy < .35) { vy = 0; w = .2; if (vx * vx + vz * vz < .05 || r.flotte) { vx = vy = vz = 0; couche(i); } } else if (c > 1.2) api.quandTombe?.(E[i + 12], x, y, z, c); for (let a = 19; a < 22; a++) E[i + a] = (E[i + a] + (Math.random() - .5) * 8 * Math.min(c, 1)) * w; }
      E[i] = x; E[i + 1] = y; E[i + 2] = z; E[i + 3] = vx; E[i + 4] = vy; E[i + 5] = vz; if (vx || vy || vz) { const a = E[i + 19] * dt * .5, b = E[i + 20] * dt * .5, c = E[i + 21] * dt * .5; let qx = E[i + 15], qy = E[i + 16], qz = E[i + 17], qw = E[i + 18]; const nx = qx + a * qw + b * qz - c * qy, ny = qy + b * qw + c * qx - a * qz, nz = qz + c * qw + a * qy - b * qx, nw = qw - a * qx - b * qy - c * qz, l = 1 / Math.hypot(nx, ny, nz, nw); E[i + 15] = nx * l; E[i + 16] = ny * l; E[i + 17] = nz * l; E[i + 18] = nw * l; }
    }
    if (bouge) sale = true;
  };
  /** au repos : une douille se couche, une feuille se pose à plat */
  const couche = (i) => { const k = E[i + 12], a = Math.random() * 6.2832, c = Math.cos(a / 2), s = Math.sin(a / 2); if (k === 3) { const h = Math.SQRT1_2; E[i + 15] = h * c; E[i + 16] = h * s; E[i + 17] = -h * s; E[i + 18] = h * c; } else if (k > 3) { E[i + 15] = .04; E[i + 16] = s; E[i + 17] = .03; E[i + 18] = c; } };
  const remplit = () => {
    const c = R.camera; c.getWorldDirection(fw); cpt.fill(0); let v = 0; for (let j = 0; j < n; j++) { const i = j * S, z = (P[i] - cam.x) * fw.x + (P[i + 1] - cam.y) * fw.y + (P[i + 2] - cam.z) * fw.z, ta = P[i + T1] + P[i + T0]; if (z < -ta) continue; const b = 255 - Math.max(0, Math.min(255, Math.log2(Math.max(z, .25) * 4) * 24)) | 0; cles[j] = b; ordre[v++] = j; cpt[b + 1]++; } for (let b = 0; b < 256; b++) cpt[b + 1] += cpt[b];
    for (let a = 0; a < v; a++) { const j = ordre[a], i = j * S, o = cpt[cles[j]]++ * F, r = recs[P[i + REC]], k = Math.min(P[i + AGE] / P[i + VIE], 1), kt = 1 - (1 - k) * (1 - k), ma = r.monteAlpha || 0, g = r.axe === 1 ? 1 : r.axe === 2 ? 2 : r.axe === 3 ? 3 : 0; let al = P[i + AL] * (ma ? Math.min(1, k / ma) : 1); al *= r.emission && !r.additif ? 1 : (1 - k) * (1 - k) * (1 + 2 * k); 
      D[o] = P[i]; D[o + 1] = P[i + 1]; D[o + 2] = P[i + 2]; D[o + 3] = P[i + T0] + (P[i + T1] - P[i + T0]) * kt; if (g === 3) { D[o + 4] = P[i + AX]; D[o + 5] = P[i + AY]; D[o + 6] = P[i + AZ]; } else { D[o + 4] = P[i + VX]; D[o + 5] = P[i + VY]; D[o + 6] = P[i + VZ]; } D[o + 7] = P[i + ROT]; D[o + 8] = P[i + CR]; D[o + 9] = P[i + CG]; D[o + 10] = P[i + CB]; D[o + 11] = al;
      const im = r.sprite ? P[i + IMG] : r.joue ? k * (P[i + NIM] - 1) * r.joue % P[i + NIM] : (k * .55 + .2 * (P[i + GR] % 1)) * (P[i + NIM] - 1); D[o + 12] = P[i + COU]; D[o + 13] = P[i + COL]; D[o + 14] = P[i + LIG]; D[o + 15] = im; D[o + 16] = r.etire || 0; D[o + 17] = g + Math.min(r.additif || 0, .99); D[o + 18] = r.doux ?? .3; let em = 1e-6; if (r.emission) { const q = Math.pow(1 - k, r.chute || 1); em = (r.emission[1] + (r.emission[0] - r.emission[1]) * q) * P[i + EM]; } D[o + 19] = (P[i + GR] % 2 < 1 ? 1 : -1) * Math.max(em, 1e-6); }
    geo.instanceCount = v; panneaux.visible = v > 0; if (v) { ib.clearUpdateRanges(); ib.addUpdateRange(0, v * F); ib.needsUpdate = true; } api.stats.panneaux = v;
    if (sale) { sale = false; for (let j = 0; j < ne; j++) { const i = j * Q, o = j * 16, f = Math.min(1, (E[i + 7] - E[i + 6]) * 1.2); SD[o] = E[i]; SD[o + 1] = E[i + 1]; SD[o + 2] = E[i + 2]; SD[o + 3] = E[i + 8] * f; for (let a = 0; a < 4; a++) SD[o + 4 + a] = E[i + 15 + a]; SD[o + 8] = E[i + 9]; SD[o + 9] = E[i + 10]; SD[o + 10] = E[i + 11]; SD[o + 11] = E[i + 12]; SD[o + 12] = E[i + 13]; SD[o + 13] = E[i + 14]; } sg.instanceCount = ne; eclats.visible = ne > 0; if (ne) { sb.clearUpdateRanges(); sb.addUpdateRange(0, ne * 16); sb.needsUpdate = true; } } api.stats.solides = ne;
  };
  /** la partie avance (même sans dessiner) */ api.avance = (dt) => { for (let c = Math.min(dt, 6); c > 1e-5 && (n || ne || sources.size || retards.length); c -= .034) avance(Math.min(c, .034)); };
  /** juste avant de dessiner */ api.remplit = () => { if (n || ne || panneaux.visible || eclats.visible) remplit(); }; api.maj = (dt) => { api.avance(dt); api.remplit(); }; api.panneaux = panneaux; api.solides = eclats; api.compte = () => n + ne;
  return api;
}
