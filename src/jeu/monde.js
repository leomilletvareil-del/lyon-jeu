// Ce que le jeu sait de la ville : hauteurs, murs, rues, eau, noms des lieux. Rien n'est dessiné ici.
import { chargePaquet } from '../core/paquet.js';
import { chargeRelief } from '../core/relief.js';
import { ZONE, TX0, TZ0, TUILE, SECT } from '../core/const.js';
import { Segments, dansAnneau, pointSur } from './outils.js';
import { Reseau, Gps, Itineraire } from './reseau.js';
import { creerRayon } from './rayon.js';
import { Grille, Secteurs, boite, lit } from './secteurs.js';

const metres = (a) => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] / 10; return o; };

/** étendue de tous les secteurs connus */
function etendue(index) { const l = index.secteurs('relief/r'), c = TUILE * SECT; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [i, j] of l) { x0 = Math.min(x0, TX0 + i * c); z0 = Math.min(z0, TZ0 + j * c); x1 = Math.max(x1, TX0 + (i + 1) * c); z1 = Math.max(z1, TZ0 + (j + 1) * c); } return { x0, z0, x1, z1 }; }

const AUTOUR = [[2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2], [1.6, 1.6], [-1.6, 1.6], [1.6, -1.6], [-1.6, -1.6]];
/** le monde vu par quelqu'un à pied : le relief donne la surface des fleuves comme un sol ; ici, elle s'ouvre sur un lit à quatre mètres (un mètre quarante près des bords), où l'on nage */
export function mondeAPied(W) {
  const bord = (x, z) => !W.surEau(x + 2.5, z) || !W.surEau(x - 2.5, z) || !W.surEau(x, z + 2.5) || !W.surEau(x, z - 2.5), eau = (x, z, h) => (h !== null && h !== undefined && Math.abs(h - W.YEAU) < 0.75 && !W.salle && W.surEau(x, z) ? W.YEAU - (bord(x, z) ? 1.4 : 4) : h);
  /* sur un escalier, aucune marche n'arrête personne : le dessin a des marches doubles et des paliers décalés. On y monte d'au plus 40 cm par lecture, dans la largeur de l'escalier seulement (jamais sur le mur d'à côté) */
  const M = W.marches; let oui = false, px = 0, pz = 0; const teste = (id) => { if (oui) return; const s = M.s, ax = s[id * 4], az = s[id * 4 + 1], ex = s[id * 4 + 2] - ax, ez = s[id * 4 + 3] - az, t = Math.max(0, Math.min(1, ((px - ax) * ex + (pz - az) * ez) / (ex * ex + ez * ez || 1))), dx = px - ax - ex * t, dz = pz - az - ez * t, demi = Math.max(0.7, (M.meta[id] || 2.4) / 2 - 0.15); if (dx * dx + dz * dz < demi * demi) oui = true; };
  const surMarches = (x, z) => { oui = false; px = x; pz = z; M.autour(x, z, 3, teste); return oui; }, monte = (x, z, y) => { const h = W.h(x, z, y); return y !== undefined && h > y + 0.4 && h < y + 3.4 && surMarches(x, z) ? y + 0.4 : h; };
  /* lac : on y nage comme dans le fleuve, un peu moins profond, à son propre niveau */
  const lac = (x, z) => (W.lac && !W.salle ? W.lac(x, z) : null), etang = (x, z, h) => { if (h === null || h === undefined) return h; const l = lac(x, z); return l === null || h > l + 0.5 ? eau(x, z, h) : l - (lac(x + 2.5, z) === null || lac(x - 2.5, z) === null || lac(x, z + 2.5) === null || lac(x, z - 2.5) === null ? 1.4 : 3); };
  /* perrons des monuments : leurs marches sont dans leurs volumes, pas dans le sol ; le plus haut des deux porte le pied */
  const perron = (x, z, y, h) => { const MM = W.modules?.monuments; if (y === undefined || !MM?.sol || !W.perrons) return h; for (const b of W.perrons.a(x, z)) if (x > b[0] && z > b[1] && x < b[2] && z < b[3]) { const q = MM.sol(x, z, y, 0.55); return q && (h === null || q.y > h) ? q.y : h; } return h; };
  return Object.create(W, { h: { value: (x, z, y) => etang(x, z, perron(x, z, y, monte(x, z, y))) }, hAt: { value: (x, z, y) => etang(x, z, W.hAt(x, z, y)) }, surEau: { value: (x, z) => W.surEau(x, z) || lac(x, z) !== null }, /* niveau de l'eau là où est le joueur */ YEAU: { get() { const J = W.joueur, l = J ? lac(J.x, J.z) : null; return l ?? W.YEAU; } } });
}
/** ville : tout Lyon, chargé par secteur autour du joueur ; sinon le centre, chargé d'un bloc */
export async function creerMonde({ base = '', etape = () => {}, flux = null, index = null, ville = false } = {}) {
  etape('Relief des deux collines', 0.05);
  const relief = await chargeRelief(base + 'ville/', { flux, index }); ville = !!(ville && relief.parSecteur && flux); const Z = ville ? etendue(index) : ZONE;
  // les hauteurs des rues, des ponts et des murs se lisent ici : il faut le relief fin de toute la zone jouable avant de continuer
  if (relief.parSecteur && !ville) { const L = []; for (let x = ZONE.x0 + 256; x < ZONE.x1 + 256; x += 512) for (let z = ZONE.z0 + 256; z < ZONE.z1 + 256; z += 512) L.push(relief.prepare(Math.min(x, ZONE.x1 - 1), Math.min(z, ZONE.z1 - 1), 1)); await Promise.all(L); }
  etape('Plan des rues et des immeubles', 0.12);
  const pk = await chargePaquet(base + 'assets/jeu/carte.pk', flux), C = await pk.json('carte'), bat = ville ? [] : new Int16Array(await pk.bin('bat')); if (ville) Object.assign(C, await (await chargePaquet(base + 'assets/jeu/ville.pk', flux, { garde: false })).json('carte'), { marches: [] });
  // commerces : les vraies devantures là où les façades sont prêtes, OpenStreetMap ailleurs (en ville entière : au fil des secteurs)
  const sect = (x, z) => Math.floor((x - TX0) / (TUILE * SECT)) + '_' + Math.floor((z - TZ0) / (TUILE * SECT)); let vraies = new Set();
  try { const r = await fetch(base + 'assets/jeu/commerces.json'); if (r.ok) { const d = await r.json(); vraies = new Set(d.secteurs); C.commerces = [...d.commerces.map((c) => [...c.slice(0, 5), c[5], true]), ...(ville ? [] : C.commerces.filter((c) => !vraies.has(sect(c[2], c[3]))))]; } } catch (e) { console.warn('[jeu] commerces :', e.message); }
  let brut = null, secours = false;
  try { const r = await fetch(base + 'ville/reseau.json'); if (r.ok) brut = await r.json(); } catch { /* secours */ }
  if (ville) try { const g = await (await chargePaquet(base + 'assets/jeu/reseau.pk', flux, { garde: false })).json('reseau'); brut = { ...g, pietons: brut?.pietons, stationnements: brut?.stationnements }; } catch (e) { console.warn('[jeu] réseau de toute la ville :', e.message); }
  let reseau = null;
  if (brut) try { reseau = new Reseau(brut); } catch (e) { console.warn('[jeu] réseau :', e.message); }
  if (!reseau) { secours = true; reseau = new Reseau(await pk.json('reseau')); console.info('[jeu] réseau de rues de secours'); }

  // ---------- murs ----------
  const murs = new Segments(10, -1300, -2200), immeubles = [], vides = [], gBat = new Grille(); let murY = new Float32Array(8192), murB = new Int32Array(4096);      // murY : bas et haut de chaque mur ; murB : rang de son immeuble
  const agrandis = (id) => { if (id < murB.length) return; const y = new Float32Array(murY.length * 2), c = new Int32Array(murB.length * 2); y.set(murY); c.set(murB); murY = y; murB = c; if (W) { W.murY = y; W.murB = c; } };
  /** les murs d'un contour ; ids : où noter leurs numéros */
  const monte = (p, bas, haut, b, ids) => { const n = p.length / 2; for (let k = 0; k < n; k++) { const q = (k + 1) % n, id = murs.ajoute(p[k * 2], p[k * 2 + 1], p[q * 2], p[q * 2 + 1], haut - bas); agrandis(id); murY[id * 2] = bas; murY[id * 2 + 1] = haut; murB[id] = b; ids?.push(id); } };
  const place = (o) => { if (vides.length) { const r = vides.pop(); immeubles[r] = o; return r; } return immeubles.push(o) - 1; }; let W = null, dernier = null;
  for (let i = 0; i < bat.length;) {
    const q = lit(bat, i); i = lit.i; if (q.trou && dernier) dernier.trous.push(q.p); else { const b = boite(q.p); dernier = { h: q.h < 2.2 ? 12 : q.h, y0: q.y0 < -900 ? relief.solAt(q.p[0], q.p[1]) : q.y0, p: q.p, trous: [], b, matiere: undefined, monument: null }; place(dernier); gBat.mets(dernier, ...b); }
    monte(q.p, dernier.y0 - 6, dernier.y0 + dernier.h, immeubles.length - 1);
  }
  // statues et fontaines : on ne passe pas au travers ; les monuments sont en pierre
  const monuments = []; try { const r = await fetch(base + 'ville/monuments/emprises.json'); if (r.ok) for (const e of await r.json()) { if (e.genre === 'pont') continue; const p = Float32Array.from(e.polygone.flat()), b = boite(p); if (e.genre === 'objet') { if (!e.collision || e.hauteur > 12) continue; const o = { h: e.hauteur, y0: e.y0, p, trous: [], b, matiere: 'pierre', monument: e.cle }, r = place(o); gBat.mets(o, ...b); monte(p, e.y0 - 2, e.y0 + e.hauteur, r); } else { monuments.push({ p, b, cle: e.cle }); const x = (b[0] + b[2]) / 2, z = (b[1] + b[3]) / 2; for (const o of gBat.a(x, z)) if (!o.monument && dansAnneau(p, (o.b[0] + o.b[2]) / 2, (o.b[1] + o.b[3]) / 2)) o.monument = e.cle; } } } catch (e) { console.warn('[jeu] monuments :', e.message); }
  const perrons = new Grille(); try { const r = await fetch(base + 'ville/monuments/perrons.json'); if (r.ok) for (const e of await r.json()) for (const p of e.polys) { const b = boite(p.flat()), q = [b[0] - 0.5, b[1] - 0.5, b[2] + 0.5, b[3] + 0.5]; perrons.mets(q, ...q); } } catch (e) { console.warn('[jeu] perrons :', e.message); }
  // ---------- surfaces ----------
  const eau = C.eau.map((r) => r.map(metres)), gEau = new Grille();
  // l'eau est repérée sur une grille de 2 m, plus rapide qu'un test de polygone
  const m = relief.meta, YEAU = m.eau ?? -6;
  const surEau = (x, z) => relief.solAt(x, z) < YEAU + 0.45;
  /* lacs et étangs, à leur propre altitude (celui de la Tête d'Or est à -3,28) ; les petits bassins de places ne comptent pas */
  const lacs = new Grille(); if (ville) try { const r = await fetch(base + 'ville/relief/eaux.json'); if (r.ok) for (const e of await r.json()) { if (/^(saone|rhone|port)$/.test(e.genre)) continue; const p = Float32Array.from(e.contour.flat()), b = boite(p); let s = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1]; if (e.genre !== 'lac' && Math.abs(s) / 2 < (/^Étang/.test(e.nom || '') ? 2500 : 4000)) continue; lacs.mets({ p, b, y: e.y, trous: (e.trous || []).map((t) => Float32Array.from(t.flat())) }, ...b); } } catch (e) { console.warn('[jeu] lacs :', e.message); }
  const lac = (x, z) => { for (const l of lacs.a(x, z)) if (x > l.b[0] && x < l.b[2] && z > l.b[1] && z < l.b[3] && dansAnneau(l.p, x, z) && !l.trous.some((t) => dansAnneau(t, x, z))) return l.y; return null; };
  const places = C.places.map(([n, r]) => { const p = metres(r), b = boite(p); return { nom: n, p, b, aire: (b[2] - b[0]) * (b[3] - b[1]) }; }), gPla = new Grille();
  for (const p of places) gPla.mets(p, ...p.b);
  const gVert = new Grille(); for (const r of C.vert || []) { const l = r.map(metres), b = boite(l[0]); gVert.mets({ p: l[0], trous: l.slice(1), b }, ...b); }
  const devantures = new Map(); for (const c of C.commerces) if (c[6]) { const k = Math.floor(c[2] / 8) * 65536 + Math.floor(c[3] / 8); let l = devantures.get(k); if (!l) devantures.set(k, (l = [])); l.push(c); }
  const arrs = ville ? C.arr.map(([n, r]) => { const p = metres(r), b = boite(p); return { nom: n.replace(/^Lyon\s+/, '').replace(/\s*[Aa]rrondissement$/, ''), p, b }; }) : null;
  const marches = new Segments(12, -1300, -2200); for (const m of C.marches || []) for (let i = 1; i + 3 < m.length; i += 2) marches.ajoute(m[i] / 10, m[i + 1] / 10, m[i + 2] / 10, m[i + 3] / 10, m[0] / 10);
  // arrondissement déduit du quartier (la carte n'a pas tous les contours)
  const ARR = { "2e": ['Ainay', 'Bellecour', 'Cordeliers', 'Jacobins', 'Les Célestins', 'Saint-Nizier', 'Perrache'], '1er': ['Terreaux', 'Pentes de la Croix-Rousse', 'Bas des Pentes', 'Saint-Vincent', 'Gros Caillou', 'Clos-Jouve'], '4e': ['La Croix-Rousse', 'Plateau de la Croix-Rousse', 'Serin'], '5e': ['Vieux Lyon', 'Fourvière', 'Saint-Just', 'Saint-Irénée', 'Saint-Paul', 'Saint-Jean', 'Saint-Georges', 'Quarantaine', 'La Feuillée'], '9e': ['Pierre-Scize'], '3e': ['Préfecture', 'Voltaire'], '6e': ['Brotteaux', 'Parc de la Tête d\'Or'], '7e': ['La Guillotière', 'Chevreul'] }, deArr = new Map(); for (const a in ARR) for (const q of ARR[a]) deArr.set(q, a);

  W = {
    ville, secteurs: null, relief, meta: m, YEAU, marche: relief.marche || (() => 0), hAt: relief.hAt, solAt: relief.solAt, pontAt: relief.pontAt, zone: Z, minX: Z.x0, maxX: Z.x1, minZ: Z.z0, maxZ: Z.z1,
    reseau, secours, gps: new Gps(reseau), _gp: undefined,
    /** itinéraire de point à point : W.itineraire('pied' | 'voiture').cherche(x0, z0, x1, z1) -> [x, z, …] ou null */
    itineraire(mode = 'pied') { const k = (W._it ||= {}); if (!k[mode]) { let R = reseau; if (mode === 'pied' && reseau.pietons) R = W.gpsPied.R; k[mode] = new Itineraire(R, mode); } return k[mode]; },
    /** GPS à pied : trottoirs et escaliers quand ils sont connus (fabriqué à la première demande) */
    get gpsPied() { if (W._gp === undefined) W._gp = reseau.pietons ? new Gps(Reseau.dePietons(reseau.pietons)) : null; return W._gp; }, murs, immeubles, gBat, places, gPla, carte: C, eau, surEau, nodes: reseau.nodes, edges: reseau.edges, paquet: pk, obstacles: new Segments(8, -1300, -2200), poteaux: [],
    dedans: ville ? (x, z, marge = 0) => { const S = W.secteurs; return S.dedans(x, z) && (marge <= 0 || (S.dedans(x - marge, z) && S.dedans(x + marge, z) && S.dedans(x, z - marge) && S.dedans(x, z + marge))); } : (x, z, marge = 0) => x > ZONE.x0 + marge && x < ZONE.x1 - marge && z > ZONE.z0 + marge && z < ZONE.z1 - marge,
    /** hauteur de roulement, à partir d'une hauteur connue (sous un pont : le quai) */
    h(x, z, y) {
      const S = W.salle; if (S && (S.dans(x, z, y) || (y !== undefined && Math.abs(y - S.repere.y) < 9 && Math.abs(relief.solAt(x, z) - y) > 9))) return S.h(x, z, y); /* juste derrière la porte d'une pièce : son niveau, pas celui de la rue */ const D = y !== undefined && W.modules?.sol?.hauteur ? W.modules.sol : null;
      if (D) {
        const q = solDessine(D, x, z, y), c = rampeCulee(x, z, y); if (c !== null) return q !== null && Math.abs(q - c) < 0.25 ? q : c; /* au bout d'un pont, la pente qui joint le tablier à la rive passe avant un dessin creusé ou décalé */ if (q !== null && q > y - 0.35 && q < y + 0.35) { if (q < relief.solAt(x, z) + 0.45) return q; /* presque toujours */ return plat(x, z, y) ?? q; }
        /* une marche ou un trou dans le dessin : sur une chaussée, le relief lissé (rampes) décide, aucune rue n'est barrée ; ailleurs, le dessin a raison */
        if (q !== null) { if (surChaussee(x, z)) { const r = sousRelief(x, z, y); if (Math.abs(r - y) < 0.35) return r; } if (q < y - 0.45) return fente(x, z, y, D) ?? (q < y - 3 ? bouche(x, z, y) : null) ?? q; return plat(x, z, y) ?? q; }
      }
      if (W.souterrains && y !== undefined) { const q = W.souterrains.sol(x, z, y); if (q !== null) return q; }
      return sousRelief(x, z, y);
    },
    /** tunnels et trémies (souterrains.js) ; null tant que le sol dessiné ne les ouvre pas */ souterrains: null,
    casesRampes: new Map(), rampes: [], murY, murB, modules: null, marches, noeudY: new Map(),
    // ---------- réservé à secteurs.js : ce qui arrive et repart avec un secteur
    /** niveau de l'eau ici, ou null : les deux fleuves (surEau, YEAU), puis les lacs */ lac, niveauEau: (x, z) => (surEau(x, z) ? YEAU : lac(x, z)), /** marches des monuments : boîtes des perrons */ perrons, monteMurs: monte, /** muret, garde-corps : un segment bas, rattaché à aucun immeuble ; rend de quoi le libérer */ monteMuret(x0, z0, x1, z1, bas, haut) { const id = murs.ajoute(x0, z0, x1, z1, haut - bas), ids = [id]; agrandis(id); murY[id * 2] = bas; murY[id * 2 + 1] = haut; murB[id] = -1; murs.abaisse(id); return ids; }, placeImmeuble: place, oteImmeuble(r) { immeubles[r] = null; vides.push(r); }, monumentDe(b, p) { const x = (b[0] + b[2]) / 2, z = (b[1] + b[3]) / 2; void p; for (const m of monuments) if (x > m.b[0] && x < m.b[2] && z > m.b[1] && z < m.b[3] && dansAnneau(m.p, x, z)) return m.cle; return null; },
    ajouteCommerces(l, q) { for (const c of l) if (!vraies.has(q.k)) { C.commerces.push(c); q.com.push(c); } }, oteCommerces(q) { if (q.com.length) { const s = new Set(q.com); C.commerces = C.commerces.filter((c) => !s.has(c)); q.com.length = 0; } },
    raccordeTroncon(e) { return raccordeTroncon(W, e); }, lisseTroncon(e) { return lisseTroncon(W, e); }, oteRampes(l) { for (const r of l) for (const k of r.cases) { const a = W.casesRampes.get(k); if (!a) continue; const i = a.indexOf(r); if (i >= 0) a.splice(i, 1); if (!a.length) W.casesRampes.delete(k); } },
    vertA(x, z) { for (const o of gVert.a(x, z)) if (x > o.b[0] && x < o.b[2] && z > o.b[1] && z < o.b[3] && dansAnneau(o.p, x, z) && !o.trous.some((t) => dansAnneau(t, x, z))) return true; return false; },
    /** vraie devanture à moins de 3 m ? -> commerce [catégorie, nom, x, z, adresse, terrasse] ou null */
    devantureA(x, z, r = 3) { const i = Math.floor(x / 8), j = Math.floor(z / 8); let b = null, m = r; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const c of devantures.get((i + u) * 65536 + j + v) || []) { const d = Math.hypot(c[2] - x, c[3] - z); if (d < m) { m = d; b = c; } } return b; },
    /** hauteur d'une rue : sur le pont si le tronçon en est un */
    hRue(e, x, z) { return e.b ? W.hAt(x, z) : W.h(x, z); },
    batimentA(x, z) { for (const o of gBat.a(x, z)) if (x > o.b[0] && x < o.b[2] && z > o.b[1] && z < o.b[3] && dansAnneau(o.p, x, z) && !o.trous.some((t) => dansAnneau(t, x, z))) return o; return null; },
    /** { rue, quartier, arrondissement } */
    lieu(x, z) {
      const q = reseau.proche(x, z, 34, (e) => !!e.name); let rue = q && q.d < q.e.width / 2 + 3 ? q.e.name : '';
      let pl = null; for (const p of gPla.a(x, z)) if ((!pl || p.aire > pl.aire) && dansAnneau(p.p, x, z)) pl = p;
      if (pl && (!rue || (q.d > 2.5 && pl.aire > 2500))) rue = pl.nom;
      if (!rue && q) rue = q.e.name;
      const quartier = W.quartier(x, z); return { rue, quartier, arr: W.arrondissement(x, z, quartier) };
    },
    quartier(x, z) { let bd = 1e18, b = ''; for (const [n, a, c] of C.quartiers) { const d = (a - x) ** 2 + (c - z) ** 2; if (d < bd) { bd = d; b = n; } } return b; },
    arrondissement(x, z, q) { if (arrs) { for (const a of arrs) if (x > a.b[0] && x < a.b[2] && z > a.b[1] && z < a.b[3] && dansAnneau(a.p, x, z)) return a.nom + ' arrondissement'; return ''; } const a = deArr.get(q ?? W.quartier(x, z)); return a ? a + ' arrondissement' : ''; },
    /** sur un escalier ? */
    surMarches(x, z) { let r = false; const S = marches.s; marches.autour(x, z, 1.5, (id) => { const ax = S[id * 4], az = S[id * 4 + 1], ex = S[id * 4 + 2] - ax, ez = S[id * 4 + 3] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); if (Math.hypot(x - ax - ex * t, z - az - ez * t) < marches.meta[id] / 2 + 0.3) r = true; }); return r; },
    /** vue dégagée entre deux points (en plan) */
    voit(x0, z0, x1, z1) { const S = W.salle; return (S && S.dans(x0, z0) && S.dans(x1, z1) ? S.murs : murs).rayon(x0, z0, x1, z1) > 0.999; },
    /** pièce où se trouve le joueur, posée par l'équipe BOUTIQUES : { cle, dans(x, z, y), h(x, z, y), murs, rayon(o, d, portee), plafond } ou null */
    salle: null,
    /** point de chaussée praticable le plus proche */
    surRue(x, z, rayon = 200, tmax = 6) { const q = reseau.proche(x, z, rayon, (e) => e.t <= tmax && e.len > 8 && !e.b) || reseau.proche(x, z, rayon * 3, (e) => e.t <= 7); return q; },
  };
  /** fente étroite entre un tablier de pont et la rive (le relief est au pas de 2 m) : on passe dessus au lieu d'y tomber */
  /** un trou s'ouvre sous nos pieds dans le sol dessiné : sur un pont, le tablier du relief tient ; en travers d'une rue, une fente de moins de cinq mètres (bout d'un tablier, raccord de deux tuiles) se franchit à plat. null : c'est un vrai vide */
  const fente = (x, z, y, S) => {
    const p = relief.pontAt(x, z); if (p !== null && Math.abs(p - y) < 0.7) return p; if (!rueLa(x, z)) return null;
    for (const [a, b] of AUTOUR) { const h = S.hauteur(x + a, z + b, y), i = S.hauteur(x - a, z - b, y); if (h !== null && i !== null && Math.abs(h - y) < 0.7 && Math.abs(i - y) < 0.7) return (h + i) / 2; } return null;
  }, rueLa = (x, z) => { const q = reseau.proche(x, z, 9, (e) => e.t <= 7); return !!q && q.d < q.e.width / 2 + 2; }, surChaussee = (x, z) => { const q = reseau.proche(x, z, 9, (e) => e.t <= 6); return !!q && q.d < q.e.width / 2 + 0.6; };
  /** le sol dessiné monte sur un pont que la rue ne prend pas (tablier du chemin de fer posé en travers) : la voiture reste à l'étage de la rue, celui du relief. null : rien d'anormal */
  const plat = (x, z, y) => { const r = relief.solAt(x, z); if (Math.abs(r - y) > 0.8 || relief.pontAt(x, z) !== null) return null; const q = reseau.proche(x, z, 9, (e) => e.t <= 6); return q && !q.e.b && !q.e.tunnel && q.d < q.e.width / 2 + 0.6 ? r : null; },
    /** le sol dessiné s'ouvre sur un souterrain bien plus bas, sans rampe pour y descendre : la rue passe par-dessus */
    bouche = (x, z, y) => { const r = relief.solAt(x, z); if (Math.abs(r - y) > 0.6 || W.souterrains?.sol(x, z, y) != null) return null; const st = reseau.sousTerre; reseau.sousTerre = true; const q = reseau.proche(x, z, 9, (e) => e.t <= 6); reseau.sousTerre = st; return q && q.d < q.e.width / 2 + 0.6 ? r : null; };
  /** relief publié, rampes des rues comprises : là où le sol dessiné n'est pas chargé, et quand il a un défaut en travers d'une rue */
  const sousRelief = (x, z, y) => {
      let r0 = y; if (y === undefined) { r0 = relief.solAt(x, z); r0 = r0 < YEAU + 0.45 ? Infinity : r0 - 0.3; } const h = relief.hAt(x, z, r0 + 0.9), k = /* sans hauteur connue : le sol, ou le pont au-dessus de l'eau */ W.casesRampes.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8)); if (y !== undefined && h < y - 0.45) { const q = joint(x, z, y); if (q !== null) return q; }
      if (!k) return h; let bon = h, bt = 99; for (const r of k) { if (r.t >= bt) continue; const u = (x - r.x) * r.dx + (z - r.z) * r.dz, v = Math.abs((x - r.x) * -r.dz + (z - r.z) * r.dx); if (u >= 0 && u <= r.L && v <= r.l) { const q = r.h0 + (r.h1 - r.h0) * (u / r.L); const d = y === undefined ? 0 : Math.abs(q - y); if (y === undefined || (d < 2.4 && d <= Math.abs(h - y) + 0.3)) { bon = q; bt = r.t; } /* jamais une rampe qui passe loin dessous quand le sol est là */ } } return bon; /* là où deux rampes se croisent, la rue la plus grande l'emporte */
  };
  const rampeCulee = (x, z, y) => {
    const k = W.casesRampes.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8)); if (!k) return null; let b = null, bd = 0.7;
    for (let i = 0; i < k.length; i++) { const r = k[i]; if (!r.culee) continue; const u = (x - r.x) * r.dx + (z - r.z) * r.dz; if (u < 0 || u > r.L || Math.abs((x - r.x) * -r.dz + (z - r.z) * r.dx) > r.l) continue; const h = r.h0 + (r.h1 - r.h0) * (u / r.L), d = Math.abs(h - y); if (d < bd) { bd = d; b = h; } } return b;
  };
  const joint = (x, z, y) => { for (const [a, b] of AUTOUR) { const p = relief.pontAt(x + a, z + b); if (p === null || Math.abs(p - y) > 0.6) continue; const q = relief.hAt(x - a, z - b, y + 0.9); if (Math.abs(q - y) < 0.6) return (p + q) / 2; } return null; };
  W.rayon = creerRayon(W); if (ville) W.secteurs = new Secteurs(W, { base, flux, index }); else { for (const e of W.edges) raccordeTroncon(W, e); for (const e of W.edges) lisseTroncon(W, e); } return W;
}

const AUTOUR_TROU = [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]];
/** sol dessiné (équipe RUES), au millimètre ; null là où il n'est pas chargé. Deux secours : passé sous une marche (une surface entre 0,5 et 1,9 m au-dessus des pieds : personne ne tient là), on remonte dessus ; dans un trou du maillage, on lit juste à côté */
function solDessine(S, x, z, y) {
  const q = S.hauteur(x, z, y); if (q !== null && q !== undefined && q > y - 0.35) return q; const haut = S.hauteur(x, z, y + 1.35); if (haut !== null && haut !== undefined && haut > y + 0.5) return haut; if (q !== null && q !== undefined) return q; if ((S.hauteur(x, z, 1e7) ?? null) !== null) return null; /* pas un trou : une surface plus haute (mur, tablier). Le relief dira laquelle */
  let b = null; for (const [a, c] of AUTOUR_TROU) { const h = S.hauteur(x + a, z + c, y); if (h !== null && h !== undefined && (b === null || Math.abs(h - y) < Math.abs(b - y))) b = h; if (b !== null && Math.abs(b - y) < 0.3) break; } return b !== null && Math.abs(b - y) < 1.2 ? b : null;
}
/** hauteur du nœud commun à un pont et à la rive (culée), ou undefined ; calculée une fois */
function culee(W, k) {
  const n = W.nodes[k], R = W.relief, t = [0, 0, 0, 0]; if (!n.tous.some((o) => o.e.b)) return undefined; if (W.noeudY.has(k)) return W.noeudY.get(k); let yb = null, db = 0, yl = null, dl = 0;
  for (const o of n.tous) for (let s = 0; s < Math.min(16, o.e.len); s += 1) { pointSur(o.e.pts, o.e.cum, o.dir > 0 ? s : o.e.len - s, t); if (o.e.b) { const q = R.pontAt(t[0], t[1]); if (q !== null && (yb === null || s < db)) { yb = q; db = s; break; } } else { const q = R.solAt(t[0], t[1]); if (q > W.YEAU + 1.5 && Math.abs(R.solAt(t[0] + 2, t[1]) - q) < 0.25 && Math.abs(R.solAt(t[0], t[1] + 2) - q) < 0.25 && (yl === null || s < dl)) { yl = q; dl = s; break; } } }
  const y = yb === null && yl === null ? undefined : yb === null ? yl : yl === null || Math.abs(yb - yl) > 5 ? yb : db + dl < 0.5 ? yb : (yb * (dl + 0.2) + yl * (db + 0.2)) / (db + dl + 0.4); W.noeudY.set(k, y); return y;
}
/** Un ressaut du relief en travers d'une rue (raccord d'un pont, mur mal lu) devient une rampe : aucune rue n'est barrée. Rend les rampes posées. */
function raccordeTroncon(W, e) {
  const t = [0, 0, 0, 0], R = W.relief, out = []; if (e.t > 7 || e.len < 1 || e.tunnel) return out;
  const ya = culee(W, e.a), yb = culee(W, e.b2), n = Math.max(1, Math.ceil(e.len)); pointSur(e.pts, e.cum, 0, t); let y = ya ?? (e.b ? R.hAt(t[0], t[1]) : W.h(t[0], t[1])); const P = [[t[0], t[1], y]];
  for (let i = 1; i <= n; i++) { pointSur(e.pts, e.cum, (e.len * i) / n, t); let q = R.hAt(t[0], t[1], e.b ? Infinity : y + 0.9); if (i === n && yb !== undefined) q = yb; P.push([t[0], t[1], q]); if (Math.abs(q - y) < 1.2) y = q; }
  e.prof = null;
  for (let i = 1; i <= n; i++) {
    const bout = (i === 1 && ya !== undefined) || (i === n && yb !== undefined); if (Math.abs(P[i][2] - P[i - 1][2]) < (bout ? 0.07 : 0.24)) continue; let a = Math.max(0, i - 2), b = i; if (i < 2) a = 0;
    const bon = () => Math.abs(P[b][2] - P[a][2]) <= 0.16 * (b - a) + 0.1 && (b === n || Math.abs(P[b + 1][2] - P[b][2]) < 0.3); while (b < n && b - a < 40 && !bon()) b++;
    while (a > 0 && Math.abs(P[b][2] - P[a][2]) > 0.18 * (b - a) && b - a < 40) a--; const L = Math.hypot(P[b][0] - P[a][0], P[b][1] - P[a][1]); if (L < 0.5) { i = b; continue; }
    poseRampe(W, e, P, a, b, 6, e.t, out, (a <= 1 && ya !== undefined) || (b >= n - 1 && yb !== undefined)); i = b;
  }
  return out;
}
/** pente régulière entre les points a et b d'un profil de rue, un morceau tous les `pas` points pour suivre les courbes ; rang : la plus petite valeur l'emporte aux croisements */
function poseRampe(W, e, P, a, b, pas, rang, out, culee = false) {
  for (let q = a; q < b; q += pas) {
    const c = Math.min(b, q + pas), A = P[q], B = P[c], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1e-3, k = (v) => P[a][2] + ((P[b][2] - P[a][2]) * (v - a)) / (b - a), dx = (B[0] - A[0]) / l, dz = (B[1] - A[1]) / l;
    const r = { x: A[0] - dx * 0.3, z: A[1] - dz * 0.3, dx, dz, L: l + 0.6, l: e.width / 2 + 1, h0: k(q), h1: k(c), rue: e.name, t: rang, saut: P[b][2] - P[a][2], cases: null, culee }; out.push(r); if (!W.ville) W.rampes.push(r); const vus = new Set();
    for (let u = 0; u <= r.L + 2; u += 2) for (let v = -r.l; v <= r.l + 1; v += 2) vus.add(Math.floor((r.x + dx * Math.min(u, r.L) - dz * Math.min(v, r.l)) / 8) * 4096 + Math.floor((r.z + dz * Math.min(u, r.L) + dx * Math.min(v, r.l)) / 8));
    r.cases = [...vus]; for (const q2 of vus) { let o = W.casesRampes.get(q2); if (!o) W.casesRampes.set(q2, (o = [])); o.push(r); }
  }
}
/** Second passage, une fois toutes les rampes posées (celles des rues voisines comprises) : les ressauts qui restent, vus dans les deux sens, deviennent des pentes de 16 % au plus. */
export function lisseTroncon(W, e) {
  const t = [0, 0, 0, 0], out = []; if (e.t > 7 || e.len < 3 || e.tunnel) return out; const n = Math.max(2, Math.ceil(e.len / 0.5)), pas = e.len / n;
  const profil = (sens) => { const P = new Array(n + 1); let y; for (let k = 0; k <= n; k++) { const i = sens > 0 ? k : n - k; pointSur(e.pts, e.cum, pas * i, t); if (!k) { const p = W.relief.pontAt(t[0], t[1]); y = p !== null ? p : W.h(t[0], t[1]); } else y = W.h(t[0], t[1], y); P[i] = [t[0], t[1], y]; } return P; };
  const A = profil(1), B = profil(-1);
  for (let i = 1; i <= n; i++) {
    const d = A[i][2] - A[i - 1][2]; if (Math.abs(d) < 0.27) continue; let vu = false; for (let k = Math.max(1, i - 3); k <= Math.min(n, i + 3); k++) if (Math.abs(B[k][2] - B[k - 1][2]) > 0.2 && Math.sign(B[k][2] - B[k - 1][2]) === Math.sign(d)) vu = true; if (!vu) continue;
    let a = i - 1, b = i; const bon = () => Math.abs(A[b][2] - A[a][2]) <= 0.16 * (b - a) * pas + 0.05 && b - a >= 6; while (!bon() && (a > 0 || b < n) && b - a < 90) { if (a > 0) a--; if (b < n) b++; } poseRampe(W, e, A, a, b, 12, e.t - 0.5, out); i = b;
  } return out;
}
