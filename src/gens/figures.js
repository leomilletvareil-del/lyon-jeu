// Affichage de toutes les personnes. Une seule méthode pour tout le monde : les sommets sont lus dans une texture,
// la pose dans une autre (une ligne par personne), et chaque niveau de détail est dessiné par instances.
//   près  : un appel par modèle présent (≤ 12 personnes), textures 1024 chargées à la demande dans des emplacements réutilisés ;
//   moyen, loin : un appel chacun, tous modèles confondus (textures 384 rangées dans un seul tableau) ;
// Mémoire vidéo (F.memoire(), Mo) : 245 au niveau haut, 85 au moyen, 50 au léger, 40 sur téléphone (« logis » : nombre de modèles gardés à la fois).
//   ombres : deux appels par passe (maillages moyens et lointains).
import * as THREE from 'three';
import { Serre } from './serre.js';
import { chargePaquet } from '../core/paquet.js';
import { Etat } from './anim.js';
export const LP = 57 * 3; const LM = 2048, SEG = 10;                   // largeur de la texture des poses, largeur des textures de maillage, segments
export const NIVEAUX = {
  haute: { max: 160, pres: 12, places: 8, dPres: 9, dMoyen: 30, dLoin: 130, taille: 1024, loin: 384, ombre: 70, fin: 28 },
  moyenne: { max: 90, pres: 6, places: 6, dPres: 6, dMoyen: 18, dLoin: 85, taille: 512, loin: 320, ombre: 40, fin: 18 },
  legere: { max: 40, pres: 2, places: 2, dPres: 3.5, dMoyen: 9, dLoin: 55, taille: 512, loin: 256, ombre: 0, fin: 9 },
};
const TELEPHONE = { logis: 22 };                                        // modèles différents gardés en mémoire à la fois ; les autres arrivent à la demande
const COMMUN = /* glsl */`
uniform highp sampler2D uPoses; uniform highp usampler2D uMaille;
attribute vec4 iPose; attribute vec4 iInfo; attribute uvec4 iCoul;
#ifdef PRES
#else
attribute uvec4 iSegA; attribute uvec4 iSegB;
#endif
varying vec2 vUvG; flat varying int vPage; flat varying int vCouche; flat varying vec3 vTeinte; varying float vPeau; flat varying float vOeil; flat varying int vMotif;
#ifdef PLAIES
varying vec4 vRep;
#endif
vec3 gPos, gNor; bool gVide;
vec3 octG(vec2 e){ e = e * 2.0 - 1.0; vec3 v = vec3(e, 1.0 - abs(e.x) - abs(e.y)); if (v.z < 0.0) v.xy = (1.0 - abs(v.yx)) * vec2(v.x >= 0.0 ? 1.0 : -1.0, v.y >= 0.0 ? 1.0 : -1.0); return normalize(v); }
vec3 coulG(uint c){ return pow(vec3(uvec3(c & 255u, (c >> 8u) & 255u, (c >> 16u) & 255u)) / 255.0, vec3(2.2)); }
mat3x4 osG(int b, int l){ return mat3x4(texelFetch(uPoses, ivec2(b * 3, l), 0), texelFetch(uPoses, ivec2(b * 3 + 1, l), 0), texelFetch(uPoses, ivec2(b * 3 + 2, l), 0)); }
vec3 mimG(uint d){ return (vec3(uvec3(d & 1023u, (d >> 10u) & 1023u, (d >> 20u) & 1023u)) - 512.0) / 511.0 * 0.016; }
void sommetG(){
  gVide = false; int ligne = int(iInfo.x + .5); uint fl; uvec4 a; mat3x4 m; vec3 p; vec3 n;
#ifdef PRES
  int d = gl_VertexID * 2; a = texelFetch(uMaille, ivec2(d % ${LM}, d / ${LM}), 0); uvec4 b = texelFetch(uMaille, ivec2((d + 1) % ${LM}, (d + 1) / ${LM}), 0);
  fl = a.y >> 16u; uint seg = (fl >> 3u) & 15u, mq = uint(iInfo.w + .5), pj = fl & 7u; if (((mq >> seg) & 1u) == 0u || (mq > 32767u && (pj == 1u || pj == 2u || seg == 5u || seg == 4u))) { /* bit 15 : vue par ses yeux, sans tête */ gVide = true; gPos = vec3(0.0); gNor = vec3(0.0, 1.0, 0.0); return; }
  uvec4 B = uvec4(b.x & 255u, (b.x >> 8u) & 255u, (b.x >> 16u) & 255u, b.x >> 24u); vec4 w = vec4(uvec4(b.y & 255u, (b.y >> 8u) & 255u, (b.y >> 16u) & 255u, b.y >> 24u)) / 255.0;
  m = osG(int(B.x), ligne) * w.x; if (w.y > 0.0) m += osG(int(B.y), ligne) * w.y; if (w.z > 0.0) m += osG(int(B.z), ligne) * w.z; if (w.w > 0.0) m += osG(int(B.w), ligne) * w.w;
  n = octG(vec2(float(a.w & 65535u), float(a.w >> 16u)) / 65535.0);
#else
  int c = gl_VertexID, d = -1; for (int k = 0; k < 8; k++) { uint s = k < 4 ? iSegA[k] : iSegB[k - 4]; int t = int(s >> 20u) * 3; if (c < t) { d = int(s & 1048575u) + c; break; } c -= t; }
  if (d < 0) { gVide = true; gPos = vec3(0.0); gNor = vec3(0.0, 1.0, 0.0); return; }
  a = texelFetch(uMaille, ivec2(d % ${LM}, d / ${LM}), 0); fl = a.w >> 16u; float w = float((a.w >> 10u) & 63u) / 63.0;
  m = osG(int(a.w & 31u), ligne) * w; if (w < 1.0) m += osG(int((a.w >> 5u) & 31u), ligne) * (1.0 - w);
  n = octG(vec2(float((a.y >> 16u) & 255u), float(a.y >> 24u)) / 255.0);
#endif
  p = vec3(float(a.x & 65535u), float(a.x >> 16u), float(a.y & 65535u)) / 65535.0 * 2.8 - vec3(1.4, 0.3, 1.4);
#ifdef PRES
  if ((fl & 7u) == 2u && ((fl >> 11u) & 1u) == 0u) { vec3 r = normalize(p - vec3(0.0, 1.57, 0.015)); n = normalize(mix(dot(n, r) < 0.0 ? -n : n, r, 0.55)); } // mèches : éclairées comme le volume de la chevelure, jamais par l'envers
#endif
  uint sg = (fl >> 3u) & 15u, xt = iCoul.w >> 24u; vec4 vis = texelFetch(uPoses, ivec2(168, ligne), 0); // sourire, sourcils, hauteur du bassin
#ifdef PRES
  if ((fl & 7u) == 1u) p += mimG(b.z) * vis.x + mimG(b.w) * vis.y;
#endif
  if (sg == 3u) { float h = vis.z * 1.10; if (p.y < h) p.y = h - (h - p.y) * 0.5 * pow(6.0, float(xt >> 3u) / 31.0); } vMotif = int(xt & 7u); // longueur du manteau
#ifdef PLAIES
  vRep = vec4(p, float(ligne));
#endif
  p = vec4(p, 1.0) * m; n = vec4(n, 0.0) * m; float cs = cos(iPose.w), sn = sin(iPose.w);
  gPos = vec3(p.x * cs + p.z * sn, p.y, p.z * cs - p.x * sn) + iPose.xyz; gNor = normalize(vec3(n.x * cs + n.z * sn, n.y, n.z * cs - n.x * sn));
  vUvG = vec2(float(a.z & 65535u), float(a.z >> 16u)) / 65535.0 * 2.0 - 0.25; int pg = int(fl & 7u); vPage = pg; uint zo = (fl >> 7u) & 3u; vPeau = float((fl >> 9u) & 1u); vOeil = float((fl >> 10u) & 1u);
  vCouche = pg == 0 ? int(iInfo.z) : pg < 3 ? int(iInfo.z) + 1 : int(iInfo.y) + pg - 3;
  uint k = pg >= 4 ? iCoul.z : pg == 3 ? (sg == 4u ? iCoul.w : ((iCoul.x >> 24u) | ((iCoul.y >> 24u) << 8u) | ((iCoul.z >> 24u) << 16u))) : zo == 2u ? iCoul.y : iCoul.x; vTeinte = coulG(k);
}`;
const FRAG = /* glsl */`
uniform highp sampler2DArray uCouleur;
#ifdef PRES
uniform highp sampler2DArray uNormale; uniform highp sampler2DArray uCommun; uniform highp sampler2DArray uCommunN;
#endif
varying vec2 vUvG; flat varying int vPage; flat varying int vCouche; flat varying vec3 vTeinte; varying float vPeau; flat varying float vOeil; flat varying int vMotif;
float gRug, gPeau;
#ifdef PLAIES
uniform highp sampler2D uPoses; varying vec4 vRep;
#endif
vec3 releveG(vec3 n, vec3 pos, vec2 uv, vec2 d, float dir){ // normale de détail sans tangentes
  vec3 q0 = dFdx(pos), q1 = dFdy(pos); vec2 s0 = dFdx(uv), s1 = dFdy(uv); vec3 a = cross(q1, n), b = cross(n, q0); vec3 T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y;
  float l = max(dot(T, T), dot(B, B)); float e = l == 0.0 ? 0.0 : dir / sqrt(l); return normalize(T * d.x * e + B * d.y * e + n * sqrt(max(0.05, 1.0 - dot(d, d)))); }
vec3 motifG(){ // tissus à motifs, fondus au loin pour ne pas scintiller
  vec2 q = vUvG * (vPage == 3 ? vec2(30.0, 26.0) : vec2(23.0, 38.0)); vec2 l = abs(fract(q) - 0.5) * 2.0; float f = clamp(1.5 - max(fwidth(q.x), fwidth(q.y)) * 1.7, 0.0, 1.0);
  if (vMotif == 1) { vec2 b = smoothstep(vec2(0.42), vec2(0.58), l); return vec3(1.0 - mix(0.21, 0.21 * (b.x + b.y), f)); }                        // petits carreaux
  if (vMotif == 2) { vec2 b = smoothstep(vec2(0.86), vec2(0.94), l); return mix(vec3(1.0), vec3(1.7, 1.6, 1.45), 0.35 * f * max(b.x, b.y)); }       // grands carreaux clairs
  if (vMotif == 3) { float z = abs(fract(q.x * 3.0 + abs(fract(q.y * 1.5) - 0.5) * 2.0) - 0.5) * 2.0; return vec3(1.0 + 0.24 * (z - 0.5) * f); }  // chevrons
  if (vMotif == 4) return vPage > 3 && vUvG.y < 0.235 ? vec3(0.42) : vec3(1.0);                                                                      // empiècement foncé
  if (vMotif == 5) { float b = smoothstep(0.35, 0.5, abs(fract(vUvG.x * 14.0) - 0.5) * 2.0); return mix(vec3(1.0), vec3(0.35, 0.38, 0.45), b * f * 0.8); } // rayures
  return vec3(1.0); }
void RE_Direct_G(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight){
  RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  float nl = dot(geometryNormal, directLight.direction), e = saturate((nl + 0.32) / 1.32); // peau : la lumière déborde en rouge à la limite de l'ombre
  reflectedLight.directDiffuse += directLight.color * gPeau * max(0.0, e * e - saturate(nl) * 0.86) * vec3(0.42, 0.14, 0.09) * BRDF_Lambert(material.diffuseColor);
  reflectedLight.directDiffuse += directLight.color * (1.0 - gPeau) * saturate(nl) * pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), 3.0) * 0.22 * BRDF_Lambert(material.diffuseColor); // duvet du tissu
}
#undef RE_Direct
#define RE_Direct RE_Direct_G`;
const CARTE = /* glsl */`
  vec4 cG; gRug = 0.82;
#ifdef PRES
  vec3 nG; if (vPage < 2) { cG = texture(uCouleur, vec3(vUvG, float(vPage))); nG = RELIEF(texture(uNormale, vec3(vUvG, float(vPage)))); } else if (vPage == 2) { cG = texture(uNormale, vec3(vUvG, 2.0)); cG.rgb *= cG.rgb * (cG.rgb * 0.305306 + 0.682171) + 0.012523; nG = vec3(0.5, 0.5, 0.55); /* cheveux : rangés avec les reliefs, ramenés du sRGB au linéaire */ } else { cG = texture(uCommun, vec3(vUvG, float(vPage - 3))); nG = RELIEF(texture(uCommunN, vec3(vUvG, float(vPage - 3)))); }
  gRug = vPage == 2 ? 0.74 : nG.z; if ((vPage == 1 || vPage == 2) && cG.a < 0.42) discard;
#else
  cG = texture(uCouleur, vec3(vUvG, float(vCouche))); if ((vPage == 1 || vPage == 2) && cG.a < 0.40) discard; gRug = vPage == 2 ? 0.74 : vPage == 5 ? 0.5 : mix(0.86, 0.55, vPeau);
#endif
  gPeau = vPeau * step(0.5, float(3 - vPage)); if (gPeau > 0.0) { float lP = dot(cG.rgb, vec3(0.30, 0.59, 0.11)); cG.rgb = mix(cG.rgb, cG.rgb * mix(vec3(1.0), vec3(0.74, 0.69, 0.66), smoothstep(0.12, 0.52, lP)), gPeau); } /* peau claire : ramenée à son vrai albédo, elle ne brûle plus en plein soleil */ float mG = (vPage == 0 || vPage > 2) ? saturate(cG.a * 1.3333 - 0.3333) : 0.0; vec3 tG = vTeinte; if (vMotif > 0 && mG > 0.5 && vPage >= 3) tG *= motifG(); cG.rgb = mix(cG.rgb, min(vec3(1.0), tG * cG.rgb * 4.67), mG);
  gRug = mix(max(gRug, 0.57 * gPeau), 0.08, step(0.5, vOeil));
#ifdef PLAIES
  for (int k = 0; k < 2; k++) { vec4 w = texelFetch(uPoses, ivec2(169 + k, int(vRep.w + 0.5)), 0); if (w.w > 0.0) { // sang bu par le tissu : bord déchiqueté, coulure vers le bas, plus luisant
    vec3 d = vRep.xyz - w.xyz; d.y *= d.y < 0.0 ? 0.45 : 1.0; vec3 q = vRep.xyz * 31.0; float b = sin(q.x + 1.7 * sin(q.y * 1.3)) * sin(q.y * 1.1 + 2.1 * sin(q.z)) + 0.5 * sin(q.z * 2.3 + 1.3 * sin(q.x * 1.9)) * sin(q.y * 2.9), r = length(d) / w.w + b * 0.17, t = 1.0 - smoothstep(0.62, 1.0, r);
    cG.rgb = mix(cG.rgb, vec3(0.030, 0.0022, 0.0018) * (0.75 + 0.7 * smoothstep(0.3, 0.95, r)), t * 0.93); gRug = mix(gRug, 0.42, t * 0.8); } }
#endif
  diffuseColor.rgb *= cG.rgb;`;

/** taches de sang sur les vêtements : allumées aux niveaux haut et moyen (vues dans le vrai jeu), éteintes au niveau léger ; F.taches(oui) change en cours de partie */
export const PLAIES = { oui: false };
function habille(mat, u, pres, bc = false) { // branche la lecture des sommets sur un matériau standard ou de profondeur
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); const def = (pres ? '#define PRES\n#define RELIEF(t) ' + (bc ? '(t).agr' : '(t).xyz') + '\n' : '') + (mat.isMeshStandardMaterial && PLAIES.oui ? '#define PLAIES\n' : '');
    s.vertexShader = def + s.vertexShader.replace('#include <common>', '#include <common>\n' + COMMUN);
    if (mat.isMeshStandardMaterial) {
      s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'sommetG(); vec3 objectNormal = gNor;').replace('#include <begin_vertex>', 'vec3 transformed = gPos;').replace('#include <project_vertex>', '#include <project_vertex>\n if (gVide) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);');
      s.fragmentShader = def + s.fragmentShader.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + FRAG).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n { float kG = vPage == 2 ? 0.22 : mix(1.0, 0.52, gPeau); material.specularColor *= kG; material.specularColorBlended *= kG; material.specularF90 *= kG; }').replace('#include <map_fragment>', CARTE).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRug;')
        .replace('#include <normal_fragment_maps>', `#ifdef DOUBLE_SIDED\n if (vPage == 2) { normal *= faceDirection; nonPerturbedNormal = normal; }\n #endif\n #ifdef PRES\n if (vPage != 2 && vOeil < 0.5) normal = releveG(normal, -vViewPosition, vUvG, nG.xy * 2.0 - 1.0, faceDirection);\n #endif\n#include <normal_fragment_maps>`);
    } else s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'sommetG(); gPos -= gNor * iInfo.w; vec3 transformed = gPos;').replace('#include <project_vertex>', '#include <project_vertex>\n if (gVide) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);');
  };
  const cle = (mat.isMeshStandardMaterial ? 'gens' : 'gens-ombre') + (pres ? '-pres' : '-loin'); mat.customProgramCacheKey = () => cle + (bc ? '-b' : '') + (PLAIES.oui ? '-p' : ''); return mat;
}
const tableau = (t, n, srgb) => { const x = new THREE.DataArrayTexture(null, t, t, n); x.format = THREE.RGBAFormat; x.type = THREE.UnsignedByteType; x.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter; x.wrapS = THREE.RepeatWrapping; x.wrapT = THREE.ClampToEdgeWrapping; x.generateMipmaps = true; x.anisotropy = 4; x.source.dataReady = false; x.needsUpdate = true; return x; };
const entiers = (d, h) => { const x = new THREE.DataTexture(d, LM, h, THREE.RGBAIntegerFormat, THREE.UnsignedIntType); x.internalFormat = 'RGBA32UI'; x.minFilter = x.magFilter = THREE.NearestFilter; x.needsUpdate = true; return x; };
function colonnes(buf, o, n, k) { const s = new Uint8Array(buf, o, n * k * 4), r = new Uint32Array(n * k); for (let c = 0; c < k; c++) for (let b = 0; b < 4; b++) { const p = (c * 4 + b) * n, d = b * 8; for (let i = 0; i < n; i++) r[i * k + c] |= s[p + i] << d; } return r; }
function indices(buf, o, n) { const s = new Uint8Array(buf, o, n * 2), r = new Uint16Array(n); let v = 0; for (let i = 0; i < n; i++) r[i] = v = (v + (s[i] | s[n + i] << 8)) & 65535; return r; }
export const rgb = (c) => { const x = typeof c === 'string' ? parseInt(c.replace('#', ''), 16) : c; return ((x >> 16) & 255) | (x & 0xff00) | ((x & 255) << 16); };   // 0xRRGGBB -> entier lu par le shader

/** Une personne affichée. Position au sol (x, y, z), cap, échelle, état d'animation (etat), vêtements (seg = segments visibles, coul). */
class Figure {
  constructor(F, ligne, av, o) { this.F = F; this.ligne = ligne; this.av = av; this.inf = F.info.avatars[av]; this.sq = F.anims.sq[this.inf.sexe]; this.etat = new Etat(F.anims, this.sq); this.x = this.y = this.z = this.cap = 0; this.ech = o.echelle ?? 1; this.visible = true; this.force = !!o.toujoursPres; this.d2 = 1e9; this.niv = 3; this.tPose = 0; this.tCligne = Math.random() * 4; this.neuf = true;
    /* toutes les propriétés dès la naissance : une seule forme, bien plus rapide à relire à chaque image */ this.r2 = 1e9 + 0.1; this.dp = 1e9 + 0.1; this.vu = this.pr = this.parle = this.statique = this.joueur = this.actif = this.mort = this.sansTete = this.aPlaies = false; this.figee = 0; this.plaies = this.acteur = this.arme = this.levres = null; this.tx = this.ty = this.tz = this.tc = NaN; this.tOeil = this.ox = this.oy = this.tMine = this.ms = this.mb = this.sourire = this.sourcils = this.tp = 0.1; this.tOeil = this.ox = this.oy = this.tMine = this.ms = this.mb = this.sourire = this.sourcils = this.tp = 0; this.habits(o.habits || {}); }
  /** h = { manteau, echarpe, bonnet, sacados, sac, telephone, parapluie : booléens ; motif 0..5, longueur 0..1 (0,39 = coupe d'origine, 0 = moitié, 1 = triple), couleurs: {haut, bas, manteau, echarpe, divers} en 0xRRGGBB } */
  habits(h) {
    const a = this.inf, op = a.options, t = a.teintes, s = (v) => (v ? (Math.round(v[0] * 255) << 16) | (Math.round(v[1] * 255) << 8) | Math.round(v[2] * 255) : 0x808080);
    const p = [h.manteau, h.echarpe, h.bonnet || a.bonnet === 'toujours', h.sacados, h.sac, h.telephone, h.parapluie]; let m = 1; if (!(p[0] && op[0])) m |= 2; if (!(p[2] && op[2])) m |= 4; p.forEach((v, i) => { if (v && op[i]) m |= 8 << i; }); this.seg = m;
    const c = { haut: s(t.haut), bas: s(t.bas), manteau: 0x2a2c30, echarpe: 0x6b2a2a, divers: 0x1c1d20, ...(h.couleurs || {}) }, d = rgb(c.divers); this.coul = new Uint32Array([rgb(c.haut) | ((d & 255) << 24), rgb(c.bas) | (((d >> 8) & 255) << 24), rgb(c.manteau) | (((d >> 16) & 255) << 24), rgb(c.echarpe) | (((h.motif || 0) & 7) << 24) | (Math.max(0, Math.min(31, Math.round((h.longueur ?? 0.39) * 31))) << 27)]); this.tenue = h; return this;
  }
  porte(quoi, oui) { const i = ['manteau', 'echarpe', 'bonnet', 'sacados', 'sac', 'telephone', 'parapluie'].indexOf(quoi); if (this.inf.options[i]) this.seg = oui ? this.seg | (8 << i) : this.seg & ~(8 << i); return this; }
  get hauteur() { return (this.sq.type === 'h' ? 1.8 : 1.74) * this.sq.ratio * this.ech; }
}

export class Figures {
  static async charge(ctx, info, anims, pq) { const F = new Figures(ctx, info, anims, pq); await F.prepare(); return F; }
  constructor(ctx, info, anims, pq) {
    this.ctx = ctx; this.info = info; this.anims = anims; this.pq = pq; this.N = { ...(NIVEAUX[ctx.niveau] || NIVEAUX.haute), ...(ctx.mobile ? TELEPHONE : {}) }; this.R = ctx.R.renderer; this.liste = []; this.libres = Array.from({ length: this.N.max }, (_, i) => this.N.max - 1 - i); this.groupe = new THREE.Group(); this.groupe.name = 'gens'; ctx.scene.add(this.groupe); this.stats = { pres: 0, moyen: 0, loin: 0, ms: 0 }; this.im = 0; this.fr = new THREE.Frustum(); this.m4 = new THREE.Matrix4(); this.sph = new THREE.Sphere(); this.serre = new Serre(this.R); PLAIES.oui = !ctx.mobile && ctx.niveau !== 'legere'; /* sang sur les vêtements : partout sauf au niveau léger */
    this.poses = new Float32Array(LP * this.N.max * 4); this.tPoses = new THREE.DataTexture(this.poses, LP, this.N.max, THREE.RGBAFormat, THREE.FloatType); this.tPoses.minFilter = this.tPoses.magFilter = THREE.NearestFilter; this.tPoses.needsUpdate = true;
  }
  async prepare() {
    const { info, pq, N } = this, nav = info.avatars.length, T = N.loin; this.uP = { value: this.tPoses };
    // maillages moyens et lointains, dépliés coin par coin dans une texture
    const buf = await pq.bin('loin.bin'); let o = 0, tot = 0; for (const a of info.avatars) for (const l of a.loin) tot += l.t * 3; if (tot > 1048575) console.error('[gens] table lointaine trop grande : ' + tot + ' coins, 20 bits au plus'); const h = Math.ceil(tot / LM), D = new Uint32Array(LM * h * 4); let c = 0; this.segs = [];
    for (const a of info.avatars) { const s = []; for (const l of a.loin) { const v = colonnes(buf, o, l.v, 4); o += l.v * 16; const ix = indices(buf, o, l.t * 3); o += l.t * 6; const t = []; let p = c; for (const n of l.seg) { t.push(((n << 20) | p) >>> 0); p += n * 3; } for (let i = 0; i < ix.length; i++, c++) { const q = ix[i] * 4; D[c * 4] = v[q]; D[c * 4 + 1] = v[q + 1]; D[c * 4 + 2] = v[q + 2]; D[c * 4 + 3] = v[q + 3]; } s.push(t); } this.segs.push(s); }
    const nl = this.logis = Math.min(nav, N.logis || nav); this.rang = new Int16Array(nav).fill(-1); this.habite = new Array(nl).fill(-1); this.pretLoin = new Uint8Array(nav); this.vuLoin = new Float64Array(nl);
    this.tLoin = entiers(D, h); this.couleurs = this.tableau(T, nl * 2 + 4, true); this.nCommun = nl * 2;
    if (nl === nav) for (let i = 0; i < nav; i++) { this.rang[i] = this.habite[i] = i; this.pretLoin[i] = 1; }
    await this.couches(this.couleurs, [...(nl === nav ? info.avatars.flatMap((a, i) => [[a.id + '.corps', i * 2], [a.id + '.tete', i * 2 + 1]]) : []), ...['acc', 'manteau', 'doudoune', 'parka'].map((n, i) => ['commun.' + n, nl * 2 + i])], T, pq);
    const tc = N.taille; this.commun = this.tableau(tc, 4, true); this.communN = this.tableau(tc >> 1, 4, false); await this.couches(this.commun, ['acc', 'manteau', 'doudoune', 'parka'].map((n, i) => ['commun.' + n, i]), tc, pq); await this.couches(this.communN, ['acc', 'manteau', 'doudoune', 'parka'].map((n, i) => ['commun.' + n + '_n', i]), tc >> 1, pq);
    const uL = { uPoses: this.uP, uMaille: { value: this.tLoin }, uCouleur: { value: this.couleurs } };
    const mat = this.matLoin = this.ctx.mat.prepare(habille(new THREE.MeshStandardMaterial({ name: 'gens-loin', side: THREE.DoubleSide, roughness: 1, metalness: 0 }), uL, false)); this.matOmbre = habille(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), uL, false);
    this.moyen = this.lot(mat); this.loin = this.lot(mat); if (N.ombre) { this.ombres = [this.lot(mat), this.lot(mat)]; for (const m of this.ombres) { m.castShadow = true; m.receiveShadow = false; m.customDepthMaterial = this.matOmbre; m.customDistanceMaterial = undefined; m.onBeforeShadow = () => { m.geometry.instanceCount = m.userData.n; }; m.onAfterShadow = () => { m.geometry.instanceCount = 0; }; } }
    this.uPresCommun = { uPoses: this.uP, uCommun: { value: this.commun }, uCommunN: { value: this.communN } }; this.places = Array.from({ length: N.places + 1 }, (_, i) => this.place(!i, !i && !N.logis)); this.etatAv = info.avatars.map(() => ({ geo: null, charge: null, place: null }));
  }
  /** Envoie des images dans les couches d'une texture tableau (une par une, sans bloquer l'affichage). */
  /** compressé par la carte si elle sait (serre.js), en clair sinon */
  tableau(t, n, srgb) { return this.serre.ok ? this.serre.tableau(t, n, srgb ? 'couleur' : 'relief') : tableau(t, n, srgb); }
  creneau() { if (!this.enJeu) return null; const p = (this.file || Promise.resolve()).then(() => new Promise((ok) => { const t = setTimeout(ok, 120); this.passe = () => { clearTimeout(t); ok(); }; })); this.file = p; return p; }
  async couches(tex, liste, taille, pq) {
    const R = this.R, vide = new THREE.Vector3(), bc = !!tex.isCompressedArrayTexture; tex.generateMipmaps = !bc; R.initTexture(tex);
    for (let k = 0; k < liste.length; k++) { const bmp = await pq.image(liste[k][0], { resizeWidth: taille, resizeHeight: taille, resizeQuality: 'high' }); if (this.enJeu) await this.creneau(); if (bc) { this.serre.envoie(bmp, tex, liste[k][1], liste[k][0].endsWith('.cheveux')); bmp.close(); continue; } const s = new THREE.Texture(bmp); s.flipY = false; s.generateMipmaps = false; tex.generateMipmaps = k === liste.length - 1; R.copyTextureToTexture(s, tex, null, vide.set(0, 0, liste[k][1])); s.dispose(); bmp.close(); }
    tex.generateMipmaps = !bc;
  }
  attributs(g, n, seg) { const u = {}; for (const [nom, T, k] of [['iPose', Float32Array, 4], ['iInfo', Float32Array, 4], ['iCoul', Uint32Array, 4], ...(seg ? [['iSegA', Uint32Array, 4], ['iSegB', Uint32Array, 4]] : [])]) { const a = new THREE.InstancedBufferAttribute(new T(n * k), k); a.setUsage(THREE.DynamicDrawUsage); if (T === Uint32Array) a.gpuType = THREE.IntType; g.setAttribute(nom, a); u[nom] = a; } g.userData.at = u; g.setAttribute('normal', new THREE.BufferAttribute(new Uint8Array(3), 3)); /* jamais lue : sans elle, three passe en facettes */ g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); }
  lot(mat) { const g = new THREE.InstancedBufferGeometry(); const mx = 5200 * 3; g.setAttribute('position', new THREE.BufferAttribute(new Uint8Array(mx), 1)); this.attributs(g, this.N.max, true); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; this.groupe.add(m); return m; }
  place(plein, fin = false) { // emplacement haute définition : corps et tête en couleur ; reliefs et cheveux deux fois plus petits (sauf l'emplacement « plein », celui du joueur) ; un maillage
    const t = this.N.taille, p = { av: -1, n: 0, dm: 1e9, dv: 1e9, vu: 0, pret: false, plein, tn: fin ? t : t >> 1, col: this.tableau(t, 2, true), nor: this.tableau(fin ? t : t >> 1, 3, false), maille: entiers(new Uint32Array(LM * 20 * 4), 20) };
    const u = { ...this.uPresCommun, uMaille: { value: p.maille }, uCouleur: { value: p.col }, uNormale: { value: p.nor } }; p.mat = this.ctx.mat.prepare(habille(new THREE.MeshStandardMaterial({ name: 'gens-pres', side: THREE.DoubleSide, roughness: 1, metalness: 0 }), u, true, this.serre.ok));
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Uint8Array(26000), 1)); this.attributs(g, 8, false); p.mesh = new THREE.Mesh(g, p.mat); p.mesh.frustumCulled = false; p.mesh.receiveShadow = true; p.mesh.visible = false; this.groupe.add(p.mesh); return p;
  }
  /** Demande le modèle fin d'un avatar ; renvoie une promesse tenue quand il est affichable. */
  demande(av, garde = false, d2 = Infinity) {
    const e = this.etatAv[av]; if (e.place) { e.place.vu = this.im; if (garde) e.place.garde = true; return e.charge; } if (e.charge) return e.charge; if (e.rate > this.im) return null;
    const S = this.places, vieux = (q) => !q.garde && q.pret && q.vu < this.im - 20; let p = garde && (S[0].av < 0 || vieux(S[0])) ? S[0] : null; if (!p) for (const q of S) if (!q.plein && (q.av < 0 || (vieux(q) && (!p || q.vu < p.vu)))) { p = q; if (q.av < 0) break; } if (!p && d2 < Infinity) { let pire = d2 * 1.6 + 1; for (const q of S) if (!q.plein && !q.garde && q.pret && q.dv > pire) { pire = q.dv; p = q; } } /* tout est pris : le modèle montré le plus loin cède sa place à qui est nettement plus près */ if (!p) return null; // le premier emplacement, plus fin, reste au joueur
    if (p.av >= 0) { this.etatAv[p.av].place = null; this.etatAv[p.av].charge = null; } p.av = av; p.pret = false; p.vu = this.im; p.garde = garde; e.place = p; p.mesh.visible = false;
    e.charge = (async () => { const id = this.info.avatars[av].id, pq = await chargePaquet(this.ctx.base + 'assets/gens/pres_' + this.info.avatars[av].pres + '.pk'); const j = await pq.json(id + '.json'), v = colonnes(await pq.bin(id + '.v'), 0, j.v, 8); p.maille.image.data.set(v); p.maille.needsUpdate = true;
      p.mesh.geometry.setIndex(new THREE.BufferAttribute(indices(await pq.bin(id + '.i'), 0, j.t * 3), 1)); p.seg = j.seg; await this.couches(p.col, [[id + '.corps', 0], [id + '.tete', 1]], this.N.taille, pq); await this.couches(p.nor, [[id + '.corps_n', 0], [id + '.tete_n', 1], [id + '.cheveux', 2]], p.tn, pq); p.pret = true; p.mesh.visible = true; return true; })().catch(() => { p.av = -1; p.pret = false; e.place = e.charge = null; e.rate = this.im + 240; return false; }); return e.charge; // réseau coupé : on garde le modèle moyen et on réessaie plus tard
  }
  /** pendant le chargement : quelques modèles fins d'avance (autant de femmes que d'hommes), pour les premiers passants croisés */
  precharge(n = 5) { if (this.N.logis || this.N.places < 6) return; const L = this.info.avatars.map((a, i) => ({ a, i })).filter(({ a }) => !a.role), H = ['h', 'f'].map((t) => L.filter(({ a }) => this.anims.sq[a.sexe].type === t)); this.avance = []; for (let k = 0; k < n; k++) { const l = H[(k + 1) & 1], q = l[(k * 3 + 1) % l.length]; if (q && !this.avance.includes(q.i)) { this.avance.push(q.i); this.demande(q.i); } } }
  /** Sur téléphone, les pages lointaines d'un modèle n'arrivent qu'à sa première apparition. Rend le modèle à montrer (un proche parent si tout est pris). */
  loge(av) {
    if (this.rang[av] >= 0) return av; const H = this.habite, pris = new Set(this.liste.map((f) => f.av)); let k = -1, m = Infinity; for (let i = 0; i < H.length; i++) { if (H[i] < 0) { k = i; break; } if (!pris.has(H[i]) && this.vuLoin[i] < m) { m = this.vuLoin[i]; k = i; } }
    if (k < 0) { const A = this.info.avatars, a = A[av]; let b = H[0], n = -1; for (const i of H) { const q = (A[i].sexe === a.sexe ? 2 : 0) + (A[i].role === a.role ? 1 : 0); if (q > n) { n = q; b = i; } } return b; }
    if (H[k] >= 0) { this.rang[H[k]] = -1; this.pretLoin[H[k]] = 0; } H[k] = av; this.rang[av] = k; this.vuLoin[k] = this.im; const id = this.info.avatars[av].id; this.enVol = (this.enVol || Promise.resolve()).then(() => this.couches(this.couleurs, [[id + '.corps', k * 2], [id + '.tete', k * 2 + 1]], this.N.loin, this.pq)).then(() => { if (this.habite[k] === av) this.pretLoin[av] = 1; }).catch(() => {}); return av;
  }
  /** Mémoire vidéo prise par les personnes, en Mo. */
  memoire() { const t = (x) => x.image.width * x.image.height * (x.image.depth || 1) * (x.isCompressedArrayTexture ? 4 / 3 : x.isDataArrayTexture ? 4 * 4 / 3 : 16) / 1048576; let n = t(this.couleurs) + t(this.commun) + t(this.communN) + t(this.tLoin) + t(this.tPoses); for (const p of this.places) n += t(p.col) + t(p.nor) + t(p.maille); return Math.round(n); }
  cree(o) { if (!this.libres.length) return null; const av = this.loge(typeof o.avatar === 'string' ? this.info.avatars.findIndex((a) => a.id === o.avatar) : o.avatar); const f = new Figure(this, this.libres.pop(), av, o); this.poses[f.ligne * LP * 4 + 679] = this.poses[f.ligne * LP * 4 + 683] = 0; this.liste.push(f); return f; }
  retire(f) { const i = this.liste.indexOf(f); if (i < 0) return; this.liste[i] = this.liste[this.liste.length - 1]; this.liste.pop(); this.libres.push(f.ligne); }
  met(m, f, k, seg) { // inscrit une personne dans un lot
    const a = m.geometry.userData.at, i = k * 4, P = a.iPose.array, I = a.iInfo.array; if (seg) { P[i] = f.tx; P[i + 1] = f.ty; P[i + 2] = f.tz; P[i + 3] = f.tc; } else { P[i] = f.x; P[i + 1] = f.y; P[i + 2] = f.z; P[i + 3] = f.cap; } I[i] = f.ligne; I[i + 1] = this.nCommun; I[i + 2] = this.rang[f.av] * 2; I[i + 3] = seg ? (seg === 1 ? 0.013 : 0.022) : f.sansTete ? f.seg | 32768 : f.seg; a.iCoul.array.set(f.coul, i);
    if (seg) { const S = this.segs[f.av][seg - 1], A = a.iSegA.array, B = a.iSegB.array; let n = 0, t = 0; for (let s = 0; s < SEG && n < 8; s++) if ((f.seg >> s) & 1 && S[s] >>> 20) { if (n < 4) A[i + n] = S[s]; else B[i + n - 4] = S[s]; n++; t += S[s] >>> 20; } for (; n < 8; n++) if (n < 4) A[i + n] = 0; else B[i + n - 4] = 0; return t; } return 0;
  }
  finit(m, n, t) { const g = m.geometry; m.userData.n = n; g.instanceCount = n; if (t !== undefined) g.setDrawRange(0, t * 3); if (n) for (const a of Object.values(g.userData.at)) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } }
  /** Chaque image : niveaux de détail, poses, listes d'instances. */
  maj(dt, camera) {
    const t0 = performance.now(), { N, liste } = this; this.im++; if (this.im > 3) this.enJeu = true; { const q = this.passe; if (q) { this.passe = null; q(); } } const e = camera.matrixWorld.elements, cx = e[12], cy = e[13], cz = e[14]; camera.updateMatrixWorld(); this.fr.setFromProjectionMatrix(this.m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const zoom = Math.max(1, 1 / Math.tan((camera.fov || 55) * Math.PI / 360) / 1.92), z2 = 1 / (zoom * zoom); let np = 0, nm = 0, nl = 0, tm = 0, tl = 0, o1 = 0, o2 = 0, t1 = 0, t2 = 0, poses = 0; const cand = this._c || (this._c = []); cand.length = 0; for (const p of this.places) { p.dv = p.n ? p.dm : 1e9; p.n = 0; }
    const K = this.ctx.jeu?.M?.facades?.cache;
    if (this.im % 30 === 0) { for (const p of this.places) p.garde = false; for (const f of liste) { this.vuLoin[this.rang[f.av]] = this.im; if (f.force) { const p = this.etatAv[f.av].place; if (p) p.garde = true; } } }
    for (const f of liste) { const dx = f.x - cx, dy = f.y + 1 - cy, dz = f.z - cz; f.r2 = dx * dx + dy * dy + dz * dz; f.d2 = f.force ? 0 : f.r2 * z2; this.sph.center.set(f.x, f.y + 0.95, f.z); this.sph.radius = 1.35; f.vu = f.visible && this.pretLoin[f.av] > 0 && (f.joueur || dx * dx + dz * dz > 0.72 || Math.abs(dy) > 1.6) && this.fr.intersectsSphere(this.sph); if (K && f.vu && f.r2 > 144 && K(f.x - 1.1, f.z - 1.1, f.x + 1.1, f.z + 1.1, f.y + 2.3)) f.vu = false; /* derrière les murs de la rue */ f.pr = false; if (f.vu && f.d2 < N.dPres * N.dPres * (f.niv === 0 ? 1.25 : 1)) cand.push(f); }
    for (const f of cand) f.dp = f.actif ? f.d2 * 0.35 : f.d2; /* les acteurs d'une scène passent avant la foule */ cand.sort((a, b) => a.dp - b.dp); for (let i = 0; i < cand.length && np < N.pres + 1; i++) { const f = cand[i], s = this.etatAv[f.av]; if (s.place || f.force || this.im >= (this.tDem || 0)) { if (!s.place) this.tDem = this.im + 5; this.demande(f.av, f.force, f.dp); } /* un modèle fin à la fois : l'arrivée dans une rue ne fige pas */ if (s.place?.pret && s.place.n < 8) { f.pr = true; f.niv = 0; np++; s.place.vu = this.im; if (!s.place.n) s.place.dm = f.dp; this.met(s.place.mesh, f, s.place.n++, 0); } }
    for (const p of this.places) { if (p.pret) this.finit(p.mesh, p.n); p.mesh.visible = p.pret && p.n > 0; }
    for (const f of liste) {
      if (!f.visible) continue; f.etat.avance(dt); const ombre = this.ombres && f.r2 < N.ombre * N.ombre && (f.vu || f.r2 < 900); if (!f.vu && !ombre) { if (f.actif && f.r2 < 16900 && (this.im + f.ligne) % 3 === 0 && !f.statique) { this.calcule(f, 22); poses++; } continue; } // acteurs hors champ : pose tenue à jour pour les tirs
      const pas = this.pas(f, dt), vif = pas <= 1 || (this.im + f.ligne) % pas === 0; if (vif || f.tx !== f.tx) { f.tx = f.x; f.ty = f.y; f.tz = f.z; f.tc = f.cap; } /* la silhouette n'avance qu'avec sa pose */
      if (!f.pr) { f.niv = f.d2 < N.dMoyen * N.dMoyen && !this.essaiLoin ? 1 : f.d2 < N.dLoin * N.dLoin ? 2 : 3; if (f.vu) { if (f.niv === 1) tm = Math.max(tm, this.met(this.moyen, f, nm++, 1)); else if (f.niv === 2) tl = Math.max(tl, this.met(this.loin, f, nl++, 2)); } }
      if (f.niv === 3) { if (f.actif && f.r2 < 16900 && (this.im + f.ligne) % 3 === 0 && !f.statique) { this.calcule(f, 22); poses++; } continue; } /* trop loin pour être dessiné, mais ses os servent aux tirs */ if (ombre) { if (f.r2 < 49 && o1 < 14) t1 = Math.max(t1, this.met(this.ombres[0], f, o1++, 1)); else t2 = Math.max(t2, this.met(this.ombres[1], f, o2++, 2)); }
      // cadence de la pose : chaque image de près, une sur deux puis une sur quatre plus loin
      if (!vif) continue; if (f.statique) { if (f.figee > (f.pr ? 1 : 0)) continue; f.figee = f.pr ? 2 : 1; } else f.figee = 0; if (f.pr && !f.statique && !f.mort) this.visage(f, dt); this.calcule(f, f.pr ? 56 : 22); f.neuf = false; poses++;
    }
    this.finit(this.moyen, nm, tm); this.finit(this.loin, nl, tl); if (this.ombres) { this.finit(this.ombres[0], o1, t1); this.finit(this.ombres[1], o2, t2); for (const m of this.ombres) { m.geometry.instanceCount = 0; m.visible = m.userData.n > 0; } } this.moyen.visible = nm > 0; this.loin.visible = nl > 0;
    if (poses) this.tPoses.needsUpdate = true; const s = this.stats; s.pres = np; s.moyen = nm; s.loin = nl; s.poses = poses; s.ms += (performance.now() - t0 - s.ms) * 0.1;
  }
  /** De combien d'images en images la pose est refaite : chaque image de près, puis une sur deux, trois, cinq ; moins espacé quand le jeu tourne lentement. */
  pas(f, dt) { if (f.neuf || f.force || f.joueur || f.pr || f.r2 < Math.min(169, this.N.fin * this.N.fin)) return 1; const n = f.vu ? (f.r2 < this.N.fin * this.N.fin ? 2 : f.r2 < 3600 ? 3 : 5) : 5; return dt > 0.03 ? Math.max(1, Math.round(n * 0.55)) : n; }
  /** Calcule tout de suite la pose d'une personne (nb : 22 os de loin, 56 de près). */
  calcule(f, nb = 56) { const o = f.ligne * LP * 4; f.etat.pose(this.poses, o, nb > 22, f.ech); this.poses[o + 672] = f.sourire || 0; this.poses[o + 673] = f.sourcils || 0; this.poses[o + 674] = f.sq.haut; const T = f.plaies; if (T || f.aPlaies) { f.aPlaies = !!T; for (let k = 0; k < 2; k++) { const w = T?.[k], b = o + 676 + k * 4; if (!w) { this.poses[b + 3] = 0; continue; } const a = (performance.now() - w.t) / 1000, r = w.r * (0.35 + 0.65 * Math.min(1, a / 2.6)) * (w.part ? Math.max(0, 1 - Math.max(0, a - 25) / 35) : 1); this.poses[b] = w.x; this.poses[b + 1] = w.y; this.poses[b + 2] = w.z; this.poses[b + 3] = r; } } }
  /** allume ou éteint les taches de sang (recompile les matières des personnes) */
  taches(oui = true) { PLAIES.oui = oui; for (const m of [this.matLoin, ...this.places.map((p) => p.mat)]) m.needsUpdate = true; }
  /** Une balle ou une lame a touché l'os b au point (x, y, z) du monde : la tache suit le vêtement (point ramené à la pose de repos). r en mètres ; part : s'efface avec le temps (joueur). */
  tache(f, b, x, y, z, r = 0.055, part = false) {
    if (f.seg & 8 || f.inf.couvert) r += 0.022; // le manteau est à deux ou trois centimètres du corps
    const P = this.poses, o = f.ligne * LP * 4 + b * 12, s = Math.sin(f.cap), c = Math.cos(f.cap), dx = x - f.x, dz = z - f.z, X = dx * c - dz * s - P[o + 3], Y = y - f.y - P[o + 7], Z = dx * s + dz * c - P[o + 11], e2 = P[o] * P[o] + P[o + 1] * P[o + 1] + P[o + 2] * P[o + 2]; if (!(e2 > 0.2)) return;
    const w = { x: (P[o] * X + P[o + 4] * Y + P[o + 8] * Z) / e2, y: (P[o + 1] * X + P[o + 5] * Y + P[o + 9] * Z) / e2, z: (P[o + 2] * X + P[o + 6] * Y + P[o + 10] * Z) / e2, r, t: performance.now(), part }; const T = f.plaies || (f.plaies = []); if (T.length > 1) T.shift(); T.push(w); f.figee = 0;
  }
  visage(f, dt) { // clignement, regard vivant, bouche quand on parle
    const e = f.etat; f.tCligne -= dt; if (f.tCligne < 0) f.tCligne = 1.6 + Math.random() * 4.2; const c = f.tCligne; e.cligne = c < 0.16 ? f.inf.paupiere * Math.sin(Math.PI * c / 0.16) : f.inf.paupiere * 0.10; f.tOeil = (f.tOeil ?? 0) - dt; if (f.tOeil < 0) { f.tOeil = 0.7 + Math.random() * 2.2; f.ox = (Math.random() - 0.5) * 0.30; f.oy = (Math.random() - 0.4) * 0.12; } const k = Math.min(1, dt * 22); e.oeilX += ((f.ox || 0) + (e.regardX || 0) - e.oeilX) * k; e.oeilY += ((f.oy || 0) + (e.regardY || 0) - e.oeilY) * k;
    // expression : légère et changeante au repos, plus marquée quand on parle, rit ou proteste
    f.tMine = (f.tMine ?? 0) - dt; if (f.tMine < 0) { const n = e.nom || '', col = n === 'proteste' || n === 'fache', gai = n === 'rit' || n === 'applaudit' || n === 'salue'; f.tMine = 0.8 + Math.random() * 2.6; f.ms = col ? -0.35 : gai ? 0.85 : f.parle ? Math.random() * 0.7 : Math.random() < 0.35 ? 0.15 + Math.random() * 0.35 : Math.random() * 0.12 - 0.04; f.mb = col ? -0.5 : f.parle ? Math.random() * 0.4 - 0.1 : Math.random() < 0.2 ? 0.22 : Math.random() * 0.12 - 0.12; } const km = Math.min(1, dt * 5); f.sourire = (f.sourire || 0) + ((f.ms || 0) - (f.sourire || 0)) * km; f.sourcils = (f.sourcils || 0) + ((f.mb || 0) - (f.sourcils || 0)) * km;
    f.tp = (f.tp || 0) + dt; const L = f.levres, b = L ? L[0] * 0.15 : f.parle ? Math.max(0, Math.sin(f.tp * 17) * 0.5 + Math.sin(f.tp * 11.3) * 0.5) * 0.13 : 0; e.bouche += (b - e.bouche) * Math.min(1, dt * (L ? 36 : 18)); if (L) f.sourire += ((f.ms || 0) * 0.5 - L[1] * 0.38 - f.sourire) * Math.min(1, dt * 16); /* voix enregistrée : bouche arrondie (o, ou) ou étirée (i, é) */
  }
  dispose() { this.ctx.scene.remove(this.groupe); for (const t of [this.tPoses, this.tLoin, this.couleurs, this.commun, this.communN]) t?.dispose(); for (const p of this.places || []) { p.col.dispose(); p.nor.dispose(); p.maille.dispose(); p.mat.dispose(); p.mesh.geometry.dispose(); } this.serre.dispose(); }
}
