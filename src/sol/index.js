// Sol de la ville : chaussées, trottoirs, places, quais, escaliers, marquages. Fichiers : public/ville/sol/s_I_J.pk (tools/sol/maillage.py).
import { neuf } from './bascule.js';
import * as THREE from 'three';
import { TX0, TZ0, TUILE, NTX, NTZ, SECT, NSX, NSZ } from '../core/const.js';
import { chargePaquet, oublie } from '../core/paquet.js';
import { NOMS, decode, deplie } from './decode.js';
import { materiauxSol } from './materiaux.js';
import { creerLointain } from './lointain.js';

const PORTEE = { haute: [105, 430], moyenne: [75, 300], legere: [45, 190] };   // rayon du niveau fin, rayon du niveau moyen (m)

export async function creer(ctx) {
  if (neuf(ctx)) return (await import('./ville.js')).creerVille(ctx);
  const { scene, niveau } = ctx, url = (ctx.base || '') + 'ville/sol/', [R0, R1] = PORTEE[niveau] || PORTEE.haute;
  const racine = new THREE.Group(); racine.name = 'sol'; scene.add(racine);
  const mats = materiauxSol(ctx), lointain = await creerLointain(ctx, mats, racine);
  // eau des fleuves et bassins : contours de tools/sol, matière de l'équipe lumière
  const eaux = []; if (ctx.eau !== false) try {
    const { creerEau } = await import('../rendu/eau.js'), L0 = await (await fetch(url + 'eau.json')).json(), N = await fetch(url + 'eaux.json').then((r) => (r.ok ? r.json() : null)).catch(() => null), L = N ? [...L0.filter((e) => e.type === 'bassin'), ...N] : L0;   // fleuves entiers (eaux.json), au-delà du centre
    for (const type of ['saone', 'rhone', 'lac', 'bassin']) { const l = L.filter((e) => e.type === type).map((e) => (e.y === 'sol' ? { ...e, y: ctx.monde.hAt(e.contour[0][0], e.contour[0][1]) + 0.1 } : e)); if (l.length) { const e = creerEau(ctx, l, type === 'bassin' || type === 'lac' ? { type: 'rhone', courant: [0.02, 0.03] } : { type }); if (!e.mesh.parent) scene.add(e.mesh); eaux.push(e); } }
  } catch (e) { console.warn('[sol] eau :', e.message); }
  const secteurs = new Map(), tuiles = new Map(), file = []; let occupe = false, cx = 1e9, cz = 1e9;
  const secteur = (I, J) => { const k = I + '_' + J; if (!secteurs.has(k)) secteurs.set(k, chargePaquet(url + 's_' + k + '.pk').then(async (pk) => ({ pk, meta: await pk.json('meta') })).catch(() => null)); return secteurs.get(k); };
  // ---------- décodage dans un ouvrier (sur place s'il n'y en a pas) ----------
  const regle = { indices: Object.fromEntries(NOMS.map((n) => [n, mats.indice(n)])), teintes: mats.teintes }; let ouvrier = null, nq = 0; const att = new Map();
  try {
    ouvrier = ctx.ouvrier ? ctx.ouvrier('src/sol/ouvrier.js') : new Worker('/__w/src/sol/ouvrier.js', { type: 'module' });
    ouvrier.onmessage = (e) => { const { n, o, erreur } = e.data, p = att.get(n); att.delete(n); erreur ? p?.ko(new Error(erreur)) : p?.ok(o); };
    ouvrier.onerror = (e) => { console.warn('[sol] ouvrier indisponible, décodage sur place', e.message || ''); ouvrier = null; for (const p of att.values()) p.secours(); att.clear(); };
    ouvrier.postMessage({ regle });
  } catch { ouvrier = null; }
  const lit = (d, brut, i, j) => { const ici = async () => decode(d, await deplie(brut), i, j, regle.indices, regle.teintes); if (!ouvrier) return ici(); return new Promise((ok, ko) => { const n = ++nq; att.set(n, { ok, ko, secours: () => ici().then(ok, ko) }); ouvrier.postMessage({ n, brut, d, i, j }); }); };
  const geo = (g) => { const b = new THREE.BufferGeometry(); for (const [k, t] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['aMat', 1]]) if (g[k]) b.setAttribute(k, new THREE.BufferAttribute(g[k], t)); b.setIndex(new THREE.BufferAttribute(g.index, 1)); const q = g.bornes; b.boundingBox = new THREE.Box3(new THREE.Vector3(q[0], q[1], q[2]), new THREE.Vector3(q[3], q[4], q[5])); b.boundingSphere = b.boundingBox.getBoundingSphere(new THREE.Sphere()); return b; };
  function monte(g, x0, z0, niv) {
    const G = new THREE.Group(); G.position.set(x0, 0, z0);
    const pose = (a, m, ombre, ordre = 0) => { const q = new THREE.Mesh(geo(a), m); q.receiveShadow = true; q.castShadow = ombre; q.renderOrder = ordre; G.add(q); return q; };
    pose(g.base, mats.de('base'), niv === 0); if (g.grille) pose(g.grille, mats.de('grille'), niv === 0);
    for (const [nom, a] of g.marques || []) pose(a, mats.de(nom), false, nom === 'peinture' ? 2 : 1);
    G.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; }); G.updateMatrixWorld(true); return G;
  }
  const libere = (e) => { if (e?.objet) { racine.remove(e.objet); e.objet.traverse((o) => o.geometry?.dispose()); } };
  async function charge(i, j, niv) {
    const s = await secteur(i >> 2, j >> 2), k = i + '_' + j, t = tuiles.get(k); let vrai = niv, d = s?.meta[k]?.[niv]; if (!d && niv === 0) { vrai = 1; d = s?.meta[k]?.[1]; }
    if (!t || t.veut !== niv) return;
    if (!d) { libere(t); t.objet = null; t.a = niv; return; }
    const g = await lit(d, s.pk.brut(k + '_' + vrai), i, j); if (t.veut !== niv || tuiles.get(k) !== t) return;
    const o = monte(g, TX0 + i * TUILE, TZ0 + j * TUILE, niv);
    libere(t); t.objet = o; t.a = niv; racine.add(o); lointain.masque(i, j, true);
  }
  async function vide() { if (occupe) return; occupe = true; try { while (file.length) { const [i, j, n] = file.shift(); try { await charge(i, j, n); } catch (e) { console.warn('[sol] tuile', i, j, e.message); } if (!api.presse) await new Promise((r) => setTimeout(r, 0)); } } finally { occupe = false; } }
  function choisit(x, z) {
    cx = x; cz = z; const v = [];
    for (let j = 0; j < NTZ; j++) for (let i = 0; i < NTX; i++) {
      const dx = Math.max(TX0 + i * TUILE - x, 0, x - TX0 - (i + 1) * TUILE), dz = Math.max(TZ0 + j * TUILE - z, 0, z - TZ0 - (j + 1) * TUILE), d = Math.hypot(dx, dz), k = i + '_' + j; let t = tuiles.get(k);
      const h = t?.veut === 0 ? 20 : 0, n = d < R0 + h ? 0 : d < R1 + (t ? 40 : 0) ? 1 : -1;
      if (n < 0) { if (t) { libere(t); tuiles.delete(k); lointain.masque(i, j, false); } continue; }
      if (!t) { t = { veut: -1, a: -1, objet: null }; tuiles.set(k, t); }
      if (t.veut !== n) { t.veut = n; v.push([i, j, n, d]); }
    }
    for (let q = file.length - 1; q >= 0; q--) { const t = tuiles.get(file[q][0] + '_' + file[q][1]); if (!t || t.veut !== file[q][2]) file.splice(q, 1); }
    file.push(...v); file.sort((a, b) => a[3] - b[3]); vide();
  }
  const api = {
    racine, materiaux: mats, presse: false,
    maj(dt, camera) { const p = camera.position; if (Math.hypot(p.x - cx, p.z - cz) > 12) choisit(p.x, p.z); mats.maj?.(dt, camera); },
    /** charge tout de suite ce qui entoure le point (départ du jeu, photos) */
    async pret(x, z) { api.presse = true; choisit(x, z); while (occupe || file.length) { await new Promise((r) => setTimeout(r, 4)); vide(); } api.presse = false; },
    async force(p) { await api.pret(p.x, p.z); },
    ambiance(e) { mats.ambiance?.(e); }, dispose() { for (const t of tuiles.values()) libere(t); scene.remove(racine); ouvrier?.terminate(); lointain.dispose(); for (const e of eaux) { scene.remove(e.mesh); e.dispose?.(); } },
  };
  return api;
}
