// Livrées peintes d'après la position sur la carrosserie (aucune texture de plus). p : point (m), n : normale, g : largeur, hauteur, longueur.
// Hauteurs exprimées en part de la hauteur totale : la même livrée va d'une compacte à un fourgon.
import { rect } from './atlas.js';
export const LIVREES = { aucune: 0, police: 1, taxi: 2, bus: 3, livraison: 4, ambulance: 5, pompiers: 6, proprete: 7, intervention: 8, artisan: 9, auto_ecole: 10 };
export const MOTIFS = { aucun: 0, toit: 1, bandes: 2, bas: 3, flanc: 4 };
export const GLSL_LIVREES = /* glsl */`
vec4 livreeV( int l, int motif, vec3 c2, vec3 p, vec3 n, vec3 g, float gr ) {
  float cote = smoothstep( .45, .6, abs( n.x ) ), u = n.x > 0. ? -p.z : p.z, h = p.y / g.y; vec4 r = vec4( 0. );
  if ( motif == 2 ) { float a = abs( p.x ), k = smoothstep( .30, .295, a ) * smoothstep( .07, .075, a ) * smoothstep( .5, .7, abs( n.y ) + abs( n.z ) * .8 ); r = vec4( c2, k ); }
  if ( motif == 3 ) r = vec4( c2, smoothstep( .365, .36, h ) );
  if ( motif == 4 ) r = vec4( c2, cote * ( smoothstep( .285, .29, h ) * smoothstep( .325, .32, h ) + smoothstep( .335, .34, h ) * smoothstep( .352, .347, h ) ) );
  if ( l == 0 ) return r;
  if ( l == 1 ) { vec3 bleu = vec3( .006, .03, .30 ), rouge = vec3( .42, .008, .012 ); float ye = g.y > 1.9 ? .40 : .435; r = vec4( bleu, step( ye, h ) * step( h, ye + .065 ) * cote ); r = mix( r, vec4( rouge, 1. ), step( ye - .028, h ) * step( h, ye - .012 ) * cote );
    float t = g.z * .21; r = mix( r, vec4( bleu, 1. ), motV( vec4( 0., .5 + .0625, .5, .0625 ), vec2( ( u + t * .62 ) / t, ( p.y - g.y * ( ye - .135 ) ) / ( t * .20 ) ) ) * cote );
    if ( n.y > .6 && p.z > g.z * .20 ) r = mix( r, vec4( bleu, 1. ), motV( vec4( 0., .5 + .0625, .5, .0625 ), vec2( ( -p.x + .40 ) / .80, 1. - ( p.z - g.z * .28 ) / .20 ) ) ); return r; }
  if ( l == 4 ) { float y = p.y - g.y * .42; r = vec4( vec3( .02, .10, .30 ), step( y, .10 * sin( u * 1.2 ) + .05 ) * step( .10 * sin( u * 1.2 ) - .04, y ) * cote ); return r; }
  if ( l == 5 ) { vec3 ja = vec3( .72, .80, .02 ), bl = vec3( .01, .06, .42 ); float b = smoothstep( .355, .36, h ) * smoothstep( .455, .45, h ); r = vec4( mix( ja, bl, step( .5, fract( ( u + h * g.y * .8 ) * 1.6 ) ) ), b * cote ); if ( n.z < -.6 ) r = vec4( mix( ja, vec3( .62, .05, .01 ), step( .5, fract( ( abs( p.x ) + p.y ) * 3.2 ) ) ), smoothstep( .16, .17, h ) * smoothstep( .40, .39, h ) );
    float t = g.z * .34; r = mix( r, vec4( bl, 1. ), motV( ${rect('ambulance')}, vec2( ( u + t * .28 ) / t, ( p.y - g.y * .70 ) / ( t * .175 ) ) ) * cote ); return r; }
  if ( l == 6 ) { vec3 ja = vec3( .75, .62, .02 ), bl = vec3( .78 ); float b = smoothstep( .33, .335, h ) * smoothstep( .385, .38, h ); r = vec4( ja, b * cote ); r = mix( r, vec4( bl, 1. ), smoothstep( .392, .396, h ) * smoothstep( .412, .408, h ) * cote ); if ( n.z < -.6 ) r = vec4( mix( ja, vec3( .50, .012, .012 ), step( .5, fract( ( abs( p.x ) + p.y ) * 2.6 ) ) ), smoothstep( .16, .17, h ) * smoothstep( .40, .39, h ) );
    float t = min( g.z * .26, 1.7 ); r = mix( r, vec4( bl, 1. ), motV( ${rect('pompiers')}, vec2( ( u + t * .15 ) / t, ( p.y - g.y * .56 ) / ( t * .29 ) ) ) * cote ); return r; }
  if ( l == 7 ) { vec3 ve = vec3( .02, .24, .10 ); r = vec4( ve, cote * smoothstep( .30, .31, h - .05 * sin( p.z * .9 ) ) * smoothstep( .47, .46, h - .05 * sin( p.z * .9 ) ) ); float t = 1.9; r = mix( r, vec4( .8, .8, .78, 1. ), motV( ${rect('proprete')}, vec2( ( u + t * .1 ) / t, ( p.y - g.y * .345 ) / ( t * .20 ) ) ) * cote ); return r; }
  if ( l == 8 ) { float t = g.z * .24; r = vec4( vec3( .34 ), motV( vec4( 0., .5 + .0625, .5, .0625 ), vec2( ( u + t * .5 ) / t, ( p.y - g.y * .50 ) / ( t * .20 ) ) ) * cote ); return r; }
  if ( l == 9 ) { float i = floor( tirage( gr, 5. ) * 11.99 ), k = tirage( gr, 6. ); vec3 e = k < .35 ? vec3( .02, .08, .30 ) : k < .6 ? vec3( .02, .17, .07 ) : k < .8 ? vec3( .40, .02, .02 ) : vec3( .05 ); float t = min( g.z * .50, 3.1 ); vec2 q = vec2( ( u + t * .28 ) / t, ( p.y - g.y * .56 ) / ( t * .066 ) ); r = mix( r, vec4( e, 1. ), motV( vec4( 0., .5 - ( i + 1. ) * 48. / 2048., 1., 48. / 2048. ), q ) * cote ); r = mix( r, vec4( e, 1. ), cote * step( .325, h ) * step( h, .345 ) ); return r; }
  return r;
}
`;
