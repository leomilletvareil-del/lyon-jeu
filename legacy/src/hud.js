import { U, ringPts } from './util.js';

const S = 0.5; // pixels par mètre sur la carte

export class Minimap {
  constructor(canvas, CITY, W) {
    this.cv = canvas; this.W = W;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.size = canvas.clientWidth || 170;
    canvas.width = canvas.height = Math.round(this.size * dpr);
    this.dpr = dpr;
    this.g = canvas.getContext('2d');
    const w = Math.ceil((W.gx1 - W.gx0) * S), h = Math.ceil((W.gz1 - W.gz0) * S);
    const m = (this.map = document.createElement('canvas'));
    m.width = w; m.height = h;
    const g = m.getContext('2d');
    const X = (x) => (x - W.gx0) * S, Z = (z) => (z - W.gz0) * S;
    g.fillStyle = '#1e4254'; g.fillRect(0, 0, w, h);
    const poly = (rings, fill) => {
      g.beginPath();
      for (const rg of rings) {
        const pts = ringPts(rg);
        pts.forEach((p, i) => (i ? g.lineTo(X(p.x), Z(p.y)) : g.moveTo(X(p.x), Z(p.y))));
        g.closePath();
      }
      g.fillStyle = fill; g.fill('evenodd');
    };
    for (const p of CITY.land) poly(p, '#23272d');
    for (const a of CITY.a) poly(a[2], a[0] === 0 ? '#3b4048' : a[0] === 1 ? '#2b4a34' : '#2a6a80');
    for (const b of CITY.b) poly(b[2], '#30353d');
    g.lineCap = 'round'; g.lineJoin = 'round';
    const order = [9, 8, 7, 6, 5, 4, 3, 2, 1, 0];
    for (const t of order) {
      for (const e of W.edges) {
        if (e.t !== t) continue;
        g.strokeStyle = t >= 8 ? '#7d838c' : t <= 2 ? '#f1f2f4' : '#c3c8cf';
        g.lineWidth = Math.max(1.3, e.width * S * (t <= 2 ? 0.75 : 0.6));
        g.beginPath();
        for (let i = 0; i < e.pts.length; i += 2) (i ? g.lineTo(X(e.pts[i]), Z(e.pts[i + 1])) : g.moveTo(X(e.pts[i]), Z(e.pts[i + 1])));
        g.stroke();
      }
    }
  }

  draw(px, pz, h, target, cops, now, route, marks) {
    const g = this.g, n = this.cv.width, W = this.W, R = n / 2;
    const zoom = this.dpr * 1.15;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, n, n);
    g.save();
    g.beginPath(); g.arc(R, R, R - 1, 0, 7); g.clip();
    g.fillStyle = '#1e4254'; g.fillRect(0, 0, n, n);
    g.translate(R, R);
    g.rotate(h - Math.PI);
    g.scale(zoom, zoom);
    g.translate(-(px - W.gx0) * S, -(pz - W.gz0) * S);
    g.drawImage(this.map, 0, 0);
    if (route) {
      const r = route.pts;
      g.strokeStyle = '#b06cff'; g.lineWidth = 3.2; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath();
      for (let i = 0; i < r.length; i += 2) { const mx = (r[i] - W.gx0) * S, mz = (r[i + 1] - W.gz0) * S; if (i) g.lineTo(mx, mz); else g.moveTo(mx, mz); }
      g.stroke();
    }
    if (marks) for (const m of marks) { g.fillStyle = m.color; g.beginPath(); g.arc((m.x - W.gx0) * S, (m.z - W.gz0) * S, 5, 0, 7); g.fill(); }
    g.restore();
    // destination
    if (target) {
      const a = h - Math.PI, c = Math.cos(a), s = Math.sin(a);
      let dx = (target.x - px) * S * zoom, dz = (target.z - pz) * S * zoom;
      let sx = dx * c - dz * s, sy = dx * s + dz * c;
      const d = Math.hypot(sx, sy), lim = R - 9 * this.dpr;
      if (d > lim) { sx *= lim / d; sy *= lim / d; }
      g.fillStyle = '#ffd23f'; g.strokeStyle = '#1a1a1a'; g.lineWidth = 2 * this.dpr;
      g.beginPath(); g.arc(R + sx, R + sy, 5.5 * this.dpr, 0, 7); g.fill(); g.stroke();
    }
    // police
    if (cops) {
      const a = h - Math.PI, c = Math.cos(a), s = Math.sin(a);
      for (const k of cops) {
        if (!k.on) continue;
        const dx = (k.x - px) * S * zoom, dz = (k.z - pz) * S * zoom;
        let sx = dx * c - dz * s, sy = dx * s + dz * c;
        const d = Math.hypot(sx, sy), lim = R - 7 * this.dpr;
        if (d > lim) { sx *= lim / d; sy *= lim / d; }
        g.fillStyle = Math.floor(now / 250) % 2 ? '#4f7dff' : '#ffffff';
        g.beginPath(); g.arc(R + sx, R + sy, 4.5 * this.dpr, 0, 7); g.fill();
      }
    }
    // joueur
    g.fillStyle = '#ffffff'; g.strokeStyle = '#111'; g.lineWidth = 1.5 * this.dpr;
    g.beginPath(); g.moveTo(R, R - 8 * this.dpr); g.lineTo(R + 5.5 * this.dpr, R + 6 * this.dpr); g.lineTo(R, R + 3 * this.dpr); g.lineTo(R - 5.5 * this.dpr, R + 6 * this.dpr); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2 * this.dpr;
    g.beginPath(); g.arc(R, R, R - this.dpr, 0, 7); g.stroke();
  }
}

// nom de la rue ou de la place sous la voiture
export function placeName(W, x, z) {
  let best = 1e9, bestE = null;
  const S4 = W.roadHash.s, meta = W.roadHash.meta;
  W.roadHash.query(x, z, 28, (id) => {
    const x1 = S4[id * 4], z1 = S4[id * 4 + 1], ex = S4[id * 4 + 2] - x1, ez = S4[id * 4 + 3] - z1;
    let t = ((x - x1) * ex + (z - z1) * ez) / (ex * ex + ez * ez || 1);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(x - x1 - ex * t, z - z1 - ez * t);
    const e = W.edges[meta[id] >> 10];
    if (e.name && d < best) { best = d; bestE = e; }
  });
  if (bestE && best < bestE.width / 2 + 2.5) return bestE.name;
  for (const p of W.plazas) {
    if (x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue;
    let inside = false;
    for (let i = 0, j = p.pts.length - 1; i < p.pts.length; j = i++) {
      const a = p.pts[i], b = p.pts[j];
      if (a.y > z !== b.y > z && x < ((b.x - a.x) * (z - a.y)) / (b.y - a.y) + a.x) inside = !inside;
    }
    if (inside) return p.name;
  }
  return bestE ? bestE.name : '';
}

const WANT = ['Place Bellecour', 'Place des Terreaux', 'Place des Jacobins', 'Place des Célestins', 'Place de la République', 'Place des Cordeliers',
  'Place Antonin-Poncet', 'Place Louis Pradel', 'Hôtel de ville', 'Opéra de Lyon', 'Grand Hôtel-Dieu', 'Cathédrale Saint-Jean',
  'Palais de Justice Historique de Lyon', 'Place Saint Jean', 'Église Saint-Nizier', 'Place de la Bourse', 'Place Ampère', 'Place Sathonay',
  "Basilique Saint-Martin d'Ainay", 'Place Saint Paul', 'Place Gabriel Péri', 'Théâtre des Célestins', 'Hôtel de préfecture', 'Place Carnot',
  'Basilique Saint-Bonaventure', 'Place Antoine Vollon', 'Place de la Comédie', 'Place du Change',
  'Place de la Croix-Rousse', 'Esplanade du Gros Caillou', 'Le Gros Caillou', 'Place de Fourvière', 'Esplanade de Fourvière', 'Tour métallique de Fourvière',
  'Théâtre Gallo-Romain de Fourvière', 'Place Colbert', 'Place Rouville', 'Place Tabareau', 'Place Bellevue', 'Place Chardonnet', 'Place des Minimes',
  'Place Saint-Just', 'Église Saint-Bruno-les-Chartreux', 'Place Abbé Larue', 'Place du Lieutenant Morel', 'Jardin des Plantes', 'Place Bertone', 'Fontaine des Jacobins'];

// destinations : lieux connus, accrochés au nœud de voirie le plus proche
export function destinations(CITY, W) {
  const byName = new Map();
  for (const p of CITY.pois) {
    if (!WANT.includes(p[0])) continue;
    const cur = byName.get(p[0]);
    if (!cur || p[4] > cur[4]) byName.set(p[0], p);
  }
  const out = [];
  for (const p of byName.values()) {
    const x = p[1] * U, z = -p[2] * U;
    let best = 1e9, bn = null;
    for (const nd of W.nodes) {
      if (!nd.deg || nd.t > 8) continue;
      if (nd.x < W.minX + 15 || nd.x > W.maxX - 15 || nd.z < W.minZ + 15 || nd.z > W.maxZ - 15) continue;
      const d = Math.hypot(nd.x - x, nd.z - z);
      if (d < best) { best = d; bn = nd; }
    }
    if (bn && best < 140) out.push({ name: p[0].replace('Historique de Lyon', 'historique'), x: bn.x, z: bn.z });
  }
  return out;
}
