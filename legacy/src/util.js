import * as THREE from 'three';

export const U = 0.1; // décimètres -> mètres

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const _c = new THREE.Color();
export function lin(hex, mul = 1) {
  _c.set(hex);
  return [_c.r * mul, _c.g * mul, _c.b * mul];
}
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export function angDiff(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Constructeur de maillage fusionné (positions, normales, couleurs, uv optionnels)
export class MB {
  constructor(uv = false) {
    this.p = []; this.n = []; this.c = []; this.uv = uv ? [] : null; this.i = []; this.count = 0;
  }
  vert(x, y, z, nx, ny, nz, col, u = 0, v = 0) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(col[0], col[1], col[2]);
    if (this.uv) this.uv.push(u, v);
    return this.count++;
  }
  tri(a, b, c) { this.i.push(a, b, c); }
  // triangle orienté vers le haut (calcul sur les positions)
  triUp(a, b, c) {
    const p = this.p;
    const ux = p[b * 3] - p[a * 3], uz = p[b * 3 + 2] - p[a * 3 + 2];
    const vx = p[c * 3] - p[a * 3], vz = p[c * 3 + 2] - p[a * 3 + 2];
    if (uz * vx - ux * vz >= 0) this.i.push(a, b, c); else this.i.push(a, c, b);
  }
  quadUp(a, b, c, d) { this.triUp(a, b, c); this.triUp(a, c, d); }
  build() {
    if (!this.count || !this.i.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    this.p = this.n = this.c = this.uv = this.i = null;
    return g;
  }
}

// anneau en dm [x0,y0,x1,y1...] -> points (x, z) en mètres, sans doublons
export function ringPts(flat) {
  const out = [];
  for (let i = 0; i < flat.length; i += 2) {
    const x = flat[i] * U, z = -flat[i + 1] * U;
    const l = out[out.length - 1];
    if (l && Math.abs(l.x - x) < 1e-4 && Math.abs(l.y - z) < 1e-4) continue;
    out.push(new THREE.Vector2(x, z));
  }
  if (out.length > 1) {
    const a = out[0], b = out[out.length - 1];
    if (Math.abs(a.x - b.x) < 1e-4 && Math.abs(a.y - b.y) < 1e-4) out.pop();
  }
  return out;
}

export function area2(pts) {
  let a = 0;
  for (let i = 0, n = pts.length; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    a += p.x * q.y - q.x * p.y;
  }
  return a;
}

// polygone plat (avec trous) à la hauteur y
export function addFlat(mb, rings, y, col, uvScale = 0) {
  const outer = ringPts(rings[0]);
  if (outer.length < 3) return;
  const holes = [];
  for (let k = 1; k < rings.length; k++) {
    const h = ringPts(rings[k]);
    if (h.length >= 3) holes.push(h);
  }
  let faces;
  try { faces = THREE.ShapeUtils.triangulateShape(outer, holes); } catch (e) { return; }
  const all = outer.concat(...holes);
  const base = mb.count;
  for (const p of all) mb.vert(p.x, y, p.y, 0, 1, 0, col, p.x * uvScale, p.y * uvScale);
  for (const f of faces) mb.triUp(base + f[0], base + f[1], base + f[2]);
}

// mur vertical entre a et b (Vector2 x,z), face orientée vers (-dz, dx)
export function addWall(mb, a, b, y0, y1, col, u0 = 0, u1 = 1, v0 = 0, v1 = 1) {
  const dx = b.x - a.x, dz = b.y - a.y;
  const L = Math.hypot(dx, dz) || 1;
  const nx = -dz / L, nz = dx / L;
  const i0 = mb.vert(a.x, y0, a.y, nx, 0, nz, col, u0, v0);
  const i1 = mb.vert(b.x, y0, b.y, nx, 0, nz, col, u1, v0);
  const i2 = mb.vert(b.x, y1, b.y, nx, 0, nz, col, u1, v1);
  const i3 = mb.vert(a.x, y1, a.y, nx, 0, nz, col, u0, v1);
  mb.tri(i0, i1, i2); mb.tri(i0, i2, i3);
}

// boîte alignée sur les axes, tournée de rot autour de Y
export function addBox(mb, cx, cy, cz, sx, sy, sz, col, rot = 0) {
  const c = Math.cos(rot), s = Math.sin(rot);
  const hx = sx / 2, hy = sy / 2, hz = sz / 2;
  const P = (x, y, z) => [cx + x * c + z * s, cy + y, cz - x * s + z * c];
  const N = (x, z) => [x * c + z * s, -x * s + z * c];
  const face = (pts, nx, ny, nz) => {
    const [rx, rz] = N(nx, nz);
    const idx = pts.map((q) => { const w = P(q[0], q[1], q[2]); return mb.vert(w[0], w[1], w[2], rx, ny, rz, col); });
    mb.tri(idx[0], idx[1], idx[2]); mb.tri(idx[0], idx[2], idx[3]);
  };
  face([[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]], 1, 0, 0);
  face([[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]], -1, 0, 0);
  face([[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]], 0, 0, 1);
  face([[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]], 0, 0, -1);
  face([[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]], 0, 1, 0);
}

// point à l'abscisse curviligne s sur une polyligne plate [x0,z0,x1,z1...] ; renvoie [x, z, dx, dz]
export function pointAt(pts, cum, s, out) {
  const n = cum.length;
  s = clamp(s, 0, cum[n - 1]);
  let i = 1;
  while (i < n - 1 && cum[i] < s) i++;
  const l = cum[i] - cum[i - 1] || 1;
  const t = (s - cum[i - 1]) / l;
  const ax = pts[(i - 1) * 2], az = pts[(i - 1) * 2 + 1], bx = pts[i * 2], bz = pts[i * 2 + 1];
  out[0] = ax + (bx - ax) * t; out[1] = az + (bz - az) * t;
  out[2] = (bx - ax) / l; out[3] = (bz - az) / l;
  return out;
}
