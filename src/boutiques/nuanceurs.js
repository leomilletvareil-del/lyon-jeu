// Trois matériaux pour tous les rez-de-chaussée : OPAQUE (bibliothèque commune + nos images), VITRINE (glace et pièce en relief), LETTRES (signes, décalcomanies, lueurs).
import * as THREE from 'three';
import { CODE, DECO, ETATS, FILM, T } from './maille.js';
import { tables } from './photos.js';
const V_PARS = /* glsl */`
attribute vec2 aUv; attribute vec4 aCol; attribute vec4 aInf; uniform float uNuit; uniform highp sampler2D uEtat; flat varying vec2 vEt;
varying vec2 vUvm; varying vec4 vCo; flat varying vec4 vInf; flat varying float vAv; varying float vHs; varying vec3 vMo; varying vec3 vNo;
#ifdef B_NUIT
uniform vec4 uZa[3], uZb[3];
/** case de l'atlas des photos et position dans la case -> coordonnées de texture */
vec2 caseUv(float c, vec2 t) { vec4 a = uZa[0], b = uZb[0]; if (c >= 1000.) { a = uZa[2]; b = uZb[2]; } else if (c >= uZa[1].x) { a = uZa[1]; b = uZb[1]; } float k = c - a.x; return vec2(mod(k, a.y), floor(k / a.y)) * b.xy + vec2(0., a.z) + (b.zw + t * (1. - 2. * b.zw)) * b.xy; }
#endif
`;
const V_CORPS = /* glsl */`
vUvm = aUv; vCo = vec4(pow(aCol.rgb, vec3(2.2)), aCol.a); vInf = aInf; vHs = aInf.y * .02; vAv = mod(floor(aCol.a * 255. + .5), 2.);
vEt = vec2(1., 0.);
#ifdef USE_BATCHING
  #ifdef B_NUIT
  if (abs(aInf.z - ${CODE.NUIT}.) < .5) { float o = texelFetch(uEtat, ivec2(int(aInf.w + .5), int(getIndirectIndex(gl_DrawID))), 0).r; transformed.y += aInf.y * .02 * o; if (o > .985) transformed = vec3(0.); vHs = 9.; } // rideau : il s'enroule vers le haut quand la boutique ouvre
  #endif
  #ifdef B_NUIT
  if (abs(aInf.z - ${CODE.PHOTO}.) < .5) { vec4 e = texelFetch(uEtat, ivec2(int(aInf.w + .5), int(getIndirectIndex(gl_DrawID))), 0); float c = floor(e.b * 255. + .5) - 1.; vEt = vec2(c, e.g); if (c >= 0.) vUvm = caseUv(1000. + c, aUv); }
  if (abs(aInf.z - ${CODE.ROBE}.) < .5) { int li = int(getIndirectIndex(gl_DrawID)); float c = floor(texelFetch(uEtat, ivec2(int(aInf.w + .5), li), 0).a * 255. + .5) - 1.; vEt.x = c; vEt.y = aInf.x < 31.5 ? texelFetch(uEtat, ivec2(int(aInf.x + .5), li), 0).g : 0.; vUvm = c >= 0. ? caseUv(c, vec2(aUv.x, 1. - aUv.y)) : aUv * vec2(18., 4.); vInf.x = float(ENDUIT); }
  #endif
  #ifdef B_LETTRE
  if (aInf.y > .5) { vec4 e = texelFetch(uEtat, ivec2(int(aInf.y - .5), ${ETATS.haut} + int(getIndirectIndex(gl_DrawID))), 0); if (abs(aInf.x - ${T.LUEUR}.) < .5) vEt.x = e.a; else if (e.b > .001) transformed = vec3(0.); } // lueur : lampes de la boutique ; nom : la photo du bandeau le porte déjà
  #endif
  #ifdef B_VITRE
  vEt = texelFetch(uEtat, ivec2(int(aInf.y * .5 + .01), ${ETATS.banc} + int(getIndirectIndex(gl_DrawID))), 0).rg; vInf.y = mod(aInf.y, 2.);
  #endif
#endif
`;
const V_MONDE = /* glsl */`
{ vec4 q = vec4(transformed, 1.);
#ifdef USE_BATCHING
  q = batchingMatrix * q;
#endif
  vMo = (modelMatrix * q).xyz; vNo = normal;
#ifdef B_LETTRE
  if (abs(aInf.x - ${T.LUEUR}.) < .5) { vec4 c = projectionMatrix * vec4(mvPosition.xyz * (1. - min(.5, .45 / max(1., -mvPosition.z))), 1.); gl_Position.z = c.z / c.w * gl_Position.w; } // lueur : passe devant les petites bosses du trottoir
#endif
}
`;
const F_PARS = /* glsl */`
precision highp sampler2DArray;
varying vec2 vUvm; varying vec4 vCo; flat varying vec4 vInf; flat varying float vAv; flat varying vec2 vEt; varying float vHs; varying vec3 vMo; varying vec3 vNo; uniform float uNuit, uT;
/** enseignes, stores, chaises : ils s'effacent en trame quand la caméra arrive dessus */
void efface(float d) { if (vAv > .5 && d < 1.35) { float k = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (k > (d - .55) / .8) discard; } }
float hb(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;
const sommet = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + V_PARS).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + V_CORPS).replace('#include <project_vertex>', '#include <project_vertex>\n' + V_MONDE); };
export function materiaux(ctx, R) {
  const u = { uNuit: { value: 0 }, uT: { value: 0 }, uMouille: { value: 0 }, uPie: { value: R.pieces }, uFon: { value: R.fonds }, uEti: { value: R.etiquettes }, uPan: { value: R.panneaux }, uDeco: { value: R.deco }, uLet: { value: R.lettres }, uLetM: { value: new THREE.Vector4(R.meta.w, R.meta.h, R.meta.marge, R.meta.cap) }, uLibA: { value: null }, uLibB: { value: null }, uEtat: { value: R.etats }, uEns: { value: R.photos || null }, uTab: { value: R.table }, uMoy: { value: R.moyennes }, uJour: { value: .5 }, uRue: { value: new THREE.Vector4(.34, .31, .27, 10) }, uZa: { value: tables(ctx.niveau).A }, uZb: { value: tables(ctx.niveau).B }, uSol: { value: new THREE.Vector3(0, 1, 0) } };
  const bib = ctx.mat.textures; u.uLibA = bib?.A || u.uLibA; u.uLibB = bib?.B || u.uLibB; const NB = R.table.length, simple = ctx.niveau === 'legere';
  // ----- OPAQUE
  const opaque = new THREE.MeshStandardMaterial({ name: 'boutiques_opaque', roughness: 1, metalness: 0 }); opaque.defines = { ...opaque.defines, B_NUIT: 1, ENDUIT: Math.max(0, (ctx.mat.noms || []).indexOf('enduit')), ...(bib ? { B_LIB: 1 } : {}) };
  opaque.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); sommet(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + F_PARS + /* glsl */`
uniform sampler2DArray uLibA, uLibB, uDeco; uniform sampler2D uEns; uniform vec4 uTab[${NB}]; uniform vec3 uMoy[${NB}]; uniform float uMouille, uJour;
float bRug = .8, bMet = 0., bOcc = 1.; vec3 bNor = vec3(0., 0., 1.); vec3 bEmi = vec3(0.);
mat3 bRep(vec3 p, vec3 n, vec2 uv) { vec3 a = dFdx(p), b = dFdy(p); vec2 s = dFdx(uv), t = dFdy(uv); vec3 q = cross(b, n), r = cross(n, a); vec3 T = q * s.x + r * t.x, B = q * s.y + r * t.y; float d = max(dot(T, T), dot(B, B)), k = d == 0. ? 0. : inversesqrt(d); return mat3(T * k, B * k, n); }
`).replace('#include <map_fragment>', /* glsl */`
  efface(vViewPosition.z);
  int co = int(vInf.x + .5), cd = int(vInf.z + .5); float re = vInf.w / 255.; vec2 dx = dFdx(vUvm), dy = dFdy(vUvm); vec3 base = vCo.rgb; bOcc = vCo.a;
  if (co >= ${DECO}) { vec4 d = textureGrad(uDeco, vec3(vUvm, float(co - ${DECO})), dx, dy); if (cd == ${CODE.FEUILLE}) { float w = max(fwidth(d.a), 1e-3); d.a = clamp((d.a - .42) / w + .5, 0., 1.); if (d.a < .5) discard; } base *= d.rgb; bRug = cd == ${CODE.FEUILLE} ? .62 : .7; }
  #ifdef B_LIB
  else { vec4 t = uTab[co]; vec4 a = textureGrad(uLibA, vec3(vUvm * t.x, float(co)), dx * t.x, dy * t.x), b = textureGrad(uLibB, vec3(vUvm * t.x, float(co)), dx * t.x, dy * t.x); vec3 tx = a.rgb / uMoy[co]; float pm = 0.;
    if (co < 9 && cd != ${CODE.DEDANS}) { pm = 1. - smoothstep(1.1, 3.8, vViewPosition.z); float fo = mix(.44, .90, 1. - smoothstep(1.4, 7., vViewPosition.z)); tx = max(pow(max(tx, vec3(.02)), vec3(fo)), vec3(co == 2 || co == 3 || co == 8 ? .76 : .58)); }   // murs : à quelques pas une pierre de taille ou un enduit est presque uni ; les joints ne sont jamais noirs
    base *= clamp(mix(vec3(dot(tx, vec3(.33))), tx, t.w), .25, 2.6); bRug = b.b; bMet = t.z; bOcc *= mix(1., b.a, .8); vec2 n = (b.rg * 2. - 1.);
    if (pm > .01) { int kg = co == 4 || co == 5 ? 5 : co == 6 ? 6 : 1; float eg = uTab[kg].x * 4.6; vec3 qg = vec3(vUvm * eg + .37, float(kg)); float gr = textureGrad(uLibA, qg, dx * eg, dy * eg).g / uMoy[kg].g; vec4 ng = textureGrad(uLibB, qg, dx * eg, dy * eg); base *= mix(1., clamp(pow(gr, 1.3), .58, 1.5), pm * .85); n += (ng.rg * 2. - 1.) * pm * .9; bOcc *= mix(1., ng.a, pm * .5); }   // à bout de nez : le grain de la pierre ou de l'enduit, cinq fois plus fin, reste net
    bNor = vec3(n, sqrt(max(.05, 1. - dot(n, n)))); }
  #else
  else { vec4 t = uTab[co]; bRug = t.y; bMet = t.z; }
  #endif
  if (cd == ${CODE.REFEND}) { // assises à joints creux : lignes tous les re x 1 m, joints montants décalés
    float m = max(re, .2), y = vUvm.y / m, r = floor(y), L = m * 2.35, x = vUvm.x / L + .5 * mod(r, 2.) + .13 * r; vec2 d = vec2(abs(fract(x) - .5) * L, abs(fract(y) - .5) * m), e = vec2(L, m) * .5 - d, w = max(fwidth(vUvm), vec2(1e-4)); // e = distance au joint
    vec2 c = clamp((vec2(.010, .013) - e) / w + .5, 0., 1.) * min(vec2(1.), vec2(.020, .026) / w); float g = max(c.x * .75, c.y); base *= 1. - .30 * g; bOcc *= 1. - .28 * g; base *= .965 + .07 * hb(vec2(floor(x) * 3.1, r * 7.7));
    vec2 b = smoothstep(vec2(.034), vec2(.012), e) * (1. - c) * smoothstep(.030, .006, w.yy); bNor = normalize(vec3(bNor.xy + vec2(sign(fract(x) - .5), sign(fract(y) - .5)) * b * .85, bNor.z)); }
  if (cd == ${CODE.PHOTO} && vEt.x > -.5) { base = texture2D(uEns, vUvm).rgb; bRug = .55; bMet = 0.; bNor = vec3(0., 0., 1.); bEmi = base * .55 * uNuit * vEt.y; }
  if (cd == ${CODE.ROBE} && vEt.x > -.5) { // devanture entière en vraie photo ; vitrage non percé = verre sombre ; la nuit, le bandeau est éclairé quand la boutique l'est
    vec4 t = texture2D(uEns, vUvm); float v = smoothstep(.62, .38, t.a); float lp = dot(t.rgb, vec3(.2126, .7152, .0722)); t.rgb = mix(vec3(lp), t.rgb, .9) / (1. + max(0., lp - .28)); base = mix(t.rgb, vec3(.014, .016, .018), v); bRug = mix(.72, .07, v); bMet = 0.; bNor = vec3(0., 0., 1.); bEmi = t.rgb * vEt.y * uNuit * .5 * (1. - v); }
  if (cd == 0 || cd == ${CODE.NUIT} || cd == ${CODE.REFEND}) { // usure : bas des murs sali, voile de poussière
    #ifdef B_LIB
    float g = textureGrad(uLibA, vec3(vMo.xz * .11 + vMo.y * .07, 4.), dx * .1, dy * .1).g / uMoy[4].g, g2 = textureGrad(uLibA, vec3(vUvm * .37 + .2, 5.), dx * .4, dy * .4).g / uMoy[5].g;
    #else
    float g = 1., g2 = 1.;
    #endif
    float bas = smoothstep(.75, .0, vHs + (g - 1.) * .5); base *= mix(vec3(1.), vec3(.60, .56, .50), bas * .72) * (.90 + .10 * g) * (.94 + .06 * g2); bRug = mix(bRug, .92, bas * .6);
  }
  float t0 = vInf.w; if (cd != 0) {
    if (cd == ${CODE.LAMPE}) { bEmi = vCo.rgb * re * mix(.35, 7., uNuit); }
    else if (cd == ${CODE.ENSEIGNE}) { bEmi = base * re * uNuit * 1.7; }
    else if (cd == ${CODE.CROIX}) { vec2 g = fract(vUvm * 10.5) - .5; float px = max(fwidth(vUvm.x), fwidth(vUvm.y)) * 10.5, pt = mix(smoothstep(.42, .30, length(g)), .42, smoothstep(.3, 1.1, px)); vec2 c = abs(floor(vUvm * 10.5) + .5) / 10.5; float m = max(min(c.x, c.y) * 3., max(c.x, c.y)), ph = mod(uT, 9.), v; if (ph < 3.6) v = smoothstep(.16, .0, abs(fract(m - uT * .55) - .5)); else if (ph < 5.4) v = step(.5, fract(uT * 1.1)); else v = step(m, (ph - 5.4) / 2.4) * step(ph, 8.6); bEmi = vec3(.05, 1., .42) * pt * (.10 + .95 * v) * mix(1.5, 3.2, uNuit); base *= .4; }
    else if (cd == ${CODE.TISSU}) { bRug = .95; }
    else if (cd == ${CODE.DEDANS}) bEmi = base * bOcc * mix(vec3(.94, .97, 1.) * uJour * .62, vec3(1., .74, .46) * .34, smoothstep(.3, .7, uNuit)); // fond de passage : le jour y entre par la porte, la lanterne la nuit
  }
  if (uMouille > 0.) { base *= 1. - .25 * uMouille * smoothstep(.2, .9, vNo.y); }
  diffuseColor.rgb = clamp(base, 0., .92);
`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(bRug, .05, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = bMet;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (bNor.z < .9999) { mat3 r = bRep(-vViewPosition, normal, vUvm); normal = normalize(r * bNor); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += bEmi;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectDiffuse *= bOcc; reflectedLight.indirectSpecular *= bOcc * bOcc; reflectedLight.directDiffuse *= .5 + .5 * smoothstep(.2, .9, bOcc);');
  };
  // ----- profondeur (ombres) : découpe du feuillage et rideaux relevés
  const ombre = new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking }); ombre.defines = { ...ombre.defines, B_NUIT: 1 }; ombre.side = THREE.DoubleSide;
  ombre.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aUv; attribute vec4 aInf; uniform float uNuit; varying vec2 vUvm; flat varying vec4 vInf;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvUvm = aUv; vInf = aInf; if (abs(aInf.z - ${CODE.NUIT}.) < .5) transformed = vec3(0.);`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uDeco; varying vec2 vUvm; flat varying vec4 vInf;').replace('#include <map_fragment>', `if (int(vInf.z + .5) == ${CODE.FEUILLE} && texture(uDeco, vec3(vUvm, vInf.x - ${DECO}.)).a < .5) discard;`); };
  // ----- VITRINE
  const vitrine = new THREE.MeshStandardMaterial({ name: 'boutiques_vitrine', color: 0x000000, roughness: .05, metalness: 0 }); vitrine.defines = { ...vitrine.defines, ...(simple ? { SIMPLE: 1 } : {}), B_VITRE: 1 };
  vitrine.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); sommet(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + F_PARS + /* glsl */`
uniform sampler2DArray uPie, uFon, uEti; uniform highp sampler2D uPan; uniform float uJour; uniform vec4 uRue; uniform vec3 uSol; uniform float uMouille; vec3 pEmi = vec3(0.); vec3 pN = vec3(0., 0., 1.), pRd = vec3(0.); float pOp = 0., pNu = 0.; vec3 pDif = vec3(0.);
#ifdef SIMPLE
#define NUITF .45
#define RASE 1.9
#else
#define NUITF 1.
#define RASE 2.7
#endif
vec2 proj(vec3 p) { float k = 5. / (5. + p.z); return vec2(.5 + p.x * .2 * k, .5 - (p.y - 1.6015) / 3.203 * k); }
/** pièce en deux calques : devant, les objets proches de la glace, chacun rattaché à un plan (de face, horizontal ou de côté) que le rayon coupe exactement ; derrière, le fond sans eux, plaqué sur les murs, le sol et le plafond.
    Aucun pas à pas : ni hachures ni images doubles, quel que soit l'angle. Au loin, un seul plan moyen. Rend la couleur, et la profondeur touchée (m). */
vec4 lisPiece(vec3 p0, vec3 r, float c, float lod0, bool envers) {
  int ic = int(c + .5), k1 = -1; r /= max(r.z, 1e-3); float rase = length(r.xy); r.xy /= sqrt(1. + rase * rase / 3.4); // en vue rasante, la profondeur se tasse
  vec4 fk = texelFetch(uPan, ivec2(6, ic), 0); float zm = fk.x; if (abs(r.x) > 1e-3) zm = min(zm, (2.5 - sign(r.x) * p0.x) / abs(r.x)); if (abs(r.y) > 1e-3) zm = min(zm, (r.y > 0. ? 3.2 - p0.y : p0.y) / abs(r.y)); zm = clamp(zm, .02, fk.x);
  vec2 uf = clamp(proj(p0 + r * zm), vec2(.003), vec2(.997)), g = vec2(0.); vec3 f = textureLod(uFon, vec3(uf, c), clamp(lod0 - 1. + zm * .16, 0., 6.)).rgb, o = vec3(0.); float z = zm, s = 0.; bool cache = false;
  if (lod0 > 1.35 || rase > RASE) { z = min(fk.z, zm); g = proj(p0 + r * z); if (abs(g.x - .5) < .498 && abs(g.y - .5) < .498) s = smoothstep(.38, .58, textureLod(uFon, vec3(g, c), clamp(lod0 - 1., 0., 5.)).a); }
  else {
    int nk = int(fk.y + .5); vec2 ta = vec2(textureSize(uEti, 0).xy);
    for (int k = 0; k < 15; k++) {
      if (k >= nk) break; vec4 q = texelFetch(uPan, ivec2(7 + 2 * k, ic), 0); float den = dot(q.xyz, r); if (abs(den) < 1e-4) continue; float zz = (q.w - dot(q.xyz, p0)) / den; if (zz < .01 || zz >= z) continue;
      vec2 h = proj(p0 + r * zz); if (abs(h.x - .5) > .498 || abs(h.y - .5) > .498) continue; int lb = int(texelFetch(uEti, ivec3(ivec2(h * ta), ic), 0).r * 255. + .5);
      if ((lb & 15) == k + 1) { z = zz; g = h; k1 = k; cache = false; } else if ((lb >> 4) == k + 1) { z = zz; g = h; k1 = k; cache = true; }
    }
    if (k1 >= 0) { float w = clamp(.05 * exp2(clamp(lod0, 0., 3.)), .05, .3); s = cache ? 1. : smoothstep(.5 - w, .5 + w * .4, textureLod(uFon, vec3(g, c), 0.).a); }
  }
  if (s <= 0.) return vec4(f, zm); if (cache) return vec4(texelFetch(uPan, ivec2(8 + 2 * k1, ic), 0).rgb, z);
  if (envers) for (int i = 0; i < 6; i++) { vec4 q = texelFetch(uPan, ivec2(i, ic), 0); if (q.z <= 0.) break; if (abs(g.x - q.x) < q.z && abs(g.y - q.y) < q.w) { g.x = 2. * q.x - g.x; break; } } // un texte ne se lit jamais à l'envers
  o = textureLod(uPie, vec3(g, c), clamp(lod0, 0., 8.)).rgb; return vec4(mix(f, o, s), s > .5 ? z : zm);
}
`).replace('#include <map_fragment>', /* glsl */`
  efface(vViewPosition.z); pN = normalize(vNo); vec3 T0 = vec3(pN.z, 0., -pN.x), rd = normalize(vMo - cameraPosition); pRd = rd; float sens = vInf.y > .5 ? -1. : 1., ech = max(vInf.z / 200., .3); vec3 r = vec3(dot(rd, T0) * sens, rd.y * ech, max(-dot(rd, pN), .02)); int film = int(vInf.w + .5);
  float X = vUvm.x + 2.5, m = mod(X, 10.); bool mir = m > 5.; vec3 p0 = vec3((mir ? 10. - m : m) - 2.5, vUvm.y, 0.); if (mir) r.x = -r.x;
  float px = max(length(vec2(dFdx(vUvm.x), dFdy(vUvm.x))), length(vec2(dFdx(vUvm.y), dFdy(vUvm.y)))) * float(textureSize(uPie, 0).x) * .2; vec4 pc = lisPiece(p0, r, vInf.x, max(log2(max(px, 1e-3)), 0.), (sens < 0.) != mir); vec3 c = pc.rgb * vCo.rgb;
  float nu = smoothstep(.35, .75, uNuit), ouvert = mix(vCo.a, 1., vEt.y), fo = mix(uJour * mix(.015, .035, vEt.y), .03 + NUITF * ouvert, nu); vec3 teinte = mix(vec3(1.14, .92, .68), vec3(1.06, .98, .86), nu); // vEt.y : lampes de la boutique (horaires)
  // de jour, la rue est dix fois plus claire que la boutique : seuls les cinquante premiers centimètres reçoivent le jour et les spots, le fond se perd dans le noir ; la nuit, l'inverse
  float dv = 1. - smoothstep(.12, 1.35, pc.w); vec3 devant = vec3(1.05, .97, .85) * uJour * mix(.15, .33, vEt.y) * dv * dv * (1. - nu); pEmi = c * (fo * teinte + devant); float bo = 1.;
  // ce qui est posé sur la glace ou juste derrière
  vec2 g = vUvm; float jl = mix(uJour * .55, .06 + .8 * NUITF * ouvert, nu);
  if (film == 1) { float fe = .86 + .045 * abs(sin(g.x * 15.7)), b = smoothstep(fe, fe + .012, g.y) * smoothstep(1.46, 1.44, g.y), pl = .88 + .12 * sin(g.x * 34. + 2. * sin(g.x * 9.)), tr = .45 + .55 * step(.34, length(fract(g * 24.) - .5)), ou = smoothstep(fe + .07, fe + .05, g.y); tr = mix(tr, .78, smoothstep(.012, .03, fwidth(g.x))); float a = b * mix(mix(.35, .72, tr), .85, ou); pEmi = mix(pEmi, vec3(.80, .77, .69) * pl * jl * .55, a); pDif = vec3(.26) * a * pl; float ba = smoothstep(.012, .006, abs(g.y - 1.45)); pEmi = mix(pEmi, vec3(.5, .33, .12) * jl, ba); pOp = max(a * .7, ba); }
  else if (film == 2) { pEmi *= .35; pDif = vec3(.02); pOp = .2; }
  else if (film == 3) { float pl = .7 + .3 * sin(g.x * 40. + 3. * sin(g.x * 7.)); pEmi = mix(pEmi * .4, vec3(.62, .60, .55) * pl * jl * mix(.26, .7, nu), .86); pDif = vec3(.24) * pl; pOp = .55; }
  else if (film == 4) { float a = smoothstep(1.78, 1.76, g.y) * smoothstep(.02, .03, g.y); float ra = smoothstep(.46, .5, abs(fract(g.y * 9.) - .5)); a *= .86 * (1. - .5 * ra * step(1.3, g.y)); vec3 f = textureLod(uFon, vec3(clamp(proj(p0 + r / r.z * 1.2), .01, .99), vInf.x), 4.).rgb; pEmi = mix(pEmi, f * fo * .8 + .04 * jl, a); pDif = vec3(.17) * a; pOp = a * .5; }
  else if (film == 5) { pEmi *= .10; pDif = vec3(.012); pOp = .35; }
  else if (film == ${FILM.CASSE} || film == ${FILM.OUVERT}) pNu = 1.; // plus de glace : ni reflet ni voile
  diffuseColor.rgb = pDif;
`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.045, .75, pOp);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec2 q = vMo.xz + vMo.y; normal = normalize(normal + (viewMatrix * vec4(T0, 0.)).xyz * (sin(vUvm.y * 3.1 + floor(vUvm.x) * 7.) * .0018) + (viewMatrix * vec4(0., 1., 0., 0.)).xyz * (sin(vUvm.x * 2.3 + 1.) * .0016)); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += pEmi;')
      .replace('#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
  { // la façade d'en face, le ciel et le pavé se reflètent dans la glace
    vec3 nw = normalize(inverseTransformDirection(normal, viewMatrix)), rw = reflect(pRd, nw); float av = max(dot(rw, pN), .03), D = uRue.w, L = D / av, yh = rw.y * L + 1.6; vec3 pf = vMo + rw * L; float xf = dot(pf, T0), fr = .13 + .87 * pow(1. - clamp(dot(-pRd, nw), 0., 1.), 5.), H = 15. + 4. * hb(vec2(floor(xf / 13.), 3.)), dans = smoothstep(H + .6, H - .6, yh);
    vec3 mu = mix(vec3(1.12, .98, .78), vec3(.86, .88, .92), hb(vec2(floor(xf / 13.), 7.))); float fx = fract(xf / 2.7), fy = fract((yh - 4.2) / 3.35), fen = smoothstep(.27, .30, fx) * smoothstep(.73, .70, fx) * smoothstep(.20, .24, fy) * smoothstep(.86, .82, fy) * step(4.2, yh); mu = mix(mu, vec3(.22, .25, .28), fen * .85); if (yh < 4.2) mu *= mix(vec3(.55, .5, .45), vec3(.25, .27, .3), step(.35, fract(xf / 5.)) * step(yh, 3.2)); mu *= .75 + .25 * smoothstep(0., H, yh); if (yh < 0.) { mu = vec3(.55, .54, .52) * (.7 + .3 * smoothstep(-4., 0., yh)); }
    float fs = -dot(uSol.xz, pN.xz), hs = 17. - D * uSol.y / max(fs, .04); mu *= mix(.30, 1.15, smoothstep(.02, .12, fs) * smoothstep(hs - .8, hs + .8, yh));
    vec3 re = mu * uRue.rgb * (1. - .97 * uNuit); reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular * mix(1.9, 1., uNuit), re * fr * 1.25 * (1. - pOp), dans); reflectedLight.indirectSpecular *= 1. - pNu; reflectedLight.directSpecular *= 1. - pNu; }
`);
  };
  // ----- LETTRES et décalcomanies : couleur prémultipliée
  const lettres = new THREE.MeshStandardMaterial({ name: 'boutiques_lettres', roughness: .55, metalness: 0, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  lettres.defines = { ...lettres.defines, B_LETTRE: 1 };
  lettres.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); sommet(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + F_PARS + /* glsl */`
#define LUEURF ${simple ? '1.1' : '.55'}
uniform sampler2D uLet; uniform vec4 uLetM; uniform sampler2DArray uDeco; float lA = 1., lVer = 0.; vec3 lEmi = vec3(0.), lAdd = vec3(0.); float lRug = .6, lMet = 0.; vec2 lNor = vec2(0.);
float sdf(vec2 q) { return (texture(uLet, q).r - .5) * 2. * uLetM.z; }
`).replace('#include <map_fragment>', /* glsl */`
  efface(vViewPosition.z);
  int ge = int(vInf.x + .5); float nuit = vInf.z / 255. * uNuit; vec3 col = vCo.rgb;
  if (ge >= ${T.LETTRE} && ge <= ${T.NEON}) {
    vec2 px = vec2(length(vec2(dFdx(vUvm.x), dFdy(vUvm.x))), length(vec2(dFdx(vUvm.y), dFdy(vUvm.y)))) * uLetM.xy; float w = max(max(px.x, px.y), .35), d = sdf(vUvm), cov = clamp(d / w + .5, 0., 1.); bool dore = vInf.w > 200.;
    if (dore) { lMet = .85; lRug = .34; }
    if (ge == ${T.LETTRE}) { lA = cov * vCo.a; lEmi = col * nuit * .9; }
    else if (ge == ${T.RELIEF} || ge == ${T.HALO}) { // lettres découpées : chant biseauté, ombre portée sur le bandeau
      vec2 e = vec2(1.2) / uLetM.xy; lNor = vec2(sdf(vUvm + vec2(e.x, 0.)) - sdf(vUvm - vec2(e.x, 0.)), sdf(vUvm - vec2(0., e.y)) - sdf(vUvm + vec2(0., e.y))) * -.42 * smoothstep(3.2, .4, d) * smoothstep(3., 1., w);
      float om = smoothstep(-4.5, 1.5, sdf(vUvm + vec2(-2.4, -3.4) / uLetM.xy)) * .62 * (1. - nuit * (ge == ${T.HALO} ? 1. : .3)); lA = cov + om * (1. - cov); col *= cov / max(lA, 1e-3); float ch = smoothstep(2.4, .6, d) * cov; col *= 1. - .35 * ch; lRug = .42;
      if (ge == ${T.HALO}) { lEmi = col * nuit * .05; lAdd = vec3(1., .86, .66) * exp(-max(-d, 0.) * .30) * smoothstep(-8.6, -5.5, d) * (1. - cov) * nuit * 1.7; col *= mix(1., .45, nuit); } else lEmi = col * nuit * 1.1; }
    else { float n1 = clamp((d + .2) / w + .5, 0., 1.); float c1 = smoothstep(0., 3.2, d); lA = n1 * .6; float on = mix(.75, 1.6, uNuit); lEmi = vec3(0.); col = vec3(.02); lAdd = (mix(vCo.rgb, vec3(1.), .55 * c1) * n1 * 1.5 + vCo.rgb * exp(-max(-d, 0.) * .42) * smoothstep(-8.8, -5., d) * (1. - n1) * .9) * on; }
  } else if (ge == ${T.DECAL}) { vec4 q = texture(uDeco, vec3(vUvm, vInf.w)); col *= q.rgb; lA = q.a * vCo.a; lRug = .7; lEmi = col * nuit; }
  else if (ge == ${T.LUEUR}) { float v = clamp(1. - vUvm.y, 0., 1.); lAdd = col * vCo.a * v * sqrt(v) * smoothstep(0., .22, vUvm.x) * (1. - smoothstep(.78, 1., vUvm.x)) * nuit * vEt.x * LUEURF; lA = 0.; col = vec3(0.); }
  else if (ge == 0) { lA = vCo.a; lRug = .05; lVer = 1.; }
  if (lA + lAdd.r + lAdd.g + lAdd.b < .004) discard;
  diffuseColor = vec4(col, lA);
`).replace('#include <alphamap_fragment>', '').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = lRug;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = lMet;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (dot(lNor, lNor) > 1e-5) { vec3 n0 = normalize(vNo), t0 = vec3(n0.z, 0., -n0.x); normal = normalize(normal + (viewMatrix * vec4(t0, 0.)).xyz * lNor.x + (viewMatrix * vec4(0., 1., 0., 0.)).xyz * lNor.y); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += lEmi;')
      .replace('#include <premultiplied_alpha_fragment>', `if (lVer > .5) { vec3 sp = reflectedLight.directSpecular + reflectedLight.indirectSpecular; float f = .04 + .96 * pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 5.); gl_FragColor = vec4((gl_FragColor.rgb - sp) * lA + sp, min(1., lA + f)); } else gl_FragColor.rgb = gl_FragColor.rgb * gl_FragColor.a + lAdd;`);
  };
  for (const [m, o] of [[opaque, {}], [vitrine, { reflets: false }], [lettres, {}]]) { m.customProgramCacheKey = () => m.name + ctx.niveau + (bib ? 'b' : ''); ctx.mat.prepare(m, o); }
  return { opaque, vitrine, lettres, ombre, u };
}
