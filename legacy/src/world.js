import * as THREE from 'three';
import { U, rng, lin, clamp, MB, ringPts, area2, addFlat, addWall, addBox, pointAt } from './util.js';
import { buildMonuments } from './monuments.js';

const Y_AREA = 0.02, Y_ROAD = 0.05, Y_MARK = 0.08;
export const WATER_Y = -3;
const BASEW = [13, 11, 9.5, 8, 7, 6.5, 5.5, 4, 6.5, 3.6];

export class SegHash {
  constructor(cell, minx, minz) { this.cell = cell; this.minx = minx; this.minz = minz; this.map = new Map(); this.s = []; this.meta = []; }
  add(x1, z1, x2, z2, meta = 0) {
    const id = this.s.length / 4;
    this.s.push(x1, z1, x2, z2); this.meta.push(meta);
    const c = this.cell;
    const ix0 = Math.floor((Math.min(x1, x2) - this.minx) / c), ix1 = Math.floor((Math.max(x1, x2) - this.minx) / c);
    const iz0 = Math.floor((Math.min(z1, z2) - this.minz) / c), iz1 = Math.floor((Math.max(z1, z2) - this.minz) / c);
    for (let ix = ix0; ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) {
      const k = ix * 8192 + iz;
      let a = this.map.get(k);
      if (!a) { a = []; this.map.set(k, a); }
      a.push(id);
    }
  }
  done() { this.s = new Float32Array(this.s); return this; }
  query(x, z, r, cb) {
    const c = this.cell;
    const ix0 = Math.floor((x - r - this.minx) / c), ix1 = Math.floor((x + r - this.minx) / c);
    const iz0 = Math.floor((z - r - this.minz) / c), iz1 = Math.floor((z + r - this.minz) / c);
    for (let ix = ix0; ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) {
      const a = this.map.get(ix * 8192 + iz);
      if (a) for (let i = 0; i < a.length; i++) cb(a[i]);
    }
  }
}

function offsetLine(pts, off) {
  const n = pts.length / 2, out = [];
  for (let i = 0; i < n; i++) {
    const x = pts[i * 2], z = pts[i * 2 + 1];
    const ax = pts[Math.max(0, i - 1) * 2], az = pts[Math.max(0, i - 1) * 2 + 1];
    const bx = pts[Math.min(n - 1, i + 1) * 2], bz = pts[Math.min(n - 1, i + 1) * 2 + 1];
    let tx = bx - ax, tz = bz - az;
    const l = Math.hypot(tx, tz) || 1;
    tx /= l; tz /= l;
    out.push(new THREE.Vector2(x - tz * off, z + tx * off));
  }
  return out;
}

function waterMaterial() {
  return new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      color: { value: new THREE.Color(0x2f5a66) }, sky: { value: new THREE.Color(0x88aacc) }, sunCol: { value: new THREE.Color(0xffffff) },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, time: { value: 0 }, glint: { value: 1 },
    }]),
    vertexShader: `#include <common>
      #include <fog_pars_vertex>
      varying vec3 vW;
      void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `#include <common>
      #include <fog_pars_fragment>
      uniform vec3 color; uniform vec3 sky; uniform vec3 sunCol; uniform vec3 sunDir; uniform float time; uniform float glint;
      varying vec3 vW;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      float wave(vec2 p){ return vn(p * 0.35 + vec2(time * 0.5, time * 0.15)) * 0.6 + vn(p * 1.1 - vec2(time * 0.4, time * 0.7)) * 0.4; }
      void main(){
        vec2 p = vW.xz; float e = 0.6;
        float w0 = wave(p), wx = wave(p + vec2(e, 0.0)), wz = wave(p + vec2(0.0, e));
        vec3 n = normalize(vec3((w0 - wx) * 0.9, 1.0, (w0 - wz) * 0.9));
        vec3 v = normalize(cameraPosition - vW);
        float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        vec3 c = mix(color, sky, 0.12 + fres * 0.75);
        float sp = pow(max(dot(reflect(-normalize(sunDir), n), v), 0.0), 90.0);
        c += sunCol * sp * glint;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

export function buildWorld(scene, CITY, Q, T) {
  const W = { cull: [] };
  const bb = CITY.bb.map((v) => v * U), bbx = CITY.bbx.map((v) => v * U);
  W.minX = bb[0]; W.maxX = bb[2]; W.minZ = -bb[3]; W.maxZ = -bb[1];
  const gx0 = bbx[0], gx1 = bbx[2], gz0 = -bbx[3], gz1 = -bbx[1];
  W.gx0 = gx0; W.gx1 = gx1; W.gz0 = gz0; W.gz1 = gz1;
  const UVS = 1 / 9;

  // ---------- relief ----------
  const GR = CITY.grid, G = GR.g, nx = GR.nx, nz = GR.nz;
  const H = new Float32Array(GR.h.length);
  for (let i = 0; i < H.length; i++) H[i] = GR.h[i] * U;
  const hAt = (W.hAt = (x, z) => {
    let fx = (x - gx0) / G, fz = (z - gz0) / G;
    if (fx < 0) fx = 0; else if (fx > nx - 1.001) fx = nx - 1.001;
    if (fz < 0) fz = 0; else if (fz > nz - 1.001) fz = nz - 1.001;
    const ix = fx | 0, iz = fz | 0, i = iz * nx + ix;
    const h00 = H[i], h10 = H[i + 1], h01 = H[i + nx], h11 = H[i + nx + 1];
    if (h00 === 0 && h10 === 0 && h01 === 0 && h11 === 0) return 0;
    const ax = fx - ix, az = fz - iz;
    return ax > az ? h00 + (h10 - h00) * ax + (h11 - h10) * az : h00 + (h11 - h01) * ax + (h01 - h00) * az;
  });

  const flat = (po, tex = true) => new THREE.MeshLambertMaterial({ vertexColors: true, map: tex ? T.ground : null, polygonOffset: po > 0, polygonOffsetFactor: -po, polygonOffsetUnits: -po * 2 });
  const facadeMat = (f) => new THREE.MeshLambertMaterial({ vertexColors: true, map: f.map, emissiveMap: f.emissive, emissive: 0xffffff, emissiveIntensity: 0 });
  const M = W.mats = {
    ground: flat(0), areas: flat(1), roads: flat(2), marks: flat(3, false),
    walls: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    plain: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    mon: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }),
    roof: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, map: T.roof, side: THREE.DoubleSide }),
    up: T.facades.map(facadeMat), gr: T.shops.map(facadeMat),
    water: Q.waterShader ? waterMaterial() : new THREE.MeshPhongMaterial({ color: 0x2f5a66, specular: 0x8899aa, shininess: 60 }),
  };
  const add = (geo, mat, opts = {}) => {
    if (!geo) return null;
    const m = new THREE.Mesh(geo, mat);
    m.matrixAutoUpdate = false;
    m.receiveShadow = opts.receive !== false && Q.shadows;
    m.castShadow = !!opts.cast && Q.shadows;
    scene.add(m);
    return m;
  };
  W.add = add;

  // ruban de chaussée posé sur le relief (3 points par profil sur les pentes)
  function ribbon(mb, pts, halfW, y, col, off = 0, uvS = 0) {
    const n = pts.length / 2;
    let pL = -1, pR = -1, pC = -1;
    for (let i = 0; i < n; i++) {
      const x = pts[i * 2], z = pts[i * 2 + 1];
      let dx0 = 0, dz0 = 0, dx1 = 0, dz1 = 0;
      if (i > 0) { dx0 = x - pts[i * 2 - 2]; dz0 = z - pts[i * 2 - 1]; const l = Math.hypot(dx0, dz0) || 1; dx0 /= l; dz0 /= l; }
      if (i < n - 1) { dx1 = pts[i * 2 + 2] - x; dz1 = pts[i * 2 + 3] - z; const l = Math.hypot(dx1, dz1) || 1; dx1 /= l; dz1 /= l; }
      if (i === 0) { dx0 = dx1; dz0 = dz1; }
      if (i === n - 1) { dx1 = dx0; dz1 = dz0; }
      let tx = dx0 + dx1, tz = dz0 + dz1;
      let tl = Math.hypot(tx, tz);
      if (tl < 1e-4) { tx = dx1; tz = dz1; tl = 1; }
      tx /= tl; tz /= tl;
      const nx_ = -tz, nz_ = tx;
      const k = 1 / Math.max(0.45, nx_ * -dz1 + nz_ * dx1);
      const a = (off + halfW) * k, b = (off - halfW) * k, c = off * k;
      const lx = x + nx_ * a, lz = z + nz_ * a, rx = x + nx_ * b, rz = z + nz_ * b, cx = x + nx_ * c, cz = z + nz_ * c;
      const hl = hAt(lx, lz), hr = hAt(rx, rz), hc = hAt(cx, cz);
      const lift = hl > 0 || hr > 0 || hc > 0 ? 0.1 : 0;
      const L = mb.vert(lx, y + hl + lift, lz, 0, 1, 0, col, lx * uvS, lz * uvS);
      const R = mb.vert(rx, y + hr + lift, rz, 0, 1, 0, col, rx * uvS, rz * uvS);
      const C = halfW > 1 && lift > 0 ? mb.vert(cx, y + Math.max(hc, (hl + hr) / 2) + lift, cz, 0, 1, 0, col, cx * uvS, cz * uvS) : -1;
      if (i > 0) {
        if (C >= 0 && pC >= 0) { mb.quadUp(pL, L, C, pC); mb.quadUp(pC, C, R, pR); }
        else if (C >= 0) { mb.triUp(pL, L, C); mb.triUp(pL, C, pR); mb.triUp(pR, C, R); }
        else if (pC >= 0) { mb.triUp(pL, L, pC); mb.triUp(L, R, pC); mb.triUp(pC, R, pR); }
        else mb.quadUp(pL, L, R, pR);
      }
      pL = L; pR = R; pC = C;
    }
  }

  // ---------- sol plat, eau, quais ----------
  const groundMB = new MB(true), wallsMB = new MB(false);
  const cGround = lin('#8d877c'), cQuay = lin('#877f72');
  const onEdge = (p) => Math.abs(p.x - gx0) < 0.6 || Math.abs(p.x - gx1) < 0.6 || Math.abs(p.y - gz0) < 0.6 || Math.abs(p.y - gz1) < 0.6;
  for (const poly of CITY.ground) addFlat(groundMB, poly, 0, cGround, UVS);
  for (const poly of CITY.land) {
    for (const rg of poly) {
      const pts = ringPts(rg);
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if (onEdge(a) && onEdge(b)) continue;
        addWall(wallsMB, a, b, WATER_Y - 0.5, 0, cQuay);
      }
    }
  }
  // prolongement du sol jusqu'à l'horizon, à la hauteur du bord
  {
    const FAR = 1800, cFar = lin('#857f73');
    const edge = (xa, za, xb, zb, ox, oz) => {
      const ha = hAt(xa, za), hb = hAt(xb, zb);
      const a = groundMB.vert(xa, ha, za, 0, 1, 0, cFar, xa * UVS, za * UVS), b = groundMB.vert(xb, hb, zb, 0, 1, 0, cFar, xb * UVS, zb * UVS);
      const c = groundMB.vert(xb + ox * FAR, hb, zb + oz * FAR, 0, 1, 0, cFar, 0, 0), d = groundMB.vert(xa + ox * FAR, ha, za + oz * FAR, 0, 1, 0, cFar, 0, 0);
      groundMB.quadUp(a, b, c, d);
    };
    for (let ix = 0; ix < nx - 1; ix++) { edge(gx0 + ix * G, gz0, gx0 + (ix + 1) * G, gz0, 0, -1); edge(gx0 + ix * G, gz1, gx0 + (ix + 1) * G, gz1, 0, 1); }
    for (let iz = 0; iz < nz - 1; iz++) { edge(gx0, gz0 + iz * G, gx0, gz0 + (iz + 1) * G, -1, 0); edge(gx1, gz0 + iz * G, gx1, gz0 + (iz + 1) * G, 1, 0); }
    for (const [cx, cz, ox, oz] of [[gx0, gz0, -1, -1], [gx1, gz0, 1, -1], [gx0, gz1, -1, 1], [gx1, gz1, 1, 1]]) {
      const h = hAt(cx, cz);
      const a = groundMB.vert(cx, h, cz, 0, 1, 0, cFar), b = groundMB.vert(cx + ox * FAR, h, cz, 0, 1, 0, cFar), c = groundMB.vert(cx + ox * FAR, h, cz + oz * FAR, 0, 1, 0, cFar), d = groundMB.vert(cx, h, cz + oz * FAR, 0, 1, 0, cFar);
      groundMB.quadUp(a, b, c, d);
    }
  }
  add(groundMB.build(), M.ground);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(gx1 - gx0 + 200, gz1 - gz0 + 200), M.water);
  water.rotation.x = -Math.PI / 2;
  water.position.set((gx0 + gx1) / 2, WATER_Y, (gz0 + gz1) / 2);
  scene.add(water);

  // ---------- pentes : maillage du relief, coloré selon l'occupation du sol ----------
  {
    const CHK = 300, cls = GR.c;
    const cols = [cGround, lin('#a8a092'), lin('#58763a'), lin('#44612f')];
    const chunks = new Map();
    const r = rng(31337);
    for (let iz = 0; iz < nz - 1; iz++) for (let ix = 0; ix < nx - 1; ix++) {
      const i = iz * nx + ix;
      if (H[i] === 0 && H[i + 1] === 0 && H[i + nx] === 0 && H[i + nx + 1] === 0) continue;
      const x = gx0 + ix * G, z = gz0 + iz * G;
      const key = Math.floor((x - gx0) / CHK) + ',' + Math.floor((z - gz0) / CHK);
      let c = chunks.get(key);
      if (!c) { c = { mb: new MB(true), sx: 0, sz: 0, n: 0 }; chunks.set(key, c); }
      c.sx += x; c.sz += z; c.n++;
      const v = (jx, jz) => {
        const j = jz * nx + jx, px = gx0 + jx * G, pz = gz0 + jz * G;
        const hx0 = H[jz * nx + Math.max(0, jx - 1)], hx1 = H[jz * nx + Math.min(nx - 1, jx + 1)];
        const hz0 = H[Math.max(0, jz - 1) * nx + jx], hz1 = H[Math.min(nz - 1, jz + 1) * nx + jx];
        let nx_ = (hx0 - hx1) / (2 * G), nz_ = (hz0 - hz1) / (2 * G);
        const l = Math.hypot(nx_, 1, nz_);
        const k = cls.charCodeAt(j) - 48, base = cols[k], sh = k >= 2 ? 0.85 + ((jx * 7 + jz * 13) % 5) * 0.06 : 1;
        return c.mb.vert(px, H[j], pz, nx_ / l, 1 / l, nz_ / l, [base[0] * sh, base[1] * sh, base[2] * sh], px * UVS, pz * UVS);
      };
      const a = v(ix, iz), b = v(ix + 1, iz), d = v(ix + 1, iz + 1), e = v(ix, iz + 1);
      c.mb.triUp(a, b, d); c.mb.triUp(a, d, e);
    }
    for (const c of chunks.values()) {
      const m = add(c.mb.build(), M.ground);
      if (m) W.cull.push({ ms: [m], x: c.sx / c.n + G / 2, z: c.sz / c.n + G / 2, r: CHK, y: 0 });
    }
  }

  // ---------- places, espaces verts, bassins (partie plate) ----------
  const areasMB = new MB(true);
  const cPlaza = lin('#a8a092'), cBellecour = lin('#b0664a'), cGreen = lin('#58763a'), cBasin = lin('#3f7f8c');
  for (const a of CITY.a) {
    const [t, ni, rings] = a;
    let col = t === 0 ? cPlaza : t === 1 ? cGreen : cBasin;
    if (t === 0 && CITY.names[ni] === 'Place Bellecour') col = cBellecour;
    addFlat(areasMB, rings, Y_AREA + t * 0.008, col, UVS);
  }
  add(areasMB.build(), M.areas);
  W.plazas = [];
  for (const [ni, rings] of CITY.na) {
    const pts = ringPts(rings[0]);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.y); z1 = Math.max(z1, p.y); }
    W.plazas.push({ name: CITY.names[ni], pts, x0, x1, z0, z1 });
  }

  // ---------- voirie ----------
  const nodes = CITY.nodes.map((n) => ({ x: n[0] * U, z: -n[1] * U, deg: 0, r: 0, t: 9, out: [] }));
  const edges = CITY.e.map((a, idx) => {
    const [t, n, o, l, w, b, na, nb, fl] = a;
    const pts = new Float32Array(fl.length);
    for (let i = 0; i < fl.length; i += 2) { pts[i] = fl[i] * U; pts[i + 1] = -fl[i + 1] * U; }
    const cum = new Float32Array(pts.length / 2);
    for (let i = 1; i < cum.length; i++) cum[i] = cum[i - 1] + Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
    let width = w > 0 ? w * U : l > 0 ? l * 3.1 + 1.2 : BASEW[t];
    width = clamp(width, t === 9 ? 2.6 : 3.4, t === 9 ? 5 : 18);
    return { idx, t, n, name: CITY.names[n], o, l, width, b, a: na, b2: nb, pts, cum, len: cum[cum.length - 1], sigs: [] };
  });
  W.nodes = nodes; W.edges = edges;
  for (const e of edges) {
    for (const ni of [e.a, e.b2]) {
      const nd = nodes[ni];
      nd.deg++;
      if (e.width / 2 > nd.r) nd.r = e.width / 2;
      if (e.t < nd.t) nd.t = e.t;
    }
    if (e.t <= 7 && e.len > 1) {
      nodes[e.a].out.push({ e: e.idx, dir: 1 });
      if (!e.o) nodes[e.b2].out.push({ e: e.idx, dir: -1 });
    }
  }
  const rchunks = new Map();
  const rcOf = (x, z) => {
    const k = Math.floor((x - gx0) / 400) + ',' + Math.floor((z - gz0) / 400);
    let c = rchunks.get(k);
    if (!c) { c = { roads: new MB(true), marks: new MB(false), sx: 0, sz: 0, n: 0 }; rchunks.set(k, c); }
    c.sx += x; c.sz += z; c.n++;
    return c;
  };
  let roadsMB = null, marksMB = null;
  const cAsph = [lin('#505157'), lin('#4a4b51'), lin('#56565b')];
  const cPed = lin('#989184'), cLiving = lin('#77726a'), cFootB = lin('#75695a'), cCurb = lin('#a39d92'), cMark = lin('#d8d6cf'), cDeck = lin('#958c7e'), cParapet = lin('#7c7468');
  const roadCol = (e) => (e.t === 8 ? cPed : e.t === 6 ? cLiving : e.t === 9 ? cFootB : cAsph[e.idx % 3]);
  const tmp = [0, 0, 0, 0], tmp2 = [0, 0, 0, 0];
  function mb4(mb, x1, z1, x2, z2, x3, z3, x4, z4, y, col) {
    const yy = (x, z) => { const h = hAt(x, z); return y + h + (h > 0 ? 0.12 : 0); };
    const a = mb.vert(x1, yy(x1, z1), z1, 0, 1, 0, col), b = mb.vert(x2, yy(x2, z2), z2, 0, 1, 0, col), c = mb.vert(x3, yy(x3, z3), z3, 0, 1, 0, col), d = mb.vert(x4, yy(x4, z4), z4, 0, 1, 0, col);
    mb.quadUp(a, b, c, d);
  }
  const dashes = (e, off, dash, gap, w, s0, s1) => {
    for (let s = s0; s + dash <= s1; s += dash + gap) {
      pointAt(e.pts, e.cum, s, tmp); pointAt(e.pts, e.cum, s + dash, tmp2);
      let dx = tmp2[0] - tmp[0], dz = tmp2[1] - tmp[1];
      const l = Math.hypot(dx, dz) || 1;
      dx /= l; dz /= l;
      const nx_ = -dz, nz_ = dx;
      mb4(marksMB, tmp[0] + nx_ * (off + w / 2), tmp[1] + nz_ * (off + w / 2), tmp2[0] + nx_ * (off + w / 2), tmp2[1] + nz_ * (off + w / 2),
        tmp2[0] + nx_ * (off - w / 2), tmp2[1] + nz_ * (off - w / 2), tmp[0] + nx_ * (off - w / 2), tmp[1] + nz_ * (off - w / 2), Y_MARK, cMark);
    }
  };
  const landStrokes = [];
  W.bridges = [];
  W.roadHash = new SegHash(30, gx0, gz0);
  for (const e of edges) {
    const hw = e.width / 2, col = roadCol(e);
    { const mi = (e.pts.length >> 2) * 2, rc = rcOf(e.pts[mi], e.pts[mi + 1]); roadsMB = rc.roads; marksMB = rc.marks; }
    ribbon(roadsMB, e.pts, hw, Y_ROAD, col, 0, UVS);
    if (e.t <= 7) {
      ribbon(roadsMB, e.pts, 0.14, Y_ROAD + 0.012, cCurb, hw + 0.1, UVS);
      ribbon(roadsMB, e.pts, 0.14, Y_ROAD + 0.012, cCurb, -hw - 0.1, UVS);
    }
    for (let i = 0; i < e.pts.length / 2 - 1; i++) W.roadHash.add(e.pts[i * 2], e.pts[i * 2 + 1], e.pts[i * 2 + 2], e.pts[i * 2 + 3], e.idx * 1024 + Math.min(i, 1023));
    const ra = nodes[e.a].r + 1.5, rb = nodes[e.b2].r + 1.5;
    if (e.t <= 5 && e.len > 14) {
      const s0 = ra + 4.5, s1 = e.len - rb - 4.5;
      if (!e.o && e.width >= 6.2) dashes(e, 0, 3, 6, 0.15, s0, s1);
      else if (e.o && e.l >= 2 && e.width >= 6) for (let k = 1; k < e.l; k++) dashes(e, -hw + (k * e.width) / e.l, 3, 6, 0.15, s0, s1);
      if (e.len > 22) {
        for (const end of [0, 1]) {
          const nd = nodes[end ? e.b2 : e.a];
          if (nd.deg < 3) continue;
          const s = end ? e.len - rb - 1.6 : ra + 1.6;
          pointAt(e.pts, e.cum, s, tmp);
          const dx = tmp[2], dz = tmp[3], nx_ = -dz, nz_ = dx;
          for (let o = -hw + 0.55; o <= hw - 0.55; o += 1.0) {
            const cx = tmp[0] + nx_ * o, cz = tmp[1] + nz_ * o;
            mb4(marksMB, cx + nx_ * 0.25 - dx * 1.4, cz + nz_ * 0.25 - dz * 1.4, cx + nx_ * 0.25 + dx * 1.4, cz + nz_ * 0.25 + dz * 1.4,
              cx - nx_ * 0.25 + dx * 1.4, cz - nz_ * 0.25 + dz * 1.4, cx - nx_ * 0.25 - dx * 1.4, cz - nz_ * 0.25 - dz * 1.4, Y_MARK, cMark);
          }
        }
      }
    }
    if (e.b && hAt(e.pts[0], e.pts[1]) === 0 && hAt(e.pts[e.pts.length - 2], e.pts[e.pts.length - 1]) === 0) {
      const n = e.pts.length / 2;
      const ext = new Float32Array(e.pts.length);
      ext.set(e.pts);
      pointAt(e.pts, e.cum, 0, tmp); ext[0] -= tmp[2] * 4; ext[1] -= tmp[3] * 4;
      pointAt(e.pts, e.cum, e.len, tmp); ext[n * 2 - 2] += tmp[2] * 4; ext[n * 2 - 1] += tmp[3] * 4;
      const dw = hw + (e.t === 9 ? 0.5 : 1.6);
      ribbon(roadsMB, ext, dw, Y_AREA, cDeck, 0, UVS);
      for (const sgn of [1, -1]) {
        const line = offsetLine(ext, dw * sgn);
        for (let i = 0; i < line.length - 1; i++) {
          addWall(wallsMB, line[i], line[i + 1], -1.3, Y_AREA, cDeck);
          addWall(wallsMB, line[i], line[i + 1], Y_AREA, 1.0, cParapet);
        }
      }
      if (e.len > 45) {
        const k = Math.round(e.len / 42);
        for (let j = 1; j < k; j++) {
          pointAt(e.pts, e.cum, (e.len * j) / k, tmp);
          addBox(wallsMB, tmp[0], (WATER_Y - 1.3) / 2 - 0.3, tmp[1], 2.4, -WATER_Y - 0.7, dw * 2 + 0.6, cQuay, Math.atan2(-tmp[3], tmp[2]));
        }
      }
      landStrokes.push({ pts: ext, w: dw * 2 });
      if (e.len > 60) W.bridges.push(e);
    }
  }
  for (const nd of nodes) {
    if (!nd.deg) continue;
    roadsMB = rcOf(nd.x, nd.z).roads;
    const col = nd.t === 8 ? cPed : nd.t === 9 ? cFootB : nd.t === 6 ? cLiving : cAsph[0];
    const h0 = hAt(nd.x, nd.z), lift = h0 > 0 ? 0.1 : 0;
    const c = roadsMB.vert(nd.x, Y_ROAD + 0.004 + h0 + lift, nd.z, 0, 1, 0, col, nd.x * UVS, nd.z * UVS);
    const first = roadsMB.count;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, x = nd.x + Math.cos(a) * nd.r, z = nd.z + Math.sin(a) * nd.r;
      roadsMB.vert(x, Y_ROAD + 0.004 + hAt(x, z) + lift, z, 0, 1, 0, col, x * UVS, z * UVS);
    }
    for (let k = 0; k < 12; k++) roadsMB.triUp(c, first + k, first + ((k + 1) % 12));
  }
  W.roadHash.done();
  for (const c of rchunks.values()) {
    const ms = [add(c.roads.build(), M.roads), add(c.marks.build(), M.marks)].filter(Boolean);
    W.cull.push({ ms, x: c.sx / c.n, z: c.sz / c.n, r: 520, y: 0 });
  }

  // ---------- feux tricolores ----------
  {
    const sig = [];
    const S4 = W.roadHash.s, meta = W.roadHash.meta;
    for (let i = 0; i < CITY.signals.length; i += 2) {
      const x = CITY.signals[i] * U, z = -CITY.signals[i + 1] * U;
      let best = 7, bid = -1, bt = 0;
      W.roadHash.query(x, z, 8, (id) => {
        const e = edges[meta[id] >> 10];
        if (e.t > 7) return;
        const x1 = S4[id * 4], z1 = S4[id * 4 + 1], ex = S4[id * 4 + 2] - x1, ez = S4[id * 4 + 3] - z1;
        const t = clamp(((x - x1) * ex + (z - z1) * ez) / (ex * ex + ez * ez || 1), 0, 1);
        const d = Math.hypot(x - x1 - ex * t, z - z1 - ez * t);
        if (d < best) { best = d; bid = id; bt = t; }
      });
      if (bid < 0) continue;
      const e = edges[meta[bid] >> 10], si = meta[bid] & 1023;
      const ex = S4[bid * 4 + 2] - S4[bid * 4], ez = S4[bid * 4 + 3] - S4[bid * 4 + 1], l = Math.hypot(ex, ez) || 1;
      const phase = Math.abs(ez / l) > 0.707 ? 0 : 1;
      e.sigs.push({ s: e.cum[si] + bt * l, phase });
      const off = e.width / 2 + 0.7;
      sig.push({ x: x - (ez / l) * off, z: z + (ex / l) * off, phase });
    }
    const pole = new MB(false), dark = lin('#26282b');
    addBox(pole, 0, 1.7, 0, 0.12, 3.4, 0.12, dark);
    addBox(pole, 0, 3.05, 0, 0.3, 0.95, 0.3, dark);
    const poleGeo = pole.build();
    const lampGeo = new THREE.BoxGeometry(0.34, 0.2, 0.34);
    const im = new THREE.InstancedMesh(poleGeo, M.plain, sig.length);
    W.sigMats = { r: [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial()], g: [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial()] };
    const n0 = sig.filter((s) => s.phase === 0).length, n1 = sig.length - n0;
    const reds = [new THREE.InstancedMesh(lampGeo, W.sigMats.r[0], Math.max(1, n0)), new THREE.InstancedMesh(lampGeo, W.sigMats.r[1], Math.max(1, n1))];
    const greens = [new THREE.InstancedMesh(lampGeo, W.sigMats.g[0], Math.max(1, n0)), new THREE.InstancedMesh(lampGeo, W.sigMats.g[1], Math.max(1, n1))];
    const m4 = new THREE.Matrix4(), cnt = [0, 0];
    sig.forEach((s, i) => {
      const y = hAt(s.x, s.z);
      m4.makeTranslation(s.x, y, s.z); im.setMatrixAt(i, m4);
      const k = cnt[s.phase]++;
      m4.makeTranslation(s.x, y + 3.32, s.z); reds[s.phase].setMatrixAt(k, m4);
      m4.makeTranslation(s.x, y + 2.78, s.z); greens[s.phase].setMatrixAt(k, m4);
    });
    for (const m of [im, ...reds, ...greens]) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); scene.add(m); }
    W.sigGreen = -1;
    W.setSignals = (g) => {
      W.sigGreen = g;
      for (const k of [0, 1]) {
        W.sigMats.g[k].color.setRGB(g === k ? 0.1 : 0.02, g === k ? 1.0 : 0.09, g === k ? 0.35 : 0.04);
        W.sigMats.r[k].color.setRGB(g === k ? 0.12 : 1.0, 0.02, 0.02);
      }
    };
    W.setSignals(0);
  }

  // ---------- masque terre / eau (2 m par pixel) ----------
  {
    const RES = 2, cw = Math.ceil((gx1 - gx0) / RES), chh = Math.ceil((gz1 - gz0) / RES);
    const cv = document.createElement('canvas');
    cv.width = cw; cv.height = chh;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000'; g.fillRect(0, 0, cw, chh);
    g.fillStyle = '#fff'; g.strokeStyle = '#fff';
    const X = (x) => (x - gx0) / RES, Z = (z) => (z - gz0) / RES;
    for (const poly of CITY.land) {
      g.beginPath();
      for (const rg of poly) {
        const pts = ringPts(rg);
        pts.forEach((p, i) => (i ? g.lineTo(X(p.x), Z(p.y)) : g.moveTo(X(p.x), Z(p.y))));
        g.closePath();
      }
      g.fill('evenodd');
    }
    g.lineCap = 'butt'; g.lineJoin = 'round';
    for (const s of landStrokes) {
      g.lineWidth = (s.w + 1.2) / RES;
      g.beginPath();
      for (let i = 0; i < s.pts.length; i += 2) (i ? g.lineTo(X(s.pts[i]), Z(s.pts[i + 1])) : g.moveTo(X(s.pts[i]), Z(s.pts[i + 1])));
      g.stroke();
    }
    const d = g.getImageData(0, 0, cw, chh).data;
    const mask = new Uint8Array(cw * chh);
    for (let i = 0; i < mask.length; i++) mask[i] = d[i * 4] > 100 ? 1 : 0;
    W.isLand = (x, z) => {
      const ix = Math.floor((x - gx0) / RES), iz = Math.floor((z - gz0) / RES);
      if (ix < 0 || iz < 0 || ix >= cw || iz >= chh) return true;
      return mask[iz * cw + ix] === 1;
    };
  }

  // ---------- bâtiments ----------
  const CH = 300;
  const chunks = new Map();
  const chunk = (x, z) => {
    const k = Math.floor((x - gx0) / CH) + ',' + Math.floor((z - gz0) / CH);
    let c = chunks.get(k);
    if (!c) { c = { plain: new MB(false), roof: new MB(true), up: T.facades.map(() => new MB(true)), gr: T.shops.map(() => new MB(true)), sx: 0, sz: 0, n: 0, ymax: 0 }; chunks.set(k, c); }
    return c;
  };
  W.chunk = chunk;
  const PAL = ['#d9c7a3', '#cdb891', '#e0d2b4', '#c9a886', '#d4b39a', '#e3d9c6', '#bfae93', '#d8c0a0', '#c8b9a2', '#e6cfae', '#d6b98f', '#cfa98a'].map((h) => lin(h));
  const PAL_OLD = ['#e2b48c', '#d9a27c', '#e8c59a', '#cf8f6e', '#e6cfa0', '#d7a98a', '#c98a6a', '#edd9b0', '#e0b08f', '#d99a84', '#ecc27e'].map((h) => lin(h));
  const PAL_CR = ['#e3d3ae', '#d8c398', '#ead9b8', '#d2b98f', '#dcc7a6', '#c9b28c', '#e6d0a2', '#d9bf9c'].map((h) => lin(h));
  const PAL_STONE = ['#dccfb2', '#e2d7be', '#d3c6a8'].map((h) => lin(h));
  const PAL_MOD = ['#b9b4aa', '#a9aeb3', '#c5c0b6'].map((h) => lin(h));
  const ROOF = ['#a8553c', '#b46043', '#9b4f3a', '#bc6a4a', '#a55d43'].map((h) => lin(h));
  const ROOF_Z = ['#777c82', '#84878c', '#676c71'].map((h) => lin(h));
  const ROOF_S = ['#4f5863', '#59616b', '#474f59'].map((h) => lin(h));
  const cChim = lin('#8a6a58');
  const FLOOR = [3.1, 2.9, 3.3, 3.9], BAY = [2.7, 2.5, 3.2, 3.4];
  const RUV = 1 / 3.2;
  const walls = (W.walls = new SegHash(10, gx0, gz0));
  // contour élargi (débord de toit)
  const grow = (pts, d) => {
    const n = pts.length, out = [], sgn = area2(pts) > 0 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n];
      let e1x = b.x - a.x, e1z = b.y - a.y, e2x = c.x - b.x, e2z = c.y - b.y;
      const l1 = Math.hypot(e1x, e1z) || 1, l2 = Math.hypot(e2x, e2z) || 1;
      e1x /= l1; e1z /= l1; e2x /= l2; e2z /= l2;
      let nx_ = (e1z + e2z) * sgn, nz_ = -(e1x + e2x) * sgn;
      const l = Math.hypot(nx_, nz_);
      if (l < 0.3) { out.push(new THREE.Vector2(b.x, b.y)); continue; }
      const k = Math.min(2, 2 / (l * l)) * d;
      out.push(new THREE.Vector2(b.x + (nx_ / l) * k * l * 0.5, b.y + (nz_ / l) * k * l * 0.5));
    }
    return out;
  };
  const roofSlope = (mb, outer, ins, eave, top, col) => {
    let faces;
    try { faces = THREE.ShapeUtils.triangulateShape(outer, [ins]); } catch (e) { return false; }
    if (!faces.length) return false;
    const base = mb.count;
    for (const p of outer) mb.vert(p.x, eave, p.y, 0, 1, 0, col, p.x * RUV, p.y * RUV);
    for (const p of ins) mb.vert(p.x, top, p.y, 0, 1, 0, col, p.x * RUV, p.y * RUV);
    for (const f of faces) mb.triUp(base + f[0], base + f[1], base + f[2]);
    return true;
  };
  W.groundOf = (pts) => {
    let lo = 1e9, hi = -1e9;
    for (const p of pts) { const h = hAt(p.x, p.y); if (h < lo) lo = h; if (h > hi) hi = h; }
    return [lo, hi - lo < 0.01 ? lo : hi - lo < 6 ? (lo + hi) / 2 : lo + 3];
  };
  let bi = 0;
  for (const b of CITY.b) {
    const h = b[0] * U, kind = b[1], rings = b[2], inset = b[3], zone = b[4] & 3, skip = b[4] & 28;
    const outer = ringPts(rings[0]);
    if (outer.length < 3) continue;
    const r = rng(7919 * ++bi);
    let cx = 0, cz = 0;
    for (const p of outer) { cx += p.x; cz += p.y; }
    cx /= outer.length; cz /= outer.length;
    // collisions (toujours), y compris pour les monuments dessinés autrement
    for (let k = 0; k < rings.length; k++) {
      const pts = k === 0 ? outer : ringPts(rings[k]);
      for (let i = 0; i < pts.length; i++) { const a = pts[i], q = pts[(i + 1) % pts.length]; if (Math.hypot(q.x - a.x, q.y - a.y) > 0.05) walls.add(a.x, a.y, q.x, q.y); }
    }
    if (skip) continue;
    const ch = chunk(cx, cz);
    ch.sx += cx; ch.sz += cz; ch.n++;
    const [y0, ref] = W.groundOf(outer);
    const top = ref + h;
    if (top > ch.ymax) ch.ymax = top;
    const north = cz < -1150 && zone === 0;
    const variant = kind === 2 ? 3 : kind === 3 || h > 34 ? 2 : zone === 1 && cz > -1000 && ref < 30 ? 1 : 0;
    const shade = 0.86 + r() * 0.22;
    const pal = variant === 3 ? PAL_STONE : variant === 2 ? PAL_MOD : variant === 1 ? PAL_OLD : north ? PAL_CR : PAL;
    const base = pal[Math.floor(r() * pal.length)];
    const wallCol = [base[0] * shade, base[1] * shade, base[2] * shade];
    const grCol = [wallCol[0] * 0.8 + 0.06, wallCol[1] * 0.8 + 0.06, wallCol[2] * 0.8 + 0.06];
    const roofPal = variant === 3 ? ROOF_S : variant === 2 || kind === 4 ? ROOF_Z : ROOF;
    const roofBase = roofPal[Math.floor(r() * roofPal.length)];
    const rs = 0.85 + r() * 0.25;
    const roofCol = [roofBase[0] * rs, roofBase[1] * rs, roofBase[2] * rs];
    let wallTop = top;
    let sloped = false;
    if (inset) {
      const ins = ringPts(inset[1]), rise = Math.min(inset[0] * U * (variant === 3 ? 1.5 : 1), h * 0.3);
      const eaves = grow(outer, 0.32);
      if (ins.length >= 3 && roofSlope(ch.roof, eaves, ins, top - rise, top, roofCol)) {
        sloped = true; wallTop = top - rise;
        addFlat(ch.roof, [inset[1]], top, [roofCol[0] * 0.92, roofCol[1] * 0.92, roofCol[2] * 0.92], RUV);
        if (Q.detail && h > 9 && r() < 0.55) {
          const nc = 1;
          for (let k = 0; k < nc; k++) {
            const i = Math.floor(r() * ins.length), a = ins[i], q = ins[(i + 1) % ins.length], t = 0.2 + r() * 0.6;
            addBox(ch.plain, a.x + (q.x - a.x) * t, top + 0.5, a.y + (q.y - a.y) * t, 0.75, 1.5, 1.25, cChim, Math.atan2(-(q.y - a.y), q.x - a.x));
          }
        }
      }
    }
    if (!sloped) addFlat(ch.roof, rings, top, roofCol, RUV);
    const textured = kind !== 4 && wallTop - y0 >= 7;
    const gTop = textured ? ref + Math.min(variant === 3 ? 5 : 4.3, h * 0.4) : y0;
    const floors = Math.max(1, Math.round((wallTop - gTop) / FLOOR[variant]));
    for (let k = 0; k < rings.length; k++) {
      const pts = k === 0 ? outer : ringPts(rings[k]);
      if (pts.length < 3) continue;
      const a2 = area2(pts);
      if (k === 0 ? a2 > 0 : a2 < 0) pts.reverse();
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], q = pts[(i + 1) % pts.length];
        const L = Math.hypot(q.x - a.x, q.y - a.y);
        if (L < 0.05) continue;
        if (!textured || L < 1.8) { addWall(ch.plain, a, q, y0, wallTop, wallCol); continue; }
        const bays = Math.max(1, Math.round(L / BAY[variant]));
        const u0 = Math.floor(r() * 4) / 4, v0 = Math.floor(r() * 4) / 4;
        addWall(ch.up[variant], a, q, gTop, wallTop, wallCol, u0, u0 + bays / 4, v0, v0 + floors / 4);
        if (L < 3.2) addWall(ch.plain, a, q, y0, gTop, grCol);
        else {
          const g = ch.gr[variant === 3 ? 2 : variant === 1 ? 1 : 0];
          const gb = Math.max(1, Math.round(L / (variant === 3 ? 4 : 4.6))), gu = Math.floor(r() * 4) / 4;
          addWall(g, a, q, y0, gTop, grCol, gu, gu + gb / 4, 0, 1);
          const cc = g.c, k0 = (g.count - 4) * 3;
          for (let w = 0; w < 6; w++) cc[k0 + w] *= 0.72;
        }
      }
    }
  }
  // volumes détaillés OpenStreetMap (building:part)
  for (const p of CITY.p || []) {
    const h = p[0] * U, mh = p[1] * U, kind = p[2], rings = p[3], rsh = p[4], rh = p[5] * U;
    const outer = ringPts(rings[0]);
    if (outer.length < 3) continue;
    const r = rng(104729 * ++bi);
    let cx = 0, cz = 0;
    for (const q of outer) { cx += q.x; cz += q.y; }
    cx /= outer.length; cz /= outer.length;
    const ch = chunk(cx, cz);
    ch.sx += cx; ch.sz += cz; ch.n++;
    const g0 = hAt(cx, cz);
    const sb = PAL_STONE[Math.floor(r() * 3)], sh = 0.9 + r() * 0.15;
    const col = [sb[0] * sh, sb[1] * sh, sb[2] * sh];
    const rb = h - mh < 7 && !rsh ? [col[0] * 0.95, col[1] * 0.95, col[2] * 0.95] : ROOF_S[Math.floor(r() * 3)];
    const wallTop = g0 + (rsh ? h - rh : h), yb = g0 + mh;
    if (g0 + h > ch.ymax) ch.ymax = g0 + h;
    const textured = kind !== 1 && mh < 0.5 && wallTop - yb >= 9;
    const floors = Math.max(1, Math.round((wallTop - yb) / 3.9));
    for (let k = 0; k < rings.length; k++) {
      const pts = k === 0 ? outer : ringPts(rings[k]);
      if (pts.length < 3) continue;
      const a2 = area2(pts);
      if (k === 0 ? a2 > 0 : a2 < 0) pts.reverse();
      if (wallTop - yb < 0.15) continue;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], q = pts[(i + 1) % pts.length];
        const L = Math.hypot(q.x - a.x, q.y - a.y);
        if (L < 0.05) continue;
        if (!textured || L < 2) addWall(ch.plain, a, q, yb, wallTop, col);
        else { const bays = Math.max(1, Math.round(L / 3.4)); addWall(ch.up[3], a, q, yb, wallTop, col, 0, bays / 4, 0, floors / 4); }
      }
    }
    if (rsh && rh > 0.3) {
      const apex = ch.roof.vert(cx, g0 + h, cz, 0, 1, 0, rb, cx * RUV, cz * RUV);
      for (let i = 0; i < outer.length; i++) {
        const a = outer[i], q = outer[(i + 1) % outer.length];
        const ia = ch.roof.vert(a.x, wallTop, a.y, 0, 1, 0, rb, a.x * RUV, a.y * RUV), ib = ch.roof.vert(q.x, wallTop, q.y, 0, 1, 0, rb, q.x * RUV, q.y * RUV);
        ch.roof.triUp(ia, ib, apex);
      }
    } else addFlat(ch.roof, rings, g0 + h, rb, RUV);
  }
  // maquette réelle (CityGML de la Métropole) : Hôtel de Ville, Opéra, musée des Beaux-Arts, immeubles des Terreaux
  for (const R of CITY.real || []) {
    const P = R.p, n = P.length / 3;
    let cx = 0, cz = 0;
    for (let i = 0; i < n; i++) { cx += P[i * 3] * U; cz -= P[i * 3 + 1] * U; }
    cx /= n; cz /= n;
    const ch = chunk(cx, cz);
    ch.sx += cx; ch.sz += cz; ch.n++;
    const g0 = hAt(cx, cz);
    const hero = /HOTEL_DE_VILLE|MUSEE|OPERA/.test(R.n), opera = /OPERA/.test(R.n);
    const r = rng(15485863 * ++bi);
    const sb = hero ? PAL_STONE[Math.floor(r() * 3)] : PAL[Math.floor(r() * PAL.length)], sh = 0.92 + r() * 0.14;
    const wcol = [sb[0] * sh, sb[1] * sh, sb[2] * sh];
    const rcolB = opera ? lin('#20262d') : hero ? ROOF_S[Math.floor(r() * 3)] : ROOF[Math.floor(r() * ROOF.length)];
    const X = (i) => P[i * 3] * U, Z = (i) => -P[i * 3 + 1] * U, Y = (i) => g0 + P[i * 3 + 2] * U;
    for (let i = 0; i < n; i++) if (Y(i) > ch.ymax) ch.ymax = Y(i);
    const variant = hero ? 3 : 0, mbW = ch.up[variant], fl = FLOOR[variant] * 4, bw = BAY[variant] * 4;
    for (let k = 0; k < R.w.length; k += 3) {
      const a = R.w[k], b2 = R.w[k + 1], c = R.w[k + 2];
      const ux = X(b2) - X(a), uy = Y(b2) - Y(a), uz = Z(b2) - Z(a), vx = X(c) - X(a), vy = Y(c) - Y(a), vz = Z(c) - Z(a);
      let nx_ = uy * vz - uz * vy, ny_ = uz * vx - ux * vz, nz_ = ux * vy - uy * vx;
      const l = Math.hypot(nx_, ny_, nz_);
      if (l < 1e-6) continue;
      nx_ /= l; ny_ /= l; nz_ /= l;
      const hl = Math.hypot(nx_, nz_);
      if (hl < 0.5 || opera) {
        const col = opera ? lin('#c9c0aa') : wcol;
        const i0 = ch.plain.vert(X(a), Y(a), Z(a), nx_, ny_, nz_, col), i1 = ch.plain.vert(X(b2), Y(b2), Z(b2), nx_, ny_, nz_, col), i2 = ch.plain.vert(X(c), Y(c), Z(c), nx_, ny_, nz_, col);
        ch.plain.tri(i0, i1, i2); ch.plain.tri(i0, i2, i1);
        continue;
      }
      const tx = -nz_ / hl, tz = nx_ / hl;
      const uv = (i) => [(X(i) * tx + Z(i) * tz) / bw, (Y(i) - g0) / fl];
      const [u0, v0] = uv(a), [u1, v1] = uv(b2), [u2, v2] = uv(c);
      const i0 = mbW.vert(X(a), Y(a), Z(a), nx_, ny_, nz_, wcol, u0, v0), i1 = mbW.vert(X(b2), Y(b2), Z(b2), nx_, ny_, nz_, wcol, u1, v1), i2 = mbW.vert(X(c), Y(c), Z(c), nx_, ny_, nz_, wcol, u2, v2);
      mbW.tri(i0, i1, i2); mbW.tri(i0, i2, i1);
    }
    const rb = ch.roof.count;
    for (let i = 0; i < n; i++) ch.roof.vert(X(i), Y(i), Z(i), 0, 1, 0, rcolB, X(i) * RUV, Z(i) * RUV);
    for (let k = 0; k < R.r.length; k += 3) ch.roof.tri(rb + R.r[k], rb + R.r[k + 1], rb + R.r[k + 2]);
  }

  buildMonuments(CITY, W, Q, { chunk, PAL_STONE, ROOF, ROOF_S, RUV, walls, scene });

  for (const c of chunks.values()) {
    if (!c.n) continue;
    const cxm = c.sx / c.n, czm = c.sz / c.n;
    const ms = [add(c.plain.build(), M.mon, { cast: true }), add(c.roof.build(), M.roof, { cast: true })];
    c.up.forEach((mb, i) => ms.push(add(mb.build(), M.up[i], { cast: true })));
    c.gr.forEach((mb, i) => ms.push(add(mb.build(), M.gr[i], { cast: true })));
    W.cull.push({ ms: ms.filter(Boolean), x: cxm, z: czm, r: CH, y: c.ymax });
  }
  add(wallsMB.build(), M.walls);

  // ---------- arbres ----------
  {
    const crownGeo = new THREE.IcosahedronGeometry(1, Q.treeDetail);
    crownGeo.computeVertexNormals();
    const trunkGeo = new THREE.CylinderGeometry(0.15, 0.24, 1, 5, 1, true);
    trunkGeo.translate(0, 0.5, 0);
    const crownMat = new THREE.MeshLambertMaterial({ flatShading: true });
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x6b5a4a });
    const shGeo = new THREE.PlaneGeometry(1, 1); shGeo.rotateX(-Math.PI / 2);
    M.treeShadow = new THREE.MeshBasicMaterial({ map: T.glow, color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    const cells = new Map();
    const step = Q.detail ? 1 : 2;
    for (let i = 0; i < CITY.trees.length; i += 2) {
      const x = CITY.trees[i] * U, z = -CITY.trees[i + 1] * U;
      if (!W.isLand(x, z)) continue;
      if (step > 1 && hAt(x, z) > 0 && (i / 2) % step) continue;
      walls.add(x, z, x, z);
      const k = Math.floor((x - gx0) / 350) + ',' + Math.floor((z - gz0) / 350);
      let c = cells.get(k);
      if (!c) { c = []; cells.set(k, c); }
      c.push(x, z);
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
    const r = rng(99);
    for (const c of cells.values()) {
      const n = c.length / 2;
      const crowns = new THREE.InstancedMesh(crownGeo, crownMat, n), trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, n), shs = new THREE.InstancedMesh(shGeo, M.treeShadow, n);
      let sx = 0, sz = 0, ym = 0;
      for (let i = 0; i < n; i++) {
        const x = c[i * 2], z = c[i * 2 + 1], y = hAt(x, z);
        sx += x; sz += z; if (y > ym) ym = y;
        const th = 2.4 + r() * 1.8, ry = 2.8 + r() * 2.4, rx = 2.0 + r() * 1.7;
        q.setFromAxisAngle(up, r() * 6.28);
        m4.compose(p.set(x, y - 0.4, z), q, s.set(1, th + 1.0, 1)); trunks.setMatrixAt(i, m4);
        m4.compose(p.set(x, y + th + ry * 0.72, z), q, s.set(rx, ry, rx)); crowns.setMatrixAt(i, m4);
        m4.compose(p.set(x, y + 0.1, z), q, s.set(y > 0 ? 0.01 : rx * 3.4, 1, y > 0 ? 0.01 : rx * 3.4)); shs.setMatrixAt(i, m4);
        if (r() < 0.22) col.setHSL(0.1 + r() * 0.05, 0.6, 0.45 + r() * 0.08, THREE.SRGBColorSpace);
        else col.setHSL(0.23 + r() * 0.08, 0.36 + r() * 0.14, 0.3 + r() * 0.12, THREE.SRGBColorSpace);
        crowns.setColorAt(i, col);
      }
      crowns.castShadow = Q.shadows;
      for (const m of [crowns, trunks, shs]) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); }
      shs.renderOrder = 1;
      scene.add(crowns, trunks, shs);
      W.cull.push({ ms: [crowns, trunks, shs], x: sx / n, z: sz / n, r: 350, y: ym + 12, tree: true });
    }
  }

  // ---------- lampadaires ----------
  {
    const n = CITY.lamps.length / 2;
    const poleGeo = new THREE.BoxGeometry(0.14, 6.6, 0.14); poleGeo.translate(0, 3.3, 0);
    const headGeo = new THREE.BoxGeometry(0.55, 0.16, 0.55); headGeo.translate(0, 6.7, 0);
    const poolGeo = new THREE.PlaneGeometry(1, 1); poolGeo.rotateX(-Math.PI / 2);
    M.lampHead = new THREE.MeshBasicMaterial({ color: 0x222222 });
    M.pool = new THREE.MeshBasicMaterial({ map: T.glow, color: 0xffb060, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    M.halo = new THREE.PointsMaterial({ map: T.glow, color: 0xffc27a, size: 4.2, sizeAttenuation: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshLambertMaterial({ color: 0x2c2e30 }), n);
    const heads = new THREE.InstancedMesh(headGeo, M.lampHead, n);
    const pools = new THREE.InstancedMesh(poolGeo, M.pool, n);
    const hp = new Float32Array(n * 3);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const x = CITY.lamps[i * 2] * U, z = -CITY.lamps[i * 2 + 1] * U, y = hAt(x, z);
      m4.makeTranslation(x, y, z); poles.setMatrixAt(i, m4); heads.setMatrixAt(i, m4);
      m4.makeScale(17, 1, 17).setPosition(x, y + (y > 0 ? 0.5 : 0.1), z); pools.setMatrixAt(i, m4);
      hp[i * 3] = x; hp[i * 3 + 1] = y + 6.6; hp[i * 3 + 2] = z;
    }
    const hg = new THREE.BufferGeometry();
    hg.setAttribute('position', new THREE.BufferAttribute(hp, 3));
    const halos = new THREE.Points(hg, M.halo);
    pools.renderOrder = 2; halos.renderOrder = 3;
    for (const m of [poles, heads, pools]) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); }
    pools.visible = halos.visible = false;
    W.pools = pools; W.halos = halos;
    scene.add(poles, heads, pools, halos);
  }

  walls.done();

  // silhouettes lointaines de la Part-Dieu
  const sk = new THREE.Group();
  W.skyMat = new THREE.MeshBasicMaterial({ color: 0x8090a0, fog: false });
  const crayon = new THREE.Mesh(new THREE.CylinderGeometry(19, 19, 142, 16), W.skyMat); crayon.position.set(2150, 71, -230);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(19, 23, 4), W.skyMat); tip.position.set(2150, 153.5, -230); tip.rotation.y = Math.PI / 4;
  const incity = new THREE.Mesh(new THREE.BoxGeometry(34, 170, 34), W.skyMat); incity.position.set(1930, 85, -330);
  const spire = new THREE.Mesh(new THREE.BoxGeometry(3, 32, 3), W.skyMat); spire.position.set(1940, 186, -330);
  const tolyon = new THREE.Mesh(new THREE.BoxGeometry(40, 168, 30), W.skyMat); tolyon.position.set(2260, 84, -120);
  const oxy = new THREE.Mesh(new THREE.BoxGeometry(28, 115, 28), W.skyMat); oxy.position.set(2040, 57, -290);
  sk.add(crayon, tip, incity, spire, tolyon, oxy);
  scene.add(sk);
  W.haze = [];
  return W;
}
