// Développement de l'image : courbe filmique AgX, contraste, teintes partagées. Même formule en post-traitement et, au niveau « legere », directement dans les matériaux.
import * as THREE from 'three';
export const AGX = /* glsl */`
vec3 lyAgx( vec3 c ) { // Rec.709 linéaire -> valeurs d'affichage (0..1, encodées gamma 2.2)
  const mat3 e = mat3( .856627153315983, .137318972929847, .11189821299995, .0951212405381588, .761241990602591, .0767994186031903, .0482516061458583, .101439036467562, .811302368396859 );
  const mat3 r = mat3( .6274, .0691, .0164, .3293, .9195, .0880, .0433, .0113, .8956 );
  c = e * ( r * max( c, 0. ) ); c = clamp( ( log2( max( c, 1e-10 ) ) + 12.47393 ) / 16.5, 0., 1. );
  vec3 x2 = c * c, x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + .4298 * x2 + .1191 * c - .00232;
}
vec3 lyAgxFin( vec3 c ) { const mat3 s = mat3( 1.1271005818144368, -.1413297634984383, -.14132976349843826, -.11060664309660323, 1.157823702216272, -.11060664309660294, -.016493938717834573, -.016493938717834257, 1.2519364065950405 );
  const mat3 r = mat3( 1.6605, -.1246, -.0182, -.5876, 1.1329, -.1006, -.0728, -.0083, 1.1187 ); c = r * pow( max( s * c, 0. ), vec3( 2.2 ) ); return clamp( c, 0., 1. ); }
/** c : image linéaire. p = exposition, contraste des clairs, saturation, point blanc (> 1 : hautes lumières plus franches) ; pied = contraste des ombres */
vec3 lyDeveloppe( vec3 c, vec4 p, float pied, vec3 bal, vec3 ombres, vec3 hautes ) {
  c = max( lyAgx( c * p.x * bal * 1.12 ), 0. ) * p.w; float l = max( dot( c, vec3( .2126, .7152, .0722 ) ), 1e-4 ); const float P = .42;
  // contraste autour du gris moyen : surtout sur la luminance (les ombres gardent leur teinte), un peu par canal
  float k = l < P ? P * pow( l / P, pied ) : 1. - ( 1. - P ) * pow( max( ( 1. - l ) / ( 1. - P ), 0. ), p.y );
  vec3 q = mix( P * pow( c / P, vec3( pied ) ), 1. - ( 1. - P ) * pow( max( ( 1. - c ) / ( 1. - P ), 0. ), vec3( p.y ) ), step( P, c ) );
  c = mix( c * ( k / l ), q, .35 ); l = dot( c, vec3( .2126, .7152, .0722 ) ); c = max( l + ( c - l ) * p.z * 1.06, 0. );
  c *= mix( ombres, hautes, smoothstep( .12, .72, l ) ); return lyAgxFin( clamp( c, 0., 1.2 ) );
}
`;
/** niveau légère : la courbe est posée dans three lui-même (CustomToneMapping), sans passe supplémentaire */
export function toneDansMateriaux() {
  const C = THREE.ShaderChunk; if (C.tonemapping_pars_fragment.includes('lyAgx')) return;
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', AGX + 'vec3 CustomToneMapping( vec3 color ) { return lyDeveloppe( color, vec4( toneMappingExposure, 1.52, 1.14, 1.15 ), 1.42, vec3( 1. ), vec3( .99, 1., 1.015 ), vec3( 1.01, 1., .985 ) ); }');
}
