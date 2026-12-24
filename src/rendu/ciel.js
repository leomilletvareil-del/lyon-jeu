// Ciel, soleil, lune, temps qu'il fait. Tout est continu : une heure (0 à 24, heure légale) et un temps (TEMPS) donnent la place des astres, la couleur de la lumière, l'air, les nuages et le développement.
//   ciel.horloge(h)            règle l'heure (à chaque image si l'on veut)            ciel.meteo(nom | { champs }, duree)   change le temps
//   ciel.regle(nom, duree)     préréglage (heure + temps) : matin, apresmidi, heuredoree, nuit, pluie, orage…
import * as THREE from 'three';
import { Atmosphere, VOUTE_CIEL } from './atmosphere.js';
import { creerNuages, NUAGES_VUE } from './nuages.js';
import { Environnement } from './environnement.js';
import { AMBIANCES, TEMPS } from './ambiances.js';
import { moment, mel, pal, ECART, HORIZON } from './moment.js';
import { COMMUN } from './glsl.js';
import { chargePaquet, oublie } from '../core/paquet.js';
const RAD = Math.PI / 180, LAT = 45.76 * RAD;
const COULEUR = /* glsl */`
uniform vec3 cielP, cielVu, nuitZ, nuitH, solEnv, nuSolD; uniform vec4 cielQ; // lumière du soleil (x échelle), tirage [clarté, gamma, saturation], nuit au zénith et à l'horizon, sol ; couvert, éclair, ville, -
const mat3 aK = mat3( .7115, -.0560, -.0805, .5785, 1.2225, .1165, -.1739, .0238, 1.2810 ); // colonnes de K (moment.js)
vec3 tire( vec3 c ) { float l = max( dot( c, vec3( .2126, .7152, .0722 ) ), 1e-5 ); return max( mix( vec3( l ), c, cielVu.z ), 0. ) * ( cielVu.x * pow( l * 2., cielVu.y - 1. ) ); }
vec3 cielFond( vec3 d ) { float y = max( d.y, 0. ); vec3 c = tire( max( aK * cielPur( d ), 0. ) * cielP ) * ( 1. + ${HORIZON.toFixed(2)} * exp( - y * 7. ) ); return c + mix( nuitH, nuitZ, pow( y, .42 ) ) + cielQ.z * vec3( .085, .052, .030 ) * exp( - y * 7.5 ); }
/** ciel et nuages, sans les astres */
vec3 cielTout( vec3 d ) { return nuPose( cielFond( d ), d, dot( d, nuSolD ) ); }
`;
export async function creerCiel(R, U, { base, niveau, inverse, nom }) {
  const { renderer, scene } = R, photo = /[?&]photo/.test(globalThis.location?.search || ''), atmo = new Atmosphere(renderer), nuages = await creerNuages(R, U, { base, niveau, photo });
  const v3 = (...a) => ({ value: new THREE.Vector3(...a) }), u = { cielV: { value: atmo.V.texture }, solCiel: v3(0, 1, 0), cielP: v3(1, 1, 1), cielVu: v3(1, 1, 1), nuitZ: v3(), nuitH: v3(), solEnv: v3(), nuSolD: v3(0, 1, 0), cielQ: { value: new THREE.Vector4() }, soleilA: { value: new THREE.Vector4() }, soleilB: { value: new THREE.Vector4() }, coulA: v3(), coulB: v3(), lune: { value: 0 }, foudre: { value: new THREE.Vector4(1, 0, 0, 0) }, alT: { value: null }, alP: { value: new THREE.Vector2(0, .008) }, lySoleilC: U.lySoleilC, lyCielC: U.lyCielC, sideral: { value: new THREE.Matrix3() }, ...nuages.vue,
    lyTemps: U.lyTemps, lySoleilDir: U.lySoleilDir, lyBrumeA: U.lyBrumeA, lyBrumeB: U.lyBrumeB, lyBrumeC: U.lyBrumeC, lyBrumeP: U.lyBrumeP, lyBrumeQ: U.lyBrumeQ, lyBrumeF: U.lyBrumeF, lyBruit: U.lyBruit, lyOmbreR: U.lyOmbreR };
  const geo = new THREE.BoxGeometry(2, 2, 2), LECT = VOUTE_CIEL + NUAGES_VUE + COULEUR;
  const ciel = new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u, toneMapped: niveau === 'legere',
    vertexShader: `varying vec3 vD; varying highp vec3 vLyM; void main(){ vD = position; vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * position * 10., 1. ); gl_Position = vec4( p.xy, ${inverse ? '0.' : 'p.w * .9999999'}, p.w ); vLyM = cameraPosition; }`,
    fragmentShader: COMMUN + (niveau === 'legere' ? '' : '#define NU_DOUX\n') + LECT + /* glsl */`
    varying vec3 vD; uniform vec4 soleilA, soleilB; uniform vec3 coulA, coulB; uniform float lune; uniform mat3 sideral;
    // montagnes : quatre plans de sommets réels (tools/rendu/alpes.py), chacun fondu dans l'air selon sa distance ; neige au-dessus de 2 700 m
    uniform sampler2D alT; uniform vec2 alP; uniform vec3 lySoleilC, lyCielC;
    vec3 montagnes( vec3 c, vec3 d ) { if ( alP.x <= .001 || d.y > .076 || d.y < -.03 ) return c; float el = asin( d.y ) * 57.29578, a = fract( atan( d.x, - d.z ) * .15915494 + 1. ) * 4096. - .5; int i = int( floor( a ) ); float f = a - floor( a );
      for ( int k = 3; k >= 0; k -- ) { vec2 p = mix( texelFetch( alT, ivec2( i & 4095, k ), 0 ).xy, texelFetch( alT, ivec2( ( i + 1 ) & 4095, k ), 0 ).xy, f ); float n = texture( lyBruit, vec2( a * .021, el * 1.7 + float( k ) * .3 ) ).g, m = smoothstep( -.010, .014, p.x + ( n - .5 ) * .035 - el ) * step( 1., p.y ); if ( m <= 0. ) continue;
        float alt = 300. + p.y * 1000. * tan( el * .01745329 ) + p.y * p.y * .0683, r = texture( lyBruit, vec2( a * .0043 + el * .11, el * .55 + float( k ) * .17 ) ).r, ne = smoothstep( 2450., 3000., alt + ( r - .5 ) * 900. ); vec3 b = mix( mix( vec3( .045, .060, .035 ), vec3( .16, .15, .135 ), smoothstep( 1300., 2100., alt ) ), vec3( .80, .82, .86 ), ne ), T = exp( - p.y * alP.y * vec3( .80, .97, 1.26 ) );
        c = mix( c, b * ( lySoleilC * ( .16 + .52 * r ) + lyCielC * .7 ) * .3183 * T + c * ( 1. - T ), m * alP.x ); }
      return c; }
    uniform vec4 foudre; // direction x, z, graine, force
    float ligne( float v, float g ) { float x = 0., a = 1., f = 5.; for ( int i = 0; i < 5; i ++ ) { float q = v * f + g * ( float( i ) + 1.7 ), k = floor( q ), r = q - k; x += a * ( mix( fract( sin( k * 127.1 + g ) * 43758.5 ), fract( sin( ( k + 1. ) * 127.1 + g ) * 43758.5 ), r ) - .5 ); a *= .52; f *= 2.3; } return x; }
    float h3( vec3 p ) { return fract( sin( dot( p, vec3( 127.1, 311.7, 74.7 ) ) ) * 43758.5453 ); }
    void main() {
      vec3 d = normalize( vD ), c = cielFond( d ); float bas = smoothstep( -.004, .012, d.y );
      // étoiles : elles tournent avec le ciel
      if ( lyTemps.y > .55 && d.y > .04 ) { vec3 s = sideral * d, q = s * 150., i = floor( q ); float h = h3( i ); if ( h > .9925 ) { vec3 o = fract( q ) - .3 - .4 * vec3( h3( i + 3. ), h3( i + 7. ), h3( i + 11. ) ); float g = h3( i + 5. ), a = smoothstep( .20, .0, length( o ) ); c += mix( vec3( 1., .82, .62 ), vec3( .72, .84, 1. ), g ) * a * ( .04 + .55 * pow( h3( i + 17. ), 7. ) ) * smoothstep( .55, 1., lyTemps.y ) * smoothstep( .04, .35, d.y ) * ( .8 + .2 * sin( lyTemps.x * ( 3. + g * 4. ) + g * 40. ) ); } }
      // lune : disque éclairé de côté selon son âge ; soleil : disque et auréole
      if ( soleilB.w > .001 ) { float a = acos( clamp( dot( d, soleilB.xyz ), -1., 1. ) ), r = .0088; if ( a < r * 1.05 ) { vec3 x = normalize( cross( soleilB.xyz, vec3( 0., 1., 0. ) ) ), y = cross( x, soleilB.xyz ); vec2 q = vec2( dot( d, x ), dot( d, y ) ) / r; float z = sqrt( max( 1. - dot( q, q ), 0. ) ), an = lune * 6.2831853, ph = smoothstep( -.05, .12, dot( vec3( q.x, q.y, z ), vec3( sin( an ), 0., - cos( an ) ) ) ), t = texture( lyBruit, q * .11 + .3 ).r, f = texture( lyBruit, q * .33 + .1 ).g; c += coulB * soleilB.w * smoothstep( r, r * .95, a ) * ph * ( .55 + .45 * smoothstep( .22, .72, t ) ) * ( .82 + .3 * f ); } c += coulB * soleilB.w * .022 * exp( - a * 26. ); }
      if ( soleilA.w > .001 ) { float a = acos( clamp( dot( d, soleilA.xyz ), -1., 1. ) ); c += coulA * soleilA.w * ( smoothstep( .0056, .0046, a ) * 60. + 1.6 * exp( - a * 62. ) + .16 * exp( - a * 11. ) ); }
      c = montagnes( c, d ); c = nuPose( c, d, dot( d, nuSolD ) );
      if ( foudre.w > .002 ) { float a = atan( d.x * foudre.y - d.z * foudre.x, d.x * foudre.x + d.z * foudre.y ), v = d.y * 3.2; if ( abs( a ) < .7 && v < 1.35 ) { float x = ligne( v, foudre.z ) * .11, l = abs( a - x ), br = 1e3; for ( int i = 0; i < 3; i ++ ) { float v0 = .85 - .27 * float( i ), t = v0 - v; if ( t > 0. && t < .42 ) br = min( br, abs( a - ligne( v0, foudre.z ) * .11 - t * ( fract( foudre.z * ( 3.1 + float( i ) ) ) - .5 ) * .9 - ligne( v * 1.7, foudre.z + float( i ) * 7. ) * .05 ) + t * .004 ); } float h = smoothstep( 1.35, 1.0, v ); c += vec3( .80, .87, 1. ) * foudre.w * h * ( 60. * smoothstep( .0022, .0006, l ) + 16. * smoothstep( .0015, .0004, br ) + .9 * exp( - l * 60. ) + .22 * exp( - l * 9. ) ); } }
      vec4 air = lyAir( cameraPosition, cameraPosition + normalize( vec3( d.x, max( d.y, .0 ), d.z ) ) * 9000. ); c = mix( c, air.rgb, mix( air.a * exp( - max( d.y, 0. ) * 38. ), 1., 1. - bas ) );
      c *= 1. + ( lyIgn( gl_FragCoord.xy ) - .5 ) * .02; gl_FragColor = vec4( min( c, vec3( 200. ) ), 1. ); // un rien de bruit : pas de paliers dans le dégradé
      ${niveau === 'legere' ? '#include <tonemapping_fragment>\n#include <colorspace_fragment>' : ''}
    }` }));
  ciel.frustumCulled = false; ciel.renderOrder = 9000; ciel.layers.set(1); ciel.name = 'ciel'; ciel.matrixAutoUpdate = false; scene.add(ciel);
  // reflets : le même ciel, avec un sol éclairé en dessous (sans les disques, déjà fournis par la lumière directe)
  const env = new Environnement(renderer, { uniforms: u, fragment: LECT + 'vec3 cielEnv( vec3 d ) { vec3 c = cielTout( vec3( d.x, abs( d.y ), d.z ) ); return mix( solEnv, c, smoothstep( -.03, .02, d.y ) ); }\n' }, niveau === 'haute' ? 256 : 128); scene.environment = env.texture;
  const soleil = new THREE.DirectionalLight(0xffffff, 1); soleil.name = 'soleil'; scene.add(soleil, soleil.target);

  // ---------- état
  const E = { jour: 240, lune: .47, heure: 15, meteo: { ...TEMPS.beau }, nom, mouille: 0, flaques: 0, neige: 0, vent: new THREE.Vector3(.86, 0, .5), eclair: 0 }; let va = null, vaM = null, horloge = null, rapide = 0, vite = 0, dernier = new THREE.Vector3(9, 9, 9);
  const set = (o, a, k = 1) => o.value.set(a[0] * k, a[1] * k, a[2] * k), L = {}; // L : lumière du moment, lisible par les autres (R.ciel.lumiere)
  const calcule = () => {
    const m = Object.assign(L, moment(E, atmo)), M = E.meteo; L.dirV.fromArray(m.dir); U.lySoleilDir.value.copy(L.dirV); set(U.lySoleilC, m.Es); { const l = .2126 * m.Ec[0] + .7152 * m.Ec[1] + .0722 * m.Ec[2]; set(U.lyCielC, m.Ec.map((x) => l + (x - l) * m.froid)); U.lyAmbiP.value.set(m.froid, 1 + .50 * (1 - m.nu) + (niveau === 'legere' ? .25 + .35 * m.ambNuit : 0) /* sans reflets d'écran, sans lueurs lointaines et avec un oeil qui ne sait pas si la rue est à l'ombre, ce niveau serait plus sombre que les autres */, 0, 0); } const f = Math.max(...m.Es, 1e-6); soleil.color.setRGB(m.Es[0] / f, m.Es[1] / f, m.Es[2] / f, THREE.LinearSRGBColorSpace); soleil.intensity = f;
    set(U.lySolC, m.solEnv, Math.PI); set(u.solEnv, m.solEnv); set(U.lyRebond, m.rebond); set(U.lyRebondDir, m.rebondDir); set(U.lyBrumeA, m.hz[0]); set(U.lyBrumeB, m.hz[1]); set(U.lyBrumeC, m.hz[2]); set(U.lyBrumeF, m.brumeF); U.lyBrumeP.value.set(M.brume[0], 1 / M.brume[1], U.lyBrumeP.value.z, .97); U.lyBrumeQ.value.set(m.brouillard[0], m.brouillard[1], -6, 0);
    atmo.maj(m.trouble, m.sol[1]); u.solCiel.value.set(m.sol[0], 0, m.sol[2]).normalize(); u.nuSolD.value.copy(L.dirV); u.cielP.value.setScalar(m.cielP); set(u.cielVu, m.D.vu); set(u.nuitZ, m.nuitZ); set(u.nuitH, m.nuitH); u.cielQ.value.set(m.voile, E.eclair, m.ville, 0);
    const v = nuages.vue; set(v.nuSol, m.nuSol); set(v.nuSolH, m.nuSolH); set(v.nuCiel, m.nuCiel); set(v.nuBas, m.nuBas); v.nuE.value.y = m.nuAir; U.lyNuageP.value.y = (1 - m.voile) * (M.nuages > .02 ? 1 : 0) * pal(.05, .20, m.dir[1]) * (m.nuitee ? .7 : 1);
    u.soleilA.value.set(...m.sol, (1 - m.voile) ** 3 * pal(-.03, .01, m.sol[1])); set(u.coulA, m.jour); u.soleilB.value.set(...m.lune, (1 - m.voile) ** 3 * pal(-.01, .06, m.lune[1]) * (.12 + .88 * m.nu)); u.coulB.value.set(1.5, 1.42, 1.28); u.lune.value = E.lune;
    { const H = 15 * RAD * (E.heure - ECART) + E.jour / 365.25 * 6.2831853, c = Math.cos(H), s = Math.sin(H), sl = Math.sin(LAT), cl = Math.cos(LAT); /* repère horizontal -> équatorial */ u.sideral.value.set(c, -s * cl, s * sl, 0, sl, cl, -s, -c * cl, c * sl); }
    if (R.post?.rayons) { const r = R.post.rayons.dens; r.x = m.rais; r.y = 1 / 50; r.z = R.camera.position.y - 1.6; }
    u.alP.value.set(u.alT.value ? (1 - m.voile) * (1 - Math.min(1, M.brouillard * 1.6)) : 0, .0042 + M.aod * .026);
    const am = R.ambiance; am.soleil.copy(L.dirV); Object.assign(am, { heure: E.heure, nuit: m.ambNuit, pluie: M.pluie, neige: M.neige, brouillard: M.brouillard, orage: M.orage, voile: m.voile, vent: M.vent, nom: E.nom }); U.lyOmbreR.value.x = mel(m.D.flou, .30, m.voile); U.lyOmbreR.value.y = mel(m.D.etal, .05, m.voile); Object.assign((R.image ??= {}), m.image); scene.environmentIntensity = 1 + E.eclair * 2.2;
  }; L.dirV = new THREE.Vector3(0, 1, 0);
  const fini = () => { env.tout(); R.ombres?.toutRefaire(); dernier.copy(L.dirV); C.version++; };
  const tout = () => { calcule(); if (photo) return nuages.reprise(E.meteo, L.dirV).then(fini); nuages.tout(E.meteo, L.dirV, R.camera.position); fini(); };
  // orage : des coups espacés, deux à quatre pulsations chacun, un trait visible une fois sur deux, le tonnerre à la vitesse du son
  let prochain = 4, coup = null; const orage = (dt) => {
    const f = E.meteo.orage; if (f > .15 && dt > 0 && (prochain -= dt * f) < 0) C.coup(); if (!coup) { if (E.eclair) { E.eclair = 0; u.foudre.value.w = 0; } return; }
    coup.t += dt; let k = 0; for (const p of coup.p) { const q = coup.t - p[0]; if (q >= 0) k = Math.max(k, p[1] * Math.exp(-q * 13)); } E.eclair = k * coup.force; u.foudre.value.w = coup.trait ? Math.min(1, k * 1.3) : 0; if (coup.t > 1.4) coup = null;
  };
  const pose = (m) => { E.mouille = Math.max(m.humide, m.pluie); E.flaques = Math.max(m.humide * .5, m.pluie); E.neige = m.neige * .75; };
  const C = {
    soleil, ciel, lenteur: 0, AMBIANCES, TEMPS, E, lumiere: L, nuages, atmo, env, version: 0,
    /** préréglage : heure + temps. En `duree` secondes, le soleil fait vraiment le chemin. */
    async regle(n, d = 0) { const a = AMBIANCES[n]; if (!a) { console.warn('ambiance inconnue : ' + n); return; } E.nom = n; if (d <= 0) { va = vaM = null; E.heure = a.heure; E.meteo = { ...TEMPS[a.temps] }; pose(E.meteo); await tout(); return; } C.meteo(a.temps, d); if (horloge?.() != null) { rapide = d; return; } const de = E.heure; let h = a.heure; if (h < de - .01) h += 24; if (h - de > 14) h -= 24; va = { de, a: h, t: 0, d }; },
    /** heure légale, 0..24, à tout moment */
    horloge(h) { va = null; h = ((h % 24) + 24) % 24; if (Math.abs(h - E.heure) > 1.5 && Math.abs(h - E.heure) < 22.5) { E.heure = h; tout(); } else E.heure = h; E.nom = C.nomDe(); },
    /** temps : nom de TEMPS ou { champs }, en `duree` secondes */
    meteo(t, d = 20) { E.meteoNom = typeof t === 'string' ? t : null; const b = typeof t === 'string' ? TEMPS[t] : { ...E.meteo, ...t }; if (!b) { console.warn('temps inconnu : ' + t); return; } if (d <= 0) { E.meteo = { ...b }; vaM = null; pose(E.meteo); tout(); } else vaM = { de: { ...E.meteo }, a: { ...b }, t: 0, d }; },
    nomDe() { const el = L.el ?? 40; return E.meteo.pluie > .4 ? 'pluie' : el < -3 ? 'nuit' : el < 13 && E.heure > 14 ? 'heuredoree' : E.heure < 12.5 ? 'matin' : 'apresmidi'; },
    maj(dt, cible) {
      soleil.target.position.copy(cible); soleil.position.copy(cible).addScaledVector(R.ambiance.soleil, 200); const M = E.meteo;
      if (va) { va.t = Math.min(va.d, va.t + dt); const k = va.t / va.d; E.heure = (((va.de + (va.a - va.de) * (k * k * (3 - 2 * k))) % 24) + 24) % 24; if (va.t >= va.d) va = null; }
      { const h = horloge?.(); if (h != null && dt > 0) { let e = (h - E.heure + 36) % 24 - 12; if (rapide > 0) rapide -= dt; if (Math.abs(e) > 6) { C.horloge(h); e = 0; } const q = Math.abs(e) < .02 ? 1 : 1 - Math.exp(-dt * (rapide > 0 ? 1.6 / Math.max(rapide, 1) + .25 : .8)); E.heure = (E.heure + e * q + 24) % 24; if (Math.abs(e) > .3) vite = .3; } }
      if (vaM) { vaM.t = Math.min(vaM.d, vaM.t + dt); const k = pal(0, 1, vaM.t / vaM.d); for (const q in vaM.a) E.meteo[q] = mel(vaM.de[q] ?? vaM.a[q], vaM.a[q], k); if (vaM.t >= vaM.d) vaM = null; }
      const mo = Math.max(M.humide, M.pluie), v = M.pluie > .05 ? dt / 22 * M.pluie : dt / 210; E.mouille += Math.sign(mo - E.mouille) * Math.min(Math.abs(mo - E.mouille), va || vaM ? Math.max(v, dt / (vaM?.d || va?.d || 20)) : v); R.ambiance.mouille = E.mouille;
      { const f = Math.max(M.humide * .5, M.pluie); E.flaques += f > E.flaques ? Math.min(f - E.flaques, dt / 60 * (.3 + M.pluie)) : -Math.min(E.flaques - f, dt / 420); const n = M.neige; E.neige += n > .05 ? Math.min(1 - E.neige, dt / 260 * n) : -Math.min(E.neige, dt / (M.pluie > .1 ? 90 : 600)); U.lyNeige.value.set(E.neige, n, E.flaques, 0); }
      R.vent.set(E.vent.x * M.vent * .34, 0, E.vent.z * M.vent * .34);
      orage(dt); calcule(); if (vite > 0) vite -= dt; const bouge = va || vaM || vite > 0, pr = dt <= 0 || photo ? 0 : bouge ? 4 : C.lenteur > 0 && R.ombres?.image & 1 ? 0 : 1; if (pr) { v3a.set(E.vent.x, 0, E.vent.z).multiplyScalar(M.vent * 2.4); nuages.maj(dt, M, L.dirV, v3a, R.camera.position, pr); env.avance(bouge ? 6 : 2); }
      if (dernier.angleTo(L.dirV) > .035) { dernier.copy(L.dirV); R.ombres.toutRefaire(); } // un petit mouvement : chaque cascade se refait à son rythme
    },
    /** f() -> heure du jeu (0..24) ou null : le ciel la suit en douceur ; les préréglages ne changent alors que le temps qu'il fait */ suit(f) { horloge = f; },
    precharge: async () => {}, enTransition: () => !!(va || vaM),
    /** un éclair, tout de suite. Prévient par quandEclair({ x, z, distance, delai, force }) */
    coup({ distance = 500 + 5200 * Math.random() ** 1.5, azimut = Math.random() * 6.2832, trait = Math.random() < .55, force = 1 } = {}) { const p = [[0, .55 + .45 * Math.random()]]; let t = 0; for (let i = 0; i < 1 + Math.random() * 3; i++) { t += .05 + Math.random() * .16; p.push([t, .4 + .6 * Math.random()]); } prochain = 3.5 + 13 * Math.random(); const pr = Math.min(1.15, .35 + 900 / distance); coup = { t: 0, p, trait, force: force * pr }; const x = Math.sin(azimut), z = -Math.cos(azimut); u.foudre.value.set(x, z, Math.random() * 90, 0); const cp = R.camera.position, e = { x: cp.x + x * distance, z: cp.z + z * distance, distance, delai: distance / 340, force: force * pr }; C.quandEclair?.(e); return e; },
  }; const v3a = new THREE.Vector3();
  chargePaquet(base + 'assets/ciel/alpes.pk').then(async (pk) => { const m = await pk.json('meta'), h = new Uint16Array(await pk.bin('h')), d = new Uint8Array(await pk.bin('d')), t = new Uint16Array(m.n * 8); for (let i = 0; i < m.n * 4; i++) { t[i * 2] = THREE.DataUtils.toHalfFloat(h[i] / 65535 * m.plage + m.min); t[i * 2 + 1] = THREE.DataUtils.toHalfFloat(d[i]); } const x = new THREE.DataTexture(t, m.n, 4, THREE.RGFormat, THREE.HalfFloatType); x.needsUpdate = true; u.alT.value = x; oublie(base + 'assets/ciel/alpes.pk'); }).catch(() => {}); // facultatif
  await C.regle(nom, 0); return C;
}
