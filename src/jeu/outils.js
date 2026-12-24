// Petits outils partagés du jeu. Aucun accès à la page ici : ces fonctions servent aussi aux essais sous Node.
export const borne = (v, a, b) => (v < a ? a : v > b ? b : v);
export const mele = (a, b, t) => a + (b - a) * t;
export const lisse = (a, b, v) => { const t = borne((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** rapproche a de b, indépendamment du nombre d'images par seconde (k = vivacité, en 1/s) */
export const amorti = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export function ecartAngle(a, b) { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2; return d; }
export const amortiAngle = (a, b, k, dt) => a + ecartAngle(b, a) * (1 - Math.exp(-k * dt));
export function hasard(graine) {
  let s = graine >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const auHasard = (l, r = Math.random) => l[Math.floor(r() * l.length)];

/** segments rangés dans une grille : murs, rues */
export class Segments {
  constructor(pas, x0, z0) { this.pas = pas; this.x0 = x0; this.z0 = z0; this.cases = new Map(); this.s = new Float32Array(4096); this.meta = []; this.n = 0; this.marque = new Uint32Array(1024); this.tour = 0; this.libres = []; }
  ajoute(x1, z1, x2, z2, meta = 0) {
    const id = this.libres.length ? this.libres.pop() : this.n++;
    if (id * 4 + 4 > this.s.length) { const t = new Float32Array(this.s.length * 2); t.set(this.s); this.s = t; }
    this.s[id * 4] = x1; this.s[id * 4 + 1] = z1; this.s[id * 4 + 2] = x2; this.s[id * 4 + 3] = z2; this.meta[id] = meta; this.parcourt(id, true); return id;
  }
  /** cases traversées par un segment : il s'y range (mets) ou en sort */
  parcourt(id, mets) {
    const S = this.s, x1 = S[id * 4], z1 = S[id * 4 + 1], x2 = S[id * 4 + 2], z2 = S[id * 4 + 3], c = this.pas, i0 = Math.floor((Math.min(x1, x2) - this.x0) / c), i1 = Math.floor((Math.max(x1, x2) - this.x0) / c), j0 = Math.floor((Math.min(z1, z2) - this.z0) / c), j1 = Math.floor((Math.max(z1, z2) - this.z0) / c);
    const px = x2 - x1, pz = z2 - z1, L = Math.hypot(px, pz) || 1;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      if (i1 > i0 && j1 > j0) { const cx = this.x0 + (i + 0.5) * c, cz = this.z0 + (j + 0.5) * c; if (Math.abs((cx - x1) * pz - (cz - z1) * px) / L > c * 0.72) continue; }
      const k = i * 8192 + j; let a = this.cases.get(k); if (mets) { if (!a) this.cases.set(k, (a = [])); a.push(id); } else if (a) { const q = a.indexOf(id); if (q >= 0) { a[q] = a[a.length - 1]; a.pop(); } if (!a.length) this.cases.delete(k); }
    }
  }
  /** rend la place de segments devenus inutiles (secteur quitté) */
  libere(ids) { for (const id of ids) { this.parcourt(id, false); this.retire(id); this.libres.push(id); if (this.mince) this.mince[id] = 0; } }
  /** segment bas (muret, garde-corps) : un regard à plat (rayon) ne le voit pas, seuls ceux qui lisent les hauteurs */
  abaisse(id) { if (!this.mince || this.mince.length <= id) { const t = new Uint8Array(Math.max(this.s.length / 4, id + 1)); if (this.mince) t.set(this.mince); this.mince = t; } this.mince[id] = 1; }
  retire(id) { this.s[id * 4] = this.s[id * 4 + 2] = 1e7; this.s[id * 4 + 1] = this.s[id * 4 + 3] = 1e7; }
  /** appelle cb(id) une fois par segment proche */
  autour(x, z, r, cb) {
    if (this.marque.length < this.n) this.marque = new Uint32Array(this.n + 1024);
    const t = ++this.tour, m = this.marque, c = this.pas;
    const i0 = Math.floor((x - r - this.x0) / c), i1 = Math.floor((x + r - this.x0) / c), j0 = Math.floor((z - r - this.z0) / c), j1 = Math.floor((z + r - this.z0) / c);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const a = this.cases.get(i * 8192 + j); if (a) for (let k = 0; k < a.length; k++) { const id = a[k]; if (m[id] !== t) { m[id] = t; cb(id); } } }
  }
  /** part du trajet (0..1) parcourue avant le premier mur ; 1 = rien */
  rayon(x0, z0, x1, z1) {
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(L / this.pas)), S = this.s, bas = this.mince; let tm = 1;
    for (let k = 0; k <= n; k++) {
      if (k / n > tm + 0.1) break;
      this.autour(x0 + (dx * k) / n, z0 + (dz * k) / n, this.pas * 0.6, (id) => {
        if (bas && bas[id]) return;
        const ax = S[id * 4], az = S[id * 4 + 1], ex = S[id * 4 + 2] - ax, ez = S[id * 4 + 3] - az, den = dx * ez - dz * ex;
        if (Math.abs(den) < 1e-9) return;
        const t = ((ax - x0) * ez - (az - z0) * ex) / den, u = ((ax - x0) * dz - (az - z0) * dx) / den;
        if (t > 0 && t < tm && u >= -1e-3 && u <= 1.001) tm = t;
      });
    }
    return tm;
  }
}

/** longueurs cumulées d'une ligne plate [x0, z0, x1, z1…] */
export function cumule(p) { const c = new Float32Array(p.length / 2); for (let i = 1; i < c.length; i++) c[i] = c[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]); return c; }
/** point à l'abscisse s : out = [x, z, dx, dz] */
export function pointSur(p, c, s, out) {
  const n = c.length; s = borne(s, 0, c[n - 1]);
  let a = 1, b = n - 1; while (a < b) { const m = (a + b) >> 1; if (c[m] < s) a = m + 1; else b = m; }
  const l = c[a] - c[a - 1] || 1e-6, t = (s - c[a - 1]) / l, ax = p[a * 2 - 2], az = p[a * 2 - 1], bx = p[a * 2], bz = p[a * 2 + 1];
  out[0] = ax + (bx - ax) * t; out[1] = az + (bz - az) * t; out[2] = (bx - ax) / l; out[3] = (bz - az) / l;
  return out;
}
/** projection d'un point sur une ligne : [abscisse, distance] */
export function projette(p, c, x, z) {
  let bd = 1e18, bs = 0;
  for (let i = 1; i < c.length; i++) {
    const ax = p[i * 2 - 2], az = p[i * 2 - 1], ex = p[i * 2] - ax, ez = p[i * 2 + 1] - az, l2 = ex * ex + ez * ez || 1e-9;
    const t = borne(((x - ax) * ex + (z - az) * ez) / l2, 0, 1), qx = x - ax - ex * t, qz = z - az - ez * t, d = qx * qx + qz * qz;
    if (d < bd) { bd = d; bs = c[i - 1] + t * (c[i] - c[i - 1]); }
  }
  return [bs, Math.sqrt(bd)];
}
/** ligne décalée vers la droite du sens de marche (joints en onglet) */
export function decale(p, off) {
  const n = p.length / 2, o = new Float32Array(p.length);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
    let ux = p[i * 2] - p[a * 2], uz = p[i * 2 + 1] - p[a * 2 + 1], vx = p[b * 2] - p[i * 2], vz = p[b * 2 + 1] - p[i * 2 + 1];
    let l = Math.hypot(ux, uz); if (l > 1e-6) { ux /= l; uz /= l; } else { l = Math.hypot(vx, vz) || 1; ux = vx / l; uz = vz / l; }
    l = Math.hypot(vx, vz); if (l > 1e-6) { vx /= l; vz /= l; } else { vx = ux; vz = uz; }
    let tx = ux + vx, tz = uz + vz; l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    const k = off / Math.max(0.5, tx * vx + tz * vz);
    o[i * 2] = p[i * 2] - tz * k; o[i * 2 + 1] = p[i * 2 + 1] + tx * k;          // droite = (-dz, dx)
  }
  return o;
}
export function dansAnneau(p, x, z) { let d = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const zi = p[i + 1], zj = p[j + 1]; if (zi > z !== zj > z && x < ((p[j] - p[i]) * (z - zi)) / (zj - zi) + p[i]) d = !d; } return d; }

export const duree = (s) => { s = Math.max(0, s); const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1).replace('.', ','); };
export const distance = (d) => (d > 950 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.max(10, Math.round(d / 10) * 10) + ' m');
export const argent = (v) => Math.round(v).toString().replace(/\B(?=(\d{3})+$)/g, ' ') + ' €';
export const arrondi5 = (v) => Math.max(5, Math.round(v / 5) * 5);
export const echappe = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
