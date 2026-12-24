// Morceaux de shaders partagés par tous les matériaux du jeu (et réutilisables ailleurs : R.glsl).
// Convention : tout ce qui commence par « ly » appartient à l'équipe lumière.

/** Uniformes communs, bruit, brume. Utilisable dans n'importe quel shader : demande `vLyM` (position monde) seulement pour lyBrumeIci. */
export const COMMUN = /* glsl */`
/** pas un nombre, ou infini : regardé par ses bits, un compilateur pressé supprime isnan() */
bool lyFou( highp float x ) { return ( floatBitsToUint( x ) & 0x7f800000u ) == 0x7f800000u; }
uniform vec4 lyTemps;      // temps (s), nuit, mouillé, pluie
uniform vec3 lySoleilDir;  // vers le soleil (ou la lune), repère monde
uniform vec3 lyBrumeA, lyBrumeB, lyBrumeC; // couleur de l'air : dos au soleil, de côté, vers le soleil
uniform vec4 lyBrumeP;     // densité au niveau yRef, 1 / hauteur d'échelle, yRef, part maximale
uniform highp sampler2D lyBruit;
varying highp vec3 vLyM;
uniform vec4 lyOmbreR; // flou minimal des ombres (m), étalement selon la distance, force, décalage du bruit d'une image à l'autre
float lyIgn( vec2 p ) { p += lyOmbreR.w; return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
uniform vec4 lyBrumeQ; uniform vec3 lyBrumeF; // nappe de brouillard (densité, 1 / hauteur, niveau, -) et sa couleur
uniform sampler2D lyNuageT; uniform vec4 lyNuageP; // ombre des nuages (carte répétée tous les 24 km) ; altitude de leur base, force, décalage du vent
float lyNuage( vec3 p ) { return lyNuageP.y <= 0. ? 1. : mix( 1., texture( lyNuageT, ( p.xz + lyNuageP.zw + lySoleilDir.xz / max( lySoleilDir.y, .12 ) * ( lyNuageP.x - p.y ) ) / 24000. ).r, lyNuageP.y * .92 ); }
float lyCouche( float cy, float dy, float L, vec4 P ) { float a = dy * P.y * L, m = abs( a ) > 1e-3 ? ( 1. - exp( - a ) ) / a : 1. - .5 * a; return P.x * L * m * exp( - P.y * ( cy - P.z ) ); }
void lyBrumes( vec3 cam, vec3 p, out vec3 air, out vec3 T ) { // couleur de l'air traversé et part de lumière qui passe : le bleu s'éteint d'abord, les lointains bleuissent
  vec3 d = p - cam; float L = length( d ); d /= max( L, 1e-3 ); float f = lyCouche( cam.y, d.y, L, lyBrumeP ), g = lyBrumeQ.x > 0. ? lyCouche( cam.y, d.y, L, lyBrumeQ ) : 0., mu = dot( d, lySoleilDir );
  // au fond d'une rue, quand le soleil est bas, l'air est à l'ombre des immeubles : il ne s'embrase qu'au-dessus des toits et dans les lointains
  float li = max( smoothstep( 22., 60., max( cam.y, p.y ) - lyBrumeP.z ), .10 + .45 * smoothstep( 150., 900., L ) + .45 * smoothstep( 900., 4000., L ) ); li = mix( li, 1., smoothstep( .28, .62, lySoleilDir.y ) );
  air = mix( mix( lyBrumeA, lyBrumeB, smoothstep( -1., .35, mu ) * ( .35 + .65 * li ) ), lyBrumeC, pow( max( mu, 0. ), 7. ) * li ); if ( g > 0. ) air = mix( air, lyBrumeF * ( .85 + .6 * pow( max( mu, 0. ), 5. ) ), g / ( f + g + 1e-5 ) );
  T = max( exp( - f * vec3( .80, .97, 1.26 ) - g ), vec3( 1. - lyBrumeP.w ) );
}
vec4 lyAir( vec3 cam, vec3 p ) { vec3 a, T; lyBrumes( cam, p, a, T ); return vec4( a, 1. - T.g ); } // rgb = couleur de l'air, a = part de brume
vec3 lyVoile( vec3 c, vec3 cam, vec3 p ) { vec3 a, T; lyBrumes( cam, p, a, T ); return c * T + a * ( 1. - T ); }
`;

export const COLLINE = /* glsl */`/** une colline ou une tour à plus de 300 m dans la direction du soleil : les cascades proches ne la voient pas, celle de la ville si. Au-dessus de 21°, rien de tel à Lyon. */
float lyColline( vec3 p ) {
  #if LY_CASCADES > 1
    if ( lySoleilDir.y > .36 ) return 1.;
    vec3 c = ( lyOmbreM[ LY_CASCADES - 1 ] * vec4( p + lySoleilDir * 300., 1. ) ).xyz; vec2 e = abs( c.xy * LY_ATLAS - LY_CASE( ( LY_CASCADES - 1 ) ) - .5 ); if ( max( e.x, e.y ) > .5 - lyOmbreP[ LY_CASCADES - 1 ].y * 2. ) return 1.;
    vec2 r = vec2( 1., LY_ATLAS.x / LY_ATLAS.y ) * lyOmbreP[ LY_CASCADES - 1 ].z * 1.5; return .25 * ( texture( lyOmbreT, vec3( c.xy + r * vec2( 1., .4 ), c.z ) ) + texture( lyOmbreT, vec3( c.xy + r * vec2( -.4, 1. ), c.z ) ) + texture( lyOmbreT, vec3( c.xy - r * vec2( 1., .4 ), c.z ) ) + texture( lyOmbreT, vec3( c.xy + r * vec2( .4, -1. ), c.z ) ) );
  #else
    return 1.;
  #endif
}
`;
/** Ombres en cascade : un seul atlas 2 x 2, comparaison matérielle, pénombre estimée selon la distance de l'obstacle. */
export const OMBRES = /* glsl */`
#define LY_OMBRES_FAITES
uniform highp sampler2DShadow lyOmbreT;
uniform mat4 lyOmbreM[ LY_CASCADES ];
uniform vec4 lyOmbreP[ LY_CASCADES ]; // taille d'un texel (m), marge utile, texel en uv d'atlas, 1 / profondeur (m)
float lyTap( vec3 c ) { return texture( lyOmbreT, c ); }
${COLLINE}const vec2 LY_RAP = vec2( 1., LY_ATLAS.x / LY_ATLAS.y ); // l'atlas n'est pas carré
float lyCascade( int i, vec3 p, vec3 n, float nl, float phi ) {
  vec4 P = lyOmbreP[ i ];
  float ec = P.x > 1. ? .4 * P.x : P.x; // la cascade de la ville a des texels de 2 m : on décale moins, sinon les ombres rétrécissent
  vec3 c = ( lyOmbreM[ i ] * vec4( p + n * ec * ( 1.2 + 2.2 * ( 1. - nl ) ) + lySoleilDir * ec * .6, 1. ) ).xyz;
  float uvm = P.z / P.x; // uv d'atlas par mètre
  float r = lyOmbreR.x; vec2 g = vec2( cos( phi ), sin( phi ) ); // une seule direction tirée au sort, puis tournée : ni cosinus ni sinus dans les boucles
  #if LY_TAPS > 9
  if ( lyOmbreR.y > 0. && i < 2 ) { // distance de l'obstacle, encadrée par quelques comparaisons décalées vers le soleil
    float a = 0., b = 0.; vec2 h = g;
    for ( int k = 0; k < 4; k ++ ) { vec2 o = h * .16 * uvm * LY_RAP; h = vec2( - h.y, h.x ); a += lyTap( vec3( c.xy + o, c.z LY_VERS 2.5 * P.w ) ); b += lyTap( vec3( c.xy - o * 1.9, c.z LY_VERS 11. * P.w ) ); }
    r += lyOmbreR.y * ( ( 1. - a * .25 ) * 2.5 + ( 1. - b * .25 ) * 12. );
  }
  #endif
  r = max( r * uvm, P.z * 1.35 );
  float s = 0.;
  #if LY_TAPS > 9
  { // le centre et quatre points du bord : presque partout ils sont d'accord (plein soleil ou pleine ombre) et on s'arrête là ; seule la pénombre paie toutes les lectures
    vec2 h = vec2( g.x * .7071 - g.y * .7071, g.x * .7071 + g.y * .7071 ) * r * .94; float q = lyTap( c ); for ( int k = 0; k < 4; k ++ ) { q += lyTap( vec3( c.xy + LY_RAP * h, c.z ) ); h = vec2( - h.y, h.x ); }
    if ( q < .01 ) return 0.; if ( q > 4.99 ) return 1.;
  }
  #endif
  for ( int k = 0; k < LY_TAPS; k ++ ) { s += lyTap( vec3( c.xy + LY_RAP * g * sqrt( ( float( k ) + .5 ) / float( LY_TAPS ) ) * r, c.z ) ); g = vec2( - g.x * .737369 - g.y * .675490, g.x * .675490 - g.y * .737369 ); }
  return s / float( LY_TAPS );
}
/** une seule lecture : le point est-il au soleil ? */
float lyUn( vec3 p ) { for ( int i = 0; i < LY_CASCADES; i ++ ) { vec3 c = ( lyOmbreM[ i ] * vec4( p, 1. ) ).xyz; vec2 e = abs( c.xy * LY_ATLAS - LY_CASE( i ) - .5 ); if ( max( e.x, e.y ) < .5 - lyOmbreP[ i ].y ) return texture( lyOmbreT, c ) * ( i < LY_CASCADES - 1 ? lyColline( p ) : 1. ); } return 1.; }
/** 1 = au soleil, 0 = à l'ombre. n = normale géométrique (monde) */
float lyOmbre( vec3 p, vec3 n ) {
  float nl = dot( n, lySoleilDir ); nl = clamp( nl, 0., 1. );
  float phi = lyIgn( gl_FragCoord.xy ) * 6.2831853;
  float s = 1.;
  for ( int i = 0; i < LY_CASCADES; i ++ ) {
    vec2 q = ( lyOmbreM[ i ] * vec4( p, 1. ) ).xy * LY_ATLAS - LY_CASE( i );
    vec2 e = abs( q - .5 ); float b = ( .5 - lyOmbreP[ i ].y ) - max( e.x, e.y );
    if ( b > 0. ) {
      s = lyCascade( i, p, n, nl, phi );
      #if LY_CASCADES > 1
      if ( b < .035 ) { float k = 1.; if ( i + 1 < LY_CASCADES ) k = lyCascade( i + 1, p, n, nl, phi ); s = mix( k, s, smoothstep( 0., .035, b ) ); }
      #else
      s = mix( 1., s, smoothstep( 0., .06, b ) );
      #endif
      if ( i < LY_CASCADES - 1 && s > .01 ) s *= lyColline( p );
      break;
    }
  }
  return mix( 1., s, lyOmbreR.z ) * lyNuage( p );
}
`;

/** Voûte : pour chaque point du sol autour de la caméra, la part de ciel vue et la hauteur des toits. Donne la pénombre des rues étroites. */
export const VOUTE = /* glsl */`
uniform highp sampler2D lyVouteT;  // hauteur du dessus, ciel vu depuis le sol, hauteur du sol, hauteur des toits alentour
uniform vec4 lyVouteP, lyVouteL, lyVouteQ; // près, loin : x ouest, z sud, 1 / côté, actif ; part de la texture occupée par chacun
uniform vec3 lyRebond, lyRebondDir; // lumière renvoyée par les façades, et surplus côté ensoleillé
float lySolY = 0., lyArbre = 0.; // hauteur du sol sous le point, d'après la voûte ; 1 sous un couvert haut (feuillage : la pluie finit par passer), 0 à découvert ou sous un auvent
vec2 lyVouteUv( vec2 q ) { return clamp( vec2( q.x - lyVouteP.x, lyVouteP.y - q.y ) * lyVouteP.z, .004, .996 ) * lyVouteQ.xy; } // dans les 300 m proches
vec4 lyVLit( vec2 q, out float k ) { vec2 a = vec2( q.x - lyVouteP.x, lyVouteP.y - q.y ) * lyVouteP.z, b = min( a, 1. - a ); float n = lyVouteP.w * smoothstep( 0., .06, min( b.x, b.y ) ); vec4 v = vec4( 0. ); k = 1.; if ( n > 0. ) v = texture( lyVouteT, lyVouteUv( q ) ); if ( n < 1. ) { vec2 c = vec2( q.x - lyVouteL.x, lyVouteL.y - q.y ) * lyVouteL.z, d = min( c, 1. - c ); float m = lyVouteL.w * smoothstep( 0., .05, min( d.x, d.y ) ); if ( m > 0. ) v = mix( texture( lyVouteT, vec2( c.x * lyVouteQ.z, lyVouteQ.y + c.y * lyVouteQ.w ) ), v, n ); k = max( n, m ); } return v; }
/** clarté que les lampes lointaines posent sur les rues et le bas des murs (éclairement), là où la grille des lampes proches s'arrête. Peinte par lueurs.js. */
vec3 lyLueurs( vec3 p, float ny, vec4 grille ) {
  vec2 c = vec2( p.x - lyVouteL.x, lyVouteL.y - p.z ) * lyVouteL.z, d = min( c, 1. - c ); float m = lyVouteL.w * smoothstep( 0., .06, min( d.x, d.y ) ); if ( m <= 0. ) return vec3( 0. );
  if ( grille.w > 0. ) { vec2 e = abs( ( p.xz - grille.xy ) * grille.z / grille.w - .5 ); m *= smoothstep( .40, .5, max( e.x, e.y ) ); if ( m <= 0. ) return vec3( 0. ); }
  float h = max( p.y - lySolY, 0. ); return texture( lyVouteT, vec2( c.x * lyVouteQ.z, lyVouteQ.y + lyVouteQ.w + c.y * lyVouteQ.w ) ).rgb * ( m * exp( - max( h - 3.5, 0. ) * .13 ) * ( ny > .4 ? smoothstep( 7., 3.5, h ) : .42 ) );
}
/** x = part de ciel vue par la surface, y = 1 à découvert (la pluie tombe), z = part du reflet (direction r) bouchée par les immeubles */
vec3 lyVoute( vec3 p, vec3 n, vec3 r, float rug ) {
  float k; vec4 v = lyVLit( p.xz + n.xz * 1.1, k ); if ( k <= 0. || v.x < -900. ) return vec3( 1., 1., 0. );
  lySolY = v.z; lyArbre = smoothstep( 4.2, 5.4, v.x - p.y ) * smoothstep( 27., 22., v.x - p.y ); float s0 = clamp( 1. - v.y, 0., .98 ), h0 = v.w - v.z, s = 0.;
  if ( h0 > .3 && s0 > .01 ) { float d = h0 * sqrt( 1. - s0 * s0 ) / s0, h = max( v.w - p.y, 0. ); s = h / sqrt( h * h + d * d ); }
  float mur = s, hor = max( length( r.xz ), .05 );
  #ifdef LY_ECRAN
  if ( rug < .55 ) { float t = 0.; vec2 e = r.xz / hor; for ( int i = 0; i < 3; i ++ ) { 
    #ifdef LY_LARGE
      float q = i == 0 ? 18. : i == 1 ? 48. : 105.;
    #else
      float q = i == 0 ? 7. : i == 1 ? 17. : 38.;
    #endif
    t = max( t, ( texture( lyVouteT, lyVouteUv( p.xz + n.xz + e * q ) ).x - p.y ) / q ); } mur = mix( t / sqrt( 1. + t * t ), s, smoothstep( .3, .55, rug ) ); }
  #endif
  float l = .05 + .5 * rug; mur = 1. - smoothstep( mur - l, mur + l, r.y + l * .5 ); mur *= smoothstep( .02, .12, s + s0 );
  return mix( vec3( 1., 1., 0. ), vec3( 1. - s, 1. - smoothstep( 2.1, 3.2, v.x - p.y ), mur ), k );
}
/** ce que renvoie une façade d'en face quand on n'a pas mieux : travées de fenêtres sombres, étages, sol */
float lyFacade( vec3 p, vec3 r, float rug ) {
  float h = max( length( r.xz ), .12 ), d = 9. / h, sol = r.y < 0. ? max( p.y - lySolY, 0. ) / - r.y : 1e3, net = 1. - smoothstep( .22, .5, rug ); if ( net <= 0. ) return .78; if ( sol < d ) return mix( .78, .5, net ); vec3 q = p + r * d; vec2 e = abs( r.x ) > abs( r.z ) ? vec2( q.z, q.y ) : vec2( q.x, q.y ); e.y -= lySolY;
  
  #ifdef LY_LARGE
    rug += .3;
  #endif
  vec2 f = abs( fract( e / vec2( 2.9, 3.35 ) ) - .5 ); float l = .02 + rug * .5; float b = ( 1. - smoothstep( .20 - l, .20 + l, f.x ) ) * ( 1. - smoothstep( .32 - l, .32 + l, f.y ) );
  float t = texture( lyBruit, floor( e / vec2( 11.6, 99. ) ) * .137 + .21 ).r; return mix( .78, ( .72 + .7 * t ) * ( 1. - .72 * b ), net );
}
`;

/** Lumières de la nuit : grille horizontale centrée sur la caméra, 8 lampes au plus par case, lues dans une petite texture. */
export const LAMPES = /* glsl */`
uniform highp sampler2D lyLampesT; uniform vec4 lyGrille; // coin x, coin z, 1 / case, nombre de cases par côté (0 = aucune lampe allumée)
#define LY_LT 256
vec4 lyLit( int k ) { return texelFetch( lyLampesT, ivec2( k % LY_LT, k / LY_LT ), 0 ); }
// éclairs : lumières brèves (tirs, explosions, feux), quelques-unes à la fois, sans grille
uniform int lyEclN; uniform vec4 lyEclA[ LY_ECLAIRS ], lyEclB[ LY_ECLAIRS ], lyEclC[ LY_ECLAIRS ]; // lieu et 1 / portée², couleur et netteté du faisceau, direction et cosinus
uniform float lyJourC; // part gardée par les lumières artificielles : 0,14 en plein jour, 1 la nuit
uniform vec4 lyDedans; uniform vec3 lyBoiteA, lyBoiteB; // intérieur : lumière d'ambiance (luminance d'un mur blanc), part 0..1 ; la pièce (dehors, tout reste éclairé normalement)
#ifdef LY_INTERIEUR
#define lyInt( p ) 1.
#else
float lyInt( vec3 p ) { if ( lyDedans.a <= 0. ) return 0.; vec3 a = step( lyBoiteA, p ) * step( p, lyBoiteB ); return lyDedans.a * a.x * a.y * a.z; }
#endif
`;

/** Ombre du soleil au sommet (pas de gl_FragCoord) : pour des fumées, des herbes, des petits objets. Demande COMMUN et les uniformes de OMBRES. */
export const OMBRE_SOMMET = /* glsl */`
#ifndef LY_OMBRES_FAITES
uniform highp sampler2DShadow lyOmbreT; uniform mat4 lyOmbreM[ LY_CASCADES ]; uniform vec4 lyOmbreP[ LY_CASCADES ];
${COLLINE}
#endif
float lyOmbreSommet( vec3 p ) {
  for ( int i = 0; i < LY_CASCADES; i ++ ) { vec2 q = ( lyOmbreM[ i ] * vec4( p, 1. ) ).xy * LY_ATLAS - LY_CASE( i ), e = abs( q - .5 );
    if ( max( e.x, e.y ) < .5 - lyOmbreP[ i ].y ) { vec3 c = ( lyOmbreM[ i ] * vec4( p + lySoleilDir * lyOmbreP[ i ].x * 2., 1. ) ).xyz; float r = max( lyOmbreP[ i ].z * 1.5, .07 * lyOmbreP[ i ].z / lyOmbreP[ i ].x );
      return mix( 1., .25 * ( texture( lyOmbreT, vec3( c.xy + vec2( r, r * .4 ), c.z ) ) + texture( lyOmbreT, vec3( c.xy + vec2( - r * .4, r ), c.z ) ) + texture( lyOmbreT, vec3( c.xy - vec2( r, r * .4 ), c.z ) ) + texture( lyOmbreT, vec3( c.xy + vec2( r * .4, - r ), c.z ) ) ), lyOmbreR.z ) * lyNuage( p ) * ( i < LY_CASCADES - 1 ? lyColline( p ) : 1. ); } }
  return lyNuage( p );
}
`;

/** Éclairage simple d'une surface mate, pour les shaders hors bibliothèque (décalques, herbes…). Demande COMMUN, OMBRES (ou OMBRE_SOMMET), VOUTE et LAMPES.
 *  Rend la luminance d'une surface blanche ; multiplier par la couleur. s = part de soleil reçue (lyOmbre ou lyOmbreSommet), v = part de ciel vue (lyVoute().x). */
export const SIMPLE = /* glsl */`
uniform vec3 lySoleilC, lyCielC, lySolC; // éclairement du soleil, du ciel, lumière renvoyée par le sol
vec3 lyArtificiel( vec3 p, vec3 n ) { vec3 e = vec3( 0. ); int G = int( lyGrille.w );
  if ( G > 0 ) { ivec2 cs = ivec2( floor( ( p.xz - lyGrille.xy ) * lyGrille.z ) ); if ( cs.x >= 0 && cs.y >= 0 && cs.x < G && cs.y < G ) { int k0 = ( cs.y * G + cs.x ) * 2;
    for ( int k = 0; k < LY_LAMPES; k ++ ) { vec4 bl = lyLit( k0 + k / 4 ); int id = int( bl[ k & 3 ] ); if ( id < 0 ) break; vec4 a = lyLit( id ), b = lyLit( id + 1 ), c = lyLit( id + 2 ); vec3 d = a.xyz - p; float d2 = dot( d, d ), q = d2 * a.w; if ( q >= 1. ) continue;
      vec3 l = d * inversesqrt( max( d2, 1e-4 ) ); float f = 1. - q * q, sp = clamp( ( dot( - l, c.xyz ) - c.w ) * b.w, 0., 1. ); e += b.rgb * ( f * f * sp * sp / ( d2 + min( 14., .03 / a.w ) ) * max( dot( n, l ), 0. ) ); } } }
  for ( int k = 0; k < LY_ECLAIRS; k ++ ) { if ( k >= lyEclN ) break; vec4 a = lyEclA[ k ]; vec3 d = a.xyz - p; float d2 = dot( d, d ), q = d2 * a.w; if ( q >= 1. ) continue; vec3 l = d * inversesqrt( max( d2, 1e-4 ) ); float f = 1. - q * q, sp = clamp( ( dot( - l, lyEclC[ k ].xyz ) - lyEclC[ k ].w ) * lyEclB[ k ].w, 0., 1. ); e += lyEclB[ k ].rgb * ( f * f * sp * sp / ( d2 + .20 ) * max( dot( n, l ), 0. ) ); }
  return e; }
vec3 lyEclaire( vec3 p, vec3 n, float s, float v ) {
  float de = lyInt( p ); vec3 e = ( lySoleilC * ( max( dot( n, lySoleilDir ), 0. ) * s ) + mix( lySolC, lyCielC, n.y * .5 + .5 ) * v ) * ( 1. - de ) + lyArtificiel( p, n );
  return e * .31830989 + mix( lyRebond * ( 1. - v ), lyDedans.rgb, de );
}
`;

/** Écran précédent : occlusion fine calculée sur l'image d'avant (donc appliquée à la seule lumière ambiante) et reflets en espace écran. */
export const ECRAN = /* glsl */`
uniform highp sampler2D lyAoT;    // occlusion, profondeur linéaire (demi-définition, image précédente)
uniform highp mat4 lyVPav;        // projection * vue de l'image précédente
uniform vec4 lyAoP;               // largeur, hauteur, actif, taille d'un point vue de la caméra (rad)
/** Le point vient d'être découvert (une voiture passe) ou entre dans le champ : on interroge les voisins de même profondeur ; à défaut, une valeur moyenne plutôt qu'aucune ombre. */
float lyAoPres( vec2 q, float z ) {
  float s = 0., w = 0.; ivec2 m = ivec2( lyAoP.xy ) - 1;
  for ( int k = 0; k < 16; k ++ ) { float a = float( k ) * 2.39996323, r = 2.5 + 1.15 * float( k ); vec2 t = texelFetch( lyAoT, clamp( ivec2( q + vec2( cos( a ), sin( a ) ) * r ), ivec2( 0 ), m ), 0 ).xy; float e = ( t.y - z ) / z, b = exp( - e * e * 220. ) / r; s += t.x * b; w += b; }
  #ifdef OPAQUE
    return mix( .66, s / max( w, 1e-5 ), min( 1., w * 10. ) );
  #else
    return mix( 1., s / max( w, 1e-5 ), min( 1., w * 4. ) );
  #endif
}
float lyAo( vec3 p ) {
  if ( lyAoP.z < .5 ) return 1.;
  vec4 h = lyVPav * vec4( p, 1. ); if ( h.w <= 0. ) return 1.; vec2 uv = clamp( h.xy / h.w * .5 + .5, 0., 1. );
  vec2 q = uv * lyAoP.xy - .5, f = fract( q ); ivec2 i = ivec2( floor( q ) ), m = ivec2( lyAoP.xy ) - 1; float s = 0., w = 0.;
  for ( int k = 0; k < 4; k ++ ) { ivec2 o = ivec2( k & 1, k >> 1 ); vec2 t = texelFetch( lyAoT, clamp( i + o, ivec2( 0 ), m ), 0 ).xy;
    float z = abs( t.y - h.w ) / h.w, a = ( o.x == 1 ? f.x : 1. - f.x ) * ( o.y == 1 ? f.y : 1. - f.y ) * exp( - z * z * 900. ); s += t.x * a; w += a; }
  float k = min( 1., w * 6. ); s = s / max( w, 1e-4 ); return k > .99 ? s : mix( lyAoPres( q, h.w ), s, k );
}
#ifdef LY_CONTACT
/** ombre de contact : quelques pas vers le soleil dans la profondeur de l'image d'avant ; rattrape les petits reliefs que les cascades lointaines ne voient plus */
float lyContact( vec3 p, vec3 n ) {
  if ( lyAoP.z < .5 ) return 1.; float d = distance( cameraPosition, p ), portee = clamp( d * .03, .10, 1.5 ), j = lyIgn( gl_FragCoord.xy + 3. ); if ( d > 160. ) return 1.; vec3 o = p + n * ( .005 + d * .0010 );
  for ( int i = 0; i < LY_CONTACT; i ++ ) { float t = ( float( i ) + j ) / float( LY_CONTACT ); vec3 q = o + lySoleilDir * ( portee * t ); vec4 h = lyVPav * vec4( q, 1. ); vec2 u = h.xy / h.w * .5 + .5; if ( u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1. ) break; float z = textureLod( lyAoT, u, 0. ).y, e = h.w - z;
    // l'obstacle doit dépasser du plan de la surface : un sol vu en rasant ne se fait pas d'ombre à lui-même
    if ( e > .003 * h.w + .008 && e < .12 + portee * .5 && dot( cameraPosition + ( q - cameraPosition ) * ( z / h.w ) - p, n ) > .008 + d * ( .0006 + 1.3 * lyAoP.w ) ) return mix( t * t, 1., smoothstep( 110., 160., d ) ); }
  return 1.;
}
#endif
#ifdef LY_REFLETS
uniform highp sampler2D lyAvantT; // couleur de l'image précédente, avec niveaux flous
/** reflet en espace écran : rgb + confiance. r = direction monde, rug = rugosité */
vec4 lyReflet( vec3 p, vec3 n, vec3 r, float rug ) {
  if ( lyAoP.z < .5 ) return vec4( 0. );
  vec3 o = p + n * .04; 
  #ifdef LY_LARGE
    float portee = 260.;
  #else
    float portee = 60.;
  #endif
 
  vec4 a = lyVPav * vec4( o, 1. ), b = lyVPav * vec4( o + r * portee, 1. ); if ( b.w < .3 ) b = mix( a, b, ( a.w - .3 ) / ( a.w - b.w ) );
  vec3 A = vec3( a.xy / a.w * .5 + .5, 1. / a.w ), B = vec3( b.xy / b.w * .5 + .5, 1. / b.w ), D = B - A;
  float m = 1.; vec2 lim = mix( ( vec2( 0. ) - A.xy ) / D.xy, ( vec2( 1. ) - A.xy ) / D.xy, step( vec2( 0. ), D.xy ) ); m = min( 1., min( lim.x, lim.y ) );
  D *= m; if ( length( D.xy * lyAoP.xy ) < 2. ) return vec4( 0. );
  float ph = lyIgn( gl_FragCoord.xy + 7. ), t0 = 0., t1 = 0.; bool ok = false;
  for ( int i = 1; i <= LY_PAS; i ++ ) { t0 = t1; float u = ( float( i ) - ph ) / float( LY_PAS ); t1 = u * ( .35 + .65 * u ); vec3 q = A + D * t1; float z = 1. / q.z, e = textureLod( lyAoT, q.xy, 0. ).y; if ( z > e + .02 * z && z < e + .35 + .16 * z ) { ok = true; break; } }
  if ( ! ok ) return vec4( 0. );
  for ( int i = 0; i < 5; i ++ ) { float t = ( t0 + t1 ) * .5; vec3 q = A + D * t; if ( 1. / q.z > textureLod( lyAoT, q.xy, 0. ).y ) t1 = t; else t0 = t; }
  vec3 q = A + D * t1; vec2 bd = min( q.xy, 1. - q.xy ); float c = smoothstep( 0., .07, min( bd.x, bd.y ) ) * ( 1. - smoothstep( .75, 1., t1 * m ) );
  float lod = min( rug * 9., 4.5 ) * smoothstep( 0., .12, length( q.xy - A.xy ) + rug * .1 );
  return vec4( min( textureLod( lyAvantT, q.xy, lod ).rgb, vec3( 40. ) ), c );
}
#endif
`;
