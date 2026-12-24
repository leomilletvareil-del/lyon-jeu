// Fond lointain : relief simplifié et photo aérienne 2023. Toute la ville à 6 m par pixel (toujours là), puis des blocs de 2 048 m à 2 m par pixel autour du joueur.
// Ce qui est dessiné de près y est découpé : tuiles de 128 m du sol détaillé, blocs chargés. Fichiers : tools/sol/loin.py.
import * as THREE from 'three';
import { chargePaquet } from '../core/paquet.js';
import { TX0, TZ0, TUILE } from '../core/const.js';
import { maille as monteMaille } from './decode_v2.js';
const NT = 128, DT = 32, NB = 16, DB = 8, CB = 2048, PORTEE = { haute: 2400, moyenne: 1200, legere: 0 };
export async function creerLoin(ctx, racine, ordre = (m, ici) => Promise.resolve(ici())) {
  const base = (ctx.base || '') + 'ville/sol/', flux = ctx.flux || null, a = (A, B) => (ctx.index ? ctx.index.a('sol/loin', A, B) : false), G = new THREE.Group(); G.name = 'sol lointain'; racine.add(G);
  const carte = (n) => { const d = new Uint8Array(n * n), t = new THREE.DataTexture(d, n, n, THREE.RedFormat); t.needsUpdate = true; return { d, t, n }; }, mt = carte(NT), mb = carte(NB), blocs = new Map(), R = PORTEE[ctx.niveau] ?? 2400;
  let perce = null; const matiere = (map, global) => {
    const m = new THREE.MeshStandardMaterial({ name: 'sol_lointain', map, color: new THREE.Color(0.84, 0.84, 0.84), roughness: 0.96 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uT = { value: mt.t }; s.uniforms.uB = { value: mb.t };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTu;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvTu = ((modelMatrix * vec4(position, 1.0)).xz - vec2(${TX0.toFixed(1)}, ${TZ0.toFixed(1)})) / ${TUILE.toFixed(1)};`);
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ float lc = dot( diffuseColor.rgb, vec3( .21, .72, .07 ) ); diffuseColor.rgb *= mix( 1., .66, smoothstep( .07, .32, lc ) ); }').replace('#include <common>', '#include <common>\nvarying vec2 vTu; uniform sampler2D uT, uB;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        { ivec2 t = ivec2(floor(vTu)) + ${DT}; if (t.x >= 0 && t.y >= 0 && t.x < ${NT} && t.y < ${NT} && texelFetch(uT, t, 0).r > 0.5) discard; ${global ? `ivec2 b = ivec2(floor(vTu / 16.0)) + ${DB}; if (b.x >= 0 && b.y >= 0 && b.x < ${NB} && b.y < ${NB} && texelFetch(uB, b, 0).r > 0.5) discard;` : ''} }`);
    };
    m.customProgramCacheKey = () => 'sol-loin2' + (global ? 'g' : ''); ctx.mat.prepare(m); return perce ? perce(m) : m;
  };
  async function maille(pk, global) {
    const q = await pk.json('meta'), m = { genre: 'loin', q, p: await pk.bin('p'), i: await pk.bin('i') }, { P, U, N, ix, y } = await ordre(m, () => monteMaille(m));
    const t = new THREE.Texture(await pk.image('photo')); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingBox = new THREE.Box3(new THREE.Vector3(0, y[0], 0), new THREE.Vector3(q.cx, y[1], q.cz)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); const o = new THREE.Mesh(g, matiere(t, global)); o.position.set(q.x0, global ? -1.2 : -0.35, q.z0); o.receiveShadow = true; o.updateMatrix(); o.matrixAutoUpdate = false; o.updateMatrixWorld(true); G.add(o); return o;
  }
  const jette = (o) => { G.remove(o); o.geometry.dispose(); o.material.map.dispose(); o.material.dispose(); }, note = (A, B, v) => { const i = A + DB, j = B + DB; if (i >= 0 && j >= 0 && i < NB && j < NB) { mb.d[j * NB + i] = v; mb.t.needsUpdate = true; } };
  let fond = null; try { fond = await maille(await chargePaquet(base + 'loin.pk', flux, { garde: false }), true); } catch (e) { console.warn('[sol] fond lointain :', e.message); }
  // ---------- eau de toute la ville : un maillage par type, contours élargis sous les rives ----------
  const eaux = []; if (ctx.eau !== false) try { const [{ creerEau }, L] = await Promise.all([import('../rendu/eau.js'), fetch(base + 'eaux.json').then((r) => r.json())]); for (const type of ['saone', 'rhone', 'lac']) { const l = L.filter((e) => e.type === type); if (!l.length) continue; const e = creerEau(ctx, l, type === 'lac' ? { type: 'saone', courant: [0.02, 0.03] } : { type }); e.mesh.matrixAutoUpdate = false; eaux.push(e); } } catch (e) { console.warn('[sol] eau :', e.message); }
  async function bloc(A, B) { const k = A + '_' + B, b = { o: null, mort: false }; blocs.set(k, b); try { const pk = await chargePaquet(`${base}loin_${k}.pk`, flux, { x: TX0 + A * CB + 1024, z: TZ0 + B * CB + 1024, garde: false, priorite: -1 }); if (b.mort) return; const o = await maille(pk, false); if (b.mort) return jette(o); b.o = o; note(A, B, 255); } catch (e) { b.rate = true; if (e.name !== 'AbortError') console.warn('[sol] bloc', k, e.message); } }
  return {
    masque(i, j, fait) { const u = i + DT, v = j + DT; if (u < 0 || v < 0 || u >= NT || v >= NT) return; mt.d[v * NT + u] = fait ? 255 : 0; mt.t.needsUpdate = true; },
    choisit(x, z) { if (!R) return; const d = (A, B) => Math.hypot(Math.max(TX0 + A * CB - x, 0, x - TX0 - (A + 1) * CB), Math.max(TZ0 + B * CB - z, 0, z - TZ0 - (B + 1) * CB)); for (let A = Math.floor((x - R - TX0) / CB); A <= Math.floor((x + R - TX0) / CB); A++) for (let B = Math.floor((z - R - TZ0) / CB); B <= Math.floor((z + R - TZ0) / CB); B++) if (d(A, B) < R && !blocs.has(A + '_' + B) && a(A, B)) bloc(A, B); for (const [k, b] of blocs) { const [A, B] = k.split('_').map(Number); if (d(A, B) > R + 500) { b.mort = true; if (b.o) { jette(b.o); note(A, B, 0); } blocs.delete(k); } } },
    /** les bouches de tunnel percent aussi le fond */ perce(f) { perce = f; for (const o of G.children) if (o.material?.name === 'sol_lointain') { f(o.material); o.material.needsUpdate = true; } },
    enCours: () => [...blocs.values()].filter((b) => !b.o && !b.mort && !b.rate).length,
    dispose() { for (const b of blocs.values()) { b.mort = true; if (b.o) jette(b.o); } if (fond) jette(fond); racine.remove(G); mt.t.dispose(); mb.t.dispose(); for (const e of eaux) e.dispose(); },
  };
}
