// Arbres de Lyon : 24 700 sujets (OpenStreetMap et photo aérienne), trois niveaux de détail. Près : tronc et rameaux de vraies feuilles ; loin : panneaux cuits, tous dessinés en un appel.
// Modèles : public/assets/rues/arbres.pk (tools/sol/arbres_modeles.py). Positions : public/ville/sol/arbres.pk (tools/sol/arbres.py).
import { neuf } from '../sol/bascule.js';
import * as THREE from 'three';
import { chargePaquet } from '../core/paquet.js';
const CASE = 32, NIV = { haute: [34, 118, 60, 420], moyenne: [16, 75, 24, 260], legere: [0, 34, 0, 90] }; // rayon fin, rayon moyen, nombre max fin, nombre max total
const TRONC = { platane_a: 0.45, platane_b: 0.38, platane_c: 0.29, tilleul_a: 0.26, tilleul_b: 0.18, marronnier: 0.32, feuillu_a: 0.3, feuillu_b: 0.22, jeune: 0.08 };
export async function creer(ctx) {
  if (neuf(ctx)) return (await import('./ville.js')).creerVille(ctx);
  const { scene, niveau, mat } = ctx, base = ctx.base || '', [R0, R1, N0, NM] = NIV[niveau] || NIV.haute;
  const [pkM, pkV] = await Promise.all([chargePaquet(base + 'assets/rues/arbres.pk'), chargePaquet(base + 'ville/sol/arbres.pk')]);
  const meta = await pkM.json('meta'), noms = await pkV.json('noms'), P = new Float32Array(await pkV.bin('pos')), D = new Uint8Array(await pkV.bin('div')), haies = await pkV.json('haies'), n = P.length / 3;
  const texture = async (u, srgb, rep) => { const im = await createImageBitmap(await (await fetch(base + 'assets/rues/' + u)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new THREE.Texture(im); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };
  const [tF, tE, tEn, tI, tIn] = await Promise.all([texture('feuilles.webp', true), texture('ecorces.webp', true, true), texture('ecorces_n.webp', false, true), texture('imposteurs.webp', true), texture('imposteurs_n.webp', false)]);
  const G = new THREE.Group(); G.name = 'vegetation'; scene.add(G);
  const uT = { value: 0 }, uC = { value: new THREE.Vector3(1e9, 0, 1e9) }, uV = { value: 1 };

  // ---------- matières : le vent agit dans le shader ----------
  const vent = (m, feuille, cle) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.uVentT = uT; s.uniforms.uVentF = uV;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uVentT, uVentF;').replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 lieu = vec3(0.0);
        #ifdef USE_BATCHING
          lieu = batchingMatrix[3].xyz;
        #endif
        float ph = lieu.x * 0.13 + lieu.z * 0.17, hh = max(position.y - 2.0, 0.0) * 0.06; hh *= hh;
        transformed.xz += uVentF * hh * vec2(sin(uVentT * 0.9 + ph) + 0.5 * sin(uVentT * 2.1 + ph * 3.0), 0.6 * cos(uVentT * 0.7 + ph * 1.3)) * 0.16;
        ${feuille ? 'vec3 q = position * 1.7 + lieu; transformed += uVentF * 0.035 * vec3(sin(uVentT * 3.1 + q.x + q.y), sin(uVentT * 3.7 + q.z), cos(uVentT * 2.9 + q.y + q.z));' : ''} }`);
      if (feuille) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;');
    };
    m.customProgramCacheKey = () => cle; return mat.prepare(m, feuille ? { traverse: true } : {});
  };
  const mBois = vent(new THREE.MeshStandardMaterial({ name: 'ecorce', map: tE, normalMap: tEn, vertexColors: true, roughness: 0.92 }), false, 'veg-bois');
  const mFeu = vent(new THREE.MeshStandardMaterial({ name: 'feuilles', map: tF, color: 0xd9d6c4, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.95, envMapIntensity: 0.6 }), true, 'veg-feuilles');

  // ---------- modèles ----------
  const lots = [mBois, mFeu].map((m) => ({ m, nv: 0, ni: 0 })), geos = {};
  for (const nom of noms) for (let k = 0; k < 2; k++) for (let p = 0; p < 2; p++) {
    if (k === 0 && !N0) continue;
    const [nv, ni] = meta[nom].niv[k][p], b = await pkM.bin(`${nom}_${k}_${p ? 'f' : 'b'}`), q = new Int16Array(b, 0, nv * 4), s = new Int8Array(b, nv * 8, nv * 4), o = new Uint8Array(b, nv * 8, nv * 4), t = new Uint16Array(b, nv * 12, nv * 2), I = new Uint16Array(b, nv * 16, ni);
    const X = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), U = new Float32Array(nv * 2);
    for (let i = 0; i < nv; i++) { for (let c = 0; c < 3; c++) { X[i * 3 + c] = q[i * 4 + c] / 1000; N[i * 3 + c] = s[i * 4 + c] / 127; C[i * 3 + c] = o[i * 4 + 3] / 200; } U[i * 2] = t[i * 2] / 65535; U[i * 2 + 1] = p ? t[i * 2 + 1] / 65535 : t[i * 2 + 1] / 2048; }
    if (!p) for (let i = 0; i < ni; i += 3) { const a = I[i], c = I[i + 1], d = I[i + 2], m = Math.max(U[a * 2 + 1], U[c * 2 + 1], U[d * 2 + 1]); for (const v of [a, c, d]) if (m - U[v * 2 + 1] > 16) U[v * 2 + 1] += 32; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(X, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I.slice(), 1));
    geos[`${nom}_${k}_${p}`] = g; lots[p].nv += nv; lots[p].ni += ni;
  }
  for (const l of lots) { l.b = new THREE.BatchedMesh(NM, l.nv, l.ni, l.m); l.b.castShadow = niveau !== 'legere'; l.b.receiveShadow = true; l.b.frustumCulled = false; l.b.sortObjects = false; l.id = {}; G.add(l.b); }
  for (const k in geos) { const p = +k.slice(-1); lots[p].id[k.slice(0, -2)] = lots[p].b.addGeometry(geos[k]); }

  // ---------- panneaux lointains : tous les arbres, en un appel ; ceux qui sont proches s'effacent dans le shader ----------
  const quad = new THREE.InstancedBufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); quad.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); quad.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0.985, 1, 0.985, 1, 0, 0, 0], 2)); quad.setIndex([0, 1, 2, 0, 2, 3]);
  const A = new Float32Array(n * 4), B = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const m = meta[noms[D[i * 4]]], e = D[i * 4 + 1] / 100; A.set([P[i * 3], P[i * 3 + 1], P[i * 3 + 2], (D[i * 4 + 2] / 255) * 6.2832], i * 4); B.set([m.pan[0] * e, m.pan[1] * e, D[i * 4], 0.82 + 0.3 * (((i * 7919) % 101) / 101)], i * 4); }
  quad.setAttribute('aLieu', new THREE.InstancedBufferAttribute(A, 4)); quad.setAttribute('aTaille', new THREE.InstancedBufferAttribute(B, 4)); quad.instanceCount = n;
  const mI = new THREE.MeshStandardMaterial({ name: 'arbres_lointains', map: tI, alphaTest: 0.4, roughness: 0.8, side: THREE.DoubleSide });
  mI.onBeforeCompile = (s) => {
    s.uniforms.uCentre = uC; s.uniforms.uNorm = { value: tIn }; s.uniforms.uR1 = { value: R1 };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLieu, aTaille; uniform vec3 uCentre; uniform float uR1; varying vec3 vD, vH, vF; varying vec2 vIu; varying float vTo;')
      .replace('#include <begin_vertex>', `
        vec3 cam = cameraPosition - (aLieu.xyz + vec3(0.0, aTaille.y * 0.5, 0.0)); vF = normalize(cam); float an = atan(vF.x, vF.z) + aLieu.w, vue = floor(mod(an / 1.5707963 + 4.0, 4.0)), k = aTaille.z * 4.0 + vue;
        vD = normalize(vec3(vF.z, 0.0, -vF.x)); vH = normalize(vec3(0.0, 1.0, 0.0) - vF * vF.y * 0.8); float loin = distance(aLieu.xz, uCentre.xz) < uR1 ? 0.0 : 1.0; vTo = aTaille.w;
        vec3 transformed = aLieu.xyz + (vD * position.x * aTaille.x + vH * position.y * aTaille.y) * loin; vIu = (vec2(mod(k, 8.0), floor(k / 8.0)) + uv) / vec2(8.0, 5.0);`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vD, vH, vF; varying vec2 vIu; varying float vTo; uniform sampler2D uNorm;').replace('#include <map_fragment>', 'diffuseColor = texture2D(map, vIu); diffuseColor.rgb *= vTo;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 nT = texture2D(uNorm, vIu).xyz * 2.0 - 1.0; vec3 normal = normalize((viewMatrix * vec4(vD * nT.x + vH * nT.y + vF * nT.z, 0.0)).xyz); vec3 nonPerturbedNormal = normal;');
  };
  mI.customProgramCacheKey = () => 'veg-loin'; mat.prepare(mI, { traverse: true });
  const loin = new THREE.Mesh(quad, mI); loin.frustumCulled = false; loin.castShadow = false; loin.receiveShadow = true; loin.name = 'arbres lointains'; G.add(loin);

  // ---------- haies ----------
  if (haies.length) {
    const lh = new Map(); let g = 11; const al = () => ((g = (g * 48271) % 2147483647) / 2147483647);
    for (const [h, l, p] of haies) for (let i = 0; i + 3 < p.length; i += 2) {
      const x0 = p[i], z0 = p[i + 1], dx = p[i + 2] - x0, dz = p[i + 3] - z0, L = Math.hypot(dx, dz) || 1, m = Math.ceil(L / 0.3), nx = -dz / L, nz = dx / L;
      for (let j = 0; j < m; j++) for (let c = 0; c < 4; c++) {
        const s = ((j + al()) / m) * L, w = (al() - 0.5) * l, y = al() * h, x = x0 + (dx / L) * s + nx * w, z = z0 + (dz / L) * s + nz * w, k = Math.floor(x / 256) + '_' + Math.floor(z / 256); let q = lh.get(k); if (!q) lh.set(k, (q = { p: [], n: [], u: [], c: [] }));
        const a = al() * 6.28, t = 0.55 + 0.35 * al(), ux = Math.cos(a) * t * 0.5, uz = Math.sin(a) * t * 0.5, vx = (al() - 0.5) * 0.3, vz = (al() - 0.5) * 0.3, y0 = ctx.monde.hAt(x, z) + Math.max(0, y - t * 0.6), f = 3, u0 = f / 4 + 0.003, u1 = (f + 1) / 4 - 0.003, v0 = al() < 0.5 ? 0.5 : 1, o = 0.5 + (0.55 * y) / h;
        const Q = [[x - ux, y0, z - uz], [x + ux, y0, z + uz], [x + ux + vx, y0 + t * 0.8, z + uz + vz], [x - ux + vx, y0 + t * 0.8, z - uz + vz]], T = [[u0, v0 - 0.004], [u1, v0 - 0.004], [u1, v0 - 0.496], [u0, v0 - 0.496]], sg = Math.sign(w) || 1;
        for (const e of [0, 1, 2, 0, 2, 3]) { q.p.push(...Q[e]); q.u.push(...T[e]); q.n.push(nx * sg * 0.6, 0.75, nz * sg * 0.6); q.c.push(o, o, o); }
      }
    }
    for (const q of lh.values()) { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(q.n, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(q.u, 2)); b.setAttribute('color', new THREE.Float32BufferAttribute(q.c, 3)); const o = new THREE.Mesh(b, mFeu); o.castShadow = niveau === 'haute'; o.receiveShadow = true; o.matrixAutoUpdate = false; o.name = 'haie'; G.add(o); }
  }

  // ---------- arbres proches ----------
  const cases = new Map(); for (let i = 0; i < n; i++) { const k = Math.floor(P[i * 3] / CASE) * 4096 + Math.floor(P[i * 3 + 2] / CASE); let a = cases.get(k); if (!a) cases.set(k, (a = [])); a.push(i); }
  const autour = (x, z, r, f) => { const c = Math.ceil(r / CASE), i0 = Math.floor(x / CASE), j0 = Math.floor(z / CASE); for (let i = i0 - c; i <= i0 + c; i++) for (let j = j0 - c; j <= j0 + c; j++) { const a = cases.get(i * 4096 + j); if (a) for (const k of a) { const d = Math.hypot(P[k * 3] - x, P[k * 3 + 2] - z); if (d < r) f(k, d); } } };
  const pris = new Map(), libres = []; const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v = new THREE.Vector3(), e = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  function entoure(x, z) {
    const vus = []; autour(x, z, R1, (i, d) => vus.push([d, i])); vus.sort((a, b) => a[0] - b[0]); let rayon = R1; if (vus.length > NM) { rayon = vus[NM][0]; vus.length = NM; }
    uC.value.set(x, 0, z); mI.userData.r = rayon; const S = new Set(vus.map((a) => a[1]));
    for (const [i, t] of pris) if (!S.has(i)) { for (const l of lots) l.b.setVisibleAt(t.k, false); libres.push(t.k); pris.delete(i); }
    let fins = 0; for (const [d, i] of vus) {
      const niv = d < R0 && fins < N0 ? 0 : 1; if (!niv) fins++; const nom = noms[D[i * 4]] + '_' + niv; let t = pris.get(i);
      if (!t) { const k = libres.length ? libres.pop() : -1; t = { k, niv }; const s = D[i * 4 + 1] / 100; q4.setFromAxisAngle(Y, (D[i * 4 + 2] / 255) * 6.2832); m4.compose(v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), q4, e.set(s, s, s)); for (const l of lots) { if (k < 0) t.k = l.b.addInstance(l.id[nom]); else { l.b.setGeometryIdAt(k, l.id[nom]); l.b.setVisibleAt(k, true); } l.b.setMatrixAt(t.k, m4); } pris.set(i, t); }
      else if (t.niv !== niv) { t.niv = niv; for (const l of lots) l.b.setGeometryIdAt(t.k, l.id[nom]); }
    }
  }
  let cx = 1e9, cz = 1e9;
  return {
    groupe: G,
    maj(dt, camera) { uT.value += dt; const p = camera.position; if (Math.hypot(p.x - cx, p.z - cz) > 7) { cx = p.x; cz = p.z; entoure(cx, cz); } },
    async pret(x, z) { cx = x; cz = z; entoure(x, z); }, async force(p) { cx = p.x; cz = p.z; entoure(p.x, p.z); },
    obstacles(x, z, r = 90) { const o = []; autour(x, z, r, (i) => { const nom = noms[D[i * 4]]; o.push({ x: P[i * 3], z: P[i * 3 + 2], r: Math.max(0.08, (TRONC[nom] * D[i * 4 + 1]) / 100), leger: false, cle: 'arbre' + i }); }); return o; },
    ambiance(a) { uV.value = 1 + 1.6 * (a.pluie || 0); },
    dispose() { scene.remove(G); for (const l of lots) l.b.dispose(); quad.dispose(); },
  };
}
