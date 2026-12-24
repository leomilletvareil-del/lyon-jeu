// Morceaux de shaders des véhicules. Sommets : roues, portes, options, tôle froissée. Fragments : peinture vernie, saleté, impacts, brûlures, livrées, reflet de la rue.
import { defs, TREILLIS } from './trame.js';
const [NX, NY, NZ] = TREILLIS;
/** lecture des données, commune aux sommets et aux fragments (lgV = ligne du véhicule) */
const LECTURE = /* glsl */`
uniform highp sampler2D uFixe;
int lgV = 0;
vec4 fx( int k ) { return texelFetch( uFixe, ivec2( k, lgV ), 0 ); }
bool bitV( float m, int k ) { return mod( floor( m / exp2( float( k ) ) ), 2. ) > .5; }
float hV( vec3 p ) { p = fract( p * vec3( .1031, .1030, .0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
float bV( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3. - 2. * f ); return mix( mix( mix( hV( i ), hV( i + vec3( 1, 0, 0 ) ), f.x ), mix( hV( i + vec3( 0, 1, 0 ) ), hV( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( hV( i + vec3( 0, 0, 1 ) ), hV( i + vec3( 1, 0, 1 ) ), f.x ), mix( hV( i + vec3( 0, 1, 1 ) ), hV( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
// pli de tôle : arêtes franches (bruit replié) plutôt que martelage
float pliV( vec3 q ) { return 1. - abs( bV( q ) * 2. - 1. ); }
`;
export const SOMMET = defs + LECTURE + /* glsl */`
attribute vec4 aTeinte; attribute vec4 aPbr; attribute vec4 aCanal;
uniform highp sampler2D uDyn; uniform float uTemps; uniform float uNuit;
varying vec4 vTeinte; varying vec4 vPbr; varying vec3 vFeu; varying vec3 vPosV; varying vec3 vNoV; varying vec3 vUvV; flat varying ivec4 vIds;
vec3 pV, nV; float froisse = 0.;
vec4 dyV( int k ) { return texelFetch( uDyn, ivec2( ( lgV & 15 ) * 4 + k, lgV >> 4 ), 0 ); }
mat3 rotX( float a ) { float c = cos( a ), s = sin( a ); return mat3( 1., 0., 0., 0., c, s, 0., -s, c ); }
mat3 rotY( float a ) { float c = cos( a ), s = sin( a ); return mat3( c, 0., -s, 0., 1., 0., s, 0., c ); }
vec3 autour( vec3 v, vec3 a, float an ) { float c = cos( an ), s = sin( an ); return v * c + cross( a, v ) * s + a * dot( a, v ) * ( 1. - c ); }
// lumière émise par chaque feu : f = phares, frein, clignotant, spécial ; g = graine
vec3 emission( int c, vec4 f, float g ) {
  // de jour, un feu se voit par sa couleur, pas par son éclat : l'intensité suit donc la nuit (l'exposition fait le reste)
  float cli = step( .5, fract( uTemps * 1.45 + g * 7.1 ) ), n = mix( .55, 1.25, uNuit ), j = mix( .30, 1., uNuit ), jr = mix( .13, 1., uNuit ); vec3 r = vec3( 1., .012, .006 ), o = vec3( 1., .26, .01 );
  if ( c == 1 ) return vec3( 1., .97, .91 ) * ( f.x > 1.5 ? 16. : 0. ) * n;
  if ( c == 14 ) return vec3( 1., .97, .91 ) * ( f.x > 2.5 ? 22. : 0. ) * n;
  if ( c == 2 ) return vec3( .92, .97, 1. ) * ( f.x > 1.5 ? 5. : f.x > .5 ? 9. : 0. );
  if ( c == 3 ) return r * ( ( f.x > 1.5 ? mix( .16, 1.3, uNuit ) : 0. ) + f.y * 5. * jr );
  if ( c == 4 ) return r * f.y * 7. * jr;
  if ( c == 5 ) return o * ( f.z > .5 ? cli * 8. * j : 0. );
  if ( c == 6 ) return o * ( f.z < -.5 || f.z > 1.5 ? cli * 8. * j : 0. );
  if ( c == 7 ) return vec3( 1., .97, .9 ) * ( f.w > .5 && f.w < 1.5 ? 7. * j : 0. );
  if ( c == 10 || c == 11 ) { float t = fract( uTemps * 1.9 + g + ( c == 11 ? .5 : 0. ) ), k = step( t, .07 ) + step( .13, t ) * step( t, .20 ) + step( .26, t ) * step( t, .33 ); return f.w > 1.5 ? vec3( .02, .10, 1. ) * ( k * 26. + .15 ) : vec3( 0. ); }
  if ( c == 12 ) return vec3( .75, 1., .8 ) * ( f.x > .5 ? mix( 1.2, 2.6, uNuit ) : 0. );
  if ( c == 13 ) return vec3( 1., .93, .80 ) * uNuit * ( f.x > .5 ? 1.5 : 0. );
  if ( c == 16 ) return vec3( 1., .5, .2 ) * uNuit * .25;
  if ( c == 20 ) return ( .55 + .45 * cos( uTemps * .9 + position.z * .35 + g * 6.28 + vec3( 0., 2.1, 4.2 ) ) ) * ( .10 + uNuit * 2.6 );
  if ( c == 21 ) return vec3( 1., .72, .38 ) * uNuit * 1.3;
  if ( c == 19 ) { float t = fract( uTemps * 1.1 + g ); return vec3( 1., .42, .02 ) * ( f.w > 1.5 || f.w < -.5 ? smoothstep( .25, 0., abs( t - .5 ) ) * 20. : 0. ); }
  return vec3( 0. );
}
// Tôle froissée : déplacements rangés sur une grille ${NX} × ${NY} × ${NZ}, lissés ; J = dérivées, pour redresser les normales
vec3 treillis( vec3 p, vec3 g, out mat3 J ) {
  vec3 m = vec3( ${NX - 1}., ${NY - 1}., ${NZ - 1}. ), u = clamp( vec3( p.x / g.x + .5, p.y / g.y, p.z / g.z + .5 ), 0., 1. ) * m, i = min( floor( u ), m - 1. ), f = u - i, w = f * f * ( 3. - 2. * f ), dw = 6. * f * ( 1. - f ) * m / g;
  int b = F_TREILLIS + int( i.x ) + int( i.y ) * ${NX} + int( i.z ) * ${NX * NY};
  vec3 a = fx( b ).xyz, c = fx( b + 1 ).xyz, d = fx( b + ${NX} ).xyz, e = fx( b + ${NX + 1} ).xyz, h = fx( b + ${NX * NY} ).xyz, k = fx( b + ${NX * NY + 1} ).xyz, l = fx( b + ${NX * NY + NX} ).xyz, q = fx( b + ${NX * NY + NX + 1} ).xyz;
  vec3 y0 = mix( a, c, w.x ), y1 = mix( d, e, w.x ), y2 = mix( h, k, w.x ), y3 = mix( l, q, w.x ), z0 = mix( y0, y1, w.y ), z1 = mix( y2, y3, w.y );
  J = mat3( mix( mix( c - a, e - d, w.y ), mix( k - h, q - l, w.y ), w.z ) * dw.x, mix( y1 - y0, y3 - y2, w.z ) * dw.y, ( z1 - z0 ) * dw.z ); return mix( z0, z1, w.z );
}
void sommetV() {
  int id = int( getIndirectIndex( gl_DrawID ) ), roueI = id >> 10; lgV = id & 1023;
  vec3 p = position, n = normal; int feu = int( aCanal.x + .5 ), ro = int( aCanal.y + .5 ), pi = int( aCanal.z + .5 ), op = int( aCanal.w + .5 ); bool sansTour = ro >= 16, cache = false; if ( sansTour ) ro -= 16;
  vec4 d0 = dyV( 0 ), ident = fx( F_IDENT ), etat = fx( F_ETAT ), casse = fx( F_CASSE ); vPosV = p; vNoV = n;
  #ifndef VITRE
  if ( ro > 0 ) {
    int k = roueI > 0 ? roueI : ro; vec4 c = fx( F_ROUE + k - 1 ); float cote = c.x < 0. ? -1. : 1.; bool gomme = aPbr.x > .82;
    if ( roueI > 0 ) { if ( roueI < 8 ) p *= vec3( fx( F_ROUES ).x / .22, c.w / .33, c.w / .33 ); if ( cote < 0. ) { if ( sansTour ) { p.x = -p.x; n.x = -n.x; } else { p.xz = -p.xz; n.xz = -n.xz; } } } else p -= c.xyz;
    if ( etat.x > .9 && gomme ) p.yz *= .76;
    if ( ! sansTour ) { mat3 m = rotX( d0.x / max( abs( c.w ), .05 ) ); p = m * p; n = m * n; }
    if ( k < 5 ) { float pl = dyV( 2 )[ k - 1 ]; if ( pl > .01 ) { float bas = -c.w * ( 1. - .20 * pl ); if ( p.y < bas ) { p.x += sign( p.x ) * ( bas - p.y ) * .75; p.y = bas; } p.x *= 1. + .10 * pl * smoothstep( 0., -c.w, p.y ); } }
    if ( k < 3 ) { if ( casse.w > .5 ) { vec4 a = fx( F_PIECE + 22 ), b = fx( F_PIECE + 23 ); float g = a.w * d0.y; p = autour( p + c.xyz - a.xyz, b.xyz, g ) + a.xyz - c.xyz; n = autour( n, b.xyz, g ); } else { mat3 m = rotY( d0.y ); p = m * p; n = m * n; } } p += c.xyz; if ( c.w <= 0. ) cache = true; if ( roueI > 0 ) vPosV = p;
  } else
  #endif
  {
    vec4 g = fx( F_GABARIT );
    if ( g.w > .5 ) { mat3 J; vec3 D = treillis( p, g.xyz, J ); float l = length( D ); if ( l > .002 ) { mat3 M = mat3( 1. ) + J; n = normalize( mat3( cross( M[ 1 ], M[ 2 ] ), cross( M[ 2 ], M[ 0 ] ), cross( M[ 0 ], M[ 1 ] ) ) * n ); froisse = clamp( ( length( J[ 0 ] ) + length( J[ 1 ] ) + length( J[ 2 ] ) ) * 1.5 + l * 2.2, 0., 1. ); p += D * ( .82 + .36 * bV( vPosV * 6.5 ) ) + n * ( pliV( vPosV * vec3( 6., 8., 4.4 ) ) - .55 + ( feu == 15 ? .28 : aTeinte.a > .5 ? 0. : feu == 0 && aPbr.r > .8 ? -.55 : .11 ) ) * .052 * froisse; /* la plaque reste sur le pare-chocs, le joint noir sur l'aile, la garniture dessous : sans cet ordre, les plis les font passer l'un à travers l'autre */ } }
    #ifndef VITRE
    if ( op > 0 && op < 32 && ! bitV( ident.z, op ) ) cache = true;
    if ( op > 63 && op < 104 && fx( F_NEON ).a > .5 ) { vec4 ab = fx( F_ROUES ); int k = op - 64; if ( ab.y < 0. && bitV( k < 20 ? ab.z : ab.w, k < 20 ? k : k - 20 ) ) cache = true; } // place prise par un vrai personnage
    #endif
    int pk = pi < 16 ? F_PIECE + pi * 2 : F_PIECE2 + ( pi - 16 ) * 2; vec4 a = fx( pk ), b = fx( pk + 1 ); if ( b.w < .5 ) cache = true; vec4 d3 = dyV( 3 ); float an = pi == 11 ? a.w * d0.y : pi == 13 && casse.w > .5 ? a.w * d3.w : a.w; if ( an != 0. ) { if ( b.w > 2.5 ) p += vec3( sign( a.x ) * .055 * smoothstep( 0., .10, abs( an ) ), 0., an ); else if ( b.w > 1.5 ) p += vec3( sign( a.x ) * .085 * smoothstep( 0., .12, abs( an ) ), 0., - abs( an ) ); else { p = autour( p - a.xyz, b.xyz, an ) + a.xyz; n = autour( n, b.xyz, an ); } }
    p.y += d3.z + p.z * d3.x + p.x * d3.y;
  }
  int lampe = ( vPosV.z > 0. ? 0 : 2 ) + ( vPosV.x > 0. ? 0 : 1 ); vec4 f = dyV( 1 ); vFeu = emission( feu, f, ident.x ); if ( feu > 0 && ( feu < 8 || feu == 14 ) && bitV( casse.x, lampe ) || etat.x > .25 ) vFeu = vec3( 0. );
  #ifdef VITRE
    float brise = 0., etoile = 0.; if ( op > 0 ) { brise = bitV( etat.y, op ) ? 1. : 0.; etoile = bitV( etat.z, op ) ? 1. : 0.; if ( op >= 9 && op <= 12 && bitV( casse.x, op - 9 ) ) brise = 1.; } if ( etat.x > .5 ) brise = 1.; if ( brise > .5 && uv.x < .0005 ) cache = true; vUvV = vec3( uv.x, brise, etoile );
  #else
    vUvV = vec3( uv, ro > 0 ? 0. : f.x ); // les roues ne reçoivent pas la lumière de la salle
  #endif
  if ( cache ) p = vec3( 0. ); pV = p; nV = n; vTeinte = aTeinte; vPbr = vec4( aPbr.xyz, aPbr.w ); vIds = ivec4( lgV, feu, pi, op );
  #ifndef VITRE
    vTeinte.rgb = aTeinte.rgb; vNoV = vNoV; vPbr.z = aPbr.z;
  #endif
}
`;
/** Reflet de la rue réelle : on avance dans la carte des hauteurs (« voûte » de l'équipe lumière) et l'on peint la façade touchée. */
const RUE = /* glsl */`
float hauteurV( vec2 q ) { return texture( lyVouteT, lyVouteUv( q ) ).x; }
/** feuillage vu en reflet : vert sourd, sans fenêtres */
vec3 feuilleV( vec2 q ) { return ( lyRebond * .95 + lyRebondDir * .5 ) * vec3( .36, .46, .20 ) * ( .55 + .9 * textureLod( lyBruit, q * .43, 1. ).g ); }
vec4 rueV( vec3 p, vec3 r ) {
  if ( lyVouteP.w < .5 ) return vec4( 0. ); float courbe = 1. - smoothstep( .10, .34, length( fwidth( r ) ) ); if ( r.y > .95 ) r = normalize( vec3( r.x + .01, .95, r.z ) ); float h = max( length( r.xz ), .04 ), s = r.y / h, t = 1.5, dt = 1.25, a = 0., th = 0.; vec2 d = r.xz / h; float y0 = lySolY; bool couvert = min( min( hauteurV( p.xz + vec2( 1.2, 0. ) ), hauteurV( p.xz - vec2( 1.2, 0. ) ) ), min( hauteurV( p.xz + vec2( 0., 1.2 ) ), hauteurV( p.xz - vec2( 0., 1.2 ) ) ) ) > p.y + 2.4; // sous un arbre ou un auvent : on en sort d'abord, sinon son feuillage passe pour une façade collée à la tôle
  for ( int i = 0; i < 12; i ++ ) { t += dt; float y = p.y + s * t; if ( y > y0 + 48. || y < y0 - 1. ) break; float H = hauteurV( p.xz + d * t ); if ( couvert ) { if ( H > y + 1. ) { dt *= 1.25; continue; } couvert = false; } float k = smoothstep( -.5, 1.1, H - y ) * step( y0 + 3.2, H ); if ( k > a ) { a = k; if ( k > .5 ) { th = t; break; } } dt *= 1.25; }
  vec4 vide = couvert && s > .1 ? vec4( feuilleV( p.xz + d * 3. ), .8 * courbe ) : vec4( 0. ); bool rien = a < .02; if ( th > 0. ) { float lo = th - dt, hi = th; for ( int i = 0; i < 8; i ++ ) { float m = ( lo + hi ) * .5; if ( hauteurV( p.xz + d * m ) > p.y + s * m ) hi = m; else lo = m; } th = hi; a = 1.; } else th = t;
  vec2 q = p.xz + d * th; float y = p.y + s * th - y0; vec2 g = vec2( hauteurV( q + vec2( 1.3, 0. ) ) - hauteurV( q - vec2( 1.3, 0. ) ), hauteurV( q + vec2( 0., 1.3 ) ) - hauteurV( q - vec2( 0., 1.3 ) ) ), n = dot( g, g ) > .5 ? -normalize( g ) : -d; float h1 = hauteurV( q + d * 1.2 ), h2 = hauteurV( q + d * 2.8 ), h3 = hauteurV( q + d * 4.6 ), feuille = smoothstep( 1.1, 2.6, abs( h1 - h2 ) + abs( h2 - h3 ) ) * step( h1, y0 + 24. ), mu = smoothstep( .5, 6., dot( g, g ) ) * ( 1. - feuille ); // sans mur franc, pas de fenêtres
  vec2 b = floor( q / 14. ); float u = dot( q - ( b + .5 ) * 14., vec2( -n.y, n.x ) ); // rangée de fenêtres comptée depuis le milieu de l'immeuble : comptée depuis Bellecour, le moindre arrondi sur l'angle du mur la décalait de plusieurs mètres (lignes de niveau sur la tôle)
  vec2 dq = fwidth( q ) / 14.; float gros = 1. - smoothstep( .12, .5, max( dq.x, dq.y ) ), dy = max( fwidth( y ), .02 ); vec4 br = mix( vec4( .5 ), textureLod( lyBruit, b * .137 + .21, 0. ), gros ); vec3 mur = mix( vec3( .92, .97, 1.03 ), vec3( 1.14, 1., .80 ), br.g ) * ( .62 + .75 * br.r );
  vec2 e = vec2( u / 2.9, y / 3.35 ), de = fwidth( e ), f = abs( fract( e ) - .5 ), w = clamp( de * 1.2, .015, .4 ); float net = mu * ( 1. - smoothstep( .16, .42, max( de.x, de.y ) ) ); // fenêtres plus fines qu'un point : on n'en garde que la moyenne
  float fe = mix( .21, ( 1. - smoothstep( .17 - w.x, .17 + w.x, f.x ) ) * ( 1. - smoothstep( .31 - w.y, .31 + w.y, f.y ) ), net ) * step( 3.7, y );
  vec3 so = normalize( vec3( lySoleilDir.x, .001, lySoleilDir.z ) ), c = ( lyRebond * 1.05 + lyRebondDir * 1.9 * max( 0., dot( n, so.xz ) ) ) * mur * ( 1. - .72 * fe ); c *= mix( .5, 1., smoothstep( 3.7 - dy, 3.7 + dy, y ) );
  c = mix( c, feuilleV( q ), feuille ); float al = textureLod( lyBruit, floor( e ) * .0713 + b * .31, 0. ).b; c += ( 1. - feuille ) * lyTemps.y * vec3( 1., .70, .36 ) * ( fe * mix( .44, step( .56, al ), net ) * .42 + ( 1. - smoothstep( 3. - dy, 3. + dy, y ) ) * .55 * mix( .38, step( .45, br.b ) * smoothstep( .16 - w.x, .16 + w.x, f.x ), net * gros ) ); return rien ? vide : vec4( c, a * courbe );
}
`;
export const FRAGMENT = (rue) => defs + LECTURE + /* glsl */`
uniform sampler2D uAtlas; uniform float uPluie; uniform float uNuit;
varying vec4 vTeinte; varying vec4 vPbr; varying vec3 vFeu; varying vec3 vPosV; varying vec3 vNoV; varying vec3 vUvV; flat varying ivec4 vIds; varying float vChoc; varying vec4 vDynV;
vec2 AT( vec2 u ) { return vec2( u.x, .5 + u.y * .5 ); } // moitié haute de l'image : compteurs, caractères, girouettes ; moitié basse : enseignes, mots, autocollants
float glyphe( int k, vec2 p ) { if ( p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1. ) return 0.; vec2 c = vec2( float( k % 13 ), float( k / 13 ) ); return textureGrad( uAtlas, AT( vec2( ( c.x + mix( .10, .90, p.x ) ) / 13., .75 - ( c.y + 1. - p.y ) / 12. ) ), vec2( dFdx( p.x ) * .8 / 13., dFdx( p.y ) / 24. ), vec2( dFdy( p.x ) * .8 / 13., dFdy( p.y ) / 24. ) ).r; }
float tirage( float g, float k ) { g = floor( g * 2048. + .5 ) / 2048.; return fract( sin( g * 127.1 + k * 311.7 ) * 43758.5453 ); }
vec3 plaque( vec2 p, float g ) { // AA-123-AA, bandeaux bleus, F à gauche, 69 à droite
  vec3 bl = vec3( .80, .80, .78 ), bleu = vec3( .008, .035, .30 ); if ( p.x < .083 ) { float f = glyphe( 34, ( p - vec2( .022, .10 ) ) / vec2( .040, .38 ) ), et = smoothstep( .012, .006, abs( length( ( p - vec2( .041, .70 ) ) * vec2( 1., .2115 ) ) - .021 ) ); return mix( mix( bleu, vec3( .8 ), f ), vec3( .75, .55, .02 ), et * .8 ); }
  if ( p.x > .917 ) { float f = glyphe( 29, ( p - vec2( .925, .14 ) ) / vec2( .032, .34 ) ) + glyphe( 32, ( p - vec2( .957, .14 ) ) / vec2( .032, .34 ) ); return mix( bleu, vec3( .8 ), clamp( f, 0., 1. ) ); }
  float u = ( p.x - .10 ) / .80 * 9., e = 0.; int i = int( floor( u ) ); vec2 q = vec2( fract( u ), ( p.y - .14 ) / .72 ); int k = 33;
  if ( i < 2 || i > 6 ) k = int( floor( tirage( g, float( i ) ) * 22.99 ) ); else if ( i != 2 && i != 6 ) k = 23 + int( floor( tirage( g, float( i ) ) * 9.99 ) ); if ( i >= 0 && i < 9 ) e = glyphe( k, ( q - vec2( .06, 0. ) ) / vec2( .88, 1. ) ); return mix( bl, vec3( .01 ), e );
}
/** mot de l'image : r = rectangle (x, y du bas, largeur, hauteur) ; q = 0..1 */
float motV( vec4 r, vec2 q ) { if ( q.x <= 0. || q.x >= 1. || q.y <= 0. || q.y >= 1. ) return 0.; return texture( uAtlas, r.xy + q * r.zw ).r; }
//@LIVREES
// peinture : au soleil une teinte vive doit rester profonde ; on resserre donc les couleurs saturées
vec3 pigment( vec3 c ) { float mx = max( c.r, max( c.g, c.b ) ), mn = min( c.r, min( c.g, c.b ) ), sa = 1. - mn / max( mx, 1e-4 ); return mx * pow( c / max( mx, 1e-4 ), vec3( 1. + .7 * sa ) ) * mix( .90, .52, sa * smoothstep( .03, .30, mx ) ); }
` + TENUES + (rue ? RUE : '');
/** vêtements, casque, cheveux et peau des silhouettes (src/vehicules/mannequins.js) : c = matière, g = graine, z = rang dans la salle */
export const TENUES = /* glsl */`
vec3 tenueV( int c, float g, float pro ) {
  const vec3 V[10] = vec3[10]( vec3( .018 ), vec3( .020, .034, .085 ), vec3( .16 ), vec3( .42, .41, .39 ), vec3( .68, .66, .62 ), vec3( .16, .018, .022 ), vec3( .070, .080, .036 ), vec3( .40, .31, .20 ), vec3( .060, .105, .19 ), vec3( .42, .05, .03 ) ), B[5] = vec3[5]( vec3( .030, .048, .105 ), vec3( .016 ), vec3( .11 ), vec3( .08, .13, .23 ), vec3( .30, .23, .15 ) ), K[5] = vec3[5]( vec3( .72 ), vec3( .014 ), vec3( .46, .02, .02 ), vec3( .025, .07, .33 ), vec3( .24 ) ), H[5] = vec3[5]( vec3( .012, .010, .009 ), vec3( .045, .024, .012 ), vec3( .12, .066, .034 ), vec3( .32, .21, .095 ), vec3( .34, .33, .32 ) ), P[5] = vec3[5]( vec3( .56, .34, .24 ), vec3( .44, .25, .16 ), vec3( .28, .145, .088 ), vec3( .115, .058, .038 ), vec3( .62, .41, .31 ) );
  float r = fract( sin( g * 91.7 + float( c ) * 37.3 ) * 43758.5453 ); if ( c == 22 ) return pro > .5 ? vec3( .016, .026, .070 ) : V[ int( r * 9.99 ) ]; if ( c == 23 ) return B[ int( r * 4.99 ) ]; if ( c == 24 ) return pro > .5 ? vec3( .72 ) : K[ int( r * 4.99 ) ]; if ( c == 25 ) return H[ int( r * 4.99 ) ]; return P[ int( r * 4.99 ) ];
}
`;
/** couleur, rugosité, métal, vernis de chaque point ; pose aussi ecranV, feuK, relief (perturbation de la normale) */
export const COULEUR = /* glsl */`
lgV = vIds.x; int cV = vIds.y, opV = vIds.w; vec4 c1 = fx( F_COUL1 ), idV = fx( F_IDENT ), etV = fx( F_ETAT ), caV = fx( F_CASSE ); vec3 ecranV = vec3( 0. ), reliefV = vec3( 0. ); float feuK = 1.; bool dosV = ! gl_FrontFacing; float finV = c1.a, peint = vTeinte.a;
vec3 baseV = vTeinte.rgb * vTeinte.rgb, coulV = c1.rgb; if ( opV == 33 ) { vec4 j = fx( F_ROUES ); if ( j.y >= 0. ) baseV = j.yzw; } if ( peint > .5 ) { vec4 c2 = fx( F_COUL2 ); if ( opV == 32 && c2.a > .5 ) coulV = c2.rgb; vec4 l = livreeV( int( idV.y + .5 ), int( c2.a + .5 ), c2.rgb, vPosV, normalize( vNoV ), fx( F_GABARIT ).xyz, idV.x ); coulV = mix( coulV, l.rgb, l.a ); if ( l.a > .5 ) finV = 0.; }
coulV = pigment( coulV ); float metP = finV > .5 && finV < 2.5 ? 1. : 0.; vec3 colV = mix( baseV, baseV * coulV, peint );
float rugV = vPbr.r, metV = mix( vPbr.g, metP * .60, peint ), verV = vPbr.b, aoV = max( vPbr.a, .04 ); rugV = mix( rugV, metP > .5 ? .33 : .42, peint ); if ( finV > 2.5 ) { verV *= 1. - peint; rugV = mix( rugV, .50, peint ); }
if ( cV > 21 && cV < 27 ) { colV = tenueV( cV, idV.x + float( max( opV - 64, 0 ) ) * .137, step( .5, idV.y ) ) * ( baseV.g * 4. ); /* l'image du vêtement ne donne que ses plis */ rugV = cV == 24 ? .22 : .9; verV = cV == 24 ? .8 : 0.; metV = 0.; }
if ( cV == 15 ) colV = plaque( vUvV.xy, idV.x );
if ( cV == 17 || cV == 8 ) { vec3 a = texture2D( uAtlas, AT( vUvV.xy ) ).rgb; colV *= .2; ecranV = a * ( vUvV.z > .5 ? mix( 1.1, 1.4, uNuit ) : 0. ); }
if ( cV == 12 ) { float t = texture2D( uAtlas, AT( vec2( .5 + vUvV.x * .25, .125 + vUvV.y * .125 ) ) ).r * step( .001, vUvV.x + vUvV.y ); colV = mix( colV, vec3( .01 ), t ); feuK = 1. - t; }
if ( cV == 9 ) { float ln = fx( F_NEON ).a; int n = ln > 1.5 ? int( ln - 1.5 ) : int( tirage( idV.x, 3. ) * 7.99 ); ecranV = texture2D( uAtlas, AT( vec2( ( float( n % 3 ) + clamp( vUvV.x, .004, .996 ) ) / 3., .5 - ( float( n / 3 ) + 1. - vUvV.y ) / 32. ) ) ).rgb * mix( 2.2, 3.2, uNuit ); colV *= .1; }
if ( cV == 18 ) { // calandre : nid d'abeille, ou lames si l'option vaut 1
  vec2 g = vUvV.xy * 42., fw = fwidth( g ); float net = 1. - clamp( max( fw.x, fw.y ) * .9, 0., 1. ), m; if ( opV == 40 ) { float y = abs( fract( g.y * .62 ) - .5 ); m = smoothstep( .16, .26, y ); } else { vec2 r = vec2( 1., 1.732 ), h = r * .5, a = mod( g, r ) - h, b = mod( g - h, r ) - h, q = dot( a, a ) < dot( b, b ) ? a : b; q = abs( q ); m = smoothstep( .36, .44, max( dot( q, normalize( r ) ), q.x ) ); }
  m = mix( .38, m, net ); colV = mix( vec3( .0022 ), colV * 1.25, m ); rugV = mix( .95, rugV, m ); aoV *= mix( .35, 1., m ); }
// poussière et boue : bas de caisse, projections derrière les roues, voile sur le dessus
float bruV = bV( vPosV * 7. ) * .6 + bV( vPosV * 31. ) * .4, sale = vDynV.x, haV = max( fx( F_GABARIT ).y, .8 ), salV = 0.;
#ifndef LOIN
  { float bas = smoothstep( .54, .06, vPosV.y / min( haV, 2.2 ) + bruV * .25 - .08 ), roV = 0.; for ( int i = 0; i < 4; i ++ ) { vec4 r = fx( F_ROUE + i ); if ( r.w <= 0. || r.x * vPosV.x < 0. ) continue; vec2 d = ( vPosV.zy - r.zy ) / r.w; float k = length( d ); roV = max( roV, smoothstep( 2.3, 1.05, k + d.x * .55 - bruV * .5 ) * smoothstep( .5, .9, abs( vNoV.x ) ) ); }
  salV = sale * ( bas * ( .30 + .70 * bruV ) + roV * .55 * bruV + .14 * bruV * bruV + .20 * smoothstep( .7, 1., vNoV.y ) * bruV ); }
#else
  salV = sale * smoothstep( .5, .08, vPosV.y / haV ) * .5;
#endif
salV = clamp( salV, 0., .92 ) * ( 1. - .6 * uPluie ); if ( cV > 0 && cV != 15 ) salV *= .35; colV = mix( colV, vec3( .17, .145, .115 ), salV ); rugV = mix( rugV, .92, salV ); metV *= 1. - salV; verV *= 1. - salV * .95;
#ifndef LOIN
{ // rouille et vernis passé des vieilles voitures
  float ro = idV.w; if ( ro > .01 ) { float n = bV( vPosV * 5.3 + 11. ) * .6 + bV( vPosV * 17. ) * .4, k = smoothstep( .82 - .36 * ro, .92 - .30 * ro, n + .22 * smoothstep( .5, .1, vPosV.y ) ) * peint; colV = mix( colV, mix( vec3( .16, .055, .018 ), vec3( .07, .028, .012 ), bV( vPosV * 60. ) ), k ); rugV = mix( rugV, .9, k ); metV *= 1. - k; verV *= 1. - max( k, ro * .55 * smoothstep( .6, 1., vNoV.y ) * peint ); }
  // tôle froissée et rayures
  // tôle froissée : plis seulement ; la peinture ne souffre qu'aux points de contact (zones rangées avec les impacts, rayon négatif)
  float zone = smoothstep( .05, .85, vChoc ), ray = caV.z, tou = 0.; int nI = int( caV.y + .5 ); vec3 nT = normalize( vNoV + 1e-4 );
  for ( int i = 0; i < 16; i ++ ) { if ( i >= nI ) break; vec4 im = fx( F_IMPACT + i ); if ( im.w >= 0. ) continue; vec3 d = vPosV - im.xyz; float r = length( d ) / - im.w; if ( r > 1.3 ) continue; tou = max( tou, 1. - smoothstep( .15, 1., r + ( bV( vPosV * 7. + float( i ) * 5. ) - .5 ) * .7 ) ); }
  tou = max( tou, ray * .5 * smoothstep( .62, .80, bV( vPosV * 1.7 + 4. ) ) * smoothstep( .6, .9, abs( vNoV.x ) ) );
  if ( tou > .01 && peint > .1 ) { // sens du frottement : l'avancée de la voiture couchée sur la tôle ; en bout, presque vertical
    vec3 tT = vec3( .12, .10, 1. ); tT -= nT * dot( nT, tT ); tT = mix( vec3( .35, 1., 0. ) - nT * dot( nT, vec3( .35, 1., 0. ) ), tT, smoothstep( .35, .75, length( tT ) ) ); tT = normalize( tT + 1e-4 ); vec3 bT = cross( nT, tT ); float a = dot( vPosV, tT ), b = dot( vPosV, bT ), fin = 0., pr = clamp( 1. - max( fwidth( b ), fwidth( a ) * .1 ) * 210., 0., 1. );
    for ( int i = 0; i < 2; i ++ ) { float f = float( i ), k = bV( vec3( a * ( 13. + 9. * f ), b * ( 190. + 110. * f ), 3. + f * 7. ) ), m = bV( vec3( a * 5., b * 26., 11. + f * 3. ) ); fin = max( fin, smoothstep( .74, .86, k ) * smoothstep( .56 - .26 * tou, .70 - .20 * tou, m ) ); }
    float g = bV( vPosV * 19. ) * .62 + bV( vPosV * 71. ) * .38, ap = smoothstep( .80 - .34 * tou, .84 - .34 * tou, g ) * smoothstep( .25, .6, tou ), nu = smoothstep( .88 - .30 * tou, .92 - .30 * tou, g ) * smoothstep( .55, .9, tou ); fin *= mix( .35, 1., pr ) * smoothstep( .02, .25, tou );
    float q0 = max( fin * .75, ap ) * peint; colV = mix( colV, mix( vec3( .165, .17, .175 ), vec3( .24, .235, .22 ), fin * ( 1. - ap ) ), q0 ); verV *= 1. - q0; rugV = mix( rugV, .62, q0 ); metV *= 1. - q0; nu *= peint; colV = mix( colV, vec3( .30, .30, .31 ), nu ); metV = mix( metV, .85, nu ); rugV = mix( rugV, .40, nu ); reliefV += ( nT * 0. + tT * ( bV( vec3( a * 30., b * 150., 2. ) ) - .5 ) ) * nu * .5; }
  if ( zone > .01 ) { colV *= 1. - .30 * zone * bV( vPosV * 13. );
    if ( zone > .02 ) { vec3 q = vPosV * vec3( 7., 9., 5. ), q2 = vPosV * 19.; float e = .16, b0 = pliV( q ), b1 = bV( q2 ); reliefV += ( vec3( pliV( q + vec3( e, 0, 0 ) ) - b0, pliV( q + vec3( 0, e, 0 ) ) - b0, pliV( q + vec3( 0, 0, e ) ) - b0 ) * 1.9 + vec3( bV( q2 + vec3( e, 0, 0 ) ) - b1, bV( q2 + vec3( 0, e, 0 ) ) - b1, bV( q2 + vec3( 0, 0, e ) ) - b1 ) * .6 ) * zone; } }
  // impacts de balles : trou noir, tôle nue autour, peinture écaillée
  for ( int i = 0; i < 16; i ++ ) { if ( i >= nI ) break; vec4 im = fx( F_IMPACT + i ); if ( im.w < 0. ) continue; vec3 d = vPosV - im.xyz; float r = length( d ) / max( im.w, .004 ); if ( r > 3.2 ) continue; float a = bV( d * 170. + float( i ) * 7. ), k1 = smoothstep( 1.15, .85, r ), k2 = smoothstep( 1.7 + a * 1.3, 1.3 + a * 1.2, r ); colV = mix( colV, vec3( .36, .36, .37 ), k2 ); metV = mix( metV, .9, k2 ); rugV = mix( rugV, .42, k2 ); verV *= 1. - k2; colV = mix( colV, vec3( .002 ), k1 ); metV *= 1. - k1; aoV *= 1. - k1; reliefV += d / max( im.w, .004 ) * smoothstep( 2.6, 1.2, r ) * ( 1. - k1 ) * .5; }
}
#endif
if ( etV.x > .01 ) { // brûlé : la peinture cloque, noircit, puis la rouille orangée des carcasses
  float n = bV( vPosV * 3.1 ) * .55 + bV( vPosV * 12. ) * .3 + bV( vPosV * 45. ) * .15, k = smoothstep( n - .10, n + .22, etV.x * 1.25 ); vec3 ch = mix( vec3( .010, .009, .009 ), vec3( .060, .052, .047 ), bV( vPosV * 21. ) ); ch = mix( ch, vec3( .17, .085, .040 ), smoothstep( .52, .74, bV( vPosV * 4.7 + 3. ) ) * smoothstep( .85, 1., etV.x ) * .75 ); ch = mix( ch, vec3( .26, .25, .24 ), smoothstep( .66, .80, bV( vPosV * 8.3 + 9. ) ) * .55 ); colV = mix( colV, ch, k ); rugV = mix( rugV, .96, k ); metV *= 1. - k; verV *= 1. - k; ecranV *= 1. - k; }
// salle éclairée la nuit : tout ce qui est dans la caisse d'un bus ou d'une rame ; de loin, les vitres peintes s'allument
vec3 lumV = vec3( 0. ); { vec4 inV = fx( F_NEON ); if ( inV.a > .5 && vUvV.z > .5 && uNuit > .02 && etV.x < .1 ) { vec3 gV = fx( F_GABARIT ).xyz, aV2 = abs( vPosV ); vec3 so = vNoV * sign( vPosV );
  float dehors = max( step( .3, so.x ) * step( gV.x * .5 - .34, aV2.x ), step( .3, so.z ) * step( gV.z * .5 - .95, aV2.z ) ); if ( dosV ) dehors = 0.; float dans = ( 1. - dehors ) * step( .34, vPosV.y ) * step( vPosV.y, gV.y - .22 );
  float verre = step( vPbr.r, .085 ) * step( dot( vTeinte.rgb, vec3( .3333 ) ), .30 ) * step( .9, vPosV.y ) * dehors; // vitres peintes des versions lointaines
  lumV = inV.rgb * uNuit * ( dans * ( colV * .80 + .012 ) * mix( .55, 1.15, smoothstep( .5, gV.y - .5, vPosV.y ) ) * mix( .5, 1., aoV )
  #ifdef LOIN
    + verre * .30
  #endif
  ); } }
if ( vDynV.y > .002 && fx( F_GABARIT ).y > 15. ) { float hV = vPosV.y - 4.6; lumV += colV * vec3( 1., .60, .26 ) * vDynV.y * ( .22 + 1.7 * exp( - max( hV, 0. ) * .15 ) ) * step( - .2, hV ) * mix( .22, 1.5, uNuit ); } // toile d'une montgolfière, brûleur allumé
if ( dosV ) { float salleV = step( .5, fx( F_NEON ).a ); /* bus et rames : parois claires */ int pV = vIds.z; bool tole = pV == 1 || pV == 2 || pV == 7 || pV == 8; colV = mix( colV, mix( tole ? colV * .42 + .012 : mix( vec3( .020 ), vec3( .24, .242, .238 ), salleV ), mix( vec3( .13, .13, .125 ), vec3( .38, .38, .37 ), salleV ), tole ? 0. : smoothstep( .60, .68, vPosV.y / haV ) ) * ( 1. - .8 * etV.x ), peint ); /* dessous du capot, dos d'un pare-chocs : la teinte de la caisse, sans vernis */ verV = 0.; rugV = max( rugV, .85 ); metV *= .3; }
diffuseColor.rgb = colV; diffuseColor.a = 1.;
`;
