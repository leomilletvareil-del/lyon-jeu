// Ouvrier (Web Worker) : ouvre les paquets que la page lui donne, compresse les images, fabrique la géométrie. Aucun accès à la page, aucun téléchargement.
import { VERSION } from './version.js';
import { Paquet } from '../core/paquet.js';
import { reductions, bc1 } from './bc1.js';
import { etc1 } from '../coeur/etc.js';
import { lointain, raccords } from './lointain.js';
import { immeuble, signature } from './proche.js';
import { tampons } from './maille.js';
import { tamponsSolides } from './collisions.js';
import { compose } from './percements.js';
import { prepare } from './eglise.js';
import { champsMotifs } from './ferronnerie.js';
import { horizon } from './horizon.js';
const secteurs = new Map(), lus = new Map(), NIV = 7; let cote = 2048, fmt = 's3tc', boutiques = false, noel = false, leger = false, sale = false;
/** immeubles d'une tuile ; co : 1 = couleurs déjà étalonnées sur la rue par FAÇADES-PHOTO, à ne plus corriger */
const lis = (t) => t.im.map((b) => { if (t.co) b.co = 1; return b.gen ? compose(b) : prepare(b); });
/** page d'images -> réductions prêtes pour la carte graphique, rangée en haut à gauche d'une couche carrée */
async function page(pk, nom, N) {
  const im = await pk.image(nom), f = N / cote, c = new OffscreenCanvas(N, N), g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, im.width * f, im.height * f); im.close();
  const L = reductions(g.getImageData(0, 0, N, N).data, N, N, NIV); return L.map((q) => (fmt === 's3tc' ? bc1(q.d, q.w, q.h) : fmt === 'etc' ? etc1(q.d, q.w, q.h) : new Uint8Array(q.d.buffer, q.d.byteOffset, q.d.byteLength).slice()));
}
const texte = new TextDecoder(), gunzip = async (b) => new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
/** les immeubles d'une tuile, relus quand il faut (les 14 dernières tuiles restent en mémoire, 4 sur téléphone) */
async function tuile(S, nom) { const k = S.cle + '/' + nom; let t = lus.get(k); if (!t) { t = lis(JSON.parse(texte.decode(await gunzip(S.json.get(nom))))); if (lus.size > (leger ? 4 : 14)) lus.delete(lus.keys().next().value); } else lus.delete(k); lus.set(k, t); return t; }
const T = {
  regle(d) { cote = d.cote; fmt = d.fmt; boutiques = d.boutiques; noel = !!d.noel; leger = !!d.leger; sale = !!d.sale; return [{ version: VERSION }]; },
  /** grain des matières : 4 plans gris côte à côte -> une couche par matière (clarté, relief x et y ; la rugosité est une constante de la matière). Compressé comme les photos : 8 fois moins de mémoire. Chaque ouvrier en fait une partie (`de` sur `sur`) ; rend niveaux[i] = [[couche, octets], …], ou `tout` en clair si la carte ne lit aucun format compressé */
  async detail(d) {
    const pk = new Paquet(d.buf), meta = await pk.json('meta'), N = d.cote; if (fmt !== 'brut') {
      const niveaux = [], rend = []; for (let k = d.de || 0; k < meta.couches.length; k += d.sur || 1) {
        const im = await pk.image('d_' + k), c = new OffscreenCanvas(N * 4, N), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, N * 4, N); im.close();
        const s = g.getImageData(0, 0, N * 4, N).data, o = new Uint8ClampedArray(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, j = y * N * 4; o[i] = s[(j + x) * 4]; o[i + 1] = s[(j + x + N) * 4]; o[i + 2] = s[(j + x + 2 * N) * 4]; o[i + 3] = 255; }
        reductions(o, N, N, Math.log2(N) - 1).forEach((q, i) => { const b = fmt === 's3tc' ? bc1(q.d, q.w, q.h) : etc1(q.d, q.w, q.h); (niveaux[i] ||= []).push([k, b]); rend.push(b.buffer); });
      }
      const motifs = d.de ? null : champsMotifs(256); if (motifs) rend.push(motifs.buffer); return [{ meta, niveaux, motifs }, rend];
    }
    const tout = new Uint8Array(N * N * 4 * meta.couches.length);
    for (let k = 0; k < meta.couches.length; k++) {
      const im = await pk.image('d_' + k), c = new OffscreenCanvas(N * 4, N), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, N * 4, N); im.close();
      const s = g.getImageData(0, 0, N * 4, N).data, o = k * N * N * 4; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = o + (y * N + x) * 4; for (let q = 0; q < 4; q++) tout[i + q] = s[(y * N * 4 + x + q * N) * 4]; }
    }
    const motifs = champsMotifs(256); return [{ meta, tout, motifs }, [tout.buffer, motifs.buffer]];
  },
  /** ouvre un secteur : combien d'immeubles, de pages d'images et de morceaux (2 x 2 tuiles) il contient */
  async ouvre(d) {
    const pk = new Paquet(d.buf), S = { cle: d.cle, pk, json: new Map(), nlo: 0, m: new Map(), x: new Map(), ou: new Map(), px: null }; secteurs.set(d.cle, S); let n = 0; const tuiles = [];
    for (const nom of Object.keys(pk.index)) if (nom.startsWith('lo_')) S.nlo++; else if (nom.startsWith('t_')) {
      S.json.set(nom, pk.brut(nom)); const im = lis(await pk.json(nom)), [, i, j] = nom.split('_').map(Number), m = (i & 3) >> 1 | j & 2; tuiles.push([nom, im]);
      im.forEach((b, k) => { S.ou.set(n + k, [nom, k]); }); if (!S.m.has(m)) S.m.set(m, []); S.m.get(m).push([nom, im, n]); n += im.length;
    }
    raccords(tuiles.flatMap(([, im]) => im)); if (!S.nlo) S.pk = null;
    return [{ n, nlo: S.nlo, morceaux: [...S.m.keys()] }];
  },
  /** image lointaine numéro k, à la taille demandée (moitié au loin) ; on la redemande quand on s'approche */
  async pageLoin(d) { const S = secteurs.get(d.cle), L = await page(S.pk, 'lo_' + d.k, d.page); S.faites = (S.faites || 0) + 1; return [{ L }, L.map((a) => a.buffer)]; },
  /** un morceau du secteur, vu de loin */
  morceau(d) {
    const S = secteurs.get(d.cle), r = lointain(S.m.get(d.m), d.idx0, d.lo, cote, d.sans, leger); S.m.delete(d.m); S.idx0 = d.idx0; S.lo = d.lo; for (const b of r.bats) { S.x.set(b.idx, b.x); delete b.x; }
    return [r, [...tampons(r.geo), r.amas.buffer, ...tamponsSolides(r.solides)]];
  },
  prendProche(d) { const S = secteurs.get(d.cle); if (S) S.px = new Paquet(d.buf); return [{}]; },
  async pageProche(d) { const S = secteurs.get(d.cle); if (!S?.px?.a('px_' + d.k)) throw new Error(`page proche ${d.cle}/${d.k} absente`); const L = await page(S.px, 'px_' + d.k, d.page); return [{ L }, L.map((a) => a.buffer)]; },
  oublieProche(d) { const S = secteurs.get(d.cle); if (S) S.px = null; return [{}]; },
  async immeuble(d) { const S = secteurs.get(d.cle), [t, i] = S.ou.get(d.idx - S.idx0), b = (await tuile(S, t))[i], x = S.x.get(d.idx); b.f.forEach((f, k) => { f._x = x[k]; }); const sign = signature(b, d.niv, d.oeil); if (sign === d.sign) return [{ pareil: true }]; const r = immeuble(b, d.idx, d.niv, { cote, lo: S.lo, px: d.px, boutiques, noel, leger, sale, oeil: d.oeil }); r.sign = sign; enMetres(r.mur); enMetres(r.vitre); return [r, [...tampons(r.mur), ...tampons(r.vitre), ...(r.vitres ? [r.vitres.buffer] : [])]]; },
  ferme(d) { secteurs.delete(d.cle); for (const k of [...lus.keys()]) if (k.startsWith(d.cle + '/')) lus.delete(k); return [{}]; },
  async horizon(d) { return horizon(new Paquet(d.buf), d); },
  bilan() { return [{ secteurs: secteurs.size, tuiles: lus.size, proches: [...secteurs.values()].filter((s) => s.px).length }]; },
};
let file = Promise.resolve();
self.onmessage = (e) => { const d = e.data; file = file.then(async () => { try { const [r, tr] = await T[d.t](d); self.postMessage({ n: d.n, r }, tr || []); } catch (x) { self.postMessage({ n: d.n, erreur: String(x.stack || x) }); } }); };
/** positions en mètres, prêtes à être recopiées d'un bloc dans la réserve : la page n'a plus rien à calculer */
function enMetres(g) { if (!g) return; const n = g.P.length / 4, W = new Float32Array(n * 3), [x, y, z] = g.o, e = g.e; for (let j = 0, p = 0, q = 0; j < n; j++, p += 3, q += 4) { W[p] = g.P[q] * e + x; W[p + 1] = g.P[q + 1] * e + y; W[p + 2] = g.P[q + 2] * e + z; } g.P = W; }
