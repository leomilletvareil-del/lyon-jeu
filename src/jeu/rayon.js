// Rayon dans le décor : sol, eau, murs avec leur hauteur, toits, arbres, mobilier. Des centaines par image : aucune allocation si l'on passe `out`.
//   W.rayon(o, d, portee, out?) -> { t, x, y, z, nx, ny, nz, matiere, quoi, objet } | null        o, d = { x, y, z }, d de longueur 1
import { dansAnneau } from './outils.js';

const CASE = 16, PAS = 1.2, neuf = () => ({ t: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, matiere: '', quoi: '', objet: null });
/** matière d'un mur d'après le style de l'immeuble (équipe façades), quand on ne sait pas mieux */
const DE_STYLE = { renaissance: 'pierre', classique: 'pierre', haussmann: 'pierre', canut: 'enduit', art_deco: 'enduit', moderne: 'beton', contemporain: 'beton' };
const DE_ROUTE = ['asphalte', 'asphalte', 'asphalte', 'asphalte', 'asphalte', 'asphalte', 'asphalte', 'asphalte', 'dalle', 'beton', 'dalle'];

export function creerRayon(W) {
  const M = W.murs, hauts = new Map(); let nHauts = 0;
  // ---------- hauteur maximale du sol par case de 16 m : permet de sauter tout ce que le rayon survole
  const haut = (i, j) => {
    const k = i * 65536 + j; let h = hauts.get(k); if (h !== undefined) return h; if (++nHauts > 24000) { hauts.clear(); nHauts = 0; }
    h = -1e9; for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) { const q = W.hAt(i * CASE + a * 4, j * CASE + b * 4); if (q > h) h = q; } h += 0.55; if (W.relief.fin?.(i * CASE + 8, j * CASE + 8) !== false) hauts.set(k, h); return h;
  };
  W.oublieSol = () => { hauts.clear(); nHauts = 0; };
  /** distance au sol le long du rayon, ou -1 */
  const sol = (o, d, tm) => {
    const lh = Math.hypot(d.x, d.z); if (lh < 1e-5) { if (d.y >= 0) return -1; const h = W.hAt(o.x, o.z, o.y), t = o.y - h; return t >= 0 && t < tm ? t : -1; }
    let t = 0, i = Math.floor(o.x / CASE), j = Math.floor(o.z / CASE); const si = d.x > 0 ? 1 : -1, sj = d.z > 0 ? 1 : -1, ti = d.x ? CASE / Math.abs(d.x) : 1e18, tj = d.z ? CASE / Math.abs(d.z) : 1e18; let ni = d.x ? ((i + (si > 0 ? 1 : 0)) * CASE - o.x) / d.x : 1e18, nj = d.z ? ((j + (sj > 0 ? 1 : 0)) * CASE - o.z) / d.z : 1e18;
    for (let n = 0; n < 400 && t < tm; n++) {
      const fin = Math.min(ni, nj, tm), yb = Math.min(o.y + d.y * t, o.y + d.y * fin);
      if (yb < haut(i, j)) {                                      // le rayon passe assez bas : on suit le terrain pas à pas
        let a = t, y = o.y + d.y * a; const pas = PAS / lh; for (let b = Math.min(fin, a + pas); ; b = Math.min(fin, b + pas)) {
          const yn = o.y + d.y * b; if (yn < W.hAt(o.x + d.x * b, o.z + d.z * b, y + 0.6)) { let lo = a, hi = b; for (let k = 0; k < 7; k++) { const m = (lo + hi) / 2, ym = o.y + d.y * m; if (ym < W.hAt(o.x + d.x * m, o.z + d.z * m, y + 0.6)) hi = m; else lo = m; } return hi; }
          a = b; y = yn; if (b >= fin) break; }
      }
      t = fin; if (ni < nj) { i += si; ni += ti; } else { j += sj; nj += tj; }
    } return -1;
  };

  // ---------- murs et toits
  let mT = 0, mId = -1, mToit = null;
  const murs = (o, d, tm) => {
    const S = M.s, Y = W.murY, c = M.pas, lh = Math.hypot(d.x, d.z); mT = tm; mId = -1; mToit = null; if (M.marque.length < M.n) M.marque = new Uint32Array(M.n + 1024); const marque = M.marque, tour = ++M.tour;
    const dessus = (B) => { if (!B) return; const y = B.y0 + B.h; if (d.y >= 0 || o.y < y - 0.01) return; const t = (y - o.y) / d.y; if (t > 0 && t < mT) { const x = o.x + d.x * t, z = o.z + d.z * t; if (x > B.b[0] && x < B.b[2] && z > B.b[1] && z < B.b[3] && dansAnneau(B.p, x, z)) { mT = t; mId = -1; mToit = B; } } };
    if (d.y < 0 && o.y > W.hAt(o.x, o.z) + 3) dessus(W.batimentA(o.x, o.z)); if (lh < 1e-5) return;
    let i = Math.floor((o.x - M.x0) / c), j = Math.floor((o.z - M.z0) / c); const si = d.x > 0 ? 1 : -1, sj = d.z > 0 ? 1 : -1, ti = d.x ? c / Math.abs(d.x) : 1e18, tj = d.z ? c / Math.abs(d.z) : 1e18; let t = 0, ni = d.x ? (M.x0 + (i + (si > 0 ? 1 : 0)) * c - o.x) / d.x : 1e18, nj = d.z ? (M.z0 + (j + (sj > 0 ? 1 : 0)) * c - o.z) / d.z : 1e18;
    for (let n = 0; n < 500 && t < mT; n++) {
      const l = M.cases.get(i * 8192 + j); if (l) for (let q = 0; q < l.length; q++) {
        const id = l[q]; if (marque[id] === tour) continue; marque[id] = tour; const ax = S[id * 4], az = S[id * 4 + 1], ex = S[id * 4 + 2] - ax, ez = S[id * 4 + 3] - az, den = d.x * ez - d.z * ex; if (den > -1e-9 && den < 1e-9) continue;
        const k = ((ax - o.x) * ez - (az - o.z) * ex) / den; if (k <= 1e-4 || k >= mT) continue; const u = ((ax - o.x) * d.z - (az - o.z) * d.x) / den; if (u < -1e-4 || u > 1.0001) continue;
        const y = o.y + d.y * k; if (y < Y[id * 2]) continue; if (y > Y[id * 2 + 1]) { if (d.y < 0) dessus(W.immeubles[W.murB[id]]); continue; } mT = k; mId = id; mToit = null;
      }
      t = Math.min(ni, nj); if (ni < nj) { i += si; ni += ti; } else { j += sj; nj += tj; }
    }
  };

  // ---------- poteaux, arbres, bancs : des cylindres
  let pT = 0, pQ = null;
  const objets = (o, d, tm) => {
    pT = tm; pQ = null; const H = W.obstacles, P = W.poteaux, a = d.x * d.x + d.z * d.z; if (!P.length || a < 1e-9) return; const c = H.pas; if (H.marque.length < H.n) H.marque = new Uint32Array(H.n + 1024); const marque = H.marque, tour = ++H.tour, n = Math.ceil((Math.min(tm, 130) * Math.sqrt(a)) / (c * 0.8)) + 1;
    for (let s = 0; s <= n; s++) {
      const t = (s * c * 0.8) / Math.sqrt(a); if (t > pT + c) break; const i = Math.floor((o.x + d.x * t - H.x0) / c), j = Math.floor((o.z + d.z * t - H.z0) / c);
      for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const l = H.cases.get((i + u) * 8192 + j + v); if (l) for (let q = 0; q < l.length; q++) {
        const id = l[q]; if (marque[id] === tour) continue; marque[id] = tour; const p = P[H.meta[id]]; if (!p || p.tombe) continue; const ax = o.x - p.x, az = o.z - p.z, b = ax * d.x + az * d.z, D = b * b - a * (ax * ax + az * az - p.r * p.r); if (D < 0) continue; const k = (-b - Math.sqrt(D)) / a; if (k < 0 || k >= pT) continue; if (p.y == null) p.y = W.hAt(p.x, p.z); const y = o.y + d.y * k - p.y; if (y > -0.2 && y < (p.h ?? 4)) { pT = k; pQ = p; }
      } }
    }
  };

  const normaleSol = (r) => { const e = 0.5, y = r.y + 0.6, gx = W.hAt(r.x + e, r.z, y) - W.hAt(r.x - e, r.z, y), gz = W.hAt(r.x, r.z + e, y) - W.hAt(r.x, r.z - e, y), l = Math.hypot(gx, gz, 2 * e); r.nx = -gx / l; r.ny = (2 * e) / l; r.nz = -gz / l; };
  /** matière du sol : l'équipe rues si elle sait (M.sol.matiereA), sinon la carte */
  W.matiereSol = (x, z) => {
    const m = W.modules?.sol?.matiereA?.(x, z); if (m) return m; if (W.surEau(x, z) && W.pontAt(x, z) === null) return 'eau';
    const q = W.reseau.proche(x, z, 9, (e) => e.t <= 10); if (q && q.d < q.e.width / 2 + 0.2) return q.e.t === 6 || q.e.t === 7 ? 'pave' : DE_ROUTE[q.e.t] || 'asphalte'; if (W.vertA(x, z)) return 'herbe'; for (const p of W.gPla.a(x, z)) if (dansAnneau(p.p, x, z)) return /Bellecour|Carnot|Minimes|Gros Caillou|Colbert/.test(p.nom) ? 'gore' : 'dalle'; return 'dalle';
  };
  /** matière d'un mur au point touché : vitre, devanture, pierre… */
  W.matiereMur = (r, B) => {
    const Mo = W.modules, m = Mo?.boutiques?.matiereA?.(r.x, r.y, r.z, r.nx, r.nz) || Mo?.facades?.matiereA?.(r.x, r.y, r.z, r.nx, r.nz); if (m) return m;
    if (B?.monument) return 'pierre'; const h = r.y - W.hAt(r.x, r.z, r.y); if (h > 0.45 && h < 2.7 && W.devantureA(r.x, r.z)) return 'verre'; if (B && B.matiere === undefined) B.matiere = DE_STYLE[Mo?.facades?.batimentA?.(r.x - r.nx * 0.6, r.z - r.nz * 0.6)?.st] || (B.h > 30 ? 'beton' : 'enduit'); return B?.matiere || 'enduit';
  };

  /** Vraies formes quand les équipes FAÇADES-3D et MONUMENTS les ont chargées (fenêtres, toits en pente, colonnes) ; les emprises de la carte servent partout ailleurs. Rend la touche fine retenue, ou null. */
  const F_ = { t: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, matiere: '', quoi: '', objet: null };
  const fine = (o, d, portee) => {
    const Mo = W.modules, MF = Mo?.facades, MM = Mo?.monuments; let B = mId >= 0 ? W.immeubles[W.murB[mId]] : mToit, q = null;
    if (B?.monument && MM?.volumes?.m.has(B.monument)) { mT = portee; mId = -1; mToit = null; B = null; }      // son volume exact est là : l'emprise ne compte plus
    if (MF?.rayon) { const f = MF.rayon(o, d, portee, F_); if (f) { const t = f.t; if (t <= mT || (B && !B.monument && (t < mT + 2.5 || MF.dansBatiment?.(o.x + d.x * (mT + 0.4), o.z + d.z * (mT + 0.4))))) { q = f; mT = t; mId = -1; mToit = null; } } }
    if (MM?.rayon) { const f = MM.rayon(o, d, mT); if (f && f.t < mT) { q = f; mT = f.t; mId = -1; mToit = null; } } return q;
  };
  const CHAMPS = ['t', 'x', 'y', 'z', 'nx', 'ny', 'nz', 'matiere', 'quoi', 'objet'];
  return function rayon(o, d, portee = 200, out = null) {
    const salle = W.salle; if (salle && salle.dans(o.x, o.z, o.y)) { const q = salle.rayon(o, d, portee); if (!q || !out || q === out) return q || null; for (let i = 0; i < 10; i++) out[CHAMPS[i]] = q[CHAMPS[i]] ?? null; return out; }
    murs(o, d, portee); const vrai = W.modules ? fine(o, d, portee) : null, tm = mT, id = mId, toit = mToit; objets(o, d, tm); const tp = pT, p = pQ, ts = sol(o, d, tp); if (ts < 0 && !p && id < 0 && !toit && !vrai) return null;
    const r = out || neuf(); r.objet = null;
    if (ts >= 0) { r.t = ts; r.x = o.x + d.x * ts; r.y = o.y + d.y * ts; r.z = o.z + d.z * ts; const pont = W.pontAt(r.x, r.z), surPont = pont !== null && Math.abs(r.y - pont) < 0.6; if (!surPont && r.y < W.YEAU + 0.35 && W.surEau(r.x, r.z)) { r.quoi = 'eau'; r.matiere = 'eau'; r.nx = r.nz = 0; r.ny = 1; const k = (W.YEAU - o.y) / d.y; if (k > 0 && k < ts) { r.t = k; r.x = o.x + d.x * k; r.y = W.YEAU; r.z = o.z + d.z * k; } } else { r.quoi = surPont ? 'pont' : 'sol'; r.matiere = surPont ? 'asphalte' : W.matiereSol(r.x, r.z); normaleSol(r); } return r; }
    if (p) { r.t = tp; r.x = o.x + d.x * tp; r.y = o.y + d.y * tp; r.z = o.z + d.z * tp; const l = Math.hypot(r.x - p.x, r.z - p.z) || 1; r.nx = (r.x - p.x) / l; r.ny = 0; r.nz = (r.z - p.z) / l; r.quoi = p.quoi || 'mobilier'; r.matiere = p.matiere || 'metal'; r.objet = p; return r; }
    r.t = tm; r.x = o.x + d.x * tm; r.y = o.y + d.y * tm; r.z = o.z + d.z * tm;
    if (vrai) { r.nx = vrai.nx; r.ny = vrai.ny; r.nz = vrai.nz; r.quoi = vrai.quoi === 'monument' ? 'mur' : vrai.quoi; r.matiere = vrai.matiere; r.objet = vrai.objet || { monument: vrai.cle }; if (vrai.quoi === 'mur') { const b = W.modules.boutiques?.matiereA?.(r.x, r.y, r.z, r.nx, r.nz); if (b) r.matiere = b; } return r; }
    if (toit) { r.nx = r.nz = 0; r.ny = 1; r.quoi = 'toit'; r.matiere = 'tuile'; r.objet = toit; return r; }
    const S = M.s; let nx = -(S[id * 4 + 3] - S[id * 4 + 1]), nz = S[id * 4 + 2] - S[id * 4]; const l = Math.hypot(nx, nz) || 1; if (nx * d.x + nz * d.z > 0) { nx = -nx; nz = -nz; } r.nx = nx / l; r.ny = 0; r.nz = nz / l; if (W.murB[id] < 0) { r.quoi = 'mur'; r.matiere = 'pierre'; return r; } /* muret, garde-corps */ const B = W.immeubles[W.murB[id]] || null; r.quoi = 'mur'; r.objet = B; r.matiere = W.matiereMur(r, B); return r;
  };
}
