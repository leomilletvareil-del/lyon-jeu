import * as THREE from 'three';
import CITY from './city.json';
import { clamp, angDiff, rng, pointAt } from './util.js';
import { makeTextures } from './textures.js';
import { buildWorld } from './world.js';
import { carGeometries, Player } from './car.js';
import { Traffic } from './traffic.js';
import { Peds } from './peds.js';
import { Minimap, placeName, destinations } from './hud.js';
import { Game, Smoke, CARS, COLORS, fmtT } from './game.js';

const QUALITY = {
  low: { aa: false, shadows: false, far: 420, traffic: 8, peds: 14, treeFar: 320, treeDetail: 0, aniso: 1, maxPR: 0.8, minPR: 0.45, tex: 1, detail: false, waterShader: false, clouds: false },
  med: { aa: true, shadows: false, far: 720, traffic: 16, peds: 34, treeFar: 480, treeDetail: 0, aniso: 4, maxPR: 1, minPR: 0.5, tex: 2, detail: true, waterShader: true, clouds: true },
  high: { aa: true, shadows: true, far: 1150, traffic: 26, peds: 60, treeFar: 800, treeDetail: 1, aniso: 8, maxPR: 1.5, minPR: 0.7, tex: 2, detail: true, waterShader: true, clouds: true },
};
const RAW = [
  { name: 'Heure dorée', sun: [-0.82, 0.27, 0.5], sunCol: 0xffb877, sunInt: 3.0, hemiSky: 0xb4c4e0, hemiGround: 0x8a7256, hemiInt: 1.9, top: 0x3f6fb5, hor: 0xf3c794, fog: 0xe6c39c, far: 1150, near: 140, exposure: 1.08, emis: 0.16, lamps: 0, water: 0x5c7074, grip: 1, rain: 0, night: 0, stars: 0, cloud: 0.42 },
  { name: 'Plein jour', sun: [0.35, 0.85, 0.4], sunCol: 0xfff4e0, sunInt: 3.0, hemiSky: 0xc4d8f4, hemiGround: 0x8a8274, hemiInt: 1.9, top: 0x2f6fc4, hor: 0xbcd6ee, fog: 0xc2d5e7, far: 1400, near: 220, exposure: 0.92, emis: 0, lamps: 0, water: 0x3c6a78, grip: 1, rain: 0, night: 0, stars: 0, cloud: 0.38 },
  { name: 'Nuit', sun: [-0.3, 0.6, -0.4], sunCol: 0x7f9cd8, sunInt: 0.45, hemiSky: 0x33456a, hemiGround: 0x241f18, hemiInt: 0.9, top: 0x04060d, hor: 0x1b2440, fog: 0x121827, far: 760, near: 60, exposure: 1.18, emis: 1, lamps: 1, water: 0x0d1a24, grip: 1, rain: 0, night: 1, stars: 1, cloud: 0.3 },
  { name: 'Pluie', sun: [0.2, 0.7, 0.5], sunCol: 0xcfd6dd, sunInt: 1.0, hemiSky: 0xb4bec8, hemiGround: 0x77746e, hemiInt: 1.9, top: 0x77828d, hor: 0xa9b1b8, fog: 0x9ea7af, far: 520, near: 30, exposure: 0.95, emis: 0.3, lamps: 0.3, water: 0x4a5a60, grip: 0.62, rain: 1, night: 0.4, stars: 0, cloud: 0.97 },
  // aube : même lumière que l'heure dorée, soleil à l'est
  { name: 'Aube', sun: [0.82, 0.24, 0.45], sunCol: 0xffc08a, sunInt: 2.6, hemiSky: 0xb4c4e0, hemiGround: 0x8a7256, hemiInt: 1.7, top: 0x4672b4, hor: 0xf2cfa6, fog: 0xe4c8a8, far: 1100, near: 120, exposure: 1.05, emis: 0.3, lamps: 0.2, water: 0x5c7074, grip: 1, rain: 0, night: 0.2, stars: 0, cloud: 0.4 },
];
const NUM = ['sunInt', 'hemiInt', 'far', 'near', 'exposure', 'emis', 'lamps', 'grip', 'rain', 'night', 'stars', 'cloud'];
const COL = ['sunCol', 'hemiSky', 'hemiGround', 'top', 'hor', 'fog', 'water'];
const mkEnv = (p) => { const e = { sun: new THREE.Vector3(...p.sun).normalize() }; for (const k of NUM) e[k] = p[k]; for (const k of COL) e[k] = new THREE.Color(p[k]); return e; };
const ENVS = RAW.map(mkEnv);
const MODES = ['Heure dorée', 'Plein jour', 'Nuit', 'Pluie', 'Cycle jour et nuit'];
const CAMS = ['Poursuite', 'Capot', 'Vue du dessus'];
const CYCLE = 420; // secondes pour une journée complète

const $ = (id) => document.getElementById(id);
const canvas = $('c');
let renderer, scene, camera, W, T, Q, player, traffic, peds, mini, sun, hemi, sky, stars, rain, beam, ring, skids;
let mode = 0, camMode = 0, running = false, paused = false, scale = 1, mapOpen = false;
let dests = [], toastT = 0, edgeT = 0, game = null, smoke = null, passenger = null, modal = null, bannerT = 0, styleT = 0, gMarks = [];
const save = { money: 0, runs: 0 };
const inp = { up: false, down: false, left: false, right: false, brake: false, axis: 0, gas: 0, stop: 0 };
const kb = { brake: false, boost: false };
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), v3 = new THREE.Vector3();
let camH = 0, shake = 0;
const env = mkEnv(RAW[0]), envFrom = mkEnv(RAW[0]);
let envTo = ENVS[0], envT = 1, cycleOn = false, cycleT = 0.3, shadowOn = null;
let wantedT = 0, wantedCool = 0, sigT = 0, fogNear0 = 100, fogFar0 = 700;

function loadSave() { try { const s = JSON.parse(localStorage.getItem('lyon-sauvegarde') || 'null'); if (s && typeof s.money === 'number') { Object.assign(save, s); save.runs = s.runs | 0; } } catch (e) { /* stockage indisponible */ } }
function writeSave() { try { localStorage.setItem('lyon-sauvegarde', JSON.stringify(save)); } catch (e) { /* ignoré */ } }
function showScore() { $('scoreN').textContent = save.money + ' €'; $('runsN').textContent = save.runs; $('foundN').textContent = (save.found ? save.found.length : 0) + '/' + dests.length; }

// ---------- audio ----------
let ac = null, osc = null, filt = null, gain = null, sound = true, sirenOsc = null, sirenGain = null;
function initAudio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    osc = ac.createOscillator(); osc.type = 'sawtooth';
    filt = ac.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 300;
    gain = ac.createGain(); gain.gain.value = 0;
    osc.connect(filt); filt.connect(gain); gain.connect(ac.destination);
    osc.start();
    sirenOsc = ac.createOscillator(); sirenOsc.type = 'square';
    const sf = ac.createBiquadFilter(); sf.type = 'lowpass'; sf.frequency.value = 1400;
    sirenGain = ac.createGain(); sirenGain.gain.value = 0;
    sirenOsc.connect(sf); sf.connect(sirenGain); sirenGain.connect(ac.destination);
    sirenOsc.start();
  } catch (e) { ac = null; }
}
function updateAudio(now) {
  if (!ac || !gain) return;
  const v = Math.abs(player.vf), g = Math.min(4, Math.floor(v / 11)), rpm = clamp((v - g * 11) / 11, 0, 1.2);
  const t = ac.currentTime, on = sound && !paused && player.sink === 0;
  const thr = inp.up || inp.gas > 0.2;
  osc.frequency.setTargetAtTime(62 + rpm * 95 + g * 9, t, 0.06);
  filt.frequency.setTargetAtTime(240 + rpm * 420 + (thr ? 180 : 0), t, 0.08);
  gain.gain.setTargetAtTime(on ? 0.03 + (thr ? 0.028 : 0) : 0, t, 0.1);
  // sirène deux tons
  const near = traffic.wanted > 0 && traffic.copNear < 240;
  sirenOsc.frequency.setTargetAtTime(Math.floor(now / 550) % 2 ? 435 : 580, t, 0.02);
  sirenGain.gain.setTargetAtTime(on && near ? 0.022 * clamp(1.2 - traffic.copNear / 240, 0.15, 1) : 0, t, 0.15);
}
function honk() {
  if (!running || paused) return;
  traffic.honk(player); peds.scare(player.x + Math.sin(player.h) * 8, player.z + Math.cos(player.h) * 8, 14);
  if (!ac || !sound) return;
  const t = ac.currentTime, g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.02); g.gain.setValueAtTime(0.07, t + 0.28); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
  g.connect(ac.destination);
  for (const f of [415, 520]) { const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + 0.4); }
}

function sfx(name, vol = 1) {
  if (!ac || !sound) return;
  const t = ac.currentTime;
  const tone = (f, t0, d, type = 'sine', v = 0.06) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t + t0);
    g.gain.setValueAtTime(0.0001, t + t0); g.gain.exponentialRampToValueAtTime(v * vol, t + t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + t0 + d);
    o.connect(g); g.connect(ac.destination); o.start(t + t0); o.stop(t + t0 + d + 0.02);
    return o;
  };
  if (name === 'cash') { tone(988, 0, 0.09); tone(1319, 0.08, 0.16); }
  else if (name === 'tick') tone(660, 0, 0.12, 'square', 0.035);
  else if (name === 'go') tone(990, 0, 0.35, 'square', 0.04);
  else if (name === 'win') [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.22, 'triangle', 0.07));
  else if (name === 'fail') { const o = tone(300, 0, 0.6, 'sawtooth', 0.045); o.frequency.exponentialRampToValueAtTime(110, t + 0.55); }
  else if (name === 'crash') {
    const n = Math.floor(ac.sampleRate * 0.25), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.2);
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = buf; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0.22 * vol;
    src.connect(f); f.connect(g); g.connect(ac.destination); src.start(t);
  }
}
function banner(title, sub, good) {
  const el = $('banner');
  el.className = good ? 'on good' : 'on bad';
  $('banT').textContent = title; $('banS').textContent = sub || '';
  bannerT = 3.4;
}
function styleMsg(msg) { const el = $('style'); el.textContent = msg; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); styleT = 1.6; }
function hudMission(title, line, extra, dist) {
  if (!title) { $('objK').textContent = 'Balade libre'; $('objName').textContent = 'J : choisir une mission'; $('objDist').textContent = ''; $('objX').textContent = ''; return; }
  $('objK').textContent = title; $('objName').textContent = line || '';
  $('objDist').textContent = dist < 0 ? '' : dist > 950 ? (dist / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(dist / 10) * 10 + ' m';
  $('objX').textContent = extra || '';
}
function setBeacon(pt, color = 0xffd23f) {
  beam.visible = ring.visible = !!pt;
  if (!pt) return;
  const ty = W.hAt(pt.x, pt.z);
  beam.position.set(pt.x, ty, pt.z); ring.position.set(pt.x, ty + 0.25, pt.z);
  beam.material.color.setHex(color); ring.material.color.setHex(color);
}
function setPassenger(pt) {
  passenger.visible = !!pt;
  if (pt) passenger.position.set(pt.x + 2.2, W.hAt(pt.x, pt.z), pt.z + 1.5);
}
function applyCar() {
  const car = CARS[save.car] || CARS.berline;
  player.setModel(save.car, save.color);
  player.st = { acc: car.acc, vmax: car.vmax, grip: car.grip, steer: car.steer };
}

function toast(msg, dur = 3.2) {
  const el = $('toast');
  el.textContent = msg; el.classList.add('on');
  toastT = dur;
}

// ---------- ambiance ----------
function mixEnv(out, a, b, t) {
  for (const k of NUM) out[k] = a[k] + (b[k] - a[k]) * t;
  for (const k of COL) out[k].copy(a[k]).lerp(b[k], t);
  out.sun.copy(a.sun).lerp(b.sun, t).normalize();
}
const white = new THREE.Color(0xffffff), tmpC = new THREE.Color();
function applyEnv(e) {
  sun.color.copy(e.sunCol); sun.intensity = e.sunInt;
  sun.userData.dir.copy(e.sun);
  hemi.color.copy(e.hemiSky); hemi.groundColor.copy(e.hemiGround); hemi.intensity = e.hemiInt;
  scene.fog.color.copy(e.fog); fogNear0 = Math.min(e.near, Q.far * 0.3); fogFar0 = Math.min(Q.far, e.far);
  const u = sky.material.uniforms;
  u.top.value.copy(e.top); u.hor.value.copy(e.hor); u.sunDir.value.copy(e.sun);
  u.sunCol.value.copy(e.sunCol).multiplyScalar(1 - e.night * 0.5);
  u.cloud.value = e.cloud;
  u.cloudCol.value.copy(e.hor).lerp(white, 0.5).multiplyScalar(0.3 + 0.7 * Math.min(1, e.sunInt / 2.6));
  renderer.toneMappingExposure = e.exposure;
  const M = W.mats;
  for (const m of M.up) m.emissiveIntensity = e.emis * 1.35;
  for (const m of M.gr) m.emissiveIntensity = e.emis * 1.7;
  M.pool.opacity = e.lamps * 0.5; M.halo.opacity = e.lamps * 0.95;
  W.pools.visible = W.halos.visible = e.lamps > 0.05;
  M.treeShadow.opacity = 0.42 * (1 - e.night * 0.6);
  M.lampHead.color.setRGB(0.13 + e.lamps * 1.4, 0.13 + e.lamps * 1.0, 0.13 + e.lamps * 0.5);
  if (M.water.uniforms) {
    const wu = M.water.uniforms;
    wu.color.value.copy(e.water); wu.sky.value.copy(e.hor).lerp(e.top, 0.35); wu.sunDir.value.copy(e.sun);
    wu.sunCol.value.copy(e.sunCol).multiplyScalar(Math.min(1.2, e.sunInt / 2.4)); wu.glint.value = 1 - e.rain * 0.8;
  } else M.water.color.copy(e.water);
  W.skyMat.color.set(0x66707c).lerp(e.fog, 0.72);
  for (const m of W.haze || []) { const k = m === W.haze[3] ? 0.35 : 0.5; m.userData.base = m.userData.base || m.color.clone(); m.color.copy(m.userData.base).multiplyScalar(1 - k); m.emissive.copy(e.fog).multiplyScalar(k * 0.9); }
  player.setNight(e.night); player.grip = e.grip;
  traffic.setLamp(T.glow, e.night);
  rain.visible = e.rain > 0.05; rain.material.opacity = 0.3 * e.rain;
  stars.visible = e.stars > 0.03; stars.material.opacity = e.stars * 0.9;
  const sh = Q.shadows && e.sunInt > 1.5;
  if (shadowOn !== sh) { shadowOn = sh; sun.castShadow = sh; scene.traverse((o) => { if (o.material && !Array.isArray(o.material)) o.material.needsUpdate = true; }); }
}
function setMode(i) {
  mode = i;
  $('bAmb').textContent = 'Ambiance : ' + MODES[i];
  if (i === 4) { cycleOn = true; return; }
  cycleOn = false;
  mixEnv(envFrom, env, env, 0);
  envTo = ENVS[i]; envT = 0;
}
// journée complète : jour -> heure dorée -> nuit -> aube -> jour
const KEYF = [[0, 1], [0.3, 1], [0.42, 0], [0.52, 2], [0.8, 2], [0.9, 4], [1, 1]];
function cycleEnv(t) {
  let i = 0;
  while (i < KEYF.length - 2 && KEYF[i + 1][0] < t) i++;
  const a = KEYF[i], b = KEYF[i + 1];
  mixEnv(env, ENVS[a[1]], ENVS[b[1]], clamp((t - a[0]) / (b[0] - a[0]), 0, 1));
}

function wallRay(x0, z0, x1, z1) {
  let tmin = 1;
  const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), steps = Math.max(1, Math.ceil(len / 6));
  const S = W.walls.s;
  for (let k = 0; k <= steps; k++) {
    W.walls.query(x0 + (dx * k) / steps, z0 + (dz * k) / steps, 4, (id) => {
      const ax = S[id * 4], az = S[id * 4 + 1], ex = S[id * 4 + 2] - ax, ez = S[id * 4 + 3] - az;
      const den = dx * ez - dz * ex;
      if (Math.abs(den) < 1e-9) return;
      const t = ((ax - x0) * ez - (az - z0) * ex) / den, u = ((ax - x0) * dz - (az - z0) * dx) / den;
      if (t > 0 && t < tmin && u >= 0 && u <= 1) tmin = t;
    });
  }
  return tmin;
}

let camT = 1, dbg = null;
function updateCamera(dt, snap) {
  if (dbg) { camera.up.set(0, 1, 0); camera.fov = 55; camera.position.set(dbg[0], dbg[1], dbg[2]); camera.lookAt(dbg[3], dbg[4], dbg[5]); camera.updateProjectionMatrix(); return; }
  const p = player, f0 = Math.sin(p.h), f1 = Math.cos(p.h), sp = Math.abs(p.vf);
  if (camMode === 0) {
    camH += angDiff(p.h, camH) * Math.min(1, dt * (snap ? 100 : 3.6));
    let dist = 7.4 + Math.min(4.5, sp * 0.075), height = 2.7 + sp * 0.012;
    const c0 = Math.sin(camH), c1 = Math.cos(camH);
    // rue étroite : la caméra monte et se rapproche un peu au lieu de se coller à la voiture
    const t = wallRay(p.x, p.z, p.x - c0 * (dist + 0.6), p.z - c1 * (dist + 0.6));
    camT += (t - camT) * Math.min(1, dt * (snap ? 100 : 5));
    if (camT < 0.98) { dist *= 0.7 + 0.3 * camT; height += (1 - camT) * 4.2; }
    v3.set(p.x - c0 * dist, p.y + height, p.z - c1 * dist);
    const gh = W.hAt(v3.x, v3.z) + 1.5;
    if (v3.y < gh) v3.y = gh;
    if (snap) camPos.copy(v3); else camPos.lerp(v3, 1 - Math.exp(-dt * 9));
    camLook.set(p.x + f0 * 2.6, p.y + 1.25, p.z + f1 * 2.6);
    camera.up.set(0, 1, 0);
    camera.fov = 58 + Math.min(16, sp * 0.34);
  } else if (camMode === 1) {
    camPos.set(p.x + f0 * 0.25, p.y + 1.28, p.z + f1 * 0.25);
    camLook.set(p.x + f0 * 20, p.y + 1.05, p.z + f1 * 20);
    camera.up.set(0, 1, 0);
    camera.fov = 72 + Math.min(10, sp * 0.2);
  } else {
    camPos.set(p.x, p.y + 78 + sp * 1.1, p.z + 0.01);
    camLook.set(p.x, p.y, p.z);
    camera.up.set(0, 0, -1);
    camera.fov = 55;
  }
  if (shake > 0.01) {
    camPos.x += (Math.random() - 0.5) * shake * 0.25; camPos.y += (Math.random() - 0.5) * shake * 0.18;
    shake *= Math.exp(-dt * 7);
  }
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  camera.updateProjectionMatrix();
}

function resize() {
  if (!renderer) return;
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(scale);
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}

// traces de pneus : tampon circulaire de petits rectangles au sol
class Skids {
  constructor(sc) {
    this.cap = 500; this.i = 0; this.prev = [null, null];
    this.pos = new Float32Array(this.cap * 12);
    const idx = new Uint16Array(this.cap * 6);
    for (let k = 0; k < this.cap; k++) idx.set([k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3], k * 6);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x0c0c0d, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 }));
    this.mesh.frustumCulled = false;
    sc.add(this.mesh);
  }
  update(p) {
    if (!p.slip || p.sink > 0) { this.prev[0] = this.prev[1] = null; return; }
    const f0 = Math.sin(p.h), f1 = Math.cos(p.h);
    let dirty = false;
    for (let w = 0; w < 2; w++) {
      const [wx, wz] = p.rear[w];
      const x = p.x + f0 * wz - f1 * wx, z = p.z + f1 * wz + f0 * wx, pr = this.prev[w];
      if (pr) {
        const dx = x - pr[0], dz = z - pr[1], l = Math.hypot(dx, dz);
        if (l < 0.35) continue;
        if (l < 4) {
          const nx = (-dz / l) * 0.11, nz = (dx / l) * 0.11;
          const y0 = W.hAt(pr[0], pr[1]) + (p.y > 0 ? 0.22 : 0.1), y1 = W.hAt(x, z) + (p.y > 0 ? 0.22 : 0.1);
          this.pos.set([pr[0] + nx, y0, pr[1] + nz, x + nx, y1, z + nz, x - nx, y1, z - nz, pr[0] - nx, y0, pr[1] - nz], this.i * 12);
          this.i = (this.i + 1) % this.cap; dirty = true;
        }
      }
      this.prev[w] = [x, z];
    }
    if (dirty) this.mesh.geometry.attributes.position.needsUpdate = true;
  }
}

async function start(qKey) {
  Q = { ...QUALITY[qKey] };
  const step = async (msg) => { $('load').textContent = msg; await new Promise((r) => setTimeout(r, 30)); };
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: Q.aa, powerPreference: 'high-performance' });
  } catch (e) {
    $('load').textContent = "Impossible de démarrer l'affichage 3D (WebGL) sur cet appareil ou ce navigateur.";
    return;
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  if (Q.shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
  scale = Math.min(window.devicePixelRatio || 1, Q.maxPR);
  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcccccc, 100, Q.far);
  camera = new THREE.PerspectiveCamera(60, 1, 0.6, 4200);
  await step('Peinture des façades…');
  T = makeTextures(Math.min(Q.aniso, renderer.capabilities.getMaxAnisotropy()), Q.tex);
  await step('Construction des rues et des immeubles…');
  W = buildWorld(scene, CITY, Q, T);
  await step('Mise en route de la circulation…');

  sun = new THREE.DirectionalLight(0xffffff, 2.5);
  sun.userData.dir = new THREE.Vector3(0, 1, 0);
  if (Q.shadows) {
    sun.shadow.mapSize.set(2048, 2048);
    const c = sun.shadow.camera;
    c.left = -110; c.right = 110; c.top = 110; c.bottom = -110; c.near = 1; c.far = 520;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6;
  }
  hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  scene.add(sun, sun.target, hemi);

  sky = new THREE.Mesh(
    new THREE.SphereGeometry(3200, 24, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      defines: Q.clouds ? { CLOUDS: 1 } : {},
      uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, cloudCol: { value: new THREE.Color() }, cloud: { value: 0.4 }, time: { value: 0 } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 cloudCol; uniform float cloud; uniform float time; varying vec3 vDir;
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
        float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
        void main(){ vec3 d = normalize(vDir); float t = pow(clamp(d.y, 0.0, 1.0), 0.45); vec3 c = mix(hor, top, t);
        float s = max(dot(d, sunDir), 0.0); c += sunCol * (pow(s, 700.0) * 4.0 + pow(s, 10.0) * 0.2);
        #ifdef CLOUDS
        if (d.y > 0.015) { vec2 uv = d.xz / (d.y + 0.22) * 1.5 + vec2(time * 0.006, time * 0.002);
          float n = fbm(uv); float cov = smoothstep(1.0 - cloud - 0.12, 1.0 - cloud + 0.3, n + 0.25);
          vec3 cc = cloudCol * (0.72 + 0.28 * fbm(uv * 2.3 + 4.0)) + sunCol * pow(s, 6.0) * 0.25;
          c = mix(c, cc, cov * smoothstep(0.015, 0.2, d.y) * 0.92); }
        #endif
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    })
  );
  sky.frustumCulled = false; sky.renderOrder = -10;
  scene.add(sky);
  {
    const N = 700, pos = new Float32Array(N * 3), r = rng(2026);
    for (let i = 0; i < N; i++) {
      const a = r() * Math.PI * 2, y = 0.06 + r() * 0.94, rr = Math.sqrt(1 - y * y);
      pos.set([Math.cos(a) * rr * 3000, y * 3000, Math.sin(a) * rr * 3000], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    stars.frustumCulled = false; stars.renderOrder = -9; stars.visible = false;
    sky.add(stars);
  }

  // pluie
  {
    const N = 1300, pos = new Float32Array(N * 6), r = rng(77);
    for (let i = 0; i < N; i++) {
      const x = (r() - 0.5) * 56, y = r() * 24, z = (r() - 0.5) * 56;
      pos.set([x, y, z, x + 0.12, y - 0.95, z + 0.05], i * 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xcfd8e0, transparent: true, opacity: 0.3, depthWrite: false }));
    rain.frustumCulled = false; rain.visible = false;
    scene.add(rain);
  }

  // balise de destination
  const bg = new THREE.CylinderGeometry(4.5, 4.5, 90, 20, 1, true); bg.translate(0, 45, 0);
  beam = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  const rg = new THREE.RingGeometry(7, 9, 32); rg.rotateX(-Math.PI / 2);
  ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 }));
  scene.add(beam, ring);

  const geos = carGeometries();
  geos.glow = T.glow;
  player = new Player(scene, geos, Q);
  player.W = W;
  // départ : au nord de la place Bellecour
  {
    let best = 1e9, be = null;
    for (const e of W.edges) {
      if (e.t > 5 || e.t < 1 || e.len < 30) continue;
      const mx = e.pts[0] + (e.pts[e.pts.length - 2] - e.pts[0]) / 2, mz = e.pts[1] + (e.pts[e.pts.length - 1] - e.pts[1]) / 2;
      const d = Math.hypot(mx - 20, mz + 118);
      if (d < best) { best = d; be = e; }
    }
    const t4 = pointAt(be.pts, be.cum, be.len / 2, [0, 0, 0, 0]);
    player.place(t4[0], t4[1], Math.atan2(t4[2], t4[3]));
  }
  traffic = new Traffic(scene, geos, W, Q.traffic, Q);
  for (const c of traffic.cars) traffic.spawn(c, player.x, player.z, true);
  peds = new Peds(scene, W, Q.peds, Q);
  for (const p of peds.list) peds.spawn(p, player.x, player.z, true);
  skids = new Skids(scene);
  dests = destinations(CITY, W);

  loadSave();
  $('bAmb').textContent = 'Ambiance : ' + MODES[mode];
  // client du taxi, garages
  passenger = new THREE.Group();
  { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 1.45, 8), new THREE.MeshLambertMaterial({ color: 0x2b6cb0 })); b.position.y = 0.73;
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), new THREE.MeshLambertMaterial({ color: 0xd9a57c })); h.position.y = 1.62;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.6, 0.1), b.material); arm.position.set(0.3, 1.5, 0); arm.rotation.z = -0.5;
    passenger.add(b, h, arm); passenger.visible = false; scene.add(passenger); }
  game = new Game({ W, player, traffic, peds, dests, save, writeSave, showScore, toast, banner, sfx, style: styleMsg, setBeacon, setPassenger, hudMission, applyCar, openGarage,
    showWanted, resetWanted: () => { wantedT = 0; }, smoke: (lv, d) => smoke.update(lv, d, player) });
  smoke = new Smoke(scene, T.glow);
  for (const g of game.garages) {
    const y = W.hAt(g.x, g.z);
    const rgeo = new THREE.RingGeometry(7.5, 9.5, 28); rgeo.rotateX(-Math.PI / 2);
    const r = new THREE.Mesh(rgeo, new THREE.MeshBasicMaterial({ color: 0x38d39f, transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12 }));
    r.position.set(g.x, y + 0.25, g.z);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 0.2), new THREE.MeshBasicMaterial({ color: 0x38d39f })); sign.position.set(g.x, y + 6, g.z);
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 6, 0.16), new THREE.MeshLambertMaterial({ color: 0x2c2e30 })); pole.position.set(g.x, y + 3, g.z);
    scene.add(r, sign, pole);
    gMarks.push({ x: g.x, z: g.z, color: '#38d39f', label: 'G' });
  }
  applyCar(); showScore();
  applyEnv(env);
  setBeacon(null); hudMission(null);
  camH = player.h;
  resize();
  updateCamera(0.016, true);
  renderer.compile(scene, camera);
  $('menu').classList.add('hide');
  $('hud').hidden = false;
  mini = new Minimap($('mini'), CITY, W);
  running = true;
  canvas.focus();
  toast('Bienvenue à Lyon. Une première mission arrive ; J pour choisir, Maj pour le boost.', 5);
  last = performance.now();
  requestAnimationFrame(frame);
  window.__game = { player, W, traffic, peds, dests, save, skids, game, CARS, closeModal: () => closeModal(), view: (...a) => { dbg = a.length ? a : null; }, mons: CITY.m, state: () => ({ mode, envT, cycleOn, cycleT, wanted: traffic.wanted, mapOpen, paused }), tp: (x, z, h) => { player.place(x, z, h); camH = h; camT = 1; updateCamera(0.016, true); }, setPreset: (i) => { setMode(i); if (i < 4) { envT = 1; mixEnv(env, envTo, envTo, 0); applyEnv(env); } }, setCam: (m) => { camMode = m; }, setWanted: (n) => { traffic.wanted = n; wantedT = 0; showWanted(); }, get fps() { return fps; }, get scale() { return scale; }, renderer, env };
}

function showWanted() {
  const el = $('wanted');
  el.className = traffic.wanted > 0 ? 'on' : '';
  el.querySelectorAll('i').forEach((s, i) => s.classList.toggle('lit', i < traffic.wanted));
}
function raiseWanted(msg) {
  if (wantedCool > 0) return;
  wantedCool = 3;
  if (traffic.wanted < 3) { traffic.wanted++; toast(msg); }
  wantedT = 0;
  showWanted();
}

const pad = { axis: 0, gas: 0, stop: 0, brake: false, boost: false, prev: [] };
function pollPad() {
  pad.axis = 0; pad.gas = 0; pad.stop = 0; pad.brake = false; pad.boost = false;
  let gp = null;
  try { const l = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of l) if (g && g.connected) { gp = g; break; } } catch (e) { return; }
  if (!gp) return;
  const b = (i) => (gp.buttons[i] ? gp.buttons[i].value : 0);
  pad.axis = gp.axes[0] || 0;
  if (b(14) > 0.5) pad.axis = -1; else if (b(15) > 0.5) pad.axis = 1;
  pad.gas = b(7); pad.stop = b(6); pad.brake = b(0) > 0.5 || b(5) > 0.5; pad.boost = b(4) > 0.5;
  const edge = (i) => { const now = b(i) > 0.5, was = pad.prev[i]; pad.prev[i] = now; return now && !was; };
  if (edge(3)) cycleCam();
  if (edge(2)) honk();
  if (edge(1)) setMode((mode + 1) % MODES.length);
  if (edge(9)) togglePause();
  if (edge(8)) toggleMap();
  if (edge(12)) openJobs();
}

let last = 0, fAcc = 0, fN = 0, fps = 0, tick = 0, nameT = 0, warm = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (!running) return;
  const raw = (now - last) / 1000;
  last = now;
  pollPad();
  if (paused) return;
  const dt = Math.min(0.05, Math.max(0.001, raw));
  tick++;
  // résolution dynamique : garde le jeu fluide sur les petites machines
  fAcc += raw; fN++; warm += raw;
  if (fAcc >= 1) {
    fps = fN / fAcc; fAcc = 0; fN = 0;
    $('fps').textContent = Math.round(fps) + ' ips';
    if (warm > 3) {
      const maxS = Math.min(window.devicePixelRatio || 1, Q.maxPR);
      if (fps < 27 && scale > Q.minPR) { scale = Math.max(Q.minPR, scale * 0.85); resize(); }
      else if (fps < 22 && Q.far > 260) { Q.far = Math.max(260, Q.far * 0.85); fogFar0 = Math.min(Q.far, env.far); fogNear0 = Math.min(env.near, Q.far * 0.3); }
      else if (fps < 22) { traffic.active = Math.max(4, traffic.active - 2); peds.active = Math.max(6, peds.active - 6); }
      else if (fps > 50 && scale < maxS) { scale = Math.min(maxS, scale * 1.1); resize(); }
    }
  }

  inp.axis = pad.axis; inp.gas = pad.gas; inp.stop = pad.stop; inp.brake = kb.brake || pad.brake; inp.boost = kb.boost || pad.boost;
  const ev = player.update(dt, inp, W);
  if (ev === 'water') { toast(player.x < 120 ? 'Plouf ! La Saône ne se traverse pas en voiture.' : 'Plouf ! Le Rhône ne se traverse pas en voiture.'); }
  else if (ev === 'respawn') { player.place(player.safe.x, player.safe.z, player.safe.h); camH = player.h; updateCamera(dt, true); }
  else if (ev === 'edge' && now - edgeT > 5000) { edgeT = now; toast('Limite du prototype : la suite de Lyon reste à construire.'); }

  // feux : nord-sud vert, rouge partout, est-ouest vert, rouge partout
  sigT = (sigT + dt) % 34;
  const sg = sigT < 14 ? 0 : sigT < 17 ? -1 : sigT < 31 ? 1 : -1;
  if (sg !== W.sigGreen) W.setSignals(sg);

  traffic.update(dt, player);
  peds.update(dt, player);
  skids.update(player);
  if (player.impact > 3) shake = Math.min(3, shake + player.impact * 0.12);
  const fi = { impact: player.impact, water: ev === 'water', busted: false };
  player.impact = 0;

  // police : un accrochage sérieux déclenche les recherches
  wantedCool = Math.max(0, wantedCool - dt);
  if (traffic.copCrash > 3) raiseWanted('Tu as percuté la police : les recherches s\'intensifient.');
  else if (traffic.crash > 5.5) raiseWanted('Accrochage signalé : la police te recherche.');
  traffic.crash = 0; traffic.copCrash = 0;
  if (traffic.wanted > 0) {
    if (traffic.copNear > 120) wantedT += dt; else wantedT = Math.max(0, wantedT - dt * 0.5);
    if (wantedT > 16) { traffic.wanted--; wantedT = 0; showWanted(); if (traffic.wanted === 0) toast('Tu as semé la police.'); }
    if (traffic.bustT > 2.2) {
      const fine = Math.min(save.money, 60 * traffic.wanted);
      save.money -= fine; writeSave(); showScore();
      toast('Arrêté par la police. Amende : ' + fine + ' €', 4.5);
      traffic.clearPolice(); showWanted(); player.frozen = 2.5; fi.busted = true;
    }
  }

  // missions, état de la voiture, primes
  game.update(dt, now, fi);
  if (beam.visible) beam.material.opacity = 0.16 + Math.sin(now * 0.004) * 0.05;
  if (passenger.visible) passenger.rotation.y = Math.atan2(player.x - passenger.position.x, player.z - passenger.position.z);

  // ambiance : fondu entre deux réglages, ou journée qui défile
  if (cycleOn) { cycleT = (cycleT + dt / CYCLE) % 1; if (tick % 3 === 0) { cycleEnv(cycleT); applyEnv(env); } }
  else if (envT < 1) { envT = Math.min(1, envT + dt / 1.6); mixEnv(env, envFrom, envTo, envT * envT * (3 - 2 * envT)); applyEnv(env); }
  sky.material.uniforms.time.value = now * 0.001;
  if (W.mats.water.uniforms) W.mats.water.uniforms.time.value = now * 0.001;

  // en hauteur, la vue porte plus loin (panoramas de Fourvière et de la Croix-Rousse)
  const lift = 1 + clamp((dbg ? dbg[1] : player.y) / 40, 0, 2);
  scene.fog.far = fogFar0 * lift; scene.fog.near = Math.min(fogNear0 * (1 + (lift - 1) * 2.4), fogFar0 * lift * 0.55);
  updateCamera(dt, false);
  sky.position.copy(camera.position);
  const sd = sun.userData.dir;
  sun.position.set(player.x + sd.x * 220, player.y + sd.y * 220, player.z + sd.z * 220);
  sun.target.position.set(player.x, player.y, player.z);
  if (rain.visible) {
    rain.position.set(camera.position.x, camera.position.y - 10, camera.position.z);
    const a = rain.geometry.attributes.position, p = a.array, fall = dt * 27;
    for (let i = 0; i < p.length; i += 6) {
      p[i + 1] -= fall; p[i + 4] -= fall;
      if (p[i + 4] < 0) { p[i + 1] += 24; p[i + 4] += 24; }
    }
    a.needsUpdate = true;
  }
  if (tick % 12 === 1) {
    const lim = scene.fog.far, cx = camera.position.x, cz = camera.position.z;
    for (const c of W.cull) {
      const vis = Math.hypot(c.x - cx, c.z - cz) < (c.tree ? Math.min(lim, Q.treeFar * lift) : lim) + c.r * 1.3;
      for (const m of c.ms) m.visible = vis;
    }
  }
  renderer.render(scene, camera);

  // interface
  $('kmh').textContent = Math.round(Math.abs(player.vf) * 3.6);
  if ((tick & 1) === 0) mini.draw(player.x, player.z, camMode === 2 ? Math.PI : player.h, game.target, traffic.cops, now, game.route, gMarks);
  if ((tick & 3) === 0) { $('hpB').style.width = Math.max(0, game.hp) + '%'; $('hpB').className = game.hp < 25 ? 'low' : game.hp < 50 ? 'mid' : ''; $('boB').style.width = player.boost * 100 + '%'; }
  if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('banner').className = ''; }
  if (styleT > 0) { styleT -= dt; if (styleT <= 0) $('style').classList.remove('on'); }
  if (mapOpen && tick % 6 === 0) drawBigMap(now);
  nameT -= dt;
  if (nameT <= 0) { nameT = 0.3; const n = placeName(W, player.x, player.z); if ($('street').textContent !== n) $('street').textContent = n; }
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on'); }
  updateAudio(now);
}

function drawBigMap(now) {
  const cv = $('bigmap'), dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const g = cv.getContext('2d'), m = mini.map;
  const k = Math.min(w / m.width, h / m.height), ox = (w - m.width * k) / 2, oy = (h - m.height * k) / 2;
  g.clearRect(0, 0, w, h);
  g.drawImage(m, ox, oy, m.width * k, m.height * k);
  const X = (x) => ox + (x - W.gx0) * 0.5 * k, Z = (z) => oy + (z - W.gz0) * 0.5 * k;
  g.font = `${12 * dpr}px system-ui, sans-serif`; g.textAlign = 'center';
  if (game.route) {
    const r = game.route.pts;
    g.strokeStyle = '#b06cff'; g.lineWidth = 4 * dpr; g.lineJoin = 'round'; g.beginPath();
    for (let i = 0; i < r.length; i += 2) (i ? g.lineTo(X(r[i]), Z(r[i + 1])) : g.moveTo(X(r[i]), Z(r[i + 1])));
    g.stroke();
  }
  for (const d of dests) {
    const known = save.found.includes(d.name);
    g.fillStyle = known ? '#ffd23f' : 'rgba(244,239,230,.45)';
    g.beginPath(); g.arc(X(d.x), Z(d.z), (known ? 3.5 : 2.5) * dpr, 0, 7); g.fill();
    if (known && k > 0.9) { g.fillStyle = 'rgba(244,239,230,.8)'; g.fillText(d.name, X(d.x), Z(d.z) - 7 * dpr); }
  }
  for (const m of gMarks) { g.fillStyle = m.color; g.beginPath(); g.arc(X(m.x), Z(m.z), 7 * dpr, 0, 7); g.fill(); g.fillStyle = '#0d1512'; g.fillText('G', X(m.x), Z(m.z) + 4 * dpr); }
  if (game.target) { g.fillStyle = '#ffd23f'; g.strokeStyle = '#111'; g.lineWidth = 2 * dpr; g.beginPath(); g.arc(X(game.target.x), Z(game.target.z), 7 * dpr, 0, 7); g.fill(); g.stroke(); }
  for (const c of traffic.cops) if (c.on) { g.fillStyle = Math.floor(now / 250) % 2 ? '#4f7dff' : '#ffffff'; g.beginPath(); g.arc(X(c.x), Z(c.z), 5 * dpr, 0, 7); g.fill(); }
  g.save(); g.translate(X(player.x), Z(player.z)); g.rotate(Math.PI - player.h);
  g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 1.5 * dpr;
  g.beginPath(); g.moveTo(0, -10 * dpr); g.lineTo(7 * dpr, 8 * dpr); g.lineTo(0, 4 * dpr); g.lineTo(-7 * dpr, 8 * dpr); g.closePath(); g.fill(); g.stroke();
  g.restore();
}

// ---------- fenêtres : missions et garage ----------
function openModal(id) { modal = id; paused = true; $(id).classList.add('on'); updateAudio(performance.now()); }
function closeModal() { if (!modal) return; $(modal).classList.remove('on'); modal = null; paused = false; last = performance.now(); canvas.focus(); }
const medalOf = (ci) => { const b = save.best[ci.id]; if (!b) return 'pas encore couru'; return 'record ' + fmtT(b); };
function openJobs() {
  if (!running || (modal && modal !== 'jobs')) return;
  if (modal === 'jobs') { closeModal(); return; }
  const el = $('jobsList');
  const row = (t, d, a) => `<button class="job" data-job="${a}"><b>${t}</b><small>${d}</small></button>`;
  let h = row('Taxi', 'Prends un client et dépose-le en douceur. Pourboire si tu es dans les temps. Réussies : ' + (save.done.taxi || 0), 'taxi')
    + row('Livraison express', 'Trois colis fragiles, un chrono serré. Réussies : ' + (save.done.livraison || 0), 'livraison')
    + row('Fuite', 'Trois étoiles d\'entrée : sème la police. Réussies : ' + (save.done.fuite || 0), 'fuite');
  for (const ci of game.circuits) h += row('Contre-la-montre : ' + ci.name, (ci.cps.length - 1) + ' passages · ' + medalOf(ci), 'course:' + ci.id);
  if (game.m) h += row('Abandonner la mission en cours', game.m.title, 'stop');
  el.innerHTML = h;
  el.querySelectorAll('[data-job]').forEach((b) => b.addEventListener('click', () => {
    const a = b.dataset.job; closeModal();
    if (a === 'stop') game.abandon(); else if (a.startsWith('course:')) game.start('course', a.slice(7)); else game.start(a);
  }));
  openModal('jobs');
}
function openGarage(g) {
  const draw = () => {
    $('garT').textContent = g.name;
    $('garM').textContent = save.money + ' €';
    const cost = game.repairCost();
    let h = `<button class="job" data-g="repair" ${cost <= 0 || save.money < cost ? 'disabled' : ''}><b>Réparer la voiture</b><small>État ${Math.round(game.hp)} % · ${cost <= 0 ? 'rien à réparer' : cost + ' €'}</small></button>`;
    for (const [id, c] of Object.entries(CARS)) {
      const own = save.cars.includes(id), cur = save.car === id;
      const bar = (v, max) => '<i class="st"><i style="width:' + Math.round((v / max) * 100) + '%"></i></i>';
      h += `<button class="job car${cur ? ' sel' : ''}" data-g="car:${id}" ${!own && save.money < c.price ? 'disabled' : ''}><b>${c.label}${cur ? ' · en service' : own ? ' · au garage' : ' · ' + c.price + ' €'}</b><small>${c.desc}</small>
        <span class="stats">Vitesse ${bar(c.vmax, 60)} Reprise ${bar(c.acc, 12.6)} Solidité ${bar(1 / c.dmg, 1 / 0.55)}</span></button>`;
    }
    h += '<div class="sw">' + COLORS.map((c) => `<button data-g="col:${c}" style="background:${c}" class="${save.color === c ? 'sel' : ''}" aria-label="Couleur ${c}"></button>`).join('') + '</div>';
    $('garList').innerHTML = h;
    $('garList').querySelectorAll('[data-g]').forEach((b) => b.addEventListener('click', () => {
      const a = b.dataset.g;
      if (a === 'repair') game.repair(); else if (a.startsWith('car:')) game.buy(a.slice(4)); else if (a.startsWith('col:')) game.paint(a.slice(4));
      draw();
    }));
  };
  draw();
  openModal('garage');
}

// ---------- commandes ----------
const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
function key(e, on) {
  const k = KEYS[e.code];
  if (k) { inp[k] = on; e.preventDefault(); return; }
  if (e.code === 'Space') { kb.brake = on; e.preventDefault(); return; }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { kb.boost = on; return; }
  if (!on || !running || e.repeat) return;
  const ch = (e.key || '').toLowerCase();
  if (modal) { if (e.code === 'Escape' || e.code === 'KeyJ') closeModal(); return; }
  if (e.code === 'KeyJ') openJobs();
  else if (e.code === 'KeyC') cycleCam();
  else if (e.code === 'KeyN') setMode((mode + 1) % MODES.length);
  else if (e.code === 'KeyR') { player.place(player.safe.x, player.safe.z, player.safe.h); camH = player.h; }
  else if (e.code === 'KeyH') honk();
  else if (ch === 'm' || e.code === 'Tab') { toggleMap(); e.preventDefault(); }
  else if (e.code === 'Escape' && mapOpen) toggleMap();
  else if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
}
function cycleCam() { if (!running) return; camMode = (camMode + 1) % 3; $('bCam').textContent = 'Caméra : ' + CAMS[camMode]; camH = player.h; camT = 1; updateCamera(0.016, true); }
function togglePause() {
  if (!running || modal) return;
  paused = !paused;
  $('pause').classList.toggle('on', paused);
  if (!paused) last = performance.now();
  updateAudio(performance.now());
}
function toggleMap() {
  if (!running || modal) return;
  mapOpen = !mapOpen;
  $('mapwrap').classList.toggle('on', mapOpen);
  if (mapOpen) drawBigMap(performance.now());
}
window.addEventListener('keydown', (e) => key(e, true));
window.addEventListener('keyup', (e) => key(e, false));
window.addEventListener('blur', () => { for (const k of ['up', 'down', 'left', 'right']) inp[k] = false; kb.brake = false; kb.boost = false; });
window.addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => { if (document.hidden && running && !paused) togglePause(); });

$('bAmb').addEventListener('click', () => setMode((mode + 1) % MODES.length));
$('bCam').addEventListener('click', cycleCam);
$('bMap').addEventListener('click', toggleMap);
$('bJobs').addEventListener('click', openJobs);
$('jobsX').addEventListener('click', closeModal);
$('garX').addEventListener('click', closeModal);
$('mapwrap').addEventListener('click', toggleMap);
$('bSnd').addEventListener('click', () => { sound = !sound; $('bSnd').textContent = 'Son : ' + (sound ? 'oui' : 'non'); });
$('bPause').addEventListener('click', togglePause);
$('resume').addEventListener('click', togglePause);
for (const el of document.querySelectorAll('[data-k]')) {
  const k = el.dataset.k;
  const set = (on) => (e) => { e.preventDefault(); if (k === 'brake') kb.brake = on; else if (k === 'boost') kb.boost = on; else if (k === 'horn') { if (on) honk(); } else inp[k] = on; };
  el.addEventListener('pointerdown', set(true));
  el.addEventListener('pointerup', set(false));
  el.addEventListener('pointerleave', set(false));
  el.addEventListener('pointercancel', set(false));
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}
if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');

let quality = 'med';
try { const q = localStorage.getItem('lyon-qualite'); if (q && QUALITY[q]) quality = q; } catch (e) { /* stockage indisponible */ }
const qBtns = document.querySelectorAll('[data-q]');
const showQ = () => qBtns.forEach((b) => b.classList.toggle('sel', b.dataset.q === quality));
qBtns.forEach((b) => b.addEventListener('click', () => { quality = b.dataset.q; showQ(); try { localStorage.setItem('lyon-qualite', quality); } catch (e) { /* ignoré */ } }));
showQ();
$('play').addEventListener('click', () => {
  if (running) return;
  $('play').disabled = true;
  $('load').textContent = 'Préparation…';
  initAudio();
  setTimeout(() => start(quality).catch((err) => { $('load').textContent = 'Erreur au démarrage : ' + err.message; console.error(err); }), 60);
});
