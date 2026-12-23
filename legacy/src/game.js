import * as THREE from 'three';
import { clamp } from './util.js';

// ---------- GPS : plus court chemin par les rues ----------
export class Nav {
  constructor(W) {
    this.W = W;
    const N = W.nodes.length;
    this.out = Array.from({ length: N }, () => []);
    this.inc = Array.from({ length: N }, () => []);
    this.incAll = Array.from({ length: N }, () => []);
    this.outAll = Array.from({ length: N }, () => []);
    for (const e of W.edges) {
      if (e.len < 0.5) continue;
      const cost = e.len * (e.t === 9 ? 4 : e.t === 8 ? 2.2 : e.t === 7 ? 1.6 : e.t === 6 ? 1.3 : 1);
      const fw = { e, dir: 1, o: e.b2, cost }, bw = { e, dir: -1, o: e.a, cost };
      this.out[e.a].push(fw); this.inc[e.b2].push({ from: e.a, cost });
      if (!e.o) { this.out[e.b2].push(bw); this.inc[e.a].push({ from: e.b2, cost }); }
      this.outAll[e.a].push(fw); this.outAll[e.b2].push(bw);
      this.incAll[e.b2].push({ from: e.a, cost }); this.incAll[e.a].push({ from: e.b2, cost });
    }
    this.dist = new Float32Array(N);
    this.has = false; this.loose = false;
  }
  nearest(x, z) {
    const W = this.W, S4 = W.roadHash.s, meta = W.roadHash.meta;
    for (const rad of [60, 200]) {
      let best = rad, bid = -1, bt = 0;
      W.roadHash.query(x, z, rad, (id) => {
        const x1 = S4[id * 4], z1 = S4[id * 4 + 1], ex = S4[id * 4 + 2] - x1, ez = S4[id * 4 + 3] - z1;
        const t = clamp(((x - x1) * ex + (z - z1) * ez) / (ex * ex + ez * ez || 1), 0, 1);
        const d = Math.hypot(x - x1 - ex * t, z - z1 - ez * t);
        if (d < best) { best = d; bid = id; bt = t; }
      });
      if (bid >= 0) {
        const e = W.edges[meta[bid] >> 10], si = meta[bid] & 1023;
        const sl = Math.hypot(S4[bid * 4 + 2] - S4[bid * 4], S4[bid * 4 + 3] - S4[bid * 4 + 1]);
        return { e, s: e.cum[si] + bt * sl, d: best };
      }
    }
    return null;
  }
  field(loose) {
    const e = this.te, d = this.dist, inc = loose ? this.incAll : this.inc;
    d.fill(1e9);
    d[e.a] = this.ts;
    if (!e.o || loose) d[e.b2] = e.len - this.ts;
    const q = [e.a, e.b2];
    for (let i = 0; i < q.length && i < 60000; i++) {
      const n = q[i], dn = d[n];
      if (dn >= 1e9) continue;
      const a = inc[n];
      for (let k = 0; k < a.length; k++) { const nd = dn + a[k].cost; if (nd < d[a[k].from] - 0.5) { d[a[k].from] = nd; q.push(a[k].from); } }
    }
    this.loose = loose;
  }
  setTarget(x, z) {
    const n = this.nearest(x, z);
    if (!n) { this.has = false; return false; }
    this.te = n.e; this.ts = n.s; this.tx = x; this.tz = z; this.has = true;
    this.field(false);
    return true;
  }
  // itinéraire depuis (px, pz) : { pts: [x, z, ...], len } ou null
  route(px, pz) {
    if (!this.has) return null;
    const n = this.nearest(px, pz);
    if (!n) return null;
    for (let pass = 0; pass < 2; pass++) {
      const r = this.trace(px, pz, n);
      if (r) return r;
      if (this.loose) return null;
      this.field(true);            // sens interdits ignorés en dernier recours
    }
    return null;
  }
  trace(px, pz, n) {
    const e = n.e, d = this.dist, out = this.loose ? this.outAll : this.out, pts = [px, pz];
    const along = (ed, s0, s1) => {
      const c = ed.cum, p = ed.pts, m = c.length;
      if (s1 >= s0) { for (let i = 0; i < m; i++) if (c[i] > s0 && c[i] < s1) pts.push(p[i * 2], p[i * 2 + 1]); }
      else for (let i = m - 1; i >= 0; i--) if (c[i] < s0 && c[i] > s1) pts.push(p[i * 2], p[i * 2 + 1]);
    };
    const endPt = (ed, s) => { const i = s <= 0 ? 0 : ed.cum.length - 1; pts.push(ed.pts[i * 2], ed.pts[i * 2 + 1]); };
    const finish = () => { pts.push(this.tx, this.tz); let len = 0; for (let i = 2; i < pts.length; i += 2) len += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]); return { pts, len }; };
    if (e === this.te && (this.ts >= n.s || !e.o || this.loose) && Math.abs(this.ts - n.s) < 160) { along(e, n.s, this.ts); return finish(); }
    const cb = e.len - n.s + d[e.b2], ca = !e.o || this.loose ? n.s + d[e.a] : 1e9;
    if (Math.min(ca, cb) >= 1e8) return null;
    let node;
    if (cb <= ca) { along(e, n.s, e.len); endPt(e, e.len); node = e.b2; } else { along(e, n.s, 0); endPt(e, 0); node = e.a; }
    for (let step = 0; step < 400; step++) {
      const te = this.te;
      if (node === te.a && Math.abs(d[node] - this.ts) < 0.6) { along(te, 0, this.ts); return finish(); }
      if (node === te.b2 && Math.abs(d[node] - (te.len - this.ts)) < 0.6) { along(te, te.len, this.ts); return finish(); }
      let best = 1e9, pick = null;
      const o = out[node];
      for (let k = 0; k < o.length; k++) { const c = o[k].cost + d[o[k].o]; if (c < best) { best = c; pick = o[k]; } }
      if (!pick || best >= 1e8) return null;
      if (pick.dir > 0) { along(pick.e, 0, pick.e.len); endPt(pick.e, pick.e.len); } else { along(pick.e, pick.e.len, 0); endPt(pick.e, 0); }
      node = pick.o;
    }
    return null;
  }
}

export const CARS = {
  citadine: { label: 'Citadine', price: 150, acc: 8.6, vmax: 38, grip: 1.1, dmg: 1.25, steer: 1.18, desc: 'Courte et vive : idéale dans les petites rues.' },
  berline: { label: 'Berline', price: 0, acc: 9.2, vmax: 46, grip: 1.0, dmg: 1.0, steer: 1.0, desc: 'Équilibrée. Ta voiture de départ.' },
  utilitaire: { label: 'Utilitaire', price: 320, acc: 7.4, vmax: 36, grip: 0.92, dmg: 0.55, steer: 0.92, desc: 'Lent mais très solide. Livraisons payées 25 % de plus.' },
  sportive: { label: 'Sportive', price: 950, acc: 12.6, vmax: 60, grip: 1.16, dmg: 1.1, steer: 1.05, desc: 'Rapide et accrocheuse. Pour les contre-la-montre.' },
};
export const COLORS = ['#b3121c', '#1f3f8f', '#e8e6e0', '#17181b', '#d99a1c', '#2f6b4a', '#7a2f6b', '#8d9096'];
const CIRCUITS = [
  { id: 'presquile', name: "Tour de la Presqu'île", pts: ['Place Bellecour', 'Place de la République', 'Place des Cordeliers', 'Place des Terreaux'] },
  { id: 'fourviere', name: 'Montée de Fourvière', pts: ['Place Saint Jean', 'Théâtre Gallo-Romain de Fourvière', 'Place de Fourvière', 'Tour métallique de Fourvière'] },
  { id: 'pentes', name: 'Pentes de la Croix-Rousse', pts: ['Place des Terreaux', 'Place Sathonay', 'Place Colbert', 'Place de la Croix-Rousse', 'Esplanade du Gros Caillou'] },
  { id: 'quais', name: 'Quais du Rhône', pts: ['Place Antonin-Poncet', 'Grand Hôtel-Dieu', 'Place des Cordeliers', 'Opéra de Lyon'] },
];
const GARAGES = [[120, 230, 'Garage Bellecour'], [-40, -1750, 'Garage Croix-Rousse'], [720, -300, 'Garage Préfecture'], [-430, -150, 'Garage Saint-Georges'], [150, -900, 'Garage Terreaux']];
const QUOTES = ['« {d}, s\'il vous plaît. »', '« Vous pouvez me déposer {d} ? Je suis pressé. »', '« Direction {d}, et doucement dans les virages. »', '« {d}. Évitez les pavés si possible ! »'];
const fmtT = (s) => { s = Math.max(0, s); const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1).replace('.', ','); };
const r5 = (v) => Math.max(5, Math.round(v / 5) * 5);

export class Game {
  constructor(c) {
    this.c = c;
    this.nav = new Nav(c.W);
    this.m = null; this.offerT = 5; this.routeT = 0; this.route = null; this.target = null;
    this.hp = 100; this.hitCool = 0; this.findT = 0; this.driftT = 0; this.near = new Map(); this.styleCool = 0;
    this.garageLock = null; this.misT = 0;
    const W = c.W;
    this.spots = [];
    W.nodes.forEach((nd, i) => { if (nd.deg >= 2 && nd.t <= 6 && nd.x > W.minX + 40 && nd.x < W.maxX - 40 && nd.z > W.minZ + 40 && nd.z < W.maxZ - 40 && W.isLand(nd.x, nd.z)) this.spots.push(i); });
    const snap = (x, z) => { let b = 1e9, bn = null; for (const i of this.spots) { const nd = W.nodes[i], d = Math.hypot(nd.x - x, nd.z - z); if (d < b) { b = d; bn = nd; } } return bn; };
    this.garages = GARAGES.map(([x, z, name]) => { const nd = snap(x, z); return { x: nd.x, z: nd.z, name }; });
    this.circuits = CIRCUITS.map((ci) => ({ ...ci, cps: ci.pts.map((n) => c.dests.find((d) => d.name === n)).filter(Boolean) })).filter((ci) => ci.cps.length >= 3);
    const s = c.save;
    s.found = s.found || []; s.best = s.best || {}; s.cars = s.cars || ['berline']; s.car = s.car || 'berline'; s.color = s.color || COLORS[0]; s.done = s.done || {};
  }
  get car() { return CARS[this.c.save.car] || CARS.berline; }

  pickSpot(from, minD, maxD) {
    const W = this.c.W;
    for (let i = 0; i < 60; i++) {
      const nd = W.nodes[this.spots[Math.floor(Math.random() * this.spots.length)]];
      const d = Math.hypot(nd.x - from.x, nd.z - from.z);
      if (d >= minD && d <= maxD) return { x: nd.x, z: nd.z };
    }
    return null;
  }
  goto(pt, color) {
    this.target = pt;
    this.c.setBeacon(pt, color);
    this.route = null; this.routeT = 0;
    if (pt) this.nav.setTarget(pt.x, pt.z);
  }
  streetOf(pt) { const n = this.nav.nearest(pt.x, pt.z); return (n && n.e.name) || 'la ville'; }

  start(type, arg) {
    const c = this.c, P = c.player;
    if (this.m) this.end(false, null, true);
    c.traffic.clearPolice(); c.showWanted();
    const m = (this.m = { type, stage: 0, t: 0, hold: 0 });
    if (type === 'taxi') {
      m.title = 'Taxi';
      m.A = this.pickSpot(P, 120, 450) || this.pickSpot(P, 60, 900);
      const far = c.dests.filter((d) => Math.hypot(d.x - m.A.x, d.z - m.A.z) > 450);
      m.B = far[Math.floor(Math.random() * far.length)] || c.dests[0];
      m.line = 'Rejoins le client, ' + this.streetOf(m.A);
      this.goto(m.A, 0x4fb3ff); c.setPassenger(m.A);
    } else if (type === 'livraison') {
      m.title = 'Livraison express';
      m.A = this.pickSpot(P, 100, 400) || this.pickSpot(P, 60, 900);
      m.B = this.pickSpot(m.A, 450, 1200) || this.pickSpot(m.A, 250, 2000);
      m.line = 'Récupère les colis, ' + this.streetOf(m.A);
      m.parcels = 3;
      this.goto(m.A, 0x4fb3ff);
    } else if (type === 'course') {
      const ci = this.circuits.find((q) => q.id === arg) || this.circuits[0];
      m.title = 'Contre-la-montre'; m.ci = ci; m.i = 0;
      m.line = 'Rejoins le départ : ' + ci.cps[0].name;
      // longueur du circuit par les rues, pour fixer les temps à battre
      let L = 0;
      for (let i = 0; i < ci.cps.length - 1; i++) { this.nav.setTarget(ci.cps[i + 1].x, ci.cps[i + 1].z); const r = this.nav.route(ci.cps[i].x, ci.cps[i].z); L += r ? r.len : Math.hypot(ci.cps[i + 1].x - ci.cps[i].x, ci.cps[i + 1].z - ci.cps[i].z) * 1.4; }
      m.L = L; m.gold = L / 15.5; m.silver = L / 12.5; m.bronze = L / 10;
      this.goto(ci.cps[0], 0xff7a3d);
    } else if (type === 'fuite') {
      m.title = 'Fuite'; m.stage = 1; m.line = 'Sème la police';
      c.traffic.wanted = 3; c.traffic.pathT = 0; c.resetWanted(); c.showWanted();
      this.goto(null);
      c.toast('La police est à tes trousses : garde tes distances jusqu\'à perdre les trois étoiles.', 5);
    }
    this.offerT = 1e9;
    c.sfx('tick');
    if (type !== 'fuite') c.toast('Nouvelle mission : ' + m.title + '. Touche J pour en changer.', 4);
  }

  end(ok, msg, silent, pay = 0) {
    const c = this.c, m = this.m;
    if (!m) return;
    this.m = null; this.goto(null); c.setPassenger(null);
    this.offerT = 7;
    if (m.type === 'fuite') { c.traffic.clearPolice(); c.showWanted(); }
    if (silent) return;
    if (ok) {
      c.save.money += pay; c.save.runs++; c.save.done[m.type] = (c.save.done[m.type] || 0) + 1;
      c.writeSave(); c.showScore();
      c.banner('Mission réussie', msg + ' · +' + pay + ' €', true); c.sfx('win');
    } else { c.banner('Mission échouée', msg, false); c.sfx('fail'); }
  }
  abandon() { if (this.m) { this.end(false, null, true); this.c.toast('Mission abandonnée.'); } }

  money(v, label) {
    const c = this.c;
    c.save.money += v; c.writeSave(); c.showScore();
    c.style(label + ' +' + v + ' €'); c.sfx('cash');
  }

  repairCost() { return Math.ceil((100 - this.hp) * 0.8); }
  repair() { const c = this.c, k = this.repairCost(); if (k <= 0 || c.save.money < k) return false; c.save.money -= k; this.hp = 100; c.writeSave(); c.showScore(); c.sfx('cash'); return true; }
  buy(name) {
    const c = this.c, s = c.save, car = CARS[name];
    if (!car) return false;
    if (!s.cars.includes(name)) { if (s.money < car.price) return false; s.money -= car.price; s.cars.push(name); c.sfx('win'); }
    s.car = name; c.applyCar(); c.writeSave(); c.showScore();
    return true;
  }
  paint(hex) { const c = this.c; c.save.color = hex; c.applyCar(); c.writeSave(); }

  // appelé à chaque image ; fi = { impact, water, busted, crashCar }
  update(dt, now, fi) {
    const c = this.c, P = c.player, T = c.traffic, W = c.W, m = this.m;
    const sp = Math.hypot(P.vx, P.vz);

    // ----- état de la voiture -----
    this.hitCool -= dt;
    if (fi.impact > 4.5 && this.hitCool <= 0) {
      this.hp -= (fi.impact - 4) * 2.3 * this.car.dmg; this.hitCool = 0.35;
      c.sfx('crash', clamp(fi.impact / 18, 0.25, 1));
    }
    if (fi.water) this.hp -= 20;
    if (this.hp <= 0) {
      const fee = Math.min(c.save.money, 60);
      c.save.money -= fee; c.writeSave(); c.showScore();
      this.hp = 70; P.place(P.safe.x, P.safe.z, P.safe.h); P.frozen = 2;
      if (m) this.end(false, 'Voiture hors d\'usage', false); else c.banner('Panne', 'Dépannage : ' + fee + ' €', false);
      c.toast('La voiture est remorquée et remise en état. Passe au garage pour une réparation complète.', 5);
      return;
    }
    P.power = this.hp < 22 ? 0.6 : this.hp < 40 ? 0.85 : 1;
    c.smoke(this.hp < 40 ? (40 - this.hp) / 40 : 0, dt);

    // ----- primes de style : dérapage et frôlement -----
    this.styleCool -= dt;
    if (P.slip && sp > 9 && P.sink === 0) this.driftT += dt;
    else { if (this.driftT > 1.3 && fi.impact < 3 && this.styleCool <= 0) { this.money(r5(this.driftT * 7), 'Dérapage'); this.styleCool = 1; } this.driftT = 0; }
    if (sp > 14) {
      for (const k of T.cars) {
        if (!k.e) continue;
        const d = Math.hypot(k.x - P.x, k.z - P.z);
        const st = this.near.get(k);
        if (d < 3.6 + k.half && k.stun <= 0) { if (!st) this.near.set(k, 1); }
        else if (st && d > 7 + k.half) { this.near.delete(k); if (k.stun <= 0 && this.styleCool <= 0 && sp > 14) { this.money(10, 'Frôlement'); this.styleCool = 0.8; } }
        if (k.stun > 0) this.near.delete(k);
      }
    } else if (this.near.size) this.near.clear();

    // ----- découverte des lieux -----
    this.findT -= dt;
    if (this.findT <= 0) {
      this.findT = 0.5;
      for (const d of c.dests) {
        if (c.save.found.includes(d.name) || Math.hypot(d.x - P.x, d.z - P.z) > 32) continue;
        c.save.found.push(d.name);
        const all = c.save.found.length >= c.dests.length;
        c.save.money += all ? 500 : 25; c.writeSave(); c.showScore(); c.sfx('cash');
        c.toast(all ? 'Tous les lieux découverts ! Prime : 500 €' : 'Lieu découvert : ' + d.name + ' (' + c.save.found.length + '/' + c.dests.length + ') · +25 €', 4);
        break;
      }
      // garages
      let inG = null;
      for (const g of this.garages) if (Math.hypot(g.x - P.x, g.z - P.z) < 10) inG = g;
      if (!inG) this.garageLock = null;
      else if (inG !== this.garageLock && sp < 1.5 && (!m || m.type !== 'fuite')) { this.garageLock = inG; c.openGarage(inG); }
    }

    // ----- GPS -----
    this.routeT -= dt;
    if (this.target && this.routeT <= 0) { this.routeT = 0.8; this.route = this.nav.route(P.x, P.z); }
    const dTar = this.target ? Math.hypot(this.target.x - P.x, this.target.z - P.z) : 1e9;
    const stopped = dTar < 13 && sp < 3;

    // ----- missions -----
    if (!m) {
      this.offerT -= dt;
      if (this.offerT <= 0 && T.wanted === 0) this.start(Math.random() < 0.55 ? 'taxi' : 'livraison');
      this.misT -= dt;
      if (this.misT <= 0) { this.misT = 0.3; c.hudMission(null); }
      return;
    }
    if (fi.busted) { this.end(false, 'Arrêté par la police'); return; }
    if (fi.water && m.stage > 0 && m.type !== 'fuite') { this.end(false, m.type === 'taxi' ? 'Le client est tombé à l\'eau' : 'La voiture est tombée à l\'eau'); return; }
    m.hold = stopped ? m.hold + dt : 0;
    let extra = '';
    if (m.type === 'taxi') {
      if (m.stage === 0) {
        if (dTar < 30 && !stopped) m.line = 'Arrête-toi près du client';
        if (m.hold > 0.5) {
          m.stage = 1; m.t = 0; m.comfort = 100; c.setPassenger(null); P.frozen = 0.8;
          this.goto(m.B, 0xffd23f);
          const r = this.nav.route(P.x, P.z); m.L = r ? r.len : dTar * 1.4; m.par = m.L / 9 + 18;
          m.line = 'Dépose le client : ' + m.B.name;
          c.toast(QUOTES[Math.floor(Math.random() * QUOTES.length)].replace('{d}', m.B.name), 4); c.sfx('tick');
        }
      } else {
        m.t += dt;
        m.cool = (m.cool || 0) - dt;
        if (fi.impact > 3.5 && m.cool <= 0) { m.comfort -= fi.impact * 3.2; m.cool = 0.4; }
        if (m.comfort <= 0) { this.end(false, 'Le client descend, furieux'); return; }
        extra = 'Confort ' + Math.round(m.comfort) + ' % · ' + fmtT(m.t) + (m.t <= m.par ? ' (pourboire si ≤ ' + fmtT(m.par) + ')' : '');
        if (dTar < 30 && !stopped) m.line = 'Arrête-toi pour déposer le client';
        if (m.hold > 0.5) { const tip = m.t <= m.par; this.end(true, m.B.name + (tip ? ' · pourboire' : ''), false, r5((18 + m.L * 0.055) * (0.5 + m.comfort / 200) * (tip ? 1.3 : 1))); return; }
      }
    } else if (m.type === 'livraison') {
      if (m.stage === 0) {
        if (m.hold > 0.5) {
          m.stage = 1; m.t = 0; P.frozen = 0.6;
          this.goto(m.B, 0xffd23f);
          const r = this.nav.route(P.x, P.z); m.L = r ? r.len : dTar * 1.4; m.limit = m.L / 10.5 + 14;
          m.line = 'Livre avant la fin du temps, ' + this.streetOf(m.B);
          c.toast('Trois colis fragiles à bord : chaque gros choc en casse un.', 4); c.sfx('tick');
        }
      } else {
        m.t += dt;
        m.cool = (m.cool || 0) - dt;
        if (fi.impact > 6.5 && m.cool <= 0) { m.cool = 1; m.parcels--; c.toast('Un colis est cassé. Il en reste ' + m.parcels + '.'); if (m.parcels <= 0) { this.end(false, 'Tous les colis sont cassés'); return; } }
        const left = m.limit - m.t;
        if (left <= 0) { this.end(false, 'Trop tard, le client a annulé'); return; }
        extra = 'Temps ' + fmtT(left) + ' · Colis ' + m.parcels + '/3';
        if (m.hold > 0.4) { this.end(true, 'Livré avec ' + fmtT(left) + ' d\'avance', false, r5((25 + m.L * 0.07 + left * 1.5) * (m.parcels / 3) * (c.save.car === 'utilitaire' ? 1.25 : 1))); return; }
      }
    } else if (m.type === 'course') {
      const ci = m.ci;
      if (m.stage === 0) {
        extra = 'Or ' + fmtT(m.gold) + ' · Argent ' + fmtT(m.silver) + ' · Bronze ' + fmtT(m.bronze);
        if (m.hold > 0.4) { m.stage = 1; m.cd = 3; P.frozen = 3; m.line = 'Prêt…'; c.sfx('tick'); }
      } else if (m.stage === 1) {
        const before = Math.ceil(m.cd); m.cd -= dt; P.frozen = Math.max(P.frozen, m.cd);
        if (Math.ceil(m.cd) < before && m.cd > 0) c.sfx('tick');
        m.line = m.cd > 0 ? 'Départ dans ' + Math.ceil(m.cd) : 'Partez !';
        if (m.cd <= 0) { m.stage = 2; m.t = 0; m.i = 1; P.frozen = 0; this.goto(ci.cps[1], 0xff7a3d); c.sfx('go'); m.line = 'Passage 1/' + (ci.cps.length - 1) + ' : ' + ci.cps[1].name; }
      } else {
        m.t += dt;
        extra = fmtT(m.t) + ' · Or ' + fmtT(m.gold);
        if (dTar < 20) {
          m.i++;
          if (m.i >= ci.cps.length) {
            const medal = m.t <= m.gold ? 'or' : m.t <= m.silver ? 'argent' : m.t <= m.bronze ? 'bronze' : null;
            const best = c.save.best[ci.id];
            const rec = !best || m.t < best;
            if (rec) c.save.best[ci.id] = Math.round(m.t * 10) / 10;
            this.end(true, ci.name + ' en ' + fmtT(m.t) + (medal ? ' · médaille ' + (medal === 'bronze' ? 'de ' : "d'") + medal : '') + (rec ? ' · record' : ''), false, medal === 'or' ? 160 : medal === 'argent' ? 100 : medal === 'bronze' ? 50 : 15);
            return;
          }
          this.goto(ci.cps[m.i], 0xff7a3d); c.sfx('tick');
          m.line = 'Passage ' + m.i + '/' + (ci.cps.length - 1) + ' : ' + ci.cps[m.i].name;
        }
      }
    } else if (m.type === 'fuite') {
      m.t += dt;
      extra = 'Étoiles restantes : ' + T.wanted + ' · ' + fmtT(m.t);
      if (T.wanted === 0 && m.t > 2) { this.end(true, 'Police semée en ' + fmtT(m.t), false, r5(140 + Math.max(0, 90 - m.t))); return; }
    }
    this.misT -= dt;
    if (this.misT <= 0) { this.misT = 0.15; c.hudMission(m.title, m.line, extra, this.route ? this.route.len : dTar < 1e8 ? dTar : -1); }
  }
}

// fumée du moteur endommagé
export class Smoke {
  constructor(scene, tex) {
    this.n = 26; this.pos = new Float32Array(this.n * 3); this.life = new Float32Array(this.n); this.i = 0; this.acc = 0;
    for (let i = 0; i < this.n; i++) this.pos[i * 3 + 1] = -500;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.pts = new THREE.Points(g, new THREE.PointsMaterial({ map: tex, color: 0x3a3a3a, size: 2.6, sizeAttenuation: true, transparent: true, opacity: 0.5, depthWrite: false }));
    this.pts.frustumCulled = false; this.pts.visible = false;
    scene.add(this.pts);
  }
  update(level, dt, P) {
    if (level <= 0 && !this.pts.visible) return;
    let alive = false;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] > 0) { this.life[i] -= dt; this.pos[i * 3 + 1] += dt * 2.2; this.pos[i * 3] += dt * 0.4; alive = true; if (this.life[i] <= 0) this.pos[i * 3 + 1] = -500; }
    }
    if (level > 0) {
      this.acc += dt * (4 + level * 14);
      while (this.acc > 1) {
        this.acc -= 1;
        const i = this.i; this.i = (this.i + 1) % this.n;
        const f0 = Math.sin(P.h), f1 = Math.cos(P.h);
        this.pos[i * 3] = P.x + f0 * 1.7 + (Math.random() - 0.5) * 0.5; this.pos[i * 3 + 1] = P.y + 1.0; this.pos[i * 3 + 2] = P.z + f1 * 1.7 + (Math.random() - 0.5) * 0.5;
        this.life[i] = 1.6; alive = true;
      }
    }
    this.pts.visible = alive;
    this.pts.material.opacity = 0.3 + level * 0.4;
    this.pts.geometry.attributes.position.needsUpdate = true;
  }
}

export { fmtT };
