// Monuments et ponts de Lyon.
//   creer(ctx) -> { maj, ambiance, dispose, monuments, groupe, pret, force(point), rayon(o, d, portee), sol(x, z, y), murs(x, z, r, y), rebords(x, z, r), volumes }
// Trois niveaux : loin (toute la ville dans loin.pk, un seul appel de dessin), moyen (paquets de secteur, images dans un tableau commun), près (<cle>.glb, tout le relief).
// Les volumes simples pour les tirs, la marche et l'escalade arrivent avec le niveau moyen. Fichiers fabriqués par tools/monuments/ (fabrique.py puis rangement.py).
import * as THREE from 'three';
import { Paquet } from '../core/paquet.js';
import { Flux } from '../coeur/flux.js';
import { commun, matiereLot, matierePres, reglages, LIGNES } from './matieres.js';
import { Reserve, compression, textureSeule } from './reserve.js';
import { Volumes } from './collisions.js';
import { creerFontaines } from './fontaines.js';
// distances en mètres : près (jusqu'à 2,2 fois plus pour les plus hauts), pièces fines, ombre des pièces fines, moyen ; images de près gardées, côté maximal de ces images
const REG = {
  haute: { pres: 110, fines: 75, ombre: 42, moyen: 900, couches: 40, garde: 6, max: 4096, aniso: 8 },
  moyenne: { pres: 65, fines: 45, ombre: 24, moyen: 550, couches: 28, garde: 3, max: 2048, aniso: 4 },
  legere: { pres: 0, fines: 0, ombre: 0, moyen: 260, couches: 14, garde: 0, max: 1024, aniso: 2 },
};
const VITRAUX = new Set(['fourviere', 'saint_jean', 'saint_nizier', 'saint_bonaventure', 'saint_paul', 'saint_georges', 'saint_bruno', 'ainay']);
const FONDU = 0.35, v3 = new THREE.Vector3(), v4 = new THREE.Vector4(), v5 = new THREE.Vector3(), v6 = new THREE.Vector3();

/** modèle décodé -> BufferGeometry ; les valeurs restent quantifiées, la matrice du maillage les remet à l'échelle */
function geometrie(q) {
  const g = new THREE.BufferGeometry(); for (const k in q.attributs) { const a = q.attributs[k]; g.setAttribute(k, new THREE.BufferAttribute(a.t, a.pas, a.norme)); } g.setIndex(new THREE.BufferAttribute(q.indices, 1)); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
/** vrai si la liste de triangles ne dessine rien (coins répétés) : on garde alors le niveau du dessous */
const abime = (I) => { let n = 0, d = 0; const pas = Math.max(3, Math.floor(I.length / 900) * 3); for (let i = 0; i + 2 < I.length; i += pas) { n++; if (I[i] === I[i + 1] || I[i + 1] === I[i + 2] || I[i] === I[i + 2]) d++; } return !n || d > n * 0.5; };
const matrice = (q, m = new THREE.Matrix4()) => m.makeScale(q.matrice[0], q.matrice[1], q.matrice[2]).setPosition(q.matrice[3], q.matrice[4], q.matrice[5]);

/** décodage dans un ouvrier, ou sur place si le navigateur le refuse */
function decodeur(ctx) {
  let w = null, n = 0; const att = new Map(), ici = async (d) => { const { litGLB, litImage } = await import('./lecture.js'); if (d.t === 'image') return { image: await litImage(new Blob([d.buf], { type: 'image/webp' }), d.options) }; const m = await litGLB(d.buf); return { mailles: m.mailles, image: m.image ? await litImage(m.image, d.options) : null }; };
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
  let joueur = null; const voile = (m, o) => {
    const g = o.geometry, b = m.boite; o.onBeforeRender = (r, sc, cam) => { if (cam === joueur && ctx.cache?.(b.min.x, b.min.z, b.max.x, b.max.z, b.max.y)) g.setDrawRange(0, 0); };
    o.onAfterRender = () => { if (g.drawRange.count === 0) g.setDrawRange(0, Infinity); };
  };
  const parCle = Object.fromEntries(mons.map((m) => [m.cle, m])), secteurs = new Map(), volumes = new Volumes(), fontaines = creerFontaines(ctx, groupe);

  // ---------- niveau moyen et volumes : un paquet par secteur
  const paquet = (m) => { const c = m.s.join('_'); let s = secteurs.get(c); if (!s) secteurs.set(c, (s = { n: 0, p: flux.telecharge(`${D}s_${c}.pk`, { x: (m.min[0] + m.max[0]) / 2, z: (m.min[2] + m.max[2]) / 2 }).then((b) => new Paquet(b)) })); return s; };
  async function chargeMoyen(m) {
    m.moyen = 'charge'; const c = m.s.join('_'), s = paquet(m); s.n++;
    try {
      const p = await s.p; if (m.moyen !== 'charge') return; if (p.a(m.cle + '.c')) volumes.ajoute(m.cle, await p.bin(m.cle + '.c'));
      const k = reserve.prend(); if (k < 0) { m.moyen = 'volume'; return; } m.couche = k;
      const [g, im] = await Promise.all([p.bin(m.cle + '.g').then((buf) => dec.fais({ t: 'modele', buf })), dec.fais({ t: 'image', buf: p.brut(m.cle + '.im'), options: { bc, niveaux: 6 } })]); if (m.moyen !== 'charge') { reserve.rend(k); return; } if (abime(g.mailles[0].indices)) { reserve.rend(k); m.couche = undefined; throw new Error('modèle moyen abîmé, le lointain reste à l’écran'); }
      await flux.tache(function* () {
        reserve.envoie(k, im.image.L); yield; const q = g.mailles[0], a = q.attributs._info, l = N + m.i; for (let i = 0; i < a.nombre; i++) { a.t[i * a.pas] = l & 255; a.t[i * a.pas + 3] = l >> 8; }
        const o = new THREE.Mesh(geometrie(q), matMoyen); o.name = m.cle + '_moyen'; matrice(q, o.matrix); o.matrixAutoUpdate = false; o.castShadow = o.receiveShadow = true; o.visible = false; groupe.add(o); o.updateMatrixWorld(true); voile(m, o); m.maille = o; ligne(l, m.reglages, [k, 0, 0, 512]); m.moyen = 'pret';
      }, { x: (m.min[0] + m.max[0]) / 2, z: (m.min[2] + m.max[2]) / 2, nom: 'monuments' });
    } catch (e) { if (m.moyen === 'charge') { m.moyen = 'erreur'; console.warn('[monuments]', m.cle, e.message); } } finally { if (--s.n <= 0) secteurs.delete(c); }
  }
  function oublieMoyen(m) { if (m.moyen === 'absent') return; volumes.retire(m.cle); if (m.maille) { groupe.remove(m.maille); m.maille.geometry.dispose(); m.maille = null; } if (m.couche !== undefined) reserve.rend(m.couche); m.couche = undefined; m.moyen = 'absent'; }

  // ---------- preuve du modèle proche : il ne remplace le moyen qu'après un premier vrai dessin, fait à part dans une petite image et compté en pixels
  const COUCHE = 29, PX = 48, px = new Uint8Array(PX * PX * 4), teinte0 = new THREE.Color(); let petite = null, oeil = null;
  const vise = (m) => { petite ||= new THREE.WebGLRenderTarget(PX, PX, { depthBuffer: true }); oeil ||= new THREE.PerspectiveCamera(45, 1, 1, 6000); const s = m.boite.getSize(v5).length() / 2, c = m.boite.getCenter(v6); oeil.position.set(c.x + s * 1.5, c.y + s * 0.8, c.z + s * 1.5); oeil.lookAt(c); oeil.updateMatrixWorld(); oeil.layers.set(COUCHE); };
  /** nombre de pixels écrits par le modèle proche (sur 2 304), mesuré sur la carte graphique avec sa vraie matière ; -1 si la mesure est impossible */
  function preuve(m, gr, u) {
    const gl = renderer.getContext?.(); if (!gl || !renderer.readRenderTargetPixels) return -1; vise(m);
    const cible = renderer.getRenderTarget(), auto = renderer.autoClear, alpha = renderer.getClearAlpha(), fond = scene.background, vu = gr.visible, f = u[1].w; renderer.getClearColor(teinte0); let n = 0;
    try {
      gr.visible = true; gr.traverse((o) => o.layers.enable(COUCHE)); scene.traverse((o) => { if (o.isLight) o.layers.enable(COUCHE); }); u[1].w = 1; scene.background = null; while (gl.getError() !== 0 && !gl.isContextLost()) { /* fautes des autres : oubliées */ }
      renderer.setRenderTarget(petite); renderer.setClearColor(0, 0); renderer.autoClear = true; renderer.render(scene, oeil); renderer.readRenderTargetPixels(petite, 0, 0, PX, PX, px); for (let i = 3; i < px.length; i += 4) if (px[i] > 127) n++;
      const e = gl.getError(); if (e === gl.OUT_OF_MEMORY || gl.isContextLost()) throw new Error('mémoire vidéo pleine');
    } finally { gr.traverse((o) => o.layers.disable(COUCHE)); gr.visible = vu; u[1].w = f; scene.background = fond; renderer.setClearColor(teinte0, alpha); renderer.autoClear = auto; renderer.setRenderTarget(cible); }
    return n;
  }

  // ---------- niveau proche : un fichier par monument. Le moyen (ou le lointain) reste à l'écran jusqu'à la preuve ; tout échec le laisse en place et s'écrit dans la console
  let enCours = 0;
  async function charge(m) {
    m.etat = 'charge'; enCours++; let gr = null, atlas = null, mat = null; const jette = () => { if (gr) { groupe.remove(gr); gr.traverse((o) => o.geometry?.dispose()); } mat?.dispose(); atlas?.dispose(); m.fines = null; };
    try {
      const x = (m.min[0] + m.max[0]) / 2, z = (m.min[2] + m.max[2]) / 2, b = await flux.telecharge(`${D}${m.cle}.glb`, { x, z }); if (m.etat !== 'charge') return; const r = await dec.fais({ t: 'modele', buf: b, options: { bc, max: reg.max } }); if (m.etat !== 'charge') return;
      if (!r.image || !r.mailles.length || r.mailles.some((q) => abime(q.indices))) throw new Error('modèle abîmé'); const u = m.reglages.map((q) => q.clone());
      await flux.tache(function* () {
        atlas = textureSeule(r.image, bc, reg.aniso); renderer.initTexture?.(atlas); yield; mat = matierePres(ctx, atlas, u, m.cle); gr = new THREE.Group(); gr.name = m.cle; gr.matrixAutoUpdate = false; gr.visible = false; m.fines = null;
        for (const q of r.mailles) { const o = new THREE.Mesh(geometrie(q), mat); o.name = m.cle + '_' + q.nom; matrice(q, o.matrix); o.matrixAutoUpdate = false; o.castShadow = o.receiveShadow = true; if (q.nom === 'fin') m.fines = o; voile(m, o); gr.add(o); yield; }
        groupe.add(gr); gr.updateMatrixWorld(true);
      }, { x, z, nom: 'monuments', priorite: 1 });
      if (m.etat !== 'charge') return jette();
      if (renderer.compileAsync && renderer.getContext().getExtension('KHR_parallel_shader_compile')) { vise(m); const c = renderer.getRenderTarget(); let q; try { renderer.setRenderTarget(petite); q = renderer.compileAsync(gr, oeil, scene); } finally { renderer.setRenderTarget(c); } await Promise.race([q, new Promise((ok) => setTimeout(ok, 6000))]).catch(() => {}); if (m.etat !== 'charge') return jette(); } // programme préparé sans à-coup
      Object.assign(m, { pres: gr, atlas, mat, uni: u, etat: 'pret', prouve: false, essais: 0 });
    } catch (e) { if (m.pres) refuse(m, e.message); else { jette(); if (m.etat === 'charge') { m.etat = 'erreur'; dit(m, e.message); } } } finally { enCours--; }
  }
  const dit = (m, x) => console.warn(`[monuments] ${m.cle} : modèle proche refusé, ${x} ; le modèle ${m.maille ? 'moyen' : 'lointain'} reste à l’écran`);
  const refuse = (m, x) => { oublie(m); m.etat = 'erreur'; dit(m, x); };
  /** tente la preuve ; plusieurs essais avant de refuser (la première image du jeu peut manquer) */
  function verifie(m) {
    if (m.prouve || !m.pres || !images) return m.prouve; m.essais++;
    try { const n = preuve(m, m.pres, m.uni); m.pixels = n; if (n < 0 || n >= 6) m.prouve = true; else if (m.essais >= 24) refuse(m, `rien ne se dessine (${n} pixel sur ${PX * PX})`); } catch (e) { refuse(m, e.message); } return m.prouve;
  }
  function oublie(m) { if (m.etat === 'absent') return; if (m.pres) { groupe.remove(m.pres); m.pres.traverse((o) => o.geometry?.dispose()); m.mat.dispose(); m.atlas.dispose(); } m.pres = m.atlas = m.mat = m.fines = null; m.prouve = false; m.etat = 'absent'; }

  // ---------- choix du niveau et passage de l'un à l'autre, par trame
  const visible = (m, n, v) => { if (n === 'l') lot.setVisibleAt(m.i, v); else if (n === 'm') { if (m.maille) m.maille.visible = v; } else if (m.pres) m.pres.visible = v; };
  const force_ = (m, n, f) => { if (n === 'l') fondu(m.i, f); else if (n === 'm') fondu(N + m.i, f); else if (m.uni) m.uni[1].w = f; };
  const enFondu = new Set();
  const montre = (m, n) => { if (m.vu === n) return; if (m.avant && m.avant !== n) visible(m, m.avant, false); m.avant = m.vu; m.vu = n; m.t = 0; visible(m, n, true); force_(m, n, 0.001); force_(m, m.avant, -0.001); enFondu.add(m); };
  const avance = (dt) => { for (const m of enFondu) { m.t = Math.min(1, m.t + dt / FONDU); if (m.t >= 1) { force_(m, m.vu, 1); force_(m, m.avant, 1); visible(m, m.avant, false); m.avant = null; enFondu.delete(m); } else { force_(m, m.vu, Math.max(0.001, m.t)); force_(m, m.avant, -Math.max(0.001, m.t)); } } };
  const choisit = (p, tout = false) => {
    const att = []; for (const m of mons) m.d = m.boite.distanceToPoint(p); const L = mons.filter((m) => m.d < reg.moyen * 1.3 || m.moyen !== 'absent' || m.etat !== 'absent').sort((a, b) => a.d - b.d); let gardes = 0;
    for (const m of L) {
      if (m.moyen === 'absent' && m.d < reg.moyen * 1.1) { if (tout || m.d < 400 || secteurs.size < 3) att.push(chargeMoyen(m)); } else if (m.moyen !== 'absent' && m.d > reg.moyen * 1.35 && m.vu !== 'm' && m.avant !== 'm') oublieMoyen(m);
      if (reg.pres) { const rp = reg.pres * m.loupe; if (m.etat === 'absent' && m.d < rp * 1.35 && (tout || enCours < 1)) att.push(charge(m)); if (m.etat === 'pret' && ++gardes > reg.garde && m.d > rp * 1.5 && m.vu !== 'p' && m.avant !== 'p') oublie(m); }
      const k = m.vu === 'p' ? 1.1 : 1, q = m.vu === 'm' ? 1.05 : 1; montre(m, m.prouve && m.pres && m.d < reg.pres * m.loupe * k ? 'p' : m.maille && m.d < reg.moyen * q ? 'm' : 'l');
      if (m.fines) { m.fines.visible = m.d < reg.fines; m.fines.castShadow = m.d < reg.ombre; }
    } return Promise.all(att);
  };
  let horloge = 1, tour = 0;
  const api = {
    monuments: parCle, groupe, volumes, pret: Promise.resolve(),
    /** charge tout de suite ce qui est proche d'un point (téléportation, photos) et saute les fondus */
    async force(p) { const a = choisit(p, true); if (!ctx.flux) { let fini = false; a.finally(() => { fini = true; }); while (!fini) { flux.maj(0); await new Promise((ok) => setTimeout(ok, 4)); } } await a; for (const m of mons) if (m.pres && !m.prouve) { m.direct = true; verifie(m); } choisit(p); avance(9); fontaines.maj(0, p); },
    maj(dt, camera) { commun.uTemps.value = (commun.uTemps.value + dt) % 1000; horloge += dt; joueur = camera; camera.getWorldPosition(v3); tour++; for (const m of mons) if (m.pres && !m.prouve && (m.essais < 4 || tour % 20 === 0) && verifie(m)) { choisit(v3); if (m.direct) { m.direct = false; avance(9); } } if (horloge > 0.25) { horloge = 0; if (!ctx.flux) flux.place(v3.x, v3.z); choisit(v3); } if (enFondu.size) avance(dt); if (!ctx.flux) flux.maj(3); fontaines.maj(dt, v3); },
    ambiance(e) { commun.uNuit.value = e.nuit ?? 0; fontaines.ambiance(e); },
    /** premier point touché : { t, x, y, z, nx, ny, nz, matiere, quoi: 'monument', cle } ou null */
    rayon: (o, d, portee) => volumes.rayon(o, d, portee),
    /** surface où l'on tient debout sous y (+ 0,55 m de marche) : { y, nx, ny, nz, matiere, cle } ou null */
    sol: (x, z, y, marche) => volumes.sol(x, z, y, marche),
    /** murs coupés à la hauteur y, autour du point : [[x0, z0, x1, z1]…] */
    murs: (x, z, r, y) => volumes.coupe(x, z, r, y),
    /** bords auxquels s'accrocher : [{ x0, y0, z0, x1, y1, z1, nx, nz (vers le vide), h (hauteur du mur dessous), cle }…] */
    rebords: (x, z, r) => volumes.rebords(x, z, r),
    dispose() { scene.remove(groupe); for (const m of mons) { oublie(m); oublieMoyen(m); } lot.dispose(); matLoin.dispose(); matMoyen.dispose(); reserve.dispose(); petite?.dispose(); table.dispose(); fontaines.dispose(); dec.fin(); },
  };
  if (R?.ambiance) api.ambiance(R.ambiance); return api;
}
