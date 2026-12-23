import * as THREE from 'three';
import { pointAt, angDiff, rng, clamp } from './util.js';

const SPEED = [13, 12, 11, 9.5, 8.5, 8, 5, 4.5];
const COLORS = ['#e8e8e6', '#1b1c1f', '#8d9096', '#3a4046', '#27408b', '#7a1f24', '#c9c2b0', '#2f5d48', '#b9b9bb', '#555a61', '#d4d0c8', '#223344'];
const TYPES = ['citadine', 'berline', 'utilitaire', 'bus'];
const OFFMAP = new THREE.Matrix4().makeTranslation(0, -300, 0);

function fleet(scene, model, n, Q, glow) {
  const body = new THREE.InstancedMesh(model.body, new THREE.MeshLambertMaterial({ vertexColors: true }), Math.max(1, n));
  const det = new THREE.InstancedMesh(model.detailsWithWheels, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), Math.max(1, n));
  const shGeo = new THREE.PlaneGeometry(model.spec.W + 1.8, model.spec.L + 2); shGeo.rotateX(-Math.PI / 2); shGeo.translate(0, 0.09, 0);
  const sh = new THREE.InstancedMesh(shGeo, new THREE.MeshBasicMaterial({ map: glow, color: 0x000000, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 }), Math.max(1, n));
  sh.renderOrder = 1;
  for (const m of [body, det, sh]) { m.frustumCulled = false; for (let i = 0; i < Math.max(1, n); i++) m.setMatrixAt(i, OFFMAP); scene.add(m); }
  body.castShadow = det.castShadow = Q.shadows;
  return { body, det, sh, model };
}

export class Traffic {
  constructor(scene, geos, W, count, Q) {
    this.W = W; this.n = count; this.active = count; this.r = rng(321);
    this.cars = []; this.crash = 0; this.copCrash = 0;
    const kinds = [];
    for (let i = 0; i < count; i++) kinds.push(i % 11 === 5 ? 3 : i % 5 === 2 ? 2 : i % 2 === 0 ? 0 : 1);
    this.fleets = TYPES.map((t, k) => fleet(scene, geos[t], kinds.filter((x) => x === k).length, Q, geos.glow));
    const idx = [0, 0, 0, 0], col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const k = kinds[i], f = this.fleets[k];
      const c = { k, ti: idx[k]++, half: f.model.half, sm: k === 3 ? 0.78 : k === 2 ? 0.92 : 1, e: null, dir: 1, s: 0, v: 0, x: 0, z: 0, h: 0, tx: 0, tz: 0, th: 0, stun: 0, wait: 0, creep: 0 };
      this.cars.push(c);
      f.body.setColorAt(c.ti, col.set(k === 3 ? '#f1f1ee' : k === 2 ? (this.r() < 0.7 ? '#eeeeea' : '#c9c2b0') : COLORS[Math.floor(this.r() * COLORS.length)]));
    }
    for (const f of this.fleets) if (f.body.instanceColor) f.body.instanceColor.needsUpdate = true;
    // police
    this.copFleet = fleet(scene, geos.berline, 3, Q, geos.glow);
    for (let i = 0; i < 3; i++) this.copFleet.body.setColorAt(i, col.set('#f4f4f2'));
    this.copFleet.body.instanceColor.needsUpdate = true;
    this.barMat = new THREE.MeshBasicMaterial({ color: 0x1030ff });
    const barGeo = new THREE.BoxGeometry(1.0, 0.13, 0.3); barGeo.translate(0, 1.5, -0.3);
    const stripe = new THREE.BoxGeometry(1.83, 0.16, 2.6); stripe.translate(0, 0.74, -0.2);
    this.bars = new THREE.InstancedMesh(barGeo, this.barMat, 3);
    this.stripes = new THREE.InstancedMesh(stripe, new THREE.MeshLambertMaterial({ color: 0x1c3fa8 }), 3);
    for (const m of [this.bars, this.stripes]) { m.frustumCulled = false; for (let i = 0; i < 3; i++) m.setMatrixAt(i, OFFMAP); scene.add(m); }
    this.cops = [0, 1, 2].map(() => ({ on: false, e: null, dir: 1, s: 0, v: 0, x: 0, z: 0, h: 0, tx: 0, tz: 0, th: 0, half: geos.berline.half, stun: 0 }));
    this.wanted = 0; this.bustT = 0; this.copNear = 1e9; this.pathT = 0; this.pEdge = null; this.pS = 0;
    this.dist = new Float32Array(W.nodes.length);
    this.und = W.nodes.map(() => []);
    for (const e of W.edges) { if (e.t > 8) continue; this.und[e.a].push({ e: e.idx, dir: 1, o: e.b2 }); this.und[e.b2].push({ e: e.idx, dir: -1, o: e.a }); }
    // phares
    this.lights = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xfff2cf, size: 1.5, sizeAttenuation: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.lp = new Float32Array((Math.max(1, count) + 3) * 6);
    this.lights.geometry.setAttribute('position', new THREE.BufferAttribute(this.lp, 3));
    this.lights.frustumCulled = false; this.lights.visible = false;
    scene.add(this.lights);
    this.cand = W.edges.filter((e) => e.t <= 7 && e.t !== 6 && e.len > 18);
    this.busCand = this.cand.filter((e) => e.t <= 3);
    this.q2 = new THREE.Quaternion(); this.xAxis = new THREE.Vector3(1, 0, 0);
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.p = new THREE.Vector3(); this.sc = new THREE.Vector3(1, 1, 1); this.up = new THREE.Vector3(0, 1, 0);
    this.tmp = [0, 0, 0, 0];
  }

  setLamp(texture, k) {
    const m = this.lights.material;
    if (m.map !== texture) { m.map = texture; m.needsUpdate = true; }
    m.opacity = k;
    this.lights.visible = k > 0.05;
  }

  spawn(c, px, pz, anywhere) {
    const W = this.W, list = c.k === 3 && this.busCand.length ? this.busCand : this.cand;
    for (let tries = 0; tries < 40; tries++) {
      const e = list[Math.floor(this.r() * list.length)];
      const s = this.r() * e.len;
      pointAt(e.pts, e.cum, s, this.tmp);
      const d = Math.hypot(this.tmp[0] - px, this.tmp[1] - pz);
      if (d < (anywhere ? 60 : 130) || d > 330) continue;
      if (this.tmp[0] < W.minX || this.tmp[0] > W.maxX || this.tmp[1] < W.minZ || this.tmp[1] > W.maxZ) continue;
      let ok = true;
      for (const o of this.cars) if (o !== c && o.e && Math.hypot(o.x - this.tmp[0], o.z - this.tmp[1]) < 16 + c.half) { ok = false; break; }
      if (!ok) continue;
      c.e = e; c.dir = e.o ? 1 : this.r() < 0.5 ? 1 : -1; c.s = c.dir > 0 ? s : e.len - s;
      c.v = SPEED[e.t] * 0.7 * c.sm; c.stun = 0; c.wait = 0;
      this.target(c, true);
      c.x = c.tx; c.z = c.tz; c.h = c.th;
      return true;
    }
    c.e = null;
    return false;
  }

  target(c, lane) {
    const e = c.e, t = this.tmp;
    pointAt(e.pts, e.cum, c.dir > 0 ? c.s : e.len - c.s, t);
    const dx = t[2] * c.dir, dz = t[3] * c.dir;
    const off = !lane ? 0 : e.o ? (e.l >= 2 ? e.width * 0.2 : 0) : Math.min(e.width * 0.24, 2.6);
    c.tx = t[0] - dz * off; c.tz = t[1] + dx * off;
    c.th = Math.atan2(dx, dz);
  }

  next(c) {
    const W = this.W, e = c.e;
    const node = W.nodes[c.dir > 0 ? e.b2 : e.a];
    const opts = node.out.filter((o) => o.e !== e.idx);
    let pick = null;
    if (opts.length) {
      let best = -9;
      for (const o of opts) {
        const ne = W.edges[o.e];
        pointAt(ne.pts, ne.cum, o.dir > 0 ? 0.5 : ne.len - 0.5, this.tmp);
        const a = Math.atan2(this.tmp[2] * o.dir, this.tmp[3] * o.dir);
        let sc = Math.cos(angDiff(a, c.th)) + this.r() * 1.1 - (ne.t === 7 ? 0.8 : ne.t === 6 ? 1.2 : 0);
        if (c.k === 3) sc -= ne.t > 3 ? 1.5 : 0;
        if (sc > best) { best = sc; pick = o; }
      }
    } else {
      const back = node.out.find((o) => o.e === e.idx);
      if (back) pick = back;
    }
    if (!pick) return false;
    c.e = W.edges[pick.e]; c.dir = pick.dir; c.s = 0;
    return true;
  }

  // contact voiture (capsule) / joueur ; renvoie la vitesse d'impact
  contact(c, player) {
    const f0 = Math.sin(c.h), f1 = Math.cos(c.h);
    const t = clamp((player.x - c.x) * f0 + (player.z - c.z) * f1, -c.half, c.half);
    const qx = c.x + f0 * t, qz = c.z + f1 * t;
    const dx = qx - player.x, dz = qz - player.z, d = Math.hypot(dx, dz);
    if (d >= 2.4 || d < 1e-3 || player.sink > 0) return 0;
    const nx = dx / d, nz = dz / d, pen = 2.4 - d, heavy = c.half > 3 ? 1 : 0.6;
    player.x -= nx * pen * heavy; player.z -= nz * pen * heavy;
    c.x += nx * pen * (1 - heavy); c.z += nz * pen * (1 - heavy);
    const vn = player.vx * nx + player.vz * nz;
    if (vn > 0) { player.vx -= nx * vn * 1.25; player.vz -= nz * vn * 1.25; if (vn > player.impact) player.impact = vn; }
    c.stun = 1.6; c.v = 0;
    return Math.max(vn, 0.01);
  }

  honk(player) {
    for (const c of this.cars) if (c.e && Math.hypot(c.x - player.x, c.z - player.z) < 25) { c.creep = 2.5; c.wait = 0; }
  }

  update(dt, player) {
    const cars = this.cars, W = this.W, cops = this.cops;
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      if (i >= this.active) { c.e = null; continue; }
      if (!c.e) { this.spawn(c, player.x, player.z, false); continue; }
      const dp = Math.hypot(c.x - player.x, c.z - player.z);
      if (dp > 380) { this.spawn(c, player.x, player.z, false); continue; }
      if (c.stun > 0) { c.stun -= dt; c.v = 0; if (dp < 8) this.contact(c, player); continue; }
      const f0 = Math.sin(c.h), f1 = Math.cos(c.h);
      let blocked = false;
      const gap = 7 + c.v * 0.9 + c.half;
      const chk = (ox, oz, oh) => {
        const dx = ox - c.x, dz = oz - c.z;
        const fw = dx * f0 + dz * f1;
        if (fw < 1 || fw > gap + oh) return;
        if (Math.abs(dx * -f1 + dz * f0) < 1.9) blocked = true;
      };
      chk(player.x, player.z, 1);
      for (let j = 0; j < cars.length && !blocked; j++) if (j !== i && cars[j].e) chk(cars[j].x, cars[j].z, cars[j].half);
      for (let j = 0; j < 3 && !blocked; j++) if (cops[j].on) chk(cops[j].x, cops[j].z, 1);
      if (blocked && c.creep <= 0) { c.wait += dt; if (c.wait > 7) { c.creep = 2.5; c.wait = 0; } } else if (!blocked) c.wait = 0;
      if (c.creep > 0) { c.creep -= dt; blocked = false; }
      // feu rouge devant ?
      let red = false;
      const sg = c.e.sigs;
      for (let k = 0; k < sg.length; k++) {
        const ahead = (c.dir > 0 ? sg[k].s : c.e.len - sg[k].s) - c.s - c.half;
        if (ahead > 1.5 && ahead < 12 + c.v * 0.9 && W.sigGreen !== sg[k].phase) red = true;
      }
      let vt = blocked || red ? 0 : SPEED[c.e.t] * c.sm;
      if (vt > 0 && c.e.len - c.s < 9) vt = Math.min(vt, c.k === 3 ? 4 : 5.5);
      c.v += Math.max(-9 * dt, Math.min(3.2 * dt, vt - c.v));
      c.s += c.v * dt;
      if (c.s >= c.e.len) {
        const over = c.s - c.e.len;
        if (!this.next(c)) { this.spawn(c, player.x, player.z, false); continue; }
        c.s = Math.min(over, c.e.len);
      }
      this.target(c, true);
      const k = Math.min(1, dt * (c.k === 3 ? 3 : 5));
      c.x += (c.tx - c.x) * k; c.z += (c.tz - c.z) * k;
      c.h += angDiff(c.th, c.h) * Math.min(1, dt * (c.k === 3 ? 2.2 : 4));
      if (dp < 9 + c.half) { const hit = this.contact(c, player); if (hit > this.crash) this.crash = hit; }
    }
    this.updatePolice(dt, player);

    // matrices d'instances + phares
    let li = 0;
    const lp = this.lp;
    const put = (c, on, fl, ti) => {
      if (on) {
        const f0 = Math.sin(c.h), f1 = Math.cos(c.h), fr = c.half + 1.05, hy = c.half > 3 ? 1.0 : 0.72;
        const y = W.hAt(c.x, c.z);
        this.q.setFromAxisAngle(this.up, c.h);
        if (y > 0) {
          const pt = Math.atan2(W.hAt(c.x + f0 * 1.3, c.z + f1 * 1.3) - W.hAt(c.x - f0 * 1.3, c.z - f1 * 1.3), 2.6);
          this.q.multiply(this.q2.setFromAxisAngle(this.xAxis, -pt));
        }
        this.m4.compose(this.p.set(c.x, y, c.z), this.q, this.sc);
        for (const sx of [0.58, -0.58]) { lp[li++] = c.x + f0 * fr + f1 * sx; lp[li++] = y + hy; lp[li++] = c.z + f1 * fr - f0 * sx; }
      } else {
        this.m4.copy(OFFMAP);
        for (let k = 0; k < 6; k++) lp[li++] = k % 3 === 1 ? -300 : 0;
      }
      fl.body.setMatrixAt(ti, this.m4); fl.det.setMatrixAt(ti, this.m4); fl.sh.setMatrixAt(ti, this.m4);
    };
    for (const c of cars) put(c, !!c.e, this.fleets[c.k], c.ti);
    cops.forEach((c, i) => { put(c, c.on, this.copFleet, i); this.bars.setMatrixAt(i, this.m4); this.stripes.setMatrixAt(i, this.m4); });
    for (const f of [...this.fleets, this.copFleet]) { f.body.instanceMatrix.needsUpdate = true; f.det.instanceMatrix.needsUpdate = true; f.sh.instanceMatrix.needsUpdate = true; }
    this.bars.instanceMatrix.needsUpdate = true; this.stripes.instanceMatrix.needsUpdate = true;
    this.lights.geometry.attributes.position.needsUpdate = true;
    const ph = (performance.now() / 180) | 0;
    this.barMat.color.setHex(ph % 2 ? 0x1030ff : 0xbfd0ff);
  }

  // champ de distances (le long des rues) depuis la position du joueur
  pathfind(player) {
    const W = this.W, S4 = W.roadHash.s, meta = W.roadHash.meta;
    let best = 60, bid = -1, bt = 0;
    W.roadHash.query(player.x, player.z, 60, (id) => {
      if (W.edges[meta[id] >> 10].t > 8) return;
      const x1 = S4[id * 4], z1 = S4[id * 4 + 1], ex = S4[id * 4 + 2] - x1, ez = S4[id * 4 + 3] - z1;
      const t = clamp(((player.x - x1) * ex + (player.z - z1) * ez) / (ex * ex + ez * ez || 1), 0, 1);
      const d = Math.hypot(player.x - x1 - ex * t, player.z - z1 - ez * t);
      if (d < best) { best = d; bid = id; bt = t; }
    });
    if (bid < 0) return;
    const e = W.edges[meta[bid] >> 10], si = meta[bid] & 1023;
    const sl = Math.hypot(S4[bid * 4 + 2] - S4[bid * 4], S4[bid * 4 + 3] - S4[bid * 4 + 1]);
    this.pEdge = e; this.pS = e.cum[si] + bt * sl;
    const dist = this.dist;
    dist.fill(1e9);
    dist[e.a] = this.pS; dist[e.b2] = e.len - this.pS;
    const queue = [e.a, e.b2];
    for (let qi = 0; qi < queue.length && qi < 40000; qi++) {
      const n = queue[qi], dn = dist[n];
      const adj = this.und[n];
      for (let k = 0; k < adj.length; k++) {
        const nd = dn + W.edges[adj[k].e].len;
        if (nd < dist[adj[k].o] - 0.5) { dist[adj[k].o] = nd; queue.push(adj[k].o); }
      }
    }
  }

  updatePolice(dt, player) {
    const W = this.W, cops = this.cops;
    this.copNear = 1e9;
    this.pathT -= dt;
    if (this.wanted > 0 && this.pathT <= 0) { this.pathT = 0.6; this.pathfind(player); }
    let moving = false;
    for (let i = 0; i < 3; i++) {
      const c = cops[i];
      const want = i < this.wanted;
      if (!c.on) {
        if (!want || !this.pEdge) continue;
        // apparition à distance, hors de vue probable
        for (let tries = 0; tries < 30; tries++) {
          const n = Math.floor(this.r() * W.nodes.length), d = this.dist[n];
          if (d < 140 || d > 300 || !this.und[n].length) continue;
          const nd = W.nodes[n];
          if (nd.x < W.minX || nd.x > W.maxX || nd.z < W.minZ || nd.z > W.maxZ) continue;
          let b = null, bd = 1e9;
          for (const a of this.und[n]) if (this.dist[a.o] < bd) { bd = this.dist[a.o]; b = a; }
          if (!b) continue;
          c.on = true; c.direct = false; c.e = W.edges[b.e]; c.dir = b.dir; c.s = 0; c.v = 12; c.stun = 0;
          this.target(c, false); c.x = c.tx; c.z = c.tz; c.h = c.th;
          break;
        }
        continue;
      }
      const dp = Math.hypot(c.x - player.x, c.z - player.z);
      if (!want) { if (dp > 70 || (c.gone = (c.gone || 0) + dt) > 8) { c.on = false; c.gone = 0; } c.v = Math.max(0, c.v - 10 * dt); }
      else c.gone = 0;
      if (dp < this.copNear) this.copNear = dp;
      if (c.stun > 0) { c.stun -= dt; c.v = 0; if (dp < 8) this.contact(c, player); continue; }
      if (want && c.direct) {
        // dernier tronçon hors chaussée : la police roule droit vers la voiture
        const dx = player.x - c.x, dz = player.z - c.z;
        if (dp > 45 || !this.pEdge) { c.direct = false; c.e = this.pEdge || c.e; c.dir = 1; c.s = Math.min(this.pS, c.e.len); c.v = 5; }
        else {
          const vt = dp > 7 ? 7 : 0;
          c.v += Math.max(-16 * dt, Math.min(7 * dt, vt - c.v));
          c.x += (dx / dp) * c.v * dt; c.z += (dz / dp) * c.v * dt;
          c.h += angDiff(Math.atan2(dx, dz), c.h) * Math.min(1, dt * 5);
        }
      } else {
        if (want) {
          let vt = 22;
          const onP = c.e === this.pEdge;
          if (onP) {
            const ps = c.dir > 0 ? this.pS : c.e.len - this.pS;
            const gap = ps - c.s;
            if (gap < -4) { c.dir = -c.dir; c.s = c.e.len - c.s; }
            else if (gap < 7) { vt = 0; if (dp > 10 && c.v < 1) c.direct = true; }
            else if (gap < 25) vt = 9;
          } else if (c.e.len - c.s < 10) vt = 10;
          if (dp < 7) vt = 0;
          c.v += Math.max(-16 * dt, Math.min(7 * dt, vt - c.v));
          c.s += c.v * dt;
          if (c.s >= c.e.len && !(onP && c.v < 0.1)) {
            const over = c.s - c.e.len;
            const n = c.dir > 0 ? c.e.b2 : c.e.a;
            let b = null, bd = 1e9;
            for (const a of this.und[n]) {
              const cost = a.e === this.pEdge.idx ? 0 : W.edges[a.e].len + this.dist[a.o];
              if (cost < bd) { bd = cost; b = a; }
            }
            if (b) { c.e = W.edges[b.e]; c.dir = b.dir; c.s = Math.min(over, c.e.len); } else c.s = c.e.len;
          }
          c.s = Math.min(c.s, c.e.len);
        }
        this.target(c, false);
        const k = Math.min(1, dt * 6);
        c.x += (c.tx - c.x) * k; c.z += (c.tz - c.z) * k;
        c.h += angDiff(c.th, c.h) * Math.min(1, dt * 5);
      }
      if (c.v > 1) moving = true;
      if (dp < 9) { const hit = this.contact(c, player); if (hit > this.copCrash) this.copCrash = hit; }
    }
    // arrestation : police au contact et joueur presque à l'arrêt
    if (this.wanted > 0 && this.copNear < 13 && Math.hypot(player.vx, player.vz) < 2.5) this.bustT += dt; else this.bustT = Math.max(0, this.bustT - dt * 2);
    this.copMoving = moving;
  }

  clearPolice() {
    for (const c of this.cops) { c.on = false; c.gone = 0; c.direct = false; }
    this.bustT = 0; this.wanted = 0;
  }
}
