import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, angDiff } from './util.js';

function colored(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g.attributes.uv) g.deleteAttribute('uv');
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
// profil latéral (x = avant, y = haut) extrudé sur la largeur
function profile(pts, width, hex, bevel = 0) {
  const sh = new THREE.Shape();
  pts.forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(sh, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 1 });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(-Math.PI / 2);
  return colored(g, hex);
}
function quad(a, b, c, d, hex) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.computeVertexNormals();
  return colored(g, hex);
}
const box = (sx, sy, sz, x, y, z, hex) => colored(new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z), hex);

const SPECS = {
  berline: { L: 4.5, W: 1.8, r: 0.33, zf: 1.38, zr: -1.35,
    body: [[-2.22, 0.3], [2.2, 0.3], [2.25, 0.55], [2.12, 0.78], [1.0, 0.92], [-1.3, 0.95], [-2.2, 0.9], [-2.25, 0.6]],
    cab: [[0.95, 0.9], [0.3, 1.4], [-1.0, 1.4], [-1.75, 0.94]], pillar: -0.3 },
  citadine: { L: 3.9, W: 1.72, r: 0.31, zf: 1.25, zr: -1.2,
    body: [[-1.9, 0.3], [1.92, 0.3], [1.97, 0.55], [1.85, 0.8], [0.95, 0.95], [-1.75, 1.0], [-1.93, 0.85], [-1.95, 0.55]],
    cab: [[0.9, 0.94], [0.35, 1.46], [-1.45, 1.46], [-1.85, 0.98]], pillar: -0.45 },
  utilitaire: { L: 4.9, W: 1.95, r: 0.35, zf: 1.6, zr: -1.45,
    body: [[-2.42, 0.34], [2.4, 0.34], [2.45, 0.62], [2.36, 0.98], [1.78, 1.1], [-2.42, 1.1]],
    cab: [[1.78, 1.08], [1.22, 1.95], [-2.4, 1.95], [-2.42, 1.1]], pillar: 0.45, panel: true },
  sportive: { L: 4.4, W: 1.9, r: 0.34, zf: 1.36, zr: -1.3,
    body: [[-2.15, 0.26], [2.16, 0.26], [2.2, 0.46], [2.0, 0.64], [0.7, 0.8], [-1.2, 0.88], [-2.15, 0.9], [-2.2, 0.55]],
    cab: [[0.55, 0.78], [-0.1, 1.2], [-1.0, 1.2], [-1.78, 0.88]], pillar: -0.5, spoiler: true },
  bus: { L: 11.6, W: 2.5, r: 0.48, zf: 3.6, zr: -3.3,
    body: [[-5.8, 0.42], [5.74, 0.42], [5.8, 1.1], [5.74, 3.02], [-5.8, 3.02]],
    cab: null, bus: true },
};

function buildCar(name) {
  const s = SPECS[name];
  const hw = s.W / 2;
  const bodyParts = [profile(s.body, s.W, '#ffffff', 0.06)];
  const det = [];
  const glass = '#161b21', dark = '#17191c';
  if (s.cab) {
    const [fb, ft, rt, rb] = s.cab;
    const wc = s.W - 0.22, hc = wc / 2;
    bodyParts.push(profile(s.cab, wc, '#ffffff', 0));
    const e = 0.02;
    // pare-brise et lunette arrière
    const ws = hc - 0.1;
    det.push(quad([ws, fb[1] + 0.05, fb[0] - 0.06 + e], [ws, ft[1] - 0.05, ft[0] + 0.03 + e], [-ws, ft[1] - 0.05, ft[0] + 0.03 + e], [-ws, fb[1] + 0.05, fb[0] - 0.06 + e], glass));
    if (!s.panel) det.push(quad([ws, rb[1] + 0.05, rb[0] + 0.07 - e], [-ws, rb[1] + 0.05, rb[0] + 0.07 - e], [-ws, rt[1] - 0.05, rt[0] - 0.04 - e], [ws, rt[1] - 0.05, rt[0] - 0.04 - e], glass));
    else det.push(quad([ws, 1.25, rb[0] - 0.07], [-ws, 1.25, rb[0] - 0.07], [-ws, 1.8, rb[0] - 0.07], [ws, 1.8, rb[0] - 0.07], glass));
    // vitres latérales, séparées par le montant central
    const yb = fb[1] + 0.07, yt = ft[1] - 0.08;
    const xf = (y) => fb[0] + ((ft[0] - fb[0]) * (y - fb[1])) / (ft[1] - fb[1]) - 0.09;
    const xr = (y) => rb[0] + ((rt[0] - rb[0]) * (y - rb[1])) / (rt[1] - rb[1]) + 0.09;
    for (const sd of [1, -1]) {
      const x = sd * (hc + e);
      det.push(quad([x, yb, xf(yb)], [x, yt, xf(yt)], [x, yt, s.pillar + 0.05], [x, yb, s.pillar + 0.05], glass));
      if (!s.panel) det.push(quad([x, yb, s.pillar - 0.05], [x, yt, s.pillar - 0.05], [x, yt, xr(yt)], [x, yb, xr(yb)], glass));
      bodyParts.push(box(0.12, 0.1, 0.2, sd * (hc + 0.13), yb + 0.03, xf(yb) + 0.02, '#ffffff'));
    }
  }
  if (s.spoiler) { bodyParts.push(box(s.W - 0.1, 0.05, 0.34, 0, 1.12, -s.L / 2 + 0.2, '#ffffff')); for (const sd of [1, -1]) bodyParts.push(box(0.06, 0.24, 0.2, sd * (hw - 0.3), 1.0, -s.L / 2 + 0.22, '#ffffff')); }
  if (s.bus) {
    const e = hw + 0.012;
    for (const sd of [1, -1]) {
      det.push(quad([sd * e, 1.55, 5.3], [sd * e, 2.6, 5.3], [sd * e, 2.6, -5.4], [sd * e, 1.55, -5.4], glass));
      det.push(quad([sd * e, 0.95, 5.7], [sd * e, 1.22, 5.7], [sd * e, 1.22, -5.75], [sd * e, 0.95, -5.75], '#c8141a'));
      for (let z = -4.2; z < 5; z += 1.55) det.push(box(0.03, 1.05, 0.09, sd * (e + 0.005), 2.07, z, '#e8e8e6'));
    }
    det.push(quad([1.1, 1.35, 5.885], [1.1, 2.65, 5.83], [-1.1, 2.65, 5.83], [-1.1, 1.35, 5.885], glass));
    det.push(quad([1.0, 1.7, -5.875], [-1.0, 1.7, -5.875], [-1.0, 2.6, -5.875], [1.0, 2.6, -5.875], glass));
    det.push(box(2.3, 0.5, 0.06, 0, 1.05, -5.86, '#c8141a'));
    det.push(box(1.5, 0.22, 0.06, 0, 2.82, 5.84, '#f2a51a'));
  }
  const hl = s.bus ? 1.0 : 0.72, zf = s.L / 2, zb = -s.L / 2;
  for (const sd of [1, -1]) {
    det.push(box(0.36, 0.13, 0.1, sd * (hw - 0.34), hl, zf + 0.03, '#fff6d8'));
    det.push(box(0.34, 0.12, 0.1, sd * (hw - 0.33), hl + 0.1, zb - 0.03, '#c8141a'));
  }
  det.push(box(s.W - 0.06, 0.2, 0.16, 0, 0.42, zf - 0.03, dark));
  det.push(box(s.W - 0.06, 0.2, 0.16, 0, 0.42, zb + 0.03, dark));
  det.push(box(s.W * 0.5, 0.13, 0.05, 0, s.bus ? 0.75 : 0.62, zf + 0.02, dark));
  det.push(box(0.5, 0.11, 0.03, 0, 0.45, zf + 0.06, '#e9e9e4'));
  det.push(box(0.5, 0.11, 0.03, 0, 0.45, zb - 0.06, '#e9e9e4'));
  det.push(box(s.W - 0.14, 0.14, s.L - 0.5, 0, 0.3, 0, dark));
  const tire = new THREE.CylinderGeometry(s.r, s.r, 0.23, 14);
  tire.rotateZ(Math.PI / 2);
  const rim = new THREE.CylinderGeometry(s.r * 0.58, s.r * 0.58, 0.245, 10);
  rim.rotateZ(Math.PI / 2);
  const wheel = mergeGeometries([colored(tire, '#131416'), colored(rim, '#9aa0a6')]);
  const track = hw - 0.13;
  const wheelPos = [[track, s.zf, 1], [-track, s.zf, 1], [track, s.zr, 0], [-track, s.zr, 0]];
  const fixed = wheelPos.map(([x, z]) => wheel.clone().translate(x, s.r, z));
  return { spec: s, body: mergeGeometries(bodyParts), details: mergeGeometries(det), detailsWithWheels: mergeGeometries([...det, ...fixed]), wheel, wheelPos, half: Math.max(0.2, s.L / 2 - 1.0) };
}

export function carGeometries() {
  const g = {};
  for (const k of Object.keys(SPECS)) g[k] = buildCar(k);
  return g;
}

const WHEELBASE = 2.7, R = 0.95, OFF = 1.3;

export class Player {
  constructor(scene, geos, Q) {
    this.x = 0; this.z = 0; this.h = 0; this.vx = 0; this.vz = 0; this.vf = 0; this.vl = 0;
    this.steer = 0; this.y = 0; this.sink = 0; this.impact = 0; this.safe = { x: 0, z: 0, h: 0 }; this.safeT = 0;
    this.grip = 1; this.slip = false; this.frozen = 0; this.pitch = 0; this.roll = 0;
    this.geos = geos; this.Q = Q; this.parts = [];
    this.st = { acc: 9.2, vmax: 46, grip: 1, steer: 1 }; this.power = 1; this.boost = 1; this.boosting = false;
    const g = (this.group = new THREE.Group());
    g.rotation.order = 'YXZ';
    this.paint = new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xb3121c });
    this.detMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.wheelMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.head = new THREE.SpotLight(0xfff0d0, 0, 60, 0.55, 0.7, 1.2);
    this.head.position.set(0, 0.9, 1.9);
    this.head.target.position.set(0, 0.1, 14);
    g.add(this.head, this.head.target);
    this.headGlow = new THREE.MeshBasicMaterial({ color: 0x000000 });
    this.tailGlow = new THREE.MeshBasicMaterial({ color: 0x300406 });
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 6.6), new THREE.MeshBasicMaterial({ map: geos.glow, color: 0x000000, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = 0.09;
    g.add(this.shadow);
    scene.add(g);
    this.setModel('berline', '#b3121c');
  }

  // change de carrosserie et de couleur
  setModel(name, color) {
    const m = this.geos[name] || this.geos.berline, g = this.group, s = m.spec;
    for (const o of this.parts) g.remove(o);
    this.parts = []; this.wheels = [];
    this.paint.color.set(color);
    const body = new THREE.Mesh(m.body, this.paint), det = new THREE.Mesh(m.details, this.detMat);
    body.castShadow = det.castShadow = this.Q.shadows;
    this.parts.push(body, det);
    for (const [x, z, front] of m.wheelPos) {
      const piv = new THREE.Group();
      piv.position.set(x, s.r, z);
      const w = new THREE.Mesh(m.wheel, this.wheelMat);
      piv.add(w);
      this.parts.push(piv); this.wheels.push({ piv, w, front });
    }
    this.rear = [m.wheelPos[2], m.wheelPos[3]];
    this.wr = s.r;
    const glowGeo = new THREE.BoxGeometry(0.37, 0.14, 0.04), hw = s.W / 2;
    for (const sx of [1, -1]) {
      const a = new THREE.Mesh(glowGeo, this.headGlow); a.position.set(sx * (hw - 0.34), 0.72, s.L / 2 + 0.085);
      const b = new THREE.Mesh(glowGeo, this.tailGlow); b.position.set(sx * (hw - 0.33), 0.82, -s.L / 2 - 0.085);
      this.parts.push(a, b);
    }
    for (const o of this.parts) g.add(o);
    this.head.position.z = s.L / 2 - 0.3;
    this.shadow.scale.set((s.W + 1.8) / 3.6, (s.L + 2.1) / 6.6, 1);
  }

  place(x, z, h) {
    this.x = x; this.z = z; this.h = h; this.vx = this.vz = this.vf = this.vl = 0; this.sink = 0; this.pitch = 0; this.roll = 0;
    this.y = this.W ? this.W.hAt(x, z) : 0;
    this.safe = { x, z, h };
  }

  update(dt, inp, W) {
    this.W = W;
    if (this.sink > 0) {
      this.sink += dt;
      this.y = Math.max(-3.6, this.y - dt * (2 + this.sink * 6));
      this.x += this.vx * dt; this.z += this.vz * dt;
      this.vx *= 0.94; this.vz *= 0.94;
      this.slip = false;
      this.sync(dt, 0);
      return this.sink > 1.7 ? 'respawn' : null;
    }
    if (this.frozen > 0) { this.frozen -= dt; inp = { up: false, down: false, left: false, right: false, brake: true, axis: 0, gas: 0, stop: 0 }; }
    const sp = Math.hypot(this.vx, this.vz);
    const n = clamp(Math.ceil((sp * dt) / 0.4), 1, 8), d = dt / n;
    // pente sous la voiture : elle freine en montée et entraîne en descente
    const s0 = Math.sin(this.h), s1 = Math.cos(this.h);
    const slope = (W.hAt(this.x + s0 * 1.35, this.z + s1 * 1.35) - W.hAt(this.x - s0 * 1.35, this.z - s1 * 1.35)) / 2.7;
    let event = null;
    const gas = Math.max(inp.up ? 1 : 0, inp.gas || 0), stop = Math.max(inp.down ? 1 : 0, inp.stop || 0);
    const boosting = (this.boosting = !!inp.boost && this.boost > 0.02 && gas > 0);
    if (boosting) this.boost = Math.max(0, this.boost - dt * 0.42); else this.boost = Math.min(1, this.boost + dt * 0.075);
    const vmax = this.st.vmax * (boosting ? 1.2 : 1) * (0.55 + 0.45 * this.power);
    for (let i = 0; i < n; i++) {
      const dig = (inp.left ? 1 : 0) - (inp.right ? 1 : 0);
      const tgt = Math.abs(inp.axis || 0) > 0.12 ? -inp.axis : dig;
      this.steer += (tgt - this.steer) * Math.min(1, d * (tgt ? 4.5 : 8));
      let f0 = Math.sin(this.h), f1 = Math.cos(this.h);
      let vf = this.vx * f0 + this.vz * f1;
      const maxA = (0.6 * this.st.steer) / (1 + Math.pow(Math.abs(vf) / 13, 1.35));
      this.h += (vf / WHEELBASE) * Math.tan(this.steer * maxA) * d;
      f0 = Math.sin(this.h); f1 = Math.cos(this.h);
      const r0 = -f1, r1 = f0;
      vf = this.vx * f0 + this.vz * f1;
      let vl = this.vx * r0 + this.vz * r1;
      let acc = 0;
      if (gas > 0) acc += gas * (vf >= -0.5 ? (this.st.acc * this.power + (boosting ? 6.5 : 0)) * (1 - Math.pow(Math.max(0, vf) / vmax, 1.5)) : 15);
      if (stop > 0) acc -= stop * (vf > 0.6 ? 16 : vf > -11 ? 6 : 0);
      if (!gas && !stop) acc -= Math.sign(vf) * Math.min(Math.abs(vf) / d, Math.abs(slope) > 0.03 ? 0.5 : 1.3);
      acc -= 0.0042 * vf * Math.abs(vf) + 9.81 * 0.55 * slope;
      if (inp.brake) acc -= Math.sign(vf) * Math.min(Math.abs(vf) / d, 7);
      vf += acc * d;
      const grip = (inp.brake ? 1.5 : 8 - Math.min(3.2, Math.abs(vf) * 0.07)) * this.grip * this.st.grip;
      vl *= Math.exp(-grip * d);
      this.vx = f0 * vf + r0 * vl; this.vz = f1 * vf + r1 * vl;
      this.x += this.vx * d; this.z += this.vz * d;
      // collisions avec les façades et les arbres (deux cercles : avant et arrière)
      for (const off of [OFF, -OFF]) {
        const cx = this.x + Math.sin(this.h) * off, cz = this.z + Math.cos(this.h) * off;
        const S = W.walls.s;
        let px = 0, pz = 0, hit = false;
        W.walls.query(cx, cz, R, (id) => {
          const x1 = S[id * 4], z1 = S[id * 4 + 1], x2 = S[id * 4 + 2], z2 = S[id * 4 + 3];
          const ex = x2 - x1, ez = z2 - z1;
          const t = clamp(((cx + px - x1) * ex + (cz + pz - z1) * ez) / (ex * ex + ez * ez || 1), 0, 1);
          const qx = x1 + ex * t, qz = z1 + ez * t;
          let nx = cx + px - qx, nz = cz + pz - qz;
          const dist = Math.hypot(nx, nz);
          if (dist >= R) return;
          if (dist < 1e-4) { nx = -ez; nz = ex; const l = Math.hypot(nx, nz); if (l < 1e-6) { nx = -Math.sin(this.h); nz = -Math.cos(this.h); } else { nx /= l; nz /= l; } } else { nx /= dist; nz /= dist; }
          const pen = R - dist;
          px += nx * pen; pz += nz * pen;
          const vn = this.vx * nx + this.vz * nz;
          if (vn < 0) {
            this.vx -= nx * vn * 1.12; this.vz -= nz * vn * 1.12;
            this.vx *= 0.985; this.vz *= 0.985;
            if (-vn > this.impact) this.impact = -vn;
          }
          hit = true;
        });
        if (hit) {
          this.x += px; this.z += pz;
          const dh = (px * Math.cos(this.h) - pz * Math.sin(this.h)) / off;
          this.h += clamp(dh * 0.5, -0.12, 0.12);
        }
      }
      if (this.x < W.minX + 2) { this.x = W.minX + 2; if (this.vx < 0) this.vx *= -0.3; event = 'edge'; }
      if (this.x > W.maxX - 2) { this.x = W.maxX - 2; if (this.vx > 0) this.vx *= -0.3; event = 'edge'; }
      if (this.z < W.minZ + 2) { this.z = W.minZ + 2; if (this.vz < 0) this.vz *= -0.3; event = 'edge'; }
      if (this.z > W.maxZ - 2) { this.z = W.maxZ - 2; if (this.vz > 0) this.vz *= -0.3; event = 'edge'; }
    }
    const f0 = Math.sin(this.h), f1 = Math.cos(this.h);
    this.vf = this.vx * f0 + this.vz * f1;
    this.vl = this.vx * -f1 + this.vz * f0;
    this.slip = Math.abs(this.vl) > 3.2 || (inp.brake && Math.abs(this.vf) > 6);
    this.y = W.hAt(this.x, this.z);
    const pt = Math.atan2(W.hAt(this.x + f0 * 1.35, this.z + f1 * 1.35) - W.hAt(this.x - f0 * 1.35, this.z - f1 * 1.35), 2.7);
    const rl = Math.atan2(W.hAt(this.x + f1 * 0.8, this.z - f0 * 0.8) - W.hAt(this.x - f1 * 0.8, this.z + f0 * 0.8), 1.6);
    const kk = Math.min(1, dt * 10);
    this.pitch += (pt - this.pitch) * kk; this.roll += (rl - this.roll) * kk;
    if (!W.isLand(this.x, this.z) && !W.isLand(this.x + f0 * 1.2, this.z + f1 * 1.2) && !W.isLand(this.x - f0 * 1.2, this.z - f1 * 1.2)) {
      this.sink = 0.001;
      event = 'water';
    } else {
      this.safeT += dt;
      if (this.safeT > 0.8 && W.isLand(this.x + 6, this.z) && W.isLand(this.x - 6, this.z) && W.isLand(this.x, this.z + 6) && W.isLand(this.x, this.z - 6)) {
        this.safeT = 0; this.safe = { x: this.x, z: this.z, h: this.h };
      }
    }
    this.sync(dt, stop > 0 && this.vf > 0.6 ? 1 : 0);
    return event;
  }

  sync(dt, braking) {
    const g = this.group;
    g.position.set(this.x, this.y, this.z);
    g.rotation.y = this.h;
    this.lean = (this.lean || 0) + (clamp(this.vl * 0.018, -0.07, 0.07) - (this.lean || 0)) * Math.min(1, dt * 8);
    g.rotation.z = this.roll + this.lean;
    g.rotation.x = (this.sink > 0 ? Math.min(0.5, this.sink * 0.5) : 0) - this.pitch;
    for (const w of this.wheels) {
      if (w.front) w.piv.rotation.y = this.steer * 0.5;
      w.w.rotation.x += (this.vf / (this.wr || 0.33)) * dt;
    }
    this.tailGlow.color.setRGB(braking ? 1 : this.night ? 0.45 : 0.19, braking ? 0.05 : 0.01, braking ? 0.05 : 0.02);
  }

  setNight(k) {
    this.night = k > 0.3;
    this.head.intensity = k * 420;
    this.headGlow.color.setRGB(k * 1.0 + 0.12, k * 0.95 + 0.12, k * 0.8 + 0.1);
  }
}

export { angDiff };
