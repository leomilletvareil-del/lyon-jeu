// Atmosphère de la Terre : diffusion de Rayleigh, brume (Mie), ozone, diffusion multiple (méthode de S. Hillaire, 2020).
// Sur la carte graphique : trois petites tables (transmittance, diffusion multiple, voûte céleste). En JavaScript : les couleurs du soleil et du ciel dont le jeu a besoin (tableau selon la hauteur du soleil).
// Unités : kilomètres ; soleil hors atmosphère = éclairement 1.
import * as THREE from 'three';
import { Quad } from './quad.js';
const RG = 6360, RT = 6460, H0 = .2, BR = [5.802e-3, 13.558e-3, 33.1e-3], BO = [.650e-3, 1.881e-3, .085e-3], BM = 3.996e-3, BMA = 4.4e-4, G = .78, ALB = .28;
export const ATMO = /* glsl */`
#define PIA 3.14159265
const float RG = 6360., RT = 6460.; const vec3 aR = vec3( 5.802e-3, 13.558e-3, 33.1e-3 ), aO = vec3( .650e-3, 1.881e-3, .085e-3 ); uniform float trouble;
void coef( float h, out vec3 ray, out float mie, out vec3 ext ) { float r = exp( - h / 8. ), m = exp( - h / 1.2 ), o = max( 0., 1. - abs( h - 25. ) / 15. ); ray = aR * r; mie = 3.996e-3 * trouble * m; ext = ray + aO * o + vec3( mie * 1.11 ); }
float sortieA( float r, float m ) { return - r * m + sqrt( max( r * r * ( m * m - 1. ) + RT * RT, 0. ) ); }
float solA( float r, float m ) { float d = r * r * ( m * m - 1. ) + RG * RG; return ( m < 0. && d >= 0. ) ? - r * m - sqrt( d ) : - 1.; }
vec2 uvT( float h, float m ) { return vec2( clamp( ( m + .2 ) / 1.2, 0., 1. ), sqrt( clamp( h / ( RT - RG ), 0., 1. ) ) ) * vec2( 255. / 256., 63. / 64. ) + vec2( .5 / 256., .5 / 64. ); }
float ombreTerre( float h, float m ) { float mh = - sqrt( max( 0., 1. - pow( RG / ( RG + h ), 2. ) ) ); return smoothstep( mh - .010, mh + .004, m ); }
`;
export class Atmosphere {
  constructor(renderer) {
    this.r = renderer; const c = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    this.T = c(256, 64); this.M = c(32, 32); this.V = c(192, 128); this.V.texture.wrapS = THREE.ClampToEdgeWrapping; const tr = (this.trouble = { value: 2.6 });
    this.qT = new Quad(ATMO + `varying vec2 vUv; void main() { vec2 q = ( vUv - vec2( .5 / 256., .5 / 64. ) ) / vec2( 255. / 256., 63. / 64. ); float m = q.x * 1.2 - .2, r = RG + q.y * q.y * ( RT - RG ) + .001, L = sortieA( r, m ); vec3 o = vec3( 0. ); for ( int i = 0; i < 50; i ++ ) { float t = ( float( i ) + .5 ) * L / 50., h = sqrt( r * r + t * t + 2. * r * t * m ) - RG; vec3 a, e; float b; coef( h, a, b, e ); o += e * L / 50.; } gl_FragColor = vec4( exp( - o ), 1. ); }`, { trouble: tr });
    this.qM = new Quad(ATMO + `varying vec2 vUv; uniform sampler2D tT; void main() { vec2 q = clamp( ( vUv * 32. - .5 ) / 31., 0., 1. ); float ms = q.x * 2. - 1., h = q.y * q.y * ( RT - RG ) + .01; vec3 s = vec3( sqrt( 1. - ms * ms ), ms, 0. ), L2 = vec3( 0. ), F = vec3( 0. );
      for ( int k = 0; k < 48; k ++ ) { float y = 1. - 2. * ( float( k ) + .5 ) / 48., ph = float( k ) * 2.399963, sy = sqrt( 1. - y * y ); vec3 d = vec3( cos( ph ) * sy, y, sin( ph ) * sy ); float r0 = RG + h, g = solA( r0, d.y ), L = g > 0. ? g : sortieA( r0, d.y ); vec3 T = vec3( 1. );
        for ( int a = 0; a < 18; a ++ ) { float t = ( float( a ) + .5 ) * L / 18., dl = L / 18.; vec3 p = d * t + vec3( 0., r0, 0. ); float r = length( p ), hh = r - RG, m2 = dot( p, s ) / r; vec3 ra, e; float b; coef( hh, ra, b, e ); vec3 sc = ra + b, dT = exp( - e * dl ), ts = texture2D( tT, uvT( hh, m2 ) ).rgb * ombreTerre( hh, m2 ), i1 = ( 1. - dT ) / e; L2 += T * sc * ts * i1 / ( 4. * PIA ) / 48.; F += T * sc * i1 / 48.; T *= dT; }
        if ( g > 0. ) { vec3 p = d * g + vec3( 0., r0, 0. ); float m2 = dot( p, s ) / RG; if ( m2 > 0. ) L2 += T * texture2D( tT, uvT( 0., m2 ) ).rgb * ${ALB.toFixed(2)} * m2 / PIA / 48.; } }
      gl_FragColor = vec4( L2 / ( 1. - F ), 1. ); }`, { trouble: tr, tT: { value: this.T.texture } });
    // voûte : u = écart d'azimut avec le soleil (0..pi, resserré près de lui), v = racine de la hauteur
    this.qV = new Quad(ATMO + `varying vec2 vUv; uniform sampler2D tT, tM; uniform vec3 sol; void main() { vec2 q = clamp( ( vUv * vec2( 192., 128. ) - .5 ) / vec2( 191., 127. ), 0., 1. ); float az = q.x * q.x * PIA, el = q.y * q.y * PIA * .5; vec3 d = vec3( cos( az ) * cos( el ), sin( el ), sin( az ) * cos( el ) ), s = vec3( sqrt( max( 1. - sol.y * sol.y, 0. ) ), sol.y, 0. );
      float r0 = RG + ${H0}, L = sortieA( r0, d.y ), t0 = 0., c = dot( d, s ), pr = 3. / ( 16. * PIA ) * ( 1. + c * c ), pm = ( 1. - ${G * G} ) / ( 4. * PIA * pow( 1. + ${(G * G).toFixed(5)} - ${(2 * G).toFixed(4)} * c, 1.5 ) ); vec3 T = vec3( 1. ), S = vec3( 0. );
      for ( int i = 0; i < 36; i ++ ) { float t1 = L * pow( ( float( i ) + 1. ) / 36., 1.9 ), dl = t1 - t0, t = t0 + dl * .5; t0 = t1; vec3 p = d * t + vec3( 0., r0, 0. ); float r = length( p ), h = r - RG, ms = dot( p, s ) / r; vec3 a, e; float b; coef( h, a, b, e ); vec3 ts = texture2D( tT, uvT( h, ms ) ).rgb * ombreTerre( h, ms ), sr = ts * ( a * pr + b * pm ) + texture2D( tM, ( vec2( ms * .5 + .5, sqrt( clamp( h / ( RT - RG ), 0., 1. ) ) ) * 31. + .5 ) / 32. ).rgb * ( a + b ), dT = exp( - e * dl ); S += T * sr * ( 1. - dT ) / e; T *= dT; }
      gl_FragColor = vec4( S, 1. ); }`, { trouble: tr, tT: { value: this.T.texture }, tM: { value: this.M.texture }, sol: { value: new THREE.Vector3(0, 1, 0) } });
    this.fait = -1; this.y = 9; this.tables = new Map();
  }
  /** refait ce qui a changé : trouble de l'air, hauteur du soleil */
  maj(trouble, sy) {
    const rt = this.r.getRenderTarget(); let neuf = false; if (Math.abs(trouble - this.fait) > .02) { this.fait = this.trouble.value = trouble; this.r.setRenderTarget(this.T); this.qT.rend(this.r); this.r.setRenderTarget(this.M); this.qM.rend(this.r); neuf = true; }
    if (neuf || Math.abs(sy - this.y) > .0004) { this.y = sy; this.qV.u.sol.value.set(0, sy, 0); this.r.setRenderTarget(this.V); this.qV.rend(this.r); neuf = true; } if (neuf) this.r.setRenderTarget(rt); return neuf;
  }
  // ---------- la même atmosphère, en nombres
  trans(h, m, tr) { // transmittance vers l'espace
    const r = RG + h, L = -r * m + Math.sqrt(Math.max(r * r * (m * m - 1) + RT * RT, 0)), n = 40; let R = 0, M = 0, O = 0; for (let i = 0; i < n; i++) { const t = (i + .5) * L / n, z = Math.sqrt(r * r + t * t + 2 * r * t * m) - RG; R += Math.exp(-z / 8); M += Math.exp(-z / 1.2); O += Math.max(0, 1 - Math.abs(z - 25) / 15); }
    const k = L / n, mh = -Math.sqrt(Math.max(0, 1 - (RG / (RG + h)) ** 2)), q = Math.min(1, Math.max(0, (m - mh + .010) / .014)), e = q * q * (3 - 2 * q), mi = (BM + BMA) * tr * M * k; return BR.map((b, c) => Math.exp(-(b * R + BO[c] * O) * k - mi) * e);
  }
  /** tableau selon la hauteur du soleil, de -18° à 72°, pour un trouble donné : soleil au sol et à 2 km, ciel (éclairement horizontal), horizon dans trois directions, zénith */
  table(trouble) {
    const cle = Math.round(trouble * 5) / 5; if (this.tables.has(cle)) return this.tables.get(cle); const n = 46, tab = [], NH = 9, NM = 13, MS = [];
    const tt = []; for (let j = 0; j < NH; j++) { const l = []; for (let i = 0; i <= 48; i++) l.push(this.trans((j / (NH - 1)) ** 2 * 60, i / 48 * 1.3 - .3, cle)); tt.push(l); }
    const T = (h, m) => { const u = Math.min(47.999, Math.max(0, (m + .3) / 1.3 * 48)), w = Math.min(NH - 1.001, Math.sqrt(Math.max(h, 0) / 60) * (NH - 1)), i = u | 0, j = w | 0, a = u - i, b = w - j; return [0, 1, 2].map((c) => (tt[j][i][c] * (1 - a) + tt[j][i + 1][c] * a) * (1 - b) + (tt[j + 1][i][c] * (1 - a) + tt[j + 1][i + 1][c] * a) * b); };
    const pas = (h0, d, s, N, f) => { const r0 = RG + h0, disc = r0 * r0 * (d[1] * d[1] - 1), g = d[1] < 0 && disc + RG * RG >= 0 ? -r0 * d[1] - Math.sqrt(disc + RG * RG) : -1, L = g > 0 ? g : -r0 * d[1] + Math.sqrt(Math.max(disc + RT * RT, 0)), A = [1, 1, 1]; let t0 = 0; for (let i = 0; i < N; i++) { const t1 = L * ((i + 1) / N) ** 1.8, dl = t1 - t0, t = t0 + dl / 2; t0 = t1; const x = d[0] * t, y = r0 + d[1] * t, z = d[2] * t, r = Math.hypot(x, y, z), h = r - RG, ms = (x * s[0] + y * s[1]) / r, er = Math.exp(-h / 8), em = Math.exp(-h / 1.2) * cle, eo = Math.max(0, 1 - Math.abs(h - 25) / 15); f(h, ms, er, em, eo, dl, A); } return { g, A, r0 }; };
    for (let j = 0; j < 6; j++) { const l = []; for (let i = 0; i < NM; i++) { const ms = i / (NM - 1) * 2 - 1, h = (j / 5) ** 2 * 50 + .01, s = [Math.sqrt(1 - ms * ms), ms, 0], L2 = [0, 0, 0], F = [0, 0, 0], nd = 24; for (let k = 0; k < nd; k++) { const y = 1 - 2 * (k + .5) / nd, ph = k * 2.399963, q = Math.sqrt(1 - y * y), d = [Math.cos(ph) * q, y, Math.sin(ph) * q], o = pas(h, d, s, 10, (hh, m2, er, em, eo, dl, A) => { const ts = T(hh, m2); for (let c = 0; c < 3; c++) { const sc = BR[c] * er + BM * em, e = sc + BMA * em + BO[c] * eo, dT = Math.exp(-e * dl), i1 = (1 - dT) / Math.max(e, 1e-9); L2[c] += A[c] * sc * ts[c] * i1 / (4 * Math.PI) / nd; F[c] += A[c] * sc * i1 / nd; A[c] *= dT; } }); if (o.g > 0) { const m2 = (d[0] * o.g * s[0] + (o.r0 + d[1] * o.g) * s[1]) / RG; if (m2 > 0) { const ts = T(0, m2); for (let c = 0; c < 3; c++) L2[c] += o.A[c] * ts[c] * ALB * m2 / Math.PI / nd; } } } l.push(L2.map((v, c) => v / (1 - F[c]))); } MS.push(l); }
    const ms2 = (h, m) => { const u = Math.min(NM - 1.001, Math.max(0, (m + 1) / 2 * (NM - 1))), w = Math.min(4.999, Math.sqrt(Math.max(h, 0) / 50) * 5), i = u | 0, j = w | 0, a = u - i, b = w - j; return [0, 1, 2].map((c) => (MS[j][i][c] * (1 - a) + MS[j][i + 1][c] * a) * (1 - b) + (MS[j + 1][i][c] * (1 - a) + MS[j + 1][i + 1][c] * a) * b); };
    const ciel = (d, s, N = 20) => { const S = [0, 0, 0], c0 = d[0] * s[0] + d[1] * s[1], pr = 3 / (16 * Math.PI) * (1 + c0 * c0), pm = (1 - G * G) / (4 * Math.PI * (1 + G * G - 2 * G * c0) ** 1.5); pas(H0, d, s, N, (h, m, er, em, eo, dl, A) => { const ts = T(h, m), mu = ms2(h, m); for (let c = 0; c < 3; c++) { const a = BR[c] * er, b = BM * em, e = a + b + BMA * em + BO[c] * eo, dT = Math.exp(-e * dl); S[c] += A[c] * (ts[c] * (a * pr + b * pm) + mu[c] * (a + b)) * (1 - dT) / Math.max(e, 1e-9); A[c] *= dT; } }); return S; };
    for (let k = 0; k < n; k++) { const el = (-18 + k * 2) * Math.PI / 180, s = [Math.cos(el), Math.sin(el), 0], E = [0, 0, 0], nd = 40; for (let q = 0; q < nd; q++) { const y = (q + .5) / nd, r = Math.sqrt(1 - y * y), ph = q * 2.399963, v = ciel([Math.cos(ph) * r, y, Math.sin(ph) * r], s, 14); for (let c = 0; c < 3; c++) E[c] += v[c] * y * 2 * Math.PI / nd; }
      const hz = [-1, 0, 1].map((u) => { const e = 1.6 * Math.PI / 180, a = u === 0 ? Math.PI / 2 : u < 0 ? Math.PI : .30; return ciel([Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], s); }); tab.push({ sol: this.trans(H0, s[1], cle), nuage: this.trans(2.2, s[1], cle), haut: this.trans(7.5, s[1], cle), ciel: E, hz, zen: ciel([0, 1, 0], s) }); }
    this.tables.set(cle, tab); if (this.tables.size > 6) this.tables.delete(this.tables.keys().next().value); return tab;
  }
  /** lecture du tableau, el en degrés */
  lumiere(trouble, el) { const t = this.table(trouble), u = Math.min(t.length - 1.001, Math.max(0, (el + 18) / 2)), i = u | 0, f = u - i, a = t[i], b = t[i + 1], m = (p, q) => p.map((v, c) => v + (q[c] - v) * f); return { sol: m(a.sol, b.sol), nuage: m(a.nuage, b.nuage), haut: m(a.haut, b.haut), ciel: m(a.ciel, b.ciel), hz: a.hz.map((v, k) => m(v, b.hz[k])), zen: m(a.zen, b.zen) }; }
}
/** couleur du ciel pur dans une direction. Demande `cielV` (table voûte) et `solA3` = direction du soleil. */
export const VOUTE_CIEL = /* glsl */`
uniform sampler2D cielV; uniform vec3 solCiel; // table de la voûte, direction du soleil (même sous l'horizon)
vec3 cielPur( vec3 d ) { float el = asin( clamp( d.y, 0., 1. ) ), a = abs( atan( d.x * solCiel.z - d.z * solCiel.x, d.x * solCiel.x + d.z * solCiel.z ) ); vec2 q = vec2( sqrt( a * .31830989 ), sqrt( el * .63661977 ) ); return texture2D( cielV, ( q * vec2( 191., 127. ) + .5 ) / vec2( 192., 128. ) ).rgb; }
`;
