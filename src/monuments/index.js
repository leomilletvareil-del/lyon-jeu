// Monuments et ponts de Lyon.
//   creer(ctx) -> { maj, ambiance, dispose, monuments, groupe, pret, force(point), rayon(o, d, portee), sol(x, z, y), murs(x, z, r, y), rebords(x, z, r), volumes }
// Trois niveaux : loin (toute la ville dans loin.pk, un seul appel de dessin), moyen (paquets de secteur, images dans un tableau commun), près (<cle>.glb, tout le relief).
// Les volumes simples pour les tirs, la marche et l'escalade arrivent avec le niveau moyen. Fichiers fabriqués par tools/monuments/ (fabrique.py puis rangement.py).
import * as THREE from 'three';
import { Paquet } from '../core/paquet.js';
import { Flux } from '../coeur/flux.js';
import { commun, matiereLot, matierePres, reglages, LIGNES } from './matieres.js';
import { Reserve, TextureMorceaux, compression } from './reserve.js';
import { Volumes } from './collisions.js';
import { creerFontaines } from './fontaines.js';
// distances en mètres : près (jusqu'à 2,2 fois plus pour les plus hauts), pièces fines, ombre des pièces fines, moyen ; images de près gardées, côté maximal de ces images
const REG = {
  haute: { pres: 110, fines: 75, ombre: 42, moyen: 900, couches: 40, garde: 6, max: 4096, aniso: 8 },
  moyenne: { pres: 65, fines: 45, ombre: 24, moyen: 550, couches: 28, garde: 3, max: 2048, aniso: 4 },
  legere: { pres: 45, plat: true, fines: 0, ombre: 0, moyen: 260, couches: 14, garde: 2, max: 2048, aniso: 2 }, // plat : de près, seulement une image plus nette (<cle>.tel.webp) sur le modèle moyen
};
const VITRAUX = new Set(['fourviere', 'saint_jean', 'saint_nizier', 'saint_bonaventure', 'saint_paul', 'saint_georges', 'saint_bruno', 'ainay']);
const FONDU = 0.35, v3 = new THREE.Vector3(), v4 = new THREE.Vector4(), v5 = new THREE.Vector3(), v6 = new THREE.Vector3(), v7 = new THREE.Vector3(0, 0, 1);

/** modèle décodé -> BufferGeometry ; les valeurs restent quantifiées, la matrice du maillage les remet à l'échelle */
function geometrie(q) {
  const g = new THREE.BufferGeometry(); for (const k in q.attributs) { const a = q.attributs[k]; g.setAttribute(k, new THREE.BufferAttribute(a.t, a.pas, a.norme)); } g.setIndex(new THREE.BufferAttribute(q.indices, 1));
  if (q.bornes) { const b = q.bornes; g.boundingBox = new THREE.Box3(new THREE.Vector3(b[0], b[1], b[2]), new THREE.Vector3(b[3], b[4], b[5])); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); } else { g.computeBoundingBox(); g.computeBoundingSphere(); } return g;
}
/** vrai si la liste de triangles ne dessine rien (coins répétés) : on garde alors le niveau du dessous */
const abime = (I) => { let n = 0, d = 0; const pas = Math.max(3, Math.floor(I.length / 900) * 3); for (let i = 0; i + 2 < I.length; i += pas) { n++; if (I[i] === I[i + 1] || I[i + 1] === I[i + 2] || I[i] === I[i + 2]) d++; } return !n || d > n * 0.5; };
const matrice = (q, m = new THREE.Matrix4()) => m.makeScale(q.matrice[0], q.matrice[1], q.matrice[2]).setPosition(q.matrice[3], q.matrice[4], q.matrice[5]);

/** décodage dans un ouvrier, ou sur place si le navigateur le refuse */
function decodeur(ctx) {
  let w = null, n = 0; const att = new Map(), ici = async (d) => (await (await import('./travaux.js')).travail(d))[0];
  try { if (ctx.ouvrier) { w = ctx.ouvrier('src/monuments/ouvrier.js'); w.onmessage = (e) => { const p = att.get(e.data.n); att.delete(e.data.n); e.data.erreur ? p?.ko(new Error(e.data.erreur)) : p?.ok(e.data.r); }; w.onerror = (e) => { console.warn('[monuments] ouvrier indisponible, décodage sur place', e.message || ''); w = null; for (const p of att.values()) ici(p.d).then(p.ok, p.ko); att.clear(); }; } } catch { w = null; }
  return { fais: (d) => (w ? new Promise((ok, ko) => { const k = ++n; att.set(k, { ok, ko, d }); w.postMessage({ ...d, n: k }); /* le tampon est recopié : il reste disponible pour le secours */ }) : ici(d)), fin: () => w?.terminate() };
}

export async function creer(ctx) {
  const { scene, R, niveau, base = '' } = ctx, D = base + 'ville/monuments/', reg = REG[niveau] || REG.haute, renderer = R.renderer || ctx.renderer, flux = ctx.flux || new Flux(), bc = compression(renderer), dec = decodeur(ctx);
  const pk = new Paquet(await flux.telecharge(D + 'loin.pk', { priorite: 5 })), infos = await pk.json('info'), N = infos.length, nIm = Object.keys(pk.index).filter((k) => k.startsWith('im_')).length;
  const groupe = new THREE.Group(); groupe.name = 'monuments'; scene.add(groupe);
  // ---------- images et réglages communs : une ligne par monument vu de loin (0..N-1), puis de près à moyenne distance (N..2N-1)
  const reserve = new Reserve(renderer, 512, nIm + reg.couches), T = new Float32Array(LIGNES * 16), table = new THREE.DataTexture(T, 4, LIGNES, THREE.RGBAFormat, THREE.FloatType); table.magFilter = table.minFilter = THREE.NearestFilter; if (2 * N > LIGNES) console.warn('monuments : table trop petite');
  const ligne = (k, r, im) => { for (let i = 0; i < 3; i++) r[i].toArray(T, (k * 4 + i) * 4); v4.set(im[1] / 512, im[2] / 512, im[3] / 512, im[0]).toArray(T, (k * 4 + 3) * 4); table.needsUpdate = true; };
  const fondu = (k, f) => { T[(k * 4 + 1) * 4 + 3] = f; table.needsUpdate = true; };
  const matLoin = matiereLot(ctx, reserve, table), matMoyen = matiereLot(ctx, reserve, table);
  const [loin] = await Promise.all([pk.bin('g').then((buf) => dec.fais({ t: 'modele', buf })), ...Array.from({ length: nIm }, async (_, k) => { const r = await dec.fais({ t: 'image', buf: pk.brut('im_' + k), options: { bc, niveaux: 6 } }); reserve.libres.splice(reserve.libres.indexOf(k), 1); reserve.envoie(k, r.image.L); })]);
  let nv = 0, ni = 0; for (const q of loin.mailles) { nv += q.attributs.position.nombre; ni += q.indices.length; }
  const lot = new THREE.BatchedMesh(N, nv, ni, matLoin); lot.name = 'monuments_loin'; lot.castShadow = lot.receiveShadow = true; lot.sortObjects = false; lot.frustumCulled = false; lot.matrixAutoUpdate = false; groupe.add(lot);
  let images = 0; lot.onAfterRender = (r, sc, c, g, mat) => { if (mat === matLoin) images++; }; // vraies images du jeu : avant la première, ombres et ciel n'existent pas, rien ne peut être vérifié
  const parNom = new Map(loin.mailles.map((q) => [q.nom, q])), mons = infos.map((m, i) => {
    const o = { ...m, i, octets: m.pres, pres: null, maille: null, fines: null, uni: null, boite: new THREE.Box3(new THREE.Vector3(...m.min), new THREE.Vector3(...m.max)), loupe: Math.min(2.2, Math.max(1, (m.max[1] - m.min[1]) / 30)), etat: 'absent', moyen: 'absent', vu: 'l', avant: null, t: 1, d: 1e9 }; o.reglages = reglages(m, VITRAUX.has(m.cle) || m.vitraux); ligne(i, o.reglages, m.im);
    const q = parNom.get(m.cle); if (q) { const g = geometrie(q), k = lot.addInstance(lot.addGeometry(g)); lot.setMatrixAt(k, matrice(q)); g.dispose(); if (k !== i) console.warn('monuments : rang inattendu', m.cle, k, i); } return o;
  });
  // derrière les murs de la rue à cette image (preuve faite par les façades) : rien à dessiner pour le joueur ; l'ombre reste, elle ne passe pas par ici
  /** un morceau du modèle proche est parti à la carte : le suivant part à l'image d'après (4 Mo par image au plus) ; tous partis, le fondu commence */
  const parti = (m, o) => { o.userData.parti = true; const s = m.gros.find((q) => !q.userData.parti); if (s) s.visible = true; else m.dessine = true; };
  let joueur = null; const voile = (m, o) => {
    const g = o.geometry, b = m.boite; let appels = 0; o.onBeforeRender = (r, sc, cam) => { if (cam !== joueur) return; appels = r.info.render.calls; if (ctx.cache?.(b.min.x, b.min.z, b.max.x, b.max.z, b.max.y)) g.setDrawRange(0, 0); };
    o.onAfterRender = (r, sc, cam) => { if (g.drawRange.count === 0) g.setDrawRange(0, Infinity); else if (cam === joueur && !m.dessine && o.material === m.mat && r.info.render.calls > appels) parti(m, o); }; // appel vraiment parti (R.doux peut le remettre à plus tard)
  };
  const parCle = Object.fromEntries(mons.map((m) => [m.cle, m])), secteurs = new Map(), volumes = new Volumes(), fontaines = creerFontaines(ctx, groupe);

  // ---------- niveau moyen et volumes : un paquet par secteur
  const paquet = (m) => { const c = m.s.join('_'); let s = secteurs.get(c); if (!s) secteurs.set(c, (s = { n: 0, p: flux.telecharge(`${D}s_${c}.pk`, { x: (m.min[0] + m.max[0]) / 2, z: (m.min[2] + m.max[2]) / 2 }).then((b) => new Paquet(b)) })); return s; };
  async function chargeMoyen(m) {
    m.moyen = 'charge'; const c = m.s.join('_'), s = paquet(m); s.n++;
    try {
      const p = await s.p; if (m.moyen !== 'charge') return; if (p.a(m.cle + '.c')) { const v = await dec.fais({ t: 'volume', cle: m.cle, buf: await p.bin(m.cle + '.c') }); if (m.moyen !== 'charge') return; volumes.pose(v); }
      const k = reserve.prend(); if (k < 0) { m.moyen = 'volume'; return; } m.couche = k;
      const [g, im] = await Promise.all([p.bin(m.cle + '.g').then((buf) => dec.fais({ t: 'modele', buf })), dec.fais({ t: 'image', buf: p.brut(m.cle + '.im'), options: { bc, niveaux: 6 } })]); if (m.moyen !== 'charge') { reserve.rend(k); return; } if (abime(g.mailles[0].indices)) { reserve.rend(k); m.couche = undefined; throw new Error('modèle moyen abîmé, le lointain reste à l’écran'); }
      await flux.tache(function* () {
        reserve.envoie(k, im.image.L); yield; const q = g.mailles[0], a = q.attributs._info, l = N + m.i; for (let i = 0; i < a.nombre; i++) { a.t[i * a.pas] = l & 255; a.t[i * a.pas + 3] = l >> 8; }
        const o = new THREE.Mesh(geometrie(q), matMoyen); o.name = m.cle + '_moyen'; matrice(q, o.matrix); o.matrixAutoUpdate = false; o.castShadow = o.receiveShadow = true; o.visible = false; groupe.add(o); o.updateMatrixWorld(true); voile(m, o); m.maille = o; ligne(l, m.reglages, [k, 0, 0, 512]); m.moyen = 'pret';
      }, { x: (m.min[0] + m.max[0]) / 2, z: (m.min[2] + m.max[2]) / 2, nom: 'monuments' });
    } catch (e) { if (m.moyen === 'charge') { m.moyen = 'erreur'; console.warn('[monuments]', m.cle, e.message); } } finally { if (--s.n <= 0) secteurs.delete(c); }
  }
  function oublieMoyen(m) { if (m.moyen === 'absent') return; if (reg.plat) oublie(m); volumes.retire(m.cle); if (m.maille) { groupe.remove(m.maille); m.maille.geometry.dispose(); m.maille = null; } if (m.couche !== undefined) reserve.rend(m.couche); m.couche = undefined; m.moyen = 'absent'; }

  // ---------- preuve du modèle proche : il ne remplace le moyen qu'après un premier vrai dessin.
  // Vraie carte graphique : rien n'est relu ni demandé à la carte (une seule question l'oblige à finir tout son retard : 240 à 1 096 ms sur un Mac). Le dessin envoyé dans l'image du jeu suffit (m.dessine) ; le programme, commun à tous, est vérifié une fois pendant le chargement (temoin).
  // Photos d'essai et carte simulée : dessin à part dans une petite image, compté en pixels. (?vraie : essaie sur une carte simulée le chemin des vraies cartes)
  const COUCHE = 29, PX = 48, px = new Uint8Array(PX * PX * 4), teinte0 = new THREE.Color(), photo = typeof location !== 'undefined' && /[?&]photo/.test(location.search) && !/[?&](vif|vraie)/.test(location.search), pixels = !(typeof location !== 'undefined' && /[?&]vraie/.test(location.search)) && (photo || R?.simulee === true || !R?.doux); let petite = null, oeil = null, mesure = null;
  const vise = (m) => { petite ||= new THREE.WebGLRenderTarget(PX, PX, { depthBuffer: true }); oeil ||= new THREE.PerspectiveCamera(45, 1, 1, 6000); const s = m.boite.getSize(v5).length() / 2, c = m.boite.getCenter(v6); oeil.position.set(c.x + s * 1.5, c.y + s * 0.8, c.z + s * 1.5); oeil.lookAt(c); oeil.updateMatrixWorld(); oeil.layers.set(COUCHE); };
  const eclaire = () => scene.traverse((o) => { if (o.isLight) o.layers.enable(COUCHE); });
  /** compile les programmes d'un objet sans arrêter le jeu, avec les mêmes lumières et la même cible que la vraie image */
  async function compile(o, m) {
    if (!pixels || !renderer.compileAsync || !renderer.getContext().getExtension('KHR_parallel_shader_compile')) return; vise(m); eclaire(); const c = renderer.getRenderTarget(); let q; try { renderer.setRenderTarget(petite); q = renderer.compileAsync(o, oeil, scene); } finally { renderer.setRenderTarget(c); }
    await Promise.race([q, new Promise((ok) => setTimeout(ok, 6000))]).catch(() => {});
  }
  /** dessine le modèle proche à part, avec sa vraie matière ; compte() rend ensuite le nombre de pixels écrits (sur 2 304) */
  const direct = photo || !renderer.readRenderTargetPixelsAsync;
  function dessine(m, gr, u) {
    vise(m);
    const cible = renderer.getRenderTarget(), auto = renderer.autoClear, alpha = renderer.getClearAlpha(), fond = scene.background, vu = gr.visible, f = u[1].w, om = renderer.shadowMap, oa = om.autoUpdate, on = om.needsUpdate; renderer.getClearColor(teinte0);
    try {
      gr.visible = true; gr.traverse((o) => o.layers.enable(COUCHE)); eclaire(); u[1].w = 1; scene.background = null; om.autoUpdate = om.needsUpdate = false;
      renderer.setRenderTarget(petite); renderer.setClearColor(0, 0); renderer.autoClear = true; renderer.render(scene, oeil); if (direct) renderer.readRenderTargetPixels(petite, 0, 0, PX, PX, px);
    } finally { gr.traverse((o) => o.layers.disable(COUCHE)); gr.visible = vu; u[1].w = f; scene.background = fond; om.autoUpdate = oa; om.needsUpdate = on; renderer.setClearColor(teinte0, alpha); renderer.autoClear = auto; renderer.setRenderTarget(cible); }
  }
  function compte() { // carte simulée seulement
    const gl = renderer.getContext(); let n = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 127) n++; for (let i = 0; i < 6; i++) { const e = gl.getError(); if (e === gl.OUT_OF_MEMORY || gl.isContextLost()) throw new Error('mémoire vidéo pleine'); if (!e) break; } return n;
  }

  // ---------- niveau proche : un fichier par monument. Le moyen (ou le lointain) reste à l'écran jusqu'à la preuve ; tout échec le laisse en place et s'écrit dans la console.
  // D'abord le relief et une image de 1 024 pixels, puis l'image se précise bande par bande, le monument que le joueur a devant lui en premier.
  let enCours = 0, numero = 0;
  const vide = (m, gr) => { groupe.remove(gr); gr.traverse((o) => { if (o.geometry && o.geometry !== m.maille?.geometry) o.geometry.dispose(); }); };
  async function charge(m) {
    m.etat = 'charge'; enCours++; let gr = null, atlas = null, mat = null; const cle = m.jeton = ++numero, la = () => m.etat === 'charge' && m.jeton === cle, ferme = () => dec.fais({ t: 'ferme', cle }).catch(() => {}), jette = () => { if (gr) vide(m, gr); mat?.dispose(); atlas?.dispose(); m.fines = m.gros = null; ferme(); };
    try {
      const x = (m.min[0] + m.max[0]) / 2, z = (m.min[2] + m.max[2]) / 2, b = await flux.telecharge(`${D}${m.cle}${reg.plat ? '.tel.webp' : '.glb'}`, { x, z, priorite: 1 }); if (!la()) return; const r = await dec.fais({ t: reg.plat ? 'net' : 'pres', buf: b, cle, options: { bc, max: reg.max, petit: reg.plat ? 512 : 1024 } }); if (!la()) return jette();
      if (!r.image || (reg.plat ? !m.maille : !r.mailles.length || r.mailles.some((q) => abime(q.indices)))) throw new Error('modèle abîmé'); const u = m.reglages.map((q) => q.clone()), I = r.image;
      await flux.tache(function* () {
        atlas = new TextureMorceaux(renderer, I.cote, I.depart, bc, reg.aniso); yield; for (let i = 0; i < I.L.length; i++) { const c = I.cote >> (I.depart + i); atlas.envoie(I.depart + i, 0, c, I.L[i]); if (i < 2) yield; }
        mat = matierePres(ctx, atlas.tex, u, m.cle); gr = new THREE.Group(); gr.name = m.cle; gr.matrixAutoUpdate = false; gr.visible = false; m.fines = []; m.gros = []; yield;
        const pose = (g, q) => { const o = new THREE.Mesh(g, mat); o.matrixAutoUpdate = false; o.castShadow = o.receiveShadow = true; if (q) { matrice(q, o.matrix); o.name = m.cle + '_' + q.nom; } else { o.matrix.copy(m.maille.matrix); o.name = m.cle + '_net'; } if (q?.nom === 'fin') m.fines.push(o); else { o.visible = pixels || !m.gros.length; m.gros.push(o); } voile(m, o); gr.add(o); };
        if (reg.plat) pose(m.maille.geometry); else for (const q of r.mailles) { pose(geometrie(q), q); yield; }
        groupe.add(gr); gr.updateMatrixWorld(true);
      }, { x, z, nom: 'monuments', priorite: 1 });
      if (!la()) return jette(); await compile(gr, m); if (!la()) return jette(); // programme préparé sans à-coup
      Object.assign(m, { pres: gr, atlas, mat, uni: u, etat: 'pret', prouve: !pixels, dessine: false, essais: 0, image: cle, grands: I.depart ? atlas.reste() : [] }); precise();
    } catch (e) { if (m.pres && m.jeton === cle) refuse(m, e.message); else { jette(); if (la()) { m.etat = 'erreur'; dit(m, e.message); } } } finally { enCours--; }
  }
  /** une bande de grand niveau à la fois, pour le monument le mieux placé devant le joueur ; se relance tant qu'il en reste */
  let bandes = 0;
  async function precise() {
    if (bandes) return; let m = null; for (const q of mons) if (q.grands?.length && q.atlas && (!m || q.rang < m.rang)) m = q; if (!m) return; bandes++; const at = m.atlas, cle = m.image, [k, y, h, fin] = m.grands.shift(), dernier = !m.grands.length;
    try { const r = await dec.fais({ t: 'bande', cle, k, y, h }); if (m.atlas === at) await flux.tache(function* () { at.envoie(k, y, h, r.a); if (fin) at.net(k); }, { x: (m.min[0] + m.max[0]) / 2, z: (m.min[2] + m.max[2]) / 2, nom: 'monuments', priorite: 1 }); if (dernier) dec.fais({ t: 'ferme', cle }).catch(() => {}); }
    catch (e) { if (m.atlas === at) { m.grands = []; console.warn('[monuments]', m.cle, 'image restée douce :', e.message); } } finally { bandes--; precise(); }
  }
  const dit = (m, x) => console.warn(`[monuments] ${m.cle} : modèle proche refusé, ${x} ; le modèle ${m.maille ? 'moyen' : 'lointain'} reste à l’écran`);
  const refuse = (m, x) => { oublie(m); m.etat = 'erreur'; dit(m, x); };
  /** tente la preuve, une à la fois ; plusieurs essais avant de refuser (la première image du jeu peut manquer) */
  function verifie(m) {
    if (mesure) return mesure.then(() => verifie(m)); if (m.prouve || !m.pres || !images) return Promise.resolve(); const gr = m.pres; m.essais++;
    const fin = () => { if (m.pres !== gr) return; const n = m.pixels = compte(); if (n >= 6) m.prouve = true; else if (m.essais >= 24) refuse(m, `rien ne se dessine (${n} pixel sur ${PX * PX})`); }, echec = (e) => { if (m.pres === gr) refuse(m, e?.message || 'mesure impossible'); };
    try { dessine(m, gr, m.uni); if (direct) { fin(); return Promise.resolve(); } } catch (e) { echec(e); return Promise.resolve(); }
    mesure = renderer.readRenderTargetPixelsAsync(petite, 0, 0, PX, PX, px).then(fin).catch(echec).finally(() => { mesure = null; }); return mesure;
  }
  function oublie(m) { if (m.etat === 'absent') return; if (m.pres) { vide(m, m.pres); m.mat.dispose(); m.atlas.dispose(); if (m.grands?.length) dec.fais({ t: 'ferme', cle: m.image }).catch(() => {}); } m.pres = m.atlas = m.mat = m.fines = m.gros = m.grands = null; m.prouve = false; m.etat = 'absent'; }

  // ---------- choix du niveau et passage de l'un à l'autre, par trame
  const visible = (m, n, v) => { if (n === 'l') lot.setVisibleAt(m.i, v); else if (n === 'm') { if (m.maille) m.maille.visible = v; } else if (m.pres) m.pres.visible = v; };
  const force_ = (m, n, f) => { if (n === 'l') fondu(m.i, f); else if (n === 'm') fondu(N + m.i, f); else if (m.uni) m.uni[1].w = f; };
  const enFondu = new Set();
  const montre = (m, n) => {
    if (m.vu === n) return;
    if (m.vu === 'p' && !pixels && !m.dessine && m.avant) { visible(m, 'p', false); m.vu = m.avant; m.avant = null; force_(m, m.vu, 1); enFondu.delete(m); if (m.vu === n) return; } // le proche n'est jamais parti à la carte : on n'a rien quitté
    if (m.avant && m.avant !== n) visible(m, m.avant, false); m.avant = m.vu; m.vu = n; m.t = 0; visible(m, n, true); force_(m, n, 0.001); force_(m, m.avant, -0.001); enFondu.add(m);
  };
  const avance = (dt) => { for (const m of enFondu) { if (m.vu === 'p' && !pixels && !m.dessine) continue; m.t = m.direct ? 1 : Math.min(1, m.t + dt / FONDU); if (m.t >= 1) { force_(m, m.vu, 1); force_(m, m.avant, 1); visible(m, m.avant, false); m.avant = null; m.direct = false; enFondu.delete(m); } else { force_(m, m.vu, Math.max(0.001, m.t)); force_(m, m.avant, -Math.max(0.001, m.t)); } } };
  const choisit = (p, tout = false) => {
    if (joueur) joueur.getWorldDirection(v7); const att = [], lf = Math.hypot(v7.x, v7.z) || 1; // rang : distance, corrigée par la taille ; ce que le joueur a dans le dos passe après
    for (const m of mons) { m.d = m.boite.distanceToPoint(p); const c = m.boite.getCenter(v6), dx = c.x - p.x, dz = c.z - p.z, l = Math.hypot(dx, dz) || 1; m.rang = (m.d + 8) / m.loupe * (joueur && m.d > 4 ? 1.7 - 0.9 * (dx * v7.x + dz * v7.z) / l / lf : 1); } const L = mons.filter((m) => m.d < reg.moyen * 1.3 || m.moyen !== 'absent' || m.etat !== 'absent').sort((a, b) => a.d - b.d), demande = []; let gardes = 0;
    for (const m of L) {
      if (m.moyen === 'absent' && m.d < reg.moyen * 1.1) { if (tout || m.d < 400 || secteurs.size < 3) att.push(chargeMoyen(m)); } else if (m.moyen !== 'absent' && m.d > reg.moyen * 1.35 && m.vu !== 'm' && m.avant !== 'm') oublieMoyen(m);
      if (reg.pres) { const rp = reg.pres * m.loupe; if (m.etat === 'absent' && m.d < rp * 1.35 && (!reg.plat || (m.tel && m.maille))) demande.push(m); if (m.etat === 'pret' && ++gardes > reg.garde && m.d > rp * 1.5 && m.vu !== 'p' && m.avant !== 'p') oublie(m); }
      const k = m.vu === 'p' ? 1.1 : 1, q = m.vu === 'm' ? 1.05 : 1; montre(m, m.prouve && m.pres && m.d < reg.pres * m.loupe * k ? 'p' : m.maille && m.d < reg.moyen * q ? 'm' : 'l');
      if (m.fines) for (const o of m.fines) { o.visible = m.d < reg.fines && (pixels || m.dessine); o.castShadow = m.d < reg.ombre; }
    } demande.sort((a, b) => a.rang - b.rang); for (const m of demande) if (tout || enCours < 2) att.push(charge(m)); return Promise.all(att);
  };
  /** un petit triangle par matière, jamais montré : R.precompile (équipe lumière) fabrique et emploie avec lui, derrière l'écran de chargement, les programmes du niveau moyen et du niveau proche, communs à tous les monuments */
  const temoin = (() => {
    const q = loin.mailles[0], at = {}; for (const k in q.attributs) { const a = q.attributs[k]; at[k] = { t: a.t.slice(0, a.pas * 3), pas: a.pas, norme: a.norme }; } const g = geometrie({ attributs: at, indices: new Uint16Array([0, 1, 2]) }), t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
    const mp = matierePres(ctx, t, mons[0].reglages, 'essai'), L = [matMoyen, mp].map((m) => { const o = new THREE.Mesh(g, m); o.name = 'monuments_temoin'; o.castShadow = o.receiveShadow = true; o.visible = false; groupe.add(o); return o; }); let vu = false;
    return {
      prepare: () => (pixels ? (async () => { const e = new THREE.Group(); for (const o of L) { const c = o.clone(); c.visible = true; e.add(c); } await compile(e, mons[0]); })().catch((e) => console.warn('[monuments] préchauffe :', e.message)) : null),
      /** une fois, avant la partie : si la carte refuse le programme du niveau proche, on garde partout le niveau moyen */
      verifie() { if (vu || pixels) return; const p = renderer.properties.get(mp).currentProgram; if (!p) return; vu = true; const gl = renderer.getContext(); if (gl.getProgramParameter(p.program, gl.LINK_STATUS) === false) { reg.pres = 0; for (const m of mons) if (m.pres) oublie(m); console.warn('[monuments] la carte graphique refuse le programme du niveau proche ; le niveau moyen reste à l’écran partout'); } },
      range() { g.dispose(); t.dispose(); mp.dispose(); for (const o of L) groupe.remove(o); },
    };
  })();
  let horloge = 1, tour = 0, chaud = false;
  const api = {
    monuments: parCle, groupe, volumes, pret: Promise.resolve(),
    /** charge tout de suite ce qui est proche d'un point (téléportation, photos) et saute les fondus */
    async force(p) {
      const pompe = async (a) => { if (ctx.flux) return a; let fini = false; a.finally(() => { fini = true; }); while (!fini) { flux.maj(0); await new Promise((ok) => setTimeout(ok, 4)); } return a; }; if (!chaud) { chaud = true; await temoin.prepare(); } await pompe(choisit(p, true)); if (reg.plat) await pompe(choisit(p, true)); // téléphone : l'image nette attend le modèle moyen
      for (const m of mons) if (m.pres && (!m.prouve || !m.dessine)) m.direct = true; if (pixels) for (const m of mons) if (m.pres && !m.prouve) await verifie(m); if (photo) await pompe((async () => { while (mons.some((m) => m.grands?.length) || bandes) { precise(); await new Promise((ok) => setTimeout(ok, 8)); } })()); choisit(p); avance(9); fontaines.maj(0, p);
    },
    maj(dt, camera) {
      commun.uTemps.value = (commun.uTemps.value + dt) % 1000; horloge += dt; joueur = camera; camera.getWorldPosition(v3); if (++tour === 2) temoin.verifie();
      if (pixels && !mesure) for (const m of mons) if (m.pres && !m.prouve && images && (m.essais < 4 || tour % 20 === 0)) { const suite = () => { if (!m.prouve) return; choisit(v3); if (m.direct) { m.direct = false; avance(9); } }, p = verifie(m); if (direct) suite(); else p.then(suite); break; }
      if (horloge > 0.25) { horloge = 0; if (!ctx.flux) flux.place(v3.x, v3.z); choisit(v3); } if (enFondu.size) avance(dt); if (!(tour & 255) && renderer.getContext().isContextLost?.()) for (const m of mons) if (m.pres) refuse(m, 'carte graphique perdue'); if (!ctx.flux) flux.maj(3); fontaines.maj(dt, v3);
    },
    ambiance(e) { commun.uNuit.value = e.nuit ?? 0; fontaines.ambiance(e); },
    /** premier point touché : { t, x, y, z, nx, ny, nz, matiere, quoi: 'monument', cle } ou null */
    rayon: (o, d, portee) => volumes.rayon(o, d, portee),
    /** surface où l'on tient debout sous y (+ 0,55 m de marche) : { y, nx, ny, nz, matiere, cle } ou null */
    sol: (x, z, y, marche) => volumes.sol(x, z, y, marche),
    /** murs coupés à la hauteur y, autour du point : [[x0, z0, x1, z1]…] */
    murs: (x, z, r, y) => volumes.coupe(x, z, r, y),
    /** bords auxquels s'accrocher : [{ x0, y0, z0, x1, y1, z1, nx, nz (vers le vide), h (hauteur du mur dessous), cle }…] */
    rebords: (x, z, r) => volumes.rebords(x, z, r),
    dispose() { scene.remove(groupe); for (const m of mons) { oublie(m); oublieMoyen(m); } lot.dispose(); matLoin.dispose(); matMoyen.dispose(); reserve.dispose(); petite?.dispose(); temoin.range(); table.dispose(); fontaines.dispose(); dec.fin(); },
  };
  if (R?.ambiance) api.ambiance(R.ambiance); return api;
}
