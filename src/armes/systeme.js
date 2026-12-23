// Système ARMES : inventaire du joueur, tirs de tout le monde, armes dans les mains, projectiles, explosions, vitres, feu, combats. Monté par src/jeu/systemes.js.
// Pour les autres équipes : docs/equipes/armes.md. Marche aussi sans image (essais Node) : tout ce qui se voit est facultatif.
import * as THREE from 'three';
import { ARMES, MUNITIONS, GENRES, ALIAS, arme, equipe, montables, ACCESSOIRES, TEINTES } from './catalogue.js';
import { Etat, balle, devie, plomb, attenue, lance, RAD } from './balistique.js';
import { matiere, CORPS } from './matieres.js';
import { Projectiles, souffle } from './projectiles.js';
import { Feux } from './feu.js';
import { Vitres } from './vitres.js';
import { creerEffets } from './effets/index.js';
import { Combat } from './combat.js';
import { Sac } from './sac.js';
import { Visee } from './visee.js';
import { Affichage } from './affichage.js';
import { SonArmes } from './son.js';
import { Boutique } from './boutique.js';
import { Stand } from './stand.js';
import { large } from './icones.js';

const SOIN = '<path d="M10 17h30a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3V20a3 3 0 0 1 3-3zM19 17v-4a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v4M25 23v12M19 29h12" style="fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round"/>';
const V = () => new THREE.Vector3(), b = V(), dv = V(), ej = V(), dr = V(), ha = V(), m4 = new THREE.Matrix4(), M = { t: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, matiere: '', quoi: '', objet: null }, d1 = { x: 0, y: 0, z: 0 }, borne = (v, a, c) => (v < a ? a : v > c ? c : v), REC = {};
const FEU = (a) => !!a && a.mode !== 'melee' && a.mode !== 'lancer';

export async function creer(jeu) { const s = new Armes(jeu); await s.prepare(); return s; }
export class Armes {
  constructor(jeu) {
    this.nom = 'armes'; this.jeu = jeu; jeu.armes = this; const { W, entites, bus, R } = jeu; this.W = W; this.entites = entites; this.bus = bus; this.R = R; this.ctx = jeu.ctx; this.image = !!(R?.scene && R.particules?.emet && (R.factice || typeof document !== 'undefined')); this.t = 0;
    this.sac = new Sac(this); this.etat = new Etat(equipe('poing')); this.etats = new Map([['poing', this.etat]]); this.effets = creerEffets(jeu); this.vitres = new Vitres({ ctx: this.image ? this.ctx : null, W, bus, R, M: jeu.M }); this.feux = new Feux({ W, entites, R: this.image ? R : null, bus });
    this.porteurs = new Map(); this.solo = []; this.arsenal = null; this.loin = null; this.vue = null; this.vueCle = null; this.tMontre = 0; this.leve = 0; this.melee = null; this.stats = { tirs: 0, touches: 0, tetes: 0, morts: 0 };
    this.projectiles = new Projectiles({ W, entites, sur: { explose: (p, e) => this.boum(p, e), casse: (p, e, m) => this.enflamme(p, e, m), fume: (p) => this.fumee(p), rebond: (p, f, mt) => { this.son.joue('rebond', p.x, p.y, p.z, { force: f, matiere: mt }); }, vitre: (m, f) => this.vitres.touche(m, f), colle: (p) => this.son.joue('colle', p.x, p.y, p.z), eau: (p) => { R?.particules?.emet?.('eclaboussure', { x: p.x, y: p.y, z: p.z }); } }, vue: this.image ? { naissance: (p) => this.objetVu(p), pose: (p) => this.poseVu(p), fin: (p) => this.finVu(p) } : null });
    this.son = new SonArmes(jeu); this.visee = new Visee(this); this.affichage = new Affichage(this); this.combat = new Combat(this); this.boutique = new Boutique(this); this.stand = new Stand(this); this.exercice = false; this.abos = []; this.retards = [];
    const on = (n, f, o) => this.abos.push(bus.on(n, f, o)); on('explosion', (e) => this.explosion(e)); on('touche', (e) => this.touche(e)); on('mort', (e) => this.mort(e)); on('degats', (e) => this.degats(e)); on('arrete', () => { this.sac.confisque(); }); on('impact', (e) => { if (!e.vu && this.image) this.effets.impact(e, e.force || 1); }); on('tir', (e) => { if (e.vu) return; const a = arme(e.arme); if (this.image) { this.effets.bouche(a, e, { x: e.dx, y: e.dy, z: e.dz }); this.effets.trait(e.x, e.y, e.z, e.x + e.dx * 60, e.y + e.dy * 60, e.z + e.dz * 60, a); } this.son.tir(a, e.x, e.y, e.z, false); this.combat.bruit(e.x, e.z, 95, e.de); }); on('pret', () => this.comptoirs()); on('monte', () => this.enVoiture()); on('descend', () => this.horsVoiture()); on('douille_sol', (e) => this.son.joue('douille', e.x, e.y, e.z, e));
    // les armes se posent dans les mains juste après le calcul des poses
    const G = jeu.M?.gens; if (G?.maj && !G.secours) { const avant = G.maj; this.rend = () => { G.maj = avant; }; G.maj = (dt, cam) => { avant.call(G, dt, cam); try { this.apresGens(dt); } catch (e) { if (!this.vuErreur) { this.vuErreur = true; console.error('[armes] mains', e.stack || e); } } }; }
  }
  async prepare() {
    if (this.image) try { const { Arsenal, Lointaines } = await import('./modele.js'); this.arsenal = await Arsenal.cree(this.ctx); this.loin = await new Lointaines(this.arsenal).charge(); } catch (e) { console.warn('[armes] modèles indisponibles :', e.message); this.arsenal = null; }
    if (this.image) import('./planches.js').then((m) => m.charge(this)).catch(() => {}); return this;
  }

  /** comptoirs d'armurerie : dans les lieux de l'équipe INTÉRIEURS, sinon devant la porte. Première partie : une batte et un petit pistolet, rangés */
  comptoirs() {
    const j = this.jeu, I = j.systemes.get('interieurs'), B = this.boutique; if (!j.save.armes && !this.sac.a('batte')) { this.sac.donne('batte'); this.sac.donne('pistolet', { munitions: 30 }); } if (I?.service) { // un service par lieu : « armurerie » seul désigne la quincaillerie (surnom donné par HISTOIRE)
      for (const { cle, nom, points = [] } of I.genre?.('armurerie') || []) { const sert = (p, texte, action) => points.includes(p) && I.service(cle, p, () => ({ texte, action })); sert('comptoir', 'Acheter une arme', () => B.ouvre({ titre: nom })); sert('ratelier', 'Regarder les armes', () => B.ouvre({ titre: nom })); sert('munitions', 'Munitions et gilets', () => B.ouvre({ titre: nom })); sert('gilets', 'Gilets', () => B.ouvre({ titre: nom })); sert('atelier', 'Établi', () => B.etabli()); if (points.includes('stand')) this.stand.branche(I, cle); }
      return; }
    if (j.invites?.point) for (const [x, z, titre, sous] of [[-303, 132, 'Armurerie Béraud', '32 rue du Plat'], [300, -1230, 'Quincaillerie Grenaille', '9 rue du Griffon']]) { const p = j.partie?.accroche?.(x, z, true) || { x, z }; j.invites.point({ x: p.x, z: p.z, r: 2.4, texte: titre, action: () => B.ouvre({ titre, sous }), si: () => !j.partie?.m }); }
    if (j.invites?.ajoute) j.invites.ajoute((J) => { if (!J.pied || this.sac.liste().length < 2) return null; const v = j.vehicules?.proche?.(J.x, J.z, 4.2); if (!v || !v.perso || v.v > 0.5) return null; const s = Math.sin(v.cap), c = Math.cos(v.cap), a = (J.x - v.x) * s + (J.z - v.z) * c, l = (J.x - v.x) * c - (J.z - v.z) * s, d = Math.hypot(a + v.L / 2 + 0.4, l); return d < 1.1 ? { texte: 'Ouvrir le coffre', d, action: () => B.coffre(v) } : null; });
  }

  // ---------- pour les autres équipes
  /** donne une arme au joueur (mission, boutique, ramassage) : { munitions, accessoires, teinte, prend } */
  donne(cle, o = {}) { return this.sac.donne(cle, o); }
  retire(cle) { this.sac.retire(cle); } possede(cle) { return this.sac.a(cle); } munitions(cle, n) { return this.sac.ajoute(cle, n); }
  /** scène d'essai pour les photos (scenes.js) : 'tir', 'premiere', 'impacts', 'fusillade', 'explosion', 'vitrine', 'incendie', 'ennemi', 'marche', 'recharge' */
  async essai(nom, o) { return (await import('./scenes.js')).joue(this, nom, o); }
  /** clé de l'arme en main ('poing' si aucune) */
  get courante() { return this.etat.a.cle; }
  /** les passants voient-ils une arme ? */
  armeVisible() { const a = this.etat.a; return this.jeu.J.pied && a.cle !== 'poing' && !this.rangee && !this.exercice && (a.genre !== 'lancer' || this.arme2 > 0); }
  /** état pour les points de reprise */
  instantane() { return this.sac.sauve(); } restaure(o) { this.sac.charge(o); this.prend(this.sac.courante, true); }
  sauve() { return { ...this.sac.sauve(), stats: this.stats, boutique: this.boutique.sauve() }; }
  charge(o) { this.sac.charge(o); Object.assign(this.stats, o.stats); this.boutique.charge(o.boutique); this.prend(this.sac.courante, true); }

  // ---------- arme du joueur
  /** corps du joueur (équipe MOUVEMENT) ou null */
  get corps() { return this.jeu.marcheur?.r || null; }
  prend(cle, vite = false) {
    cle = arme(cle).cle; if (!this.sac.a(cle)) cle = 'poing'; const f = this.sac.fiche(cle), a = equipe(cle, f?.acc); let e = this.etats.get(cle); if (!e) { e = new Etat(a, { chargeur: f?.chargeur ?? 0 }); this.etats.set(cle, e); } else e.regle(a); if (e === this.etat && !vite) return; this.etat.recharge = null; if (cle !== this.courante) this.precedente = this.courante; this.etat = e; this.sac.courante = cle; this.leve = vite ? 0 : 0.35; e.attente = Math.max(e.attente, vite ? 0 : 0.3); e.chaud = 0; this.rangee = false;
    const C = this.corps; if (C && 'arme' in C) try { C.arme = cle === 'poing' ? null : cle; } catch { /* corps en cours de réécriture */ } this.montreArme(cle, f); if (!vite) this.son.joue('prend', null, 0, 0, { arme: a }); this.son.chauffe(a); this.affichage.arme(); this.bus.emet('arme', { cle });
  }
  /** range l'arme (volant, eau, cinématique) sans la perdre */
  range(oui = true) { this.rangee = oui; const C = this.corps; if (C && 'arme' in C) try { C.arme = oui || this.courante === 'poing' ? null : this.courante; } catch { /* idem */ } }
  /** au volant, une arme longue cède la place à un pistolet ; elle revient en main en descendant */
  enVoiture() { const c = this.courante; this.avantVoiture = null; if (!this.auVolant(c)) { const l = this.sac.liste().filter((k) => k !== 'poing' && this.auVolant(k)), k = l.includes(this.precedente) ? this.precedente : l.find((k) => ARMES[k].genre === 'pm') || l[0]; this.avantVoiture = c; this.prend(k || 'poing', true); } this.range(); }
  horsVoiture() { const c = this.avantVoiture; this.avantVoiture = null; if (c && this.sac.a(c) && this.sac.utile(c)) this.prend(c, true); }
  async montreArme(cle, f) {
    if (!this.arsenal) return; if (this.vue) { this.arsenal.libere(this.vue); this.vue = null; } this.vueCle = cle; if (cle === 'poing' || !this.arsenal.existe(cle)) return; const o = { accessoires: Object.values(f?.acc || {}), teinte: f?.teinte, usure: f?.usure ?? 0.45, reste: this.etat.chargeur }; const m = await this.arsenal.montre(cle, o).catch((e) => { console.warn('[armes]', cle, e.message); return null; }); if (!m) return; if (this.vueCle !== cle) { this.arsenal.libere(m); return; } this.vue = m; m.groupe.matrixAutoUpdate = false; m.groupe.visible = false; this.ctx.scene.add(m.groupe); if (cle === 'bouteille' && m.pieces.tesson) m.pieces.tesson.o.visible = !!f?.cassee; if (m.pieces.fond && cle === 'bouteille') m.pieces.fond.o.visible = !f?.cassee;
  }
  /** l'arme peut-elle servir au volant ? */
  auVolant(cle) { const a = ARMES[cle]; return cle === 'poing' || (a.genre === 'pistolet' || !!a.voiture) && FEU(a) && this.sac.utile(cle); }
  suivante(s) { const l = this.sac.liste().filter((c) => this.jeu.J.pied || this.auVolant(c)); if (l.length < 2) return; let i = l.indexOf(this.courante); do i = (i + s + l.length) % l.length; while (!this.sac.utile(l[i]) && l[i] !== this.courante); this.prend(l[i]); }

  // ---------- touches
  touche(e) {
    if (e.annule) return; const J = this.jeu.J, a = this.etat.a, libre = !this.jeu.figeUi && !this.jeu.photo?.ouvert;
    if (e.nom === 'roue') { if (J.pied || e.bas === false) { if (e.bas && libre) { this.ouvreRoue(); e.annule = true; } else if (!e.bas && this.roue) { this.roue.valide(); this.roue = null; e.annule = true; } } return; }
    if (!libre || !e.bas) return; if (e.nom === 'recharge' && J.pied && FEU(a)) { this.recharge(); e.annule = true; } else if (e.nom === 'arme+' || e.nom === 'arme-') { if (this.visee.lunette && a.zooms) this.visee.zoomSuivant((e.nom === 'arme-') !== (this.jeu.entrees?.dernier === 'manette') ? 1 : -1); /* molette vers le haut, croix à droite : on grossit */ else if (J.pied || this.sac.liste().some((c) => c !== 'poing' && this.auVolant(c))) this.suivante(e.nom === 'arme+' ? 1 : -1); else return; e.annule = true; }
    else if (/^chiffre[0-9]$/.test(e.nom) && J.pied) { const k = +e.nom[7], g = GENRES[k - 1]?.[0], l = this.sac.liste().filter((c) => ARMES[c].genre === g); if (l.length) { this.prend(l[(l.indexOf(this.courante) + 1) % l.length]); e.annule = true; } }
    else if (e.nom === 'photo' && J.pied && (this.courante !== 'poing' || this.combat.actif() || this.jeu.loi?.n > 0) && this.lanceVite()) e.annule = true;
    else if (e.nom === 'phares' && J.pied && (a.lampe || a.laser)) { this.lampeOn = !this.lampeOn; e.annule = true; } else if (e.nom === 'epaule') { const C = this.corps; if (C) C.epaule = -(C.epaule || 1); } else if (e.nom === 'saut' && this.projectiles.l.some((p) => p.genre === 'bombe' && p.de === J.entite) && this.visee.k > 0.3) { this.projectiles.declenche(J.entite); e.annule = true; }
    else if (e.nom === 'telephone' && this.projectiles.l.some((p) => p.genre === 'bombe' && p.de === J.entite && !p.annonce)) { /* le téléphone reste au jeu ; détonation : tirer avec la Praline en main */ }
  }
  ouvreRoue() {
    if (!this.jeu.ui?.roue || this.roue) return; const cases = GENRES.map(([g, nom]) => { const l = this.sac.liste().filter((c) => ARMES[c].genre === g || (g === 'poing' && c === 'poing')), v = l.map((c) => ({ cle: c, nom: ARMES[c].nom, detail: this.sac.texte(c) })), i = Math.max(0, l.indexOf(this.courante)), c = v[i]; return c ? { ...c, svg: large(c.cle), variantes: v.length > 1 ? v : undefined, v: i, bloque: !this.sac.utile(c.cle) } : { cle: '_' + g, nom, detail: 'vide', bloque: true, svg: '<path d=""/>' }; });
    { const X = this.jeu.J.entite, n = this.sac.trousses; cases.push({ cle: 'soin', nom: 'Trousse de secours', detail: n ? `× ${n}` : 'vide', icone: 'soin', svg: SOIN, bloque: !n || X.vie >= X.vieMax }); }
    this.roueTenue = !!this.jeu.entrees?.k?.roue; // au doigt, la roue reste ouverte jusqu'au choix
    this.roue = this.jeu.ui.roue({ titre: 'Armes', cases, courant: this.courante, choix: (c) => (c === 'soin' ? this.soigne() : this.prend(c)), fini: () => { this.roue = null; } }) || null;
  }
  /** roue ouverte : le stick droit montre une case ; relâcher la touche (Tab, LB) la prend. La fenêtre avale l'événement de relâchement, on lit donc l'état des touches */
  majRoue() {
    const r = this.roue, En = this.jeu.entrees; if (!r || !En?.k) return; const pad = En.dernier === 'manette', g = En.g; if (pad && g && Math.hypot(g.rx, g.ry) > 0.4) r.vise?.(g.rx * 14, g.ry * 14);
    if (this.roueTenue && !(pad ? En.pr?.[4] : En.k.roue)) { this.roueTenue = false; this.roue = null; En.k.roue = false; r.valide(); }
  }
  /** trousse de secours : soigne en marchant, interrompue si l'on tire */
  soigne() { const X = this.jeu.J.entite; if (this.tSoin > 0 || !this.sac.trousses || X.mort || X.vie >= X.vieMax) return false; this.tSoin = 1.5; this.son.joue('recharge2', null); return true; }
  majSoin(dt, tir) { if (!(this.tSoin > 0)) return; if (tir) { this.tSoin = 0; return; } if ((this.tSoin -= dt) > 0) return; this.sac.trousses--; const X = this.jeu.J.entite; if (this.jeu.sante?.soigne) this.jeu.sante.soigne(60); else X.vie = Math.min(X.vieMax, X.vie + 60); this.affichage.butin('Pansé'); }
  /** grenade lancée sans ranger l'arme (touche G) */
  lanceVite() {
    if (this.lancer || this.tVite > this.t || this.jeu.J.entite.mort) return false; const cle = ['grenade', 'cocktail', 'fumigene'].find((c) => this.sac.nombre(c) > 0); if (!cle) return false; const a = ARMES[cle], J = this.jeu.J; this.tVite = this.t + 1.1; this.leve = Math.max(this.leve, 0.55); this.etat.recharge = null; this.vue?.annule(); this.corps?.lanceGeste?.(); this.son.joue('goupille', null, 0, 0, { arme: a });
    this.apres(0.24, () => { if (J.entite.mort || !J.pied || this.sac.nombre(cle) <= 0) return; const v = this.vitesseLancer(a), c = Math.cos(J.cap), s = Math.sin(J.cap); this.projectiles.lance({ genre: a.projectile, x: J.x + this.visee.dx * 0.45 + c * 0.22, y: J.y + (this.corps?.accVoulu > 0 ? 1.15 : 1.62), z: J.z + this.visee.dz * 0.45 - s * 0.22, vx: v.x + J.vx * 0.5, vy: v.y, vz: v.z + J.vz * 0.5, de: J.entite, arme: cle, meche: a.meche || Infinity, souffle: a.souffle, duree: a.dureeFumee }); this.sac.use(cle); this.affichage.butin(a.nom, null); this.son.joue('lance', null); this.bus.emet('lance', { de: J.entite, arme: cle }); }); return true;
  }
  recharge() {
    const E = this.etat, a = E.a; if (!FEU(a) || E.recharge || E.chargeur >= a.chargeur + (a.mode === 'coup' && a.chargeur > 6 ? 1 : 0)) return false; const r = this.sac.reserve(a.mun); if (r <= 0) { this.son.joue('vide', null); return false; } const vide = E.chargeur === 0, coup = !!a.parCoup, d = coup ? (a.entree || 0) + a.recharge : vide ? a.rechargeVide || a.recharge : a.recharge;
    E.recharge = { t: 0, d, vide, coup, fait: false }; this.vue?.recharge(d, { vide, coup }); const C = this.corps; if (C?.gesteRecharge) C.gesteRecharge(d); else if (C && 'tRecharge' in C) C.tRecharge = C.rechargeD = d; this.son.joue('recharge', null, 0, 0, { arme: a, duree: d, vide, coup }); this.bus.emet('recharge', { de: this.jeu.J.entite, arme: a.cle, duree: d, vide }); return true;
  }
  majRecharge(dt) {
    const E = this.etat, R = E.recharge, a = E.a; if (!R) return; R.t += dt; const k = R.t / R.d;
    if (R.coup) { if (k < 1) return; const n = Math.min(1, this.sac.reserve(a.mun)); E.chargeur += n; this.sac.prend(a.mun, n); this.affichage.arme(); if (E.chargeur < a.chargeur && this.sac.reserve(a.mun) > 0 && !this.veutTirer) { R.t = 0; R.d = a.recharge; this.vue?.recharge(R.d, { coup: true }); const C = this.corps; if (C?.gesteRecharge) C.gesteRecharge(R.d); else if (C && 'tRecharge' in C) C.tRecharge = C.rechargeD = R.d; this.son.joue('cartouche', null, 0, 0, { arme: a }); } else { E.recharge = null; E.attente = Math.max(E.attente, a.sortie || 0.3); if (R.vide) this.vue?.tir({ pompe: 0.01 }); } return; }
    if (!R.fait && k > 0.68) { R.fait = true; const garde = !R.vide && a.mode !== 'verrou' && a.chargeur > 6 ? 1 : 0, voulu = a.chargeur + garde - E.chargeur, n = Math.min(voulu, this.sac.reserve(a.mun)); E.chargeur += n; this.sac.prend(a.mun, n); this.affichage.arme(); } if (k >= 1) E.recharge = null;
  }

  // ---------- image par image
  maj(dt) {
    this.t += dt; for (let i = this.retards.length - 1; i >= 0; i--) if (this.t >= this.retards[i].t) { const q = this.retards.splice(i, 1)[0]; q.f(); } this.majRoue(); const jeu = this.jeu, J = jeu.J, En = jeu.entrees, E = this.etat, a = E.a, vivant = !J.entite.mort && !jeu.figeUi, c = (vivant && !this.pilote && En?.combat?.()) || this.pilote?.(dt) || RIEN; if (this.leve > 0) this.leve -= dt; for (const e of this.etats.values()) e.maj(dt); for (const q of this.porteurs.values()) q.etat.maj(dt); this.majRecharge(dt);
    const surPied = J.pied && !jeu.marcheur?.occupe, voit = !surPied && J.vehicule && FEU(a) && (a.genre === 'pistolet' || a.voiture); if (this.rangee && surPied) this.range(false); this.visee.maj(dt, c, surPied, voit); const tir = c.tire && !this.roue && (surPied || voit); this.veutTirer = tir; this.majSoin(dt, tir);
    if (FEU(a)) { if (tir && this.leve <= 0) { const neuf = !this.tenait; if (E.recharge?.coup && E.chargeur > 0 && neuf) E.recharge = null; if (E.chargeur <= 0 && neuf && !E.recharge) { if (!this.recharge()) this.son.joue('vide', null); } else { let n = 0; while ((a.mode === 'auto' || neuf || this.tampon || E.t > (60 / a.cadence) * 1.3 + 0.04) && E.peut() && n++ < 4) { /* coup par coup : garder appuyé tire aussi, un peu moins vite qu'en tapant */ this.tampon = false; this.tireJoueur(voit); if (a.mode !== 'auto') break; } if (neuf && !n && E.attente < 0.12 && E.chargeur > 0) this.tampon = true; } } else if (!tir) this.tampon = false; }
    else if (a.mode === 'lancer' && surPied) this.majLancer(dt, tir); else if (a.mode === 'melee' && surPied) { if (tir && !this.tenait) this.coupJoueur(); } this.tenait = tir; if (this.melee) { this.melee.t -= dt; if (this.melee.t <= 0) { const q = this.melee; this.melee = null; this.meleeDe(q.de, q.arme); } }
    if (FEU(a) && E.chargeur === 0 && !E.recharge && E.t > 0.25 && E.t < 9 && this.sac.reserve(a.mun) > 0 && surPied && vivant) this.recharge();
    this.projectiles.maj(dt); this.feux.maj(dt); this.son.brasier(this.feux.l); this.vitres.maj(dt); this.combat.maj(dt); this.effets.maj(dt); this.sac.maj(dt); this.affichage.maj(dt); this.stand.maj(dt); for (let i = this.solo.length - 1; i >= 0; i--) this.majTombee(this.solo[i], dt, i);
  }
  /** direction du tir du joueur : de la bouche vers ce que montre le viseur */
  tireJoueur(voit) {
    const jeu = this.jeu, J = jeu.J, E = this.etat, a = E.a, vi = this.visee, p = vi.point; const o = this.bouche(b, voit), l = Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z); if (l < 0.7) { d1.x = vi.dx; d1.y = vi.dy; d1.z = vi.dz; } else { d1.x = (p.x - o.x) / l; d1.y = (p.y - o.y) / l; d1.z = (p.z - o.z) / l; }
    const cone = E.cone({ vise: vi.k, v: J.v, accroupi: this.corps?.accVoulu > 0, air: this.corps?.enAir }), r = E.tir(REC); this.stats.tirs++; this.sac.chargeur(a.cle, E.chargeur); const dernier = E.chargeur === 0; this.vue?.tir({ dernier: dernier && a.mode !== 'pompe', pompe: a.mode === 'pompe' || a.mode === 'verrou' ? 0.2 : 0 }); if (this.vue) this.vue.reste = E.chargeur;
    this.feu(a, o, d1, cone, { de: J.entite, joueur: true, sauf: voit ? [J.vehicule?.entite] : [], voiture: voit, vx: J.vx, vz: J.vz }); vi.recul(r, a); const C = this.corps; if (C?.recule && !voit) C.recule(1); this.affichage.tir(); jeu.entrees?.vibre?.(borne(a.degats * (a.plombs ? 3 : 1) / 90, 0.12, 1), 0.3, 70); jeu.cam?.secoue?.(voit ? 0.08 : 0);
    if ((a.mode === 'pompe' || a.mode === 'verrou') && !dernier) this.effets.plus(a.mode === 'pompe' ? 0.36 : 0.52, () => { if (this.vue) { const e = this.vue.point('ejection', ej), [q, h] = this.axes(this.vue.groupe.matrixWorld); this.effets.douille(a.mode === 'pompe' ? 'cartouche' : 'douille_fusil', e, q, h, this.vue.axe(dv), J.vx, J.vz); } this.son.joue(a.mode === 'pompe' ? 'pompe' : 'verrou', null, 0, 0, { arme: a }); });
  }
  /** plus tard, à l'heure du jeu (marche aussi sans image) */
  apres(s, f) { this.retards.push({ t: this.t + s, f }); }
  axes(m) { dr.setFromMatrixColumn(m, 0).normalize().negate(); ha.setFromMatrixColumn(m, 1).normalize(); return [dr, ha]; }
  /** bouche du canon du joueur, dans le monde */
  bouche(out, voit) {
    const J = this.jeu.J; if (!voit && this.vue?.groupe.visible) return this.vue.point('bouche', out); if (voit) { const v = J.vehicule, s = Math.sin(v.cap), c = Math.cos(v.cap), co = this.visee.dx * c - this.visee.dz * s > 0 ? 1 : -1, w = co * (v.l / 2 + 0.25); return out.set(v.x + c * w + s * 0.25, v.y + 1.12, v.z - s * w + c * 0.25); } const C = this.corps, h = (C?.accVoulu > 0 ? 0.98 : 1.42); return out.set(J.x + this.visee.dx * 0.55 - this.visee.dz * 0.18, J.y + h, J.z + this.visee.dz * 0.55 + this.visee.dx * 0.18);
  }
  /** un coup part : balles ou projectile, flamme, bruit, événement. o origine, d direction (unité), cone en radians */
  feu(a, o, d, cone, { de = null, joueur = false, sauf = [], vx = 0, vz = 0, vue = null, silence = false } = {}) {
    const jeu = this.jeu, alea = Math.random, N = a.plombs || 1; if (!(joueur && this.exercice)) this.bus.emet('tir', { de, arme: a.cle, x: o.x, y: o.y, z: o.z, dx: d.x, dy: d.y, dz: d.z, bruit: a.bruit, sourd: !!a.sourd, vu: true }); const dir = this._d || (this._d = { x: 0, y: 0, z: 0 }), bx = o.x, by = o.y, bz = o.z;
    if (a.projectile) { devie(d, cone, alea(), alea(), dir); const v = a.vit; this.projectiles.lance({ genre: a.projectile, x: bx, y: by, z: bz, vx: dir.x * v + vx, vy: dir.y * v, vz: dir.z * v + vz, de, arme: a.cle, souffle: a.projectile === 'roquette' ? { rayon: 9.5, force: 1.5 } : { rayon: 6.8, force: 1 }, dx: dir.x, dy: dir.y, dz: dir.z }); if (a.projectile === 'roquette' && this.image) { this.R.particules.emet('fumee_blanche', { x: bx - d.x * 1.1, y: by - d.y * 1.1, z: bz - d.z * 1.1, nx: -d.x, ny: -d.y, nz: -d.z, n: 3, taille: 1.4, force: 3 }); } }
    else {
      const sur = this._sur || (this._sur = { impact: (m, f, mt, ras) => { this.effets.impact(m, f, mt, ras, this._cal); this.son.joue('impact', m.x, m.y, m.z, { matiere: mt.nom, force: f }); }, vitre: (m, f) => { if (this.vitres.touche({ x: m.x, y: m.y, z: m.z, nx: m.nx, ny: m.ny, nz: m.nz, objet: m.objet }, f * this._cal)) this.son.joue('vitrine', m.x, m.y, m.z); else this.son.joue('fele', m.x, m.y, m.z); }, ricochet: (m) => this.son.joue('ricochet', m.x, m.y, m.z), eau: (m) => this.R?.particules?.emet?.('eclaboussure', { x: m.x, y: m.y, z: m.z, n: 0.7 }), touche: (e, coup) => this.touchee(e, coup) }); this._cal = a.plombs ? 0.7 : borne(0.7 + a.degats / 70, 0.8, 1.9); this._joueur = joueur; this._n = 0; const c = this._c || (this._c = { W: this.W, entites: this.entites, alea }); this._tete = 0;
      for (let i = 0; i < N; i++) { const [u, w] = N > 1 ? plomb(i, N, alea) : [alea(), alea()]; devie(d, cone, u, w, dir); const f = balle(c, o, dir, a, { de, sauf, sur, type: a.type || 'balle' }); if (this.image && a.type !== 'impulsion' && (N === 1 || i % 3 === 0)) this.effets.trait(bx + dir.x * 0.5, by + dir.y * 0.5, bz + dir.z * 0.5, f.x, f.y, f.z, a); if (i === 0) { this.siffle(bx, by, bz, f, de); } }
      if (joueur && this._n) this.affichage.touche(this._tete, this._mort); this._mort = false;
    }
    if (this.image && !silence) { const m = vue || (joueur ? this.vue : null), k = m?.groupe.visible ? m : null; let e = null, q = null, h = null; if (k) { e = k.point('ejection', ej); [q, h] = this.axes(k.groupe.matrixWorld); } o.x = bx; this.effets.bouche(a, { x: bx, y: by, z: bz }, d, { ejection: e, droite: q, haut: h, vx, vz }); }
    this.son.tir(a, bx, by, bz, joueur); void jeu;
  }
  /** balle passée tout près d'une oreille : sifflement, et l'intelligence baisse la tête */
  siffle(x, y, z, f, de) { const l = Math.hypot(f.x - x, f.z - z) || 1, dx = (f.x - x) / l, dz = (f.z - z) / l; this.combat.siffle(x, z, dx, dz, l, de); const J = this.jeu.J; if (de === J.entite) return; const t = (J.x - x) * dx + (J.z - z) * dz; if (t > 2 && t < l + 1) { const e = Math.abs((J.x - x) * dz - (J.z - z) * dx); if (e < 1.8) this.son.joue('siffle', J.x, J.y + 1.6, J.z, { pres: 1 - e / 1.8 }); } }
  touchee(e, coup) { if (e.genre === 'cible') { if (this._joueur) this._n++; return; } if (e.genre !== 'vehicule' && !e.L) { this.effets.corps(coup, e); this.son.joue('chair', coup.x, coup.y, coup.z, coup); if (this._joueur) { this._n++; this.stats.touches++; if (coup.partie === 'tete') { this._tete++; this.stats.tetes++; } if (e.mort || e.vie <= 0) this._mort = true; } if (coup.type === 'impulsion') this.electrise(e, coup); } else { if (this.image && !coup.detail?.vitre) this.effets.impact({ x: coup.x, y: coup.y, z: coup.z, nx: coup.detail?.nx ?? -coup.dx, ny: coup.detail?.ny ?? 0.1, nz: coup.detail?.nz ?? -coup.dz, matiere: 'tole' }, 0.8, null, false, 0.8); this.son.joue('impact', coup.x, coup.y, coup.z, { matiere: /vitre|pare|lunette/.test(coup.partie) ? 'verre' : /pneu/.test(coup.partie) ? 'pneu' : 'metal', force: 1 }); if (this._joueur) this._n++; } }
  electrise(e, coup) { const a = this.acteurDe(e); a?.tombe?.({ tonus: 0.9, duree: ARMES.impulsion.sonne, coup }); this.combat.sonne(e, ARMES.impulsion.sonne); }
  acteurDe(e) { if (e.acteur) return e.acteur; const l = this.jeu.acteurs?.liste || this.jeu.acteurs?.l; if (l) for (const a of l) if (a.entite === e) return a; return null; }

  // ---------- lancer
  majLancer(dt, tir) {
    const a = this.etat.a, J = this.jeu.J; if (tir && !this.tenait && this.leve <= 0 && !this.lancer) { if (a.colle && this.sac.nombre(a.cle) <= 0) { this.projectiles.declenche(J.entite); return; } if (this.sac.nombre(a.cle) <= 0) { this.son.joue('vide', null); return; } this.lancer = { t: 0, tenu: true, cuit: 0 }; this.son.joue('goupille', null, 0, 0, { arme: a }); }
    const L = this.lancer; this.arme2 = L ? 1 : 0; if (!L) return; L.t += dt; if (L.tenu) { if (a.meche && L.t > 0.35) L.cuit += dt; if (!tir) L.tenu = false; else { if (L.cuit > a.meche) { this.lancer = null; this.sac.use(a.cle); const p = this.bouche(b); this.boum({ x: p.x, y: p.y, z: p.z, de: J.entite, arme: a.cle, souffle: a.souffle }); } return; } }
    if (!L.parti && L.t > 0.12) { L.parti = true; const p = this.bouche(b), v = this.vitesseLancer(a); this.projectiles.lance({ genre: a.projectile, x: p.x, y: p.y + 0.12, z: p.z, vx: v.x + J.vx * 0.5, vy: v.y, vz: v.z + J.vz * 0.5, de: J.entite, arme: a.cle, meche: a.meche ? Math.max(0.1, a.meche - L.cuit) : Infinity, souffle: a.souffle, duree: a.dureeFumee }); this.corps?.lanceGeste?.(); this.sac.use(a.cle); this.affichage.arme(); this.son.joue('lance', null); this.bus.emet('lance', { de: J.entite, arme: a.cle }); this.lancer = null; if (this.sac.nombre(a.cle) <= 0 && !a.colle) this.apres(0.5, () => this.prend(this.precedente || 'poing')); }
  }
  vitesseLancer(a) { const vi = this.visee, k = a.vit, h = Math.max(-0.4, vi.dy + 0.20); const l = Math.hypot(vi.dx, vi.dz) || 1, c = Math.cos(Math.asin(borne(h, -0.95, 0.95))); return { x: (vi.dx / l) * c * k, y: h * k, z: (vi.dz / l) * c * k }; }
  /** pour l'intelligence et les missions : lance un projectile d'un point vers un autre */
  lanceVers(cle, o, cible, de) { const a = arme(cle), v = lance(cible.x - o.x, cible.y - o.y, cible.z - o.z, a.vit); if (!v) return null; return this.projectiles.lance({ genre: a.projectile, x: o.x, y: o.y, z: o.z, ...v, de, arme: a.cle, meche: a.meche || Infinity, souffle: a.souffle, duree: a.dureeFumee }); }

  // ---------- mêlée
  coupJoueur() { const a = this.etat.a, C = this.corps, J = this.jeu.J; if (this.melee || this.tCoup > this.t) return; this.tCoup = this.t + a.duree; this.son.joue('coup_vide', null, 0, 0, { arme: a }); if (C?.gereCoups) return; if (C?.coupDe) C.coupDe(a.cle === 'poing' ? 'poing' : a.cle, null); else this.melee = { t: a.touche, de: { entite: J.entite, x: J.x, y: J.y, z: J.z, cap: C?.cap ?? J.cap, joueur: true }, arme: a.cle }; }
  /** le coup porte maintenant. a : acteur ou corps du joueur ; cle : 'poing', 'pied' ou une arme de mêlée */
  meleeDe(a, cle = 'poing') {
    this.melee = null; const joueur = a.joueur || a === this.corps || a.entite === this.jeu.J.entite, X = joueur ? this.jeu.J : a, moi = joueur ? this.jeu.J.entite : a.entite, w = cle === 'pied' ? { ...ARMES.poing, cle: 'pied', degats: 15, force: 4.5, allonge: 1.35 } : arme(cle).mode === 'melee' ? arme(cle) : { ...ARMES.poing, degats: 18, force: 3 }, cap = joueur && this.visee.k < 0.2 ? a.cap ?? X.cap : joueur ? Math.atan2(this.visee.dx, this.visee.dz) : a.cap, s = Math.sin(cap), c = Math.cos(cap); let best = null, bs = 1e9;
    for (const e of this.entites.pres(X.x, X.z, w.allonge + 0.7)) { if (e === moi || e.mort || (e.auVolant && e.genre !== 'vehicule')) continue; const dx = e.x - X.x, dz = e.z - X.z, l = Math.hypot(dx, dz) || 0.01, cos = (dx * s + dz * c) / l, d = e.L ? Math.max(0, l - Math.max(e.l / 2, Math.abs(dx * Math.sin(e.cap) + dz * Math.cos(e.cap)) - 0.2)) : l - (e.r || 0.3); if (d > w.allonge || (cos < 0.35 && l > 0.6)) continue; const q = d - cos + (e.L ? 1.5 : 0); if (q < bs) { bs = q; best = e; } }
    if (!best) { const o = { x: X.x, y: X.y + 1.25, z: X.z }; d1.x = s; d1.y = -0.1; d1.z = c; const m = this.W.rayon(o, d1, w.allonge + 0.3, M); if (m) { const mt = matiere(m.matiere); if (mt.verre) { if (this.vitres.touche({ ...m }, w.degats / 9)) this.son.joue('vitrine', m.x, m.y, m.z); } else if (this.image && w.type !== 'poing') this.effets.impact(m, 0.5, mt, false, 0.5); this.son.joue('impact', m.x, m.y, m.z, { matiere: mt.nom, force: 0.6, melee: true }); } return null; }
    const dos = Math.cos((best.cap || 0) - cap) > 0.5 && !best.L, furtif = dos && !best.alerte && joueur && this.corps?.accVoulu > 0, h = best.y + (best.h || 1.7) * (Math.random() < 0.3 ? 0.9 : 0.72), tete = h > best.y + 1.45, coup = { type: w.type, degats: w.degats * (furtif ? 4 : tete ? 1.35 : 1) * (0.85 + Math.random() * 0.3), de: moi, arme: w.cle, partie: best.L ? 'caisse' : tete ? 'tete' : 'torse', x: best.x - s * 0.18, y: best.L ? X.y + 0.9 : h, z: best.z - c * 0.18, dx: s, dy: 0.05, dz: c, force: w.force };
    if (best.L) { const o = { x: X.x, y: X.y + 1.15, z: X.z }; d1.x = s; d1.y = -0.12; d1.z = c; const q = best.parties?.(o, d1, 2.2); if (q) { coup.partie = q.partie; coup.x = o.x + d1.x * q.t; coup.y = o.y + d1.y * q.t; coup.z = o.z + d1.z * q.t; } } this.entites.frappe(best, coup); if (!best.L) this.effets.corps(coup, best); this.son.joue('coup', coup.x, coup.y, coup.z, { arme: w, metal: !!best.L }); if (joueur) { this.affichage.touche(tete, best.mort); this.jeu.entrees?.vibre?.(0.6, 0.4, 90); if (w.casse && !this.sac.fiche(w.cle)?.cassee && !best.L) { const f = this.sac.fiche(w.cle); if (f) { f.cassee = true; if (this.vue?.pieces.fond) { this.vue.pieces.fond.o.visible = false; this.vue.pieces.tesson.o.visible = true; } } this.R?.particules?.emet?.('eclats_verre', { x: coup.x, y: coup.y, z: coup.z, nx: s, ny: 0.4, nz: c, n: 2 }); this.son.joue('vitrine', coup.x, coup.y, coup.z, { petit: true }); } }
    if (!best.mort && w.assomme && Math.random() < w.assomme * (tete ? 1.3 : 0.6)) this.acteurDe(best)?.tombe?.({ vx: s * 1.4, vz: c * 1.4, tonus: 0.5, duree: 1.4 }); return best;
  }

  // ---------- acteurs (police, clans, missions)
  porteur(a) { let p = this.porteurs.get(a); const cle = arme(a.armeNom || a.arme || 'pistolet').cle; if (!p || p.cle !== cle) { if (p) this.lachePorteur(a, p); p = { cle, etat: new Etat(equipe(cle, a.accessoires)), vue: null, charge: false, t: 0 }; this.porteurs.set(a, p); } return p; }
  lachePorteur(a, p) { if (p.vue) { this.arsenal?.libere(p.vue); p.vue = null; } this.porteurs.delete(a); }
  /** appelé par acteur.tire() : rend false si l'arme n'est pas prête */
  tireDe(a) {
    const p = this.porteur(a), E = p.etat, A = E.a; if (!E.peut()) { if (E.chargeur <= 0 && !E.recharge) a.recharge?.(); return false; } let o, dir = d1; if (p.vue?.groupe.visible) { o = p.vue.point('bouche', b); p.vue.axe(dv); dir.x = dv.x; dir.y = dv.y; dir.z = dv.z; } else if (a.attache) { a.attache('mainD', m4); const e = m4.elements; dir.x = e[8]; dir.y = e[9]; dir.z = e[10]; o = b.set(e[12] + e[8] * 0.3, e[13] + e[9] * 0.3 + 0.06, e[14] + e[10] * 0.3); }
    if (!o || dir.x * dir.x + dir.y * dir.y + dir.z * dir.z < 0.5) { /* pose pas calculée (trop loin pour être dessiné) */ const s = Math.sin(a.cap), c = Math.cos(a.cap); o = b.set(a.x + s * 0.5, (a.y || 0) + 1.42, a.z + c * 0.5); dir.x = s; dir.y = 0; dir.z = c; }
    const T = a.viseC || a.cible; if (T) { const t = T.entite || T, y = t.L ? t.y + 0.85 : t.h !== undefined ? t.y + t.h * 0.68 : t.y ?? (a.y || 0) + 1.3, x = t.x - o.x, z = t.z - o.z, h = y - o.y, l = Math.hypot(x, h, z) || 1; if (!a.attache || (x * dir.x + h * dir.y + z * dir.z) / l > 0.8) { dir.x = x / l; dir.y = h / l; dir.z = z / l; } }
    const cone = E.cone({ vise: 1, v: a.v || 0, accroupi: a.posture === 'accroupi' || a.posture === 'couvert' }) + (a.erreur ?? 0.03); E.tir(REC); p.vue?.tir({ dernier: E.chargeur === 0 && A.mode !== 'pompe', pompe: A.mode === 'pompe' || A.mode === 'verrou' ? 0.2 : 0 }); a.recule?.(1); const camp = a.entite?.camp; this.feu(A, o, dir, cone, { de: a.entite, sauf: camp ? this.combat.memeCamp(a, 26) : [], vue: p.vue }); return true;
  }
  async rechargeDe(a) { const p = this.porteur(a), E = p.etat, A = E.a; if (E.recharge) return false; const d = A.parCoup ? 0.6 + A.recharge * Math.min(4, A.chargeur) : E.chargeur ? A.recharge : A.rechargeVide || A.recharge; E.recharge = { d }; p.vue?.recharge(d, { vide: !E.chargeur }); this.son.joue('recharge', a.x, (a.y || 0) + 1.3, a.z, { arme: A, duree: d }); this.bus.emet('recharge', { de: a.entite, arme: A.cle, duree: d }); const fini = () => { E.recharge = null; E.chargeur = A.chargeur; }; if (a.gesteRecharge) { const ok = await a.gesteRecharge(d); fini(); return ok; } E.fin = this.t + d; await new Promise((ok) => this.apres(d, ok)); fini(); return true; }

  /** après le calcul des poses : chaque arme va dans sa main */
  apresGens(dt) {
    const jeu = this.jeu, J = jeu.J, C = this.corps, cam = this.R.camera.position; if (this.vue) { const v = this.vue, on = J.pied && !this.rangee && !!C?.attache && C.fig?.visible !== false && !(this.visee.lunette && this.visee.k > 0.9) && (this.etat.a.genre !== 'lancer' || !this.lancer?.parti) && this.sac.montre(this.courante); v.groupe.visible = on; if (on) { C.attache('mainD', v.groupe.matrix); v.groupe.matrixWorldNeedsUpdate = true; v.groupe.updateMatrixWorld(true); } v.vise = this.visee.k; v.maj(dt); this.visee.lampe(v, on, dt); }
    if (!this.arsenal) return; this.loin?.debut(); const L = jeu.acteurs?.liste; if (L) for (const a of L) { const nom = a.armeNom; if (!nom || a.mort || a.vehicule || !a.attache || (a.fig && a.fig.visible === false)) { const p = this.porteurs.get(a); if (p?.vue) p.vue.groupe.visible = false; continue; } const p = this.porteur(a), q = (a.x - cam.x) ** 2 + (a.z - cam.z) ** 2; if (q > 16900) { if (p.vue) p.vue.groupe.visible = false; continue; }
      if (q < 196 && this.arsenal.existe(p.cle)) { if (!p.vue && !p.charge) { p.charge = true; this.arsenal.montre(p.cle, { simple: true, usure: 0.5, accessoires: Object.values(a.accessoires || {}) }).then((m) => { p.charge = false; if (this.porteurs.get(a) !== p) { this.arsenal.libere(m); return; } p.vue = m; m.groupe.matrixAutoUpdate = false; this.ctx.scene.add(m.groupe); }).catch(() => { p.cle = p.cle; }); } if (p.vue) { a.attache('mainD', p.vue.groupe.matrix); p.vue.groupe.visible = true; p.vue.groupe.updateMatrixWorld(true); p.vue.maj(dt); continue; } } else if (p.vue && q > 324) { this.arsenal.libere(p.vue); p.vue = null; } else if (p.vue) { a.attache('mainD', p.vue.groupe.matrix); p.vue.groupe.updateMatrixWorld(true); p.vue.maj(dt); continue; }
      a.attache('mainD', m4); this.loin?.met(p.cle, m4); }
    this.loin?.fin(); if ((this.tMenage = (this.tMenage || 0) + dt) > 2) { this.tMenage = 0; const S = new Set(L || []); for (const [a, p] of this.porteurs) if (!S.has(a)) this.lachePorteur(a, p); }
  }

  // ---------- objets lancés, armes tombées
  objetVu(p) { const cle = { obus: 'grenade', roquette: null }[p.genre] === undefined ? p.genre : p.genre === 'obus' ? 'grenade' : null; p.o = new THREE.Group(); p.o.position.set(p.x, p.y, p.z); this.ctx.scene.add(p.o); if (cle) this.arsenal?.montre(cle).then((m) => { if (p.mort) { this.arsenal.libere(m); return; } p.m = m; for (const n of ['goupille', 'cuillere']) if (m.pieces[n]) m.pieces[n].o.visible = false; if (p.genre === 'obus') m.groupe.scale.setScalar(0.7); p.o.add(m.groupe); }).catch(() => {}); const P = this.R.particules; if (p.genre === 'roquette') { p.s = P.source('fumee_blanche', { x: p.x, y: p.y, z: p.z, debit: 60, taille: 0.7 }); p.s2 = P.source('feu', { x: p.x, y: p.y, z: p.z, debit: 40, taille: 0.35 }); p.e = this.R.eclair({ x: p.x, y: p.y, z: p.z, couleur: 0xffb060, rayon: 10, intensite: 1.2, duree: Infinity, vacille: 0.3 }); } else if (p.genre === 'cocktail') { p.s = P.source('feu', { x: p.x, y: p.y, z: p.z, debit: 22, taille: 0.25 }); p.e = this.R.eclair({ x: p.x, y: p.y, z: p.z, couleur: 0xff9040, rayon: 5, intensite: 0.5, duree: Infinity, vacille: 0.4 }); } else if (p.genre === 'obus') p.s = P.source('fumee', { x: p.x, y: p.y, z: p.z, debit: 26, taille: 0.25, opacite: 0.5 }); }
  poseVu(p) { const o = p.o; if (!o) return; o.position.set(p.x, p.y, p.z); if (p.genre === 'roquette') o.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz); else if (!p.colle) { o.rotation.set(p.tour * p.ax * 2, p.tour * p.ay, p.tour * p.az * 2); if (p.repos) o.rotation.x = 1.57; } else if (p.nx !== undefined) o.quaternion.setFromUnitVectors(HAUT, dv.set(p.nx, p.ny, p.nz)); for (const s of [p.s, p.s2, p.e]) if (s) { s.x = p.x; s.y = p.y + (p.genre === 'cocktail' ? 0.12 : 0); s.z = p.z; } }
  finVu(p) { p.mort = true; p.s?.arrete(); p.s2?.arrete(); p.e?.arrete?.(0); if (p.m) this.arsenal?.libere(p.m); p.o?.removeFromParent(); }
  /** l'arme d'un mort tombe et peut se ramasser */
  laisse(a, coup) { const p = this.porteurs.get(a), cle = arme(a.armeNom || p?.cle || a.arme || 'pistolet').cle, A = ARMES[cle]; if (A.mode === 'melee' && !A.tenue) return null; const q = { cle, x: a.x, y: (a.y || 0) + 1.1, z: a.z, vx: (coup?.dx || 0) * 1.2 + (Math.random() - 0.5), vy: 1.4, vz: (coup?.dz || 0) * 1.2 + (Math.random() - 0.5), t: 0, tour: 0, sol: false, n: p ? p.etat.chargeur : 6, o: null }; if (p?.vue) { q.vue = p.vue; p.vue = null; q.vue.groupe.matrix.decompose(b, q.vue.groupe.quaternion, dv); q.x = b.x; q.y = b.y; q.z = b.z; q.vue.groupe.matrixAutoUpdate = true; } else if (this.arsenal?.existe(cle)) this.arsenal.montre(cle, { simple: true }).then((m) => { if (q.fini) { this.arsenal.libere(m); return; } q.vue = m; this.ctx.scene.add(m.groupe); m.groupe.position.set(q.x, q.y, q.z); if (q.sol) this.couche(q); }).catch(() => {}); this.porteurs.delete(a); this.solo.push(q); if (this.solo.length > 14) this.ote(this.solo[0], 0); return q; }
  couche(q) { const g = q.vue?.groupe; if (g) { g.rotation.set(0, q.tour, Math.PI / 2 * (q.cle.length % 2 ? 1 : -1)); g.position.set(q.x, q.y + 0.03, q.z); } }
  ote(q, i) { q.fini = true; if (q.vue) this.arsenal?.libere(q.vue); this.solo.splice(i, 1); }
  majTombee(q, dt, i) { q.t += dt; if (!q.sol) { q.vy -= 9.81 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.tour += dt * 5; const h = this.W.hAt(q.x, q.z, q.y + 0.5); if (q.vue) { q.vue.groupe.position.set(q.x, q.y, q.z); q.vue.groupe.rotation.z += dt * 6; } if (q.y <= h) { q.y = h; q.sol = true; this.couche(q); this.son.joue('arme_sol', q.x, q.y, q.z); } return; } const J = this.jeu.J; if (J.pied && !J.entite.mort && Math.hypot(J.x - q.x, J.z - q.z) < 1.1 && q.t > 0.8) { const A = ARMES[q.cle], neuve = !this.sac.a(q.cle); if (this.sac.ramasse(q.cle, q.n)) { this.affichage.butin(neuve ? A.nom : `${MUNITIONS[A.mun]?.nom || A.nom}`, neuve ? null : q.n || 6); this.son.joue('ramasse', null); this.ote(q, i); } } else if (q.t > 90) this.ote(q, i); }

  // ---------- explosions, feu, fumée
  boum(p, e) { const s = p.souffle || { rayon: 7, force: 1 }; this.bus.emet('explosion', { x: p.x, y: p.y, z: p.z, rayon: s.rayon, force: s.force, de: p.de, arme: p.arme, direct: e || null }); }
  explosion(e) {
    const J = this.jeu, r = e.rayon || 7; souffle({ W: this.W, entites: this.entites }, { ...e, rayon: r, force: e.force || 1 }, { surVehicule: (v, k, dx, dz) => this.souleve(v, k, dx, dz) }); this.vitres.souffle(e.x, e.y ?? 0, e.z, Math.min(18, r * 2)); for (const p of [...this.projectiles.l]) if (Math.hypot(p.x - e.x, p.z - e.z) < r * 0.6 && p.genre !== 'fumigene') p.meche = Math.min(p.meche, p.t + 0.08 + Math.random() * 0.1);
    this.effets.explosion({ ...e, rayon: r }); if ((e.force || 1) > 1.1 || Math.random() < 0.35) this.feux.flaque(e.x, e.y ?? 0, e.z, 1.2, 6, e.de); const c = this.R?.camera?.position || J.J, d = Math.hypot(c.x - e.x, c.z - e.z); J.cam?.secoue?.(borne((1.5 * r) / (d + 3) * (e.force || 1), 0, 1.6)); if (this.corps?.r?.kt) this.corps.r.kt.v += borne(r / (d + 4), 0, 1.4); J.entrees?.vibre?.(borne(r * 2 / (d + 2), 0, 1), 0.6, 260); if (d < r * 1.1) this.R?.filtre?.('eblouissement', 0.6, 0.1); this.son.joue('explosion', e.x, e.y, e.z, { rayon: r, force: e.force || 1 }); this.combat.bruit(e.x, e.z, 160, e.de);
  }
  /** une voiture proche est poussée et bascule un peu */
  souleve(e, k, dx, dz) { const v = e.vehicule || e.v0 || this.jeu.vehicules?.proche?.(e.x, e.z, 1.5); if (!v) return; const j = 3.2 * k * (v.m || 1300); if (v === this.jeu.vehicules.joueur) { const V = this.jeu.V; V.vx += dx * 4 * k; V.vz += dz * 4 * k; V.w += (Math.random() - 0.5) * 2 * k; if ('vy' in V) V.vy += 3 * k; } else this.jeu.circulation?.pousse?.(v, dx * j, dz * j, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5, 6 * k); }
  enflamme(p, e, m) { const a = arme(p.arme || 'cocktail'); this.son.joue('brise', p.x, p.y, p.z); const P = this.R?.particules; P?.emet?.('eclats_verre', { x: p.x, y: p.y, z: p.z, nx: p.nx || 0, ny: 1, nz: p.nz || 0, n: 1.5 }); P?.emet?.('boule_feu', { x: p.x, y: p.y + 0.2, z: p.z, n: 0.5, taille: 0.55, force: 0.6, opacite: 0.7 }); this.R?.eclair?.({ x: p.x, y: p.y + 0.8, z: p.z, couleur: 0xff9a45, rayon: 12, intensite: 2.2, duree: 0.6 }); if (e) { if (e.L) this.entites.frappe(e, { type: 'feu', degats: 60, de: p.de, arme: 'cocktail', partie: 'moteur', x: p.x, y: p.y, z: p.z, dx: 0, dy: 1, dz: 0, force: 0 }); else this.feux.enflamme(e, p.de, 7); } const ox = m && m.ny < 0.5 ? m.nx * 0.6 : 0, oz = m && m.ny < 0.5 ? m.nz * 0.6 : 0; this.feux.flaque(p.x + ox, p.y, p.z + oz, a.rayonFeu || 3.2, a.dureeFeu || 12, p.de); this.combat.bruit(p.x, p.z, 45, p.de); if (p.de === this.jeu.J.entite) this.jeu.loi?.crime?.({ type: 'incendie', x: p.x, z: p.z, de: p.de }); }
  fumee(p) { this.nuages = this.nuages || []; this.nuages.push({ p, r: ARMES.fumigene.rayonFumee }); this.son.joue('fume', p.x, p.y, p.z); const s = this.R?.particules?.source?.('fumigene', { x: p.x, y: p.y + 0.15, z: p.z, debit: 13, taille: 1, duree: p.duree || 20 }); p.s = s || p.s; }
  /** 0..1 : fumée entre deux points (l'intelligence ne voit pas au travers) */
  opacite(x0, z0, x1, z1) { if (!this.nuages?.length) return 0; let o = 0; for (let i = this.nuages.length - 1; i >= 0; i--) { const n = this.nuages[i], p = n.p; if (!this.projectiles.l.includes(p)) { this.nuages.splice(i, 1); continue; } const k = Math.min(1, (p.t - p.meche) / 3), dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz || 1, t = borne(((p.x - x0) * dx + (p.z - z0) * dz) / l2, 0, 1), d = Math.hypot(p.x - x0 - dx * t, p.z - z0 - dz * t); if (d < n.r * k) o = Math.max(o, 1 - (d / (n.r * k)) ** 2); } return o; }

  // ---------- conséquences
  degats(e) { const c = e.cible; if (!c) return; if (c === this.jeu.J.entite) this.affichage.blesse(e); this.combat.degats(e); if (e.type === 'lame' || e.type === 'balle' || !this.image) return; }
  mort(e) { const c = e.cible; if (!c) return; if (e.de === this.jeu.J.entite && c.genre !== 'vehicule' && c.genre !== 'objet') this.stats.morts++; const a = this.acteurDe(c); this.combat.mort(c, a, e); if (a && (a.armeNom || a.arme || this.porteurs.has(a))) this.laisse(a, e.coup); if (c === this.jeu.J.entite) { this.lancer = null; this.etat.recharge = null; this.vue?.annule(); this.visee.lache(); } if (this.image && c.genre !== 'vehicule' && !c.L && e.coup && /balle|lame/.test(e.coup.type || '')) this.effets.plus(2.2, () => this.R.decalques.pose({ x: c.x, y: this.W.hAt(c.x, c.z, c.y + 0.5), z: c.z, nx: 0, ny: 1, nz: 0, type: 'sang_flaque', taille: 0.9 + Math.random() * 0.5, angle: Math.random() * 6.28, duree: 150 })); }
  ambiance() {}
  dispose() { this.rend?.(); for (const f of this.abos) f(); this.effets.dispose(); this.vitres.dispose(); this.feux.vide(); this.arsenal?.dispose(); this.loin?.dispose(); this.affichage.dispose(); this.stand.dispose(); this.son.dispose(); if (this.jeu.armes === this) this.jeu.armes = null; }
}
const RIEN = Object.freeze({ tire: false, vise: false }), HAUT = new THREE.Vector3(0, 1, 0);
export { ARMES, MUNITIONS, ACCESSOIRES, TEINTES, GENRES, ALIAS, montables, attenue, CORPS, RAD };
