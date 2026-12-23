// Sol lointain : relief simplifié teinté par la photo aérienne 2018 très réduite (tools/sol/lointain.py). Les tuiles déjà dessinées de près y sont découpées.
import * as THREE from 'three';
import { TX0, TZ0, TUILE, NTX, NTZ } from '../core/const.js';
import { chargePaquet } from '../core/paquet.js';
export async function creerLointain(ctx, mats, racine) {
  const pk = await chargePaquet((ctx.base || '') + 'ville/sol/lointain.pk').catch(() => null); if (!pk) return { masque() {}, dispose() {} };
  const meta = await pk.json('meta'), t = new THREE.Texture(await pk.image('photo')); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true;
  const w = 32, dm = new Uint8Array(w * w), tm = new THREE.DataTexture(dm, w, w, THREE.RedFormat); tm.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ name: 'sol_lointain', map: t, roughness: 0.95 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uFait = { value: tm };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTu;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvTu = ((modelMatrix * vec4(position, 1.0)).xz - vec2(${TX0.toFixed(1)}, ${TZ0.toFixed(1)})) / ${TUILE.toFixed(1)};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vTu; uniform sampler2D uFait;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (texelFetch(uFait, ivec2(vTu), 0).r > 0.5) discard;`);
  };
  m.customProgramCacheKey = () => 'sol-lointain'; ctx.mat.prepare(m);
  const G = new THREE.Group(); G.name = 'sol lointain'; racine.add(G); const L = NTX * TUILE, H = NTZ * TUILE;
  for (const k in meta) {
    const [n, ni] = meta[k], [I, J] = k.split('_').map(Number), b = await pk.bin(k), q = new Uint16Array(b, 0, n * 3), ix = new Uint16Array(b, (n * 6 + 3) & ~3, ni), x0 = TX0 + I * 512, z0 = TZ0 + J * 512, P = new Float32Array(n * 3), U = new Float32Array(n * 2);
    for (let a = 0; a < n; a++) { P[a * 3] = q[a * 3]; P[a * 3 + 1] = q[a * 3 + 1] / 100 - 20; P[a * 3 + 2] = q[a * 3 + 2]; U[a * 2] = (x0 + q[a * 3] - TX0) / L; U[a * 2 + 1] = (z0 + q[a * 3 + 2] - TZ0) / H; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(ix.slice(), 1)); g.computeVertexNormals();
    const o = new THREE.Mesh(g, m); o.position.set(x0, -0.15, z0); o.receiveShadow = true; o.updateMatrix(); o.matrixAutoUpdate = false; G.add(o);
  }
  return { masque(i, j, fait) { if (i < 0 || j < 0 || i >= w || j >= w) return; dm[j * w + i] = fait ? 255 : 0; tm.needsUpdate = true; }, dispose() { racine.remove(G); G.traverse((o) => o.geometry?.dispose()); m.dispose(); t.dispose(); } };
}
