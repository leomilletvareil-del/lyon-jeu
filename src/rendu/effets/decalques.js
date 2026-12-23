// Traces projetées (impacts, sang, brûlures, pneus…) : des boîtes dessinées après la scène, qui relisent la profondeur de l'image. Elles épousent donc ce qui est réellement affiché.
// Une passe, un appel de dessin ; chaque trace est éclairée comme une vraie matière (soleil, ombre, ciel, lampes, éclairs), avec relief et brillance.
import * as THREE from 'three';
import { COMMUN, OMBRES, VOUTE, LAMPES, SIMPLE } from '../glsl.js';
import { matiereDe } from './recettes.js';
const F = 20, SANG = [.58, .34, .34];
// vignettes : numéros dans la planche 8 x 8 ; relief : force des creux ; rug : rugosité ; seuil : forme découpée dans une hauteur (flaques)
export const TRACES = {
  balle_pierre: { v: [0, 1, 2], taille: .17, relief: 1 }, balle_enduit: { v: [3, 4, 5], taille: .22, relief: 1 }, balle_brique: { v: [6, 7], taille: .17, relief: 1 }, balle_beton: { v: [8, 9, 10], taille: .18, relief: 1 },
  balle_bois: { v: [11, 12], taille: .13, relief: 1 }, balle_metal: { v: [13, 14], taille: .085, relief: 1.2, rug: .35, metal: 1 }, balle_verre: { v: [15, 16], taille: .42, relief: .6, rug: .12 }, balle_terre: { v: [17, 18], taille: .20, relief: .8 }, balle_asphalte: { v: [19, 20], taille: .15, relief: 1 },
  sang: { c: SANG, v: [24, 25, 26, 27], taille: .55, rug: .16, relief: .35 }, sang_gouttes: { c: SANG, v: [28, 29], taille: .30, rug: .16, relief: .5 }, sang_flaque: { c: SANG, v: [30, 31], taille: 1.5, rug: .05, relief: .15, seuil: [.93, .30], temps: 14 }, sang_trainee: { c: SANG, v: [32, 33], taille: .5, rug: .2, relief: .2 },
  brulure: { v: [34, 35], taille: 2.6, rug: .95 }, suie: { v: [36, 37], taille: 1.4, rug: .95 }, huile: { v: [38], taille: 1.2, rug: .06, seuil: [.9, .35], temps: 25 }, eau: { v: [39], taille: 1.2, rug: .04, seuil: [.8, .3], temps: 3, vie: 60 },
  pneu: { v: [40], taille: .4, rug: .8, bande: true }, griffure: { v: [41, 42], taille: .5, rug: .4, metal: .6, relief: .8 }, pas: { v: [43], taille: .15, rug: .7 }, pas_g: { v: [44], taille: .15, rug: .7 }, peinture: { v: [45, 46], taille: .7, rug: .35, relief: .2 }, fissure: { v: [47, 48], taille: .8, relief: .8 }, eclat_grenade: { v: [49, 50], taille: 1.6, relief: 1 }, boue: { v: [51], taille: .4, rug: .6, bande: true },
};
const PAR_MATIERE = { pierre: 'balle_pierre', enduit: 'balle_enduit', brique: 'balle_brique', beton: 'balle_beton', bois: 'balle_bois', metal: 'balle_metal', tole: 'balle_metal', verre: 'balle_verre', terre: 'balle_terre', herbe: 'balle_terre', asphalte: 'balle_asphalte', pave: 'balle_pierre', tuile: 'balle_brique', tissu: 'balle_terre', vegetal: null, eau: null, chair: null, neige: 'balle_terre' };
export function creerDecalques(R, U, niveau, prof) {
  const MAX = { haute: 512, moyenne: 256, legere: 96 }[niveau] || 256, plaque = niveau === 'legere', tous = [], traits = new Map();
  const tA = { value: null }, tB = { value: null };
  // en attendant la vraie planche : des taches rondes à bord irrégulier
  const attente = (() => { const n = 64, a = new Uint8Array(n * n * 4), b = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, u = ((x + .5) / n * 8) % 1 * 2 - 1, v = ((y + .5) / n * 8) % 1 * 2 - 1, r = Math.hypot(u, v), o = Math.max(0, Math.min(1, (.85 - r) * 5)); a[i] = a[i + 1] = a[i + 2] = 128; a[i + 3] = o * 255; b[i] = b[i + 1] = 128; b[i + 2] = 200; b[i + 3] = 128; } return [a, b].map((d) => { const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }); })(); tA.value = attente[0]; tB.value = attente[1];
  const geo = new THREE.InstancedBufferGeometry(), src = plaque ? new THREE.PlaneGeometry(2, 2) : new THREE.BoxGeometry(2, 2, 2); geo.setAttribute('position', src.attributes.position); geo.setIndex(src.index);
  const D = new Float32Array(MAX * F), ib = new THREE.InstancedInterleavedBuffer(D, F, 1); ib.setUsage(THREE.DynamicDrawUsage); ['dA', 'dB', 'dC', 'dD', 'dE'].forEach((k, i) => geo.setAttribute(k, new THREE.InterleavedBufferAttribute(ib, 4, i * 4))); geo.instanceCount = 0;
  const defs = R.mat.prepare.defs.filter((d) => !/LY_ECRAN|LY_MOUILLE/.test(d)).map((d) => (/LY_TAPS/.test(d) ? '#define LY_TAPS 6' : d)).join('\n') + '\n';
  const m = new THREE.ShaderMaterial({ name: 'decalques', transparent: true, depthWrite: false, depthTest: plaque, side: plaque ? THREE.DoubleSide : THREE.BackSide, polygonOffset: plaque, polygonOffsetFactor: -4, polygonOffsetUnits: -4, toneMapped: plaque, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...U, tA, tB, invVue: { value: R.camera.matrixWorld }, ...prof },
    vertexShader: `attribute vec4 dA, dB, dC, dD, dE; flat varying vec4 gA, gB, gC, gD, gE; varying vec2 vQ; varying highp vec3 vLyM; void main() { gA = dA; gB = dB; gC = dC; gD = dD; gE = dE; vec3 n = normalize( cross( dB.xyz, dC.xyz ) ); vec3 p = dA.xyz + dB.xyz * position.x + dC.xyz * position.y + n * ( ${plaque ? '.008' : 'position.z * dA.w'} ); vQ = position.xy; vLyM = p; gl_Position = projectionMatrix * viewMatrix * vec4( p, 1. ); }`,
    fragmentShader: defs + COMMUN + OMBRES + VOUTE + LAMPES + SIMPLE + /* glsl */`
flat varying vec4 gA, gB, gC, gD, gE; varying vec2 vQ; uniform sampler2D tA, tB; ${plaque ? '' : 'uniform highp sampler2D tProf; uniform vec4 prof; uniform vec2 taille, proj; uniform mat4 invVue;'}
void main() {
  vec3 N = normalize( cross( gB.xyz, gC.xyz ) ), p, ng; vec2 q;
  ${plaque ? 'p = vLyM; q = vQ; ng = N; float k = 1.;' : `vec2 s = gl_FragCoord.xy / taille; float z = prof.x / ( texture2D( tProf, s ).x * prof.z + prof.y ); p = ( invVue * vec4( ( s * 2. - 1. ) * z / proj, - z, 1. ) ).xyz; vec3 d = p - gA.xyz; float h = dot( d, N ) / gA.w; q = vec2( dot( d, gB.xyz ) / dot( gB.xyz, gB.xyz ), dot( d, gC.xyz ) / dot( gC.xyz, gC.xyz ) );
  ng = normalize( cross( dFdx( p ), dFdy( p ) ) ); if ( dot( ng, cameraPosition - p ) < 0. ) ng = - ng; if ( abs( h ) > 1. || abs( q.x ) > 1. || abs( q.y ) > 1. ) discard; float k = smoothstep( .15, .5, dot( ng, N ) ) * ( 1. - smoothstep( .7, 1., abs( h ) ) ); if ( k < .01 ) discard; ng = normalize( mix( N, ng, .6 ) );`}
  vec2 uv = q * .5 + .5; if ( gE.y > gE.x ) uv.y = fract( mix( gE.x, gE.y, uv.y ) ); vec2 g = vec2( length( gB.xyz ), length( gC.xyz ) ); float e = length( fwidth( p ) ); vec2 dx = vec2( min( e / g.x * .5, .25 ), 0. ) / 8., dy = vec2( 0., min( e / g.y * .5, .25 ) ) / 8.;
  float v = gB.w; vec2 c = vec2( mod( v, 8. ), 7. - floor( v / 8. ) ); uv = ( c + clamp( uv, .012, .988 ) ) / 8.; vec4 a = textureGrad( tA, uv, dx, dy ), b = textureGrad( tB, uv, dx, dy );
  float o = gE.z > 0. ? smoothstep( gE.z, gE.z + .05 + min( e / g.x, .2 ), a.a ) : a.a; o *= gC.w * k; if ( o < .004 ) discard;
  vec3 U = gB.xyz / g.x, W = gC.xyz / g.y; vec2 nt = ( b.xy * 2. - 1. ) * gE.w; if ( gE.z > 0. ) { nt *= .3; } vec3 n = normalize( ng + U * nt.x + W * nt.y ); float rug = clamp( b.z * ( gD.w < 0. ? 1. : gD.w ), .04, 1. );
  vec3 alb = pow( a.rgb, vec3( 2.2 ) ) * gD.rgb; vec3 vo = lyVoute( p, ng, vec3( 0., 1., 0. ), 1. ); float de = lyInt( p ), ci = vo.x, so = dot( ng, lySoleilDir ) > 0. ? lyOmbre( p, ng ) : 0.; vec3 L = alb * lyEclaire( p, n, so, ci ) * mix( .5, 1., b.a );
  // brillance (sang frais, huile, métal nu) : soleil et ciel
  vec3 V = normalize( cameraPosition - p ), H = normalize( V + lySoleilDir ); float al = rug * rug, nh = max( dot( n, H ), 0. ), dn = nh * nh * ( al * al - 1. ) + 1., fr = .04 + ( max( 1. - rug, .04 ) - .04 ) * pow( 1. - max( dot( n, V ), 0. ), 5. ), mx = max( alb.r, max( alb.g, alb.b ) ), sa = 1. - min( alb.r, min( alb.g, alb.b ) ) / max( mx, 1e-4 ); vec3 f0 = fr * mix( vec3( 1. ), alb / max( mx, 1e-4 ), sa * .85 ) * ( 1. - .45 * sa ); /* un liquide très coloré (sang) garde sa couleur, même en rasant */ if ( gE.w > 1.1 ) f0 = max( f0, alb * .8 );
  so *= 1. - de; ci *= 1. - de;
  L += f0 * ( lySoleilC * ( so * max( dot( n, lySoleilDir ), 0. ) * min( al * al / ( 3.1416 * dn * dn ) * .25, 24. ) ) + mix( lyCielC * .3183, lyBrumeB, .5 ) * ( ci * ( 1. - rug * .8 ) ) + lyArtificiel( p, normalize( n + V * .3 ) ) * ( 1. - rug ) * .6 );
  vec4 air = lyAir( cameraPosition, p ); L = mix( L, air.rgb, air.a ); gl_FragColor = vec4( min( L, vec3( 60. ) )${plaque ? '' : ' * o'}, o ); ${plaque ? '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n  gl_FragColor.rgb *= o;\n' : ''}
}` });
  const mesh = new THREE.Mesh(geo, m); mesh.name = 'decalques'; mesh.frustumCulled = false; mesh.renderOrder = 10; mesh.visible = false; mesh.layers.set(plaque ? 1 : 0); (plaque ? R.scene : R.apres).add(mesh);
  const u = new THREE.Vector3(), v = new THREE.Vector3(), nn = new THREE.Vector3(), c = new THREE.Vector3(), im = new THREE.Matrix4(), coul = new THREE.Color(); let sale = true, t = 0, cx = 1e9, cz = 1e9, anime = false; const inconnu = new Set();
  const type = (nom) => { const T = TRACES[nom]; if (T) return T; if (!inconnu.has(nom)) { inconnu.add(nom); console.warn('[decalques] type inconnu :', nom); } return TRACES.suie; };
  const ote = (d) => { const i = tous.indexOf(d); if (i >= 0) { tous.splice(i, 1); sale = true; } };
  const range = (d) => { if (tous.length >= MAX) { let k = tous.findIndex((e) => !e.trait || e.fin < Infinity); if (k < 0) k = 0; tous.splice(k, 1); } tous.push(d); sale = true; return d; };
  const nuance = (c, k) => (k ? [c[0] * k[0], c[1] * k[1], c[2] * k[2]] : c), teinte = (h) => { if (h === undefined || h === null) return [1, 1, 1]; if (Array.isArray(h)) return h; coul.set(h); return [coul.r, coul.g, coul.b]; };
  const api = { tous, MAX, stats: { traces: 0 },
    /** { x, y, z, nx, ny, nz, type, taille, angle, couleur, opacite, duree, profondeur, objet, etire } */
    pose(o) {
      const T = type(o.type || 'suie'), s = (o.taille ?? T.taille) * .5; nn.set(o.nx ?? 0, o.ny ?? (o.nx === undefined && o.nz === undefined ? 1 : 0), o.nz ?? 0); if (nn.lengthSq() < 1e-6) nn.set(0, 1, 0); nn.normalize(); const an = o.angle ?? (/balle|sang|bru|suie|huile|eau|peint|fiss|eclat/.test(o.type) ? Math.random() * 6.2832 : 0);
      u.set(Math.abs(nn.y) > .9 ? 1 : 0, Math.abs(nn.y) > .9 ? 0 : 1, 0).cross(nn).normalize(); v.crossVectors(nn, u); const co = Math.cos(an), si = Math.sin(an), et = o.etire ?? 1, U1 = u.clone().multiplyScalar(co).addScaledVector(v, si), V1 = v.clone().multiplyScalar(co).addScaledVector(u, -si), sol = nn.y > .7;
      const d = { x: o.x, y: o.y, z: o.z, u: U1.multiplyScalar(s), v: V1.multiplyScalar(s * et), p: o.profondeur ?? (sol ? Math.max(.07, Math.min(.22, s * .35)) : Math.max(.24, s * .55)), t: T.v[(Math.random() * T.v.length) | 0], T, c: nuance(teinte(o.couleur), T.c), o: o.opacite ?? 1, ne: t, fin: Infinity, fondu: 1, vie: o.duree ?? T.vie ?? 240, objet: o.objet || null };
      if (d.objet) { d.objet.updateWorldMatrix(true, false); im.copy(d.objet.matrixWorld).invert(); d.l = c.set(d.x, d.y, d.z).applyMatrix4(im).clone(); d.lu = d.u.clone().transformDirection(im).multiplyScalar(d.u.length()); d.lv = d.v.clone().transformDirection(im).multiplyScalar(d.v.length()); }
      d.retire = (f = 1) => { if (d.fin === Infinity) { d.fin = t + f; d.fondu = Math.max(f, .01); anime = true; } }; if (T.seuil) anime = true; return range(d);
    },
    /** le trou qui convient à la matière */
    impact(matiere, o) { const k = PAR_MATIERE[matiereDe(matiere)]; if (!k) return null; const q = o.calibre ?? 1; return api.pose({ ...o, type: k, taille: TRACES[k].taille * (.75 + .5 * Math.random()) * (.6 + .4 * q) }); },
    /** trait continu (pneu, sang, boue) : à appeler à chaque image avec la même clé */
    trace(cle, o) {
      let k = traits.get(cle); if (!k) { traits.set(cle, { x: o.x, y: o.y, z: o.z, v: Math.random(), vu: t, d: null }); return; } k.vu = t; const dx = o.x - k.x, dy = o.y - k.y, dz = o.z - k.z, l = Math.hypot(dx, dy, dz); if (l < .02) return; if (l > 4) { Object.assign(k, { x: o.x, y: o.y, z: o.z, d: null }); return; }
      const T = type(o.type || 'pneu'), la = (o.largeur ?? .2) * .5, pas = T.bande ? la * 4 : l; let d = k.d; // on allonge le morceau en cours tant qu'il reste droit et court
      const fx = dx / l, fz = dz / l; if (!d || l > 1.4 || (k.fx !== undefined && l > .25 && fx * k.fx + fz * k.fz < .9985)) { if (d) { Object.assign(k, { x: d.bx, y: d.by, z: d.bz, v: d.v1 }); k.d = null; k.fx = undefined; return api.trace(cle, o); } d = range({ trait: true, u: new THREE.Vector3(), v: new THREE.Vector3(), p: .12, t: T.v[0], T, c: nuance(teinte(o.couleur), T.c), o: o.opacite ?? 1, ne: t, fin: Infinity, fondu: 1, vie: o.duree ?? 120, objet: null, retire(f = 1) { this.fin = t + f; this.fondu = f; anime = true; } }); k.d = d; k.fx = fx; k.fz = fz; }
      d.bx = o.x; d.by = o.y; d.bz = o.z; d.x = (k.x + o.x) / 2; d.y = (k.y + o.y) / 2; d.z = (k.z + o.z) / 2; d.u.set(-fz * la, 0, fx * la); d.v.set(dx * .5, dy * .5, dz * .5); d.v0 = k.v; d.v1 = k.v + l / pas; d.o = Math.max(d.o * .7 + (o.opacite ?? 1) * .3, 0); sale = true;
    },
    coupe(cle) { traits.delete(cle); }, vide() { tous.length = 0; traits.clear(); sale = true; },
    planche(a, b) { const f = (im, srgb) => { const x = new THREE.Texture(im); x.flipY = true; x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter; x.anisotropy = 4; x.colorSpace = THREE.NoColorSpace; x.needsUpdate = true; void srgb; return x; }; tA.value = f(a); tB.value = f(b); },
    maj(dt, camera) {
      t += dt; if (!tous.length) { mesh.visible = false; return; } const p = camera.position; let suit = false; for (const [k, q] of traits) if (t - q.vu > .5) traits.delete(k);
      for (let i = tous.length - 1; i >= 0; i--) { const d = tous[i]; if (t >= d.fin) { ote(d); continue; } if (d.fin === Infinity && t - d.ne > d.vie) d.retire(6); if (d.objet) { suit = true; if (!d.objet.parent) { ote(d); continue; } const w = d.objet.matrixWorld; c.copy(d.l).applyMatrix4(w); d.x = c.x; d.y = c.y; d.z = c.z; d.u.copy(d.lu).transformDirection(w).multiplyScalar(d.lu.length()); d.v.copy(d.lv).transformDirection(w).multiplyScalar(d.lv.length()); } }
      if (!sale && !anime && !suit && Math.hypot(p.x - cx, p.z - cz) < 6) return; cx = p.x; cz = p.z; sale = false; let n = 0, bouge = false;
      for (const d of tous) { if (Math.abs(d.x - p.x) > 130 || Math.abs(d.z - p.z) > 130 || n >= MAX) continue; const o = n++ * F, T = d.T; let k = d.o; if (d.fin < Infinity) { k *= Math.max(0, (d.fin - t) / d.fondu); bouge = true; } D[o] = d.x; D[o + 1] = d.y; D[o + 2] = d.z; D[o + 3] = d.p; D[o + 4] = d.u.x; D[o + 5] = d.u.y; D[o + 6] = d.u.z; D[o + 7] = d.t; D[o + 8] = d.v.x; D[o + 9] = d.v.y; D[o + 10] = d.v.z; D[o + 11] = Math.min(k, 1); D[o + 12] = d.c[0]; D[o + 13] = d.c[1]; D[o + 14] = d.c[2]; D[o + 15] = T.rug ?? 1; D[o + 16] = d.v0 ?? 0; D[o + 17] = d.v1 ?? 0; let s = 0; if (T.seuil) { const q = Math.min(1, (t - d.ne) / T.temps); s = T.seuil[0] + (T.seuil[1] - T.seuil[0]) * (1 - (1 - q) ** 2.2); if (q < 1) bouge = true; } D[o + 18] = s; D[o + 19] = (T.relief ?? 0) + (T.metal ? .15 : 0); }
      anime = bouge; geo.instanceCount = n; mesh.visible = n > 0; api.stats.traces = n; if (n) { ib.clearUpdateRanges(); ib.addUpdateRange(0, n * F); ib.needsUpdate = true; }
    },
  };
  api.mesh = mesh; return api;
}
