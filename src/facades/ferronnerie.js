// Motifs de garde-corps en fonte et de lambrequins, dessinés en traits : la même définition donne la géométrie (palier 1) et la texture découpée (palier 2).
const arc = (x, y, r, a0, a1, n = 6, ry = r) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [x + Math.cos(a) * r, y + Math.sin(a) * ry]; });
const vrille = (x, y, r0, r1, a0, a1, n = 9) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = (a0 + (a1 - a0) * t) * Math.PI / 180, r = r0 + (r1 - r0) * t; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
const miroir = (L, w) => L.concat(L.map((t) => ({ ...t, p: t.p.map(([x, y]) => [w - x, y]).reverse() })));
const T = (p, e = .014) => ({ p, e });
// Lambrequins : unité répétée sur la largeur ; contour du bas (y vers le bas, 0 = haut, en fraction de la hauteur) et ajours
const rond = (x, y, r, n = 7, ry = r) => arc(x, y, r, 360, 360 / n, n - 1, ry);
const goutte = (x, y, r, h) => [[x, y - h], ...arc(x, y, r, 330, 210, 5).map(([a, b]) => [a, 2 * y - b])];
export const LAMBREQUINS = [
  { w: .16, bas: arc(.5, .62, .5, 180, 0, 6, .36).map(([x, y]) => [x, y]), trous: [rond(.5, .66, .17, 7, .13), rond(.5, .30, .10, 5, .08)] },
  { w: .20, bas: [[0, .62], [.10, .66], [.22, .80], [.36, .82], [.5, 1], [.64, .82], [.78, .80], [.90, .66], [1, .62]], trous: [[[.5, .42], [.38, .60], [.5, .80], [.62, .60]], rond(0.5, .24, .08, 5, .07)] },
  { w: .24, bas: [[0, .78], [.12, .78], [.12, .62], [.24, .62], [.24, .86], [.38, .86], [.38, 1], [.62, 1], [.62, .86], [.76, .86], [.76, .62], [.88, .62], [.88, .78], [1, .78]], trous: [[[.42, .40], [.42, .74], [.58, .74], [.58, .40]], [[.20, .22], [.20, .48], [.28, .48], [.28, .22]], [[.72, .22], [.72, .48], [.80, .48], [.80, .22]]] },
  { w: .22, bas: [...arc(.25, .60, .25, 180, 20, 4, .20), [.5, .72], ...arc(.75, .60, .25, 160, 0, 4, .20)].map(([x, y]) => [x, y]), trous: [rond(.25, .56, .09, 6, .09), rond(.75, .56, .09, 6, .09), [[.5, .22], [.40, .40], [.5, .58], [.60, .40]]] },
  { w: .13, bas: [[0, .70], [.18, .74], [.32, .86], [.5, 1], [.68, .86], [.82, .74], [1, .70]], trous: [rond(.5, .72, .14, 6, .08), [[.44, .16], [.44, .48], [.56, .48], [.56, .16]]] },
];
/** motif : largeur w (m), hauteur 1 ; traits {p: points, e: épaisseur} ; ronds [x, y, rayon] ; lisses = barres filantes [y, épaisseur] */
export const MOTIFS = [null,
  { w: .125, traits: [T([[.0625, .04], [.0625, .97]], .016)], ronds: [], lisses: [[.045, .022], [.86, .014]] },
  { w: .30, traits: miroir([T(vrille(.085, .30, .062, .016, -90, 330)), T(vrille(.085, .58, .062, .016, 90, -330)), T([[.085, .238], [.03, .16], [.0, .08]]), T([[.085, .642], [.03, .72], [.0, .80]]), T(arc(.15, .44, .055, 90, 270, 5, .10)), T([[.15, .06], [.10, .13], [.15, .20]], .012), T([[.15, .68], [.10, .75], [.15, .82]], .012)], .30).concat([T([[0, .05], [0, .97]], .017), T([[.15, .20], [.15, .34]], .014), T([[.15, .54], [.15, .68]], .014)]), ronds: [[.085, .30, .018], [.215, .30, .018], [.085, .58, .018], [.215, .58, .018], [.15, .44, .026], [0, .44, .024]], lisses: [[.045, .024], [.86, .018]] },
  { w: .26, traits: [T([[0, .10], [.13, .46], [.26, .82]], .013), T([[.26, .10], [.13, .46], [0, .82]], .013), T([[0, .05], [0, .97]], .017), T(arc(.13, .46, .07, 0, 360, 10), .012), T(arc(.13, .14, .06, 20, 160, 5, .05), .011), T(arc(.13, .78, .06, 200, 340, 5, .05), .011)], ronds: [[.13, .46, .026], [0, .10, .02], [0, .82, .02]], lisses: [[.045, .022], [.10, .012], [.86, .016]] },
  { w: .22, traits: [T(arc(.11, .60, .11, 0, 180, 7, .24), .013), T(arc(0, .60, .11, 0, 90, 4, .24), .013), T(arc(.22, .60, .11, 90, 180, 4, .24), .013), T([[0, .04], [0, .60]], .013), T([[.11, .04], [.11, .60]], .013), T([[.22, .04], [.22, .60]], .013), T(arc(.055, .20, .035, 0, 360, 7), .010), T(arc(.165, .20, .035, 0, 360, 7), .010)], ronds: [[.055, .60, .014], [.165, .60, .014], [.11, .84, .016]], lisses: [[.045, .022], [.28, .010], [.86, .016]] },
  { w: .62, traits: [T([[.02, .05], [.02, .97]], .018), T([[.10, .05], [.10, .74], [.52, .74], [.52, .05]], .013), T([[.17, .05], [.17, .62], [.45, .62], [.45, .05]], .013), T([[.24, .05], [.24, .50], [.38, .50], [.38, .05]], .013), T(arc(.31, .74, .12, 0, 180, 7, .12), .012), T([[.31, .50], [.31, .74]], .012), T([[.60, .05], [.60, .97]], .012)], ronds: [[.31, .62, .035]], lisses: [[.045, .024], [.86, .020]] },
  { w: .5, traits: [], ronds: [], lisses: [[.045, .03]], plein: true },
  { w: .5, traits: [], ronds: [], lisses: [[.52, .018]] },
  { w: .5, traits: [[.06, .10, .55], [.17, .15, .82], [.27, .24, .95], [.36, .40, .74], [.45, .42, .5]].map(([a, b, h]) => T([[a, 0], [(a + b) / 2 + .01, h * .5], [b, h]], .005)), ronds: [], feuilles: feuilles(), lisses: [], feuillage: true },
  ...LAMBREQUINS.map((l) => ({ w: l.w, traits: [], ronds: [], lisses: [], decoupe: l })),
];
/** rang du premier lambrequin dans les motifs */
export const LAMBREQUIN = 9;
/** petites feuilles pointues, plus serrées en bas : [x, y, longueur en m, angle, largeur / longueur] */
function feuilles() { const o = []; let h = 7; const r = () => ((h = (h * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 190; i++) { const y = r() ** 1.4 * .90 + .02; o.push([r() * .5, y, .030 + .030 * r() * (1.2 - y * .6), Math.PI / 2 + (r() - .5) * 2.9, .34 + .16 * r()]); } return o; }
/** motifs en tableau de textures N x N : r = distance signée au bord du fer (128 = bord, 8 par millimètre environ), g = fer (sert de part couverte une fois réduit) */
export function champsMotifs(N = 256) {
  const S = 2, W = N * S, out = new Uint8Array(N * N * 2 * MOTIFS.length), c = new OffscreenCanvas(W, W), g = c.getContext('2d', { willReadFrequently: true });
  MOTIFS.forEach((m, k) => {
    if (!m) return; const X = (x) => x / m.w * W, Y = (y) => (1 - y) * W; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, W, W); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; const e = Math.sqrt(m.w);                 // largeur et hauteur n'ont pas la même échelle : trait moyen
    if (!m.plein) for (const d of [-m.w, 0, m.w]) { for (const t of m.traits) { g.save(); g.beginPath(); t.p.forEach(([x, y], i) => (i ? g.lineTo(X(x + d), Y(y)) : g.moveTo(X(x + d), Y(y)))); g.setTransform(W / m.w, 0, 0, W, 0, 0); g.lineWidth = t.e * 1.15; g.stroke(); g.restore(); } for (const [x, y, r] of m.ronds) { g.beginPath(); g.ellipse(X(x + d), Y(y), r / m.w * W, r * W, 0, 0, 7); g.fill(); } }
    for (const [x, y, l, a, la] of m.feuilles || []) for (const d of [-m.w, 0, m.w]) { const k = W / m.w, p = X(x + d), q = Y(y), c = Math.cos(a) * l * k, s = -Math.sin(a) * l * k, u = -s * la, v = c * la; g.beginPath(); g.moveTo(p, q); g.quadraticCurveTo(p + c * .45 + u, q + s * .45 + v, p + c, q + s); g.quadraticCurveTo(p + c * .45 - u, q + s * .45 - v, p, q); g.fill(); }
    for (const [y, ep] of m.lisses) g.fillRect(0, Y(y) - ep * W / 2, W, ep * W); if (!m.feuillage && !m.decoupe) g.fillRect(0, 0, W, W * .02);
    if (m.decoupe) { const l = m.decoupe, trace = (p) => { p.forEach(([x, y], i) => (i ? g.lineTo(x * W, y * W * .96) : g.moveTo(x * W, y * W * .96))); g.closePath(); }; g.beginPath(); trace([[0, 0], ...l.bas, [1, 0]]); g.fill(); g.fillStyle = '#000'; for (const t of l.trous) { g.beginPath(); trace(t); g.fill(); } g.fillStyle = '#fff'; }
    const s = g.getImageData(0, 0, W, W).data, B = new Uint8Array(W * W); for (let i = 0; i < B.length; i++) B[i] = s[i * 4] > 127 ? 1 : 0;
    // distance approchée par balayages, en mètres (pas horizontal et vertical différents)
    const px = m.w / W, py = 1 / W, pd = Math.hypot(px, py), dist = (v) => { const D = new Float32Array(W * W).fill(1); for (let i = 0; i < D.length; i++) if (B[i] === v) D[i] = 0; for (let t = 0; t < 2; t++) { for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const i = y * W + x, l = y * W + (x + W - 1) % W; let q = D[i]; q = Math.min(q, D[l] + px); if (y) q = Math.min(q, D[i - W] + py, D[l - W] + pd, D[(y - 1) * W + (x + 1) % W] + pd); D[i] = q; } for (let y = W - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x, l = y * W + (x + 1) % W; let q = D[i]; q = Math.min(q, D[l] + px); if (y < W - 1) q = Math.min(q, D[i + W] + py, D[l + W] + pd, D[(y + 1) * W + (x + W - 1) % W] + pd); D[i] = q; } } return D; };
    const A = dist(0), Z = dist(1); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let d = 0, f = 0; for (let b = 0; b < S; b++) for (let a = 0; a < S; a++) { const i = (y * S + b) * W + x * S + a; d += A[i] - Z[i]; f += B[i]; } const o = (k * N * N + y * N + x) * 2; out[o] = Math.max(0, Math.min(255, 128 + d / S / S * 8000)); out[o + 1] = f / S / S * 255; }
  });
  return out;
}
