// L'horizon, côté ouvrier : tous les immeubles de la ville en volumes très simples, par carrés de 2 x 2 secteurs, les plus gros d'abord dans chaque carré. Format du fichier : docs/equipes/facades-3d.md.
//   Un sommet = 24 octets : position (i16 x 4, décimètres autour du centre du carré), aTe (mur sRGB, hauteur d'étage en dm), aTt (toit sRGB, matière | 8 sans fenêtres | 16 murs-rideaux | style << 5), aPied (pied dm, hasard, case du secteur, 1 = couleur étalonnée)
const COTE = 5120, X0 = -12800, Z0 = -21760;                                   // décimètres
/** crans de taille (m) : `crans[k]` = nombre d'indices des immeubles plus gros que CRANS[k] ; la page ne dessine que ce qui dépasse quelques pixels */
export const CRANS = Array.from({ length: 24 }, (_, k) => 4 * 1.2 ** k);
export async function horizon(pk, { monuments = true, leger = false } = {}) {
  const K = 2, loinC = (x, z) => Math.hypot(x, z + 4000);                          // distance au centre de la ville, en décimètres
  const meta = await pk.json('meta'), im = new DataView(await pk.bin('im')), so = new Int16Array(await pk.bin('so')), tr = new Uint8Array(await pk.bin('tr')), mu = new Uint8Array(await pk.bin('mu')), C = new Map(); let kv = 0, kt = 0, km = 0;
  // premier passage : tailles ; second : remplissage
  const lit = (n) => { const a = n * 16; return { v: im.getUint8(a), t: im.getUint8(a + 1), m: im.getUint8(a + 2), st: im.getUint8(a + 3), te: a + 4, niv: im.getUint8(a + 7), tt: a + 8, mat: im.getUint8(a + 11), y0: im.getInt16(a + 12, true), dr: im.getUint16(a + 14, true) }; };
  const B = []; for (const [I, J, n0, n] of meta.secteurs) { const cle = Math.floor(I / K) + '_' + Math.floor(J / K); if (!C.has(cle)) C.set(cle, { cx: X0 + (Math.floor(I / K) * K + K / 2) * COTE, cz: Z0 + (Math.floor(J / K) * K + K / 2) * COTE, nv: 0, nk: 0, B: [], crans: null }); const c = C.get(cle), case_ = (J + 16) * 64 + I + 16, ox = X0 + I * COTE, oz = Z0 + J * COTE;
    for (let i = n0; i < n0 + n; i++) { const b = lit(i); if (!(monuments && b.dr & 1)) {
      // taille apparente : racine de (plus grande largeur x hauteur)
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, h = -1e9; for (let k = kv * 3; k < (kv + b.v) * 3; k += 3) { x0 = Math.min(x0, so[k]); x1 = Math.max(x1, so[k]); h = Math.max(h, so[k + 1]); z0 = Math.min(z0, so[k + 2]); z1 = Math.max(z1, so[k + 2]); } const s = Math.sqrt(Math.max(x1 - x0, z1 - z0) * Math.max(20, h - b.y0 - 10)) / 10;
      if (!leger || s > (loinC(ox + x0, oz + z0) > 45000 ? 25 : loinC(ox + x0, oz + z0) > 26000 ? 14 : 8)) { c.B.push([c, b, kv, kt, km, ox, oz, case_, i, s]); c.nv += b.v + b.m * 2; c.nk += (b.t + b.m * 2) * 3; } } kv += b.v; kt += b.t; km += b.m; } }
  for (const c of C.values()) { c.B.sort((p, q) => q[9] - p[9]); let k = 0, n = 0; c.crans = new Uint32Array(CRANS.length); for (let j = CRANS.length - 1; j >= 0; j--) { while (n < c.B.length && c.B[n][9] >= CRANS[j]) { k += (c.B[n][1].t + c.B[n][1].m * 2) * 3; n++; } c.crans[j] = k; } B.push(...c.B); c.B = null; }
  for (const c of C.values()) { c.P = new Int16Array(c.nv * 4); c.T = new Uint8Array(c.nv * 4); c.U = new Uint8Array(c.nv * 4); c.D = new Int16Array(c.nv * 4); c.I = new Uint32Array(c.nk); c.n = c.k = 0; c.y0 = 1e9; c.y1 = -1e9; }
  const bas = new Int32Array(256);
  for (const [c, b, v0, t0, m0, ox, oz, case_, i] of B) {
    let h = -1e9; for (let k = v0; k < v0 + b.v; k++) h = Math.max(h, so[k * 3 + 1]); let bh = 1e9; for (let k = v0; k < v0 + b.v; k++) bh = Math.min(bh, so[k * 3 + 1]);
    const et = b.niv ? Math.max(24, Math.min(60, Math.round((bh - b.y0 - 10) / b.niv))) : 32, drap = (b.mat & 7) | (b.st & 8 ? 8 : 0) | (b.st & 16 ? 16 : 0) | Math.min(7, b.st & 7) << 5, al = (Math.imul(i + 1, 2654435761) >>> 17) & 32767, base = c.n;
    const s = (x, y, z) => { const q = c.n++ * 4; c.P[q] = x; c.P[q + 1] = y; c.P[q + 2] = z; for (let k = 0; k < 3; k++) { c.T[q + k] = im.getUint8(b.te + k); c.U[q + k] = im.getUint8(b.tt + k); } c.T[q + 3] = et; c.U[q + 3] = drap; c.D[q] = b.y0; c.D[q + 1] = al; c.D[q + 2] = case_; c.D[q + 3] = b.dr & 2 ? 1 : 0; if (y > c.y1) c.y1 = y; };
    for (let k = v0; k < v0 + b.v; k++) s(so[k * 3] + ox - c.cx, so[k * 3 + 1], so[k * 3 + 2] + oz - c.cz); if (b.y0 < c.y0) c.y0 = b.y0;
    for (let k = t0 * 3; k < (t0 + b.t) * 3; k++) c.I[c.k++] = base + tr[k];
    bas.fill(-1, 0, b.v); const pied = (a) => { if (bas[a] < 0) { const k = v0 + a; bas[a] = c.n; s(so[k * 3] + ox - c.cx, b.y0, so[k * 3 + 2] + oz - c.cz); } return bas[a]; };
    for (let k = m0; k < m0 + b.m; k++) { const g = mu[k * 2], d = mu[k * 2 + 1], pg = pied(g), pd = pied(d); c.I[c.k++] = pg; c.I[c.k++] = pd; c.I[c.k++] = base + d; c.I[c.k++] = pg; c.I[c.k++] = base + d; c.I[c.k++] = base + g; }
  }
  const morceaux = [...C.values()].filter((c) => c.k).map((c) => ({ o: [c.cx / 10, 0, c.cz / 10], y0: c.y0 / 10, y1: c.y1 / 10, crans: c.crans, P: c.P.slice(0, c.n * 4), T: c.T.slice(0, c.n * 4), U: c.U.slice(0, c.n * 4), D: c.D.slice(0, c.n * 4), I: c.n < 65536 ? new Uint16Array(c.I) : c.I }));
  return [{ morceaux, n: B.length, provisoire: !!meta.provisoire }, morceaux.flatMap((m) => [m.P.buffer, m.T.buffer, m.U.buffer, m.D.buffer, m.I.buffer])];
}
