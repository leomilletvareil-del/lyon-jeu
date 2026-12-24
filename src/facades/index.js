// Façades et toits de tous les immeubles de Lyon. Voir docs/equipes/facades-3d.md.
//   creer(ctx) -> { maj, ambiance, dispose, pret, force, rayon, rebords, batimentA, toitA, dansBatiment, murs, matiereA, vitre, palierDe, heure, stats }
// Trois couronnes : l'horizon (toute la ville, très léger), le lointain (par secteur, chargé et libéré autour de la caméra), le proche (par immeuble, en volume).
import * as THREE from 'three';
import { Flux } from '../coeur/flux.js';
import { chargeIndex } from '../core/index_ville.js';
import { Atlas, Places } from './atlas.js';
import { Atelier, NBAT } from './atelier.js';
import { fabrique } from './matieres.js';
import { Collisions } from './collisions.js';
import { Secteurs } from './secteurs.js';
import { Proches } from './proches.js';
import { Horizon } from './lointain_horizon.js';
import { Vie } from './vie.js';
import { Voile, sousVoile, voileTout } from './voile.js';
import { envoyeur, echantillons } from './envoi.js';
import { COUCHES } from './maille.js';
import { VERSION } from './version.js';
/** relief et contraste de chaque matière (1 = comme les matériaux communs) */
const FORCE = { enduit: .42, enduit_vieux: .55, beton: .7, pierre_grise_assise: .34, pierre_doree_assise: .42, moellon: .7, pierre: .6 };
//  lo : pages d'images lointaines ; couches : leur place sur la carte (par défaut autant) ; quart : au-delà de cette distance (m) une page n'occupe qu'un quart de couche, deux fois moins fine
//  r1, r2 : portée du volume complet et du volume simplifié ; loin : portée du lointain ; lo, px : couches d'images ; fen : au-delà, la photo remplace les fenêtres dessinées ; det : au-delà, plus d'avant-toits, de souches ni de lucarnes ; sale : traînées de pluie sous les appuis et les corniches ; place : réserves des immeubles proches (murs, vitres) : sommets, indices, nombre ; grain : taille apparente (radians) sous laquelle l'horizon oublie un immeuble
const REGLAGES = {
  haute: { sale: 1, r1: 34, r2: 105, loin: 1000, fen: 380, det: 300, place: [[220000, 340000, 8], [40000, 60000, 3]], page: 2048, detail: 1024, lo: 100, couches: 40, quart: 350, px: 16, simple: 0, aniso: 8, ouvriers: 2, grain: .0018 },
  moyenne: { r1: 24, r2: 78, loin: 900, fen: 260, det: 200, place: [[220000, 340000, 5], [40000, 60000, 2]], page: 1024, detail: 512, lo: 60, px: 28, simple: 0, aniso: 4, ouvriers: 2, grain: .0026 },
  legere: { r1: 0, r2: 45, loin: 440, fen: 260, det: 110, place: [[160000, 300000, 2], [16000, 24000, 1]], page: 1024, detail: 256, lo: 44, couches: 20, quart: 120, px: 8, simple: 1, aniso: 2, ouvriers: 1, grain: .0050 },
};
export async function creer(ctx) {
  const { scene, base = '' } = ctx, r = ctx.renderer || ctx.R.renderer, Q = { ...(REGLAGES[ctx.niveau] || REGLAGES.haute), ...(ctx.facades || {}) }, gr = new THREE.Group(); gr.name = 'facades'; gr.matrixAutoUpdate = false; scene.add(gr);
  // pages d'essai photographiées sans carte graphique : lointain écourté (l'horizon prend la suite), sauf si l'adresse demande floin=1250
  const ad = new URLSearchParams(globalThis.location?.search || ''), photo = ad.has('photo'); if (photo && !ad.has('floin')) { Q.loin = Math.min(Q.loin, 560); if (!Q.couches) Q.lo = Math.min(Q.lo, 26); else Q.couches = Math.min(Q.couches, 26); Q.px = Math.min(Q.px, 20); } if (ad.has('floin')) Q.loin = +ad.get('floin');
  const index = ctx.index || (await chargeIndex(base)), flux = ctx.flux || new Flux(), aMoi = !ctx.flux, dossier = base + 'ville/facades/';
  if (!index.present) console.warn('façades : ville/index.json absent, lancer tools/index_ville.py');
  const json = async (n) => JSON.parse(new TextDecoder().decode(await flux.telecharge(base + n, { priorite: 5 })));
  // immeubles remplacés par un modèle de l'équipe monuments (ctx.monuments === false : on les dessine quand même)
  const sans = { ids: new Set(), cles: new Set() }; if (ctx.monuments !== false) try { const [e, m] = await Promise.all([json('ville/monuments/emprises.json'), json('ville/monuments/monuments.json')]); sans.cles = new Set(m.map((q) => q.cle)); sans.ids = new Set(e.filter((q) => sans.cles.has(q.cle)).flatMap((q) => q.ids_batiments || [])); } catch { /* pas de monuments */ }
  const atelier = new Atelier(() => (ctx.ouvrier ? ctx.ouvrier('src/facades/ouvrier.js') : new Worker('/__w/src/facades/ouvrier.js', { type: 'module' })), Q.ouvriers, Q.simple ? 1 : 2);
  // --- textures : état des immeubles (r, g : paliers proches ; b : apparition du lointain), des secteurs (r : horizon effacé), photos, détail des matières
  const octets = (l, h) => { const t = new THREE.DataTexture(new Uint8Array(l * h * 4), l, h, THREE.RGBAFormat); t.needsUpdate = true; return t; }, etat = octets(128, NBAT / 128), etatS = octets(64, 64), fiche = octets(128, NBAT / 64);
  Q.couches ??= Q.lo; const pages = new THREE.DataTexture(new Float32Array(256 * 4), 256, 1, THREE.RGBAFormat, THREE.FloatType); for (let i = 0; i < 256; i++) pages.image.data.set([0, 0, 1, Math.max(0, i - Q.lo + Q.couches)], i * 4); pages.needsUpdate = true; const atlas = new Atlas(r, Q.page, Q.couches + Q.px); atlas.tex.anisotropy = Q.aniso;
  const jour = new Date(), noel = ctx.noel ?? ((jour.getMonth() === 11 && jour.getDate() > 5) || (jour.getMonth() === 0 && jour.getDate() < 8));
  for (const q of await atelier.tous('regle', { cote: 2048, fmt: atlas.fmt, boutiques: ctx.boutiques === true, noel, leger: !!Q.simple, sale: !!Q.sale })) if (q.version !== VERSION) console.error(`façades : la page (${VERSION}) et l'ouvrier (${q.version}) ne sont pas de la même version : recharger, ou reprendre la photo`);   // publication pendant un chargement
  const buf = await flux.telecharge(base + (Q.detail <= 256 ? 'assets/facades/detail_leger.pk' : 'assets/facades/detail.pk'), { priorite: 6 }), parts = await Promise.all(Array.from({ length: atlas.fmt === 'brut' ? 1 : Q.ouvriers }, (_, w) => { const b = buf.slice(0); return atelier.fais(w, 'detail', { buf: b, cote: Q.detail, de: w, sur: Q.ouvriers }, { passe: [b] }); })), D = parts[0], nc = D.meta.couches.length;
  let dt; if (D.niveaux) {
    const mips = D.niveaux.map((_, i) => { const s = Q.detail >> i, o = s * s / 2, data = new Uint8Array(o * nc); for (const P of parts) for (const [k, b] of P.niveaux[i] || []) data.set(b, k * o); return { width: s, height: s, data }; }); parts.length = 0; D.niveaux = null;
    dt = new THREE.CompressedArrayTexture(mips, Q.detail, Q.detail, nc, atlas.fmt === 'etc' ? THREE.RGB_ETC2_Format : THREE.RGB_S3TC_DXT1_Format, THREE.UnsignedByteType); dt.onUpdate = () => { for (const q of dt.mipmaps) q.data = null; };
  } else { dt = new THREE.DataArrayTexture(D.tout, Q.detail, Q.detail, nc); D.tout = null; dt.format = THREE.RGBAFormat; dt.generateMipmaps = true; dt.onUpdate = () => { dt.source.data.data = null; }; }
  dt.wrapS = dt.wrapT = THREE.RepeatWrapping; dt.minFilter = THREE.LinearMipmapLinearFilter; dt.magFilter = THREE.LinearFilter; dt.anisotropy = Q.aniso; dt.needsUpdate = true;
  if (D.meta.couches.some((c, i) => c.nom !== COUCHES[i])) console.error('façades : detail.pk ne correspond pas au code');
  const M = fabrique(ctx, { etat, etatS, fiche, pages }, atlas.tex, { tex: dt, motifs: D.motifs, cou: D.meta.couches.map((c) => new THREE.Vector4(1 / c.t, c.r, c.me, FORCE[c.nom] ?? 1)), chr: D.meta.couches.map((c) => new THREE.Vector3(...(/pierre|enduit|moellon|beton/.test(c.nom) ? c.ch.map((v) => 1 + (v - 1) * .5) : c.ch))) }, { simple: Q.simple, biais: 0 });
  // --- tout ce qui peut l'être part à la carte graphique pendant le chargement : images de matières, un échantillon de chaque nuanceur (compilé par R.precompile)
  for (const q of [dt, M.u.uGrille.value, etat, etatS, fiche, pages]) r.initTexture?.(q); const pousse = envoyeur(r), ech = echantillons(M, Q.simple); gr.add(ech);
  // --- ce que tout le module partage
  const X = {
    ctx, Q, gr, M, atlas, atelier, pousse, flux, index, dossier, sans, etat, etatS, col: new Collisions(), cam: new THREE.Vector3(1e9, 0, 0), allure: new THREE.Vector3(), horloge: 0, vite: false, sale: false, saleS: false, st: { fenetres: 0, triLoin: 0, immeubles: 0, secteurs: 0 },
    /** tâche d'une seule traite sur le fil principal, dans le budget commun */
    pose: (fn, x, z, nom) => flux.tache(function* () { fn(); }, { x, z, nom: 'facades ' + nom }), // eslint-disable-line require-yield
    /** un seul gros envoi (image ou morceau de ville) par image vers la carte graphique : pas d'à-coup en roulant vite */
    file: [], porte: () => (X.vite ? Promise.resolve() : new Promise((ok) => X.file.push(ok))), ouvre(tout) { if (tout) for (const f of X.file.splice(0)) f(); else X.file.shift()?.(); },
    /** où se trouve la page numéro i (les sommets ne connaissent que ce numéro) */
    pose_page(i, { c, q }) { pages.image.data.set(q < 0 ? [0, 0, 1, c] : [(q & 1) * .5, (q >> 1) * .5, .5, c], i * 4); X.salePages = true; }, places: new Places(Q.couches),
    /** une page d'images, une tranche par image du jeu ; s'arrête si elle ne sert plus */
    async image(place, L, sert, x, z, nom) { for (const f of atlas.tranches(place, L)) { await X.porte(); await X.pose(() => { if (sert()) f(); }, x, z, nom); if (!sert()) return; } },
    /** tableaux de l'ouvrier -> maillage ; les tampons sont oubliés dès qu'ils sont sur la carte graphique */
    maille(g, mat, nom) {
      const b = new THREE.BufferGeometry(), a = (n, A, k, norm) => { const q = new THREE.BufferAttribute(A, k, norm); q.onUpload(rend); b.setAttribute(n, q); };
      a('position', g.P, 4, false); a('normal', g.N, 4, true); a('aUv', g.U, 2, false); a('aPh', g.F, 2, true); a('aMat', g.M, 4, false); a('aTe', g.T, 4, true); a('aBat', g.B, 2, false); const I = new THREE.BufferAttribute(g.I, 1); I.onUpload(rend); b.setIndex(I);
      const d = new THREE.Vector3(...g.demi).divideScalar(g.e); b.boundingBox = new THREE.Box3(d.clone().negate(), d); b.boundingSphere = new THREE.Sphere(new THREE.Vector3(), d.length());
      const m = new THREE.Mesh(b, mat); m.name = nom; m.position.set(...g.o); m.scale.setScalar(g.e); m.updateMatrix(); m.matrixAutoUpdate = false; m.updateMatrixWorld(true); m.tri = g.I.length / 3; m.octets = g.P.byteLength + g.N.byteLength + g.U.byteLength + g.F.byteLength + g.M.byteLength + g.T.byteLength + g.B.byteLength + g.I.byteLength; return m;
    },
    /** état d'un immeuble lu par les shaders : f1, f2 = paliers proches, a = apparition */
    ecrit(i, f1, f2, a) { const E = etat.image.data, k = i * 4; E[k] = f1 * 255; E[k + 1] = f2 * 255; E[k + 2] = a * 255; X.sale = true; },
    /** qui porte l'ombre fine de cet immeuble : lui en volume (vrai) ou son lointain (faux) */
    ecritOmbre(i, o) { etat.image.data[i * 4 + 3] = o ? 255 : 0; X.sale = true; },
    /** teinte du mur et profondeur des tableaux, lues par les fenêtres lointaines */
    ecritFiche(i, te, prof, tv) { const F = fiche.image.data, k = i * 4, v = (i + NBAT) * 4; F.set([te[0], te[1], te[2], Math.min(255, prof * 510)], k); F.set(tv ? [tv[0], tv[1], tv[2], 255] : [0, 0, 0, 0], v); X.saleF = true; },   // tv : couleur vraie du mur, relevée dans la rue
    ecritSecteur(I, J, a) { const k = ((J + 16) * 64 + I + 16) * 4; if (I < -16 || J < -16 || I > 47 || J > 47) return; etatS.image.data[k] = a * 255; X.saleS = true; },
  };
  X.voile = new Voile(X.col); X.voile.actif = ad.get('voile') !== '0';
  const secteurs = (X.secteurs = new Secteurs(X)), proches = (X.proches = new Proches(X)), horizon = (X.horizon = new Horizon(X)), vie = (X.vie = new Vie(X));
  if (photo) horizon.charge(); let depart = null, okPret; const pret = new Promise((ok) => { okPret = ok; }), avant = new THREE.Vector3(1e9, 0, 0);
  let soleil = null, tSoleil = 0; const cherche = () => { let s = null; scene.traverseVisible((o) => { if ((o.isDirectionalLight || o.isSunLight) && (!s || o.intensity > s.intensity)) s = o; }); soleil = s; };
  const images = () => { if (X.sale) { etat.needsUpdate = true; X.sale = false; } if (X.saleS) { etatS.needsUpdate = true; X.saleS = false; } if (X.saleF) { fiche.needsUpdate = true; X.saleF = false; } if (X.salePages) { pages.needsUpdate = true; X.salePages = false; } };
  const api = {
    groupe: gr, materiaux: M, pret, stats: X.st, atlas, X,
    maj(dt, camera) {
      camera.getWorldPosition(X.cam); const v = X.cam.distanceTo(avant); if (v < 40 && dt > 0) X.allure.lerp(avant.subVectors(X.cam, avant).divideScalar(dt), Math.min(1, dt * 2)); else if (v >= 40) X.allure.set(0, 0, 0); avant.copy(X.cam);
      if (aMoi) { flux.place(X.cam.x, X.cam.z); flux.maj(); } M.u.uT.value += dt; if (ctx.niveau !== 'legere') M.u.uTrame.value = (M.u.uTrame.value + .61803) % 1; X.horloge += dt;                 // la trame des fondus bouge : le lissage temporel en fait un vrai fondu
      if (!soleil?.parent && (tSoleil -= dt) <= 0) { tSoleil = 2; cherche(); } if (ctx.R?.ambiance) api.ambiance(ctx.R.ambiance);                                         // le soleil avance avec l'heure
      X.ouvre(X.vite); secteurs.maj(dt); proches.maj(dt); X.voile.maj(X.cam); horizon.maj(dt); vie.maj(dt); images();
      if (!depart && secteurs.autour(400)) { depart = true; okPret(); }
      if (!horizon.lance && (depart || X.horloge > 6)) horizon.charge();                             // les rues d'abord, l'horizon ensuite
    },
    /** monte tout ce qui est proche du point, sans fondu (écran de chargement, téléportation). tout : attend aussi le lointain entier (photos) */
    async force(p, avance = () => {}, { tout = photo } = {}) {
      X.cam.copy(p); avant.copy(p); X.allure.set(0, 0, 0); X.vite = true; flux.place(p.x, p.z); if (tout) horizon.charge();
      try { for (let t = 0; t < 6000; t++) { X.ouvre(true); secteurs.maj(9); proches.maj(9); horizon.maj(9); flux.maj(12); proches.pousse(); const n = secteurs.reste(tout ? 1e9 : 420) + proches.reste + (horizon.pret ? 0 : +tout); avance(n); if (!n) break; await new Promise((ok) => setTimeout(ok, 12)); } } finally { X.vite = false; }
      secteurs.maj(9); proches.maj(9); X.voile.maj(X.cam); horizon.maj(9); images(); okPret(); depart = true;
    },
    ambiance(e) { const u = M.u; u.uNuit.value = X.nuit = e.nuit || 0; u.uMouille.value = e.mouille || 0; if (e.soleil) u.uSoleil.value.copy(e.soleil); if (soleil) u.uSolC.value.copy(soleil.color).multiplyScalar(soleil.intensity); },
    rayon: (o, d, portee, out) => X.col.rayon(o, d, portee, out), rebords: (x, z, d, y0, y1) => X.col.rebords(x, z, d, y0, y1), murs: (x, z, d) => X.col.murs(x, z, d),
    batimentA: (x, z) => X.col.batimentA(x, z), dansBatiment: (x, z) => !!X.col.batimentA(x, z), toitA: (x, z) => X.col.toitA(x, z),
    /** boîte entièrement cachée à l'œil par les murs de la rue, à cette image ? (x0, z0, x1, z1, altitude du haut) : à ne pas dessiner, mais l'ombre reste */
    cache: (x0, z0, x1, z1, haut) => X.voile.cache(x0, z0, x1, z1, haut),
    /** objets des autres équipes : `sousVoile(objet)` une fois par objet immobile, ou `voileTout(groupe)` pour tout un groupe (rappeler quand il grandit) : ce que la rue cache n'est plus dessiné, les ombres ne changent pas */
    sousVoile: (o) => sousVoile(X.voile, o), voileTout: (g) => voileTout(X.voile, g, null),
    fenetres: (x, y, z, d) => X.col.fenetres(x, y, z, d), matiereA: (x, y, z) => vie.matiereA(x, y, z),
    /** n'affiche plus la vitre ni la fausse pièce de ces ouvertures (indices dans f.ou), aux paliers proches ; remet() annule */
    retire: (id, o) => vie.retire(id, o), remet: (id) => vie.remet(id), vitre: (e) => vie.vitre(e), heure: (h) => vie.heure(h),
    /** ce qui manque encore autour du joueur : secteurs à moins de r mètres, immeubles encore plats à moins de 60 m (essais de conduite) */
    retard: (r = 300) => { let n = 0; for (const s of secteurs.S.values()) if (s.etat === 'la') for (const b of s.bats) if (!b.cache && b.but && b.d < 60 && !b.v[1] && !b.v[2]) n++; return { secteurs: secteurs.reste(r), immeubles: n }; },
    /** compile d'avance tous les nuanceurs du module, ombres comprises, sans bloquer (R.precompile les prend aussi : ils sont dans la scène) */
    compile: async (camera = ctx.R?.camera) => { if (!r.compileAsync || !camera) return; const c = r.getRenderTarget(); let q; try { if (ctx.R?.post?.cibleScene) r.setRenderTarget(ctx.R.post.cibleScene); q = r.compileAsync(ech, camera, scene); } finally { r.setRenderTarget(c); } await q; },
    /** réglage automatique de la vitesse, de 0,35 à 1 : portée du lointain (l'horizon prend la suite), et avec elle celles des volumes complets, des fenêtres dessinées et des détails de toit */
    portee: (k) => { const o = (Q.origine ??= { loin: Q.loin, r1: Q.r1, r2: Q.r2, fen: Q.fen, det: Q.det }); k = Math.min(1, Math.max(.35, k)); Q.loin = o.loin * k; for (const [n, p] of [['r1', .4], ['r2', .4], ['fen', .6], ['det', .6]]) Q[n] = o[n] * (1 - p + p * k); return k; },
    /** palier affiché pour un immeuble (identifiant) : 0 lointain, 1 volume complet, 2 volume simplifié */
    palierDe: (id) => proches.palierDe(id),
    /** pour les essais : ce qui est vivant en ce moment */
    bilan: () => ({ objets: gr.children.length, secteurs: secteurs.S.size, immeubles: secteurs.nImm, libres: secteurs.plages.libres, couchesLoin: X.places.reste(true), coinsLoin: X.places.coins.length, fins: [...secteurs.S.values()].filter((s) => s.fin).length, couchesProches: proches.libres.length, proches: proches.actifs.size, solides: X.col.S.size, attente: atelier.attente, taches: flux.taches.length,
      /** mémoire vidéo en Mo */ video: api.memoire }),
    get memoire() { const M = (v) => +(v / 1e6).toFixed(1), l = [...secteurs.S.values()].reduce((s, q) => s + q.mailles.reduce((a, m) => a + m.octets, 0), 0), p = proches.R.mur.octets + proches.R.vitre.octets, d = Q.detail * Q.detail * D.meta.couches.length * (dt.isCompressedArrayTexture ? .5 : 4) * 4 / 3; return { images: M(atlas.octets), format: atlas.fmt, lointain: M(l), proches: M(p), horizon: M(horizon.octets), matieres: M(d), total: M(atlas.octets + l + p + horizon.octets + d) }; },
    dispose() { X.ouvre(true); pousse.dispose(); ech.traverse((o) => o.geometry?.dispose()); atelier.dispose(); vie.dispose(); proches.dispose(); secteurs.dispose(); horizon.dispose(); for (const m of [M.mur, M.vitre, M.ombre, M.ombreP, M.horizon]) m?.dispose(); atlas.dispose(); dt.dispose(); etat.dispose(); etatS.dispose(); fiche.dispose(); pages.dispose(); M.u.uGrille.value.dispose(); scene.remove(gr); },
  };
  if (ctx.R?.ambiance) api.ambiance(ctx.R.ambiance);
  if (ctx.bus) vie.ecoute(ctx.bus); for (const q of ctx.percees || []) vie.retire(q.id, q);
  return api;
}
function rend() { this.array = null; }
