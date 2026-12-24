// Le jeu assemblé : monde, modules d'affichage, joueur, véhicules, loi, missions, systèmes des équipes, caméra.
// Une seule boucle, `jeu.pas(dt)` ; aucune dépendance à la page : sert aussi au labo (lab/jeu.js) et sous Node (tools/sims/).
import * as THREE from 'three';
import { Bus } from '../coeur/bus.js';
import { Entites } from '../coeur/entites.js';
import { Flux } from '../coeur/flux.js';
import { compteEnvois } from '../coeur/envois.js';
import { lotsDroits, tournantes, reglage as reglageLots } from '../coeur/lots.js';
import { chargeIndex } from '../core/index_ville.js';
import { creerMonde } from './monde.js';
import { chargeModules } from './modules.js';
import { Systemes } from './systemes.js';
import { creerParc } from './parc.js';
import { FICHES } from './conduite.js';
import { Circulation } from './circulation.js';
import { Stationnement } from './stationnement.js';
import { Pilotes } from './pilotes.js';
import { Vehicules } from './vehicules.js';
import { creerJoueur } from './joueur.js';
import { Invites, invitesDeBase } from './invites.js';
import { Obstacles } from './obstacles.js';
import { Parapets } from './parapets.js';
import { Souterrains } from './souterrains.js';
import { Temps } from './temps.js';
import { Loi, decrit } from './loi/loi.js';
import { Sante, Renverse } from './sante.js';
import { Civils } from './civils.js';
import { Bilan } from './bilan.js';
import { Camera } from './camera.js';
import { Occupants, brancheFoule } from './apied.js';
import { Partie } from './partie.js';
import { Reperes } from './reperes.js';
import { Regulateur } from './regulateur.js';
import { Mesure } from './mesure.js';
import { Dialogues } from './dialogues.js';
import { Objets } from './objets.js';
import { Combats } from './combats.js';
import { muette } from './interface/muette.js';
import { pointSur } from './outils.js';
export { NOMS_AMBIANCES } from './temps.js';

const NIV = { haute: { trafic: 60, garees: 230, rayon: 165, foule: 1.25 }, moyenne: { trafic: 34, garees: 150, rayon: 145, foule: 1.35 }, legere: { trafic: 16, garees: 85, rayon: 115, foule: 1.4 }, mobile: { trafic: 13, garees: 60, rayon: 95, foule: 1.3 }, economie: { trafic: 9, garees: 28, rayon: 70, foule: 0.8 } }; // voitures au plus, voitures garées au plus et jusqu'où (m), part de l'effectif de passants du niveau
const ORDRE = ['sol', 'eau', 'facades', 'boutiques', 'monuments', 'vegetation', 'mobilier', 'vehicules', 'gens'];
const t4 = [0, 0, 0, 0], v3 = new THREE.Vector3();
/** fait avancer chargements et fabrications quand la boucle ne tourne pas : démarrage, pause, essais */
function pompe(jeu) { const h = setInterval(() => { if (performance.now() - jeu.tImage > 200) jeu.flux.maj(jeu.pret ? 8 : 14); }, 8); h.unref?.(); return () => clearInterval(h); }

/** place de départ : la dernière position (la voiture sur la rue la plus proche si l'on était à pied, à l'écart), sinon une rue au nord de Bellecour */
function depart(W, save, prologue) {
  if (prologue) { const q = W.surRue(95.7, -1341.4, 260); pointSur(q.e.pts, q.e.cum, q.s, t4); return { x: t4[0], z: t4[1], cap: Math.atan2(t4[2], t4[3]), pied: { x: 95.7, z: -1341.4, cap: 1.8 } }; }      // l'histoire commence rue René-Leynaud : on ne charge que ce quartier
  if (save.pos && save.pos.every(Number.isFinite) && W.dedans(save.pos[0], save.pos[1], 5)) {
    const [x, z, cap] = save.pos, ici = W.reseau.proche(x, z, 20, (e) => e.t <= 7), q = W.surRue(x, z, 260); if (!save.pied && ici && ici.d < ici.e.width / 2 + 0.6) return { x, z, cap }; if (q) { pointSur(q.e.pts, q.e.cum, q.s, t4); const d = Math.hypot(t4[0] - x, t4[1] - z), c = Math.atan2(t4[2], t4[3]), o = q.e.o ? 0 : Math.min(2.2, q.e.width / 4); return { x: t4[0] - Math.cos(c) * o, z: t4[1] + Math.sin(c) * o, cap: c, pied: save.pied && !W.batimentA(x, z) && !W.surEau(x, z) && d < 200 ? { x, z, cap } : null }; }
  }
  const q = W.surRue(20, -118); pointSur(q.e.pts, q.e.cum, q.e.len / 2, t4); return { x: t4[0], z: t4[1], cap: Math.atan2(t4[2], t4[3]) };
}

export async function creerJeu({ R, base = '', niveau = 'haute', ouvrier, save = { money: 0, runs: 0 }, ecrit = () => {}, etape = () => {}, choix = {}, reglages = {}, limite, assemble = null, ville = false, mobile = false, economie = false, prologue = false }) {
  const Q = mobile ? (economie ? NIV.economie : NIV.mobile) : NIV[niveau] || NIV.haute, { scene, camera } = R, mesure = new Mesure(R), bus = new Bus(), entites = new Entites(bus), flux = new Flux();
  const J = { x: 0, y: 0, z: 0, cap: 0, v: 0, vx: 0, vz: 0, pied: false, glisse: 0, ayl: 0, modele: save.car || 'berline', casse: 1, L: 4.5, l: 1.8, joueur: true, rapport: 1, regime: 0, boost: 1, vf: 0, heurte: false, entite: null };
  const jeu = { /** lieux et applications ajoutés par les équipes : voir docs/equipes/jeu.md, § 7 */ epingles: [], applis: [], bus, entites, flux, R, J, mesure, scene, camera, niveau, mobile, economie: mobile && economie, THREE, save, reglages, choix, ui: muette(), son: null, entrees: null, pause: false, pret: false, temps: 0, tImage: -1e9, vitesse: 1, heure: 14, jour: save.jour || 1, ambiance: 'apresmidi', cycle: true, libre: null, photo: null, cameraPrise: null, pharesVoulus: -1, chocPolice: 0, instantane: false, ev: null, /** 0 = lundi */ get jourSemaine() { return (this.jour + 1) % 7; } };
  const coeurs = globalThis.navigator?.hardwareConcurrency || 6;
  compteEnvois(R.renderer?.getContext?.(), flux); const lots = !/[?&]lots=0/.test(globalThis.location?.search || ''); jeu.lots = reglageLots; if (lots) lotsDroits(R.renderer); let tTourne = 5, pair = true; const arretePompe = pompe(jeu); etape('Plan de la ville', 0.03); const index = (jeu.index = await chargeIndex(base));
  const W = (jeu.W = await creerMonde({ base, etape, flux, index, ville })); W.joueur = J;
  const ctx = (jeu.ctx = { THREE, R, renderer: R.renderer, scene, camera, mat: R.mat, niveau, mobile, monde: W, base, ouvrier, boutiques: false, bus, flux, index, jeu });
  // les façades laissent la bande du rez-de-chaussée aux boutiques si ce module existe
  if (choix.boutiques !== false) ctx.boutiques = await import('../boutiques/index.js').then((m) => !!m.creer).catch(() => false);
  const part = depart(W, save, prologue); flux.place(part.x, part.z); if (W.secteurs) { etape('Immeubles autour de toi', 0.14); await W.secteurs.pret(part.x, part.z, 600); } J.x = part.x; J.z = part.z; J.cap = part.cap;
  camera.position.set(part.x - Math.sin(part.cap) * 7, W.h(part.x, part.z) + 2.5, part.z - Math.cos(part.cap) * 7);
  const M = (jeu.M = await chargeModules(ctx, { avance: (t, f) => etape(t, 0.15 + f * 0.7), choix, limite }));
  W.modules = M; etape('Mise en route de la circulation', 0.88); void W.gpsPied;
  /* tunnels et trémies : ouverts quand le sol dessiné les perce */ if (M.sol?.version === 2 && M.sol.tunnels) flux.telecharge(`${base}ville/relief/tunnels.json`, { cle: 'tunnels', priorite: 4 }).then((b) => (W.souterrains = new Souterrains().charge(JSON.parse(new TextDecoder().decode(b))))).catch((e) => console.warn('[jeu] tunnels', e.message));

  // ---------- véhicules, joueur
  const parc = (jeu.parc = creerParc(M.vehicules)), garees = (jeu.garees = new Stationnement({ W, parc, max: Q.garees, rayon: Q.rayon })), circulation = (jeu.circulation = new Circulation({ W, parc, nombre: Q.trafic })), pilotes = (jeu.pilotes = new Pilotes({ W, parc })); circulation.premier = true; jeu.regulateur = new Regulateur(jeu); await garees.prepare({ index, flux, base }).catch((e) => console.error('[jeu] stationnement', e.stack || e));
  const vehicules = (jeu.vehicules = new Vehicules(jeu, { circulation, garees, pilotes })), cam = (jeu.cam = new Camera(camera, W)), reperes = (jeu.reperes = new Reperes(ctx));
  const figes = new Set(); jeu.bloque = (c = 'jeu') => figes.add(c); jeu.debloque = (c = 'jeu') => figes.delete(c); jeu.verrous = () => [...figes]; Object.defineProperty(jeu, 'figeUi', { get: () => figes.size > 0, set: (v) => (v ? figes.add('jeu') : figes.delete('jeu')) });
  const invites = (jeu.invites = new Invites(jeu)), joueur = (jeu.joueur = await creerJoueur(jeu, part)), { marcheur, V } = joueur, occupants = (jeu.occupants = new Occupants(M.gens, parc, niveau));
  const loi = (jeu.loi = new Loi(jeu)), police = (jeu.police = loi.police), civils = (jeu.civils = new Civils(jeu)), renverse = (jeu.renverse = new Renverse(jeu)); jeu.armeVisible = () => !!jeu.systemes.get('armes')?.armeVisible?.();
  pilotes.pousse = joueur.pousse; pilotes.autour = (x, z, r, out) => vehicules.pres(x, z, r, null, out); pilotes.vu = (x, z) => { const c = camera.position, dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), m = camera.matrixWorld.elements; return d < 150 && (d < 14 || (-m[8] * dx - m[10] * dz) / d > 0.35) && W.voit(c.x, c.z, x, z); }; /* le joueur voit-il cet endroit ? */ pilotes.heurt = (v, t) => { if (t.a === vehicules.joueur) { cam.secoue(t.force * 0.05); jeu.son?.('choc', Math.min(1, t.force / 14)); V.vx += Math.sin(v.cap) * t.force * 0.12; V.vz += Math.cos(v.cap) * t.force * 0.12; } };

  // ---------- temps qu'il fait
  const temps = (jeu.horloge = new Temps(jeu)); jeu.regleAmbiance = (nom, s) => temps.regle(nom, s); jeu.regleHeure = (h, s) => temps.regleHeure(h, s); Object.defineProperty(jeu, 'tCycle', { get: () => temps.t, set: (v) => (temps.t = v) });
  const systemes = (jeu.systemes = new Systemes(jeu)); jeu.ambianceModules = () => { for (const k of ORDRE) M[k]?.ambiance?.(R.ambiance); systemes.ambiance(R.ambiance); };
  let tRalenti = 0; jeu.ralenti = (k = 0.25, s = Infinity) => { jeu.vitesse = k; tRalenti = s; };
  jeu.sauve = () => { save.heure = +jeu.heure.toFixed(2); save.jour = jeu.jour; save.gilet = Math.round(J.entite.gilet); systemes.sauve(save); bus.emet('sauve', { save }); ecrit(); };

  // ---------- partie : argent, missions, garages
  const partie = (jeu.partie = new Partie({ W, J, police, circulation, save, ecrit: jeu.sauve, ui: jeu.ui, son: (...a) => jeu.son?.(...a), ui3d: reperes, monte: {
    maVoiture: () => joueur.maVoiture(), couleur: (h) => { if (jeu.perso) vehicules.peint(jeu.perso, h); }, regle: (v, n) => vehicules.regle(v, n),
    depose: (m, c, p) => vehicules.cree({ modele: m, couleur: c, x: p.x - Math.cos(p.cap) * 1.2, z: p.z + Math.sin(p.cap) * 1.2, cap: p.cap, mission: true }), existe: (v) => vehicules.existe(v), rends: (v) => { const p = { x: V.x, z: V.z, cap: V.cap, y: V.y }; if (vehicules.joueur === v) { joueur.laisse(); vehicules.retire(v); } joueur.maVoiture(p); },
    remorque: () => { const s = V.sur; joueur.pose(s.x, s.z, s.cap, s.y); V.fige = 1.6; cam.saut = true; } } }));
  if ('quand' in M.vehicules) M.vehicules.quand = (e, porteur) => vehicules.evenement(e, porteur); pilotes.heurtMur = (v, k, n) => { if (n) joueur.bosse(v, n[0], n[1], -n[0] * v.L * 0.45, -n[1] * v.L * 0.45, k, null); };
  Object.defineProperty(partie, 'ui', { get: () => jeu.ui }); partie.jeu = jeu; jeu.dialogues = new Dialogues(jeu); jeu.objets = new Objets(jeu); jeu.combats = new Combats(jeu); const bilan = (jeu.bilan = new Bilan(jeu));
  reperes.garage(partie.garages); reperes.porte(partie.traboules); W.secteurs?.quandMonte.push((q) => partie.recale(q)); reperes.fabriqueClient = (p) => client(M.gens, W, p); joueur.maVoiture(part); joueur.installe(); joueur.pose(part.x, part.z, part.cap); if (part.pied) joueur.tp(part.pied.x, part.pied.z, part.pied.cap, { pied: true }); invitesDeBase(jeu);
  V.poteaux = (q, dx, dz, v) => { q.tombe = true; (q.renverse || M.mobilier.renverse)?.(q.o || q, dx, dz, v); jeu.son?.('metal'); };
  const sante = (jeu.sante = new Sante(jeu));
  loi.quand = {
    etoiles: (n, r) => { jeu.ui.etoiles?.(n, loi.etat); if (r) jeu.ui.toast(r); if (n) jeu.son?.('alerte'); }, seme: () => { jeu.ui.toast('Tu as semé la police.'); jeu.ui.etoiles?.(0); }, vu: () => {},
    perdu: (s) => jeu.ui.toast(s.vehicule && !J.pied && s.plaque === J.vehicule?.plaque ? `Ils t’ont perdu. Ils cherchent ta voiture : ${decrit(s.vehicule)}.` : 'Ils t’ont perdu de vue. Reste caché, ou change d’allure.', 5),
  };
  circulation.quandKlaxon = (c) => jeu.son?.('klaxon', c.x, c.z, c.modele);

  let tPanique = -9; const panique = (x, z, r) => { if (jeu.temps - tPanique < 0.4) return; tPanique = jeu.temps; circulation.panique(x, z, r); }; bus.on('tir', (e) => panique(e.x, e.z, Math.min(60, (e.bruit || 80) * 0.5))); bus.on('explosion', (e) => { tPanique = -9; panique(e.x, e.z, 85); });

  // ---------- actions du joueur
  jeu.klaxonne = () => { jeu.son?.('klaxonMoi'); circulation.klaxonne(J.x, J.z); for (const g of M.gens.foule?.proches?.(J.x, J.z, 12) || []) g.fuite = 0.6; bus.emet('bruit', { x: J.x, z: J.z, rayon: 30, genre: 'klaxon' }); };
  jeu.remet = () => { if (J.pied) return; const s = V.sur; if (V.vitesse > 6) { jeu.ui.toast('Ralentis avant de remettre la voiture sur la route.'); return; } const q = W.surRue(V.x, V.z, 60); if (q && Math.hypot(s.x - V.x, s.z - V.z) > 60) { pointSur(q.e.pts, q.e.cum, q.s, t4); joueur.pose(t4[0], t4[1], Math.atan2(t4[2], t4[3])); } else joueur.pose(s.x, s.z, s.cap, s.y); cam.saut = true; };
  jeu.monteDans = (v) => civils.monte(v);
  jeu.invite = () => invites.cherche(); jeu.action = () => invites.agit() || joueur.quitte();
  jeu.phares = () => { jeu.pharesVoulus = jeu.pharesVoulus === -1 ? (R.ambiance.nuit > 0.3 ? 0 : 1) : -1; };
  jeu.tp = async (x, z, cap = 0, o = {}) => { flux.place(x, z); await (W.secteurs ? W.secteurs.pret(x, z, 380) : W.relief.prepare?.(x, z, 300)); joueur.tp(x, z, cap, o); flux.place(x, z); };
  jeu.fiches = FICHES;
  /** autres façons de se déplacer : jeu.physiques.bateau = { pas(V, dt, cmd) -> événement } ; la clé est modeles[nom].physique ; V garde les champs de Voiture (conduite.js) */
  jeu.physiques = {};

  // ---------- autour du joueur
  /** en quittant une pièce, on est dehors : jamais dans l'épaisseur d'un immeuble (portes de métro, halls) */
  let dehors = 0, tVoile = 1; bus.on('quitte', () => (dehors = 0.2));
  /** le joueur est passé sous la ville (trou du sol, tablier traversé) : plus rien sous les pieds, bien plus bas que le terrain, hors tunnel et hors de l'eau. On le remet sur la rue la plus proche, sous un fondu */
  let tCreux = 0, tRepeche = 0; const repeche = (dt) => {
    if ((tCreux -= dt) > 0) return; tCreux = 0.5; if (W.salle || jeu.libre || jeu.sceneActive || V.coule > 0 || systemes.get('vehicules')?.rails?.dans) { tRepeche = 0; return; }
    const sol = W.relief.solAt(J.x, J.z), d = M.sol?.hauteur?.(J.x, J.z, J.y + 0.6), porte = d !== null && d !== undefined && d > J.y - 2.5, bas = J.y < sol - 3.5 && !porte && (W.souterrains?.sol(J.x, J.z, J.y) ?? null) === null && W.niveauEau(J.x, J.z) === null; if (!bas) { tRepeche = 0; return; }
    if (++tRepeche < 4) return; tRepeche = -6; const q = jeu.partie?.accroche(J.x, J.z, J.pied); if (!q) return; console.warn('[jeu] repêché en', J.x.toFixed(1), J.z.toFixed(1), 'à', J.y.toFixed(1), 'pour un sol à', sol.toFixed(1)); const pose = () => joueur.tp(q.x, q.z, q.cap, { pied: J.pied }); if (jeu.ui.fondu) jeu.ui.fondu('', pose, 0.35); else pose();
  };
  const ressort = () => { if (!J.pied || W.salle || !W.batimentA(J.x, J.z)) return; for (let r = 1; r < 30; r += 0.75) for (let k = 0; k < 16; k++) { const a = J.cap + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.3927, x = J.x + Math.sin(a) * r, z = J.z + Math.cos(a) * r; if (W.batimentA(x, z) || W.surEau(x, z) || W.batimentA(x + Math.sin(a) * 0.6, z + Math.cos(a) * 0.6)) continue; const h = W.h(x, z, J.y); if (Math.abs(h - J.y) > 1.6) continue; joueur.tp(x, z, a, { pied: true }); return; } };
  /** ce que la rue cache n'est plus dessiné, ombres gardées (FAÇADES-3D) : objets immobiles des autres modules, relus toutes les deux secondes car les groupes grandissent */
  const voile = (dt) => { if ((tVoile -= dt) > 0) return; tVoile = 2; const F = M.facades; if (!F?.voileTout) return; for (const n of ['boutiques', 'monuments', 'mobilier', 'vegetation', 'sol']) { const g = M[n]?.groupe || M[n]?.racine; if (g) try { F.voileTout(g); } catch (e) { console.warn('[jeu] voile', n, e.message); F.voileTout = null; return; } } };
  const obstacles = (jeu.obstacles = new Obstacles(jeu)), parapets = new Parapets(jeu), foule = brancheFoule(jeu, M.gens, Q), vue = { x: 0, z: 0, fx: 0, fz: 1 };
  const autour = (dt, ev) => {
    mesure.debut('circulation'); camera.getWorldDirection(v3); { const l = Math.hypot(v3.x, v3.z) || 1; vue.x = camera.position.x; vue.z = camera.position.z; vue.fx = v3.x / l; vue.fz = v3.z / l; } garees.maj(dt, J); garees.glisse(dt, circulation);
    const ob = circulation.obstacles; ob.length = 0; for (const c of garees.l) if ((c.choc || typeof c.cle !== 'number') && Math.abs(c.x - J.x) < 160 && Math.abs(c.z - J.z) < 160) ob.push(c); if (vehicules.joueur) ob.push(vehicules.joueur); const si = circulation.sirenes; si.length = 0; for (const c of pilotes.l) { ob.push(c); if (c.gyro && c.v > 5) si.push(c); }
    const G = circulation.gens; G.length = 0; if (J.pied) G.push(J); if (M.gens.foule?.gens) for (const p of M.gens.foule.gens) if (p.q?.type === 'passage' && Math.abs(p.x - J.x) < 90 && Math.abs(p.z - J.z) < 90) G.push(p);
    circulation.heure = garees.heure = jeu.heure; circulation.nuit = R.ambiance.nuit; circulation.densite = (1 - R.ambiance.nuit * 0.4) * (jeu.densiteCirculation ?? 1); circulation.maj(dt, J, vue); feux(); mesure.fin();
    mesure.debut('pilotes'); pilotes.adherence = V.adherence; pilotes.maj(dt); vehicules.maj(dt); renverse.maj(); mesure.fin();
    mesure.debut('loi'); accrochages(ev); civils.maj(dt); if (loi.maj(dt) === 'arrete') { ev.arrete = true; sante.arrete(); } sante.maj(dt); mesure.fin();
  };
  /** percuter quelqu'un : une affaire de police si c'est la police, de constat sinon */
  const accrochages = (ev) => {
    const t = ev.touche; if (jeu.chocPolice > 3.5) loi.crime({ type: 'choc', x: J.x, z: J.z, gravite: 1.6, victime: { genre: 'police', camp: 'police' } }); jeu.chocPolice = 0; if (!t || J.pied || t.force < 4) return;
    const v = t.a; if (v.garee || v.police || v.etat !== 'roule') { if (v.garee && t.force > 7) loi.crime({ type: 'choc', x: v.x, z: v.z }); return; } if (t.force > 6.5) loi.crime({ type: 'choc', x: v.x, z: v.z, victime: v.entite }); if (v.conducteur && !v.sorti && Math.random() < 0.5) { v.sorti = true; v.colere = 1.2; }
  };
  let feuVu = null, orangeVu = null; const feux = () => { const F = M.mobilier.feux; if (!F?.regle || (feuVu === circulation.vert && orangeVu === circulation.orange)) return; feuVu = circulation.vert; orangeVu = circulation.orange; for (const f of W.reseau.feux) F.regle(f.id, circulation.etatFeu(f.phase)); };

  const placeCamera = (dt, brut, reg) => {
    const P = jeu.photo?.ouvert ? jeu.photo : null, E = joueur.E;
    if (jeu.libre) { const l = jeu.libre; camera.up.set(0, 1, 0); camera.position.set(l[0], l[1], l[2]); camera.lookAt(l[3], l[4], l[5]); if (l[6]) camera.fov = l[6]; camera.updateProjectionMatrix(); }
    else if (P) P.camera(camera, reg, brut); else if (jeu.cameraPrise) { jeu.cameraPrise(camera, dt, brut); camera.updateProjectionMatrix(); }
    else if (jeu.camGarage) { const g = (jeu.angG = (jeu.angG || 0) + brut * 0.22); camera.position.set(E.x + Math.sin(g) * 5.4, E.y + 1.35, E.z + Math.cos(g) * 5.4); v3.set(E.x, E.y + 0.62, E.z); camera.up.set(0, 1, 0); camera.lookAt(v3); camera.translateX(-1.15); camera.fov = 38; camera.updateProjectionMatrix(); }
    else if (J.pied) { marcheur.camera?.(camera, dt); cam.transition(dt); camera.updateProjectionMatrix(); } else { if (jeu.entrees) cam.regard(reg.x, reg.y); cam.maj(dt, E); }
  };
  const ev = (jeu.ev = { impact: 0, eau: false, arrete: false, photo: null, touche: null }), reg0 = { x: 0, y: 0 };

  // ---------- une image
  jeu.pas = (dt, brut = dt) => {
    jeu.tImage = performance.now(); if (tRalenti > 0 && jeu.vitesse !== 1 && (tRalenti -= brut) <= 0) jeu.vitesse = 1; dt *= jeu.vitesse; jeu.temps += dt; ev.impact = 0; ev.eau = ev.arrete = false; ev.touche = null; ev.photo = jeu.photoPrise || null; jeu.photoPrise = null;
    mesure.debut('commandes'); const En = jeu.entrees; En?.litManette(); const reg = En ? En.regard(brut) : reg0; mesure.fin();
    mesure.debut('physique'); joueur.physique(dt, jeu.pilote ? jeu.pilote(dt) : En && !jeu.figeUi ? En.conduite() : null, ev); joueur.avance(dt, reg); joueur.traces(dt); entites.maj(); mesure.fin();
    autour(dt, ev); obstacles.maj(dt); parapets.maj(dt); if (dehors > 0 && (dehors -= dt) <= 0) ressort(); repeche(dt); voile(dt); W.reseau.sousTerre = !!W.souterrains && !W.salle && W.souterrains.sol(J.x, J.z, J.y) !== null && W.relief.solAt(J.x, J.z) > J.y + 2; mesure.debut('missions'); invites.maj(dt); partie.maj(dt, ev); jeu.dialogues.maj(dt); jeu.objets.maj(dt); bilan.maj(dt); reperes.cache = !!(jeu.sceneActive || jeu.photo?.ouvert); reperes.maj(dt, J, R.ambiance.nuit); mesure.fin();
    if (jeu.acteurs?.secours) jeu.acteurs.maj(dt); jeu.combats.maj(dt); systemes.maj(dt); temps.maj(dt); mesure.debut('camera'); placeCamera(dt, brut, reg); mesure.fin();
    if (foule) foule(dt); else if (M.gens.secours) M.gens.foule.regle({ joueur: J, menace: !J.pied ? { x: J.x, y: J.y, z: J.z, vx: J.vx, vz: J.vz, v: J.v } : null });
    mesure.debut('conducteurs'); occupants.maj(dt, circulation.cars, camera, pilotes.l); mesure.fin();
    for (const nom of ORDRE) { const mo = M[nom]; if (!mo) continue; mesure.debut(nom); mo.maj(dt, camera); mesure.fin(); }
    mesure.debut('flux'); flux.place(J.x, J.z); W.secteurs?.maj(J.x, J.z); flux.plafond = flux.ouvert || !jeu.pret ? 0 : mobile ? 3e6 : 4e6; flux.simultanes = flux.ouvert || !jeu.pret ? 6 : coeurs > 6 ? 5 : coeurs > 4 ? 3 : 2; /* chaque fichier reçu occupe un ouvrier : sur une petite machine, trop d'un coup prennent le processeur au jeu */ if (lots && jeu.pret && jeu.temps > tTourne) { tTourne = jeu.temps + (pair ? 1.5 : 45); pair = !pair; const nImages = jeu.nImages; flux.tache(function* () { tournantes(R, scene, nImages); }, { nom: 'tournantes' }); } flux.maj(flux.ouvert || (brut > 0.024 ? 1.5 : 3.5)); mesure.fin();
    mesure.debut('lumière'); v3.set(J.x, J.y + 0.7, J.z); { const v = J.pied || jeu.libre || jeu.photo || jeu.cameraPrise ? 0 : J.v; if (typeof R.vitesse === 'function') R.vitesse(v); else R.vitesse = v; R.distanceNette = camera.position.distanceTo(v3) + J.L * 0.6 + 0.4; /* le flou de vitesse épargne la voiture */ } R.maj(dt, jeu.libre ? v3.set(jeu.libre[3], jeu.libre[4], jeu.libre[5]) : v3); mesure.fin();
    return ev;
  };
  jeu.nImages = 0; jeu.rend = () => { jeu.nImages++; mesure.debut('dessin'); jeu.photo?.expose?.(R); R.rend(); mesure.fin(); };
  /** attend que tout soit monté autour du point (chargement, téléportation, photos) */
  /** sous un écran noir, après un déplacement : attend que l'image soit complète (nuanceurs de R.doux, façades autour du joueur), `max` secondes au plus. Le noir a le droit de prendre du temps, le jeu non : budgets grands ouverts jusqu'au bout */
  jeu.arrive = async (max = 5) => {
    const D = R.doux, F = M.facades, t0 = performance.now(), dors = (ms) => new Promise((r) => setTimeout(r, ms)); let b = null; if (D?.pret) { b = [D.budget, D.premiers]; D.budget = 250; D.premiers = 30; } flux.ouvert = 24;
    try { await dors(80); while (performance.now() - t0 < max * 1000) { const q = F?.retard?.(110); if (!q || !(q.secteurs || q.immeubles)) break; await dors(60); } if (D?.pret) await D.pret(Math.max(1, max - (performance.now() - t0) / 1000)); } catch (e) { console.warn('[jeu] arrivée', e.message); } finally { if (b) [D.budget, D.premiers] = b; flux.ouvert = 0; }
  };
  jeu.force = async (p = J, avance) => { const q = new THREE.Vector3(p.x, p.y || 0, p.z), c0 = camera.position.clone(); flux.place(q.x, q.z); await (W.secteurs ? W.secteurs.pret(q.x, q.z, 380) : W.relief.prepare?.(q.x, q.z, 300)); for (const n of ORDRE) if (M[n].force || M[n].pret) try { await (M[n].force ? M[n].force(q, avance) : M[n].pret(q.x, q.z)); } catch (e) { console.warn('[jeu] force', n, e.message); } camera.position.copy(c0); };
  jeu.dispose = () => { arretePompe(); systemes.dispose(); for (const k of ORDRE) M[k]?.dispose?.(); };
  // l'interface, les commandes et le son existent avant les systèmes des équipes : ils peuvent s'en servir dès leur création
  assemble?.(jeu); jeu.ambianceModules(); etape('Les équipes se mettent en place', 0.9); await systemes.monte({ choix }); if (!jeu.acteurs) jeu.acteurs = new (await import('./secours/acteurs.js')).Acteurs(jeu); jeu.pret = true; bus.emet('pret', {});
  return jeu;
}

/** client qui attend au bord du trottoir et fait signe */
function client(G, W, p) {
  if (!G.figures?.cree) return null; const l = G.info.avatars.filter((a) => !a.role), a = l[Math.floor(Math.random() * l.length)], f = G.figures.cree({ avatar: a.id, habits: { manteau: 1 } }); if (!f) return null; const s = Math.sin(p.cap || 0), c = Math.cos(p.cap || 0), q = W.reseau.proche(p.x, p.z, 20), o = (q ? q.e.width / 2 : 2.5) + 0.8; f.x = p.x - c * o; f.z = p.z + s * o; f.y = W.h(f.x, f.z); f.cap = (p.cap || 0) + Math.PI / 2; f.etat.joue('salue', { t: 0 }); return { f, retire: () => G.figures.retire(f) };
}
