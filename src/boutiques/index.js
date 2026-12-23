// Boutiques, enseignes, terrasses et entrées d'immeuble : toute la bande du rez-de-chaussée. Voir docs/equipes/boutiques.md.
//   creer(ctx) -> { maj, ambiance, dispose, force, terrasses, obstacles, vitres, casse, matiereA, vitreA, portes, perce, stats, groupe }
import * as THREE from 'three';
import { TX0, TZ0, TUILE, SECT } from '../core/const.js';
import { chargePaquet } from '../core/paquet.js';
import { chargeIndex } from '../core/index_ville.js';
import { materiaux } from './nuanceurs.js';
import { DECO, ETATS, FILM } from './maille.js';
import { ouvertA, leveA } from './horaires.js';
import { Photos } from './photos.js';
const REGLAGES = {
  haute: { r1: 46, r2: 132, piece: [1024, 656], deco: 1024, lettres: 1, aniso: 8, som: [520000, 60000, 130000], lampes: 70 },
  moyenne: { r1: 27, r2: 84, piece: [768, 492], deco: 512, lettres: 1, aniso: 4, som: [260000, 32000, 70000], lampes: 40 },
  legere: { r1: 0, r2: 58, piece: [512, 328], deco: 512, lettres: .5, aniso: 2, som: [120000, 24000, 40000], lampes: 16 },
};
const COTE = TUILE * SECT, sect = (i) => Math.floor(i / SECT);
/** un seul appel de dessin pour tous les morceaux d'un matériau : tranches réutilisables dans un BatchedMesh */
class Lot {
  constructor(max, som, mat, nom) { const B = THREE.BatchedMesh; this.m = new B(max, som, som * 2, mat); this.m.name = nom; this.m.matrixAutoUpdate = false; this.libres = []; this.M = new THREE.Matrix4(); this.n = 0; this.tri = 0; }
  geo(g) { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(g.P, 3)); b.setAttribute('normal', new THREE.BufferAttribute(g.N, 4, true)); b.setAttribute('aUv', new THREE.BufferAttribute(g.U, 2)); b.setAttribute('aCol', new THREE.BufferAttribute(g.C, 4, true)); b.setAttribute('aInf', new THREE.BufferAttribute(g.F, 4)); b.setIndex(new THREE.BufferAttribute(g.I, 1)); return b; }
  pose(g, c) {
    const nv = g.P.length / 3, ni = g.I.length, b = this.geo(g), m = this.m; let k = -1, q = 1e9; for (let i = 0; i < this.libres.length; i++) { const l = this.libres[i]; if (l.nv >= nv && l.ni >= ni && l.nv < q) { q = l.nv; k = i; } }
    let e; if (k >= 0 && q < nv * 1.6 + 400) { e = this.libres.splice(k, 1)[0]; m.setGeometryAt(e.g, b); m.setVisibleAt(e.i, true); }
    else {
      const rv = Math.ceil(nv * 1.12 / 64) * 64, ri = Math.ceil(ni * 1.12 / 96) * 96; let g0;
      for (let essai = 0; ; essai++) { try { g0 = m.addGeometry(b, rv, ri); break; } catch (x) { if (essai === 0 && this.libres.length) { for (const l of this.libres) { m.deleteInstance(l.i); m.deleteGeometry(l.g); } this.libres.length = 0; m.optimize(); } else if (essai < 3) m.setGeometrySize(Math.round(m._maxVertexCount * 1.5), Math.round(m._maxIndexCount * 1.5)); else throw x; } }
      if (m.instanceCount >= m.maxInstanceCount) m.setInstanceCount(m.maxInstanceCount * 2); e = { g: g0, i: m.addInstance(g0), nv: rv, ni: ri };
    }
    m.setMatrixAt(e.i, this.M.makeTranslation(c[0], c[1], c[2])); e.t = ni / 3; this.tri += e.t; this.n++; return e;
  }
  retire(e) { this.m.setVisibleAt(e.i, false); this.libres.push(e); this.tri -= e.t; this.n--; }
  /** réécrit le réglage (aInf.w) de n sommets d'un morceau */
  regle(e, i0, n, v) { const a = this.m.geometry.attributes.aInf, d = this.m.getGeometryRangeAt(e.g).vertexStart + i0; for (let i = d; i < d + n; i++) a.array[i * 4 + 3] = v; a.addUpdateRange(d * 4, n * 4); a.needsUpdate = true; }
}
export async function creer(ctx) {
  const { scene, base = '', niveau = 'haute' } = ctx, R = ctx.R, Q = REGLAGES[niveau] || REGLAGES.haute, flux = ctx.flux || null, gr = new THREE.Group(); gr.name = 'boutiques'; scene.add(gr); const index = ctx.index || (await chargeIndex(base));
  // --- ouvrier
  const w = ctx.ouvrier ? ctx.ouvrier('src/boutiques/ouvrier.js') : new Worker('/__w/src/boutiques/ouvrier.js', { type: 'module' }), att = new Map(); let nn = 0; w.onmessage = (e) => { const { n, r, erreur } = e.data, p = att.get(n); att.delete(n); if (!p) return; if (erreur) p[1](new Error(erreur)); else p[0](r); }; w.onerror = (e) => console.error('ouvrier boutiques :', e.message);
  const dis = (t, d = {}, tr = []) => new Promise((ok, ko) => { const n = ++nn; att.set(n, [ok, ko]); w.postMessage({ t, n, ...d }, tr); });
  // --- images et tables
  const A = base + 'assets/boutiques/', prends = (f) => chargePaquet(A + f, flux, { garde: false }), [pl, pd, pi, lieux] = await Promise.all([prends('lettres.pk'), prends('decors.pk'), prends('vitrines.pk'), fetch(base + 'assets/interieurs/lieux.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)]);
  const ml = await pl.json('meta'), md = await pd.json('meta'), mi = await pi.json('meta'), bl = (pk, nom) => { const e = pk.index[nom], b = pk.brut(nom); return b ? new Blob([b], { type: 'image/' + e[2] }) : null; };
  const tableau = async (pk, noms, gris, l, h, srgb) => { const n = noms.length, a = await dis('images', { nb: n, l, h, blobs: noms.map((q) => bl(pk, q)), gris: gris.map((q) => (q ? bl(pk, q) : null)) }), t = new THREE.DataArrayTexture(a, l, h, n); t.format = THREE.RGBAFormat; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Q.aniso; t.needsUpdate = true; t.onUpdate = () => { t.source.data.data = null; t.onUpdate = null; }; return t; };
  const nd = Array.from({ length: md.n }, (_, k) => k), pieces = await tableau(pi, mi.noms.map((n) => n + '.c'), mi.noms.map((n) => n + '.p'), Q.piece[0], Q.piece[1], true), fonds = await tableau(pi, mi.noms.map((n) => n + '.f'), mi.noms.map((n) => n + '.m'), Q.piece[0] / 2, Q.piece[1] / 2, true), deco = await tableau(pd, nd.map((k) => 'd' + k), nd.map((k) => (pd.a('a' + k) ? 'a' + k : null)), Q.deco, Q.deco, true); deco.wrapS = deco.wrapT = THREE.RepeatWrapping;
  const im = await createImageBitmap(bl(pl, 'atlas'), { colorSpaceConversion: 'none', ...(Q.lettres < 1 ? { resizeWidth: ml.w * Q.lettres, resizeHeight: ml.h * Q.lettres, resizeQuality: 'high' } : {}) }), lettres = new THREE.Texture(im); lettres.format = THREE.RedFormat; lettres.flipY = false; lettres.minFilter = THREE.LinearMipmapLinearFilter; lettres.generateMipmaps = true; lettres.anisotropy = Q.aniso; lettres.needsUpdate = true; lettres.unpackAlignment = 1;
  // --- matières communes : numéro et teinte moyenne
  const tm = ctx.mat.table || {}, noms = ctx.mat.noms || [], mt = {}, table = [], moyennes = [], reserve = { laiton: 'metal', caoutchouc: 'plastique' }; noms.forEach((n, i) => { mt[n] = i; const t = tm[n]; table.push(new THREE.Vector4(1 / (t?.t || 1), t?.r ?? .8, t?.me ?? 0, /assise/.test(n) ? .35 : /bois$|marbre/.test(n) ? 1 : .7)); moyennes.push(new THREE.Vector3(...(t?.moy || [1, 1, 1]))); }); for (const [a, b] of Object.entries(reserve)) mt[a] ??= mt[b]; for (const n of ['pierre_doree_assise', 'pierre_grise_assise']) mt[n] ??= mt[n.replace('_assise', '')];
  if (table.length > DECO) console.error('boutiques : trop de matériaux communs');
  const pan = new Float32Array(7 * 4 * mi.noms.length); mi.noms.forEach((_, k) => { (mi.panneaux?.[k] || []).slice(0, 6).forEach((q, i) => pan.set(q, (k * 7 + i) * 4)); pan[(k * 7 + 6) * 4] = mi.fonds?.[k] || 6; }); const panneaux = new THREE.DataTexture(pan, 7, mi.noms.length, THREE.RGBAFormat, THREE.FloatType); panneaux.needsUpdate = true;
  const et = new Uint8Array(ETATS.l * ETATS.h * 4), etats = new THREE.DataTexture(et, ETATS.l, ETATS.h, THREE.RGBAFormat, THREE.UnsignedByteType), releves = new Map(), photos = R?.renderer || ctx.renderer ? new Photos(ctx.renderer || R.renderer, async (k, p) => { const pk = await releves.get(k); return pk?.a('p' + p) ? pk.image('p' + p) : null; }, Q.aniso) : null; etats.needsUpdate = true;
  const M = materiaux(ctx, { etats, photos: photos?.texture, panneaux, pieces, fonds, deco, lettres, meta: ml, table, moyennes }), absolue = (u) => new URL(base + u, globalThis.location?.href || 'http://x/').href;
  await dis('regle', { lettres: ml, mt, deco: { r: md.rect, h: md.hauteurs, rideau: md.rideau, cannage: md.cannage }, pieces: Object.fromEntries(mi.noms.map((n, i) => [n, i])), ville: ctx.sansRelief ? null : absolue('ville/'), reliefs: index.secteurs('relief/r').map((q) => q.join('_')), places: absolue('assets/boutiques/places.pk'), horaires: absolue('assets/boutiques/horaires.pk'), lieux: (lieux?.lieux || []).filter((l) => l.devanture && !ctx.sansLieux).map(({ cle, nom, x, z, cap, immeuble, devanture, num }) => ({ cle, nom, x, z, cap, immeuble, devanture, num })), lueurs: !R?.lampes, simple: niveau === 'legere' });
  // --- trois lots, trois appels de dessin
  const lots = [new Lot(700, Q.som[0], M.opaque, 'boutiques_opaque'), new Lot(700, Q.som[1], M.vitrine, 'boutiques_vitrine'), new Lot(700, Q.som[2], M.lettres, 'boutiques_lettres')]; for (const [i, l] of lots.entries()) { gr.add(l.m); l.m.receiveShadow = true; l.m.castShadow = i === 0 && niveau !== 'legere'; l.m.frustumCulled = false; if (i === 2) { l.m.renderOrder = 3; l.m.sortObjects = false; } } lots[0].m.customDepthMaterial = M.ombre;
  // --- secteurs : chargés autour de la caméra, libérés au loin
  const S = new Map(), cam = new THREE.Vector3(), file = [], brisees = new Map(), reels = new Set(); let bats = [], enCours = 0, nuit = 0, horloge = 9, mort = false;
  function secteur(I, J) {
    const k = I + '_' + J, v = S.get(k); if (v) return v.p; if (index.present && !index.a('facades/s', I, J)) { S.set(k, { p: Promise.resolve(), I, J, bats: [], vide: true }); return S.get(k).p; }
    const x = TX0 + (I + .5) * COTE, z = TZ0 + (J + .5) * COTE, s = { I, J, bats: [], vide: false }; S.set(k, s);
    s.p = (async () => { try { const pk = await chargePaquet(`${base}ville/facades/s_${k}.pk`, flux, { x, z, priorite: .2, garde: false }), T = Object.keys(pk.index).filter((n) => n.startsWith('t_')).map((n) => pk.brut(n)); if (S.get(k) !== s) return; if (index.a('devantures/d', I, J)) await chargePaquet(`${base}ville/devantures/d_${k}.pk`, flux, { x, z, priorite: .1, garde: false }).then((p) => { releves.set(k, p); const gz = p.brut('lots'); return gz && dis('releve', { gz }, [gz]); }).catch((e) => console.warn('boutiques, relevé', k, e.message)); if (S.get(k) !== s) return; await Promise.all(T.map((gz) => dis('tuile', { secteur: k, gz }, [gz]).then((L) => { if (S.get(k) !== s) return; for (const b of L) { b.v = null; b.niv = 0; b.att = 0; b.s = s; s.bats.push(b); } }))); if (S.get(k) === s) bats = [].concat(...[...S.values()].map((q) => q.bats)); else dis('oublie', { secteur: k, x: cam.x, z: cam.z }); } catch (e) { if (e.name !== 'AbortError' && !/404/.test(e.message)) console.warn('boutiques', k, e.message); } })();
    return s.p;
  }
  /** secteurs à moins de r mètres */
  function autour(p, r) { const L = [], f = (v, o) => Math.floor((v - o) / COTE); for (let I = f(p.x - r, TX0); I <= f(p.x + r, TX0); I++) for (let J = f(p.z - r, TZ0); J <= f(p.z + r, TZ0); J++) L.push(secteur(I, J)); return L; }
  function libere(p) { let n = 0; for (const [k, s] of S) { const x = TX0 + (s.I + .5) * COTE, z = TZ0 + (s.J + .5) * COTE; if (Math.max(Math.abs(p.x - x), Math.abs(p.z - z)) < COTE / 2 + Q.r2 + 170) continue; for (const b of s.bats) { retire(b); b.mort = true; } S.delete(k); releves.delete(k); if (!s.vide) { dis('oublie', { secteur: k, x: p.x, z: p.z }).catch(() => {}); n++; } } if (n) bats = [].concat(...[...S.values()].map((q) => q.bats)); }
  const dist = (b) => { const q = b.bb, dx = Math.max(q[0] - cam.x, 0, cam.x - q[3]), dz = Math.max(q[2] - cam.z, 0, cam.z - q[5]), dy = Math.max(q[1] - cam.y, 0, cam.y - q[4]) * .7; return Math.sqrt(dx * dx + dy * dy + dz * dz); };
  const retire = (b) => { if (!b.v) return; if (photos) for (const [k] of b.v.ens || []) photos.rend(b.id + '/' + k); b.v.e.forEach((e, i) => e && lots[i].retire(e)); b.v.lampes?.retire(); b.v = null; b.niv = 0; };
  const pose = (b, niv, r) => {
    if (b.mort) return; retire(b); b.att = 0; b.niv = niv; if (!r) { b.v = { e: [], assises: [], obst: [], l: [], vitres: [], portes: [], shops: [], ens: [] }; return; } b.v = { e: [r.o, r.v, r.x].map((g, i) => (g ? lots[i].pose(g, b.c) : null)), assises: r.assises, obst: r.obst, l: r.lampes, lampes: null, vitres: r.vitres, portes: r.portes, shops: r.shops, ens: r.ens }; for (const e of b.v.e) if (e) for (let k = 0; k < ETATS.l; k++) et[(e.i * ETATS.l + k) * 4 + 2] = 0; for (const s of r.shops) { s.l = ouvertA(s.S, jour, quart) ? 1 : 0; s.v = leveA(s.S, jour, quart) ? 1 : 0; note(b, s); } demande(b); eclaire(b);
    if (brisees.size && b.v.e[1]) for (const v of b.v.vitres) if (brisees.has(cleVitre(v))) lots[1].regle(b.v.e[1], v[0], v[1], FILM.CASSE);
  };
  // --- horaires : jour de la semaine (0 = lundi) et quart d'heure du jeu ; à défaut d'horloge, l'heure de l'ambiance
  let jour = 1, quart = 60, tH = 0, ambi = 'apresmidi'; const montre = () => { const j = ctx.jeu; quart = (j?.heure ?? { matin: 10, apresmidi: 15, heuredoree: 17, pluie: 15, nuit: 21.5 }[ambi] ?? 15) * 4; jour = j ? (j.jourSemaine ?? ((j.jour || 1) + 1) % 7) : 2; };
  /** case du bandeau photographié d'une boutique (0 : aucune) : même numéro pour la façade et les lettres */
  const bandeau = (b, k, c) => { if (!b.v) return; for (const i of [0, 2]) { const e = b.v.e[i]; if (e) et[(e.i * ETATS.l + k) * 4 + 2] = c; } etats.needsUpdate = true; };
  const demande = (b) => { if (!photos) return; for (const [k, tex] of b.v?.ens || []) photos.demande(b.id + '/' + k, b.s.I + '_' + b.s.J, tex, b.d || 0, (c) => bandeau(b, k, c + 1), () => bandeau(b, k, 0)); };
  const note = (b, s) => { for (const [i, banc] of [[0, 0], [1, ETATS.banc]]) { const e = b.v.e[i]; if (!e) continue; const p = ((banc + e.i) * ETATS.l + s.k) * 4; et[p] = Math.round(s.v * 255); et[p + 1] = Math.round(s.l * 255); } etats.needsUpdate = true; };
  /** ouvre et ferme : le rideau monte en six secondes, la lumière s'allume dessous */
  function vie(dt, net = false) { montre(); for (const b of bats) { if (!b.v?.shops.length) continue; let lampe = false; for (const s of b.v.shops) { const o = ouvertA(s.S, jour, quart) ? 1 : 0, k = leveA(s.S, jour, quart) ? 1 : 0; if (s.v === k && s.l === o) continue; const l0 = s.l; if (net || b.niv < 2 || !s.rideau) { s.v = k; s.l = o; } else { s.v = Math.min(1, Math.max(0, s.v + (k ? dt : -dt) / 6)); s.l = o ? (s.v > .15 ? 1 : 0) : k ? 0 : s.l && s.v >= .1 ? 1 : 0; } note(b, s); if (s.l !== l0) lampe = true; } if (lampe && b.v.lampes) { b.v.lampes.retire(); b.v.lampes = null; } if (lampe) eclaire(b); } }
  /** lumière jetée sur le trottoir : seulement les immeubles proches, et si l'équipe lumière est là */
  function eclaire(b) { if (!R?.lampes || !b.v?.l?.length) return; const veut = nuit > .05 && b.niv === 2; if (veut && !b.v.lampes) b.v.lampes = R.lampes.ajoute(b.v.l.filter((q) => q[9] < 0 || (b.v.shops.find((s) => s.k === q[9])?.l ?? 1) > .5).slice(0, Q.lampes).map(([x, y, z, c, f, p, cr, nx, nz]) => ({ x: x + nx * .1, y, z: z + nz * .1, couleur: c.map((v) => (v / 255) ** 2.2), intensite: f, portee: p, halo: 0, dir: cr ? undefined : [nx * .55, -.8, nz * .55], angle: cr ? undefined : 1.25, douceur: .6 }))); else if (!veut && b.v.lampes) { b.v.lampes.retire(); b.v.lampes = null; } }
  function choisit(max) { const L = []; for (const b of bats) { const d = (b.d = dist(b)), h = b.niv === 2 ? 1.1 : 1, k = b.niv ? 1.08 : 1; b.but = d < Q.r1 * h ? 2 : d < Q.r2 * k ? 1 : 0; if (!b.but && b.v) retire(b); if (b.but && (b.niv !== b.but || b.refaire) && !b.att && !b.rate) L.push(b); } L.sort((p, q) => p.d - q.d); for (const b of L) { if (enCours >= max) break; enCours++; b.refaire = false; b.att = b.but; const n = b.but; dis('immeuble', { id: b.id, det: n }).then((r) => file.push([b, n, r])).catch((e) => { console.error('boutiques', b.id, e.message); b.rate = true; b.att = 0; }).finally(() => enCours--); } return L.length; }
  // --- vitres : [i0, n, x, y, z, L, H, nx, nz, commerce ouvert]
  const cleVitre = (v) => `${v[2].toFixed(1)}_${v[3].toFixed(1)}_${v[4].toFixed(1)}`, versVitre = (v) => ({ x: v[2], y: v[3], z: v[4], L: v[5], H: v[6], nx: v[7], nz: v[8] });
  function vitre(x, y, z, r = .5) { let m = null, d0 = r; for (const b of bats) { if (!b.v?.vitres.length || b.d > 200) continue; const q = b.bb; if (x < q[0] - 1 - r || x > q[3] + 1 + r || z < q[2] - 1 - r || z > q[5] + 1 + r) continue; for (const v of b.v.vitres) { const ex = x - v[2], ez = z - v[4], u = Math.abs(ex * v[8] - ez * v[7]), n = ex * v[7] + ez * v[8], d = Math.hypot(Math.max(0, u - v[5] / 2), Math.max(0, Math.abs(y - v[3]) - v[6] / 2), Math.max(0, Math.abs(n) - .35)); if (d < d0) { d0 = d; m = [b, v]; } } } return m; }
  const alarmes = [], bus = ctx.bus || ctx.jeu?.bus;
  function casse(e, discret = false) { // -> le carreau touché, ou null
    const q = vitre(e.x, e.y, e.z, .6); if (!q) return null; const [b, v] = q, k = cleVitre(v), r = versVitre(v); if (brisees.has(k)) return r; brisees.set(k, performance.now()); if (brisees.size > 400) brisees.delete(brisees.keys().next().value); if (b.v.e[1]) lots[1].regle(b.v.e[1], v[0], v[1], FILM.CASSE);
    if (v[9] && !discret && !alarmes.some((a) => Math.hypot(a.x - r.x, a.z - r.z) < 14)) { const a = { x: r.x + r.nx * .4, y: r.y + 1.6, z: r.z + r.nz * .4, t: 38, c: 0, l: R?.lampes?.ajoute([{ x: r.x + r.nx * .3, y: r.y + 1.7, z: r.z + r.nz * .3, couleur: [1, .35, .05], portee: 9, intensite: .8, halo: .6, jour: 1 }]) || null }; alarmes.push(a); bus?.emet('alarme', { genre: 'boutique', active: true, x: a.x, y: a.y, z: a.z, duree: a.t }); bus?.emet('bruit', { x: a.x, z: a.z, rayon: 70, genre: 'alarme' }); } return r;
  }
  const fins = []; if (bus) { fins.push(bus.on('vitre', (e) => casse(e))); fins.push(bus.on('choc', (e) => { const v = e.v; if (!v || (e.force || 0) < 5 || e.avec?.entite || e.avec?.v !== undefined) return; const s = Math.sin(v.cap), c = Math.cos(v.cap), l = (v.L || 4.4) / 2; for (const k of [l, -l]) for (const h of [.9, 1.9]) { const x = (e.x ?? v.x + s * k), z = (e.z ?? v.z + c * k), q = vitre(x, (v.y || 0) + h, z, 1.1); if (q && !brisees.has(cleVitre(q[1]))) bus.emet('vitre', versVitre(q[1])); } })); }
  const api = {
    groupe: gr, materiaux: M, lots, lieux,
    get stats() { return { secteurs: [...S.values()].filter((s) => !s.vide).length, immeubles: bats.length, poses: lots[0].n, triangles: lots.map((l) => Math.round(l.tri)), somme: Math.round(lots.reduce((s, l) => s + l.tri, 0)) }; },
    maj(dt, camera) {
      camera.getWorldPosition(cam); M.u.uT.value += dt; horloge += dt; if ((tH += dt) > .12) { vie(tH); tH = 0; photos?.maj(); } if (horloge > .15) { horloge = 0; autour(cam, Q.r2 + 40); libere(cam); choisit(3); } if (file.length) pose(...file.shift());
      for (let i = alarmes.length - 1; i >= 0; i--) { const a = alarmes[i]; a.t -= dt; a.c += dt; if (a.l) { const n = a.t > 0 && a.c % .9 < .5 ? .8 : 0; if (a.l.lampes[0].intensite !== n) { a.l.lampes[0].intensite = n; a.l.change(); } } if (a.t <= 0) { a.l?.retire(); alarmes.splice(i, 1); bus?.emet('alarme', { genre: 'boutique', active: false, x: a.x, z: a.z }); } }
    },
    /** monte tout ce qui est proche du point (chargement, téléportation, photos) */
    async force(p) { cam.copy(p); montre(); await Promise.all(autour(p, Q.r2)); for (let k = 0; k < 6000 && !mort; k++) { const n = choisit(6); while (file.length) pose(...file.shift()); if (!n && !enCours) break; await new Promise((ok) => setTimeout(ok, 8)); } vie(0, true); },
    ambiance(e) { nuit = e.nuit || 0; ambi = e.nom || ambi; if (e.soleil?.isVector3) M.u.uSol.value = e.soleil; if (!ctx.jeu) vie(0, true); M.u.uNuit.value = nuit; M.u.uMouille.value = e.mouille || 0; M.u.uJour.value = { matin: .36, apresmidi: .33, heuredoree: .40, pluie: .34 }[e.nom] ?? .34; const v = { matin: [.46, .43, .39], apresmidi: [.50, .46, .40], heuredoree: [.55, .38, .24], pluie: [.32, .33, .35] }[e.nom] || [.34, .31, .27]; M.u.uRue.value.set(v[0], v[1], v[2], 10); for (const b of bats) if (b.v) eclaire(b); },
    /** places où quelqu'un peut se tenir : chaises de terrasse, curieux devant une vitrine, serveur sur le seuil. y = sol, chaise à 0,45 m */
    terrasses(x, z, rayon = 40) { const L = [], r2 = rayon * rayon; for (const b of bats) if (b.v) for (const a of b.v.assises) if ((a[0] - x) ** 2 + (a[2] - z) ** 2 < r2) L.push({ x: a[0], y: a[1], z: a[2], cap: a[3], type: ['terrasse', 'vitrine', 'serveur'][a[4] || 0] }); return L; },
    /** choses posées sur le trottoir : [{x, z, dx, dz (demi-tailles), cap, leger, h, matiere}] */
    obstacles(x, z, rayon = 30) { const L = [], r2 = rayon * rayon; for (const b of bats) if (b.v && b.d < rayon + 40) for (const o of b.v.obst) if ((o[0] - x) ** 2 + (o[1] - z) ** 2 < r2) L.push({ x: o[0], z: o[1], y: o[6], dx: o[2], dz: o[3], cap: o[4], leger: !!o[5], r: Math.max(o[2], o[3]), h: o[5] ? .95 : 1.05, matiere: 'bois' }); return L; },
    /** portes de commerce : [{ x, y, z, cap (vers la rue), l, h, nom, genre, ent (clé du lieu où l'on entre), ouvert (d'après ses horaires), vide }] */
    portes(x, z, rayon = 40) { const L = [], r2 = rayon * rayon; for (const b of bats) if (b.v) for (const p of b.v.portes) if ((p.x - x) ** 2 + (p.z - z) ** 2 < r2) L.push({ ...p, ouvert: p.vide ? false : (b.v.shops.find((s) => s.k === p.k)?.l ?? 1) > .5 }); return L; },
    /** carreaux proches : [{ x, y, z, L, H, nx, nz }] ; celui d'un point, ou null */
    vitres(x, y, z, r = 5) { const L = []; for (const b of bats) if (b.v && b.d < r + 200) for (const v of b.v.vitres) if (Math.hypot(v[2] - x, v[3] - y, v[4] - z) < r + v[5] / 2) L.push({ ...versVitre(v), brisee: brisees.has(cleVitre(v)) }); return L; },
    vitreA(x, y, z) { const q = vitre(x, y, z, .12); return q ? versVitre(q[1]) : null; },
    /** matière au point touché par un rayon, ou null si ce n'est pas à nous de le dire */
    matiereA(x, y, z) { return vitre(x, y, z, .04) ? 'verre' : null; },
    casse, repare() { const L = [...brisees.keys()]; brisees.clear(); if (L.length) for (const b of bats) if (b.v?.vitres.length) b.refaire = true; },
    /** l'intérieur réel d'un lieu est là : sa devanture devient une vraie vitre et sa porte s'ouvre */
    perce(cle, oui = true) { if (reels.has(cle) === oui) return Promise.resolve(); oui ? reels.add(cle) : reels.delete(cle); return dis('reels', { liste: [...reels] }).then((ids) => { const n = new Set(ids); for (const b of bats) if (n.has(b.id)) b.refaire = true; }); },
    dispose() { mort = true; for (const f of fins) f(); for (const b of bats) retire(b); w.terminate(); for (const l of lots) l.m.dispose(); for (const t of [pieces, fonds, deco, lettres, panneaux, etats]) t.dispose(); photos?.dispose(); for (const m of [M.opaque, M.vitrine, M.lettres, M.ombre]) m.dispose(); scene.remove(gr); S.clear(); bats = []; },
  };
  if (R?.ambiance) api.ambiance(R.ambiance); return api;
}
