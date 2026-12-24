// Véhicule du joueur : modèle détaillé (deux appels de dessin : tôle et roues, vitres), portes, volant, suspension roue par roue, feux, casse.
import { habille, repeint } from './atelier.js';
import * as THREE from 'three';
import { meteo } from './matieres.js';
import { Reserve, Lot } from './lots.js';
import { FIXE } from './trame.js';
import { MODELES, finition, metsPeinture, teinteDe } from './catalogue.js';
import { ecritIdentite, personnalise, doublure, emprise } from './flotte.js';
import { Casse } from './casse.js';
import { Traine } from './traine.js';
const lisse = (a, b, v, dt) => a + (b - a) * (1 - Math.exp(-v * dt)), borne = THREE.MathUtils.clamp;
/** tampons et listes de dessin d'un véhicule détaillé : coûteux à créer, donc gardés d'un véhicule à l'autre */
const atelier = [], pieces = (ctx, flotte, mats) => { const res = new Reserve(64000, 240000), resV = new Reserve(4000, 12000); return { res, resV, lot: new Lot(ctx.scene, res, mats.joueur, flotte.reg, 16, { nom: 'vehicule_joueur' }), lotV: new Lot(ctx.scene, resV, mats.vitreJoueur, flotte.reg, 4, { ordre: 4, nom: 'vehicule_joueur' }), ombre: new Lot(ctx.scene, flotte.P[0].reserve, mats.loin, flotte.reg, 4, { ombre: true, nom: 'vehicule_joueur_ombre' }) }; };
export class Joueur {
  static prepare(ctx, flotte, mats) { if (!atelier.length) atelier.push(pieces(ctx, flotte, mats)); flotte.reserveJoueur = atelier; }
  static oublie() { for (const q of atelier.splice(0)) { for (const l of [q.lot, q.lotV, q.ombre]) l.dispose(); q.res.dispose(); q.resV.dispose(); } }
  constructor(ctx, flotte, mats, effets) {
    this.ctx = ctx; this.flotte = flotte; this.reg = flotte.reg; this.charge_ = flotte.charge; this.effets = effets; const g = (this.groupe = new THREE.Group()); g.name = 'vehicule_joueur'; g.rotation.order = 'YXZ'; ctx.scene.add(g); this.caisse = new THREE.Group(); this.caisse.rotation.order = 'YXZ'; g.add(this.caisse);
Object.assign(this, atelier.pop() || pieces(ctx, flotte, mats));
    this.l = this.reg.prend(); this.places = {}; this.portes = {}; this.etat = { fumee: 0, degats: 0 }; this.t = 0; this.dist = 0; this.tan = 0; this.rou = 0; this.D = new Float32Array(16); this.M = new Float32Array(16); this.neuf = true;
  }
  charge(modele, couleur, o = {}) {
    const d = MODELES[modele] || MODELES.compacte, f = (this.fiche = this.charge_.constructor.fiche(d.fichier)), graine = o.graine ?? .37, n = (this.numero = (this.numero || 0) + 1); this.modele = modele; this.fichier = d.fichier; this.graine = graine; Object.assign(this, personnalise(modele, graine, f, { salete: .22, usure: 0, ...o, jante: o.jante || (o.graine === undefined ? f.style : undefined) })); this.saleteBase = this.salete; this.peinture = finition(teinteDe(d, couleur || (d.teintes ? undefined : d.couleur || '#b3121c'), graine)); habille(this, o.tuning); this.hex = this.peinture.hex;
    ecritIdentite(this.reg, this.l, this); this.casse = o.casse || new Casse(f, modele); this.casse.lie(this, this.reg); this.traine?.retire(); this.traine = d.suite ? new Traine(this.flotte, modele, couleur, this) : null; this.ancres(f); this.G = null; this.mod = this.charge_.pret(d.fichier); this.doublure = this.mod ? null : doublure(this.charge_, this); if (this.doublure) ecritIdentite(this.reg, this.l, this.doublure, d);
    // d'abord le modèle de la circulation (il est déjà là si l'on vient de monter dedans), puis le détaillé dès qu'il est décodé
    this.pret = this.charge_.demande(d.fichier, 3).then((m) => { if (this.numero === n) { this.mod = m; if (this.doublure) { this.doublure = null; ecritIdentite(this.reg, this.l, this); this.casse.lie(this, this.reg); } } return this.charge_.detail(d.fichier); }).then((det) => { if (this.numero !== n || !det?.H) return; this.res.vide(); this.resV.vide(); const r = this.charge_.roues3[this.jante] || this.charge_.roues3[f.style]; this.G = { H: this.res.ajoute(det.H), V: det.H_v && this.resV.ajoute(det.H_v), R: r && this.res.ajoute(r) }; }, () => {}); return this;
  }
  ancres(f) {
    const c = this.caisse; for (const o of [...c.children]) c.remove(o); this.places = {}; const cd = f.conducteur, A = (nom, p) => { const a = (this.places[nom] = new THREE.Object3D()); a.position.set(...p); a.name = 'place_' + nom; c.add(a); return a; };
    if (cd) { const a = A('conducteur', cd.bassin); a.userData = { mains: cd.mains.map((v) => new THREE.Vector3(...v).sub(a.position)), pieds: (cd.pieds || []).map((v) => new THREE.Vector3(...v).sub(a.position)), volant: new THREE.Vector3(...cd.volant).sub(a.position), inclinaisonDossier: THREE.MathUtils.degToRad(cd.dossier ?? 22), posture: cd.posture || 'assis' }; A('vueInterieure', cd.yeux).rotation.y = Math.PI; }
    for (const [k, p] of Object.entries(f.places || (f.passager ? { avd: f.passager.bassin } : {}))) A(k, p).userData = { posture: cd?.posture || 'assis' }; if (this.places.avd) this.places.passager = this.places.avd; A('vueCapot', [0, f.capot?.[0] ?? f.hauteur * .80, f.capot?.[1] ?? f.longueur * .16]).rotation.y = Math.PI;
    this.portes = {}; const J = this; for (const [k, p] of Object.entries(f.pieces || {})) { if (k === 'volant' || k.startsWith('mobile') || k.startsWith('pc_') || k.startsWith('retro')) continue; const nom = k.replace('porte_', ''), lim = Math.abs(p.angle) || 1; this.portes[nom] = { ouvre: (v = 1) => J.casse.ouvre(k, v), ferme: () => J.casse.ouvre(k, 0), get cible() { return J.casse.pieces[k].but; }, set cible(v) { J.casse.ouvre(k, v); }, get ouverture() { return Math.abs(J.casse.pieces[k].angle) / lim; }, set ouverture(v) { J.casse.pieces[k].angle = v * p.angle; J.casse.pieces[k].but = v; J.casse.pieces[k].actif = true; J.casse.sale = true; } }; }
  }
  couleur(p) { this.peinture = finition(p); repeint(this); this.hex = this.peinture.hex; metsPeinture(this.reg, this.l, this); }
  /** choc : point et direction dans le repère du véhicule, force 0 à 1 */
  choc(p, d, force = .5) { this.casse.choc(p, d, force); }
  repare() { this.casse.repare(); this.degats = 0; this.etat.degats = this.etat.fumee = 0; }
  /** niveau global 0..1 venu du jeu : complète les chocs réellement reçus par des coups répartis sur la caisse */
  regleDegats(d) { d = borne(d || 0, 0, 1); if (d < (this.degats || 0) - .02) this.repare(); this.degats = d; const k = this.casse, f = this.fiche; let g = 0; while (d - k.degats > .16 && g++ < 6) { const i = (this.coup = (this.coup || 0) + 1) % 6, [x, y, z, a, c] = [[.5, .42, .98, -.2, -1], [-.95, .45, .30, 1, 0], [-.5, .45, -.98, .1, 1], [.95, .40, -.35, -1, -.1], [-.6, .5, .95, .1, -1], [.9, .5, .72, -1, 0]][i]; k.choc({ x: x * f.largeur * .45, y: y * f.hauteur * .95, z: z * f.longueur * .5 }, { x: a, y: 0, z: c }, .16 + d * .22); } this.etat.degats = Math.max(d, k.degats); }
  maj(dt, e = {}) {
    this.t += dt; const D = this.D, f = this.fiche, v = e.vitesse || 0, nuit = Math.max(meteo.nuit.value, meteo.pluie.value > .3 ? .4 : 0), k = this.casse, br = e.braquage || 0; if (!f) return; const mort = k.mort;
    this.dist = e.tour_roue !== undefined ? (e.tour_roue % 6283.185) * f.rayonRoue : (this.dist + v * dt) % 6283; D[0] = this.dist; D[1] = br; D[2] = e.salete ?? this.salete; D[4] = mort || e.moteur === false ? 0 : e.phares === undefined ? (nuit > .3 ? 2 : 1) : 1 + Math.min(2, +e.phares); D[5] = !mort && (e.frein || 0) > .05 ? 1 : 0; const c = e.clignotant; D[6] = c === 'gauche' || c === 1 ? 1 : c === 'droite' || c === -1 ? -1 : c === 'detresse' || c === 2 ? 2 : 0; D[7] = e.urgence ? 2 : v < -.2 || e.recul || e.marche_arriere ? 1 : 0;
    // assiette : celle du jeu, un peu de vie en plus, et les pneus à plat
    const s = (this.sus ||= { t: 0, r: 0 }); s.t = lisse(s.t, borne((e.frein || 0) * Math.min(1, Math.abs(v) / 6) * -.012 + (e.accel || 0) * .008, -.02, .014), 6, dt); s.r = lisse(s.r, borne(br * v * Math.abs(v) * .00018, -.025, .025), 5, dt); let dy = Math.abs(v) > .5 ? Math.sin(this.t * 9.1) * Math.sin(this.t * 3.7) * Math.min(.004, Math.abs(v) * .0004) : 0, dtg = 0, dr = 0; const p = k.pneus, h = f.rayonRoue * .17; for (let i = 0; i < 4; i++) D[8 + i] = p[i];
    if (p[0] + p[1] + p[2] + p[3] > 0) { dy -= (p[0] + p[1] + p[2] + p[3]) * h / 4; dtg = -(p[0] + p[1] - p[2] - p[3]) * h / 2 / f.empattement; dr = f.voie ? -(p[0] + p[2] - p[1] - p[3]) * h / 2 / f.voie : 0; } const tan = (this.tan = (e.tangage || 0) + s.t + dtg), rou = (this.rou = (e.roulis || 0) + s.r + dr); if (f.deuxRoues) { const seul = e.moteur === false || e.conduit === false; D[15] = seul && f.pieces?.mobile1 ? 1 : 0; if (!seul) k.couche = 0; const couche = seul ? k.couche : 0; if (couche) D[15] = 0; this.rou = couche ? lisse(this.rou || 0, couche * 1.30, 7, dt) : D[15] ? -.14 : e.roulis || 0; D[12] = D[13] = D[14] = this.assiette || 0; this.caisse.rotation.set(-tan, 0, this.rou); this.caisse.position.y = Math.abs(this.rou) > .9 ? .17 : 0; } else { D[12] = tan; D[13] = rou; D[14] = dy + (this.assiette || 0); this.caisse.rotation.set(-tan, 0, rou); this.caisse.position.y = dy; }
    // débattement : chaque roue suit le sol sous elle
    if (e.roues && f.roues?.length === 4 && !f.deuxRoues) { const R = this.reg, T = FIXE; for (let i = 0; i < 4; i++) if (!k.rouesParties?.[i]) { const r = f.roues[i], b = borne((e.roues[i] || 0) + r[2] * (e.tangage || 0) + r[0] * (e.roulis || 0), -.09, .09); const o = (this.deb ||= [0, 0, 0, 0]); o[i] = lisse(o[i], b, 30, dt); R.met(this.l, T.ROUE + i, r[0], r[1] + o[i], r[2], r[3] || f.rayonRoue); } }
    if (f.helico) { if (e.rotor !== undefined) this.rotor = e.rotor; this.flotte.rotors(this, dt); }
    if (e.degats !== undefined) this.regleDegats(e.degats > 1 ? e.degats / 100 : e.degats); const g = this.groupe; k.maj(dt, { x: g.position.x, z: g.position.z, cap: g.rotation.y }); this.etat.fumee = Math.max(k.fumee, (this.degats || 0) > .6 ? (this.degats - .6) / .4 : 0);
  }
  /** appelé par le module, une fois par image, juste avant le dessin */
  dessine() {
    const g = this.groupe, L = this.lot, V = this.lotV, O = this.ombre, f = this.fiche, b = this.doublure || this; L.debut(); V.debut(); O.debut(); if (g.visible && f && b.mod?.pret) {
      g.updateMatrixWorld(true); this.M.set((f.deuxRoues ? this.caisse : g).matrixWorld.elements); // un deux-roues penche tout entier, roues comprises
      this.reg.M.set(this.M, this.l * 16); this.reg.D.set(this.D, this.l * 16); const F = this.flotte, m = b.mod, a = this.casse.rouesParties; O.met(m.O || m.L1, this.l);
      if (this.G) { L.met(this.G.H, this.l); V.met(this.G.V, this.l); if (this.G.R) f.roues.forEach((_, i) => { if (!a?.[i]) L.met(this.G.R, this.l, i + 1); }); } else { F.P[0].met(m.L0, this.l); F.V.met(m.V0, this.l); if (b.fiche.style) F.roues(F.P[0], b, this.charge_.roues); } F.toit(F.P[0], this);
      if (this.traine) { const e = this.oT ||= {}, D = this.D; e.vitesse = 1; e.conduit = D[4] > 0; e.frein = D[5]; e.clignotant = D[6]; e.phares = D[4] > 0 ? D[4] - 1 : 0; e.tangage = -g.rotation.x; this.traine.pose(g.position.x, g.position.y, g.position.z, g.rotation.y, e, F.sol); }
    } L.fin(); V.fin(); O.fin();
  }
  effetsImage() {
    const b = this.doublure || this, g = this.groupe, L = b.mod?.lampes, f = b.fiche; if (!g.visible || !f || !b.mod) return; /* pas d'ombre sans carrosserie */ const x = g.position.x, y = g.position.y, z = g.position.z, cap = g.rotation.y, s = Math.sin(cap), c = Math.cos(cap), nuit = meteo.nuit.value, F = this.D, tan = -(g.rotation.x + this.caisse.rotation.x), rou = g.rotation.z, k = this.casse.feux, ok = (p, i) => !(k & (1 << (i + (p[0] > 0 ? 0 : 1)))); const em = emprise(f, this.modele, y, f.helico && this.flotte.sol ? this.flotte.sol(x, z, y) : undefined); if (em) this.effets.poseOmbre(x, y, z, cap, em[0], em[1], tan, rou);
    const h = (p, t, r, v, b, q, i) => this.effets.poseHalo(x + c * p[0] + s * p[2], y + p[1] + p[2] * tan, z - s * p[0] + c * p[2], t, r, v, b, s * q, c * q, i); const lum = L && F[4] > 1.5 ? Math.max(nuit, meteo.pluie.value > .3 ? .4 : 0) : 0;
    if (L && F[4] > 1.5 && nuit > .2) { for (const p of L.av) if (ok(p, 0)) h(p, 1.3, 1, .95, .86, 1, .4 * nuit); for (const p of L.ar) if (ok(p, 2)) h(p, .7, 1, .05, .02, -1, .09 * nuit); } if (L && F[5]) for (const p of L.ar) if (ok(p, 2)) h(p, .9, 1, .04, .02, -1, .04 + .28 * nuit);
    // faisceaux : ceux de l'équipe lumière quand elle suit le joueur (R.phares), sinon deux de ses lampes, sinon la tache au sol
    const B = this.ctx.R?.lampes || this.ctx.lampes, suivi = !!this.ctx.R?.phares?.joueur; if (suivi) { if (this.phares) { this.phares.lampes.forEach((q) => { q.intensite = 0; }); this.phares.change(); } } else if (B?.ajoute) { if (!this.phares && lum > 0) this.phares = B.ajoute([0, 1].map(() => ({ x, y: y + .7, z, couleur: 0xfff0dc, portee: 46, intensite: 0, dir: [s, -.07, c], angle: .62, douceur: .8, halo: 0 }))); if (this.phares) { this.phares.lampes.forEach((q, i) => { const p = L?.av[i] || L?.av[0] || [0, .7, 2]; q.x = x + c * p[0] + s * (p[2] + .15); q.y = y + p[1] + p[2] * tan; q.z = z - s * p[0] + c * (p[2] + .15); const w = (i ? -1 : 1) * .05; q.dx = s * Math.cos(w) + c * Math.sin(w); q.dz = c * Math.cos(w) - s * Math.sin(w); q.dy = -.075 + tan; q.intensite = lum && ok(p, 0) ? 5.5 * (F[4] > 2.5 ? 2 : 1) : 0; }); this.phares.change(); } }
    else if (lum && L) this.effets.poseSol(x + s * L.zav, y + L.zav * tan, z + c * L.zav, cap, tan, rou, nuit * .8);
  }
  dispose() { this.traine?.retire(); this.phares?.retire(); this.casse.delie(); if (this.numero === -1) return; for (const l of [this.lot, this.lotV, this.ombre]) { l.debut(); l.fin(); } this.res.vide(); this.resV.vide(); this.G = null; atelier.push({ res: this.res, resV: this.resV, lot: this.lot, lotV: this.lotV, ombre: this.ombre }); this.reg.rend(this.l); this.ctx.scene.remove(this.groupe); this.numero = -1; }
}
