// Texture de bruit répétable partagée : R = grandes taches, G = autre tirage plus fin, B = grain, A = cellules.
import * as THREE from 'three';
export function creerBruit(n = 256) {
  let g = 1234567; const al = () => ((g = Math.imul(g ^ (g >>> 15), 1 | g) + 0x6d2b79f5 | 0), ((g ^ (g >>> 14)) >>> 0) / 4294967296);
  const canal = (octaves) => { // bruit de valeur lissé, plusieurs octaves qui bouclent
    const s = new Float32Array(n * n);
    for (const [c, p] of octaves) {
      const t = new Float32Array(c * c).map(al), k = c / n;
      for (let y = 0; y < n; y++) { const v = y * k, j = v | 0, b = v - j, q = b * b * (3 - 2 * b), j0 = (j % c) * c, j1 = ((j + 1) % c) * c;
        for (let x = 0; x < n; x++) { const u = x * k, i = u | 0, a = u - i, r = a * a * (3 - 2 * a), i0 = i % c, i1 = (i + 1) % c;
          s[y * n + x] += p * ((t[j0 + i0] * (1 - r) + t[j0 + i1] * r) * (1 - q) + (t[j1 + i0] * (1 - r) + t[j1 + i1] * r) * q); } }
    }
    return egalise(s);
  };
  const egalise = (s) => { const o = new Uint32Array(n * n).map((_, i) => i).sort((a, b) => s[a] - s[b]); const r = new Uint8Array(n * n); for (let i = 0; i < o.length; i++) r[o[i]] = (i / o.length * 256) | 0; return r; };
  const cellules = () => { const c = 24, s = new Float32Array(n * n), px = new Float32Array(c * c * 2).map(al), k = c / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x * k, v = y * k, i = u | 0, j = v | 0; let d = 9;
      for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const q = (((j + b + c) % c) * c + (i + a + c) % c) * 2, dx = i + a + px[q] - u, dy = j + b + px[q + 1] - v; d = Math.min(d, dx * dx + dy * dy); }
      s[y * n + x] = Math.sqrt(d); } return egalise(s); };
  const R = canal([[4, 1], [8, .6], [16, .38], [32, .22], [64, .12]]), G = canal([[8, 1], [16, .8], [32, .55], [64, .4], [128, .3]]), B = canal([[128, .7], [64, .3]]), A = cellules();
  const d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { d[4 * i] = R[i]; d[4 * i + 1] = G[i]; d[4 * i + 2] = B[i]; d[4 * i + 3] = A[i]; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
