// mat.prepare(materiau) : branche ombres en cascade, ciel vu, lampes, sol mouillé, occlusion et brume sur n'importe quel matériau de three.
import * as THREE from 'three';
import { COMMUN, OMBRES, VOUTE, LAMPES, ECRAN } from './glsl.js';
import { GRILLES } from './ombres.js';
const C = THREE.ShaderChunk;
/** Valeurs partagées par tous les matériaux (mêmes objets : on change une fois, tout suit). */
export function creerUniformes() {
  const v3 = (...a) => ({ value: new THREE.Vector3(...a) }), v4 = (...a) => ({ value: new THREE.Vector4(...a) });
  return {
    lyTemps: v4(), /* neige posée, neige qui tombe, flaques, - */ lyNeige: v4(), /* lumière diffuse : part de couleur gardée, gain, -, - */ lyAmbiP: v4(1, 1, 0, 0), lySoleilDir: v3(0, 1, 0), lyBrumeA: v3(.5, .6, .7), lyBrumeB: v3(.6, .65, .7), lyBrumeC: v3(.8, .75, .7), lyBrumeP: v4(.0004, 1 / 260, 0, .97), lyBrumeQ: v4(0, 1 / 30, -6, 0), lyBrumeF: v3(.5, .5, .5), lyNuageT: { value: null }, lyNuageP: v4(1500, 0, 0, 0), lyBruit: { value: null },
    lyOmbreT: { value: null }, lyOmbreM: { value: [] }, lyOmbreP: { value: [] }, lyOmbreR: v4(.02, .0095, 1, 0),
    lyVouteT: { value: null }, lyVouteP: v4(0, 0, 1, 0), lyVouteL: v4(0, 0, 1, 0), lyVouteQ: v4(1, 1, 1, 1), lyRebond: v3(), lyRebondDir: v3(),
    lyLampesT: { value: null }, lyGrille: v4(0, 0, 1, 0), lyEclN: { value: 0 }, lyEclA: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, lyEclB: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, lyEclC: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, -1)) },
    lyJourC: { value: 1 }, lyDedans: v4(0, 0, 0, 0), lyBoiteA: v3(-1e6, -1e6, -1e6), lyBoiteB: v3(1e6, 1e6, 1e6), lySoleilC: v3(), lyCielC: v3(), lySolC: v3(), lyAoT: { value: null }, lyVPav: { value: new THREE.Matrix4() }, lyAoP: v4(), lyAvantT: { value: null },
  };
}
/** Eau de pluie : assombrit, lisse, forme des flaques et des ronds. */
const MOUILLE = /* glsl */`
uniform vec4 lyNeige; // neige posée, neige qui tombe, flaques (elles sèchent après le reste), -
vec3 lyRonds( vec2 p, float t ) { // ronds de gouttes : pente x, z et éclat
  vec3 s = vec3( 0. );
  for ( int k = 0; k < 2; k ++ ) { vec2 q = p * ( k == 0 ? 3.1 : 4.7 ) + float( k ) * 17.3, c = floor( q ); vec2 h = fract( sin( vec2( dot( c, vec2( 127.1, 311.7 ) ), dot( c, vec2( 269.5, 183.3 ) ) ) ) * 43758.5453 );
    float a = fract( t * ( .9 + .5 * h.x ) + h.y ); vec2 d = fract( q ) - .3 - .4 * h; float r = length( d ), o = sin( clamp( ( r - a * .46 ) * 42., -6.283, 6.283 ) ) * ( 1. - a ) * ( 1. - a ) * step( r, .46 ); s += vec3( d / max( r, .01 ) * o, abs( o ) ); }
  return s;
}
`;
/** Rustines et saignées de l'asphalte, posées en repère monde. x = teinte, y = joint de bitume */
const ROUTE = /* glsl */`
vec2 lyRustines( vec2 p ) {
  float t = 1., j = 0., w = max( length( fwidth( p ) ) * .7, .004 );
  for ( int k = 0; k < 2; k ++ ) { float T = k == 0 ? 8.7 : 5.3; mat2 m = k == 0 ? mat2( .9986, .0523, -.0523, .9986 ) : mat2( .9945, -.1045, .1045, .9945 ); vec2 q = m * p / T + float( k ) * 31.7, c = floor( q ), f = fract( q ) - .5;
    vec4 h = fract( sin( vec4( dot( c, vec2( 127.1, 311.7 ) ), dot( c, vec2( 269.5, 183.3 ) ), dot( c, vec2( 419.2, 371.9 ) ), dot( c, vec2( 97.3, 157.1 ) ) ) ) * 43758.5453 );
    if ( h.x < ( k == 0 ? .20 : .12 ) ) { vec2 e = mix( vec2( .06 ), vec2( .30, .17 ), h.yz ); if ( h.w > .5 ) e = e.yx; if ( h.w > .8 ) e = vec2( .035, .44 ); vec2 d = abs( f - ( h.zy - .5 ) * .22 ) - e; float s = ( length( max( d, 0. ) ) + min( max( d.x, d.y ), 0. ) ) * T;
      s += ( texture( lyBruit, p * .9 ).g - .5 ) * .035; t *= mix( 1., fract( h.y * 7.7 ) > .35 ? .84 + .10 * h.z : 1.08, smoothstep( w, - w, s ) ); j = max( j, ( 1. - smoothstep( .010, .014 + w, abs( s ) ) ) * .34 * min( 1., .02 / w ) ); } }
  return vec2( t, j );
}
`;
/** Lecture de la bibliothèque : tableaux de textures (couleur + hauteur, normale + rugosité + occlusion). */
const BIBLIO = (table, multi) => /* glsl */`
uniform mediump sampler2DArray lyTexA, lyTexB;
varying vec2 vLyUv;
${multi ? `flat varying int vLyMat;\nconst vec4 LY_A[${table.length}] = vec4[${table.length}](${table.map((t) => `vec4(${[1 / t.t, t.r, t.me, t.al].map((x) => x.toFixed(4)).join(',')})`).join(',')});\nconst vec4 LY_B[${table.length}] = vec4[${table.length}](${table.map((t) => `vec4(${[t.ma, t.pa, t.ro, t.gain].map((x) => x.toFixed(4)).join(',')})`).join(',')});` : 'uniform vec4 lyMa, lyMb; uniform float lyMi;'}
mat3 lyRepere( vec3 p, vec3 N, vec2 uv ) {
  vec3 a = dFdx( p ), b = dFdy( p ); vec2 s = dFdx( uv ), t = dFdy( uv ); vec3 u = cross( b, N ), w = cross( N, a );
  vec3 T = u * s.x + w * t.x, B = u * s.y + w * t.y; float d = max( dot( T, T ), dot( B, B ) ); d = d == 0. ? 0. : inversesqrt( d ); return mat3( T * d, B * d, N );
}
`;
const LIT = /* glsl */`
{ // --- matière de la bibliothèque ---
  vec3 lyNw = normalize( normal * mat3( viewMatrix ) );
  #ifdef LY_MULTI
    vec4 lyA = LY_A[ vLyMat ], lyB = LY_B[ vLyMat ]; float lyI = float( vLyMat ); metalnessFactor = lyA.z;
  #else
    vec4 lyA = lyMa, lyB = lyMb; float lyI = lyMi;
  #endif
  vec2 u0 = vLyUv; vec2 lyDx = dFdx( u0 ), lyDy = dFdy( u0 );
  vec2 plan = abs( lyNw.y ) > .62 ? vLyM.xz : ( abs( lyNw.x ) > abs( lyNw.z ) ? vLyM.zy : vLyM.xy );
  if ( dot( lyDx, lyDx ) + dot( lyDy, lyDy ) < 1e-14 ) { u0 = plan; lyDx = dFdx( u0 ); lyDy = dFdy( u0 ); }
  mat3 lyT = lyRepere( - vViewPosition, normal, u0 );
  #ifdef DOUBLE_SIDED
    lyT[ 0 ] *= faceDirection; lyT[ 1 ] *= faceDirection;
  #endif
  vec2 uv = u0 * lyA.x; lyDx *= lyA.x; lyDy *= lyA.x; float lyD = vViewPosition.z;
  #ifdef LY_RELIEF
  if ( lyB.y > 0. && lyD < 15. ) { // relief en parallaxe, tout près seulement
    vec3 V = normalize( vViewPosition ); vec3 vt = vec3( dot( V, lyT[ 0 ] ), dot( V, lyT[ 1 ] ), dot( V, normal ) ); float am = lyB.y * lyA.x * smoothstep( 15., 9., lyD );
    vec2 pas = - vt.xy / max( vt.z, .22 ) * am / float( LY_RELIEF ); float h = 1., e = 1. / float( LY_RELIEF ), q = textureGrad( lyTexA, vec3( uv, lyI ), lyDx, lyDy ).a, q0 = q;
    for ( int i = 0; i < LY_RELIEF; i ++ ) { if ( q >= h ) break; h -= e; uv += pas; q0 = q; q = textureGrad( lyTexA, vec3( uv, lyI ), lyDx, lyDy ).a; }
    float a = q - h, b = h + e - q0; uv -= pas * clamp( a / max( a + b, 1e-3 ), 0., 1. );
  }
  #endif
  vec4 ca, cb;
  if ( lyA.w > .5 ) { // tirage aléatoire : deux morceaux décalés de la photo, fondus par un bruit lent ; plus une seconde échelle au loin
    float k = texture( lyBruit, u0 * lyA.x * .057 ).r * 7., i = floor( k ), f = k - i; vec2 oa = sin( vec2( 3., 7. ) * i ) * 3.7, ob = sin( vec2( 3., 7. ) * ( i + 1. ) ) * 3.7;
    vec4 a1 = textureGrad( lyTexA, vec3( uv + oa, lyI ), lyDx, lyDy ), a2 = textureGrad( lyTexA, vec3( uv + ob, lyI ), lyDx, lyDy );
    f = smoothstep( .22, .78, f + .35 * ( a2.a - a1.a ) ); ca = mix( a1, a2, f );
    cb = mix( textureGrad( lyTexB, vec3( uv + oa, lyI ), lyDx, lyDy ), textureGrad( lyTexB, vec3( uv + ob, lyI ), lyDx, lyDy ), f );
    float l = smoothstep( 7., 45., lyD ); if ( l > 0. ) { vec4 g = textureGrad( lyTexA, vec3( uv * .19 + .31, lyI ), lyDx * .19, lyDy * .19 ); ca.rgb = mix( ca.rgb, sqrt( max( ca.rgb * g.rgb, 0. ) ), l * .7 ); }
  } else { ca = textureGrad( lyTexA, vec3( uv, lyI ), lyDx, lyDy ); cb = textureGrad( lyTexB, vec3( uv, lyI ), lyDx, lyDy ); }
  float lyPres = smoothstep( 5., 1.2, lyD ); // tout près : la même matière relue six fois plus serré ; le grain reste net à cinquante centimètres
  if ( lyPres > 0. ) {
    if ( lyA.w > .5 ) { vec3 q = vec3( uv * 6.3 + .37, lyI ); vec4 ea = textureGrad( lyTexA, q, lyDx * 6.3, lyDy * 6.3 ), eb = textureGrad( lyTexB, q, lyDx * 6.3, lyDy * 6.3 ); vec3 mo = textureLod( lyTexA, vec3( .5, .5, lyI ), 16. ).rgb;
      ca.rgb *= mix( vec3( 1. ), clamp( ea.rgb / max( mo, vec3( 2e-3 ) ), .4, 1.9 ), lyPres * .55 ); cb.rg += ( eb.rg - .5 ) * lyPres * .6; ca.a = mix( ca.a, ca.a * .72 + ea.a * .28, lyPres ); }
    else { float g = ( texture( lyBruit, plan * 3.7 ).r - .5 ) * .55 + ( texture( lyBruit, plan * 13.1 + .3 ).g - .5 ) * .6; ca.rgb *= 1. + g * lyPres * .30; cb.b = clamp( cb.b + g * lyPres * .10, 0., 1. ); }
  }
  // variations à grande échelle, en repère monde : la répétition disparaît, la matière vieillit
  vec4 g1 = texture( lyBruit, plan * .033 ), g2 = texture( lyBruit, plan * .0061 + .37 ); float mv = ( g1.r - .5 ) * .55 + ( g2.r - .5 ) * .75;
  ca.rgb *= 1. + lyB.x * .34 * mv; ca.rgb *= mix( vec3( 1. ), vec3( 1.05, 1., .93 ), ( g2.g - .5 ) * 1.6 * lyB.x );
  if ( abs( lyNw.y ) < .4 ) { // coulures : rares, largeurs et longueurs irrégulières, jamais alignées
    float ou = smoothstep( .60, .92, texture( lyBruit, plan * vec2( .013, .021 ) + .13 ).r ); if ( ou > 0. ) { float x = plan.x + ( texture( lyBruit, plan * vec2( .031, .047 ) ).r - .5 ) * .9 + ( texture( lyBruit, plan * vec2( .11, .06 ) + .4 ).g - .5 ) * .20;
      float c = texture( lyBruit, vec2( x * .037, plan.y * .009 + x * .003 ) ).r * .55 + texture( lyBruit, vec2( x * .009 + .4, plan.y * .004 ) ).g * .45; ca.rgb *= 1. - lyB.x * .10 * ou * smoothstep( .55, .92, c ); } }
  lyRugVar = ( g1.g - .5 ) * .14 * lyB.x;
  #ifdef LY_ROUTE
  if ( lyB.z > 0. && lyNw.y > .7 ) { vec2 r = lyRustines( vLyM.xz ); ca.rgb *= mix( 1., r.x, lyB.z ); ca.rgb = mix( ca.rgb, vec3( .022 ), r.y * lyB.z ); lyRugVar -= r.y * .28 * lyB.z; cb.rg = mix( cb.rg, vec2( .5 ), r.y * .7 ); }
  #endif
  diffuseColor.rgb *= ca.rgb * lyB.w;
  #ifdef LY_MULTI
    roughnessFactor *= cb.b;
  #else
    roughnessFactor *= cb.b / lyA.y;
  #endif
  roughnessFactor = clamp( roughnessFactor + lyRugVar, .03, 1. ); lyOcc = cb.a; lyHaut = ca.a;
  vec3 nt = vec3( ( cb.rg * 2. - 1. ), 0. ); nt.z = sqrt( max( 1. - dot( nt.xy, nt.xy ), .05 ) ); normal = normalize( lyT * nt );
  // les micro-reliefs trop fins pour un pixel deviennent de la rugosité (évite le scintillement)
  vec3 dn = fwidth( normal ); roughnessFactor = min( 1., sqrt( roughnessFactor * roughnessFactor + min( dot( dn, dn ) * .18, .12 ) ) );
}
`;
const SURFACE = /* glsl */`
// ce que les autres équipes ont écrit avant nous : une normale, une rugosité ou une couleur folle deviendrait un blanc éclatant au soleil sous Safari
if ( lyFou( normal.x + normal.y + normal.z ) || dot( normal, normal ) < .04 ) normal = nonPerturbedNormal; if ( lyFou( normal.x + normal.y + normal.z ) ) normal = vec3( 0., 0., 1. );
if ( lyFou( roughnessFactor ) ) roughnessFactor = .85; roughnessFactor = clamp( roughnessFactor, .03, 1. ); if ( lyFou( metalnessFactor ) ) metalnessFactor = 0.; metalnessFactor = clamp( metalnessFactor, 0., 1. ); if ( lyFou( diffuseColor.r + diffuseColor.g + diffuseColor.b ) ) diffuseColor.rgb = vec3( .30, .28, .25 ); diffuseColor.rgb = clamp( diffuseColor.rgb, 0., 4. );
vec3 lyNg = normalize( nonPerturbedNormal * mat3( viewMatrix ) ), lyRw = normalize( reflect( vLyM - cameraPosition, normalize( normal * mat3( viewMatrix ) ) ) );
#ifdef LY_VOUTE
  vec3 lyV = lyVoute( vLyM, lyNg, lyRw, roughnessFactor );
#else
  vec3 lyV = vec3( 1., 1., 0. );
#endif
#ifdef LY_LOINTAIN
  { vec4 a = texture( lyBruit, vLyM.xz * .083 ), b = texture( lyBruit, vLyM.xz * .41 + .3 ); float g = ( a.r - .5 ) * .55 + ( b.g - .5 ) * .7 * smoothstep( 260., 30., vViewPosition.z ); diffuseColor.rgb *= 1. + g * .42; } // photo aérienne à 2 m par point : un grain vrai cache le flou
#endif
#ifdef LY_SOL
  { float l = dot( diffuseColor.rgb, vec3( .2126, .7152, .0722 ) ); if ( l > .13 ) diffuseColor.rgb *= ( .13 + .19 * ( 1. - exp( ( .13 - l ) / .27 ) ) ) / l; } // un vrai sol de ville, même clair, renvoie moins du tiers de la lumière
#endif
float lyFl = 0., lyDe = lyInt( vLyM ); lyV = mix( lyV, vec3( 0., 0., 1. ), lyDe );
#if defined( LY_MOUILLE ) && ! defined( LY_SEC )
if ( lyTemps.z > .004 ) {
  float haut = smoothstep( .3, .9, lyNg.y ), ouv = max( lyV.y, .8 * lyArbre * haut ), w = lyTemps.z * mix( .30, 1., haut ) * mix( .12, 1., ouv ) * ( 1. - lyDe ), poreux = smoothstep( .3, .8, roughnessFactor ) * ( 1. - metalnessFactor );
  #ifdef LY_SOL
    float n = texture( lyBruit, vLyM.xz * .041 ).r * .5 + texture( lyBruit, vLyM.xz * .0117 + .2 ).g * .5 - ( lyHaut - .5 ) * .16; float s = mix( 1.15, .56, lyNeige.z );
    lyFl = smoothstep( s, s + .075, n ) * smoothstep( .985, .998, lyNg.y ) * step( .1, ouv ) * ouv; w = max( w, lyFl );
  #endif
  vec3 c = diffuseColor.rgb; c = mix( c, c * c / max( max( c.r, max( c.g, c.b ) ), 1e-3 ), .30 * w * poreux ); diffuseColor.rgb = c * mix( 1., .52, w * poreux ) * mix( 1., .7, lyFl );
  roughnessFactor = mix( roughnessFactor, max( roughnessFactor * .34, .10 ), w * haut + w * ( 1. - haut ) * .5 ); roughnessFactor = mix( roughnessFactor, .035, lyFl );
  normal = normalize( mix( normal, nonPerturbedNormal, max( lyFl * .97, w * haut * .45 ) ) );
  #ifdef LY_SOL
  if ( lyTemps.w > .02 && vViewPosition.z < 28. ) { vec3 r = lyRonds( vLyM.xz, lyTemps.x ) * lyTemps.w * smoothstep( 28., 10., vViewPosition.z ) * max( lyFl, w * .22 ) * lyV.y; normal = normalize( normal + ( viewMatrix * vec4( r.x * .30, 0., r.y * .30, 0. ) ).xyz ); }
  #endif
  lyRw = normalize( reflect( vLyM - cameraPosition, normalize( normal * mat3( viewMatrix ) ) ) );
}
#endif
#if defined( LY_VOUTE ) && ! defined( LY_SEC )
if ( lyNeige.x > .004 && lyDe < 1. ) { // neige : d'abord en plaques sur ce qui regarde le ciel à découvert, puis partout ; la chaussée, usée par les roues, en garde moins
  float n = texture( lyBruit, vLyM.xz * .19 ).r * .55 + texture( lyBruit, vLyM.xz * 1.9 + .4 ).g * .45, hau = normalize( normal * mat3( viewMatrix ) ).y, k = smoothstep( .52, .80, lyNg.y * .7 + hau * .3 + ( n - .5 ) * .22 ) * smoothstep( .35, .9, lyV.y ) * ( 1. - lyDe );
  #ifdef LY_ROUTE
    k *= .62;
  #endif
  float q = 1.05 - lyNeige.x * 1.1; k *= smoothstep( q, q + .16, n ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .80, .83, .88 ), k ); roughnessFactor = mix( roughnessFactor, .72, k ); metalnessFactor *= 1. - k; normal = normalize( mix( normal, nonPerturbedNormal, k * .75 ) ); lyOcc = mix( lyOcc, max( lyOcc, .8 ), k );
}
#endif
#ifdef LY_ECRAN
  lyOcc *= lyAo( vLyM );
#endif
#ifdef LY_TRAVERSE
  lyOcc = mix( lyOcc, 1., .45 ); // un feuillage laisse passer le jour : il ne noircit pas comme un mur
#endif
`;
const SOLEIL = /* glsl */`
#if UNROLLED_LOOP_INDEX == 0
  lyJour = ( receiveShadow && dot( lyNg, lySoleilDir ) > -.02 ) ? lyOmbre( vLyM, lyNg ) : ( receiveShadow ? 0. : 1. );
  #ifdef LY_TRAVERSE
    if ( receiveShadow ) lyJour = lyOmbre( vLyM, lyNg * sign( dot( lyNg, lySoleilDir ) ) );
  #endif
  #ifdef LY_CONTACT
    if ( receiveShadow && lyJour > .02 ) lyJour *= lyContact( vLyM, lyNg );
  #endif
  directLight.color *= lyJour * ( 1. - lyDe );
#endif
`;
const NUIT = /* glsl */`
#if defined( LY_LAMPES ) && defined( RE_Direct )
if ( lyGrille.w > .5 ) {
  ivec2 cs = ivec2( floor( ( vLyM.xz - lyGrille.xy ) * lyGrille.z ) ); int G = int( lyGrille.w );
  if ( cs.x >= 0 && cs.y >= 0 && cs.x < G && cs.y < G ) { int k0 = ( cs.y * G + cs.x ) * 2;
    for ( int k = 0; k < LY_LAMPES; k ++ ) { vec4 bloc = lyLit( k0 + k / 4 ); int id = int( bloc[ k & 3 ] ); if ( id < 0 ) break;
      vec4 a = lyLit( id ), b = lyLit( id + 1 ), c = lyLit( id + 2 ); vec3 d = a.xyz - vLyM; float d2 = dot( d, d ), q = d2 * a.w; if ( q >= 1. ) continue;
      vec3 l = d * inversesqrt( max( d2, 1e-4 ) ); float f = 1. - q * q, sp = clamp( ( dot( - l, c.xyz ) - c.w ) * b.w, 0., 1. ); f *= f * sp * sp / ( d2 + min( 14., .03 / a.w ) ); if ( f <= 0. ) continue; // une grosse lanterne étale sa lumière ; une petite lampe reste vive de près
      directLight.color = b.rgb * f; directLight.direction = ( viewMatrix * vec4( l, 0. ) ).xyz; directLight.visible = true;
      RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
    } }
}
for ( int k = 0; k < LY_ECLAIRS; k ++ ) { if ( k >= lyEclN ) break; vec4 a = lyEclA[ k ], c = lyEclC[ k ]; vec3 d = a.xyz - vLyM; float d2 = dot( d, d ), q = d2 * a.w; if ( q >= 1. ) continue;
  vec3 l = d * inversesqrt( max( d2, 1e-4 ) ); float f = 1. - q * q, sp = clamp( ( dot( - l, c.xyz ) - c.w ) * lyEclB[ k ].w, 0., 1. ); f *= f * sp * sp / ( d2 + .20 ); if ( f <= 0. ) continue;
  directLight.color = lyEclB[ k ].rgb * f; directLight.direction = ( viewMatrix * vec4( l, 0. ) ).xyz; directLight.visible = true;
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); }
#endif
`;
const AMBIANTE = /* glsl */`
#if defined( RE_IndirectDiffuse ) && defined( LY_VOUTE )
  float lyRas = 1.;
  #ifdef STANDARD
    float lyRug = material.roughness;
  #else
    float lyRug = 1.;
  #endif
  irradiance = mix( vec3( dot( irradiance, vec3( .2126, .7152, .0722 ) ) ), irradiance, lyAmbiP.x ) * lyAmbiP.y;
  #ifdef LY_TRAVERSE
    irradiance *= 1.35;
  #endif
  // // balance des blancs de la lumière du ciel (les reflets gardent leur bleu)
  { vec3 nw = normalize( geometryNormal * mat3( viewMatrix ) );
    #ifdef LY_ECRAN
      // près du sol, un bas de caisse, une chaise ou une jambe regarde sa propre ombre, pas une place au soleil
      float hs = vLyM.y - lySolY; if ( hs > -.3 && hs < 2.6 && lyDe < 1. && ( nw.y < .5 || lyRw.y < -.03 ) ) { hs = max( hs, .02 ); float so = dot( lySoleilC, vec3( .3, .6, .1 ) ) * max( lySoleilDir.y, 0. ), ci = dot( lyCielC, vec3( .3, .6, .1 ) ), pr = smoothstep( 2.6, .5, hs ); so /= max( so + ci, 1e-5 ); float om = ( 1. - so ) * mix( .35, 1., smoothstep( 0., .9, hs ) );
        float b = clamp( .5 - .5 * nw.y, 0., 1. ); if ( so > .02 ) { irradiance *= mix( 1., om + so * lyUn( vec3( vLyM.x + nw.x * hs * .7, lySolY + .05, vLyM.z + nw.z * hs * .7 ) ), b * b * pr ); if ( lyRw.y < -.03 && lyRug < .7 ) { vec3 g = vLyM + lyRw * min( hs / - lyRw.y, 7. ); g.y = lySolY + .05; lyRas = mix( 1., om + so * lyUn( g ), pr * smoothstep( -.03, -.16, lyRw.y ) * smoothstep( .7, .35, lyRug ) ); } }
        else irradiance *= mix( 1., mix( .4, 1., smoothstep( 0., .9, hs ) ), b * b * pr ); }
    #endif
    vec3 lue = vec3( 0. );
    #ifdef LY_ECRAN
      if ( lyTemps.y > .01 && lyDe < 1. ) lue = lyLueurs( vLyM, nw.y, lyGrille ) * lyTemps.y * ( 1. - lyDe );
    #endif
    vec3 reb = lyRebond * ( .75 + .25 * nw.y ) + lyRebondDir * ( .5 - .5 * dot( nw, normalize( vec3( lySoleilDir.x, .15, lySoleilDir.z ) ) ) ); reb = mix( reb, lyDedans.rgb * ( .82 + .18 * nw.y ), lyDe );
    #ifdef USE_LIGHTMAP
      irradiance = ( irradiance - lightMapIrradiance ) * lyV.x + lightMapIrradiance; reb = lightMapIrradiance * .29; // lumière déjà cuite : elle remplace l'ambiance, et colore les reflets
    #else
      irradiance = irradiance * lyV.x + reb * ( 1. - lyV.x ) * PI + lue;
    #endif
    #if defined( RE_IndirectSpecular )
      radiance = mix( radiance * lyRas, reb * mix( lyFacade( vLyM, lyRw, material.roughness ), .9, lyDe ), lyV.z );
      #ifdef USE_CLEARCOAT
        vec3 rc = normalize( reflect( vLyM - cameraPosition, geometryClearcoatNormal * mat3( viewMatrix ) ) ); clearcoatRadiance = mix( clearcoatRadiance * ( rc.y < -.03 ? lyRas : 1. ), reb * mix( lyFacade( vLyM, rc, material.clearcoatRoughness ), .9, lyDe ), max( lyVoute( vLyM, lyNg, rc, .05 ).z, lyDe ) );
      #endif
    #endif
  }
#endif
#if defined( RE_IndirectSpecular ) && defined( LY_REFLETS )
  if ( material.roughness < .42 ) { vec4 rf = lyReflet( vLyM, lyNg, lyRw, material.roughness ); radiance = mix( radiance, rf.rgb, rf.a * smoothstep( .42, .25, material.roughness ) ); }
#endif
`;
const OCCLUSION = /* glsl */`
#if defined( RE_IndirectDiffuse )
  #ifdef STANDARD
    reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion( lyOcc, material.diffuseContribution );
  #else
    reflectedLight.indirectDiffuse *= lyOcc;
  #endif
#endif
#if defined( RE_IndirectSpecular )
  reflectedLight.indirectSpecular *= computeSpecularOcclusion( saturate( dot( geometryNormal, geometryViewDir ) ), lyOcc, material.roughness );
  #ifdef USE_CLEARCOAT
    clearcoatSpecularIndirect *= mix( 1., lyOcc, .7 );
  #endif
#endif
reflectedLight.directDiffuse *= mix( 1., lyOcc, .22 );
{ float m = max( totalEmissiveRadiance.r, max( totalEmissiveRadiance.g, totalEmissiveRadiance.b ) ), s = smoothstep( .14, 1., lyJourC ), cap = .20 + 30. * s; if ( m > cap ) totalEmissiveRadiance *= ( cap + ( m - cap ) * mix( .09, 1., s ) ) / m; } // les lumières artificielles sont réglées pour la nuit ; au soleil, un feu arrière brille à peine plus que sa carrosserie
`;
const BRUME = /* glsl */`
if ( lyFou( gl_FragColor.r + gl_FragColor.g + gl_FragColor.b ) ) gl_FragColor.rgb = vec3( .05 ); gl_FragColor.rgb = min( gl_FragColor.rgb, vec3( 400. ) ); // jamais une valeur folle dans l'image : le halo l'étalerait
#ifndef LY_SANS_BRUME
  { vec3 lyA, lyT; lyBrumes( cameraPosition, vLyM, lyA, lyT );
    #ifdef LY_ECLAIRE
      lyT = mix( lyT, vec3( 1. ), lyDe );
    #endif
    #ifdef LY_ADDITIF
      gl_FragColor.rgb *= lyT;
    #else
      gl_FragColor.rgb = gl_FragColor.rgb * lyT + lyA * ( 1. - lyT );
    #endif
  }
#endif
`;
export function creerBranche({ U, niveau, table, lib, inverse, reflets, ultra }) {
  const H = niveau === 'haute', M = niveau === 'moyenne', cascades = H ? 5 : M ? 4 : 1, [gx, gy] = GRILLES[niveau] || GRILLES.moyenne;
  const defs = [`#define LY_CASCADES ${cascades}`, `#define LY_ATLAS vec2( ${gx}., ${gy}. )`, `#define LY_CASE( i ) vec2( ( i ) % ${gx}, ( i ) / ${gx} )`, `#define LY_TAPS ${ultra ? 24 : H ? 16 : M ? 10 : 4}`, `#define LY_VERS ${inverse ? '+' : '-'}`, '#define LY_VOUTE', '#define LY_MOUILLE', `#define LY_LAMPES ${H ? 8 : M ? 6 : 4}`, `#define LY_ECLAIRS ${H ? 8 : M ? 6 : 4}`];
  if (!(niveau === 'legere')) defs.push('#define LY_ECRAN'); if (ultra) defs.push('#define LY_ULTRA'); if (H) defs.push(`#define LY_CONTACT ${ultra ? 12 : 7}`);
  const faits = new WeakMap();
  const tete = (s, d) => d.join('\n') + '\n' + s;
  const avantMain = (s, code) => s.replace(/void\s+main\s*\(\s*(void)?\s*\)\s*\{/, (m) => code + '\n' + m);
  const apres = (s, inc, code) => (s.includes(`#include <${inc}>`) ? s.replace(`#include <${inc}>`, `#include <${inc}>\n${code}`) : s);
  const avant = (s, inc, code) => (s.includes(`#include <${inc}>`) ? s.replace(`#include <${inc}>`, `${code}\n#include <${inc}>`) : s);
  const lumieres = C.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n' + SOLEIL) + NUIT;
  /** opts : { sol: true (flaques), mouille: false (jamais mouillé), large: true (reflets lointains : eau), brume: false, additif, traverse: true (feuillage : la lumière passe), reflets: false, interieur: true (ni soleil, ni voûte, ni brume, ni pluie : lampes, éclairs, lightMap et R.interieur seulement) } */
  function prepare(m, opts = {}) {
    if (!m || faits.has(m)) return m;
    if (Array.isArray(m)) { m.forEach((x) => prepare(x, opts)); return m; }
    const eclaire = m.isMeshStandardMaterial || m.isMeshPhongMaterial || m.isMeshLambertMaterial || m.isMeshToonMaterial, nu = m.isMeshBasicMaterial || m.isPointsMaterial || m.isLineBasicMaterial || m.isSpriteMaterial;
    if (!eclaire && !nu) return m; // ShaderMaterial : voir R.glsl
    const bib = opts.biblio, multi = opts.multi, sol = opts.sol ?? m.userData.sol ?? false, avantOBC = m.onBeforeCompile, defautOBC = THREE.Material.prototype.onBeforeCompile, cleOBC = m.customProgramCacheKey, cleDefaut = THREE.Material.prototype.customProgramCacheKey;
    const d = defs.slice(); if (opts.mouille === false) d.push('#define LY_SEC'); if (sol) d.push('#define LY_SOL'); if (bib) d.push('#define LY_LIB'); if (multi) d.push('#define LY_MULTI');
    if (opts.additif || m.blending === THREE.AdditiveBlending) d.push('#define LY_ADDITIF'); if (opts.brume === false || m.fog === false || opts.interieur) d.push('#define LY_SANS_BRUME'); if (opts.traverse) d.push('#define LY_TRAVERSE'); if (opts.interieur) d.push('#define LY_INTERIEUR', '#define LY_SEC'); if (m.name === 'sol_lointain') d.push('#define LY_LOINTAIN'); if (eclaire) d.push('#define LY_ECLAIRE');
    if (bib && H) d.push('#define LY_RELIEF 9'); if (bib && (opts.route || multi)) d.push('#define LY_ROUTE');
    if (reflets && (sol || opts.reflets || (ultra && eclaire)) && opts.reflets !== false) d.push('#define LY_REFLETS', opts.large ? `#define LY_PAS ${ultra ? 48 : 34}` : `#define LY_PAS ${ultra ? 30 : 22}`); if (opts.large) d.push('#define LY_LARGE');
    m.onBeforeCompile = function (sh, r) {
      if (avantOBC && avantOBC !== defautOBC) avantOBC.call(m, sh, r);
      Object.assign(sh.uniforms, U); if (bib) { sh.uniforms.lyTexA = lib.A; sh.uniforms.lyTexB = lib.B; if (!multi) Object.assign(sh.uniforms, bib); }
      let v = sh.vertexShader, f = sh.fragmentShader;
      v = avantMain(v, `varying highp vec3 vLyM;${bib ? '\nvarying vec2 vLyUv;' : ''}${multi ? '\nattribute float aMat; flat varying int vLyMat;' : ''}`);
      v = v.replace(/}\s*$/, `vLyM = ( vec4( mvPosition.xyz, 0. ) * viewMatrix ).xyz + cameraPosition;${bib ? ' vLyUv = uv;' : ''}${multi ? ' vLyMat = int( aMat + .5 );' : ''}\n}`);
      sh.vertexShader = v;
      if (eclaire) {
        const pars = '\n' + ([COMMUN, OMBRES, VOUTE, LAMPES, niveau === 'legere' ? '' : ECRAN, MOUILLE, bib ? BIBLIO(table, multi) + ROUTE : '', 'uniform vec3 lySoleilC, lyCielC; uniform vec4 lyAmbiP;\nfloat lyJour = 1.;'].join('\n')) + '\n'; f = f.includes('#include <clipping_planes_pars_fragment>') ? f.replace('#include <clipping_planes_pars_fragment>', (x) => x + pars) : avantMain(f, pars);
        f = f.replace(/(void\s+main\s*\(\s*(?:void)?\s*\)\s*\{)/, '$1\nfloat lyOcc = 1., lyHaut = .5, lyRugVar = 0.;');
        const std = m.isMeshStandardMaterial;
        f = avant(f, 'emissivemap_fragment', (std ? '' : 'float roughnessFactor = .85, metalnessFactor = 0.;\n') + (bib ? LIT : '') + SURFACE); // après les retouches de normale des autres
        f = f.replace('#include <lights_fragment_begin>', lumieres); f = apres(f, 'lights_fragment_maps', AMBIANTE); f = apres(f, 'lights_fragment_end', OCCLUSION);
      } else f = avantMain(f, COMMUN);
      f = apres(f, 'opaque_fragment', BRUME);
      sh.fragmentShader = tete(f, d); m.userData.shader = undefined;
    };
    const cle = 'ly:' + niveau + d.slice(defs.length).join('').replace(/#define /g, '|') + (multi ? 'm' : '');
    m.customProgramCacheKey = function () { return cle + '#' + (cleOBC !== cleDefaut ? cleOBC.call(m) : avantOBC && avantOBC !== defautOBC ? avantOBC.toString() : ''); };
    if (m.shadowSide === null) m.shadowSide = THREE.DoubleSide;
    if (m.alphaTest > 0 && !m.transparent && niveau !== 'legere') m.alphaToCoverage = true;
    const copie = m.clone; m.clone = function () { const c = Object.getPrototypeOf(m).clone.call(m); if (avantOBC && avantOBC !== defautOBC) c.onBeforeCompile = avantOBC; if (cleOBC !== cleDefaut) c.customProgramCacheKey = cleOBC; if (m.defaultAttributeValues) c.defaultAttributeValues = m.defaultAttributeValues; return prepare(c, opts); };
    faits.set(m, true); m.needsUpdate = true; return m;
  }
  prepare.fait = (m) => faits.has(m); prepare.defs = defs;
  return prepare;
}
