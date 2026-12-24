// Les deux matières des façades : MUR (tout ce qui est opaque, du lointain au proche) et VITRE (reflets, intérieurs, nuit).
import { TEINTE_F } from './teinte.js';
import { NBAT } from './atelier.js';
import * as THREE from 'three';
import { DR } from './maille.js';
import { MOTIFS } from './ferronnerie.js';
/** demi-côté (m) à partir duquel une cascade d'ombre se contente du lointain */
export const GRANDE = 60;
const PARS_V = /* glsl */`
attribute vec2 aUv; attribute vec2 aPh; attribute vec4 aMat; attribute vec4 aTe; attribute vec2 aBat;
uniform sampler2D uEtat; uniform sampler2D uFiche; uniform highp sampler2D uPages;
varying vec2 vUvm; flat varying vec4 vMur; flat varying vec4 vVrai; varying vec2 vPh; flat varying vec4 vMat; varying float vOcc; varying vec4 vTe; flat varying vec4 vBat; flat varying vec2 vFon; varying vec3 vMonde;
`;
// uEtat : r = f1, g = f2 ; le palier 1 occupe la trame [0, f1[, le palier 2 [f1, f2[, le lointain [f2, 1]. vBat : x = palier, z = hasard, w = immeuble
const BAT_V = /* glsl */`
{ int ib = int(aBat.x + .5); vec4 et = texelFetch(uEtat, ivec2(ib & 127, ib >> 7), 0); float pal = floor(aBat.y / 16384.); vFon = pal < .5 ? vec2(et.g, et.b * 1.01) : pal < 1.5 ? vec2(0., et.r * 1.01) : vec2(et.r, et.g * 1.01); vBat = vec4(pal, pal, fract(aBat.y / 16384.), aBat.x); }
{ int ib = int(aBat.x + .5); vec4 fi = texelFetch(uFiche, ivec2(ib & 127, ib >> 7), 0); vMur = vec4(pow(fi.rgb, vec3(2.2)), fi.a * .5);
  vec4 fv = texelFetch(uFiche, ivec2(ib & 127, (ib >> 7) + ${NBAT / 128}), 0); vVrai = vec4(1.); if (fv.a > .5) { vec3 W = vec3(.25, .65, .10), a = pow(fv.rgb, vec3(2.2)), b = vMur.rgb; vVrai = vec4(clamp(a / max(dot(a, W), .01) / max(b / max(dot(b, W), .01), vec3(.05)), vec3(.4), vec3(2.6)), 2.); } }
vUvm = aUv / 200.; vPh = aPh; vMat = aMat; vOcc = aMat.w / 255.; vTe = vec4(pow(aTe.rgb, vec3(2.2)), aTe.a);
`;
const CACHE_V = /* glsl */`
if (vFon.y - vFon.x < .012) gl_Position = vec4(0., 0., 2., -1.);
`;
const COMMUN_F = /* glsl */`
precision highp sampler2DArray;
flat varying vec4 vMur; flat varying vec4 vVrai;
varying vec2 vUvm; varying vec2 vPh; flat varying vec4 vMat; varying float vOcc; varying vec4 vTe; flat varying vec4 vBat; flat varying vec2 vFon; varying vec3 vMonde;
uniform float uNuit; uniform float uPart; uniform float uT; uniform sampler2DArray uGrille; uniform float uGl[${MOTIFS.length}];
// vrai blanc cassé d'un enduit : une photo aérienne au soleil l'éclaircit trop. Plus il est clair, plus on le ramène. Mesuré sur de vraies photos de rue : pierre au soleil, saturation 0,13 à 0,14
${TEINTE_F}
/** couleur d'un mur : corrigée du jaune des photos ou, si la vraie est connue (relevé de rue : tv de l'immeuble, co de sa tuile), ramenée exactement à elle */
vec3 murale(vec3 c) { if (vVrai.a < 1.5) return enduit(c); const vec3 W = vec3(.25, .65, .10); float l = dot(c, W); vec3 q = c * vVrai.rgb; return q * (l / max(dot(q, W), 1e-4)) * (.90 - .20 * smoothstep(.25, .80, l)); }
float hach(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float hach1(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float tram(vec2 p) { return fract(52.9829189 * fract(dot(floor(p), vec2(.06711056, .00583715)))); }
uniform float uTrame;
float trame() { return fract(tram(gl_FragCoord.xy) + uTrame); }
void fondu() { if (vFon.x > .001 || vFon.y < 1.) { float d = trame(); if (d < vFon.x || d >= vFon.y) discard; } }
// numéro du logement et de la fenêtre, rangés ensemble dans le hasard du sommet (voir aleaFenetre, styles.js)
vec2 logis() { float id = floor(vBat.z * 16384. + .5); return vec2(floor(id / 16.), id); }
/** rideaux tirés, lampes, télévisions : x = allumé (0 ou 1), y = force */
vec3 lampeDe(float lo, float id, out float allume) {
  allume = step(hach1(lo + 7.), uPart) * step(hach1(id + 3.), .86); vec3 c = mix(vec3(1., .55, .24), vec3(1., .79, .55), hach1(lo + 57.)) * (.65 + .9 * hach1(lo + 91.));
  if (hach1(lo + 131.) < .16) { float t = uT * 3.7 + lo, a = hach1(floor(t) + lo), b = hach1(floor(t) + 1. + lo); c = vec3(.42, .60, 1.) * (.28 + .75 * mix(a, b, smoothstep(.55, 1., fract(t)))); }      // la télévision
  return c;
}
mat3 repereT(vec3 p, vec3 n, vec2 uv) { vec3 a = dFdx(p), b = dFdy(p); vec2 s = dFdx(uv), t = dFdy(uv); vec3 q = cross(b, n), r = cross(n, a); vec3 T = q * s.x + r * t.x, B = q * s.y + r * t.y; float d = max(dot(T, T), dot(B, B)), k = d == 0. ? 0. : inversesqrt(d); return mat3(T * k, B * k, n); }
// part du pixel (largeur f, en périodes) couverte par une bande [a, b] répétée à chaque unité : moyenne exacte à toute distance
float integ(float x, float a, float b) { return floor(x) * (b - a) + clamp(fract(x) - a, 0., b - a); }
float rep(float x, float a, float b, float f) { f = max(f, 1e-4); return (integ(x + f * .5, a, b) - integ(x - f * .5, a, b)) / f; }
// bande lissée : part du pixel (largeur f) couverte par [a, b]
float bande(float x, float a, float b, float f) { return clamp((min(x + f * .5, b) - max(x - f * .5, a)) / f, 0., 1.); }
float peigne(float x, float n, float demi, float f) { if (n < 1.5) return 0.; float q = x * n, r = floor(q + .5); if (r < .5 || r > n - .5) return 0.; return bande((q - r) / n, -demi, demi, f); }
// croisée dessinée : renvoie la part de menuiserie ; p en mètres dans une ouverture L x H
float croiseeP(vec2 p, vec2 wh, float code, out vec2 carreau) {
  int c = int(code + .5); float van = float(c & 3) + 1., cols = float(c >> 2 & 1) + 1., rg = float(c >> 3 & 7) + 1.; bool imp = (c >> 6 & 1) == 1; vec2 f = max(fwidth(p), vec2(1e-4)); float yi = imp ? wh.y * .77 : wh.y;
  float m = max(max(bande(p.x, -.1, .075, f.x), bande(p.x, wh.x - .075, wh.x + .1, f.x)), max(bande(p.y, -.1, .115, f.y), bande(p.y, yi - .075, yi + (imp ? .035 : .1), f.y)));
  if (imp) m = max(m, bande(p.y, wh.y - .05, wh.y + .1, f.y));
  m = max(m, peigne(p.x / wh.x, van, .055 / wh.x, f.x / wh.x)); float v = fract(p.x / wh.x * van), hy = p.y / yi;
  if (p.y < yi) { m = max(m, max(peigne(v, cols, .011 * van / wh.x, f.x * van / wh.x), peigne(hy, rg, .011 / yi, f.y / yi))); carreau = vec2(floor(p.x / wh.x * van * cols), floor(hy * rg)); } else carreau = vec2(floor(p.x / wh.x * van), 9.);
  return m;
}
float fer(vec2 p, float motif, float H) { int k = int(motif + .5); if (k == 0 || p.y > H) return 0.; if (k == 7) { vec2 f = fwidth(p); return max(bande(p.y, H - .014, H + .014, f.y), bande(p.y, H * .5 - .014, H * .5 + .014, f.y)); } return texture(uGrille, vec3(p.x / uGl[k], 1. - p.y / H, motif)).g; }
`;
export function fabrique(ctx, { etat, etatS, fiche, pages = null }, atlas, detail, opt) {
  const u = { uEtat: { value: etat }, uSect: { value: etatS }, uFiche: { value: fiche }, uPages: { value: pages }, uPho: { value: atlas }, uDet: { value: detail.tex }, uCou: { value: detail.cou }, uChr: { value: detail.chr }, uGrille: { value: grilles(detail.motifs) }, uGl: { value: MOTIFS.map((m) => (m ? m.w : 1)) }, uNuit: { value: 0 }, uPart: { value: .5 }, uTrame: { value: 0 }, uT: { value: 0 }, uMouille: { value: 0 }, uBiais: { value: opt.biais || 0 }, uRue: { value: new THREE.Vector4(13, 17, 0, 1) }, uSoleil: { value: new THREE.Vector3(0, 1, 0) }, uSolC: { value: new THREE.Color(0, 0, 0) } };
  const vert = (s, tire, extra = '') => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + PARS_V).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + BAT_V).replace('#include <project_vertex>', '#include <project_vertex>\nvMonde = (modelMatrix * vec4(transformed, 1.)).xyz;' + tire + extra + CACHE_V); };
  // ----- MUR
  const mur = new THREE.MeshStandardMaterial({ name: 'facades_mur', roughness: 1, metalness: 0 });
  mur.defines = { ...mur.defines, NC: detail.cou.length, ...(opt.simple ? { SIMPLE: 1 } : {}) }; if (opt.simple) mur.alphaToCoverage = true;
  mur.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    // les fenêtres du lointain sont tirées un peu vers l'œil : jamais de scintillement avec le mur
    vert(s, `\n{ int dr = int(aMat.z + .5); if ((dr & ${DR.FENETRE}) != 0) { mvPosition.xyz *= .9965; gl_Position = projectionMatrix * mvPosition; } else if ((dr & ${DR.GRILLE | DR.RIDEAU}) == 0 && aMat.y < 254.5) { vec4 pg = texelFetch(uPages, ivec2(int(aMat.y + .5), 0), 0); vPh = aPh * pg.z + pg.xy; vMat.y = pg.w; } }\n`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMUN_F + /* glsl */`
uniform sampler2DArray uPho; uniform sampler2DArray uDet; uniform vec4 uCou[NC]; uniform vec3 uChr[NC]; uniform float uMouille; uniform float uBiais; uniform vec3 uSoleil;
float gRug = .9, gMet = 0., gOcc = 1., gSpec = -1., gDir = 1., gTilt = 0.; vec3 gNor = vec3(0., 0., 1.); float gBosse = 0.; vec3 gEmi = vec3(0.); vec2 gGri = vec2(0.);
`).replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
  fondu(); int dr = int(vMat.z + .5); gOcc = vOcc;
  if ((dr & ${DR.FENETRE}) != 0) {                                            // fenêtre lointaine
    vec2 hx = max(-vUvm, vUvm - vPh * 16.); float he = max(hx.x, hx.y);
    if (he > 0.) {                                                             // autour de l'ouverture : encadrement de pierre, appui saillant et son ombre
      vec3 pi = mix(murale(vMur.rgb), vec3(.50, .47, .40), .20); float fe = max(fwidth(he), .004); pi *= vUvm.y < 0. ? mix(.52, 1.12, smoothstep(-.075 - fe, -.045 + fe, vUvm.y)) : mix(1.06, .74, smoothstep(.125 - fe, .15 + fe, he));
      diffuseColor.rgb = pi; gRug = .9; gSpec = .035; gOcc *= vUvm.y < 0. ? 1. : .97;
    } else {
    // le tableau est creusé par le calcul : on suit le regard jusqu'à la vitre, en retrait ; sinon c'est la joue du mur que l'on voit
    vec2 wh = vPh * 16., p0 = vUvm, f = max(fwidth(p0), vec2(1e-4)), ca; vec3 Nf = normalize(cross(dFdx(vMonde), dFdy(vMonde))); Nf *= sign(dot(Nf, cameraPosition - vMonde)); vec3 Tf = normalize(vec3(Nf.z, 0., -Nf.x)), rd = normalize(vMonde - cameraPosition);
    float prof = vMur.a, rz = max(-dot(rd, Nf), .07); vec2 vu = vec2(dot(rd, Tf), rd.y) / rz, dv = vu * prof, p = p0 + dv; vec2 a0 = smoothstep(-f, f, p) * smoothstep(-f, f, wh - p); float dans = a0.x * a0.y;
    vec2 tt = (mix(vec2(0.), wh, step(vec2(0.), dv)) - p0) / (dv + (step(vec2(0.), dv) * 2. - 1.) * 1e-5); float tj = clamp(min(tt.x, tt.y), 0., 1.); bool cote = tt.x < tt.y;
    vec3 so = vec3(dot(uSoleil, Tf), uSoleil.y, dot(uSoleil, Nf)); vec2 ds = so.xy / max(so.z, .04) * prof; float eF = max(so.z, .04);
    vec2 lj = p0 + dv * tj + ds * tj, lv = p + ds, l3 = p0 + dv * .3 + ds * .3; vec2 q1 = smoothstep(-f * 1.5, f * 1.5, lj) * smoothstep(-f * 1.5, f * 1.5, wh - lj), q2 = smoothstep(-f * 1.5, f * 1.5, lv) * smoothstep(-f * 1.5, f * 1.5, wh - lv), q3 = smoothstep(-f * 1.5, f * 1.5, l3) * smoothstep(-f * 1.5, f * 1.5, wh - l3);
    float eJ = cote ? max(-sign(dv.x) * so.x, 0.) : dv.y < 0. ? max(so.y, 0.) : 0.; gDir = mix(min(eJ / eF, 2.5) * q1.x * q1.y, q2.x * q2.y, dans); gOcc *= mix(.80 - .28 * tj, .66, dans);
    float men = croiseeP(p, wh, vMat.x, ca); int vb = int(vMat.y + .5), vo = vb & 7, ga = vb >> 3 & 7, ri = vb >> 6; vec2 lg = logis(); float al = hach1(lg.y + 11.);
    float voile = ri == 1 ? .8 : ri == 2 ? smoothstep(wh.x * .27, wh.x * .33, abs(p.x - wh.x * .5)) : ri == 3 && al > .35 ? 1. - smoothstep(wh.y * .5, wh.y * .55, p.y) : 0.;
    vec2 pp = p + vu * 2.6; float fond = hach(floor(pp / vec2(1.1, 1.9)) + lg.y) * step(abs(pp.y - 1.1), 1.5);                                                 // le mur du fond de la pièce, 2,60 m derrière
    vec3 vit = mix(vec3(.010, .012, .015) + vec3(.050, .044, .036) * fond * (1. - clamp(f.x * 3., 0., 1.)), vec3(.17, .165, .15), voile * .6), C = mix(murale(vMur.rgb) * .96, mix(vit, vTe.rgb, men), dans); float verre = dans * (1. - men);
    vec2 pv = p0 + dv * .3; float vf = vTe.a, ferme = vo > 0 ? smoothstep(-f.y, f.y, pv.y - wh.y * (1. - vf)) * step(.09, vf) : 0.; if (vo == 3) ferme = max(ferme, smoothstep(wh.y - .33, wh.y - .33 + f.y + .02, pv.y));
    float lam = mix(.72 + .28 * sin(pv.y * 6.2832 / .055), .72, smoothstep(.01, .03, f.y)); vec3 cv = vec3(.42, .40, .35) * (.6 + .8 * hach1(vBat.w * 1.7)); C = mix(C, cv * lam, ferme); gDir = mix(gDir, q3.x * q3.y, ferme); gOcc = mix(gOcc, vOcc * .86, ferme); verre *= 1. - ferme;
    if (ga > 0) { float g = fer(p0, float(ga), .62) * .9; C = mix(C, vec3(.018), g); gDir = mix(gDir, 1., g); verre *= 1. - g; }
    diffuseColor.rgb = C; gRug = mix(.75, .07, verre); gSpec = mix(.035, .055, verre); gTilt = verre;
    float al2; vec3 la = lampeDe(lg.x, lg.y, al2); gEmi = la * al2 * verre * uNuit * mix(.42, .62, voile) * (.55 + .45 * smoothstep(0., wh.y, p.y)); }
  } else if ((dr & ${DR.LUMIERE}) != 0) {                                     // ampoules des guirlandes
    diffuseColor.rgb = vTe.rgb * .5; gRug = .3; float cl = .8 + .2 * sin(uT * 1.7 + vMonde.x * 3.); gEmi = vTe.rgb * 7. * cl * smoothstep(.05, .5, uNuit);
  } else if ((dr & ${DR.RIDEAU}) != 0) {                                      // mur-rideau : vitrages, allèges, meneaux ; bureaux allumés le soir
    vec2 pas = max(vPh * 16., vec2(.5)), c = vUvm / pas, f = max(fwidth(c), vec2(1e-4)); float al = vMat.x * .01, ax = .022 / pas.x * 1.35, ay = .06 / pas.y; float vx = rep(c.x, ax, 1. - ax, f.x), vh = rep(c.y, al / pas.y + ay, 1. - ay, f.y), vb = al > .05 ? rep(c.y, ay, al / pas.y, f.y) : 0.;
    float ve = vx * vh, net = 1. - clamp(max(f.x, f.y) * 1.6, 0., 1.); vec2 ce = floor(c); float h1 = hach(ce + vBat.w), h2 = hach(ce.yx + vBat.w * 1.7 + 3.), store = step(h1, .22) * step(1. - (.25 + .6 * h2), fract(c.y)) * net; float fam = hach1(vBat.w * 3.1);
    vec3 verre = mix(vec3(.018, .030, .036), vec3(.030, .032, .030), fam) * (.75 + .5 * h2 * net), plein = mix(vTe.rgb, vTe.rgb * vec3(.45, .52, .58), step(.45, fam)); verre = mix(verre, vec3(.30, .30, .28), store * .75);
    vec3 cadre = mix(vec3(.50), vec3(.06, .065, .07), step(.5, fam)); diffuseColor.rgb = cadre * (1. - vx * (vh + vb)) + verre * ve + plein * vb * vx; gRug = mix(.42, .05, ve); gSpec = mix(.05, .15, ve); vec2 inc = (vec2(h1, h2) - .5) * .014 * net; gGri = inc;
    float lot = hach(vec2(floor(c.x / 4.) + vBat.w, ce.y)), part = .30 * smoothstep(0., .25, uPart); float on = mix(part, step(lot, part), net), pl = smoothstep(.55, 1., fract(c.y)); gEmi = mix(vec3(1., .86, .66), vec3(.92, .97, 1.), step(.5, lot * 7. - floor(lot * 7.))) * on * ve * uNuit * mix(.42, .22 + .62 * pl, net) * (.6 + .8 * h2 * net + .4 * (1. - net));
  } else if ((dr & ${DR.GRILLE}) != 0) {                                      // garde-corps découpé
    if (vMat.y > 5.5 && vMat.y < 6.5) {
    #ifdef SIMPLE
      diffuseColor.a = .42;                                                    // téléphone : couverture partielle (alphaToCoverage), sans trame
    #else
      if (trame() > .42) discard;
    #endif
    diffuseColor.rgb = vTe.rgb; gRug = .06; gSpec = .12; } else {
    vec3 gq = vec3(vUvm.x, 1. - vUvm.y, vMat.y); vec4 g = texture(uGrille, gq); vec2 fg = fwidth(vUvm) * 256.; float net = smoothstep(1.2, 3., max(fg.x, fg.y));
    #ifdef SIMPLE
      float lw = max(fwidth(g.r), .02); diffuseColor.a = mix(smoothstep(.5 - lw, .5 + lw, g.r), g.g, net); if (diffuseColor.a < .05) discard;
    #else
      if (mix(g.r - .5, g.g - (fract(tram(gl_FragCoord.xy + 17.) + uTrame) * .9 + .05), net) < 0.) discard;
    #endif
    diffuseColor.rgb = vTe.rgb * (.75 + .5 * smoothstep(.5, .75, g.r)); gRug = .5; gGri = (vec2(texture(uGrille, gq + vec3(.006, 0., 0.)).r, texture(uGrille, gq + vec3(0., .006, 0.)).r) - g.r) * (1. - net); }
  } else if ((dr & ${DR.COULURE}) != 0) {                                      // traînée de pluie : le mur, plus sombre, effiloché vers le bas et sur les bords
    vec2 lo = vPh; float n = texture(uDet, vec3(vUvm.x * .83 + vBat.w * .013, vUvm.y * .045, 1.)).r, n2 = texture(uDet, vec3(vUvm.x * 3.1, vUvm.y * .12 + .3, 0.)).r;
    float a = pow(lo.y, 1.5) * smoothstep(0., .32, lo.x) * smoothstep(1., .68, lo.x) * smoothstep(.36, .72, n * .72 + n2 * .28); if (fract(trame() + .37) > a * .86) discard;
    diffuseColor.rgb = murale(vTe.rgb) * vec3(.64, .63, .60); gRug = .96;
  } else {
    int co = int(vMat.x + .5); bool fresque = co == 18; if (fresque) co = 0; vec4 cc = uCou[co]; vec2 q = vUvm * cc.x; vec4 d = texture(uDet, vec3(q.x, -q.y, float(co)));
    vec3 base = vTe.rgb; float w = vTe.a;
    if (vMat.y < 254.5) {
      vec3 ph;
      if ((dr & ${DR.FLOU}) != 0) { vec3 q3 = vec3(vPh, vMat.y); ph = base * clamp(texture(uPho, q3, 1.).rgb / max(textureLod(uPho, q3, 5.).rgb, vec3(.01)), .72, 1.22); }   // photo brute : on n'en garde que les nuances
      else {
        ph = texture(uPho, vec3(vPh, vMat.y), uBiais).rgb;
        if (vBat.y > .5 && (dr & ${DR.TOIT}) == 0 && !fresque) {                   // de près : on creuse les nuances fines de la photo (moulures, joints, salissures) et on aplanit de moitié ses grandes taches molles (ombres portées, arbres), qui faisaient aquarelle
          vec3 fl = textureLod(uPho, vec3(vPh, vMat.y), 3.6).rgb; const vec3 W0 = vec3(.25, .65, .10); float lf = dot(fl, W0) + .01, lt = dot(vTe.rgb, W0) + .01, fin = (dot(ph, W0) + .01) / lf, bas = clamp(lf / lt, .2, 3.);
          ph *= pow(bas, -.5);
        #ifndef SIMPLE
          ph *= clamp(pow(fin, .55), .74, 1.22);
        #endif
        }
        if ((dr & ${DR.TOIT}) == 0 && !fresque) {                              // garde-fou : un trou noir ou brûlé de la photo revient vers la teinte de l'immeuble
          vec3 W = vec3(.25, .65, .10); float g = dot(ph, W) / max(dot(vTe.rgb, W), .02), gc = pow(max(g, .001), .82), g2 = gc < .66 ? .66 - (.66 - gc) * .45 : gc > 1.25 ? 1.25 + (gc - 1.25) * .4 : gc; ph = mix(vTe.rgb * g2, ph * (g2 / max(g, .02)), smoothstep(.08, .55, g));
        }
      }
      base = mix(base, ph, w);
      if ((dr & ${DR.TOIT}) != 0) { vec3 W = vec3(.25, .65, .10); float lt = max(dot(vTe.rgb, W), .02), lp = max(dot(ph, W), .004), g = clamp(lp / lt, .42, 1.65); base = mix(vTe.rgb * g, ph * (g * lt / lp), .55); }
    #ifndef SIMPLE
      if (vBat.y > .5) gBosse = dot(ph, vec3(.3, .6, .1)) * w;                 // relief tiré de la photo
    #endif
    }
    if ((dr & ${DR.TOIT}) != 0) { float lt = dot(base, vec3(.25, .65, .10)); base = max(mix(vec3(lt), base, 1.25), vec3(0.)) * (.92 - .22 * smoothstep(.12, .55, lt)); }     // terre cuite : plus dense que sur la photo surexposée
    if ((dr & ${DR.TOIT}) == 0 && co < 8) base = fresque ? base * .85 : murale(base);
    float fo = cc.w;                                                         // force du grain
  #ifndef SIMPLE
    float pres = vBat.y > .5 ? 1. - smoothstep(1.2, 5., vViewPosition.z) : 0., mi = vBat.y > .5 ? 1. - smoothstep(4., 26., vViewPosition.z) : 0.; if (co < 2) fo *= mix(mix(.36, .66, mi), 1., pres);     // un enduit lyonnais est lisse dès qu'on recule de quelques pas
  #else
    if (co < 2) fo *= mix(.36, .85, vBat.y > .5 ? 1. - smoothstep(3., 16., vViewPosition.z) : 0.);
  #endif
    float l = d.r * d.r * 4.; vec3 k = pow(vec3(max(mix(1., l, min(fo * 1.1, 1.)), .02)), uChr[co]); vec2 fin = vec2(0.);
  #ifndef SIMPLE
    if (pres > .01) { float cf = co == 3 || co == 4 ? 2. : float(co); vec4 e = texture(uDet, vec3(q.x * 6.3 + .37, -q.y * 6.3 + .11, cf)); k *= mix(1., e.r * e.r * 4., pres * .75); fin = (e.gb * 2. - 1.) * pres * .8; }     // à bout de nez, le grain reste net
  #endif
  #ifdef SIMPLE
    if (vBat.y > .5 && (dr & ${DR.SALE}) != 0) {                              // téléphone : mêmes nuances en deux lectures au lieu de quatre
      float t1 = texture(uDet, vec3(vUvm.yx * .061 + .37, 1.)).r * 2. - 1., t2 = texture(uDet, vec3(vUvm * vec2(.23, .027) + .61, 1.)).r * 2. - 1., abri = smoothstep(.98, .62, vOcc);
      k *= 1. + t1 * mix(.22, .36, abri) + t2 * mix(.13, .50, abri); base = mix(base, base * vec3(.80, .77, .72), clamp((.92 - vOcc) * 1.1, 0., .4));
    }
  #else
    if (vBat.y > .5 && (dr & ${DR.SALE}) != 0) {                              // nuances de l'enduit ; coulures et poussière seulement sous les corniches, sous les appuis et au pied des murs
      vec4 g1 = texture(uDet, vec3(vUvm.yx * .061 + .37, 1.)), g2 = texture(uDet, vec3(vUvm * vec2(.21, .017), 0.), 2.); float t1 = g1.r * 2. - 1., t2 = g2.r * 2. - 1., t3 = texture(uDet, vec3(vUvm * .19 + .61, 1.)).r * 2. - 1.;
      float abri = smoothstep(.98, .62, vOcc); k *= 1. + t1 * mix(.19, .38, abri) + t3 * .13 + t2 * mix(.09, .60, abri); base = mix(base, base * vec3(.80, .77, .72), clamp((.92 - vOcc) * 1.1, 0., .4));
    }
    if ((dr & ${DR.TOIT}) != 0) { float t1 = texture(uDet, vec3(vUvm.yx * .043 + .21, 1.)).r * 2. - 1.; k *= 1. + t1 * .9; }
  #endif
    diffuseColor.rgb = base * k; gRug = clamp(d.a + (cc.y - .8) * 0., .05, 1.); gMet = cc.z; vec2 nxy = (d.gb * 2. - 1.) * fo + fin; gNor = vec3(nxy, sqrt(max(0., 1. - dot(nxy, nxy))));
    gRug = mix(gRug, gRug * .55, uMouille * step(.25, normalize(cross(dFdx(vMonde), dFdy(vMonde))).y)); if ((dr & ${DR.TOIT}) != 0) diffuseColor.rgb *= mix(1., .72, uMouille);
  }
  diffuseColor.rgb = clamp(diffuseColor.rgb * mix(1., gOcc, .45), 0., .93);
`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = gRug;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = gMet;')
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
  if ((dr & ${DR.RIDEAU}) != 0) { vec3 tn = normalize(cross(vec3(0., 1., 0.), normalize(normal * mat3(viewMatrix)))); normal = normalize(normal + (viewMatrix * vec4(tn * gGri.x + vec3(0., gGri.y, 0.), 0.)).xyz); }
  else if ((dr & ${DR.FENETRE | DR.GRILLE}) == 0) {
    vec3 nb = normal;
  #ifndef SIMPLE
    if (gBosse > 0.) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float de = dot(sx, r1); vec2 dh = clamp(vec2(dFdx(gBosse), dFdy(gBosse)) * .045, -.004, .004) ; vec3 gr = sign(de) * (dh.x * r1 + dh.y * r2); nb = normalize(abs(de) * normal - gr); }
  #endif
    mat3 tb = repereT(-vViewPosition, nb, vUvm); normal = normalize(tb * gNor);
  } else if ((dr & ${DR.GRILLE}) != 0) { mat3 tb = repereT(-vViewPosition, normal, vUvm); normal = normalize(normal - tb[0] * gGri.x * 2.2 + tb[1] * gGri.y * 2.2); }
  else if ((dr & ${DR.FENETRE}) != 0) { vec2 h = vec2(hach1(logis().y + 1.), hach1(logis().y + 5.)) - .5; normal = normalize(normal + vec3(h * .05 * gTilt, 0.)); }
`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gEmi;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  if (gSpec >= 0.) { material.specularColorBlended = vec3(gSpec); material.specularColor = vec3(gSpec); }')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n  reflectedLight.indirectDiffuse *= gOcc; reflectedLight.indirectSpecular *= gOcc * gOcc; reflectedLight.directDiffuse *= (.55 + .45 * smoothstep(.0, .6, gOcc)) * gDir; reflectedLight.directSpecular *= gDir;');
  };
  // ----- VITRE
  const vitre = new THREE.MeshStandardMaterial({ name: 'facades_vitre', roughness: .05, metalness: 0 });
  if (opt.simple) vitre.defines = { ...vitre.defines, SIMPLE: 1 };
  vitre.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); vert(s, '', 'vNm = normalize(mat3(modelMatrix) * normal);\n'); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nflat varying vec3 vNm;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMUN_F + /* glsl */`
flat varying vec3 vNm; uniform vec4 uRue; uniform vec3 uSoleil; uniform vec3 uSolC; float gMen = 0., gTrou = 0., gOmb = 1.; vec3 gEmi = vec3(0.); vec2 gInc = vec2(0.); vec3 gN0 = vec3(0., 0., 1.);
// pièce vue à travers la vitre (boîte), p en mètres, r = direction dans le repère (droite, haut, dehors)
vec3 piece(vec2 p, vec2 wh, vec3 r, float a, out float lum) {
  float g = .5 + 1.6 * hach1(a * 71.), dr = .5 + 1.6 * hach1(a * 37. + 2.), so = wh.y > 2.5 ? .05 : .55; vec3 mn = vec3(-g, -so, -(3.2 + 1.8 * hach1(a * 13.))), mx = vec3(wh.x + dr, wh.y + .30 + .3 * hach1(a * 19.), 0.), p3 = vec3(p, 0.);
  vec3 ir = 1. / (r + vec3(equal(r, vec3(0.))) * 1e-5), t3 = max((mn - p3) * ir, (mx - p3) * ir); float t = min(min(t3.x, t3.y), t3.z); vec3 h = p3 + r * t, c; float te = hach1(a * 5.);
  vec3 mu = te < .5 ? vec3(.62, .58, .50) : te < .7 ? vec3(.50, .55, .55) : te < .85 ? vec3(.58, .44, .34) : vec3(.36, .40, .36);
  if (t == t3.z) { c = mu; vec2 q = h.xy - mn.xy; float L = mx.x - mn.x; float x0 = L * (.15 + .5 * hach1(a * 23.)); if (q.x > x0 && q.x < x0 + .85 && q.y < 2.05) c = te < .4 ? vec3(.42, .30, .20) : vec3(.70, .68, .62) * .8;
    float x1 = L * hach1(a * 29.); if (q.x > x1 && q.x < x1 + .9 && q.y > 1.3 && q.y < 2.) c = vec3(hach1(a * 3.), hach1(a * 4.), hach1(a * 6.)) * .45 + .08; if (q.y < .85 && q.x > L * .5 * te && q.x < L * .5 * te + 1.6) c *= .35; }
  else if (t == t3.y) c = r.y > 0. ? vec3(.80, .78, .74) : vec3(.34, .23, .14) * (.8 + .4 * step(.5, fract(h.x * 5.)));
  else { c = mu * .85; float z = -h.z; if (z > 1. && z < 2.2 && h.y - mn.y < 1.9) { vec2 q = vec2(z * 26., (h.y - mn.y) * 3.1); float o = hach(floor(q) + a * 9.); c = mix(vec3(.20, .14, .10), vec3(.18 + .4 * o, .16 + .3 * fract(o * 7.), .14 + .3 * fract(o * 13.)), step(.10, fract(q.y)) * step(fract(q.y), .62 + .3 * o) * step(.25, o)); } }
  float d = -h.z; lum = 1. / (1. + d * d * .35); vec3 lp = vec3((mn.x + mx.x) * .5, mx.y - .5, mn.z * .5); vec3 v = h - lp; float e = 1. / (.6 + dot(v, v) * .55); gEmi = c * e; float tl = dot(lp - p3, r); if (tl > 0. && tl < t) { float dl = length(lp - p3 - r * tl); gEmi += vec3(1.6) * (1. - smoothstep(.12, .17, dl)); c = mix(c, vec3(.75, .72, .65), (1. - smoothstep(.15, .17, dl))); }
  return c;
}
`).replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
  fondu(); int dr = int(vMat.z + .5); vec2 wh = vPh * 16., p = vUvm, ca; float men = croiseeP(p, wh, vMat.x, ca); vec2 lg = logis(); float al = hach1(lg.y + 11.); bool boutique = (dr & ${DR.RDC}) != 0; if ((dr & ${DR.PROCEDURAL}) == 0) men = 0.;
  int vb = int(vMat.y + .5), ga = vb >> 3 & 7, ri = vb >> 6; vec3 N0 = normalize(vNm); gN0 = N0; vec3 T0 = abs(N0.y) > .9 ? vec3(1., 0., 0.) : normalize(vec3(N0.z, 0., -N0.x)), B0 = cross(N0, T0); vec3 rd = normalize(vMonde - cameraPosition), r = vec3(dot(rd, T0), dot(rd, B0), min(dot(rd, N0), -1e-3)); float lum = 0.; vec3 c;
  float hr = hach1(lg.x + 401.);
#ifdef SIMPLE
  c = vec3(.25); lum = .25; gEmi = vec3(.35);
#else
  c = piece(p, wh, r, al + .01, lum);
#endif
  float jour = .05 + .30 * lum * lum;                                          // une pièce est bien plus sombre que la rue
  // voilages et rideaux, juste derrière la vitre
  vec2 pr = p + r.xy / -r.z * .10; float x = pr.x / wh.x, pli = .5 + .5 * sin(pr.x * 46. + 3. * sin(pr.x * 11. + al * 40.)), rid = 0., op = 0.; vec3 cr = vec3(.72, .69, .62);
  if (!boutique && abs(N0.y) < .5) {
    if (ri == 1) { op = .55 + .25 * pli; rid = 1.; }                            // voilage entier
    else if (ri == 2) { float b = .17 + .08 * hr; rid = max(1. - smoothstep(b, b + .02, x), smoothstep(1. - b - .02, 1. - b, x)); op = .93; cr = mix(vec3(.60, .55, .45), vec3(.42, .20, .16) , step(.7, hr)); cr = mix(cr, vec3(.30, .34, .38), step(.88, hr)); }
    else if (ri == 3 && hr > .35) { rid = 1. - smoothstep(wh.y * .52, wh.y * .53, pr.y); op = .70 + .2 * pli; }  // brise-bise
  }
  if (boutique) { jour = .10 + .5 * lum; }
  diffuseColor.rgb = mix(c * jour, cr * (.17 + .24 * pli) , rid * op); float allume; vec3 lampe = lampeDe(lg.x, lg.y, allume); if (boutique) { lampe = vec3(1., .74, .48); allume = step(hach1(lg.y + 7.), .75); } gEmi = mix(gEmi, cr * (.30 + .30 * pli), rid * op) * lampe * allume * uNuit * (boutique ? 2.2 : 1.35);
#ifndef SIMPLE
  if (!boutique && allume * uNuit > .05 && hach1(lg.y + 733.) < .15) {         // quelqu'un passe derrière le rideau
    float h0 = hach1(lg.y + 77.), so = wh.y > 2.5 ? .05 : .55, t = uT * (.10 + .10 * h0) + h0 * 90., la = smoothstep(.0, .35, sin(t * .41 + h0 * 9.)); vec2 q = vec2(pr.x - wh.x * (.5 + .45 * sin(t)), pr.y + so - .05 * h0); vec2 e = abs(q - vec2(0., 1.12)) - vec2(.13, .27); float d = min(length((q - vec2(.012 * sin(t * 3.), 1.60)) * vec2(1.25, .95)) - .105, length(max(e, 0.)) + min(max(e.x, e.y), 0.) - .085); d = min(d, length(max(abs(q - vec2(0., .45)) - vec2(.10, .45), 0.)) - .05);
    gEmi *= 1. - .80 * la * (1. - smoothstep(-.012, .035, d));
  }
#endif
  if ((dr & ${DR.CASSE}) != 0) {                                                 // carreau cassé : le verre manque, des éclats restent pris dans le cadre
    vec2 q = p - wh * .5; float a = atan(q.y, q.x) / 6.2832 + .5, e = min(min(p.x, wh.x - p.x), min(p.y, wh.y - p.y)), k = a * 26., n = hach(vec2(floor(k), lg.y)), m = hach(vec2(floor(k * 2.3), lg.y + 9.)); float bord = .025 + .17 * n * n * (1. - abs(fract(k) * 2. - 1.)) + .05 * m * (1. - abs(fract(k * 2.3) * 2. - 1.)); gTrou = smoothstep(0., .006, e - bord); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55), (1. - gTrou) * smoothstep(-.012, -.002, e - bord) * .7);
  }
  // bords assombris par le tableau
  float bo = smoothstep(0., .10, min(min(p.x, wh.x - p.x), wh.y - p.y)); diffuseColor.rgb *= .55 + .45 * bo; gOmb = 1.;
#ifdef SIMPLE
  if ((dr & ${DR.RDC}) == 0) gOmb = mix(.42, 1., smoothstep(0., .55, wh.y - p.y)) * mix(.62, 1., smoothstep(0., .16, min(p.x, wh.x - p.x)));   // téléphone : l'ombre du linteau et des tableaux est peinte
#endif
  float fr = 0.; if (men > 0. || (dr & ${DR.PROCEDURAL}) != 0) { if (ga > 0) fr = fer(p, float(ga), .62); gMen = max(men, fr); diffuseColor.rgb = mix(diffuseColor.rgb, vTe.rgb * .9, men); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.02), fr); gEmi *= 1. - gMen; }
  // chaque carreau est un peu de travers : les reflets se cassent d'une vitre à l'autre
  if ((dr & ${DR.PERCE}) != 0 && gMen < .5) discard;                             // logement où l'on entre : la vitre est ouverte sur la vraie pièce
  float ancien = boutique ? .12 : 1.; gInc = (vec2(hach(ca + lg.y), hach(ca.yx + lg.y + 4.)) - .5) * .030 * ancien + vec2(sin(p.y * 7. + al * 20.), sin(p.x * 9. + al * 30.)) * .0022 * ancien;
`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.045, .55, max(gMen, gTrou));')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  if (gMen < .5) { vec3 tv = normalize((viewMatrix * vec4(T0, 0.)).xyz), bv = normalize((viewMatrix * vec4(B0, 0.)).xyz); normal = normalize(normal + tv * gInc.x + bv * gInc.y); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gEmi;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  material.specularColorBlended = mix(vec3(.07), vec3(.04), gMen) * (1. - gTrou); material.specularColor = material.specularColorBlended;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n  reflectedLight.indirectDiffuse *= gOmb; reflectedLight.directDiffuse *= gOmb; reflectedLight.indirectSpecular *= .35 + .65 * gOmb; reflectedLight.directSpecular *= gOmb;')
      .replace('#include <lights_fragment_end>', /* glsl */`
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
  if (gMen + gTrou < .5 && abs(gN0.y) < .5) {                                          // la façade d'en face se reflète : en bas des rues étroites on ne voit pas que du ciel
    vec3 rw = transformDirectionByInverseViewMatrix(reflect(-geometryViewDir, normal), viewMatrix); float av = max(dot(rw, gN0), .04), D = uRue.x, haut = vOcc * 32., yh = haut + 2. + rw.y / av * D, H = uRue.y + 5. * hach1(floor(dot(vMonde, T0) / 11.) + vBat.w); vec3 pf = vMonde + rw * (D / av); float xf = dot(pf, T0);
    float dans = 1. - smoothstep(H - .6, H + .6, yh); vec2 cel = vec2(xf / 2.6, yh / 3.4), fc = fract(cel); float fe = smoothstep(.22, .32, fc.x) * (1. - smoothstep(.68, .78, fc.x)) * smoothstep(.18, .28, fc.y) * (1. - smoothstep(.80, .90, fc.y)) * smoothstep(3., 4., yh);
    vec3 am = irradiance * .318, mc = mix(vec3(.46, .40, .32), vec3(.55, .50, .43), hach1(floor(xf / 14.) + vBat.w)) * mix(1., .42, fe); mc = mix(vec3(.17), mc, smoothstep(-.6, .8, yh)); float so = max(dot(uSoleil, -gN0), 0.) * smoothstep(-1., 1., yh - (H - D * uSoleil.y / max(dot(uSoleil, gN0) * -1., .08)));
    radiance = mix(radiance, mc * (am * (.45 + .4 * clamp(yh / H, 0., 1.)) + uSolC * so * .318), dans * uRue.w * lyV.z);             // lyV.z (équipe lumière) : y a-t-il vraiment un immeuble dans cette direction ?
  }
#endif
#include <lights_fragment_end>
`);
  };
  // ombres : le lointain s'efface là où le proche est monté, sauf dans la plus grande cascade où il suffit ; les grilles sont ajourées
  const fond = () => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), ombre = fond(), ombreP = fond();
  ombre.onBeforeCompile = (s) => { s.uniforms.uEtat = u.uEtat; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aBat; attribute vec4 aMat; uniform sampler2D uEtat;').replace('#include <project_vertex>', `#include <project_vertex>\n{ int ib = int(aBat.x + .5), dr = int(aMat.z + .5); vec4 et = texelFetch(uEtat, ivec2(ib & 127, ib >> 7), 0); float v = et.a; if (et.b < .5 || (v > .5 && ${opt.simple ? 'false' : `projectionMatrix[0][0] > ${(1 / GRANDE).toFixed(6)}`}) || (dr & ${DR.FENETRE}) != 0) gl_Position = vec4(0., 0., 2., -1.); }`); };
  ombreP.onBeforeCompile = (s) => { s.uniforms.uGrille = u.uGrille; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aUv; attribute vec4 aMat; varying vec2 vUvm; flat varying vec2 vMg;').replace('#include <project_vertex>', '#include <project_vertex>\nvUvm = aUv / 200.; vMg = aMat.yz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uGrille; varying vec2 vUvm; flat varying vec2 vMg;').replace('#include <map_fragment>', `if ((int(vMg.y + .5) & ${DR.GRILLE}) != 0 && texture(uGrille, vec3(vUvm.x, 1. - vUvm.y, vMg.x)).r < .5) discard;`); };
  mur.shadowSide = THREE.DoubleSide; const loin = lointaine(u);
  return { u, mur: ctx.mat.prepare(mur) || mur, vitre: ctx.mat.prepare(vitre) || vitre, ombre, ombreP, horizon: ctx.mat.prepare(loin) || loin };
}
/** L'horizon : deux teintes par immeuble ; étages, travées, pénombre des rues et lumières de la nuit sont calculés ici, moyennés selon la taille du pixel (rien ne scintille). */
function lointaine(u) {
  const m = new THREE.MeshStandardMaterial({ name: 'facades_horizon', roughness: .9, metalness: 0, flatShading: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uSect = u.uSect; s.uniforms.uNuit = u.uNuit; s.uniforms.uPart = u.uPart; s.uniforms.uTrame = u.uTrame; s.uniforms.uSoleil = u.uSoleil;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aTe; attribute vec4 aTt; attribute vec4 aPied; uniform sampler2D uSect; flat varying vec4 vTe; flat varying vec4 vTt; flat varying vec3 vPi; varying vec3 vMonde;')
      .replace('#include <project_vertex>', `#include <project_vertex>
  vec4 pMonde = vec4(transformed, 1.);
#ifdef USE_BATCHING
  pMonde = batchingMatrix * pMonde;
#endif
  vMonde = (modelMatrix * pMonde).xyz; vTe = vec4(pow(aTe.rgb, vec3(2.2)), aTe.a * 25.5 + 100. * aPied.w); vTt = vec4(pow(aTt.rgb, vec3(2.2)), aTt.a * 255.); int ca = int(aPied.z + .5); float ap = texelFetch(uSect, ivec2(ca & 63, ca >> 6), 0).r; vPi = vec3(aPied.x * .1, aPied.y, ap); if (ap > .99) gl_Position = vec4(0., 0., 2., -1.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
flat varying vec4 vTe; flat varying vec4 vTt; flat varying vec3 vPi; varying vec3 vMonde; uniform float uNuit; uniform float uPart; uniform float uTrame; uniform vec3 uSoleil; vec3 gEmi = vec3(0.); float gOcc = 1., gRug = .9, gJour = 1.;
${TEINTE_F}
float ha1(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float ha2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float tramH(vec2 p) { return fract(52.9829189 * fract(dot(floor(p), vec2(.06711056, .00583715)))); }
// part du pixel (largeur f, en périodes) couverte par une bande [a, b] répétée à chaque unité : moyenne exacte, quelle que soit la distance
float integ(float x, float a, float b) { return floor(x) * (b - a) + clamp(fract(x) - a, 0., b - a); }
float rep(float x, float a, float b, float f) { f = max(f, 1e-4); return (integ(x + f * .5, a, b) - integ(x - f * .5, a, b)) / f; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
  if (vPi.z > .004 && fract(tramH(gl_FragCoord.xy) + uTrame) < vPi.z) discard;
  { vec3 Ng = normalize(cross(dFdx(vMonde), dFdy(vMonde))); Ng *= sign(dot(Ng, cameraPosition - vMonde)); int dr = int(vTt.a + .5), mt = dr & 7, sty = dr >> 5; bool vide = (dr & 8) != 0, rideau = (dr & 16) != 0; float al = ha1(vPi.y * .37 + 3.), h = vMonde.y - vPi.x, ea = mod(vTe.a, 100.); vec3 cm = vTe.a > 50. ? vTe.rgb * (.90 - .20 * smoothstep(.25, .80, dot(vTe.rgb, vec3(.25, .65, .10)))) : enduit(vTe.rgb);
    if (Ng.y > .30) {                                                            // toit : teinte de l'immeuble, nuancée par pans et par rangs
      vec2 q = vMonde.xz; float n = ha2(floor(q / 2.3)) * .5 + ha2(floor(q / 7.1) + 9.) * .5, f = clamp(length(fwidth(q)) / 7., 0., 1.); diffuseColor.rgb = vTt.rgb * (1. + (n - .5) * .34 * (1. - f)) * (.92 + .16 * ha1(floor(Ng.x * 9.) + floor(Ng.z * 9.) * 7. + al * 31.)); gRug = mt == 3 ? .45 : mt == 2 ? .55 : .88;
    } else {
      vec2 T = normalize(vec2(-Ng.z, Ng.x) + 1e-5); float x = dot(vMonde.xz, T), et = max(ea, 2.4), pas = sty >= 5 ? 3.1 : sty == 3 ? 2.4 : 2.7; vec2 fw = vec2(fwidth(x) / pas, fwidth(h) / et); float hy = (h - .9 - et * .25) / et, vx = x / pas + al * 7.;
      float lar = sty >= 5 ? .52 : .40, cx = rep(vx, .5 - lar * .5, .5 + lar * .5, fw.x), cy = rep(hy, .24, sty == 3 ? .92 : .84, fw.y), v = cx * cy * step(.5, h / et);
      if (rideau) { v = rep(vx * 2., .05, .95, fw.x * 2.) * rep(hy, .10, .97, fw.y); gRug = .22; }
      if (vide) v = 0.; vec3 mur = cm * mix(1., .90 + .16 * ha1(floor(hy) + al * 91.), .5 * (1. - clamp(fw.y, 0., 1.))); float cor = sty >= 5 ? 0. : 1. - rep(hy, .04, .96, fw.y); mur *= 1. + .10 * cor;
      diffuseColor.rgb = mix(mur, rideau ? vec3(.045, .06, .07) : vec3(.030, .034, .040), v * .88); gOcc = mix(sty >= 5 ? .72 : .50, 1., smoothstep(0., 15., h)); if (!rideau) gRug = mix(.9, .35, v);
      // l'immeuble d'en face cache le soleil bas : le pied des murs reste à l'ombre
      vec3 S = uSoleil; float face = dot(normalize(vec2(S.x, S.z) + 1e-5), vec2(Ng.x, Ng.z)); float H = 13. + 7. * ha2(floor(vMonde.xz / 23.)), D = 14. / max(face, .15); gJour = smoothstep(-2., 2., h - (H - D * S.y / max(length(S.xz), .05)));
      if (uNuit > .02) {                                                         // fenêtres éclairées : la maille double tant que le pixel est plus grand qu'elle, la moyenne ne change pas
        float L = max(0., log2(max(max(fw.x, fw.y), 1e-3) * 1.4)), l0 = floor(L), k = fract(L); float e = 0.; vec3 te = vec3(0.); for (int i = 0; i < 2; i++) { float g = exp2(l0 + float(i)), w = i == 0 ? 1. - k : k; vec2 c = floor(vec2(vx, hy) / g); float a = ha2(c + al * 57.), b = ha2(c.yx + al * 31. + 5.), part = rideau ? .45 : uPart, q = g < 1.5 ? step(a, part) * (.4 + 1.2 * b) : part * (.25 + 2.2 * a * a) ; e += w * q; te += w * mix(vec3(1., .58, .27), vec3(1., .80, .58), b); }
        gEmi = te * e * v * uNuit * (rideau ? .8 : 1.15); }
    }
    diffuseColor.rgb = clamp(diffuseColor.rgb, 0., .92) * mix(1., gOcc, .45); }
`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = gRug;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gEmi;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n  reflectedLight.indirectDiffuse *= gOcc; reflectedLight.indirectSpecular *= gOcc; reflectedLight.directDiffuse *= gJour; reflectedLight.directSpecular *= gJour;');
  }; return m;
}
/** motifs de fer : r = distance au bord, g = part couverte */
function grilles(d) {
  const n = MOTIFS.length, N = Math.round(Math.sqrt(d.length / 2 / n)), t = new THREE.DataArrayTexture(d, N, N, n); t.format = THREE.RGFormat; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = true; t.anisotropy = 4; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
