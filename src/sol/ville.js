// Sol de toute la ville, secteur par secteur : public/ville/sol/t_I_J.pk (tools/sol/tuiles.py). Tout se charge autour du joueur et se libère derrière lui.
import * as THREE from 'three';
import { chargePaquet, oublie } from '../core/paquet.js';
import { TX0, TZ0, TUILE, COTE_SECTEUR as CS } from '../core/const.js';
import { decode, deplie, hauteurTuile, teintes } from './decode_v2.js';
import { materiauxSol, TEINTE } from './materiaux.js';
import { creerMatiereSol } from './matiere.js';
import { creerLoin } from './loin.js';
import { Lot } from './lots.js';
import { creerTunnels } from './tunnels.js';
const PORTEE = { haute: [105, 430], moyenne: [75, 300], legere: [45, 190] };   // rayon du niveau fin, rayon du niveau moyen (m)
export async function creerVille(ctx) {
  const { scene, niveau } = ctx, base = (ctx.base || '') + 'ville/sol/', [R0, R1] = PORTEE[niveau] || PORTEE.haute, flux = ctx.flux || null, a = (I, J) => (ctx.index ? ctx.index.a('sol/t', I, J) : true);
  // ---------- un ouvrier pour tout ce qui est long (sur place s'il n'y en a pas, ou s'il ne sait pas faire) ----------
  const NM = ['quai', 'moellon', 'bordure', 'beton', 'fonte', 'pierre_doree', 'bois', 'metal'], regle = { indices: Object.fromEntries(NM.map((n) => [n, Math.max(0, ctx.mat.indice(n))])), teintes: { bordure: TEINTE.bordure } }; let ouvrier = null, nq = 0; const att = new Map();
  try {
    ouvrier = ctx.ouvrier ? ctx.ouvrier('src/sol/ouvrier_v2.js') : new Worker('/__w/src/sol/ouvrier_v2.js', { type: 'module' });
    ouvrier.onmessage = (e) => { const { n, o, erreur } = e.data, p = att.get(n); att.delete(n); erreur ? p?.secours() : p?.ok(o); };
    ouvrier.onerror = (e) => { console.warn('[sol] ouvrier indisponible, décodage sur place', e.message || ''); ouvrier = null; for (const p of att.values()) p.secours(); att.clear(); }; ouvrier.postMessage({ regle });
  } catch { ouvrier = null; }
  const ordre = (m, ici) => (ouvrier ? new Promise((ok, ko) => { const n = ++nq; att.set(n, { ok, secours: () => Promise.resolve().then(ici).then(ok, ko) }); ouvrier.postMessage({ ...m, n }); }) : Promise.resolve().then(ici)), lit = (d, brut, i, j, pal, pres) => ordre({ brut, d, i, j, pal, pres }, async () => decode(d, await deplie(brut), i, j, pal, regle.indices, regle.teintes, pres));
  const racine = new THREE.Group(); racine.name = 'sol'; scene.add(racine); const mats = materiauxSol(ctx), [sol, lointain] = await Promise.all([creerMatiereSol(ctx), creerLoin(ctx, racine, ordre)]), tuiles = new Map(), tunnels = creerTunnels(ctx, tuiles, TX0, TZ0, TUILE), mMur = tunnels.perce(ctx.mat.multi(false), true); tunnels.perce(sol.materiau); for (const n of ['grille', 'peinture', 'decalque']) tunnels.perce(mats.de(n)); lointain.perce?.(tunnels.perce);
  const S = new Map(), file = []; let occupe = 0, cx = 1e9, cz = 1e9;
  // ---------- bassins et fontaines du secteur (fleuves et lac : loin.js) ----------
  let matEau = null; const poseEau = async (s) => { const l = (s.meta.eau || []).filter((e) => e.type === 'bassin').map((e) => ({ contour: e.contour, trous: e.trous, y: ctx.monde.solAt(e.contour[0][0], e.contour[0][1]) + 0.12 })); if (!l.length || ctx.eau === false) return; const { creerEau, geometrieEau } = await import('../rendu/eau.js'); if (s.mort) return; const g = geometrieEau(l, 0); let o; if (!matEau) { const e = creerEau(ctx, g, { type: 'rhone', courant: [0.02, 0.03] }); matEau = e.materiau; o = e.mesh; } else { o = new THREE.Mesh(g, matEau); o.receiveShadow = true; o.name = 'bassin'; scene.add(o); } o.matrixAutoUpdate = false; s.eaux.push(o); };
  // ---------- images de teinte et de creux ----------
  const poseTeinte = async (s, I, J) => { const a1 = (n) => { try { return s.pk.brut(n); } catch { return null; } }, m = { genre: 'teinte', t: s.pk.brut('teinte'), c: s.pk.brut('creux'), f: a1('feuilles') }, o = await ordre(m, () => teintes(m)); if (S.get(I + '_' + J) !== s) return; sol.poseCarte(I, J, o.rgba, o.f); s.teinte = true; };
  function secteur(I, J) {
    const k = I + '_' + J; let s = S.get(k); if (s) return s; s = { I, J, eaux: [], pk: null, meta: null, mort: false }; S.set(k, s); if (!a(I, J)) { s.pret = Promise.resolve(null); return s; }
    const url = `${base}t_${k}.pk`; s.url = url; s.pret = chargePaquet(url, flux, { x: TX0 + I * CS + 256, z: TZ0 + J * CS + 256, garde: false, priorite: flux && flux.x >= TX0 + I * CS && flux.x < TX0 + (I + 1) * CS && flux.z >= TZ0 + J * CS && flux.z < TZ0 + (J + 1) * CS ? 2 : 0 /* d'abord ce qui est sous les pieds du joueur */ }).then(async (pk) => { if (s.mort) return null; s.meta = await pk.json('meta'); s.pk = pk; if (s.mort) return null; poseEau(s).catch(() => {}); await Promise.all([poseTeinte(s, I, J), annexes(s)]); return s; }).catch((e) => { if (e.name !== 'AbortError') console.warn('[sol] secteur', k, e.message); return null; }); return s;
  }
  // ---------- ce que les autres équipes demandent : matière sous un point, murets et garde-corps ----------
  const MJ = { enrobe: 'asphalte', asphalte: 'asphalte', desactive: 'beton', beton: 'beton', dalles: 'dalle', pave: 'pave', mosaique: 'pave', pave_vieux: 'pave', gore: 'gore', gravier: 'gore', herbe: 'herbe', terre: 'terre', caoutchouc: 'terre', bois: 'bois', bordure: 'pierre', sous_bois: 'terre' };
  async function annexes(s) {
    const [m, u] = await Promise.all([s.pk.bin('matiere').catch(() => null), s.pk.bin('murets').catch(() => null)]); if (s.mort) return; if (m) { s.matiere = new Uint8Array(m); s.noms = s.meta.mats.map((n) => MJ[n] || 'asphalte'); s.noms[16] = 'eau'; s.noms[17] = 'pierre'; }
    if (!u || !s.meta.murets) return; const [n, y0] = s.meta.murets, q = new Uint16Array(u), x0 = TX0 + s.I * CS, z0 = TZ0 + s.J * CS, C = new Map();
    const range = function* () { for (let i = 0; i < n; i++) { const o = i * 6, e = [x0 + q[o] / 100, z0 + q[o + 1] / 100, x0 + q[o + 2] / 100, z0 + q[o + 3] / 100, y0 + q[o + 4] / 100, (q[o + 5] & 16383) / 100, q[o + 5] >> 14 ? 'garde-corps' : 'muret']; const a = Math.floor((Math.min(e[0], e[2]) - x0) / 16), b = Math.floor((Math.max(e[0], e[2]) - x0) / 16), c = Math.floor((Math.min(e[1], e[3]) - z0) / 16), d = Math.floor((Math.max(e[1], e[3]) - z0) / 16); for (let j = c; j <= d; j++) for (let l = a; l <= b; l++) { const k = j * 64 + l; let t = C.get(k); if (!t) C.set(k, (t = [])); t.push(e); } if ((i & 255) === 255) { yield; if (s.mort) return; } } s.murets = C; };
    if (flux?.tache) await flux.tache(range, { x: x0 + 256, z: z0 + 256, nom: 'murets' }); else for (const _ of range());
  }
  /** matière du sol sous un point : asphalte, pave, dalle, gore, herbe, terre, beton, bois, pierre, eau ; null si le secteur n'est pas chargé */
  function matiereA(x, z) { const I = Math.floor((x - TX0) / CS), J = Math.floor((z - TZ0) / CS), s = S.get(I + '_' + J); if (!s?.matiere) return null; const v = s.matiere[Math.floor(z - TZ0 - J * CS) * CS + Math.floor(x - TX0 - I * CS)]; return v === 255 ? null : s.noms[v] || null; }
  /** hauteur exacte du sol dessiné, au millimètre : trottoirs, bordures, marches une à une, bas des murs. y : hauteur actuelle (on ne monte pas plus de `pas` d'un coup, on peut descendre) ; sans y : la plus haute surface. null là où la tuile fine n'est pas chargée (plus de 100 m environ) : garder alors le relief */
  function hauteur(x, z, y = Infinity, pas = 0.55) { const i = Math.floor((x - TX0) / TUILE), j = Math.floor((z - TZ0) / TUILE), t = i === ci && j === cj && ct?.pied ? ct : tuiles.get(i + '_' + j); if (!t?.pied) return null; ci = i; cj = j; ct = t; const u = x - TX0 - i * TUILE, v = z - TZ0 - j * TUILE; if (t.piedT && y < 1e8) { const q = hauteurTuile(t.piedT, u, v, y + pas); if (q === q && q > y - 8 && tunnels.dansBouche(x, z, y)) return q; let h = hauteurTuile(t.pied, u, v, y + pas); if (t.tr) { const e = tunnels.devant(x, z, y); if (e !== null && !(h < e + 0.45)) h = e; } return h === h && !(q > h) ? h : q === q ? q : null; } const h = hauteurTuile(t.pied, u, v, y + pas); return h === h ? h : null; }
  let ci = 1e9, cj = 1e9, ct = null;
  /** murets, parapets et garde-corps à moins de r : [[x0, z0, x1, z1, altitude du dessus, épaisseur, genre], …] */
  function murets(x, z, r = 14) { const o = [], vus = new Set(); for (const s of S.values()) { if (!s.murets) continue; const x0 = TX0 + s.I * CS, z0 = TZ0 + s.J * CS; if (x + r < x0 || z + r < z0 || x - r > x0 + CS || z - r > z0 + CS) continue; for (let j = Math.floor((z - r - z0) / 16); j <= Math.floor((z + r - z0) / 16); j++) for (let l = Math.floor((x - r - x0) / 16); l <= Math.floor((x + r - x0) / 16); l++) { const t = l < 0 || l > 63 ? null : s.murets.get(j * 64 + l); if (t) for (const e of t) if (!vus.has(e)) { vus.add(e); const ex = e[2] - e[0], ez = e[3] - e[1], u = Math.max(0, Math.min(1, ((x - e[0]) * ex + (z - e[1]) * ez) / (ex * ex + ez * ez || 1))); if (Math.hypot(x - e[0] - ex * u, z - e[1] - ez * u) <= r) o.push(e); } } } return o; }
  const oublieSecteur = (k) => { const s = S.get(k); if (!s) return; s.mort = true; S.delete(k); if (s.url && !s.pk) flux?.annule?.(s.url); for (const o of s.eaux) { o.removeFromParent(); o.geometry.dispose(); } if (s.teinte) sol.poseCarte(s.I, s.J, null); s.pk = null; };
  // ---------- tuiles ----------
  const ATT = { position: [3, false], normal: [4, true], uv: [2, false], color: [3, true], aMat: [1, false], aSol: [4, false], aTeinte: [4, true] };
  const geo = (g) => { const b = new THREE.BufferGeometry(); for (const k in ATT) if (g[k]) b.setAttribute(k, new THREE.BufferAttribute(g[k], k === 'normal' ? g[k].length / (g.position.length / 3) : ATT[k][0], ATT[k][1])); b.setIndex(new THREE.BufferAttribute(g.index, 1)); const q = g.bornes; b.boundingBox = new THREE.Box3(new THREE.Vector3(q[0], q[1], q[2]), new THREE.Vector3(q[3], q[4], q[5])); b.boundingSphere = b.boundingBox.getBoundingSphere(new THREE.Sphere()); return b; };
  // un lot par matière pour toutes les tuiles : 7 appels de dessin au lieu d'un par tuile et par matière ; seules les tuiles proches projettent une ombre (murs, garde-corps)
  const lots = new Map(), TAILLE = { nappe: [150e3, 460e3], murs1: [150e3, 300e3], murs0: [90e3, 160e3], grille1: [12e3, 24e3], grille0: [24e3, 48e3], peinture: [100e3, 320e3] };
  function monte(g, x0, z0, niv) {
    const L = [], pres = niv === 0, pose = (cle, q, m, ombre, ordre = 0) => { let l = lots.get(cle); if (!l) { const [sommets, indices] = TAILLE[cle] || [40e3, 90e3]; lots.set(cle, (l = new Lot(racine, m, { nom: 'sol ' + cle, sommets, indices, ombre, ordre }))); } L.push([l, l.pose(geo(q), x0, 0, z0)]); };
    pose('nappe', g.nappe, sol.materiau, false); if (g.tunnel) pose('tunnel', g.tunnel, tunnels.materiau, false); if (g.murs) pose(pres ? 'murs1' : 'murs0', g.murs, mMur, pres); if (g.grille) pose(pres ? 'grille1' : 'grille0', g.grille, mats.de('grille'), pres); for (const [nom, q] of g.marques || []) pose(nom, q, mats.de(nom), false, nom === 'peinture' ? 2 : 1);
    return L;
  }
  const retire = (t) => { if (t?.objet) { for (const [l, q] of t.objet) l.retire(q); t.objet = null; t.pied = t.piedT = t.tr = null; } };
  async function charge(i, j, niv) {
    const k = i + '_' + j, I = Math.floor(i / 4), J = Math.floor(j / 4), s = secteur(I, J); await s.pret; const t = tuiles.get(k); if (!t || t.veut !== niv) return; let vrai = niv, d = s.meta?.t[k]?.[niv]; if (!d && niv === 0) { vrai = 1; d = s.meta?.t[k]?.[1]; }
    if (!d || !s.pk) { retire(t); t.a = niv; return; }
    const g = await lit(d, s.pk.brut(k + '_' + vrai), i, j, s.meta.pal, niv === 0); if (t.veut !== niv || tuiles.get(k) !== t) return; const o = monte(g, TX0 + i * TUILE, TZ0 + j * TUILE, niv); retire(t); t.objet = o; t.pied = g.pied || null; t.piedT = g.piedT || null; t.tr = d.tr || null; if (d.tr) tunnels.choisit(cx, cz); tunnels.range(k, g.murT?.l, TX0 + i * TUILE, TZ0 + j * TUILE); t.a = niv; lointain.masque(i, j, true);
  }
  async function vide() { if (occupe >= 2) return; occupe++; try { while (file.length) { const [i, j, n] = file.shift(); try { await charge(i, j, n); } catch (e) { console.warn('[sol] tuile', i, j, e.message); } if (!api.presse) await new Promise((r) => setTimeout(r, 0)); } } finally { occupe--; } }
  function choisit(x, z) {
    cx = x; cz = z; tunnels.choisit(x, z); flux?.place?.(x, z); lointain.choisit(x, z); const v = [], vus = new Set(), R = R1 + 40, i0 = Math.floor((x - R - TX0) / TUILE), i1 = Math.floor((x + R - TX0) / TUILE), j0 = Math.floor((z - R - TZ0) / TUILE), j1 = Math.floor((z + R - TZ0) / TUILE);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = Math.max(TX0 + i * TUILE - x, 0, x - TX0 - (i + 1) * TUILE), dz = Math.max(TZ0 + j * TUILE - z, 0, z - TZ0 - (j + 1) * TUILE), d = Math.hypot(dx, dz), k = i + '_' + j; let t = tuiles.get(k); const n = d < R0 + (t?.veut === 0 ? 20 : 0) ? 0 : d < R1 + (t ? 40 : 0) ? 1 : -1; if (n < 0) continue;
      vus.add(k); if (!t) { t = { veut: -1, a: -1, objet: null }; tuiles.set(k, t); } if (t.veut !== n) { t.veut = n; v.push([i, j, n, d]); }
    }
    for (const [k, t] of tuiles) if (!vus.has(k)) { retire(t); tuiles.delete(k); tunnels.range(k, null); const [i, j] = k.split('_').map(Number); lointain.masque(i, j, false); }
    for (let q = file.length - 1; q >= 0; q--) { const t = tuiles.get(file[q][0] + '_' + file[q][1]); if (!t || t.veut !== file[q][2]) file.splice(q, 1); }
    file.push(...v); file.sort((p, q) => p[3] - q[3]); for (const [k, s] of S) if (Math.max(Math.abs(TX0 + s.I * CS + 256 - x), Math.abs(TZ0 + s.J * CS + 256 - z)) > 256 + R1 + 90) oublieSecteur(k); vide(); vide();
  }
  const api = {
    racine, materiaux: mats, presse: false, version: 2, hauteur, tunnels, matiereA, murets, echelles: () => [],
    maj(dt, camera) { const p = camera.position; if (Math.hypot(p.x - cx, p.z - cz) > 12) choisit(p.x, p.z); mats.maj?.(dt, camera); tunnels.maj(dt, camera); },
    /** charge tout de suite ce qui entoure le point (départ du jeu, photos) */
    async pret(x, z) { api.presse = true; choisit(x, z); while (occupe || file.length || lointain.enCours()) { flux?.maj?.(0); await new Promise((r) => setTimeout(r, 4)); vide(); } api.presse = false; },
    async force(p) { await api.pret(p.x, p.z); }, ambiance(e) { mats.ambiance?.(e); }, /** feuilles mortes : 0 aucune, 1 automne */ saison(k) { sol.saison(k); },
    etat: () => ({ secteurs: S.size, tuiles: tuiles.size, file: file.length, lots: Object.fromEntries([...lots].map(([k, l]) => [k, l.n])) }),
    dispose() { for (const t of tuiles.values()) retire(t); for (const k of [...S.keys()]) oublieSecteur(k); for (const l of lots.values()) l.dispose(); scene.remove(racine); ouvrier?.terminate(); lointain.dispose(); sol.dispose(); tunnels.dispose(); mMur.dispose(); matEau?.dispose(); },
  };
  return api;
}
