// Rendu du jeu : matériaux, lumière, ciel, ombres, nuit, pluie, effets, image finale. Voir docs/equipes/lumiere.md
import * as THREE from 'three';
import { creerUniformes } from './branche.js';
import { creerBruit } from './bruit.js';
import { creerMateriaux } from './materiaux.js';
import { creerOmbres } from './ombres.js';
import { creerLampes } from './lampes.js';
import { creerVoute } from './voute.js';
import { creerLueurs } from './lueurs.js';
import { creerCiel } from './ciel.js';
import { creerImage } from './image.js';
import { creerPluie } from './pluie.js';
import { toneDansMateriaux } from './developpe.js';
import { creerEclairs } from './effets/eclairs.js';
import { creerPlanches } from './effets/planches.js';
import { creerParticules } from './effets/particules.js';
import { creerDecalques } from './effets/decalques.js';
import { creerFiltres } from './effets/filtres.js';
import { creerCadence } from './cadence.js';
import { creerDoux } from './doux.js';
import { EXPLOSION } from './effets/recettes.js';
import * as glsl from './glsl.js';

export async function creerRendu({ canvas, niveau = 'haute', ambiance = 'apresmidi', base = '', mobile = false, ultra = /[?&]ultra/.test(globalThis.location?.search || '') }) {
  ultra = ultra && niveau === 'haute'; // « ultra » : le niveau haut, plus les reflets d'écran sur toutes les matières lisses, les ombres de contact, des pénombres et des rais plus fins
  const legere = niveau === 'legere'; if (legere) toneDansMateriaux();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: legere, preserveDrawingBuffer: true, powerPreference: 'high-performance', reversedDepthBuffer: true, stencil: false });
  const inverse = renderer.capabilities.reversedDepthBuffer === true; renderer.info.autoReset = false; renderer.toneMapping = legere ? THREE.CustomToneMapping : THREE.NoToneMapping; renderer.setClearColor(0x000000, 1);
  // une carte graphique simulée (nos essais) : les fautes des nuanceurs sont lues et rien n'est remis à plus tard ; sur une vraie, on ne demande rien, chaque question l'arrêterait
  const carte = (() => { try { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch { return ''; } })(), simulee = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(carte); renderer.debug.checkShaderErrors = simulee;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 16 / 9, inverse ? .12 : .2, 8000); camera.layers.enable(1);
  const U = creerUniformes(); U.lyBruit.value = creerBruit();
  /** R : tout ce que le jeu et les autres équipes utilisent */
  const R = {
    renderer, scene, camera, niveau, ultra, mobile, inverse, glsl, uniformes: U, carte, simulee,
    /** ce qui se dessine après la scène, sur l'image réunie (décalques, particules) : voir docs, « Effets » */ apres: new THREE.Scene(),
    ambiance: { nom: ambiance, nuit: 0, mouille: 0, pluie: 0, soleil: new THREE.Vector3(0, 1, 0) },
    /** vent au sol, en m/s (x est, z sud) */ vent: new THREE.Vector3(1.1, 0, .5),
    image: {}, echelle: niveau === 'haute' ? 1 : niveau === 'moyenne' ? .85 : 1, echelleMin: .6, dynamique: !/[?&]photo/.test(globalThis.location?.search || ''), vitesse: 0, temps: 0,
    /** relief du monde (monde.hAt), donné par le jeu : R.monde = W */ monde: null,
  };
  R.apres.matrixWorldAutoUpdate = true; R.doux = creerDoux(renderer, scene, camera);
  R.ombres = creerOmbres(renderer, niveau, U, inverse); R.ombres.etale = !simulee; R.filtres = creerFiltres(R, U);
  [R.mat, R.ciel] = await Promise.all([creerMateriaux({ renderer, niveau, base, U, inverse, reflets: niveau === 'haute', ultra, mobile, simulee }), creerCiel(R, U, { base, niveau, inverse, nom: ambiance })]);
  R.glsl = { ...glsl, DEFS: R.mat.prepare.defs.join('\n') + '\n' };
  R.lampes = creerLampes(R, U, niveau); R.voute = creerVoute(R, U, niveau); R.pluie = creerPluie(R, U, niveau); R.post = creerImage(R, U, niveau, inverse);

  R.lueurs = { maj() {} }; R.lueursPretes = creerLueurs(R, U, { base, niveau }).then((l) => { R.lueurs = l; if (l.n) { R.lampes.relais.value = 1; R.voute.clarte(); } }).catch((e) => console.warn('[rendu] lumières lointaines', e.message)); // arrivent quand elles arrivent : la partie n'attend pas

  // ---------- effets
  const eclairs = creerEclairs(U, niveau, () => R.temps), planches = creerPlanches(R, base, niveau), P = (R.particules = creerParticules(R, U, niveau, planches, R.post.profondeur || {})), Dq = (R.decalques = creerDecalques(R, U, niveau, R.post.profondeur || {})); P.decalques = Dq; R.eclairs = eclairs;
  P.sol = (x, z, y) => (R.monde?.hAt ? R.monde.hAt(x, z, y) : 0);
  planches.pret.then(async (ok) => { if (!ok || !planches.decalques) return; const [a, b] = await Promise.all([planches.pk.image('decalques.a', { imageOrientation: 'flipY' }), planches.pk.image('decalques.b', { imageOrientation: 'flipY', resizeWidth: 1024, resizeHeight: 1024, resizeQuality: 'high' }) /* relief et brillance : la moitié suffit, 17 Mo de moins */]); Dq.planche(a, b); planches.pk = null; }).catch((e) => console.warn('[rendu] planches d’effets', e.message)); R.effetsPrets = planches.pret;
  R.eclair = eclairs.eclair; R.filtre = R.filtres.regle; R.chaleur = R.filtres.chaleur;
  R.impact = (matiere, o) => { P.impact(matiere, o); return Dq.impact(matiere, o); };
  /** explosion toute faite : { x, y, z, rayon (m), force } ; éclair, boule de feu, poussière au ras du sol, brandons, colonne de fumée, brûlure, air chaud. Deux appels au même endroit en moins d'un quart de seconde n'en font qu'une. */
  const boums = []; R.explosion = (o) => {
    const r = Math.max(o.rayon ?? 5, 1), k = Math.min(r / 5, 2.4) * Math.sqrt(Math.min(o.force ?? 1, 2)), h = R.monde?.hAt ? R.monde.hAt(o.x, o.z, (o.y ?? 0) + 1) : 0, y = Math.max(o.y ?? h, h + .3 * k), bas = y - h < 2.2 * k + .6, q = Math.min(1.6, .55 + .45 * k); if (boums.some((b) => R.temps - b.t < .25 && Math.hypot(b.x - o.x, b.z - o.z) < 3)) return; boums.push({ x: o.x, z: o.z, t: R.temps }); if (boums.length > 8) boums.shift();
    R.eclair({ x: o.x, y: y + .9 * k, z: o.z, couleur: 0xffe2b0, rayon: 5.5 * r, intensite: 9 * k, duree: .13 }); R.eclair({ x: o.x, y: y + 1.8 * k, z: o.z, couleur: 0xff7a34, rayon: 4.6 * r, intensite: 4.2 * k, montee: .04, duree: .95, vacille: .3 });
    for (const [nom, e] of EXPLOSION) { if (!bas && nom === 'souffle') continue; const f = () => P.emet(nom, { x: o.x, y: (nom === 'souffle' ? h : y) + e.y * k, z: o.z, sol: h, n: (e.n ?? 1) * q, taille: (e.taille ?? 1) * k, force: (e.force ?? 1) * Math.sqrt(k), opacite: e.opacite }); if (e.t0) P.plusTard(e.t0, f); else f(); }
    if (bas) Dq.pose({ x: o.x, y: h, z: o.z, type: 'brulure', taille: 1.05 * r }); R.chaleur({ x: o.x, y, z: o.z, rayon: 1.6 * k, force: 1.2, duree: 5 }); };
  // --- intérieur : plus de ciel, une lumière d'ambiance, une exposition à soi
  const int = { k: 0, but: 0, vit: 2, coul: new THREE.Color(1, .95, .86), lum: .35, jour: 0, expo: 1 }; R.piece = int;
  R.interieur = (oui, o = {}) => { int.but = oui ? 1 : 0; int.vit = 1 / Math.max(o.duree ?? .5, 1e-3); if (oui) { const c = o.couleur ?? 0xfff0dc; if (Array.isArray(c)) int.coul.fromArray(c); else int.coul.set(c); int.lum = o.lumiere ?? .35; int.jour = o.jour ?? 0; int.expo = o.expo ?? 1; const b = o.boite || [-1e6, -1e6, -1e6, 1e6, 1e6, 1e6]; U.lyBoiteA.value.set(b[0], b[1], b[2]); U.lyBoiteB.value.set(b[3], b[4], b[5]); } if ((o.duree ?? .5) <= 0) int.k = int.but; };
  Object.defineProperty(R, 'dedans', { get: () => int.k });

  if (legere) renderer.setPixelRatio(1);
  let W = 1, H = 1, cumul = .016; const pos = new THREE.Vector3(1e9, 0, 0);
  /** change d'ambiance en `duree` secondes (0 = tout de suite). Rend une promesse : le ciel doit parfois être décodé. */
  R.regle = (nom, duree = 0) => R.ciel.regle(nom, duree);
  R.maj = (dt, cible) => {
    R.cadence.debut(); R.cadence.marque('ciel'); R.temps += dt; R.ciel.maj(dt, cible || camera.position); if (int.k !== int.but) int.k += Math.sign(int.but - int.k) * Math.min(Math.abs(int.but - int.k), int.vit * dt);
    const a = R.ambiance; U.lyTemps.value.set(R.temps, a.nuit, a.mouille, a.pluie); { const k = int.k * int.k * (3 - 2 * int.k), l = int.lum * .9; U.lyDedans.value.set(int.coul.r * l, int.coul.g * l, int.coul.b * l, k * (1 - int.jour)); R.image.expo *= 1 + (int.expo - 1) * k; }
    R.pluie.maj(dt); cumul += dt; P.avance(dt); 
  };
  // niveau léger : pas de relecture de l'image, donc l'oeil estime la clarté de la scène (ciel, soleil, lampes autour du regard, brouillard) et règle l'exposition comme aux autres niveaux
  let tOeil = 0; const reg = new THREE.Vector3(), clair = (c) => .2126 * c.x + .7152 * c.y + .0722 * c.z; R.oeil = 1; const oeil = (dt) => {
    if ((tOeil -= dt) > 0) return; tOeil = .15; const g = R.image, a = R.ambiance, p = camera.position; camera.getWorldDirection(reg);
    // neuf points du sol devant nous : ciel, soleil et lampes, en moyenne logarithmique comme aux autres niveaux (une seule lampe tout près ne doit pas noircir la rue)
    const amb = clair(U.lyCielC.value) * .45 * U.lyAmbiP.value.y + clair(U.lySoleilC.value) * Math.max(a.soleil.y, 0) * .5 * (a.nuit < .5 ? 1 : .3), reb = clair(U.lyRebond.value) * .25; let som = 0, pic = 0; for (const an of [-.5, 0, .5]) { const c = Math.cos(an), q = Math.sin(an), dx = reg.x * c - reg.z * q, dz = reg.x * q + reg.z * c; for (const d of [4, 10, 22]) som += Math.log(.34 * (amb + R.lampes.eclairement(p.x + dx * d, p.y - 1.7, p.z + dz * d)) / Math.PI + reb + 1e-5); if (a.nuit > .3) for (const d of [2.5, 7]) pic = Math.max(pic, R.lampes.eclairement(p.x + dx * d, p.y, p.z + dz * d)); }
    const surface = Math.exp(som / 9), Q = U.lyBrumeQ.value, br = 1 - Math.exp(-Q.x * 80 * Math.exp(-Q.y * Math.max(p.y + 6, 0))), vue = (surface + (clair(U.lyBrumeF.value) - surface) * br * .75) * (1 - int.k) + (.3 * int.lum + .02) * int.k;
    let v = Math.min(g.monte ?? 1.6, Math.max(.55, ((g.cle ?? .09) / Math.max(vue * .39, 1e-4)) ** ((R.expoAuto ?? g.vif ?? .45) * (1 + .3 * a.nuit)))) * (1 - .08 * a.nuit); /* sans exposition locale à ce niveau, l'oeil fait davantage la nuit : un mur sous sa lanterne ne brûle pas, une rue sombre se lit */ { const q = .42 * pic / Math.PI * g.expo * v; if (q > .32) v *= Math.max(.6, (.32 / q) ** .6); } /* un mur clair sous la lampe toute proche reste sous le blanc */ R.oeil += (v - R.oeil) * (dt > .3 || !oeil.vu ? 1 : .22); oeil.vu = true; };
  R.rend = () => {
    const dt = Math.min(cumul, 6), t = performance.now(); cumul = 0; if (R.doux.image()) { R.ombres.neuf = true; R.ombres.presque(); } if (derniere && t - derniere > 2) R.cadence.regle((t - derniere) / 1000); derniere = t; renderer.info.reset(); camera.updateMatrixWorld(); const saut = pos.distanceToSquared(camera.position) > 400; pos.copy(camera.position); if (saut) { R.post.oublie?.(); R.ombres.toutRefaire(); }
    { const n = Math.min(1, R.ambiance.nuit / .8), k = Math.max(n * n * (3 - 2 * n), int.k * .8); eclairs.maj(dt, camera.position, .045 + .30 * k); /* en plein jour, un tir ou une explosion n'ajoutent au mur d'en face qu'une à deux fois la lumière de l'ombre */ U.lyJourC.value = .14 + .86 * k; } P.remplit(); Dq.maj(dt, camera); R.filtres.maj(dt, camera);
    if (legere) oeil(dt); R.voute.maj(dt, camera, saut); R.lampes.maj(camera, R.ambiance.nuit); R.lueurs.maj(); R.ombres.prepare(camera, R.ambiance.soleil, false, dt); R.ombres.actif = true;
    // rien n'a été dessiné depuis un moment (chargement, saut, essai sans image) : l'occlusion et les reflets lisent l'image d'avant, on en dessine donc une première pour rien
    if (!legere && (saut || (dt > .3 && simulee))) { R.post.oublie(); R.post.rend(0); R.ombres.liste = []; }
    R.post.rend(dt); R.ombres.actif = false; R.cadence.fin();
  };
  R.taille = (w, h) => { W = w; H = h; renderer.setSize(legere ? Math.round(w * R.echelle) : w, legere ? Math.round(h * R.echelle) : h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); R.post.taille(w, h); R.ombres.toutRefaire(); };
  // --- définition dynamique (voir cadence.js)
  R.echelleMax = R.echelle; const regleEchelle = (e) => { R.echelle = Math.round(e * 50) / 50; if (legere) renderer.setSize(Math.round(W * R.echelle), Math.round(H * R.echelle), false); else R.post.redim(); };
  let derniere = 0; R.cadence = creerCadence(R, regleEchelle);
  /** 0 : tout ; 1 : rais de lumière coupés, ciel et ombres lointaines plus lents ; 2 : deuxième cascade une image sur deux. Jamais le nombre de points par pixel : sur un Mac, le changer refait tous les programmes (plusieurs secondes d'arrêt). */
  R.allege = (k) => { R.ombres.lenteur = k; R.ciel.lenteur = k; if (R.post.rayons) R.post.rayons.coupe = k > 0; };
  /** avant la partie : fabrique et emploie une fois tout ce que contient la scène, visible ou non (image, ombres, vue du dessus, effets, traitement d'image, de jour comme de nuit). Ensuite, ce qui arrive de neuf ne fige plus rien (voir doux.js). */
  R.precompile = async (avance = () => {}) => {
    const c = renderer.getRenderTarget(), T = R.post.cibleScene, act = R.ombres.actif, om = scene.overrideMaterial, coin = (rt, f) => { if (!rt) { const v = renderer.getViewport(new THREE.Vector4()); renderer.setRenderTarget(null); renderer.setViewport(0, 0, 8, 8); f(); renderer.setViewport(v); return; } const v = rt.viewport.clone(); rt.viewport.set(0, 0, 8, 8); renderer.setRenderTarget(rt); f(); rt.viewport.copy(v); };
    const passeImage = (l, lum) => { scene.children = [...lum, ...l]; coin(T, () => renderer.render(scene, camera)); };
    try {
      R.ombres.actif = false; renderer.setRenderTarget(T); renderer.compile(new THREE.Object3D(), camera, scene); // compte les lumières avant la première ombre
      R.doux.emploie = !mobile; await R.doux.repete([ // les ombres d'abord : l'image les lit
        (l, lum) => { scene.children = lum; R.ombres.repetition = l; coin(T, () => renderer.render(scene, camera)); },
        passeImage,
        (l, lum) => { scene.children = [...lum, ...l]; const e = scene.environment, b = scene.background; scene.background = null; scene.overrideMaterial = R.voute.matiere; coin(R.voute.a, () => renderer.render(scene, camera)); scene.overrideMaterial = om; scene.environment = e; scene.background = b; },
      ], (f) => avance(f * .8));
      renderer.setRenderTarget(T); await renderer.compileAsync(R.apres, camera); await R.post.precompile?.();
    } finally { scene.overrideMaterial = om; R.ombres.repetition = null; R.ombres.actif = act; renderer.setRenderTarget(c); R.ombres.toutRefaire(); R.doux.actif = R.doux.force ?? !simulee; }
    if (!simulee) {
      const mesure = () => R.cadence.etalonne(() => { R.maj(1 / 60); R.rend(); }), ms = mesure();
      // carte modeste (plus de 25 ms par image) : deux points par pixel au lieu de quatre, 10 ms de moins sur le petit Mac d'essai ; choisi ici une fois pour toutes, tout est réemployé derrière l'écran de chargement
      if (!legere && R.dynamique && T.samples > 2 && ms > 1500 * R.cadence.cible) { const e = scene.children, act2 = R.ombres.actif; try { R.ombres.actif = false; R.post.echantillons(2); await R.doux.repete([passeImage]); } finally { scene.children = e; R.ombres.actif = act2; renderer.setRenderTarget(c); R.ombres.toutRefaire(); } mesure(); }
    }
    setTimeout(() => R.mat.serre.depart(), 2500);
  };
  return R;
}
