// Arbres de toute la ville, secteur par secteur : public/ville/sol/v_I_J.pk (tools/sol/arbres_secteur.py). Essence, hauteur et couronne réelles (inventaire de la Métropole, laser 2023).
// Trois niveaux : modèle complet, modèle allégé, silhouette cuite ; passage de l'un à l'autre en fondu tramé, sans saut. Feuillage traversé par le soleil, vent, saison.
// Modèles : public/assets/rues/arbres2.pk (tools/sol/arbres2.py). Au loin : silhouettes de toute la ville par blocs de 2 048 m (vl_A_B.pk).
import * as THREE from 'three';
import { chargePaquet } from '../core/paquet.js';
import { TX0, TZ0, COTE_SECTEUR as CS } from '../core/const.js';
const NIV = { haute: { r0: 30, r1: 135, n0: 44, nm: 640, loin: 5200 }, moyenne: { r0: 13, r1: 85, n0: 16, nm: 300, loin: 2600 }, legere: { r0: 0, r1: 42, n0: 0, nm: 110, loin: 900 } }, NH = { haute: 1500, moyenne: 600, legere: 220 }, CASE = 32, RS = 470, CB = 2048, PERSISTE = new Set(['cedre', 'pin', 'cypres', 'magnolia']);
const VERS = { ginkgo: ['colonne_1', 'tilleul_2'] };
export async function creerVille(ctx) {
  const { scene, niveau, mat, monde } = ctx, base = ctx.base || '', Q = NIV[niveau] || NIV.haute, flux = ctx.flux || null, a0 = (c, I, J) => (ctx.index ? ctx.index.a(c, I, J) : c === 'sol/v');
  const pkM = await chargePaquet(base + 'assets/rues/arbres2.pk', flux), meta = await pkM.json('meta'), noms = Object.keys(meta.modeles), M = noms.map((n) => ({ nom: n, ...meta.modeles[n] })), FAM = meta.familles;
  const texture = async (u, srgb, rep) => { const im = await createImageBitmap(await (await fetch(base + 'assets/rues/' + u)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new THREE.Texture(im); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };
  const [tF, tE, tEn, tI, tIn] = await Promise.all([texture('feuilles2.webp', true), texture('ecorces2.webp', true, true), texture('ecorces2_n.webp', false, true), texture('imposteurs2.webp', true), texture('imposteurs2_n.webp', false)]), dispo = [tF, tE, tEn, tI, tIn];
  const G = new THREE.Group(); G.name = 'vegetation'; scene.add(G);
  const uT = { value: 0 }, uV = { value: 1 }, uR = { value: new THREE.Vector2(Q.r0, Q.r1) }, uSa = { value: 0 }, uO = { value: new THREE.Vector3(1e9, 0, 1e9) };
  // ---------- modèles choisis pour chaque famille ----------
  const parFam = FAM.map((f) => { const l = M.map((m, i) => (m.fam === f || VERS[f]?.includes(m.nom) ? i : -1)).filter((i) => i >= 0); return l.length ? l : [noms.indexOf('erable_1')]; });
  const choisit = (f, h, r, u) => { const l = parFam[f] || parFam[3]; let b = l[0], bd = 1e9; for (const i of l) { const m = M[i], d = Math.abs(Math.log((r / h) / (m.r / m.h))) + 0.25 * Math.abs(Math.log(h / m.h)) + 0.18 * ((u * 7 + i * 3.7) % 1); if (d < bd) { bd = d; b = i; } } return b; };
  // ---------- matières ----------
  const LUEUR = /* glsl */`
    reflectedLight.indirectSpecular *= .22; reflectedLight.directSpecular *= .35; // une feuille ne renvoie pas le ciel comme une vitre
    #if NUM_DIR_LIGHTS > 0
    { vec3 vw = normalize( vLyM - cameraPosition ); float dos = pow( clamp( dot( vw, lySoleilDir ), 0., 1. ), 4. ), env = clamp( .5 - .5 * dot( normalize( vNormal * mat3( viewMatrix ) ), lySoleilDir ), 0., 1. ); // le soleil traverse les feuilles
      reflectedLight.directDiffuse += directionalLights[ 0 ].color * lyJour * diffuseColor.rgb * vec3( 1.25, 1.35, .38 ) * ( .10 * env + .42 * dos ); }
    #endif`;
  const TETE = '#include <common>\nuniform float uVentT, uVentF, uSaison; uniform vec2 uRayons; attribute float aNiv; flat varying float vSais; varying vec2 vFondu; flat varying float vProche;';
  const vent = (m, feuille, cle) => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uVentT: uT, uVentF: uV, uRayons: uR, uSaison: uSa });
      s.vertexShader = s.vertexShader.replace('#include <common>', TETE).replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 lieu = vec3(0.0); float ech = 1.0;
        #ifdef USE_BATCHING
          lieu = batchingMatrix[3].xyz; ech = length(batchingMatrix[1].xyz);
        #endif
        float ph = lieu.x * 0.13 + lieu.z * 0.17, hh = max(position.y - 2.0, 0.0) * 0.06; hh *= hh;
        transformed.xz += uVentF * hh * vec2(sin(uVentT * 0.9 + ph) + 0.5 * sin(uVentT * 2.1 + ph * 3.0), 0.6 * cos(uVentT * 0.7 + ph * 1.3)) * 0.16;
        ${feuille ? 'vec3 q = position * 1.7 + lieu; transformed += uVentF * 0.035 * vec3(sin(uVentT * 3.1 + q.x + q.y), sin(uVentT * 3.7 + q.z), cos(uVentT * 2.9 + q.y + q.z));' : ''}
        vProche = 99.0;
        #ifdef USE_BATCHING
          /* une feuille trop près de la caméra disparaît entière (chaque triangle a sa distance), jamais en trame de points */
          if (distance(lieu, cameraPosition) < 40.0) vProche = distance((modelMatrix * batchingMatrix * vec4(transformed, 1.0)).xyz, cameraPosition) - 1.3 * fract(sin(dot(position.xz, vec2(12.9898, 78.233))) * 43758.5453);
        #endif
        float d = distance(lieu.xz, cameraPosition.xz), f0 = 1.0 - smoothstep(uRayons.x - 5.0, uRayons.x + 1.0, d), ry = aNiv > 3.5 ? uRayons.y * 1.8 : uRayons.y, f1 = 1.0 - smoothstep(ry - 12.0, ry, d); float n = mod(aNiv, 2.0); vFondu = n < 0.5 ? vec2(0.0, f0) : vec2(f0, f1);
        vSais = aNiv > 1.5 ? 0.0 : clamp(uSaison * 1.6 - 0.6 * fract(sin(dot(lieu.xz, vec2(12.9898, 78.233))) * 43758.5453), 0.0, 1.0); }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nflat varying float vSais; varying vec2 vFondu; flat varying float vProche;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n{ float g = lyIgn(gl_FragCoord.xy); if (g < vFondu.x || g >= vFondu.y) discard; ' + (feuille ? 'if (vProche < 2.4) discard; ' : '') + '}');
      if (feuille) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;').replace('#include <color_fragment>', '#include <color_fragment>\n{ float l = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)); diffuseColor.rgb = mix(diffuseColor.rgb, l * vec3(2.6, 1.55, 0.35), vSais); }').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + LUEUR);
    };
    m.customProgramCacheKey = () => cle; return mat.prepare(m, feuille ? { traverse: true } : {});
  };
  const mBois = vent(new THREE.MeshStandardMaterial({ name: 'ecorce', map: tE, normalMap: tEn, normalScale: new THREE.Vector2(1.5, 1.5), vertexColors: true, roughness: 0.92 }), false, 'veg4-bois');
  const mFeu = vent(new THREE.MeshStandardMaterial({ name: 'feuilles', map: tF, color: new THREE.Color(1.05, 1.02, 1.25), vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.92, envMapIntensity: 0.6 }), true, 'veg6-feuilles');
  // ---------- géométries, rangées dans deux lots (un appel de dessin chacun) ----------
  const lots = [mBois, mFeu].map((m) => ({ m, nv: 0, ni: 0 })), geos = [];
  /* feuilles dans un ordre tiré au sort : en dessiner le premier tiers éclaircit tout l'arbre également (ombres lointaines) */
  const melange = (I) => { let g = 7; for (let i = Math.floor(I.length / 6) - 1; i > 0; i--) { g = (g * 48271) % 2147483647; const j = (g % (i + 1)) * 6, k = i * 6; for (let c = 0; c < 6; c++) { const t = I[k + c]; I[k + c] = I[j + c]; I[j + c] = t; } } return I; };
  for (let i = 0; i < M.length; i++) for (let k = Q.n0 ? 0 : 1; k < 2; k++) for (let p = 0; p < 2; p++) {
    const [nv, ni] = M[i].niv[k][p], b = await pkM.bin(`${M[i].nom}_${k}_${p ? 'f' : 'b'}`), q = new Int16Array(b, 0, nv * 4), s = new Int8Array(b, nv * 8, nv * 4), o = new Uint8Array(b, nv * 8, nv * 4), t = new Uint16Array(b, nv * 12, nv * 2), I = new Uint16Array(b, nv * 16, ni), X = new Float32Array(nv * 3), N = new Int8Array(nv * 3), C = new Uint8Array(nv * 3), U = new Float32Array(nv * 2), L = new Float32Array(nv).fill(k + (PERSISTE.has(M[i].fam) ? 2 : 0));
    for (let v = 0; v < nv; v++) { for (let c = 0; c < 3; c++) { X[v * 3 + c] = q[v * 4 + c] / 1000; N[v * 3 + c] = s[v * 4 + c]; C[v * 3 + c] = p ? 89 + 0.65 * Math.min(255, o[v * 4 + 3] * 1.21) : Math.min(255, o[v * 4 + 3] * 1.21); } U[v * 2] = t[v * 2] / 65535; U[v * 2 + 1] = p ? t[v * 2 + 1] / 65535 : t[v * 2 + 1] / 2048; }
    if (!p) for (let c = 0; c < ni; c += 3) { const T = [I[c], I[c + 1], I[c + 2]], m = Math.max(...T.map((v) => U[v * 2 + 1])); for (const v of T) if (m - U[v * 2 + 1] > 16) U[v * 2 + 1] += 32; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(X, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('aNiv', new THREE.BufferAttribute(L, 1)); g.setIndex(new THREE.BufferAttribute(p ? melange(I.slice()) : I.slice(), 1)); geos.push([i, k, p, g]); lots[p].nv += nv; lots[p].ni += ni;
  }
  // haies et massifs : tronçons de 1,3 m, trois tailles, de près (serré) et de loin (grandes touffes) ; posés en exemplaires dans le lot des feuilles : aucun appel de dessin de plus
  const HAIE = [[0.9, 0.9, 16, 6], [1.6, 1.7, 30, 9], [2.5, 2.1, 42, 12]], geoH = []; { let g = 11; const al = () => ((g = (g * 48271) % 2147483647) / 2147483647);
    HAIE.forEach(([h, l, n0, n1], c) => { for (let k = Q.n0 ? 0 : 1; k < 2; k++) { const n = k ? n1 : n0, X = new Float32Array(n * 12), N = new Int8Array(n * 12), C = new Uint8Array(n * 12), U = new Float32Array(n * 8), I = new Uint16Array(n * 6); for (let j = 0; j < n; j++) { const f = ((j + al()) / n - 0.5) * 1.3, w = (al() - 0.5) * l * 0.92, y = al() ** 0.8 * h, a = al() * 6.28, t = (k ? 0.95 : 0.5) + 0.26 * al() + 0.08 * h, ux = Math.cos(a) * t * 0.5, uz = Math.sin(a) * t * 0.5, vx = (al() - 0.5) * 0.3, vz = (al() - 0.5) * 0.3, yb = Math.max(0, Math.min(y, h * 1.04) - t * 0.6), e = 6 + (al() < 0.5 ? 0 : 1), u0 = (e % 4) / 4 + 0.003, v0 = (Math.floor(e / 4) + 1) / 4 - 0.003, o = 89 + 0.65 * Math.min(255, 255 * 0.86 * (0.4 + (0.6 * y) / h)), sg = Math.sign(w) || 1, m = 1 / Math.hypot(0.6, 0.75);
      X.set([f - ux, yb, w - uz, f + ux, yb, w + uz, f + ux + vx, yb + t * 0.8, w + uz + vz, f - ux + vx, yb + t * 0.8, w - uz + vz], j * 12); for (let v = 0; v < 4; v++) { N.set([0, 127 * 0.75 * m, 127 * 0.6 * m * sg], (j * 4 + v) * 3); C.fill(o, (j * 4 + v) * 3, (j * 4 + v) * 3 + 3); } U.set([u0, v0, u0 + 0.244, v0, u0 + 0.244, v0 - 0.244, u0, v0 - 0.244], j * 8); I.set([0, 1, 2, 0, 2, 3].map((v) => j * 4 + v), j * 6); }
      const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(X, 3)); b.setAttribute('normal', new THREE.BufferAttribute(N, 3, true)); b.setAttribute('color', new THREE.BufferAttribute(C, 3, true)); b.setAttribute('uv', new THREE.BufferAttribute(U, 2)); b.setAttribute('aNiv', new THREE.BufferAttribute(new Float32Array(n * 4).fill(4 + k), 1)); b.setIndex(new THREE.BufferAttribute(I, 1)); geoH.push([c, k, b]); lots[1].nv += n * 4; lots[1].ni += n * 6; } }); }
  const NMAX = Q.nm + Q.n0 + 60, NHMAX = NH[niveau] || NH.haute, idH = [[], [], []]; for (const l of lots) { l.b = new THREE.BatchedMesh(NMAX + (l === lots[1] ? NHMAX + 40 : 0), l.nv, l.ni, l.m); l.b.castShadow = niveau !== 'legere'; l.b.receiveShadow = true; l.b.frustumCulled = false; l.b.sortObjects = false; l.id = new Map(); l.libres = []; G.add(l.b); } for (const [i, k, p, g] of geos) lots[p].id.set(i * 2 + k, lots[p].b.addGeometry(g)); for (const [c, k, g] of geoH) idH[c][k] = lots[1].b.addGeometry(g);
  { const b = lots[1].b, passe = b.onBeforeShadow; b.onBeforeShadow = function (r, o, cam, ombre, g, m, gr) { passe.call(this, r, o, cam, ombre, g, m, gr); const l = ombre.right || 0, part = l > 60 ? 0.3 : l > 25 ? 0.4 : l > 12 ? 0.7 : 1; if (part < 1) { const c = this._multiDrawCounts; for (let i = 0; i < this._multiDrawCount; i++) c[i] = Math.max(6, Math.floor((c[i] * part) / 6) * 6); } }; }
  // ---------- silhouettes ----------
  const CO = meta.col, LI = meta.lig, uLa = { value: null }, laD = new Uint8Array(64 * 64), laT = (uLa.value = new THREE.DataTexture(laD, 64, 64, THREE.RedFormat)); laT.needsUpdate = true;
  const mI = new THREE.MeshStandardMaterial({ name: 'arbres_lointains', map: tI, color: new THREE.Color(1.75, 1.75, 2.3), alphaTest: 0.4, roughness: 0.85, side: THREE.DoubleSide });
  mI.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uNorm: { value: tIn }, uRayons: uR, uLa, uSaison: uSa });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLieu, aTaille; uniform vec2 uRayons; uniform sampler2D uLa; uniform float uSaison; varying vec3 vD, vH, vF; varying vec2 vIu; varying float vTo; flat varying float vSais; varying vec2 vFondu;')
      .replace('#include <begin_vertex>', `
        vec3 base = aLieu.xyz + modelMatrix[3].xyz, cam = cameraPosition - (base + vec3(0.0, aTaille.y * 0.5, 0.0)); vF = normalize(cam); float an = atan(vF.x, vF.z) + aLieu.w, vue = floor(mod(an / 1.5707963 + 4.0, 4.0)), rg = mod(aTaille.z, 64.0), k = rg * 4.0 + vue;
        vD = normalize(vec3(vF.z, 0.0, -vF.x)); vH = normalize(vec3(0.0, 1.0, 0.0) - vF * vF.y * 0.8); vTo = aTaille.w; float d = distance(base.xz, cameraPosition.xz), la = 0.0;
        #ifdef LOIN
          ivec2 t = ivec2(floor((base.xz - vec2(${TX0.toFixed(1)}, ${TZ0.toFixed(1)})) / 512.0)) + 32; la = texelFetch(uLa, clamp(t, ivec2(0), ivec2(63)), 0).r; vFondu = vec2(0.0, 1.0);
        #else
          vFondu = vec2(1.0 - smoothstep(uRayons.y - 12.0, uRayons.y, d), 1.0); la = d < uRayons.y - 14.0 ? 1.0 : 0.0;
        #endif
        vSais = aTaille.z > 63.5 ? 0.0 : clamp(uSaison * 1.6 - 0.6 * fract(sin(dot(base.xz, vec2(12.9898, 78.233))) * 43758.5453), 0.0, 1.0);
        vec3 transformed = aLieu.xyz + (vD * position.x * aTaille.x + vH * position.y * aTaille.y) * (la > 0.5 ? 0.0 : 1.0); vIu = (vec2(mod(k, ${CO}.0), floor(k / ${CO}.0)) + uv) / vec2(${CO}.0, ${LI}.0);`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vD, vH, vF; varying vec2 vIu; varying float vTo; flat varying float vSais; varying vec2 vFondu; uniform sampler2D uNorm;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (lyIgn(gl_FragCoord.xy) < vFondu.x) discard;').replace('#include <map_fragment>', 'diffuseColor = texture2D(map, vIu); diffuseColor.rgb *= vTo; { float l = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)); diffuseColor.rgb = mix(diffuseColor.rgb, l * vec3(2.6, 1.55, 0.35), vSais); }')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 nT = texture2D(uNorm, vIu).xyz * 2.0 - 1.0; vec3 normal = normalize((viewMatrix * vec4(vD * nT.x + vH * nT.y + vF * nT.z, 0.0)).xyz); vec3 nonPerturbedNormal = normal;');
  };
  mI.customProgramCacheKey = () => 'veg2-loin' + (mI.defines?.LOIN ? 'L' : ''); const mL = mI.clone(); mL.onBeforeCompile = mI.onBeforeCompile; mL.defines = { ...mL.defines, LOIN: 1 }; mL.customProgramCacheKey = () => 'veg2-loinL'; mat.prepare(mI, { traverse: true }); mat.prepare(mL, { traverse: true });
  const QP = new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3), QN = new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3), QU = new THREE.Float32BufferAttribute([0, 0.985, 1, 0.985, 1, 0.004, 0, 0.004], 2), QI = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1);
  const panneaux = (A, B, n, m, bs) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', QP); g.setAttribute('normal', QN); g.setAttribute('uv', QU); g.setIndex(QI); g.setAttribute('aLieu', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aTaille', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n; g.boundingSphere = bs; const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.matrixAutoUpdate = false; o.name = 'arbres lointains'; G.add(o); return o; };
  // ---------- secteurs ----------
  const S = new Map(), cases = new Map(), B = new Map(), sol = (x, z) => (monde.solAt ? monde.solAt(x, z) + (monde.marche?.(x, z) ?? 0) : monde.hAt(x, z)), ton = (i) => 0.84 + 0.3 * (((i * 7919) % 101) / 101); let sale = false;
  const note = (I, J, v) => { const i = I + 32, j = J + 32; if (i >= 0 && j >= 0 && i < 64 && j < 64) { laD[j * 64 + i] = v; laT.needsUpdate = true; } };
  function secteur(I, J) {
    const k = I + '_' + J; let s = S.get(k); if (s) return s.pret; s = { I, J, n: 0, objets: [], pris: new Map(), prisH: new Map(), h: null, mort: false }; S.set(k, s); if (!a0('sol/v', I, J)) return (s.pret = Promise.resolve());
    s.pret = (async () => {
      const x0 = TX0 + I * CS, z0 = TZ0 + J * CS, [pk] = await Promise.all([chargePaquet(`${base}ville/sol/v_${k}.pk`, flux, { x: x0 + 256, z: z0 + 256, garde: false, priorite: flux && Math.abs(flux.x - x0 - 256) <= 256 && Math.abs(flux.z - z0 - 256) <= 256 ? 1 : 0 }), monde.relief?.prepare?.(x0 + 256, z0 + 256, 260)]); if (s.mort) return; const q = await pk.json('meta'), D = new Uint8Array(await pk.bin('inst')); if (s.mort) return; const n = (s.n = q.n), A = new Float32Array(n * 4), T = new Float32Array(n * 4); s.x = new Float32Array(n); s.y = new Float32Array(n); s.z = new Float32Array(n); s.m = new Uint8Array(n); s.sx = new Float32Array(n); s.sy = new Float32Array(n); s.cap = new Float32Array(n);
      const remplit = function* () { for (let i = 0; i < n; i++) { const o = i * 10, x = x0 + (D[o] | (D[o + 1] << 8)) / 100, z = z0 + (D[o + 2] | (D[o + 3] << 8)) / 100, h = Math.max(1.5, D[o + 5] / 5), r = Math.max(0.4, D[o + 6] / 10), m = choisit(D[o + 4], h, r, D[o + 8] / 255), E = M[m], sy = Math.min(1.9, Math.max(0.3, h / E.h)), sx = Math.min(sy * 1.42, Math.max(sy * 0.7, r / E.r)), y = sol(x, z) - 0.06; s.x[i] = x; s.y[i] = y; s.z[i] = z; s.m[i] = m; s.sx[i] = sx; s.sy[i] = sy; s.cap[i] = (D[o + 7] / 255) * 6.2832; A.set([x, y, z, s.cap[i]], i * 4); T.set([E.pan[0] * sx, E.pan[1] * sy, m + (PERSISTE.has(E.fam) ? 64 : 0), ton(i)], i * 4); const c = Math.floor(x / CASE) * 65536 + Math.floor(z / CASE); let l = cases.get(c); if (!l) cases.set(c, (l = [])); l.push(s, i); if ((i & 127) === 127) { yield; if (s.mort) { videC(s); return; } } } };
      if (flux?.tache) await flux.tache(remplit, { x: x0 + 256, z: z0 + 256, nom: 'arbres' }); else for (const _ of remplit()); if (s.mort) return;
      if (n) s.objets.push(panneaux(A, T, n, mI, new THREE.Sphere(new THREE.Vector3(x0 + 256, (Math.min(...s.y) + Math.max(...s.y)) / 2 + 8, z0 + 256), 420))); if (q.haies?.length) { if (flux?.tache) await flux.tache(() => haies(s, q.haies), { x: x0 + 256, z: z0 + 256, nom: 'haies' }); else for (const _ of haies(s, q.haies)); if (s.mort) { videH(s); return; } } note(I, J, 255); sale = true;
    })().catch((e) => { if (e.name !== 'AbortError') console.warn('[vegetation] secteur', k, e.message); }); return s.pret;
  }
  const casesH = new Map(); function* haies(s, L) {
    if (!L?.length) return; const T = []; let k = 0; for (const [h, l, p] of L) for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], Lo = Math.hypot(dx, dz); if (Lo < 0.2) continue; const m = Math.max(1, Math.round(Lo / 1.3)), c = h < 1.25 ? 0 : h < 2.05 ? 1 : 2, cap = Math.atan2(-dz, dx); for (let j = 0; j < m; j++) { const f = (j + 0.5) / m, x = p[i] + dx * f, z = p[i + 1] + dz * f; T.push(x, sol(x, z) - 0.05, z, cap + (j & 1 ? Math.PI : 0), Lo / m / 1.3, h / HAIE[c][0], l / HAIE[c][1], c); if ((++k & 63) === 63) { yield; if (s.mort) return; } } }
    s.h = new Float32Array(T); for (let i = 0; i < s.h.length / 8; i++) { const c = Math.floor(s.h[i * 8] / CASE) * 65536 + Math.floor(s.h[i * 8 + 2] / CASE); let l = casesH.get(c); if (!l) casesH.set(c, (l = [])); l.push(s, i); }
  }
  const prendH = (s, i, n) => { const o = i * 8, h = s.h, l = lots[1], u = ((i * 7919) % 101) / 101, w = ((i * 104729) % 89) / 89, g = idH[h[o + 7]][n]; q4.setFromAxisAngle(Y, h[o + 3]); m4.compose(v3.set(h[o], h[o + 1], h[o + 2]), q4, e3.set(h[o + 4], h[o + 5], h[o + 6])); let k; if (l.libres.length) { k = l.libres.pop(); l.b.setGeometryIdAt(k, g); l.b.setVisibleAt(k, true); } else k = l.b.addInstance(g); l.b.setMatrixAt(k, m4); l.b.setColorAt(k, co.setRGB(0.52 + 0.2 * w, 0.60 + 0.18 * u, 0.44 + 0.16 * w)); return k; }, lacheH = (k) => { lots[1].b.setVisibleAt(k, false); lots[1].libres.push(k); };
  const lache = (t) => { for (let p = 0; p < 2; p++) { lots[p].b.setVisibleAt(t.k[p], false); lots[p].libres.push(t.k[p]); } };
  const videH = (s) => { for (const k of s.prisH.values()) lacheH(k); s.prisH.clear(); if (s.h) for (const [c, l] of casesH) { for (let i = l.length - 2; i >= 0; i -= 2) if (l[i] === s) l.splice(i, 2); if (!l.length) casesH.delete(c); } s.h = null; };
  const videC = (s) => { for (const [c, l] of cases) { for (let i = l.length - 2; i >= 0; i -= 2) if (l[i] === s) l.splice(i, 2); if (!l.length) cases.delete(c); } };
  function oublie(k) { const s = S.get(k); if (!s) return; s.mort = true; S.delete(k); for (const t of s.pris.values()) lache(t); videH(s); for (const o of s.objets) { G.remove(o); o.geometry.dispose(); } if (s.n) videC(s); note(s.I, s.J, 0); }
  async function bloc(A, C) { const k = A + '_' + C, b = { mort: false }; B.set(k, b); try { const pk = await chargePaquet(`${base}ville/sol/vl_${k}.pk`, flux, { x: TX0 + A * CB + 1024, z: TZ0 + C * CB + 1024, garde: false, priorite: -1 }); if (b.mort) return; const q = await pk.json('meta'), P = new Uint16Array(await pk.bin('xz')), D = new Uint8Array(await pk.bin('div')), n = q.n, x0 = TX0 + A * CB, z0 = TZ0 + C * CB, L = new Float32Array(n * 4), T = new Float32Array(n * 4); let ya = 1e9, yb = -1e9;
      const remplit = function* () { for (let i = 0; i < n; i++) { const x = x0 + P[i * 2] / 32, z = z0 + P[i * 2 + 1] / 32, h = D[i * 3 + 1] / 5, r = Math.max(0.4, D[i * 3 + 2] / 10), m = choisit(D[i * 3], h, r, ((i * 31) % 97) / 97), E = M[m], sy = h / E.h, sx = Math.min(sy * 1.42, Math.max(sy * 0.7, r / E.r)), y = monde.solAt(x, z); ya = Math.min(ya, y); yb = Math.max(yb, y); L.set([x, y, z, (i * 2.399) % 6.28], i * 4); T.set([E.pan[0] * sx, E.pan[1] * sy, m + (PERSISTE.has(E.fam) ? 64 : 0), ton(i)], i * 4); if ((i & 511) === 511) yield; } };
      if (flux?.tache) await flux.tache(remplit, { x: x0 + 1024, z: z0 + 1024, nom: 'arbres loin', priorite: -1 }); else for (const _ of remplit()); if (b.mort) return; b.o = panneaux(L, T, n, mL, new THREE.Sphere(new THREE.Vector3(x0 + 1024, (ya + yb) / 2 + 8, z0 + 1024), 1500 + (yb - ya) / 2)); } catch (e) { if (e.name !== 'AbortError') console.warn('[vegetation] bloc', k, e.message); } }
  // ---------- ce qui entoure la caméra ----------
  const autour = (x, z, r, f) => { const c = Math.ceil(r / CASE), i0 = Math.floor(x / CASE), j0 = Math.floor(z / CASE); for (let i = i0 - c; i <= i0 + c; i++) for (let j = j0 - c; j <= j0 + c; j++) { const l = cases.get(i * 65536 + j); if (l) for (let k = 0; k < l.length; k += 2) { const s = l[k], n = l[k + 1], d = Math.hypot(s.x[n] - x, s.z[n] - z); if (d < r) f(s, n, d); } } };
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v3 = new THREE.Vector3(), e3 = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), co = new THREE.Color(); let cx = 1e9, cz = 1e9, r0v = Q.r0;
  const prend = (s, i, n) => { const m = s.m[i], t = { k: [0, 0] }, u = ((i * 7919) % 101) / 101, w = ((i * 104729) % 89) / 89; q4.setFromAxisAngle(Y, s.cap[i]); m4.compose(v3.set(s.x[i], s.y[i], s.z[i]), q4, e3.set(s.sx[i], s.sy[i], s.sx[i])); for (let p = 0; p < 2; p++) { const l = lots[p], g = l.id.get(m * 2 + n); let k; if (l.libres.length) { k = l.libres.pop(); l.b.setGeometryIdAt(k, g); l.b.setVisibleAt(k, true); } else k = l.b.addInstance(g); l.b.setMatrixAt(k, m4); l.b.setColorAt(k, p ? co.setRGB(0.86 + 0.26 * w, 0.88 + 0.2 * u, 0.84 + 0.24 * (1 - w)) : M[m].fam === 'platane' ? co.setRGB(0.62 + 0.18 * u, 0.63 + 0.18 * u, 0.68 + 0.18 * u) : co.setRGB(0.84 + 0.24 * u, 0.84 + 0.23 * u, 0.84 + 0.22 * u)); t.k[p] = k; } return t; };
  function entoure(x, z) {
    cx = x; cz = z; sale = false; const L = []; autour(x, z, Q.r1 + 14, (s, i, d) => L.push([d, s, i])); L.sort((a, b) => a[0] - b[0]); const nf = Q.n0 ? Math.min(Q.n0, L.length) : 0; r0v = nf ? Math.min(Q.r0, L[nf - 1][0] + (nf < Q.n0 ? 1e3 : 0)) : -99; const rm = L.length > Q.nm ? L[Q.nm - 1][0] - 9 : Q.r1; uR.value.y = Math.min(Q.r1, rm); const V = new Map();
    for (let k = 0; k < L.length && k < Q.nm; k++) { const [d, s, i] = L[k]; if (d > uR.value.y + 9) break; let v = V.get(s); if (!v) V.set(s, (v = new Set())); if (k < Q.n0 && d < Math.max(r0v, uR.value.x) + 9) v.add(i * 2); if (d > Math.min(r0v, uR.value.x) - 14) v.add(i * 2 + 1); }
    if (casesH.size) { // haies : mêmes distances que les arbres, jusqu'à 1,8 fois plus loin
      const R1 = uR.value.y * 1.8, H = [], c = Math.ceil(R1 / CASE), i0 = Math.floor(x / CASE), j0 = Math.floor(z / CASE); for (let i = i0 - c; i <= i0 + c; i++) for (let j = j0 - c; j <= j0 + c; j++) { const l = casesH.get(i * 65536 + j); if (l) for (let k = 0; k < l.length; k += 2) { const h = l[k].h, o = l[k + 1] * 8, d = Math.hypot(h[o] - x, h[o + 2] - z); if (d < R1 + 9) H.push([d, l[k], l[k + 1]]); } }
      let R2 = Math.max(r0v, uR.value.x) + 9, R3 = Math.min(r0v, uR.value.x) - 14; if (!Q.n0) { R2 = -1; R3 = -1; } let n = 0; for (const q of H) n += (q[0] < R2) + (q[0] > R3); if (n > NHMAX) { H.sort((a, b) => a[0] - b[0]); H.length = Math.floor((H.length * NHMAX) / n); }
      const W = new Map(); for (const [d, s, i] of H) { let v = W.get(s); if (!v) W.set(s, (v = new Set())); if (d < R2) v.add(i * 2); if (d > R3) v.add(i * 2 + 1); } for (const s of S.values()) { const v = W.get(s); for (const [q, k] of s.prisH) if (!v?.has(q)) { lacheH(k); s.prisH.delete(q); } } for (const [s, v] of W) for (const q of v) if (!s.prisH.has(q)) s.prisH.set(q, prendH(s, q >> 1, q & 1));
    }
    for (const s of S.values()) { const v = V.get(s); for (const [c, t] of s.pris) if (!v?.has(c)) { lache(t); s.pris.delete(c); } } for (const [s, v] of V) for (const c of v) if (!s.pris.has(c)) s.pris.set(c, prend(s, c >> 1, c & 1));
  }
  function charge(x, z) {
    const r = niveau === 'haute' ? RS : niveau === 'moyenne' ? 300 : 160, P = []; for (let I = Math.floor((x - r - TX0) / CS); I <= Math.floor((x + r - TX0) / CS); I++) for (let J = Math.floor((z - r - TZ0) / CS); J <= Math.floor((z + r - TZ0) / CS); J++) P.push(secteur(I, J)); for (const [k, s] of S) if (Math.max(Math.abs(TX0 + s.I * CS + 256 - x), Math.abs(TZ0 + s.J * CS + 256 - z)) > 256 + r + 90) oublie(k);
    const R = Q.loin, d = (A, C) => Math.hypot(Math.max(TX0 + A * CB - x, 0, x - TX0 - (A + 1) * CB), Math.max(TZ0 + C * CB - z, 0, z - TZ0 - (C + 1) * CB)); for (let A = Math.floor((x - R - TX0) / CB); A <= Math.floor((x + R - TX0) / CB); A++) for (let C = Math.floor((z - R - TZ0) / CB); C <= Math.floor((z + R - TZ0) / CB); C++) if (d(A, C) < R && !B.has(A + '_' + C) && ctx.index && a0('sol/vl', A, C)) bloc(A, C); for (const [k, b] of B) { const [A, C] = k.split('_').map(Number); if (d(A, C) > R + 600) { b.mort = true; if (b.o) { G.remove(b.o); b.o.geometry.dispose(); } B.delete(k); } } return Promise.all(P);
  }
  const api = {
    groupe: G, version: 2,
    maj(dt, camera) { uT.value += dt; const p = camera.position; if (Math.hypot(p.x - cx, p.z - cz) > 7) { charge(p.x, p.z); entoure(p.x, p.z); } else if (sale) entoure(cx, cz); const d = r0v - uR.value.x; uR.value.x += Math.sign(d) * Math.min(Math.abs(d), Math.max(14, Math.abs(d) * 3) * dt); },
    async pret(x, z) { const p = charge(x, z), t = setInterval(() => flux?.maj?.(0), 4); try { await p; } finally { clearInterval(t); } entoure(x, z); uR.value.x = r0v; entoure(x, z); }, async force(p) { await api.pret(p.x, p.z); },
    /** troncs, pour la conduite, la marche, les tirs et la grimpe */
    obstacles(x, z, r = 90) { const o = []; autour(x, z, r, (s, i) => o.push({ x: s.x[i], z: s.z[i], y: s.y[i], r: Math.max(0.06, M[s.m[i]].tronc * s.sx[i] * 0.95), h: Math.max(2, M[s.m[i]].y0 * s.sy[i]), leger: false, matiere: 'bois', cle: `arbre${s.I}_${s.J}_${i}` })); return o; },
    /** 0 = été, 1 = plein automne */ saison(k) { uSa.value = k; }, ambiance(a) { uV.value = 1 + 1.6 * (a.pluie || 0) + 1.2 * (a.orage || 0); },
    etat: () => ({ secteurs: S.size, pris: [...S.values()].reduce((n, s) => n + s.pris.size, 0), haies: [...S.values()].reduce((n, s) => n + s.prisH.size, 0), blocs: B.size }),
    dispose() { for (const k of [...S.keys()]) oublie(k); for (const b of B.values()) { b.mort = true; b.o?.geometry.dispose(); } scene.remove(G); for (const l of lots) l.b.dispose(); for (const t of dispo) t.dispose(); laT.dispose(); },
  };
  void uO; return api;
}
