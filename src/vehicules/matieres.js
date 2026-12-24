// Matières des véhicules. Un véhicule entier (tôle, jantes, sièges, feux) se dessine avec une seule matière : chaque sommet porte sa teinte, sa rugosité, son métal, son vernis,
// sa lumière ambiante, son feu, sa roue, sa pièce et son option (voir tools/vehicules/pieces.py) ; tout ce qui change d'un véhicule à l'autre vient du Registre.
import * as THREE from 'three';
import { atlas } from './atlas.js';
import { SOMMET, FRAGMENT, COULEUR } from './glsl.js';
import { GLSL_LIVREES } from './livrees.js';
export const temps = { value: 0 }, meteo = { mouille: { value: 0 }, pluie: { value: 0 }, nuit: { value: 0 } };
/** branche les sommets communs ; avant : instructions en plus à la fin */
function sommets(s, plus = '') {
  s.vertexShader = s.vertexShader.replace('#include <batching_pars_vertex>', '#include <batching_pars_vertex>\n' + SOMMET + plus)
    .replace('#include <batching_vertex>', 'sommetV(); mat4 batchingMatrix = getBatchingMatrix( float( lgV ) );').replace('#include <uv_vertex>', '#include <uv_vertex>\nsommetV();')
    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = nV;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = pV;' + (plus ? ' finV();' : ''));
  // l'appel ne se fait qu'une fois : dans batching_vertex s'il est là, sinon après les uv
  s.vertexShader = s.vertexShader.includes('mat4 batchingMatrix = getBatchingMatrix( float( lgV ) );') ? s.vertexShader.replace('#include <uv_vertex>\nsommetV();', '#include <uv_vertex>') : s.vertexShader;
}
const SORTIES = 'varying float vChoc; varying vec4 vDynV; void finV() { vChoc = froisse; vec4 d = dyV( 0 ); vDynV = vec4( d.z, d.w, 0., 0. ); }\n';
/** Matière opaque. niveau : 'vernis' (deux couches, de près) | 'simple' (une couche, au loin). rue : reflets de la rue réelle. */
export function matiereCorps(ctx, reg, { simple = false, loin = false, rue = false, ecran = false } = {}) {
  const u = { ...reg.uniformes, uAtlas: { value: atlas() }, uTemps: temps, uNuit: meteo.nuit, uPluie: meteo.pluie };
  const m = simple ? new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }) : new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, clearcoat: 1, clearcoatRoughness: .03 }); m.name = 'vehicule'; m.shadowSide = THREE.DoubleSide; m.defines = { ...m.defines, ...(loin ? { LOIN: 1 } : {}), ...(simple ? { SIMPLE: 1 } : {}) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); sommets(s, SORTIES);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAGMENT(false).replace('//@LIVREES', GLSL_LIVREES)).replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n//@RUE')
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + COULEUR + (simple ? '\nrugV = mix( rugV, metP > .5 ? .13 : .07, verV * peint ); metV = mix( metV, metP * .28, verV * peint );' : ''))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rugV;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = metV;')
      .replace('#include <normal_fragment_maps>', /* glsl */`
        { // paillettes, plis de tôle, bords d'impacts
          vec3 aj = reliefV; vec3 pF = vPosV * 620., fw = fwidth( pF ); float net = 1. - clamp( max( fw.x, max( fw.y, fw.z ) ) * .8, 0., 1. ); if ( peint > .5 && metP > .5 && net > 0. ) { vec3 c = floor( pF ); aj += ( vec3( hV( c ), hV( c + 7. ), hV( c + 13. ) ) - .5 ) * .30 * net; }
          if ( dot( aj, aj ) > 1e-7 ) { vec3 e1 = dFdx( vPosV ), e2 = dFdy( vPosV ), g1 = dFdx( - vViewPosition ), g2 = dFdy( - vViewPosition ); // repère du véhicule -> repère de la vue
            vec3 n0 = normalize( cross( e1, e2 ) ), m0 = normalize( cross( g1, g2 ) ); float d11 = dot( e1, e1 ), d12 = dot( e1, e2 ), d22 = dot( e2, e2 ), de = max( d11 * d22 - d12 * d12, 1e-14 ), a1 = dot( aj, e1 ), a2 = dot( aj, e2 ); vec3 t = g1 * ( ( a1 * d22 - a2 * d12 ) / de ) + g2 * ( ( a2 * d11 - a1 * d12 ) / de ) + m0 * dot( aj, n0 ); if ( all( lessThan( abs( t ), vec3( 1e3 ) ) ) ) normal = normalize( normal + t ); }
        }
        #include <normal_fragment_maps>`)
      .replace('#include <clearcoat_normal_fragment_begin>', /* glsl */`
        #include <clearcoat_normal_fragment_begin>
        #ifdef USE_CLEARCOAT
          clearcoatNormal = normalize( mix( clearcoatNormal, normal, min( 1., vChoc * 3. + step( 1e-4, dot( reliefV, reliefV ) ) ) ) );
          if ( uPluie > .02 ) { vec3 pG = vPosV * 62., fG = fwidth( pG ); float nG = 1. - clamp( max( fG.x, max( fG.y, fG.z ) ) * .6, 0., 1. ); if ( nG > 0. ) { vec3 cG = floor( pG ), dG = fract( pG ) - .5, oG = ( vec3( hV( cG ), hV( cG + 3. ), hV( cG + 9. ) ) - .5 ) * .5; float gG = smoothstep( .34, .10, length( dG - oG ) ) * step( .45, hV( cG + 21. ) ) * nG * uPluie; clearcoatNormal = normalize( clearcoatNormal + ( dG - oG ) * gG * 2.6 ); } }
        #endif`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lumV; if ( ! dosV ) totalEmissiveRadiance += vFeu * feuK + ecranV;\n#include <emissivemap_fragment>')
      .replace('#include <lights_physical_fragment>', /* glsl */`#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= verV; material.clearcoatF0 = vec3( .045 ); material.clearcoatRoughness = min( 1., material.clearcoatRoughness + salV * .3 ); material.specularColor *= mix( 1., .25, verV * peint ); material.specularF90 = mix( 1., .25, verV * peint ); material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
        #endif`)
      .replace('#include <lights_fragment_end>', (rue ? /* glsl */`
        #if defined( RE_IndirectSpecular ) && defined( LY_VOUTE )
          if ( verV > .25 && lyDedans.a < .5 ) {
            #ifdef USE_CLEARCOAT
              vec3 nR = geometryClearcoatNormal; float rR = material.clearcoatRoughness;
            #else
              vec3 nR = geometryNormal; float rR = material.roughness;
            #endif
            vec3 rW = normalize( reflect( vLyM - cameraPosition, normalize( nR * mat3( viewMatrix ) ) ) ); vec4 fa = rueV( vLyM, rW ); vec3 ci = getIBLRadiance( geometryViewDir, nR, rR ); if ( rW.y < 0. ) ci *= mix( .30, 1., smoothstep( .1, 1.6, ( vLyM.y - lySolY ) / max( - rW.y, .03 ) ) ); ci = mix( ci, fa.rgb, fa.a );
            ${ecran ? 'vec4 ec = lyReflet( vLyM, lyNg, rW, .05 ); ci = mix( ci, ec.rgb, ec.a * step( 0., rW.y + .2 ) );' : ''}
            #ifdef USE_CLEARCOAT
              clearcoatRadiance = ci;
            #else
              radiance = mix( radiance, ci, verV );
            #endif
          }
        #endif
        ` : '') + '#include <lights_fragment_end>')
      .replace('#include <aomap_fragment>', /* glsl */`#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= aoV; { float dNV = saturate( dot( geometryNormal, geometryViewDir ) ), so = saturate( pow( dNV + aoV, exp2( -8. * material.roughness - 1. ) ) - 1. + aoV ); reflectedLight.indirectSpecular *= so; reflectedLight.directDiffuse *= mix( 1., aoV, .35 );
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= smoothstep( .0, .55, aoV );
        #endif
        }`);
    if (rue) s.fragmentShader = s.fragmentShader.replace('//@RUE', '//@RUE_ICI');
  };
  m.customProgramCacheKey = () => 'veh2' + (simple ? 's' : 'p') + (loin ? 'l' : '') + (rue ? 'r' : '') + (ecran ? 'e' : ''); const f = ctx.mat.prepare(m, ecran ? { reflets: true } : {}) || m;
  // la fonction « rue » se sert des morceaux de l'équipe lumière : elle se glisse après eux, juste avant main()
  if (rue) { const av = f.onBeforeCompile; f.onBeforeCompile = function (s, r) { av.call(f, s, r); s.fragmentShader = s.fragmentShader.replace(/void\s+main\s*\(\s*(void)?\s*\)\s*\{/, (x) => '#ifdef LY_VOUTE\n' + FRAGMENT(true).slice(FRAGMENT(false).length) + '\n#endif\n' + x); }; }
  return f;
}
/** Vitres : transparence simple ; les reflets gardent leur force (alpha prémultiplié). Étoiles d'impact, carreaux brisés dont il reste des dents dans le cadre. */
export function matiereVitre(ctx, reg, { rue = false } = {}) {
  const u = { ...reg.uniformes, uTemps: temps, uNuit: meteo.nuit, uPluie: meteo.pluie }, m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, transparent: true, premultipliedAlpha: true, depthWrite: false, roughness: .03, metalness: 0 }); m.forceSinglePass = true; m.name = 'vehicule_vitre'; m.defines = { ...m.defines, VITRE: 1 };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); sommets(s, SORTIES); const lect = FRAGMENT(false); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + lect.slice(0, lect.indexOf('uniform sampler2D uAtlas')) + /* glsl */`
      uniform float uPluie; uniform float uTemps; varying vec4 vTeinte; varying vec4 vPbr; varying vec3 vFeu; varying vec3 vPosV; varying vec3 vNoV; varying vec3 vUvV; flat varying ivec4 vIds; varying float vChoc; varying vec4 vDynV;
      vec2 h2( vec2 p ) { return fract( sin( vec2( dot( p, vec2( 127.1, 311.7 ) ), dot( p, vec2( 269.5, 183.3 ) ) ) ) * 43758.5453 ); }
      /** étoile d'impact autour de c (plan q) : traits rayonnants, cercles brisés, coeur blanchi */
      float etoileV( vec2 d, float R, float g ) { float r = length( d ), an = atan( d.y, d.x ) / 6.2832 + .5, n = 15., k = floor( an * n ), jt = h2( vec2( k, 3. + g ) ).x, w = max( fwidth( r ), .0006 ); float ar = abs( fract( an * n + jt * .35 + sin( r * 23. + k ) * .05 ) - .5 ) * r * 6.2832 / n, b = smoothstep( .0016 + w, .0004, ar ) * smoothstep( R * ( .35 + .75 * jt ), 0., r );
        float a2 = abs( fract( r * 7. / R + jt * .8 ) - .5 ) * R * .15; b = max( b, smoothstep( .0016 + w, .0004, a2 ) * smoothstep( R * .45, R * .05, r ) * step( .35, h2( vec2( k, floor( r * 7. / R + jt * .8 ) + g ) ).y ) ); return max( b, smoothstep( .030, .006, r ) ); }`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      lgV = vIds.x; vec4 etV = fx( F_ETAT ); vec3 tV = vTeinte.rgb * vTeinte.rgb; float aV = vTeinte.a; int opV = vIds.w; if ( opV > 1 && opV < 9 || opV > 12 ) { aV = mix( aV, .93, etV.w ); tV *= 1. - .7 * etV.w; } float feleV = 0.; vec2 pD = abs( vNoV.x ) > .6 ? vPosV.zy : vPosV.xy * vec2( 1., 1. / max( .35, sqrt( 1. - vNoV.y * vNoV.y ) ) );
      if ( vUvV.y > .5 ) { float d = vUvV.x, k = .003 + .030 * pow( bV( vec3( pD * 26., 3. ) ), 2. ) + .20 * pow( bV( vec3( pD * 8., 7. ) ), 7. ); if ( d > k ) discard; feleV = .10 + .5 * smoothstep( k - .004, k, d ); }
      else if ( vUvV.z > .5 ) { vec4 ca = fx( F_CASSE ); int n = int( ca.y + .5 ); bool vu = false; for ( int i = 0; i < 16; i ++ ) { if ( i >= n ) break; vec4 im = fx( F_IMPACT + i ); if ( im.w < 0. || distance( im.xyz, vPosV ) > .75 ) continue; vec2 c = abs( vNoV.x ) > .6 ? im.zy : im.xy * vec2( 1., 1. / max( .35, sqrt( 1. - vNoV.y * vNoV.y ) ) ); feleV = max( feleV, etoileV( pD - c, .42, float( i ) ) ); vu = true; }
        if ( ! vu ) { vec2 c = floor( pD * .9 ) + .5; feleV = etoileV( pD - ( c + ( h2( c + fx( F_IDENT ).x ) - .5 ) * .5 ) / .9, .60, 1. ); } vec2 v = pD * 24., iv = floor( v ), fv = fract( v ); float m1 = 9., m2 = 9.; for ( int a = -1; a <= 1; a ++ ) for ( int b = -1; b <= 1; b ++ ) { vec2 g = vec2( a, b ), o = h2( iv + g ), r = g + o - fv; float dd = dot( r, r ); if ( dd < m1 ) { m2 = m1; m1 = dd; } else if ( dd < m2 ) m2 = dd; } feleV = max( feleV, smoothstep( .07, .0, sqrt( m2 ) - sqrt( m1 ) ) * vChoc * .8 ); }
      diffuseColor.rgb = tV;`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vPbr.r;')
      .replace('#include <normal_fragment_maps>', /* glsl */`
        if ( uPluie > .02 ) { vec2 g = pD * 75., fw = fwidth( g ); float net = 1. - clamp( max( fw.x, fw.y ) * .7, 0., 1. ); if ( net > 0. ) { vec2 c = floor( g ), d = fract( g ) - .5, r = h2( c ) - .5; float a = smoothstep( .33, .12, length( d - r * .5 ) ) * step( .42, h2( c + 5. ).x ) * net * uPluie; vec3 t = normalize( cross( normal, vec3( 0., 1., .01 ) ) ); normal = normalize( normal + ( t * ( d.x - r.x * .5 ) + cross( normal, t ) * ( d.y - r.y * .5 ) ) * a * 3. ); aV = min( 1., aV + a * .10 ); } }
        #include <normal_fragment_maps>`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vFeu * .55;\n#include <emissivemap_fragment>')
      .replace('#include <lights_fragment_end>', (rue ? /* glsl */`
        #if defined( RE_IndirectSpecular ) && defined( LY_VOUTE )
          if ( lyDedans.a < .5 ) { vec3 rW = normalize( reflect( vLyM - cameraPosition, normalize( geometryNormal * mat3( viewMatrix ) ) ) ); vec4 fa = rueV( vLyM, rW ); radiance = mix( getIBLRadiance( geometryViewDir, geometryNormal, .05 ), fa.rgb, fa.a ); }
        #endif
        ` : '') + '#include <lights_fragment_end>')
      .replace('#include <opaque_fragment>', /* glsl */`
        vec3 spe = totalSpecular; float fr = pow( 1. - saturate( abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) ) ), 5. ), aF = clamp( max( aV, fr * .9 ), 0., 1. ), sa = vDynV.x * .5 * smoothstep( .35, .8, bV( vPosV * 3. ) ); aF = mix( aF, .9, feleV * .8 ); aF = max( aF, sa * .25 );
        outgoingLight = spe * ( 1. - sa * .4 ) + totalDiffuse * aF + totalEmissiveRadiance + ( reflectedLight.indirectDiffuse + reflectedLight.directDiffuse ) * 0. + vec3( .50, .52, .52 ) * feleV * .5 * ( 1. - .85 * lyTemps.y ); diffuseColor.a = aF;
        #include <opaque_fragment>`).replace('#include <premultiplied_alpha_fragment>', '');
  };
  m.customProgramCacheKey = () => 'vit2' + (rue ? 'r' : ''); const f = ctx.mat.prepare(m) || m;
  if (rue) { const av = f.onBeforeCompile; f.onBeforeCompile = function (s, r) { av.call(f, s, r); s.fragmentShader = s.fragmentShader.replace(/void\s+main\s*\(\s*(void)?\s*\)\s*\{/, (x) => '#ifdef LY_VOUTE\n' + FRAGMENT(true).slice(FRAGMENT(false).length) + '\n#endif\n' + x); }; }
  return f;
}
