import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pointAt, angDiff, rng } from './util.js';

const CLOTHES = ['#2b3a55', '#5a2f2f', '#3d4a3a', '#c9c2b0', '#1d1e22', '#7a6a55', '#8a2f3a', '#3a5f7a', '#d8d4cc', '#4a4a52', '#b58a3a', '#6b3f6a'];
const SKIN = ['#f0d0b4', '#e2b792', '#c99670', '#a9744f', '#7d5237', '#5a3a28'];

function part(geo, shade) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g.attributes.uv) g.deleteAttribute('uv');
  const n = g.attributes.position.count, a = new Float32Array(n * 3).fill(shade);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

// Piétons : silhouettes simples qui marchent sur les trottoirs et les rues piétonnes, et s'écartent des voitures
export class Peds {
  constructor(scene, W, count, Q) {
    this.W = W; this.n = count; this.active = count; this.r = rng(555);
    const body = mergeGeometries([
      part(new THREE.BoxGeometry(0.44, 0.62, 0.26).translate(0, 1.16, 0), 1),
      part(new THREE.BoxGeometry(0.16, 0.86, 0.2).translate(0.11, 0.43, 0), 0.38),
      part(new THREE.BoxGeometry(0.16, 0.86, 0.2).translate(-0.11, 0.43, 0), 0.38),
      part(new THREE.BoxGeometry(0.1, 0.56, 0.12).translate(0.28, 1.15, 0), 0.9),
      part(new THREE.BoxGeometry(0.1, 0.56, 0.12).translate(-0.28, 1.15, 0), 0.9),
    ]);
    const head = part(new THREE.IcosahedronGeometry(0.13, 1).translate(0, 1.62, 0), 1);
    const N = Math.max(1, count);
    this.bodies = new THREE.InstancedMesh(body, new THREE.MeshLambertMaterial({ vertexColors: true }), N);
    this.heads = new THREE.InstancedMesh(head, new THREE.MeshLambertMaterial({ vertexColors: true }), N);
    this.bodies.frustumCulled = this.heads.frustumCulled = false;
    this.bodies.castShadow = Q.shadows;
    const col = new THREE.Color();
    this.list = [];
    for (let i = 0; i < count; i++) {
      this.list.push({ e: null, dir: 1, s: 0, off: 0, v: 1.2 + this.r() * 0.5, x: 0, z: 0, h: 0, ph: this.r() * 6, dodge: 0, sc: 0.92 + this.r() * 0.16 });
      this.bodies.setColorAt(i, col.set(CLOTHES[Math.floor(this.r() * CLOTHES.length)]));
      this.heads.setColorAt(i, col.set(SKIN[Math.floor(this.r() * SKIN.length)]));
    }
    scene.add(this.bodies, this.heads);
    this.cand = W.edges.filter((e) => e.t >= 2 && e.t <= 8 && e.len > 12);
    this.pedCand = this.cand.filter((e) => e.t === 8 || e.t === 6);
    this.und = W.nodes.map(() => []);
    for (const e of W.edges) { if (e.t < 2) continue; this.und[e.a].push({ e: e.idx, dir: 1 }); this.und[e.b2].push({ e: e.idx, dir: -1 }); }
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.p = new THREE.Vector3(); this.s3 = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0);
    this.tmp = [0, 0, 0, 0];
    this.off = new THREE.Matrix4().makeTranslation(0, -300, 0);
  }

  lane(p) {
    const e = p.e, hw = e.width / 2;
    p.base = e.t === 8 ? (this.r() * 2 - 1) * Math.max(0.3, hw - 0.9) : (this.r() < 0.5 ? 1 : -1) * (hw + 0.9 + this.r() * 0.9);
  }

  spawn(p, px, pz, first) {
    const W = this.W;
    for (let tries = 0; tries < 30; tries++) {
      const list = this.r() < 0.55 && this.pedCand.length ? this.pedCand : this.cand;
      const e = list[Math.floor(this.r() * list.length)];
      const s = this.r() * e.len;
      pointAt(e.pts, e.cum, s, this.tmp);
      const d = Math.hypot(this.tmp[0] - px, this.tmp[1] - pz);
      if (d < (first ? 12 : 55) || d > 170) continue;
      if (!W.isLand(this.tmp[0], this.tmp[1])) continue;
      p.e = e; p.dir = this.r() < 0.5 ? 1 : -1; p.s = p.dir > 0 ? s : e.len - s;
      this.lane(p); p.off = p.base; p.dodge = 0;
      this.place(p);
      p.x = p.tx; p.z = p.tz; p.h = p.th;
      return;
    }
    p.e = null;
  }

  place(p) {
    const e = p.e, t = this.tmp;
    pointAt(e.pts, e.cum, p.dir > 0 ? p.s : e.len - p.s, t);
    const dx = t[2] * p.dir, dz = t[3] * p.dir;
    p.tx = t[0] - dz * p.off; p.tz = t[1] + dx * p.off;
    p.th = Math.atan2(dx, dz);
  }

  scare(x, z, r) {
    for (const p of this.list) if (p.e && Math.hypot(p.x - x, p.z - z) < r) p.dodge = 1.2;
  }

  update(dt, player) {
    const W = this.W, sp = Math.hypot(player.vx, player.vz);
    for (let i = 0; i < this.list.length; i++) {
      const p = this.list[i];
      if (i >= this.active) { p.e = null; }
      else if (!p.e) this.spawn(p, player.x, player.z, false);
      if (!p.e) { this.bodies.setMatrixAt(i, this.off); this.heads.setMatrixAt(i, this.off); continue; }
      const dx = p.x - player.x, dz = p.z - player.z, d = Math.hypot(dx, dz);
      if (d > 200) { this.spawn(p, player.x, player.z, false); if (!p.e) continue; }
      // s'écarte d'une voiture qui arrive
      if (d < 5 + sp * 0.55 && sp > 2.5) {
        const along = -(dx * player.vx + dz * player.vz) / (sp || 1);
        const side = dx * -player.vz + dz * player.vx;
        if (along < 2 && Math.abs(side) / (sp || 1) < 2.6) { p.dodge = 0.9; p.dside = side >= 0 ? 1 : -1; p.dvx = (-player.vz / sp) * p.dside; p.dvz = (player.vx / sp) * p.dside; }
      }
      let speed = p.v;
      if (p.dodge > 0) {
        p.dodge -= dt;
        if (p.dvx !== undefined && d < 9) { p.x += p.dvx * 4.5 * dt; p.z += p.dvz * 4.5 * dt; }
        speed = p.v * 2.2;
      }
      p.s += speed * dt;
      p.ph += speed * dt * 4.2;
      if (p.s >= p.e.len) {
        const node = p.dir > 0 ? p.e.b2 : p.e.a, adj = this.und[node];
        const opts = adj.filter((a) => a.e !== p.e.idx);
        const pick = opts.length ? opts[Math.floor(this.r() * opts.length)] : adj[0];
        if (!pick) { p.e = null; continue; }
        const was8 = p.e.t === 8;
        p.e = W.edges[pick.e]; p.dir = pick.dir; p.s = 0;
        if (was8 !== (p.e.t === 8) || p.e.t === 8) this.lane(p); else p.base = Math.sign(p.base || 1) * (p.e.width / 2 + 0.9 + this.r() * 0.9);
      }
      p.off += (p.base - p.off) * Math.min(1, dt * 1.5);
      this.place(p);
      const k = Math.min(1, dt * (p.dodge > 0 ? 2 : 4));
      p.x += (p.tx - p.x) * k; p.z += (p.tz - p.z) * k;
      p.h += angDiff(p.th, p.h) * Math.min(1, dt * 5);
      // ne reste jamais sous la voiture
      if (d < 1.5 && d > 1e-3) { p.x += (dx / d) * (1.5 - d); p.z += (dz / d) * (1.5 - d); }
      const bob = Math.abs(Math.sin(p.ph)) * 0.045;
      this.q.setFromAxisAngle(this.up, p.h + Math.sin(p.ph) * 0.06);
      this.m4.compose(this.p.set(p.x, W.hAt(p.x, p.z) + bob, p.z), this.q, this.s3.set(p.sc, p.sc, p.sc));
      this.bodies.setMatrixAt(i, this.m4); this.heads.setMatrixAt(i, this.m4);
    }
    this.bodies.instanceMatrix.needsUpdate = true; this.heads.instanceMatrix.needsUpdate = true;
  }
}
