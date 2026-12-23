// Volumes simples à la place des immeubles, pour juger les rues sans attendre les façades (données : shots/rues/boites.json, tools/sol/boites.py).
import * as THREE from 'three';
export async function boites(ctx, cx = null, cz = null) {
  const D = await (await fetch('/shots/rues/boites.json')).json(), mats = ['enduit', 'enduit_vieux', 'pierre_doree', 'enduit', 'pierre_grise'].map((n) => ctx.mat.get(n)), toit = ctx.mat.get('tuile_canal');
  const G = new THREE.Group(), lots = new Map();
  for (const [y, h, p] of D) {
    const X = p[0], Z = p[1], k = Math.floor(X / 128) + '_' + Math.floor(Z / 128); let l = lots.get(k); if (!l) lots.set(k, (l = [0, 1, 2, 3, 4, 5].map(() => ({ p: [], u: [], n: [] }))));
    const q = l[Math.abs(Math.round(X * 3 + Z)) % 5], n = p.length / 2, sh = new THREE.Shape();
    for (let i = 0; i < n; i++) {
      const a = p[i * 2], b = p[i * 2 + 1], c = p[((i + 1) % n) * 2], d = p[((i + 1) % n) * 2 + 1], L = Math.hypot(c - a, d - b); if (L < 0.05) continue;
      const nx = -(d - b) / L, nz = (c - a) / L, y0 = y - 1.5, y1 = y + h; q.p.push(a, y0, b, a, y1, b, c, y1, d, a, y0, b, c, y1, d, c, y0, d); q.u.push(0, y0, 0, y1, L, y1, 0, y0, L, y1, L, y0); for (let k2 = 0; k2 < 6; k2++) q.n.push(nx, 0, nz);
      i ? sh.lineTo(a, b) : sh.moveTo(a, b);
    }
    const t = l[5]; let g; try { g = new THREE.ShapeGeometry(sh); } catch { continue; } const P = g.attributes.position, I = g.index.array; for (let i = 0; i < I.length; i++) { const v = I[i]; t.p.push(P.getX(v), y + h, P.getY(v)); t.u.push(P.getX(v), P.getY(v)); t.n.push(0, 1, 0); }
  }
  for (const l of lots.values()) l.forEach((q, k) => { if (!q.p.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q.u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q.n, 3)); const m = new THREE.Mesh(g, k === 5 ? (toit.side = 2, toit) : mats[k]); m.material.side = THREE.DoubleSide; m.castShadow = m.receiveShadow = true; G.add(m); });
  ctx.scene.add(G); return G;
}
