// Matière du sol : un seul matériau pour tout ce qui est à plat (chaussées, trottoirs, places, jardins).
// 16 photos de revêtements ramenées à une moyenne neutre (tools/sol/matieres.py) x teinte vraie de chaque surface (plan) x carte d'écarts lue sur la photo aérienne 2023, à 1 m.
// La carte est un pavage de 3 x 3 secteurs qui tourne avec le joueur : RVB = écart de couleur (128 = aucun), alpha = creux où l'eau de pluie reste.
import * as THREE from 'three';
import { chargePaquet, oublie } from '../core/paquet.js';
const COTE = 1536, SECT = 512;
class Passe { // un rectangle plein cadre, pour ranger les images dans les tableaux de textures
  constructor(frag, u) { this.m = new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = vec2( uv.x, 1. - uv.y ); gl_Position = vec4( position.xy, 0., 1. ); }', fragmentShader: frag }); this.g = new THREE.PlaneGeometry(2, 2); this.s = new THREE.Scene(); const q = new THREE.Mesh(this.g, this.m); q.frustumCulled = false; this.s.add(q); this.c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); }
  rend(r) { const a = r.autoClear; r.autoClear = false; r.render(this.s, this.c); r.autoClear = a; }
  dispose() { this.g.dispose(); this.m.dispose(); }
}
const PRE = (T) => /* glsl */`
#define SOL_N ${T.length}
const vec4 SOL_A[ SOL_N ] = vec4[ SOL_N ]( ${T.map((t) => `vec4( ${t.slice(0, 4).map((v) => (+v).toFixed(4)).join(', ')} )`).join(', ')} ); // taille réelle, relief, tirage aléatoire, grandes variations
const vec3 SOL_M[ SOL_N ] = vec3[ SOL_N ]( ${T.map((t) => `vec3( ${t.slice(4, 7).map((v) => (+v).toFixed(4)).join(', ')} )`).join(', ')} ); // moyenne de la photo
`;
export async function creerMatiereSol(ctx) {
  const { R, niveau } = ctx, r = R.renderer, url = `${ctx.base || ''}assets/rues/sol_${niveau === 'haute' ? 'haute' : 'legere'}.pk`, pk = await chargePaquet(url, ctx.flux || null), meta = await pk.json('meta'), N = meta.cote, noms = meta.noms, T = noms.map((n) => meta.table[n]);
  const cible = (srgb) => { const c = new THREE.WebGLArrayRenderTarget(N, N, noms.length, { depthBuffer: false, type: THREE.UnsignedByteType, format: THREE.RGBAFormat, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), t = c.texture; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(r.capabilities.getMaxAnisotropy(), !srgb ? 2 : niveau === 'haute' ? 6 : 4) /* mesuré sur une vraie carte : vu en rasant, chaque lecture coûte ce nombre de fois */; t.mipmapsAutoUpdate = false; return c; };
  const LEGER = niveau === 'legere';                                        // téléphone : pas de relief de matière, une seule réserve d'images (22 Mo au lieu de 45)
  const A = cible(true), B = LEGER ? null : cible(false), u = { c: { value: null }, g: { value: null } }, k = (N / 2).toFixed(1), plan = (i) => `texture2D( g, vec2( ( clamp( vUv.x, .5 / ${k}, 1. - .5 / ${k} ) + ${i}. ) / 5., vUv.y ) ).r`;
  const qa = new Passe(`uniform sampler2D c, g; varying vec2 vUv; void main(){ gl_FragColor = vec4( texture2D( c, vUv ).rgb, ${plan(4)} ); }`, u), qb = new Passe(`uniform sampler2D c, g; varying vec2 vUv; void main(){ gl_FragColor = vec4( ${plan(0)}, ${plan(1)}, ${plan(2)}, ${plan(3)} ); }`, u);
  const tex = (b, srgb) => { const t = new THREE.Texture(b); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t; };
  await Promise.all(noms.map(async (n, i) => { const [c, g] = await Promise.all([pk.image(n + '.c'), pk.image(n + '.g')]), t = [tex(c, true), tex(g, false)], rt = r.getRenderTarget(); u.c.value = t[0]; u.g.value = t[1]; r.setRenderTarget(A, i); qa.rend(r); if (B) { r.setRenderTarget(B, i); qb.rend(r); } r.setRenderTarget(rt); for (const x of t) { x.dispose(); x.image.close?.(); } }));
  const litiere = await new THREE.TextureLoader().loadAsync(`${ctx.base || ''}assets/rues/litiere.webp`).catch(() => null); if (litiere) { litiere.colorSpace = THREE.SRGBColorSpace; litiere.generateMipmaps = true; litiere.minFilter = THREE.LinearMipmapLinearFilter; litiere.anisotropy = 4; litiere.flipY = false; }
  { const gl = r.getContext(); for (const c of [A, B]) if (c) { r.state.bindTexture(gl.TEXTURE_2D_ARRAY, r.properties.get(c.texture).__webglTexture); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); r.state.unbindTexture(); } } qa.dispose(); qb.dispose(); oublie(url);
  // ---------- carte de teinte et de creux ----------
  const vide = new Uint8Array(COTE * COTE * 4); for (let i = 0; i < vide.length; i += 4) { vide[i] = vide[i + 1] = vide[i + 2] = 128; }
  const carte = new THREE.DataTexture(vide, COTE, COTE, THREE.RGBAFormat); carte.wrapS = carte.wrapT = THREE.RepeatWrapping; carte.minFilter = carte.magFilter = THREE.LinearFilter; carte.generateMipmaps = false; carte.needsUpdate = true; r.initTexture(carte); carte.image.data = null; carte.image = { data: null, width: COTE, height: COTE }; carte.source.dataReady = false;
  const feuil = new THREE.DataTexture(new Uint8Array(COTE * COTE), COTE, COTE, THREE.RedFormat); feuil.wrapS = feuil.wrapT = THREE.RepeatWrapping; feuil.minFilter = feuil.magFilter = THREE.LinearFilter; feuil.needsUpdate = true; r.initTexture(feuil); feuil.image = { data: null, width: COTE, height: COTE }; feuil.source.dataReady = false; const uSaison = { value: 1 };
  const neutre = () => { const d = new Uint8Array(SECT * SECT * 4); for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = 128; return d; }, mod = (a, n) => ((a % n) + n) % n;
  /** pose les 512 x 512 valeurs d'un secteur (d : écarts et creux, RGBA ; f : feuilles mortes, un octet) ; données absentes : neutre */
  const poseCarte = (I, J, d, f = null) => { pose(carte, I, J, d || neutre(), false); pose(feuil, I, J, f || new Uint8Array(SECT * SECT), true); };
  const pose = (tx, I, J, d, un) => { const gl = r.getContext(), t = r.properties.get(tx).__webglTexture; if (!t) return; r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, un ? 1 : 4); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); gl.texSubImage2D(gl.TEXTURE_2D, 0, mod(I, 3) * SECT, mod(J, 3) * SECT, SECT, SECT, un ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, d); r.state.unbindTexture(); };
  // ---------- matériau ----------
  const m = new THREE.MeshStandardMaterial({ name: 'sol', color: 0xffffff, roughness: 1, metalness: 0 }); const RELIEF = niveau === 'haute' ? 6 : 0, LOIN = 26, FIN = 36; /* au-delà de LOIN, une seule photo au lieu de deux ; au-delà de FIN, plus de relief lu */
  m.defaultAttributeValues = { ...m.defaultAttributeValues, aSol: [0, 0, 0, 0], aTeinte: [1, 1, 1, 1] };
  m.onBeforeCompile = (s) => {
    s.uniforms.uSolA = { value: A.texture }; if (B) s.uniforms.uSolB = { value: B.texture }; s.uniforms.uCarte = { value: carte }; s.uniforms.uFeuil = { value: feuil }; s.uniforms.uLitiere = { value: litiere }; s.uniforms.uSaison = uSaison;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PRE(T)}attribute vec4 aSol, aTeinte; flat varying int vMat; flat varying vec2 vDir; varying vec2 vSu; varying vec4 vTei;`)
      .replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
        { vMat = int( aSol.x + .5 ); float an = aSol.y * .01308997; vDir = vec2( cos( an ), sin( an ) ); vec2 n = vec2( - vDir.y, vDir.x ), l = position.xz, o = modelMatrix[ 3 ].xz;
        #ifdef USE_BATCHING
          o += batchingMatrix[ 3 ].xz;
        #endif
          float P = SOL_A[ vMat ].x * 8.;
          vSu = vec2( dot( l, vDir ), dot( l, n ) ) + mod( vec2( dot( o, vDir ), dot( o, n ) ), P ); vTei = aTeinte; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${PRE(T)}flat varying int vMat; flat varying vec2 vDir; varying vec2 vSu; varying vec4 vTei; uniform mediump sampler2DArray uSolA${LEGER ? '' : ', uSolB'}; uniform sampler2D uCarte, uFeuil, uLitiere; uniform float uSaison;
        vec4 solTire( vec2 i, uint k ) { uvec3 v = uvec3( ivec3( ivec2( i ), int( k ) ) ) * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return vec4( v & 65535u, ( v.x >> 16u ) & 65535u ) / 65535.; }`)
      .replace('#include <map_fragment>', '').replace('#include <normal_fragment_maps>', /* glsl */`
        { // --- matière du sol ---
          vec4 P = SOL_A[ vMat ]; float I = float( vMat ), D = vViewPosition.z; vec2 uv = vSu / P.x, dx = dFdx( uv ), dy = dFdy( uv ); vec4 a, b;
          float lod = max( .25 * log2( max( dot( dx, dx ) * dot( dy, dy ), 1e-24 ) ) + ${Math.log2(N).toFixed(2)}, 0. );
          ${RELIEF ? `if ( P.y > .005 && P.z < .5 && D < 10. ) { // relief en parallaxe, tout près ; la marche lit un seul niveau d'image, la photo finale garde sa netteté
            vec3 V = normalize( vViewPosition * mat3( viewMatrix ) ); vec2 vt = vec2( dot( V.xz, vDir ), dot( V.xz, vec2( - vDir.y, vDir.x ) ) ); float am = P.y / P.x * smoothstep( 10., 6., D ); vec2 pas = - vt / max( V.y, .20 ) * am / ${RELIEF}.; float h = 1., e = 1. / ${RELIEF}., q = textureLod( uSolA, vec3( uv, I ), lod ).a, q0 = q;
            for ( int i = 0; i < ${RELIEF}; i ++ ) { if ( q >= h ) break; h -= e; uv += pas; q0 = q; q = textureLod( uSolA, vec3( uv, I ), lod ).a; } float u = q - h, w = h + e - q0; uv -= pas * clamp( u / max( u + w, 1e-3 ), 0., 1. ); }` : ''}
          if ( P.z > .5 ) { // grain : deux morceaux décalés de la photo, choisis par un bruit lent et fondus sur le tiers du milieu seulement ; une seconde échelle au loin
            float k = texture( lyBruit, uv * .061 ).r * 7., i = floor( k ), f = k - i, w = clamp( ( f - .32 ) / .36, 0., 1. ); vec2 oa = sin( vec2( 3., 7. ) * i ) * 3.7, ob = sin( vec2( 3., 7. ) * ( i + 1. ) ) * 3.7, o1 = oa, o2 = ob; if ( f > .5 ) { o1 = ob; o2 = oa; w = 1. - w; }
            a = D < ${FIN + 6}. ? textureGrad( uSolA, vec3( uv + o1, I ), dx, dy ) : textureLod( uSolA, vec3( uv + o1, I ), lod + 1. ); ${LEGER ? 'b = vec4( .5, .5, .88, 1. );' : `b = D < ${FIN}. ? textureGrad( uSolB, vec3( uv + o1, I ), dx, dy ) : textureLod( uSolB, vec3( .5, .5, I ), 12. );`}
            if ( w > 0. && D < ${LOIN}. ) { vec4 a2 = textureGrad( uSolA, vec3( uv + o2, I ), dx, dy ); w = smoothstep( 0., 1., w + 1.4 * w * ( 1. - w ) * ( a2.a - a.a ) ); a = mix( a, a2, w );${LEGER ? '' : ' b = mix( b, textureGrad( uSolB, vec3( uv + o2, I ), dx, dy ), w );'} }
            float l = smoothstep( 8., 40., D ); if ( l > 0. ) { vec3 g = textureGrad( uSolA, vec3( uv * .17 + .31, I ), dx * .17, dy * .17 ).rgb; a.rgb = mix( a.rgb, sqrt( max( a.rgb * g, 0. ) ), l * .6 ); }
          } else { a = textureGrad( uSolA, vec3( uv, I ), dx, dy ); b = ${LEGER ? 'vec4( .5, .5, .74, mix( .55, 1., a.a ) )' : `D < ${FIN}. ? textureGrad( uSolB, vec3( uv, I ), dx, dy ) : textureLod( uSolB, vec3( .5, .5, I ), 12. )`}; }
          vec4 ec = texture( uCarte, vLyM.xz / ${COTE}. ); vec3 kr = exp2( ( ec.rgb * 255. - 128. ) / 127. ); vec4 g1 = texture( lyBruit, vLyM.xz * .037 ), g2 = texture( lyBruit, vLyM.xz * .0071 + .37 ); float mv = ( ( g1.r - .5 ) * .5 + ( g2.r - .5 ) * .5 ) * P.w;
          vec3 c = a.rgb / SOL_M[ vMat ] * .84; /* la photo aérienne est prise au plein soleil de midi : un peu moins clair, comme sur les photos de rue */ float te = min( vTei.a * 1.0, 1. ); vec3 teinte = pow( vTei.rgb, vec3( 2.2 ) ); c *= teinte * kr * ( 1. + .30 * mv ) * te; { float lc = dot( c, vec3( .21, .72, .07 ) ); c *= mix( 1., .66, smoothstep( .07, .32, lc ) ); } /* pierre claire au soleil : gris moyen, pas blanc */
          if ( P.z < .5 ) { float j = smoothstep( .34, .12, a.a ), v = smoothstep( .50, .78, g1.g * .6 + g2.b * .4 ); c = mix( c, mix( vec3( .045, .040, .032 ), vec3( .040, .058, .018 ), v ), j * ( vMat == ${Math.max(0, noms.indexOf('dalles'))} || vMat == ${Math.max(0, noms.indexOf('pave'))} ? .10 : .25 + .45 * v ) ); } // terre et mousse dans les joints des vieux pavés ; joints clairs des dalles et des pavés sciés
          float feu = 0.; vec3 cf = vec3( 0. );
          ${litiere ? `{ // feuilles mortes : une par case, trois trames tournées, plus ou moins serrées selon la carte ; au loin, leur teinte moyenne
            const vec3 mf = vec3( .105, .066, .028 ); vec2 wx = dFdx( vLyM.xz ), wy = dFdy( vLyM.xz ); float q = texture( uFeuil, vLyM.xz / ${COTE}. ).r * uSaison * 1.7 * ( .55 + .9 * g1.g );
            if ( q > .004 && D < 160. ) { float tr = 0., l = smoothstep( 16., 34., D ); cf = mf;
              if ( l < 1. ) for ( int k = 0; k < ${niveau === 'haute' ? 3 : 2}; k ++ ) {
                float an = .4 + float( k ) * 1.13, e = 5.6 - .8 * float( k ); mat2 M = mat2( cos( an ), - sin( an ), sin( an ), cos( an ) ); vec2 w = M * vLyM.xz * e, ic = floor( w ), fc = w - ic - .5; vec4 h = solTire( ic, uint( k ) ); if ( h.x > q * .62 ) continue;
                float ar = h.y * 6.283, t = 1.02 + .55 * h.z; mat2 N = mat2( cos( ar ), - sin( ar ), sin( ar ), cos( ar ) ); vec2 g = N * ( fc + ( h.zw - .5 ) * .22 ) * t; if ( abs( g.x ) > .5 || abs( g.y ) > .5 ) continue;
                vec2 ca = floor( vec2( h.w * 3.99, fract( h.w * 37. ) * 3.99 ) ); vec4 x = textureGrad( uLitiere, ( ca + .5 + g * .97 ) / 4., N * ( M * wx ) * e * t / 4., N * ( M * wy ) * e * t / 4. ); if ( x.a > .45 ) { cf = x.rgb * ( .70 + .75 * h.y ); tr = 1.; } }
              feu = mix( tr, min( q * .55, .75 ), l ); cf = tr > .5 ? mix( cf, mf, l ) : mf; } }` : ''}
          if ( D < 9. && ( vMat == ${Math.max(0, noms.indexOf('asphalte'))} || vMat == ${Math.max(0, noms.indexOf('dalles'))} || vMat == ${Math.max(0, noms.indexOf('beton'))} ) ) { vec2 w = vLyM.xz * 3.1, ic = floor( w ); vec4 h = solTire( ic, 7u ); float d = length( w - ic - .06 - .88 * h.xy ) / 3.1, r = .007 + .010 * h.w * h.w; if ( h.z < .30 * smoothstep( .48, .72, g2.r * .6 + g1.b * .4 ) ) c *= mix( 1., .62, smoothstep( r + .004, r, d ) ); } // vieilles gommes écrasées
          c = mix( c, cf, feu ); a.a = mix( a.a, .8, feu ); b.b = mix( b.b, .78, feu ); b.rg = mix( b.rg, vec2( .5 ), feu * .7 ); b.a = mix( b.a, 1., feu );
          diffuseColor.rgb *= c; roughnessFactor = clamp( b.b + ( g1.g - .5 ) * .10 * P.w, .25, 1. ); lyOcc = mix( 1., b.a, vMat == ${Math.max(0, noms.indexOf('dalles'))} || vMat == ${Math.max(0, noms.indexOf('pave'))} ? .45 : .9 ); lyHaut = .5 + ( a.a - .5 ) * .5 + .85 - 3.4 * ec.a;
          vec3 Nw = normalize( normal * mat3( viewMatrix ) ), Tw = normalize( vec3( vDir.x, 0., vDir.y ) - Nw * dot( Nw, vec3( vDir.x, 0., vDir.y ) ) ), Bw = cross( Tw, Nw ); vec3 nt = vec3( b.rg * 2. - 1., 0. ); nt.xy *= smoothstep( 90., 25., D ) * .75 + .25; nt.z = sqrt( max( 1. - dot( nt.xy, nt.xy ), .05 ) );
          normal = normalize( ( viewMatrix * vec4( Tw * nt.x + Bw * nt.y + Nw * nt.z, 0. ) ).xyz ); vec3 dn = fwidth( normal ); roughnessFactor = min( 1., sqrt( roughnessFactor * roughnessFactor + min( dot( dn, dn ) * .18, .12 ) ) );
        }`);
  };
  m.customProgramCacheKey = () => 'sol-v7-' + niveau; ctx.mat.prepare(m, { sol: true });
  return { materiau: m, noms, poseCarte, saison(k) { uSaison.value = k; }, dispose() { A.dispose(); B?.dispose(); carte.dispose(); feuil.dispose(); litiere?.dispose(); m.dispose(); } };
}
