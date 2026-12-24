// Chaîne d'image : tampon HDR (MSAA), occlusion ambiante, halo, développement filmique, anticrénelage final, résolution dynamique.
import * as THREE from 'three';
import { Quad } from './quad.js';
import { AGX } from './developpe.js';
import { FILTRES } from './effets/filtres.js';
import { creerRayons } from './rayons.js';
const PROF = /* glsl */`uniform highp sampler2D tProf; uniform vec4 prof; // P23, décalage, échelle de profondeur, -
float zlin( vec2 uv ) { return prof.x / ( textureLod( tProf, uv, 0. ).x * prof.z + prof.y ); }`;
const IGN = 'float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( .06711056, .00583715 ) ) ) ); }';
export function creerImage(R, U, niveau, inverse) {
  const { renderer, camera } = R, H = niveau === 'haute', legere = niveau === 'legere'; let W = 1, Ht = 1, w = 1, h = 1;
  const I = { R, legere, dof: null, flou: 1, forceAo: 1, debug: 0 }; if (legere) { I.taille = (a, b) => { W = a; Ht = b; }; I.rend = () => { renderer.toneMappingExposure = R.image.expo * (R.oeil ?? 1); renderer.setRenderTarget(null); renderer.render(R.scene, camera); }; I.cibleScene = null; I.redim = () => {}; return I; }
  const cible = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, ...o });
  const scene = cible({ depthBuffer: true, samples: 4 }); scene.depthTexture = new THREE.DepthTexture(4, 4, inverse ? THREE.FloatType : THREE.UnsignedIntType); scene.depthTexture.minFilter = scene.depthTexture.magFilter = THREE.NearestFilter;
  const ao = [cible({ format: THREE.RGFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), cible({ format: THREE.RGFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })], avant = cible({ generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), NB = 5, bas = Array.from({ length: NB }, () => cible()), haut = Array.from({ length: NB - 1 }, () => cible()), ldr = cible({ type: THREE.UnsignedByteType });
  I.cibleScene = scene; const v2 = () => ({ value: new THREE.Vector2() }), v3 = () => ({ value: new THREE.Vector3() }), v4 = () => ({ value: new THREE.Vector4() }), t = (x) => ({ value: x });
  const prof = v4(), proj = v2(), px = v2(), temps = { value: 0 }, D = t(scene.depthTexture);
  // --- second dessin, sur l'image déjà réunie (sans MSAA) : décalques et particules relisent la profondeur exacte de l'image en cours
  I.profondeur = { tProf: D, prof, proj, taille: v2() }; const gl = renderer.getContext(), calque = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); let tampon = null, attache = null;
  const rayons = creerRayons(R, U, niveau, I.profondeur); I.rayons = rayons;
  const calquePret = () => { const T = renderer.properties.get(scene.texture).__webglTexture; if (!tampon) { tampon = gl.createFramebuffer(); renderer.setRenderTargetFramebuffer(calque, tampon); } if (attache !== T) { attache = T; renderer.state.bindFramebuffer(gl.FRAMEBUFFER, tampon); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T, 0); renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null); }
    calque.viewport.set(0, 0, w, h); calque.scissor.set(0, 0, w, h); return calque; };
  const dessus = () => { renderer.setRenderTarget(calquePret()); const a = renderer.autoClear; renderer.autoClear = false; renderer.render(R.apres, camera); renderer.autoClear = a; };
  // --- occlusion par horizons (GTAO), demi-définition : rend occlusion et profondeur linéaire
  const TR = H ? 4 : 2, PA = H ? 6 : 4;
  const qAo = new Quad(`varying vec2 vUv; ${PROF} ${IGN} uniform vec2 proj, px; uniform vec4 reg; // rayon m, force, rayon max (fraction d'écran), -
    vec3 pos( vec2 uv ) { float z = zlin( uv ); return vec3( ( uv * 2. - 1. ) * z / proj, - z ); }
    void main() {
      vec3 p = pos( vUv ); float z = - p.z; if ( z > 900. ) { gl_FragColor = vec4( 1., z, 0., 1. ); return; }
      vec3 a = pos( vUv + vec2( px.x, 0. ) ) - p, b = p - pos( vUv - vec2( px.x, 0. ) ), c = pos( vUv + vec2( 0., px.y ) ) - p, d = p - pos( vUv - vec2( 0., px.y ) );
      vec3 n = normalize( cross( abs( a.z ) < abs( b.z ) ? a : b, abs( c.z ) < abs( d.z ) ? c : d ) ), V = normalize( - p );
      float ray = min( reg.x * proj.y * .5 / z, reg.z ), jit = ign( gl_FragCoord.xy ), jit2 = fract( jit * 7.31 + .5 * fract( gl_FragCoord.x * .5 ) ), vis = 0.; float asp = px.x / px.y;
      for ( int i = 0; i < ${TR}; i ++ ) { float ph = ( float( i ) + jit ) * 3.14159265 / ${TR}.; vec2 om = vec2( cos( ph ), sin( ph ) ); vec3 dir = vec3( om, 0. ), od = dir - V * dot( dir, V ), ax = normalize( cross( dir, V ) ), pn = n - ax * dot( n, ax ); float lp = length( pn ), sg = sign( dot( od, pn ) ), cn = clamp( dot( pn, V ) / max( lp, 1e-4 ), 0., 1. ), an = sg * acos( cn ); float hz[ 2 ]; 
        for ( int s = 0; s < 2; s ++ ) { float e = s == 0 ? -1. : 1., ch = -1.; for ( int k = 0; k < ${PA}; k ++ ) { float q = ( float( k ) + .3 + .7 * jit2 ) / ${PA}.; q *= q; vec2 uv = vUv + e * om * vec2( asp, 1. ) * max( q * ray, px.y * ( float( k ) + 1. ) ); vec3 w = pos( uv ) - p; float l2 = dot( w, w ), il = inversesqrt( max( l2, 1e-6 ) ); float f = clamp( 1. - l2 / ( reg.x * reg.x ), 0., 1. ); ch = max( ch, mix( -1., dot( w, V ) * il, f ) ); } hz[ s ] = acos( clamp( ch, -1., 1. ) ); }
        float h0 = an + max( - hz[ 0 ] - an, -1.5707963 ), h1 = an + min( hz[ 1 ] - an, 1.5707963 ), sn = sin( an ); vis += lp * .25 * ( ( - cos( 2. * h0 - an ) + cn + 2. * h0 * sn ) + ( - cos( 2. * h1 - an ) + cn + 2. * h1 * sn ) ); }
      vis = pow( clamp( vis / ${TR}., 0., 1. ), reg.y ); gl_FragColor = vec4( mix( vis, 1., smoothstep( 220., 700., z ) ), z, 0., 1. ); }`, { tProf: D, prof, proj, px, reg: t(new THREE.Vector4(2.4, 1.5, .24, 0)) });
  const flouAo = (dx, dy, src) => new Quad(`varying vec2 vUv; uniform sampler2D s; uniform vec2 px; void main() { vec2 c = texture2D( s, vUv ).xy; float a = c.x, w = 1.; for ( int i = -3; i <= 3; i ++ ) { if ( i == 0 ) continue; vec2 q = texture2D( s, vUv + vec2( ${dx}., ${dy}. ) * float( i ) * px ).xy; float d = ( q.y - c.y ) / ( c.y * .018 + .02 ), k = exp( - d * d ) * ( 1. - abs( float( i ) ) * .2 ); a += q.x * k; w += k; } gl_FragColor = vec4( a / w, c.y, 0., 1. ); }`, { s: t(src.texture), px });
  const fx = flouAo(1, 0, ao[0]), fy = flouAo(0, 1, ao[1]);
  // --- halo : réductions successives puis remontée
  const reduit = new Quad(`varying vec2 vUv; uniform sampler2D s; uniform vec2 px; uniform float karis; float P( vec3 c ) { return 1. / ( 1. + karis * max( c.r, max( c.g, c.b ) ) ); }
    void main() { vec4 r = vec4( 0. ); for ( int j = 0; j < 2; j ++ ) for ( int i = 0; i < 2; i ++ ) { vec3 c = min( texture2D( s, vUv + ( vec2( i, j ) * 2. - 1. ) * px ).rgb, vec3( 60. ) ); float k = P( c ); r += vec4( c * k, k ); } vec3 m = min( texture2D( s, vUv ).rgb, vec3( 60. ) ); float k = P( m ); r += vec4( m * k, k ); gl_FragColor = vec4( r.rgb / r.a, 1. ); }`, { s: t(null), px: v2(), karis: { value: 0 } });
  const monte = new Quad(`varying vec2 vUv; uniform sampler2D s, f; uniform vec2 px; uniform float k; void main() { vec3 c = texture2D( s, vUv ).rgb * 4.; for ( int i = 0; i < 4; i ++ ) { vec2 o = vec2( i == 0 ? 1. : i == 1 ? -1. : 0., i == 2 ? 1. : i == 3 ? -1. : 0. ) * px; c += texture2D( s, vUv + o ).rgb * 2. + texture2D( s, vUv + vec2( o.x - o.y, o.x + o.y ) ).rgb; } gl_FragColor = vec4( mix( texture2D( f, vUv ).rgb, c / 16., k ), 1. ); }`, { s: t(null), f: t(null), px: v2(), k: { value: .62 } });
  // --- lissage temporel : adoucit le bruit des pénombres, des reflets et des feuillages (les bords sont déjà traités par le MSAA)
  const hist = [cible(), cible()]; let ih = 0; const uL = { s: t(scene.texture), a: t(hist[0].texture), tProf: D, prof, proj, px: v2(), inv: { value: new THREE.Matrix4() }, vpAv: { value: new THREE.Matrix4() }, part: { value: 1 } };
  const lisse = new Quad(`varying vec2 vUv; uniform sampler2D s, a; ${PROF} uniform vec2 px, proj; uniform mat4 inv, vpAv; uniform float part;
    vec3 T( vec3 c ) { return c / ( 1. + max( c.r, max( c.g, c.b ) ) ); } vec3 I( vec3 c ) { return c / max( 1. - max( c.r, max( c.g, c.b ) ), 1e-3 ); } vec3 Y( vec3 c ) { return vec3( dot( c, vec3( .25, .5, .25 ) ), dot( c, vec3( .5, 0., -.5 ) ), dot( c, vec3( -.25, .5, -.25 ) ) ); } vec3 R( vec3 c ) { return vec3( c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z ); }
    void main() { vec3 c = T( min( texture2D( s, vUv ).rgb, vec3( 200. ) ) ); if ( part >= 1. ) { gl_FragColor = vec4( I( c ), 1. ); return; }
      float z = zlin( vUv ), zm = z; vec3 m = vec3( 0. ), v = vec3( 0. ); for ( int j = -1; j <= 1; j ++ ) for ( int i = -1; i <= 1; i ++ ) { vec2 o = vUv + vec2( i, j ) * px; vec3 q = Y( T( min( texture2D( s, o ).rgb, vec3( 200. ) ) ) ); m += q; v += q * q; } m /= 9.; v = sqrt( max( v / 9. - m * m, 0. ) );
      vec4 w = inv * vec4( vec3( ( vUv * 2. - 1. ) * z / proj, - z ), 1. ), p = vpAv * w; vec2 u = p.xy / p.w * .5 + .5; if ( z > 5000. ) { p = vpAv * vec4( w.xyz - inv[ 3 ].xyz, 0. ); u = p.xy / p.w * .5 + .5; }
      if ( u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1. ) { gl_FragColor = vec4( I( c ), 1. ); return; }
      vec2 e = u / px - .5, f = fract( e ), b = ( floor( e ) + .5 ) * px; vec2 w0 = f * ( -.5 + f * ( 1. - .5 * f ) ), w1 = 1. + f * f * ( -2.5 + 1.5 * f ), w2 = f * ( .5 + f * ( 2. - 1.5 * f ) ), w3 = f * f * ( -.5 + .5 * f ), w12 = w1 + w2, o12 = w2 / w12; // Catmull-Rom en 5 lectures : pas de flou au déplacement
      vec4 h = vec4( texture2D( a, b + vec2( o12.x, -1. ) * px ).rgb, 1. ) * w12.x * w0.y + vec4( texture2D( a, b + vec2( -1., o12.y ) * px ).rgb, 1. ) * w0.x * w12.y + vec4( texture2D( a, b + o12 * px ).rgb, 1. ) * w12.x * w12.y + vec4( texture2D( a, b + vec2( 2., o12.y ) * px ).rgb, 1. ) * w3.x * w12.y + vec4( texture2D( a, b + vec2( o12.x, 2. ) * px ).rgb, 1. ) * w12.x * w3.y;
      vec3 k = Y( T( max( h.rgb / h.a, 0. ) ) ), d = k - m, r = abs( d / max( v * 1.35, vec3( 1e-4 ) ) ); float g = max( r.x, max( r.y, r.z ) ); if ( g > 1. ) k = m + d / g;
      float mv = length( ( u - vUv ) / px ); c = mix( R( k ), c, max( part, min( .30, .10 + mv * .008 ) ) ); gl_FragColor = vec4( I( max( c, 0. ) ), 1. ); }`, uL);
  // --- exposition : l'oeil s'habitue à l'ombre d'une rue ou au plein soleil d'une place (dans des limites étroites)
  const ex = [cible({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), cible({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })]; for (const x of ex) x.setSize(1, 1); let ie = 0;
  const mesure = new Quad(`uniform sampler2D s, a; uniform vec4 r; void main() { float l = 0., w = 0.; for ( int j = 0; j < 10; j ++ ) for ( int i = 0; i < 14; i ++ ) { vec2 u = ( vec2( i, j ) + .5 ) / vec2( 14., 10. ); vec3 c = textureLod( s, u, 4. ).rgb; vec2 d = ( u - vec2( .5, .42 ) ) * vec2( 1.5, 1.7 ); float k = exp( - dot( d, d ) * 1.6 ), y = dot( c, vec3( .2126, .7152, .0722 ) ); l += log2( clamp( y, .004, 3. ) ) * k; w += k; } float e = exp2( l / w ); gl_FragColor = vec4( mix( texture2D( a, vec2( .5 ) ).r, e, r.x ), 0., 0., 1. ); }`, { s: t(avant.texture), a: t(ex[0].texture), r: v4() });
  // --- développement
  const uD = { s: t(scene.texture), tEx: t(ex[0].texture), oeil: v4(), b: t(haut[0].texture), tLoc: t(haut[2].texture), tProf: D, tAo: t(ao[0].texture), prof, proj, px: v2(), p: v4(), bal: v3(), ombres: v3(), hautes: v3(), q: v4(), sol2: v4(), solC: v3(), temps, inv: { value: new THREE.Matrix4() }, vpAv: { value: new THREE.Matrix4() }, bouge: v4(), dof: v4(), debug: { value: 0 }, ...R.filtres.u };
  const dev = new Quad(`varying vec2 vUv; varying float vSol, vEx; uniform sampler2D s, b, tAo, tLoc; ${PROF} ${IGN} ${AGX} uniform vec4 p; uniform vec3 bal, ombres, hautes, solC; uniform vec4 q, sol2, bouge, dof; uniform vec2 px, proj; uniform mat4 inv, vpAv; uniform float temps, debug;
    ${FILTRES}
    void main() {
      vec2 uv = vUv;
      #ifdef FILTRES
        uv = lyDeforme( uv, px.y / px.x );
      #endif
      vec3 c = texture2D( s, uv ).rgb;
      #ifdef DOF
      { float z = zlin( uv ), r = clamp( abs( 1. / dof.x - 1. / z ) * dof.y, 0., dof.z ); float j = ign( gl_FragCoord.xy ) * 6.283; vec4 a = vec4( c, 1. ); for ( int i = 0; i < 28; i ++ ) { float an = float( i ) * 2.39996 + j, d = sqrt( ( float( i ) + .5 ) / 28. ); float rm = dof.z * d; vec2 o = vec2( cos( an ), sin( an ) ) * rm; vec2 u2 = uv + o * vec2( px.x / px.y, 1. ); float z2 = zlin( u2 ), r2 = clamp( abs( 1. / dof.x - 1. / z2 ) * dof.y, 0., dof.z ); if ( z2 > z ) r2 = min( r2, r ); float k = smoothstep( rm - .0015, rm + .0005, r2 ) / max( r2 * r2, 4e-6 ) * 4e-6; a += vec4( min( texture2D( s, u2 ).rgb, vec3( 20. ) ), 1. ) * k * 6.; } c = a.rgb / a.a; }
      #endif
      #ifdef BOUGE
      { float z = zlin( uv ); vec4 w = inv * vec4( vec3( ( uv * 2. - 1. ) * z / proj, - z ), 1. ), a = vpAv * w; vec2 d = ( uv - ( a.xy / a.w * .5 + .5 ) ) * bouge.x * smoothstep( bouge.y, bouge.y * 1.8, z ); float l = length( d ); d *= min( 1., .035 / max( l, 1e-5 ) ); if ( l > .0012 ) { float j = ign( gl_FragCoord.xy ) - .5; vec3 a2 = c; for ( int i = 1; i < 8; i ++ ) a2 += min( texture2D( s, uv - d * ( float( i ) + j ) / 8. ).rgb, vec3( 30. ) ); c = a2 / 8.; } }
      #endif
      c = mix( c, texture2D( b, uv ).rgb, q.x );
      if ( vSol > 0. ) { vec2 d = ( uv - sol2.xy ) * vec2( px.y / px.x, 1. ); float r = length( d ); c += solC * vSol * ( .030 * exp( - r * 5. ) + .012 * exp( - r * 1.6 ) ); } // voile d'éblouissement
      #ifdef FILTRES
        c = lyFiltreHDR( c, s, b, uv );
      #endif
      vec2 v = ( uv - .5 ) * vec2( min( px.y / px.x, 1.78 ), 1. ) * .9; c *= 1. - q.y * smoothstep( .15, 1.1, dot( v, v ) * 2. );
      if ( q.z > 0. ) c *= pow( clamp( dot( min( texture2D( tLoc, uv ).rgb, vec3( 6. ) ), vec3( .2126, .7152, .0722 ) ) * vEx / .30, .08, 12. ), - q.z ); // exposition locale : comme on retient un ciel et on ouvre une ombre sous l'agrandisseur
      vec3 o = lyDeveloppe( c * vEx, p, q.w, bal, ombres, hautes ); 
      #ifdef FILTRES
        o = lyFiltreLDR( o, c * vEx, uv, px.y / px.x );
      #endif
      if ( debug > .5 ) o = pow( vec3( texture2D( tAo, uv ).x ), vec3( 2.2 ) );
      o = mix( o * 12.92, 1.055 * pow( max( o, 0. ), vec3( 1. / 2.4 ) ) - .055, step( .0031308, o ) ); gl_FragColor = vec4( o, dot( o, vec3( .299, .587, .114 ) ) ); }`, uD,
    `varying vec2 vUv; varying float vSol, vEx; uniform sampler2D tEx; uniform vec4 oeil; uniform vec4 sol2; uniform highp sampler2D tProf; uniform vec4 prof; void main() { vUv = uv; gl_Position = vec4( position.xy, 0., 1. ); vEx = clamp( pow( oeil.x / max( texture2D( tEx, vec2( .5 ) ).r, 1e-4 ), oeil.y ), oeil.z, oeil.w ); vSol = 0.; if ( sol2.w > 0. ) { for ( int i = 0; i < 9; i ++ ) { float a = float( i ) * 2.4, r = .0025 * sqrt( float( i ) ); float d = textureLod( tProf, sol2.xy + vec2( cos( a ), sin( a ) ) * r, 0. ).x; vSol += ${inverse ? 'step( d, 0. )' : 'step( 1., d )'} / 9.; } vSol *= sol2.w; } }`);
  // --- FXAA + netteté + grain (et agrandissement si la définition interne est réduite)
  const fin = new Quad(`varying vec2 vUv; uniform sampler2D s; uniform vec2 px; uniform float temps, net; float L( vec2 u ) { return texture2D( s, u ).a; }
    void main() { vec2 uv = vUv; vec4 c = texture2D( s, uv ); float n = L( uv + vec2( 0., px.y ) ), so = L( uv - vec2( 0., px.y ) ), e = L( uv + vec2( px.x, 0. ) ), o = L( uv - vec2( px.x, 0. ) ), m = c.a, a = min( m, min( min( n, so ), min( e, o ) ) ), b = max( m, max( max( n, so ), max( e, o ) ) ), r = b - a; vec3 col = c.rgb;
      if ( r > max( .045, b * .11 ) ) { float ne = L( uv + px ), nw = L( uv + vec2( - px.x, px.y ) ), se = L( uv + vec2( px.x, - px.y ) ), sw = L( uv - px ); vec2 d = vec2( - ( ( nw + ne ) - ( sw + se ) ), ( ( nw + sw ) - ( ne + se ) ) ); float q = max( ( nw + ne + sw + se ) * .03125, .0078 ), i = 1. / ( min( abs( d.x ), abs( d.y ) ) + q ); d = clamp( d * i, -8., 8. ) * px;
        vec3 A = .5 * ( texture2D( s, uv - d * .16667 ).rgb + texture2D( s, uv + d * .16667 ).rgb ), B = A * .5 + .25 * ( texture2D( s, uv - d * .5 ).rgb + texture2D( s, uv + d * .5 ).rgb ); float l = dot( B, vec3( .299, .587, .114 ) ), mn = min( m, min( min( nw, ne ), min( sw, se ) ) ), mxx = max( m, max( max( nw, ne ), max( sw, se ) ) ); col = l < mn || l > mxx ? A : B; }
      else { vec3 f = texture2D( s, uv + vec2( 0., px.y ) ).rgb + texture2D( s, uv - vec2( 0., px.y ) ).rgb + texture2D( s, uv + vec2( px.x, 0. ) ).rgb + texture2D( s, uv - vec2( px.x, 0. ) ).rgb; col = max( col + ( col * 4. - f ) * net, 0. ); }
      float g = fract( sin( dot( gl_FragCoord.xy + fract( temps ) * 61., vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - .5; gl_FragColor = vec4( col + g * ( .010 * ( 1. - m * .7 ) + .004 ), 1. ); }`, { s: t(ldr.texture), px: v2(), temps, net: { value: .07 } });
  const vp = new THREE.Matrix4(), sP = new THREE.Vector4(), v = new THREE.Vector3(); let connu = false, nImg = 0;
  const rien = () => {}, passe = (q, rt) => { renderer.setRenderTarget(rt); q.rend(renderer); };
  // très grand écran (plus de 3,2 millions de points) : deux échantillons par point suffisent, choisi avant la partie seulement (le changer ensuite refait tous les programmes sur un Mac)
  I.taille = (a, b) => { W = a; Ht = b; const k = a * b > 3.2e6 ? 2 : 4; if (!R.doux?.actif && scene.samples !== k) { scene.samples = k; scene.dispose(); attache = null; } I.redim(); };
  I.redim = () => { w = Math.max(16, Math.round(W * R.echelle)); h = Math.max(16, Math.round(Ht * R.echelle)); scene.setSize(w, h); const a = w >> 1, b = h >> 1; ao[0].setSize(a, b); ao[1].setSize(a, b); avant.setSize(a, b); I.profondeur.taille.value.set(w, h); calque.width = w; calque.height = h; attache = null; rayons.taille(w, h); I.hauteur = h; for (let i = 0; i < NB; i++) bas[i].setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2))); for (let i = 0; i < NB - 1; i++) haut[i].setSize(bas[i].width, bas[i].height); ldr.setSize(w, h); hist[0].setSize(w, h); hist[1].setSize(w, h); U.lyAoP.value.set(a, b, 0, 0); connu = false; nImg = 0; };
  /** MSAA : 4 ou 2 points par pixel */ I.echantillons = (k) => { if (scene.samples === k) return; scene.samples = k; scene.dispose(); attache = null; I.oublie(); };
  I.oublie = () => { connu = false; nImg = 0; U.lyAoP.value.z = 0; };
  /** essais : l'image HDR avant développement, en demi-flottants, et l'exposition du moment */
  I.brut = () => { const rt = hist[ih], d = new Uint16Array(w * h * 4), e = new Uint16Array(4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, d); renderer.readRenderTargetPixels(ex[ie], 0, 0, 1, 1, e); const o = new Uint8Array(d.buffer); let s = ''; for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode.apply(null, o.subarray(i, i + 32768)); return { w, h, b64: btoa(s), expo: THREE.DataUtils.fromHalfFloat(e[0]), image: R.image }; };
  I.rend = (dt) => {
    temps.value = (temps.value + .618) % 1; renderer.toneMapping = THREE.NoToneMapping;
    const M = R.cadence?.marque || rien; R.ombres.marque = M; M('scène'); renderer.setRenderTarget(scene); renderer.render(R.scene, camera);
    const P = camera.projectionMatrix.elements; if (inverse) prof.value.set(P[14], P[10], 1, 0); else prof.value.set(P[14], P[10] - 1, 2, 0); proj.value.set(P[0], P[5]); px.value.set(2 / w, 2 / h); M('effets'); if (R.apres.children.some((o) => o.visible)) dessus(); M('rais'); rayons.rend(renderer, calquePret());
    M('occlusion'); passe(qAo, ao[0]); passe(fx, ao[1]); passe(fy, ao[0]);
    M('lissage'); vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); ih ^= 1; uL.a.value = hist[ih ^ 1].texture; uL.px.value.set(1 / w, 1 / h); uL.inv.value.copy(camera.matrixWorld); uL.vpAv.value.copy(U.lyVPav.value); uL.part.value = connu ? 1 / Math.min(nImg + 1, 10) : 1; passe(lisse, hist[ih]); nImg++; const nette = hist[ih].texture; uD.s.value = nette;
    M('halo'); reduit.u.s.value = nette; reduit.u.px.value.set(.5 / w, .5 / h); reduit.u.karis.value = .25; passe(reduit, avant);
    reduit.u.karis.value = 0; for (let i = 0; i < NB; i++) { const s = i ? bas[i - 1] : avant; reduit.u.s.value = s.texture; reduit.u.px.value.set(.75 / s.width, .75 / s.height); passe(reduit, bas[i]); }
    for (let i = NB - 2; i >= 0; i--) { const s = i === NB - 2 ? bas[NB - 1] : haut[i + 1]; monte.u.s.value = s.texture; monte.u.f.value = bas[i].texture; monte.u.px.value.set(1 / s.width, 1 / s.height); passe(monte, haut[i]); }
    ie ^= 1; mesure.u.a.value = ex[ie ^ 1].texture; mesure.u.r.value.set(nImg <= 2 ? 1 : 1 - Math.exp(-Math.min(dt, 4) * 1.6), 0, 0, 0); passe(mesure, ex[ie]); uD.tEx.value = ex[ie].texture; const g = R.image; uD.oeil.value.set(g.cle ?? .09, R.expoAuto ?? g.vif ?? .33, .60, g.monte ?? 1.6);
    // développement
 uD.p.value.set(g.expo, g.contraste, g.sat, g.blanc); uD.bal.value.fromArray(g.bal); uD.ombres.value.fromArray(g.ombres); uD.hautes.value.fromArray(g.hautes); uD.q.value.set(g.halo, .20, g.local ?? 0, g.pied ?? g.contraste); uD.px.value.set(1 / w, 1 / h); uD.debug.value = I.debug;
    const d = R.ambiance.soleil; camera.getWorldDirection(v); if (R.ciel && R.ambiance.nuit < .5 && R.ambiance.pluie < .5 && v.dot(d) > .1) { sP.set(d.x, d.y, d.z, 0).applyMatrix4(vp); uD.sol2.value.set(sP.x / sP.w * .5 + .5, sP.y / sP.w * .5 + .5, 0, sP.w > 0 && Math.abs(sP.x / sP.w) < 1 && Math.abs(sP.y / sP.w) < 1 ? 1 : 0); const c = R.ciel.soleil; uD.solC.value.set(c.color.r, c.color.g, c.color.b).multiplyScalar(c.intensity); } else uD.sol2.value.w = 0;
    const def = {}; if (I.dof) { def.DOF = ''; uD.dof.value.set(I.dof.distance, I.dof.ouverture ?? .035, I.dof.max ?? .012, 0); } if (I.flou && connu && (R.vitesse || 0) > 4) { def.BOUGE = ''; uD.bouge.value.set(I.flou * .55 * Math.min(1, R.vitesse / 14), R.distanceNette ?? 9, 0, 0); uD.inv.value.copy(camera.matrixWorld); uD.vpAv.value.copy(U.lyVPav.value); }
    if (R.filtres.actif) def.FILTRES = ''; const cle = Object.keys(def).join(); if (dev.cle !== cle) { dev.cle = cle; dev.m.defines = def; dev.m.needsUpdate = true; }
    M('développement'); passe(dev, ldr); fin.u.px.value.set(1 / w, 1 / h); fin.u.net.value = R.echelle < .95 ? .12 : .06; passe(fin, null);
    // pour l'image suivante
    U.lyAoT.value = ao[0].texture; U.lyAvantT.value = avant.texture; U.lyVPav.value.copy(vp); U.lyAoP.value.set(ao[0].width, ao[0].height, I.forceAo, 2 / (P[5] * ao[0].height)); connu = true; U.lyOmbreR.value.w = (nImg % 48) * 5.588238;
  };
  /** traitement d'image : chaque passe et chaque variante (flou de vitesse, profondeur de champ, filtres) fabriquée, puis employée une fois, avant la partie */
  I.precompile = async () => {
    const P = [], prend = (m) => { const p = renderer.properties.get(m).currentProgram; if (p) P.push(p); }, V = ['', 'BOUGE', 'DOF', 'FILTRES', 'DOF,BOUGE', 'BOUGE,FILTRES', 'DOF,FILTRES', 'DOF,BOUGE,FILTRES'], met = (k) => { dev.m.defines = Object.fromEntries(k.split(',').filter(Boolean).map((d) => [d, ''])); dev.m.needsUpdate = true; };
    for (const q of Quad.tous) { if (q === dev) continue; renderer.setRenderTarget(q === fin ? null : avant); renderer.compile(q.o, Quad.cam); prend(q.m); } renderer.setRenderTarget(ldr); for (const k of V) { met(k); renderer.compile(dev.o, Quad.cam); prend(dev.m); }
    const t0 = performance.now(); while (P.some((p) => !p.isReady()) && performance.now() - t0 < 20000) await new Promise((r) => setTimeout(r, 12));
    for (const k of V) { met(k); passe(dev, ldr); } dev.cle = null; const d = rayons.dens.x, c = rayons.coupe; rayons.dens.x = 1e-3; rayons.coupe = false; rayons.rend(renderer, calquePret()); rayons.dens.x = d; rayons.coupe = c;
    const mem = R.apres.children.map((o) => [o, o.visible, o.geometry?.instanceCount]); for (const [o, , n] of mem) { o.visible = true; if (n === 0) o.geometry.instanceCount = 1; } dessus(); for (const [o, v, n] of mem) { o.visible = v; if (n === 0) o.geometry.instanceCount = 0; } I.oublie();
  };
  return I;
}
