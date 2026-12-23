// Sol de toute la ville, secteur par secteur : public/ville/sol/t_I_J.pk (tools/sol/tuiles.py). Tout se charge autour du joueur et se libère derrière lui.
import * as THREE from 'three';
import { chargePaquet, oublie } from '../core/paquet.js';
import { TX0, TZ0, TUILE, COTE_SECTEUR as CS } from '../core/const.js';
import { decode, deplie } from './decode_v2.js';
import { materiauxSol, TEINTE } from './materiaux.js';
import { creerMatiereSol } from './matiere.js';
import { creerLoin } from './loin.js';
const PORTEE = { haute: [105, 430], moyenne: [75, 300], legere: [45, 190] };   // rayon du niveau fin, rayon du niveau moyen (m)
export async function creerVille(ctx) {
  const { scene, niveau } = ctx, base = (ctx.base || '') + 'ville/sol/', [R0, R1] = PORTEE[niveau] || PORTEE.haute, flux = ctx.flux || null, a = (I, J) => (ctx.index ? ctx.index.a('sol/t', I, J) : true);
  const racine = new THREE.Group(); racine.name = 'sol'; scene.add(racine); const mats = materiauxSol(ctx), [sol, lointain] = await Promise.all([creerMatiereSol(ctx), creerLoin(ctx, racine)]), mMur = ctx.mat.multi(false);
  const S = new Map(), tuiles = new Map(), file = []; let occupe = 0, cx = 1e9, cz = 1e9;
  // ---------- bassins et fontaines du secteur (fleuves et lac : loin.js) ----------
  let matEau = null; const poseEau = async (s) => { const l = (s.meta.eau || []).filter((e) => e.type === 'bassin').map((e) => ({ contour: e.contour, trous: e.trous, y: ctx.monde.solAt(e.contour[0][0], e.contour[0][1]) + 0.12 })); if (!l.length || ctx.eau === false) return; const { creerEau, geometrieEau } = await import('../rendu/eau.js'); if (s.mort) return; const g = geometrieEau(l, 0); let o; if (!matEau) { const e = creerEau(ctx, g, { type: 'rhone', courant: [0.02, 0.03] }); matEau = e.materiau; o = e.mesh; } else { o = new THREE.Mesh(g, matEau); o.receiveShadow = true; o.name = 'bassin'; scene.add(o); } o.matrixAutoUpdate = false; s.eaux.push(o); };
  // ---------- images de teinte et de creux ----------
  const lisImage = async (b) => { const im = await createImageBitmap(new Blob([b], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(512, 512) : Object.assign(document.createElement('canvas'), { width: 512, height: 512 }), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); im.close?.(); return g.getImageData(0, 0, 512, 512).data; };
  const poseTeinte = async (s, I, J) => { const a1 = (n) => { try { return s.pk.brut(n); } catch { return null; } }, bf = a1('feuilles'), [t, c, f] = await Promise.all([lisImage(s.pk.brut('teinte')), lisImage(s.pk.brut('creux')), bf ? lisImage(bf) : null]); if (S.get(I + '_' + J) !== s) return; for (let i = 0; i < t.length; i += 4) t[i + 3] = c[i]; let F = null; if (f) { F = new Uint8Array(512 * 512); for (let i = 0; i < F.length; i++) F[i] = f[i * 4]; } sol.poseCarte(I, J, new Uint8Array(t.buffer), F); s.teinte = true; };
  function secteur(I, J) {
    const k = I + '_' + J; let s = S.get(k); if (s) return s; s = { I, J, eaux: [], pk: null, meta: null, mort: false }; S.set(k, s); if (!a(I, J)) { s.pret = Promise.resolve(null); return s; }
    const url = `${base}t_${k}.pk`; s.url = url; s.pret = chargePaquet(url, flux, { x: TX0 + I * CS + 256, z: TZ0 + J * CS + 256, garde: false }).then(async (pk) => { if (s.mort) return null; s.meta = await pk.json('meta'); s.pk = pk; if (s.mort) return null; poseEau(s).catch(() => {}); await Promise.all([poseTeinte(s, I, J), annexes(s)]); return s; }).catch((e) => { if (e.name !== 'AbortError') console.warn('[sol] secteur', k, e.message); return null; }); return s;
  }
  // ---------- ce que les autres équipes demandent : matière sous un point, murets et garde-corps ----------
  const MJ = { enrobe: 'asphalte', asphalte: 'asphalte', desactive: 'beton', beton: 'beton', dalles: 'dalle', pave: 'pave', mosaique: 'pave', pave_vieux: 'pave', gore: 'gore', gravier: 'gore', herbe: 'herbe', terre: 'terre', caoutchouc: 'terre', bois: 'bois', bordure: 'pierre', sous_bois: 'terre' };
  async function annexes(s) {
    const [m, u] = await Promise.all([s.pk.bin('matiere').catch(() => null), s.pk.bin('murets').catch(() => null)]); if (s.mort) return; if (m) { s.matiere = new Uint8Array(m); s.noms = s.meta.mats.map((n) => MJ[n] || 'asphalte'); s.noms[16] = 'eau'; s.noms[17] = 'pierre'; }
    if (!u || !s.meta.murets) return; const [n, y0] = s.meta.murets, q = new Uint16Array(u), x0 = TX0 + s.I * CS, z0 = TZ0 + s.J * CS, C = (s.murets = new Map());
    for (let i = 0; i < n; i++) { const o = i * 6, e = [x0 + q[o] / 100, z0 + q[o + 1] / 100, x0 + q[o + 2] / 100, z0 + q[o + 3] / 100, y0 + q[o + 4] / 100, (q[o + 5] & 16383) / 100, q[o + 5] >> 14 ? 'garde-corps' : 'muret']; const a = Math.floor((Math.min(e[0], e[2]) - x0) / 16), b = Math.floor((Math.max(e[0], e[2]) - x0) / 16), c = Math.floor((Math.min(e[1], e[3]) - z0) / 16), d = Math.floor((Math.max(e[1], e[3]) - z0) / 16); for (let j = c; j <= d; j++) for (let l = a; l <= b; l++) { const k = j * 64 + l; let t = C.get(k); if (!t) C.set(k, (t = [])); t.push(e); } }
  }
  /** matière du sol sous un point : asphalte, pave, dalle, gore, herbe, terre, beton, bois, pierre, eau ; null si le secteur n'est pas chargé */
  function matiereA(x, z) { const I = Math.floor((x - TX0) / CS), J = Math.floor((z - TZ0) / CS), s = S.get(I + '_' + J); if (!s?.matiere) return null; const v = s.matiere[Math.floor(z - TZ0 - J * CS) * CS + Math.floor(x - TX0 - I * CS)]; return v === 255 ? null : s.noms[v] || null; }
  /** murets, parapets et garde-corps à moins de r : [[x0, z0, x1, z1, altitude du dessus, épaisseur, genre], …] */
  function murets(x, z, r = 14) { const o = [], vus = new Set(); for (const s of S.values()) { if (!s.murets) continue; const x0 = TX0 + s.I * CS, z0 = TZ0 + s.J * CS; if (x + r < x0 || z + r < z0 || x - r > x0 + CS || z - r > z0 + CS) continue; for (let j = Math.floor((z - r - z0) / 16); j <= Math.floor((z + r - z0) / 16); j++) for (let l = Math.floor((x - r - x0) / 16); l <= Math.floor((x + r - x0) / 16); l++) { const t = l < 0 || l > 63 ? null : s.murets.get(j * 64 + l); if (t) for (const e of t) if (!vus.has(e)) { vus.add(e); const ex = e[2] - e[0], ez = e[3] - e[1], u = Math.max(0, Math.min(1, ((x - e[0]) * ex + (z - e[1]) * ez) / (ex * ex + ez * ez || 1))); if (Math.hypot(x - e[0] - ex * u, z - e[1] - ez * u) <= r) o.push(e); } } } return o; }
  const oublieSecteur = (k) => { const s = S.get(k); if (!s) return; s.mort = true; S.delete(k); if (s.url && !s.pk) flux?.annule?.(s.url); for (const o of s.eaux) { o.removeFromParent(); o.geometry.dispose(); } if (s.teinte) sol.poseCarte(s.I, s.J, null); s.pk = null; };
  // ---------- décodage dans un ouvrier (sur place s'il n'y en a pas) ----------
  const NM = ['quai', 'moellon', 'bordure', 'beton', 'fonte', 'pierre_doree', 'bois', 'metal'], regle = { indices: Object.fromEntries(NM.map((n) => [n, Math.max(0, ctx.mat.indice(n))])), teintes: { bordure: TEINTE.bordure } }; let ouvrier = null, nq = 0; const att = new Map();
  try {
    ouvrier = ctx.ouvrier ? ctx.ouvrier('src/sol/ouvrier_v2.js') : new Worker('/__w/src/sol/ouvrier_v2.js', { type: 'module' });
    ouvrier.onmessage = (e) => { const { n, o, erreur } = e.data, p = att.get(n); att.delete(n); erreur ? p?.ko(new Error(erreur)) : p?.ok(o); };
    ouvrier.onerror = (e) => { console.warn('[sol] ouvrier indisponible, décodage sur place', e.message || ''); ouvrier = null; for (const p of att.values()) p.secours(); att.clear(); }; ouvrier.postMessage({ regle });
  } catch { ouvrier = null; }
  const lit = (d, brut, i, j, pal) => { const ici = async () => decode(d, await deplie(brut), i, j, pal, regle.indices, regle.teintes); if (!ouvrier) return ici(); return new Promise((ok, ko) => { const n = ++nq; att.set(n, { ok, ko, secours: () => ici().then(ok, ko) }); ouvrier.postMessage({ n, brut, d, i, j, pal }); }); };
  // ---------- tuiles ----------
  const ATT = { position: [3, false], normal: [4, true], uv: [2, false], color: [3, true], aMat: [1, false], aSol: [4, false], aTeinte: [4, true] };
  const geo = (g) => { const b = new THREE.BufferGeometry(); for (const k in ATT) if (g[k]) b.setAttribute(k, new THREE.BufferAttribute(g[k], k === 'normal' ? g[k].length / (g.position.length / 3) : ATT[k][0], ATT[k][1])); b.setIndex(new THREE.BufferAttribute(g.index, 1)); const q = g.bornes; b.boundingBox = new THREE.Box3(new THREE.Vector3(q[0], q[1], q[2]), new THREE.Vector3(q[3], q[4], q[5])); b.boundingSphere = b.boundingBox.getBoundingSphere(new THREE.Sphere()); return b; };
  function monte(g, x0, z0, niv) {
    const G = new THREE.Group(); G.position.set(x0, 0, z0); const pose = (q, m, ombre, ordre = 0) => { const o = new THREE.Mesh(geo(q), m); o.receiveShadow = true; o.castShadow = ombre; o.renderOrder = ordre; G.add(o); };
    pose(g.nappe, sol.materiau, false); if (g.murs) pose(g.murs, mMur, niv === 0); if (g.grille) pose(g.grille, mats.de('grille'), niv === 0); for (const [nom, q] of g.marques || []) pose(q, mats.de(nom), false, nom === 'peinture' ? 2 : 1);
    G.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; }); G.updateMatrixWorld(true); return G;
  }
  const retire = (t) => { if (t?.objet) { racine.remove(t.objet); t.objet.traverse((o) => o.geometry?.dispose()); t.objet = null; } };
  async function charge(i, j, niv) {
    const k = i + '_' + j, I = Math.floor(i / 4), J = Math.floor(j / 4), s = secteur(I, J); await s.pret; const t = tuiles.get(k); if (!t || t.veut !== niv) return; let vrai = niv, d = s.meta?.t[k]?.[niv]; if (!d && niv === 0) { vrai = 1; d = s.meta?.t[k]?.[1]; }
    if (!d || !s.pk) { retire(t); t.a = niv; return; }
    const g = await lit(d, s.pk.brut(k + '_' + vrai), i, j, s.meta.pal); if (t.veut !== niv || tuiles.get(k) !== t) return; const o = monte(g, TX0 + i * TUILE, TZ0 + j * TUILE, niv); retire(t); t.objet = o; t.a = niv; racine.add(o); lointain.masque(i, j, true);
  }
  async function vide() { if (occupe >= 2) return; occupe++; try { while (file.length) { const [i, j, n] = file.shift(); try { await charge(i, j, n); } catch (e) { console.warn('[sol] tuile', i, j, e.message); } if (!api.presse) await new Promise((r) => setTimeout(r, 0)); } } finally { occupe--; } }
  function choisit(x, z) {
    cx = x; cz = z; flux?.place?.(x, z); lointain.choisit(x, z); const v = [], vus = new Set(), R = R1 + 40, i0 = Math.floor((x - R - TX0) / TUILE), i1 = Math.floor((x + R - TX0) / TUILE), j0 = Math.floor((z - R - TZ0) / TUILE), j1 = Math.floor((z + R - TZ0) / TUILE);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = Math.max(TX0 + i * TUILE - x, 0, x - TX0 - (i + 1) * TUILE), dz = Math.max(TZ0 + j * TUILE - z, 0, z - TZ0 - (j + 1) * TUILE), d = Math.hypot(dx, dz), k = i + '_' + j; let t = tuiles.get(k); const n = d < R0 + (t?.veut === 0 ? 20 : 0) ? 0 : d < R1 + (t ? 40 : 0) ? 1 : -1; if (n < 0) continue;
      vus.add(k); if (!t) { t = { veut: -1, a: -1, objet: null }; tuiles.set(k, t); } if (t.veut !== n) { t.veut = n; v.push([i, j, n, d]); }
    }
    for (const [k, t] of tuiles) if (!vus.has(k)) { retire(t); tuiles.delete(k); const [i, j] = k.split('_').map(Number); lointain.masque(i, j, false); }
    for (let q = file.length - 1; q >= 0; q--) { const t = tuiles.get(file[q][0] + '_' + file[q][1]); if (!t || t.veut !== file[q][2]) file.splice(q, 1); }
    file.push(...v); file.sort((p, q) => p[3] - q[3]); for (const [k, s] of S) if (Math.max(Math.abs(TX0 + s.I * CS + 256 - x), Math.abs(TZ0 + s.J * CS + 256 - z)) > 256 + R1 + 90) oublieSecteur(k); vide(); vide();
  }
  const api = {
    racine, materiaux: mats, presse: false, version: 2, matiereA, murets, echelles: () => [],
    maj(dt, camera) { const p = camera.position; if (Math.hypot(p.x - cx, p.z - cz) > 12) choisit(p.x, p.z); mats.maj?.(dt, camera); },
    /** charge tout de suite ce qui entoure le point (départ du jeu, photos) */
    async pret(x, z) { api.presse = true; choisit(x, z); while (occupe || file.length || lointain.enCours()) { flux?.maj?.(0); await new Promise((r) => setTimeout(r, 4)); vide(); } api.presse = false; },
    async force(p) { await api.pret(p.x, p.z); }, ambiance(e) { mats.ambiance?.(e); }, /** feuilles mortes : 0 aucune, 1 automne */ saison(k) { sol.saison(k); },
    etat: () => ({ secteurs: S.size, tuiles: tuiles.size, file: file.length }),
    dispose() { for (const t of tuiles.values()) retire(t); for (const k of [...S.keys()]) oublieSecteur(k); scene.remove(racine); ouvrier?.terminate(); lointain.dispose(); sol.dispose(); matEau?.dispose(); },
  };
  return api;
}
