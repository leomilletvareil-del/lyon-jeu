// Matière des monuments : photo de la maquette (couleur) + grain et relief des matériaux communs + éclairage nocturne.
// Attribut _info par sommet : x = ligne du tableau (vues moyenne et lointaine seulement), y = matière, z = tirage au sort de la fenêtre (allumée ou non la nuit).
// De près : une image par monument (map). De loin et à moyenne distance : un tableau de textures commun (tLot) et un tableau de réglages (tTab), donc un seul matériau.
import * as THREE from 'three';
export const LIGNES = 512; // monuments x niveaux
export const commun = { uNuit: { value: 0 }, uTemps: { value: 0 } };
// matières : 0 pierre 1 tuile 2 ardoise 3 toit de métal 4 verre 5 or 6 bronze 7 fer 8 bois 9 eau 10 végétal 11 lumière 12 pierre de taille (joints dessinés ici) 13 vitrail 14 enduit 15 moellon 16 mur-rideau (façade de verre, bureaux éclairés un à un)
const VERT = /* glsl */`
attribute vec4 _info; varying vec3 vMP; varying vec3 vMN; varying vec2 vMI; varying vec4 vMT; varying vec3 vMB; varying vec4 vMH; flat varying float vLF;
#ifdef LOT
varying vec2 vLUv; varying vec4 vLR; uniform highp sampler2D tTab;
#else
uniform vec4 uMon[3];
#endif
`;
const VERT2 = /* glsl */`
{ vec4 wq = vec4(transformed, 1.); vec3 nq = objectNormal;
#ifdef USE_BATCHING
  wq = batchingMatrix * wq; nq = mat3(batchingMatrix) * nq;
#endif
  vMP = (modelMatrix * wq).xyz; vMN = normalize(mat3(modelMatrix) * nq); vMI = _info.yz;
#ifdef LOT
  #ifdef USE_BATCHING
  int k = int(getIndirectIndex(gl_DrawID) + .5);
  #else
  int k = int(_info.x + _info.w * 256. + .5);
  #endif
  vMT = texelFetch(tTab, ivec2(0, k), 0); vec4 b = texelFetch(tTab, ivec2(1, k), 0), h = texelFetch(tTab, ivec2(2, k), 0); vMB = b.rgb; vMH = h; vLF = b.a; vLR = texelFetch(tTab, ivec2(3, k), 0); vLUv = uv;
#else
  vMT = uMon[0]; vMB = uMon[1].rgb; vMH = uMon[2]; vLF = uMon[1].w;
#endif
}
`;
const FRAG = /* glsl */`
varying vec3 vMP; varying vec3 vMN; varying vec2 vMI; varying vec4 vMT; varying vec3 vMB; varying vec4 vMH; flat varying float vLF;
uniform float uNuit, uTemps;
#ifdef LOT
uniform mediump sampler2DArray tLot; varying vec2 vLUv; varying vec4 vLR;
#endif
#ifdef DETAIL
uniform mediump sampler2DArray tDetA, tDetB; uniform vec4 uCouche[17]; // couche dans la bibliothèque, 1 / taille en mètres, force de la couleur, force du relief
#endif
float mJoint; float mMat; vec3 mPhoto; vec3 mNor; float mLum; vec3 mT, mB; vec2 mUv;
float mHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float mBruit(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mHash(i), mHash(i + vec2(1, 0)), f.x), mix(mHash(i + vec2(0, 1)), mHash(i + vec2(1, 1)), f.x), f.y); }
void mRepere(vec3 n) { // repère plan en mètres : u horizontal, v vers le haut du mur ou le faîte du toit ; azimut arrondi au 1/16 de tour pour rester continu
  if (n.y > .96 || n.y < -.96) { mT = vec3(1., 0., 0.); mB = vec3(0., 0., -1.); }
  else { float a = floor(atan(n.x, n.z) * 2.546479 + .5) / 2.546479; mT = vec3(cos(a), 0., -sin(a)); mB = abs(n.y) < .12 ? vec3(0., 1., 0.) : normalize(cross(n, mT)); }
  mUv = vec2(dot(vMP, mT), dot(vMP, mB));
}
`;
const MAP = /* glsl */`
{ mMat = floor(vMI.x + .5);
  if (vLF < 1.) { float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (vLF >= 0. ? n >= vLF : n < -vLF) discard; } // fondu tramé entre deux niveaux
#ifdef LOT
  mPhoto = texture(tLot, vec3(vLR.xy + clamp(vLUv, .004, .996) * vLR.z, vLR.w)).rgb;
#else
  mPhoto = texture2D(map, vMapUv).rgb;
#endif
  mLum = dot(mPhoto, vec3(.3, .59, .11)); if (vMH.w > 0. && mMat != 5. && mMat != 11. && mMat != 13.) mPhoto = mix(mPhoto, mLum * vec3(1.2, .945, .74), vMH.w); diffuseColor.rgb = mPhoto; /* photo prise au soleil bas : ramenée vers la teinte de la pierre vue de la rue */ mNor = normalize(vMN); if (!gl_FrontFacing) mNor = -mNor;
  if (mMat == 4. || mMat == 16.) diffuseColor.rgb = mPhoto * mix(.35, .95, smoothstep(.18, .5, mLum));
  else if (mMat == 5.) diffuseColor.rgb = vec3(1., .66, .2) * mix(.55, 1.05, smoothstep(.0, .55, mLum));
  else if (mMat == 13.) diffuseColor.rgb = mix(vec3(mLum), mPhoto, .6) * .30 + .012; // vu de dehors le jour, un vitrail est presque noir
  mJoint = 0.; mRepere(mNor);
#ifndef LOT
  if (mMat == 12. && abs(mNor.y) < .8) { // assises de 42 cm, joints croisés
    float r = floor(mUv.y / .42), k = mHash(vec2(r, 3.)), L = .8 + .5 * k; vec2 q = vec2(mUv.x + r * .47 + k, mUv.y), c = vec2(floor(q.x / L), r), f = vec2(fract(q.x / L) * L, fract(q.y / .42) * .42), w = fwidth(mUv); vec2 e = min(f, vec2(L, .42) - f);
    vec2 j = (1. - smoothstep(vec2(.004), vec2(.009) + w, e)) * clamp(.012 / max(w, vec2(1e-4)), 0., 1.); mJoint = max(j.x, j.y); diffuseColor.rgb *= (.93 + .14 * mHash(c + 1.7)) * (1. - .45 * mJoint); }
  if ((mMat == 12. || mMat == 14.) && abs(mNor.y) < .8) diffuseColor.rgb *= mix(1., .90 + .16 * mBruit(vec2(mUv.x * 1.7, mUv.y * .22)) * (.6 + .4 * mBruit(mUv * .31)), .8); // coulures de pluie
#endif
#ifdef DETAIL
  vec4 mC = uCouche[int(mMat)];
  if (mC.x >= 0.) { vec4 d = texture(tDetA, vec3(mUv * mC.y, mC.x)); vec3 q = d.rgb / max(textureLod(tDetA, vec3(.5, .5, mC.x), 12.).rgb, vec3(.02));
    vec3 g = texture(tDetA, vec3(mUv * mC.y * .137 + .3, mC.x)).rgb / max(textureLod(tDetA, vec3(.5, .5, mC.x), 12.).rgb, vec3(.02)); // seconde échelle : coulures et nuances
    diffuseColor.rgb *= mix(vec3(1.), clamp(q, .3, 2.2), mC.z) * mix(vec3(1.), clamp(g, .6, 1.5), mC.z * .35); }
#endif
}`;
const NORM = /* glsl */`
{ float loin = length(vViewPosition);
#ifdef DETAIL
  vec4 mC = uCouche[int(mMat)];
  if (mC.x >= 0. && loin < 90.) { vec4 q = texture(tDetB, vec3(mUv * mC.y, mC.x)); vec2 e = (q.xy * 2. - 1.) * mC.w * smoothstep(90., 25., loin); normal = normalize(normal + (viewMatrix * vec4(mT * e.x + mB * e.y, 0.)).xyz); }
#endif
#ifdef BOSSES
  if (loin < 140. && (mMat < .5 || mMat == 8. || mMat == 6.)) { vec2 dx = dFdx(vMapUv), dy = dFdy(vMapUv); float h0 = sqrt(mLum), hx = sqrt(dot(texture2D(map, vMapUv + dx).rgb, vec3(.3, .59, .11))) - h0, hy = sqrt(dot(texture2D(map, vMapUv + dy).rgb, vec3(.3, .59, .11))) - h0;
    float f = BOSSES * smoothstep(140., 40., loin); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
    vec3 g = sign(det) * (hx * r1 + hy * r2) * f; float lg = length(g), mx = abs(det) * .8; if (lg > mx) g *= mx / lg; normal = normalize(abs(det) * normal - g); }
#endif
  if (mMat == 4.) { vec2 p = floor(vec2(vMP.x + vMP.z, vMP.y) * vec2(1.1, .9)); normal = normalize(normal + (vec3(mHash(p), mHash(p + 7.), mHash(p + 3.)) - .5) * .05); }
  if (mMat == 16.) { vec2 p = floor(vec2(mUv.x / 1.35, vMP.y / 3.6)); normal = normalize(normal + (viewMatrix * vec4(mT * (mHash(p) - .5) + vec3(0., mHash(p + 7.) - .5, 0.), 0.)).xyz * .022); } // vitrages posés à un demi-degré près : le reflet se casse d'un carreau à l'autre
  if (mMat == 13.) { vec2 p = floor(vec2(vMP.x + vMP.z, vMP.y) * vec2(5., 5.)); normal = normalize(normal + (vec3(mHash(p), mHash(p + 7.), mHash(p + 3.)) - .5) * .16); }
  if (mMat == 9.) { vec2 p = vMP.xz * 3.; float t = uTemps * 1.3; vec3 w = vec3(mBruit(p + t) - mBruit(p + vec2(3.1, -t)), 0., mBruit(p * 1.7 - t) - mBruit(p * 1.7 + vec2(-t, 5.))); normal = normalize(normal + (viewMatrix * vec4(w, 0.)).xyz * .28); }
}`;
const RUGO = /* glsl */`
{ float v = smoothstep(.22, .5, mLum);
  if (mMat < .5) roughnessFactor = .92 - .1 * mLum; else if (mMat < 1.5) roughnessFactor = .9; else if (mMat < 2.5) roughnessFactor = .62; else if (mMat < 3.5) roughnessFactor = .55;
  else if (mMat < 4.5) roughnessFactor = mix(.07, .55, v); else if (mMat < 5.5) roughnessFactor = .27; else if (mMat < 6.5) roughnessFactor = .46; else if (mMat < 7.5) roughnessFactor = .5; else if (mMat < 8.5) roughnessFactor = .55; else if (mMat < 9.5) roughnessFactor = .06; else if (mMat == 13.) roughnessFactor = .22; else if (mMat == 16.) roughnessFactor = mix(.06, .5, v); else roughnessFactor = .85; }`;
const METAL = /* glsl */`
metalnessFactor = mMat == 5. ? 1. : mMat == 6. ? .55 : mMat == 3. ? .15 : 0.;`;
const EMIS = /* glsl */`
{ if (uNuit > .001) { const float PROJ = .42; // projecteurs sur la pierre : au-delà, l'exposition de nuit (équipe lumière) les brûle au blanc
    float h = clamp((vMP.y - vMT.x) / max(vMT.y, 1.), 0., 1.2), murs = smoothstep(.75, -.1, vMN.y); // projecteurs au sol : forts en bas, adoucis en montant
    vec2 pu = abs(vMN.x) > abs(vMN.z) ? vec2(vMP.z, vMP.y) : vec2(vMP.x, vMP.y);
    float faisceau = .72 + .28 * cos(pu.x * 1.05) * exp(-h * 3.), prof = mix(1.15, .42, smoothstep(0., 1., h));
    if (mMat != 4. && mMat != 9. && mMat != 11. && mMat != 13. && mMat != 16.) totalEmissiveRadiance += diffuseColor.rgb * mix(vMB, vMH.rgb, smoothstep(.15, .8, h)) * murs * faisceau * prof * vMT.z * PROJ * uNuit;
    if (mMat == 4.) { float a = step(.52, vMI.y / 255. ); if (vMT.w > .5) a = .55; vec3 c = vMT.w > .5 ? mix(vec3(1., .62, .3), mPhoto * 2.2, .55) : mix(vec3(1., .7, .4), vec3(1., .85, .62), fract(vMI.y * .13)); totalEmissiveRadiance += c * (.25 + 1.1 * mLum) * a * .62 * uNuit; }
    if (mMat == 16.) { vec2 p = floor(vec2(mUv.x / 2.7, vMP.y / 3.6)), q = floor(vec2(mUv.x / 16.2, vMP.y / 3.6)); float t = vMI.y > .5 ? fract(vMI.y * .137) : step(.6, mHash(q + 5.)), a = vMI.y > .5 ? step(127.5, vMI.y) : step(.72, mHash(p + 3.) * .55 + mHash(q) * .6);
      totalEmissiveRadiance += mix(vec3(1., .80, .56), vec3(.86, .93, 1.), step(.55, t)) * a * (1. - smoothstep(.18, .5, mLum)) * .55 * uNuit; }
    else if (vMI.y > .5 && mMat != 4. && mMat != 9. && mMat != 11. && mMat != 13.) totalEmissiveRadiance += diffuseColor.rgb * vMH.rgb * vMI.y / 90. * .6 * uNuit; // éclairage propre : flèches, statues, enseignes
    if (mMat == 13.) totalEmissiveRadiance += mPhoto * (.9 + .35 * mHash(floor(vec2(vMP.x + vMP.z, vMP.y) * .5))) * 1.5 * uNuit;
    if (mMat == 9.) totalEmissiveRadiance += vec3(.1, .32, .34) * .5 * uNuit;
  }
  if (mMat == 11.) totalEmissiveRadiance += (mPhoto.r > mPhoto.g * 2.2 ? vec3(1., .12, .06) : vec3(1., .78, .5)) * (.06 + 5. * uNuit); }`;
const COUCHES = { 0: ['pierre_grise', 0.8, 0.9], 1: ['tuile_canal', 0.95, 1.1], 2: ['ardoise', 0.9, 0.9], 3: ['zinc', 0.7, 0.8], 8: ['bois', 0.5, 0.6], 10: ['herbe', 0.8, 1], 12: ['pierre_grise', 0.8, 0.9], 14: ['enduit', 0.9, 0.9], 15: ['moellon', 0.75, 1.2] };
let couches = null;
function litCouches(mat) { // les photos communes sont rangées dans deux tableaux de textures (équipe lumière)
  if (couches) return couches;
  couches = { value: Array.from({ length: 17 }, (_, i) => { const c = COUCHES[i], n = c ? mat.indice(c[0]) : -1; return n >= 0 ? new THREE.Vector4(n, 1 / mat.table[c[0]].t, c[1], c[2]) : new THREE.Vector4(-1, 1, 0, 0); }) };
  return couches;
}
/** réglages d'un monument, prêts pour le shader : [y du pied, hauteur, force, vitraux] [bas, fondu] [haut, retour vers la teinte de la pierre] [case de l'image : u, v, côté, couche] */
export function reglages(m, vitraux) { const g = m.genre === 'pont' ? 3 : 0; return [new THREE.Vector4(m.min[1] + g, Math.min(m.max[1] - m.min[1], 60), m.force, vitraux ? 1 : 0), new THREE.Vector4(...m.bas, 1), new THREE.Vector4(...m.haut, m.teinte || 0)]; }

function matiere(ctx, m, uniformes, cle) {
  const lib = ctx.mat.textures, det = m.defines.DETAIL !== undefined;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, commun, uniformes); if (det) Object.assign(s.uniforms, { tDetA: lib.A, tDetB: lib.B, uCouche: litCouches(ctx.mat) });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT).replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT2);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG).replace('#include <map_fragment>', MAP).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness;' + RUGO)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness;' + METAL).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + NORM).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + EMIS);
  };
  m.customProgramCacheKey = () => 'monument7' + cle + (det ? 'd' : ''); return ctx.mat.prepare(m) || m;
}
/** vue de près : atlas du monument, grain des matériaux communs, bosses tirées de la photo */
export function matierePres(ctx, atlas, R3, nom) {
  const m = new THREE.MeshStandardMaterial({ map: atlas, vertexColors: true, roughness: 1, metalness: 0, name: 'monument_' + nom }); m.defines = { ...(m.defines || {}), BOSSES: '.055' };
  if (ctx.mat.textures?.A && ctx.mat.indice && ctx.mat.table) m.defines.DETAIL = '';
  return matiere(ctx, m, { uMon: { value: R3 } }, 'p');
}
/** vues moyenne et lointaine : un seul matériau pour toute la ville */
export function matiereLot(ctx, reserve, table) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, name: 'monuments_lot' }); m.defines = { ...(m.defines || {}), LOT: '' };
  return matiere(ctx, m, { tLot: { value: reserve.tex }, tTab: { value: table } }, 'l');
}
