// Personnages dirigés par une mission, la police, un clan, la vie de la rue : jeu.acteurs (docs/CONTRAT2.md, docs/equipes/gens.md).
//   const a = jeu.acteurs.cree({ avatar, habits, x, z, y, cap, camp, nom, vie, arme, voix });
//   await a.va(x, z, { allure: 'trot' });  a.regarde(p);  a.vise(p);  a.tire();  a.posture = 'couvert';  a.retire();
// Un acteur est un Corps (corps.js) avec des ordres. Sa cible, a.entite, est inscrite dans jeu.entites ; les coups passent par entites.frappe.
import * as THREE from 'three';
import { Corps, ecart, borne, lisse } from './corps.js';
import { Chemins } from './chemin.js';
import { Actions, COUPS } from './actions.js';
import { Civil } from './civils.js';
import { siege } from '../jeu/apied.js';
export const ALLURES = { marche: 1.35, trot: 2.9, course: 5.4 };
/** gestes de a.joue(nom) : clip, haut du corps seulement ou corps entier, objet sorti */
export const GESTES = {
  telephone: { haut: 'appel', masque: 'brasD', porte: 'telephone' }, texto: { haut: 'texto', porte: 'telephone' }, filme: { clip: 'photo', boucle: false, porte: 'telephone' }, boit: { haut: 'boit', masque: 'brasD' }, parapluie: { haut: 'parapluie', masque: 'brasG', porte: 'parapluie' },
  parle: { clip: 'parle' }, parle2: { clip: 'parle2' }, parle3: { clip: 'parle3' }, ecoute: { clip: 'ecoute' }, ecoute2: { clip: 'ecoute2' }, rit: { clip: 'rit' }, proteste: { clip: 'proteste' }, fache: { clip: 'fache' }, hausse: { clip: 'hausse', boucle: false }, applaudit: { clip: 'applaudit' }, salue: { clip: 'salue', boucle: false }, photo: { clip: 'photo', boucle: false },
  attente: { clip: 'attente' }, attente2: { clip: 'attente2' }, attente3: { clip: 'attente3' }, regarde: { clip: 'regarde' }, souffle: { clip: 'souffle' }, attable: { clip: 'attable' }, assis: { clip: 'assis' }, assis2: { clip: 'assis2' }, porte: { clip: 'porte', boucle: false },
};
const V = [0, 0, 0], M = new THREE.Matrix4();

export class Acteurs {
  constructor(jeu, G) { this.jeu = jeu; this.G = G; this.liste = []; this.chemins = new Chemins(jeu); this.n = 0; this.ms = 0; this.gestes = GESTES; }
  /** Crée un personnage. avatar : identifiant (voir info.avatars), rôle ('police', 'assaut', 'secours', 'pompier'…), 'homme', 'femme' ou rien (au hasard). null si la foule est pleine. */
  cree(o = {}) {
    const F = this.G.figures; if (!F.libres.length) { const f = this.G.foule, p = f?.gens?.slice().sort((a, b) => (b.d || 0) - (a.d || 0))[0]; if (p) f.ote(p); } if (!F.libres.length) return null; const a = new Acteur(this, { ...o, avatar: this.avatar(o.avatar) }); if (a.vide) return null; this.liste.push(a); this.jeu.bus?.emet('acteur', { a, etat: 'cree' });
    // un policier créé contre sa voiture en descend au lieu d'apparaître ; pour les autres : { depuis: véhicule }
    const v = o.depuis || (o.camp === 'police' && this.jeu.vehicules?.pres?.(a.x, a.z, 3.4)?.find((q) => (q.police || q.genre === 'assaut' || /police/.test(q.modele || '')) && !q.deux && Math.abs(q.v || 0) < 2)); if (v) a.surgit(v); return a;
  }
  /** un passant de la foule devient un acteur : même silhouette, même endroit, même cible ; il garde la pose où il est surpris */
  adopte(p, o = {}) {
    if (p.promu) return p.promu; const F = this.G.foule, v = p.v || 0; if (!F.lache(p)) return null; const a = new Acteur(this, { ...o, fig: p.f, entite: p.entite, genre: 'passant', camp: 'civil', vie: p.entite?.vie ?? 100, x: p.x, z: p.z, cap: p.cap, y: p.y }); p.promu = a; a.v = a.vr = v; a.vx = Math.sin(p.cap) * v; a.vz = Math.cos(p.cap) * v; a.civil = new Civil(a); if (p.f.inf.age) { a.vitesseMax = 0.62; a.civil.brave = false; } this.liste.push(a); this.elague(); return a;
  }
  /** pas trop de corps ni de civils sortis de la foule : les plus anciens hors champ s'en vont */
  elague() { const c = this.jeu.camera?.position; if (!c) return; for (const [si, max] of [[(a) => a.mort && !a.garde, 14], [(a) => a.civil && !a.mort, 16]]) { const l = this.liste.filter(si); if (l.length <= max) continue; l.sort((a, b) => (a.fig.vu ? 1e4 : 0) - Math.hypot(a.x - c.x, a.z - c.z) - ((b.fig.vu ? 1e4 : 0) - Math.hypot(b.x - c.x, b.z - c.z))); for (const a of l.slice(0, l.length - max)) if (!a.fig.vu || Math.hypot(a.x - c.x, a.z - c.z) > 45) this.retire(a); } }
  avatar(v) {
    const L = this.G.info.avatars; if (typeof v === 'number') return v; if (typeof v === 'string') { const l = v.split(/\s+/), q = l[(Math.random() * l.length) | 0]; let i = L.findIndex((a) => a.id === q); if (i >= 0) return i; const r = L.map((a, i) => i).filter((i) => L[i].role === q || (q === 'police' && L[i].role === 'agent' && Math.random() < 0.6)); /* une patrouille sur trois est une agente */ if (r.length) return r[(Math.random() * r.length) | 0]; if (q === 'homme' || q === 'femme') { const s = L.map((a, i) => i).filter((i) => !L[i].role && L[i].sexe === (q === 'homme' ? 'h' : 'f')); return s[(Math.random() * s.length) | 0]; } console.warn(`[gens] avatar inconnu : ${v}`); }
    const f = this.G.foule; return f?.adultes ? f.avatar() : L.findIndex((a) => !a.role);
  }
  pres(x, z, r, si = null) { return this.liste.filter((a) => Math.hypot(a.x - x, a.z - z) < r && (!si || si(a))); }
  retire(a) { const i = this.liste.indexOf(a); if (i >= 0) this.liste.splice(i, 1); a.libere(); }
  maj(dt) {
    const t0 = performance.now(); this.chemins.maj(dt); const c = this.jeu.camera?.position; for (let i = this.liste.length - 1; i >= 0; i--) { const a = this.liste[i]; try { if (a.civil && !a.mort) a.civil.maj(dt); if (a.parti) continue; a.maj(dt); } catch (e) { if (!a.panne) console.error(`[gens] acteur « ${a.nom || a.id} » :`, e.stack || e); a.panne = true; }
      if (a.mort && !a.garde) { a.tMort += dt; if (a.tMort > 75 && c && (!a.fig.vu || a.tMort > 400) && Math.hypot(a.x - c.x, a.z - c.z) > 28) this.retire(a); } } this.ms += (performance.now() - t0 - this.ms) * 0.1;
  }
  dispose() { for (const a of [...this.liste]) this.retire(a); }
}

export class Acteur extends Corps {
  constructor(A, o) {
    super(A.G.foule.ctx, A.G.figures, { fig: o.fig || null, avatar: o.avatar, habits: o.fig ? null : o.habits === undefined ? A.G.foule.tenue(o.avatar) : o.habits, echelle: o.echelle ?? 0.96 + Math.random() * 0.07, toujoursPres: false }); if (this.vide) return;
    this.A = A; this.jeu = A.jeu; this.id = 'a' + ++A.n; this.nom = o.nom || ''; this.voix = o.voix || null; this.camp = o.camp || 'civil'; this.fig.actif = true; this.fig.acteur = this; this.garde = !!o.garde; this.actions = new Actions(this); this.k = Math.random(); this.mort = false; this.tMort = 0; this.boite = 0; this.vitesseMax = 1; this.ordre = null; this.posture0 = 'debout'; this.t = 0; this.vehicule = null; this.brasLeves = 0; this.attentes = [];
    const moi = this; this.entite = Object.assign(o.entite || {}, { genre: o.genre || 'acteur', camp: this.camp, nom: this.nom, acteur: this, x: 0, y: 0, z: 0, cap: 0, vx: 0, vz: 0, r: 0.3, h: 1.76, vie: o.vie ?? 100, vieMax: o.vie ?? 100, gilet: o.gilet || 0, mort: false, invincible: !!o.invincible, parties: (a, b, t) => (moi.vehicule ? null : moi.parties(a, b, t)), touche: (coup) => { moi.encaisse(coup); moi.civil?.touche(coup); return false; } }); if (o.entite) { this.entite.vieMax = 100; delete this.entite.p; }
    this.place(o.x || 0, o.z || 0, o.cap || 0, o.y); if (o.arme) this.arme = o.arme; this.jeu.entites?.ajoute(this.entite); this.maj(0);
  }
  get hauteur() { return this.fig.hauteur; }
  get vie() { return this.entite.vie; }
  set vie(v) { this.entite.vie = v; }
  get valide() { return !this.mort && !this.vehicule && !this.inerte; }
  /** abonnement simple : a.sur('mort', (coup) => …), 'tombe', 'releve', 'touche', 'arrive' */
  sur(nom, f) { (this.ecoutes ||= {})[nom] = [...(this.ecoutes[nom] || []), f]; return this; }
  dis(nom, x) { for (const f of this.ecoutes?.[nom] || []) try { f(x, this); } catch (e) { console.error('[gens]', nom, e); } }
  // ---------- ordres
  change(o) { const v = this.ordre; this.ordre = o; if (v?.ok) v.ok(false); return o; }
  /** Va jusqu'à (x, z). Promesse tenue à l'arrivée (true) ou si l'ordre est remplacé, impossible, ou s'il meurt (false). arrive : distance d'arrêt ; abrite : finit accroupi à couvert. */
  va(x, z, { allure = 'marche', arrive = 0.35, abrite = false, cap = null, face = null } = {}) { if (typeof x === 'object') { const p = x; return this.va(p.x, p.z, z || {}); } if (this.mort) return Promise.resolve(false); this.finGeste(true); if (this.posture0 !== 'debout' && this.posture0 !== 'accroupi') this.posture = 'debout'; return new Promise((ok) => { this.change({ type: 'va', x, z, allure, arrive, abrite, cap, face, ok, pts: null, i: 0, t: 0, bloque: 0 }); }); }
  /** Suit une cible vivante ({ x, z } : joueur, acteur, véhicule) à d mètres. allure : 'auto' ou fixe. */
  suit(cible, d = 2.2, { allure = 'auto' } = {}) { this.finGeste(true); this.change({ type: 'suit', cible, d, allure, t: 9, pts: null, i: 0 }); return this; }
  /** S'enfuit loin de `depuis` pendant s secondes. Promesse tenue à la fin. */
  fuit(depuis, s = 8, { allure = 'course' } = {}) { if (this.mort) return Promise.resolve(false); this.finGeste(true); this.posture = 'debout'; this.vise(null); return new Promise((ok) => { this.change({ type: 'fuit', depuis: { x: depuis.x, z: depuis.z }, s, allure, ok, t: 9, reste: s, pts: null, i: 0 }); }); }
  arrete() { this.change(null); return this; }
  tourne(cap) { this.change({ type: 'tourne', cap: typeof cap === 'object' ? Math.atan2(cap.x - this.x, cap.z - this.z) : cap, t: 0 }); return this; }
  // ---------- regard, arme
  /** Regarde un point { x, z, y? }, une entité, un acteur, le joueur ; null pour cesser. */
  regarde(p) { if (typeof p === 'number') return super.regarde(p); this.regardC = p || null; return this; }
  /** Met en joue un point ou une cible vivante (suivie) ; null : baisse l'arme. */
  vise(p) { this.viseC = p || null; this.vis.oui = !!p; if (!p) this.vis.p = null; return this; }
  /** Un coup de feu. L'équipe ARMES calcule la balle (jeu.armes.tireDe) ; sinon l'événement « tir » suffit. */
  tire() { if (!this.armeNom || !this.valide || this.tRecharge > 0) return false; const A = this.jeu.armes; if (A?.tireDe) return A.tireDe(this); this.recule(1); const m = this.attache('mainD', M).elements; this.jeu.bus?.emet('tir', { de: this.entite, arme: this.armeNom, x: m[12] + m[8] * 0.25, y: m[13] + m[9] * 0.25 + 0.05, z: m[14] + m[10] * 0.25, dx: m[8], dy: m[9], dz: m[10], bruit: 70 }); return true; }
  /** Recharge : l'équipe ARMES compte les munitions et rappelle gesteRecharge(durée). Promesse tenue quand l'arme est prête. */
  async recharge() { if (!this.armeNom || this.tRecharge > 0) return false; const A = this.jeu.armes; return A?.rechargeDe ? A.rechargeDe(this) : this.gesteRecharge(); }
  /** Le geste seul. */
  async gesteRecharge(s) { if (!this.armeNom || this.tRecharge > 0) return false; this.tRecharge = this.rechargeD = s ?? this.prise.rechargeT ?? 1.5; await this.attend(this.tRecharge); return !this.mort; }
  /** Frappe au corps à corps : 'poing' par défaut, 'pied', ou l'arme de mêlée en main. */
  async frappe(cible, genre = null) {
    if (!this.valide) return false; const p = cible?.entite || cible; if (p) { const d = Math.hypot(p.x - this.x, p.z - this.z); if (d > 1.25) { const u = (d - 0.95) / d; if (!(await this.va(this.x + (p.x - this.x) * u, this.z + (p.z - this.z) * u, { allure: 'trot', arrive: 0.25 }))) return false; } this.cap += borne(ecart(Math.atan2(p.x - this.x, p.z - this.z), this.cap), -1.2, 1.2); }
    const arme = genre || (this.prise?.tenue === 'lame' || this.prise?.tenue === 'batte' ? this.armeNom : 'poing'); await this.coupDe(arme, p); return true;
  }
  coupDe(arme, cible) { return this.actions.frappe(undefined, cible || null, arme === 'pied' ? 'pied' : null) ? this.finAction() : Promise.resolve(false); }
  /** promesse tenue quand l'action du corps en cours est finie (saut, coup, roulade…) */
  finAction() { return this.actions.occupe ? new Promise((ok) => (this.finA ||= []).push(ok)) : Promise.resolve(true); }
  /** saute, enjambe ou grimpe ce qui est devant (direction : cap ou point) */
  saute(vers = null) { if (!this.valide) return Promise.resolve(false); const a = vers === null ? this.cap : typeof vers === 'object' ? Math.atan2(vers.x - this.x, vers.z - this.z) : vers; this.actions.saute({ ux: Math.sin(a), uz: Math.cos(a) }); return this.finAction(); }
  /** roulade vers un cap ou un point */
  roule(vers = this.cap) { if (!this.valide) return Promise.resolve(false); this.actions.roule(typeof vers === 'object' ? Math.atan2(vers.x - this.x, vers.z - this.z) : vers); return this.finAction(); }
  /** geste de lancer, au moment où l'objet part */
  lanceGeste() { if (this.valide && !this.actions.occupe) this.actions.geste('lance', { de: 0.28, a: 1.15, vit: 1.25, demi: 0.06 }); }
  /** s'assoit sur { x, y, z, cap } ; se relève au prochain ordre */
  assied(p) { this.change(null); this.actions.assied(p); return this; }
  // ---------- postures et gestes
  get posture() { return this.posture0; }
  /** 'debout' | 'accroupi' | 'couvert' (accroupi, dos rentré) | 'assis' | 'mains_en_l_air' | 'a_terre' */
  set posture(p) {
    if (p === this.posture0) return; const av = this.posture0; this.posture0 = p; this.e.raccorde(0.12); this.accVoulu = p === 'accroupi' || p === 'couvert' ? 1 : 0; this.clipRepos = p === 'assis' ? 'assis' : null; if (p !== 'mains_en_l_air') { if (av === 'mains_en_l_air') this.brasForce = null; } else { this.vis.oui = false; this.viseC = null; this.brasForce = (md, mg, Q, P) => { const k = 0.02 * Math.sin(this.t * 1.7 + this.k * 9), y = P[5 * 3 + 1] + 0.10 + k; for (const [m, s] of [[md, -1], [mg, 1]]) { m.poids = this.brasLeves; m.cible[0] = s * 0.30; m.cible[1] = y; m.cible[2] = P[5 * 3 + 2] + 0.07; m.pole = [s, -0.5, -0.1]; m.main = s > 0 ? LEVES.g : LEVES.d; } }; }
    if (p === 'a_terre') { this.change(null); if (!this.inerte) { this.tombe({ tonus: 0.9, duree: 1.2 }); this.couche = true; } } else if (av === 'a_terre') { this.couche = false; if (this.inerte && !this.mort) this.releve(); }
  }
  /** Joue un geste (GESTES) : promesse tenue à la fin (durée, ou fin du clip s'il ne boucle pas). */
  joue(nom, { boucle, duree = null, poids = 1 } = {}) {
    const g = GESTES[nom] || (this.F.anims.clips[nom] ? { clip: nom } : null); if (!g && this.F.mvt?.clips.some((c) => c.e === 'G' && c.nom === nom)) { this.finGeste(true); this.change(null); this.actions.geste(nom, { duree }); return this.finAction(); } if (!g) { console.warn(`[gens] geste inconnu : ${nom}`); return Promise.resolve(false); } this.finGeste(true); const b = boucle ?? g.boucle ?? true; if (g.porte) this.fig.porte(g.porte, true);
    return new Promise((ok) => { const c = g.haut || g.clip, q = { nom, ok, porte: g.porte, haut: !!g.haut, reste: duree ?? (b ? Infinity : this.F.anims.clip(c, this.fig.sq).duree) }; if (g.haut) { this.e.haut(c, { masque: g.masque || 'haut', poids }); this.gesteH = q; } else { this.change(null); this.e.joue(c, { fondu: 0.35, t: b ? null : 0 }); this.geste = q; } });
  }
  finGeste(coupe = false) { const h = this.gesteH, g = this.geste; if (h) { this.gesteH = null; this.e.haut(null); if (h.porte) this.fig.porte(h.porte, false); h.ok(!coupe); } if (g) { this.geste = null; if (g.porte) this.fig.porte(g.porte, false); g.ok(!coupe); } }
  /** Dit une réplique : lèvres, gestes de la main, événement « parle » (voix et sous-titre par les équipes SON et JEU). Promesse tenue à la fin. */
  async parle(texte, { voix = this.voix, duree = null, geste = true, a = null } = {}) { const d = duree ?? Math.max(1.1, 0.35 + texte.length * 0.058); this.parleT = d; this.fig.parle = true; if (a) this.regarde(a); this.jeu.bus?.emet('parle', { qui: this, nom: this.nom, texte, voix, duree: d }); if (geste && !this.gesteH && !this.geste && !this.vis.oui && this.v < 0.3 && this.posture0 === 'debout') { this.e.haut(['parle', 'parle2', 'parle3'][(this.k * 7 + texte.length) % 3 | 0], { poids: 0.9 }); this.causeH = true; } await this.attend(d); return true; }
  attend(s) { return new Promise((ok) => this.attentes.push({ t: s, ok })); }
  // ---------- véhicules
  /** Monte dans un véhicule de jeu.vehicules. place : 'conducteur' | 'passager' | 'arG' | 'arD'. */
  async monte(v, place = 'conducteur', { allure = 'marche', vite = false } = {}) {
    if (this.mort || this.vehicule || !v) return false; if (!vite) { const p = this.portiere(v, place); if (!(await this.va(p.x, p.z, { allure, arrive: 0.45 })) && Math.hypot(p.x - this.x, p.z - this.z) > 2.2) return false; if (Math.abs(v.v || 0) > 2.5) return false; this.cap = v.cap - p.cote * 1.2; this.e.joue('porte', { fondu: 0.2, t: 1.1, vit: 1.6 }); await this.attend(0.55); if (this.mort) return false; }
    this.finGeste(true); this.change(null); this.arriveVehicule(v, place); return true;
  }
  portiere(v, place) { const g = place === 'conducteur' || place === 'arG' ? 1 : -1, s = Math.sin(v.cap), c = Math.cos(v.cap), u = place.startsWith('ar') ? -0.55 : 0.25, w = g * (v.l / 2 + 0.45); return { x: v.x + s * u + c * w, z: v.z + c * u - s * w, cote: g }; }
  arriveVehicule(v, place) {
    const D = this.jeu.parc?.mod?.modeles?.[v.modele], c = D?.conducteur, b = c?.bassin || [0.36, 0.5, -0.1], q = place === 'conducteur' ? c || { bassin: b } : { bassin: [place === 'arG' ? Math.abs(b[0]) : -Math.abs(b[0]) || -0.36, b[1], place === 'passager' ? b[2] : b[2] - 0.85] }, o = new THREE.Object3D(); o.rotation.order = 'YXZ'; const S = siege(o, v.modele, { conducteur: q }, null); if (place !== 'conducteur') { S.places.volant = null; S.passager = true; }
    this.entite.auVolant = true; this.vehicule = v; this.placeV = place; this.sv = S; this.ov = o; if (place === 'conducteur') v.conducteur = this; else (v.passagers ||= []).push(this); this.suitVehicule(0); const h = this.A.G.conducteurs.prepare(S, this.fig); if (place !== 'conducteur') h.passager = true; this.hv = this.A.G.conducteurs.assoit(h);
  }
  suitVehicule() { const v = this.vehicule, o = this.ov; o.position.set(v.x, v.y || 0, v.z); o.rotation.set(-(v.tang || 0), v.cap, v.roul || 0); this.sv.braquage = v.braq || 0; this.x = v.x; this.y = v.y || 0; this.z = v.z; this.cap = v.cap; }
  quitteVehicule() { const v = this.vehicule; if (!v) return; this.entite.auVolant = false; if (v.conducteur === this) v.conducteur = null; const i = v.passagers?.indexOf(this) ?? -1; if (i >= 0) v.passagers.splice(i, 1); this.A.G.conducteurs.libere(this.fig); this.vehicule = null; this.e.ik = this.jambes; this.e.poings = this.armeNom ? [0.8, 0.95] : null; this.e.lacet = this.e.tangage = 0; this.e.racine = null; }
  async descend() { const v = this.vehicule; if (!v) return false; const p = this.portiere(v, this.placeV), q = this.A.chemins.pose(p.x, p.z) || p; await this.extrait({ vers: q, cap: p.cote * 1.2 }); return !this.mort; }
  /** Du siège au trottoir, sans saut. vers : { x, z } ; duree en secondes ; cap : relatif à celui de la voiture ; tire : arraché, buste en avant, un pas de travers. Promesse tenue dehors. */
  extrait({ vers = null, duree = 0.8, cap = 0, tire = false, jette = null } = {}) {
    const v = this.vehicule, h = this.hv; if (!v || !h) return Promise.resolve(false); const b = h.siege(), P = vers || this.portiere(v, this.placeV), dx = P.x - v.x, dz = P.z - v.z, y1 = this.sol(P.x, P.z, b.y + 0.7);
    this.quitteVehicule(); this.x = b.x; this.y = b.y; this.z = b.z; this.cap = b.cap; this.D.fill(0); for (const q of this.P) q.vu = q.pose = false; this.auSol = false; this.fig.visible = true; this.e.ik = h.ik; h.poids = 1; this.e.joue(tire ? 'attente2' : 'souffle', { fondu: duree * 0.9 }); const x0 = b.x - v.x, z0 = b.z - v.z, c0 = ecart(b.cap, v.cap);
    return new Promise((ok) => { this.actions.lance('sort', (dt) => { const q = Math.min(1, this.actions.t / duree), k = tire ? q * q * (2 - q) : lisse(q), kz = tire ? k * k : k, s = Math.sin(v.cap), c = Math.cos(v.cap), ax = x0 * c - z0 * s, az = x0 * s + z0 * c, bx = dx * c - dz * s, bz = dx * s + dz * c, lx = ax + (bx - ax) * k, lz = az + (bz - az) * kz, X = v.x + lx * c + lz * s, Z = v.z + lz * c - lx * s; this.vx = (X - this.x) / dt; this.vz = (Z - this.z) / dt; this.x = X; this.z = Z; this.y = b.y + (y1 - b.y) * k; this.cap = v.cap + c0 + ecart(cap, c0) * k; h.poids = 1 - Math.min(1, k * 1.3); if (tire) this.incl = [0.75 * Math.sin(Math.PI * Math.min(1, q * 0.72)), 0]; if (q >= 1 && jette) { this.tombe(jette); return false; } /* la chute part de cette pose-là */ return q < 1; }); const fin = () => { this.e.raccorde(0.07); this.e.ik = this.jambes; this.incl = null; this.auSol = undefined; for (const p of this.P) p.vu = false; ok(true); }; this.actions.quandFini = fin; });
  }
  /** Sort du véhicule contre lequel il vient d'être créé ; les ordres donnés entre-temps attendent qu'il soit debout. */
  surgit(v) { const X = { x: this.x, z: this.z }, cap = this.cap, s = Math.sin(v.cap), c = Math.cos(v.cap), dx = this.x - v.x, dz = this.z - v.z, g = dx * c - dz * s >= 0, av = dx * s + dz * c > -0.7, C = v.conducteur, L = v.passagers ? [...v.passagers] : undefined; try { this.arriveVehicule(v, av ? (g ? 'conducteur' : 'passager') : g ? 'arG' : 'arD'); v.conducteur = C; v.passagers = L; this.extrait({ vers: X, duree: 0.75, cap: ecart(cap, v.cap) + (g ? 0.5 : -0.5) }); } catch { this.place(X.x, X.z, cap); v.conducteur = C; } }
  /** Appelé par JEU quand le joueur s'en prend au conducteur : il reste au volant jusqu'à ce que la main l'attrape (Marcheur.arrache). */
  ejecte_() { this.aEjecter = 9; this.A.victime = this; this.fig.visible = false; return this; }
  /** attend sur son siège d'être arraché */
  otage(dt) { const m = this.jeu.marcheur?.r, v = this.jeu.vehicules?.joueur; this.aEjecter -= dt; if (!this.vehicule) { if (m?.mode === 'entre' && v) { try { this.arriveVehicule(v, 'conducteur'); this.fig.visible = true; } catch (e) { this.aEjecter = 0; } } else if (this.aEjecter < 8.6) this.aEjecter = 0; } else if (m?.mode !== 'entre') this.aEjecter = 0; if (this.aEjecter > 0) return; this.aEjecter = 0; if (this.A.victime === this) this.A.victime = null; this.fig.visible = true; if (this.vehicule) this.ejecte({ recul: 1.2 }); else this.tombe({ vx: 0.6, vz: 0.6, vy: 0.2, tonus: 0.6, duree: 0.6 }); }
  /** Tiré hors du véhicule : tombe sur le côté (recul : vers l'arrière), puis se relève. */
  ejecte({ force = 2.4, recul = 0 } = {}) { const v = this.vehicule; if (!v) return false; this.aEjecter = 0; if (this.A.victime === this) this.A.victime = null; const p = this.portiere(v, this.placeV), s = Math.sin(v.cap), c = Math.cos(v.cap); this.quitteVehicule(); this.place(p.x - s * 0.15 * recul, p.z - c * 0.15 * recul, v.cap + p.cote * 1.2, v.y); this.fig.visible = true; this.A.G.figures.calcule(this.fig); this.tombe({ vx: (v.vx || 0) + c * p.cote * force - s * recul, vz: (v.vz || 0) - s * p.cote * force - c * recul, vy: 0.6, tonus: 0.6, duree: 0.7 }); this.dis('tombe'); return true; }
  /** Le joueur le tire par le col : il sort en trébuchant vers l'arrière de la voiture, puis tombe de son élan (Marcheur.arrache). */
  async arrache(duree = 0.5) { const v = this.vehicule; if (!v || this.mort) return false; const p = this.portiere(v, this.placeV), s = Math.sin(v.cap), c = Math.cos(v.cap), k = p.cote, X = v.l / 2 + 0.62, Z = -0.95; this.aEjecter = 0; if (this.A.victime === this) this.A.victime = null; await this.extrait({ vers: { x: v.x + c * k * X + s * Z, z: v.z - s * k * X + c * Z }, duree, cap: k * 2.15, tire: true, jette: { vx: c * k * 1.5 - s * 2.0, vz: -s * k * 1.5 - c * 2.0, vy: 0.2, tonus: 0.5, duree: 0.7 } }); if (!this.mort) this.dis('tombe'); return true; }
  // ---------- coups, chute, mort
  encaisse(coup) {
    this.dernier = coup; if (this.vehicule) return; const f = coup.force ?? 1.5, p = coup.x !== undefined ? this.partieProche(coup.x, coup.y, coup.z) : { partie: coup.partie || 'torse', cote: '', os: 3 }; const t = coup.type; this.saigne(coup, p.os);
    if (this.inerte) { if (t !== 'feu' && t !== 'chute') this.inerte.pousse({ ...coup, force: Math.min(9, f * (t === 'balle' ? 0.9 : 1.6)) }); return; }
    if (t === 'explosion' || t === 'choc' || (t === 'objet' && f > 5)) { this.tombe({ vx: this.vx, vz: this.vz, vy: t === 'explosion' ? Math.min(4.5, f * 0.5) : 0.8, coup: { ...coup, dy: Math.max(coup.dy || 0, 0.25), force: Math.min(11, f) }, tonus: 0.35, duree: 0.5 }); this.dis('tombe', coup); }
    else if (t === 'balle' || t === 'lame' || t === 'poing' || t === 'objet') { this.secoue(coup.dx || 0, coup.dz || 0, t === 'balle' ? 0.7 + f * 0.12 : 0.8 + f * 0.3, p.partie === 'tete' ? 1.5 : p.partie === 'jambe' ? 0.35 : 1, p.cote === 'G' ? 0.8 : p.cote === 'D' ? -0.8 : 0); if (p.partie === 'jambe' && (coup.degats ?? 0) > 6) { this.boite = 14; if (Math.random() < 0.25 && this.v > 2) { this.tombe({ tonus: 0.6, duree: 0.6 }); this.dis('tombe', coup); } } else if ((t === 'poing' || t === 'objet') && f >= 2) { if ((f > 4 && Math.random() < 0.45) || (this.vie < 22 && Math.random() < 0.6)) { this.tombe({ vx: (coup.dx || 0) * 1.4, vz: (coup.dz || 0) * 1.4, vy: 0.4, coup: { ...coup, force: f * 0.8 }, tonus: 0.5, duree: 0.6 }); this.dis('tombe', coup); } else if (!this.actions.occupe || this.actions.nom === 'chancelle') this.actions.chancelle(coup.dx || 0, coup.dz || 0, 0.7 + f * 0.32); } }
    this.dis('touche', coup);
  }
  meurt(coup = this.dernier) {
    if (this.mort) return; this.mort = true; this.entite.mort = true; this.tMort = 0; this.change(null); this.finGeste(true); this.vise(null); this.regardC = null; this.brasForce = null; this.fig.parle = false; for (const a of this.attentes.splice(0)) a.ok(false); this.actions.coupe(); if (this.vehicule) { this.dis('mort', coup); return; } const tete = coup?.partie === 'tete', balle = coup?.type === 'balle';
    if (!this.inerte) this.tombe({ vx: this.vx, vz: this.vz, tonus: tete ? 0.05 : balle ? 0.35 + Math.random() * 0.4 : 0.3, duree: tete ? 0.1 : 0.35 + Math.random() * 0.45, coup: coup && coup.dx !== undefined ? { ...coup, force: borne((coup.force ?? 2) * (coup.type === 'balle' ? 0.8 : 1), 0.6, 9) } : null }); this.prend(null); this.dis('mort', coup);
  }
  /** Se relève après une chute (rien s'il est mort). */
  releve() {
    if (!this.inerte || this.mort) return; this.couche = false; this.v = this.vx = this.vz = this.vr = 0; if (!this.actions.releve(1.05 + this.k * 0.25)) { this.leve0(); this.e.P = null; this.e.tours = 0; this.e.joue('souffle', { fondu: 0 }); } this.synchro(); this.dis('releve');
  }
  /** à terre, sans connaissance, s secondes */
  assomme(s = 30) { if (this.mort) return; this.tombe({ vx: 0, vz: 0, tonus: 0.08, duree: 0.2 }); this.couche = true; this.tDort = s; this.entite.assomme = true; this.dis('tombe'); }
  libere() { this.entite.mort = true; this.jeu.entites?.retire(this.entite); this.change(null); this.finGeste(true); if (this.vehicule) this.quitteVehicule(); for (const a of this.attentes.splice(0)) a.ok(false); this.retireFig(); }
  retireFig() { if (this.parti) return; this.parti = true; this.mort = true; this.F.retire(this.fig); this.jeu.bus?.emet('acteur', { a: this, etat: 'retire' }); }
  retire() { this.A.retire(this); }
  // ---------- une image
  maj(dt) {
    this.t += dt; const E = this.entite, f = this.fig; for (let i = this.attentes.length - 1; i >= 0; i--) { const a = this.attentes[i]; a.t -= dt; if (a.t <= 0) { this.attentes.splice(i, 1); a.ok(true); } }
    if (this.aEjecter > 0) this.otage(dt); if (E.mort && !this.mort) this.meurt(E.dernierCoup || this.dernier); if (this.parleT > 0) { this.parleT -= dt; if (this.parleT <= 0) { f.parle = false; if (this.causeH) { this.causeH = false; if (!this.gesteH) this.e.haut(null); } } }
    if (this.vehicule) { this.suitVehicule(); E.x = this.x; E.y = this.y; E.z = this.z; E.cap = this.cap; E.vx = this.vehicule.vx || 0; E.vz = this.vehicule.vz || 0; return; }
    if (this.inerte) { const I = this.inerte; I.maj(dt); I.suit(f); f.statique = I.endormi; this.x = f.x; this.z = f.z; E.x = this.x; E.y = I.oy + I.X[1] - 0.1; E.z = this.z; E.vx = I.V[0]; E.vz = I.V[2]; E.h = 0.6; E.r = 0.5; if (this.tDort > 0 && (this.tDort -= dt) <= 0) { this.couche = false; this.entite.assomme = false; if (this.civil) this.civil.passe('fuite'); } if (!this.mort && !this.couche && I.endormi) { this.tCouche = (this.tCouche || 0) + dt; if (this.tCouche > 0.5 + this.k) { this.tCouche = 0; f.statique = false; this.releve(); } } return; }
    this.fin = !(f.r2 > 1400 || (!f.vu && f.r2 > 200)); /* loin ou hors champ : cycles simples */ f.statique = false; E.h = (1.76 - 0.42 * this.acc) * f.ech; E.r = 0.3; for (const g of ['gesteH', 'geste']) { const q = this[g]; if (q && (q.reste -= dt) <= 0) { if (g === 'gesteH') this.e.haut(null); if (q.porte) f.porte(q.porte, false); this[g] = null; q.ok(true); } } 
    this.boite = Math.max(0, this.boite - dt); this.brasLeves = borne(this.brasLeves + (this.posture0 === 'mains_en_l_air' ? dt : -dt) / 0.35, 0, 1); if (this.actions.maj(dt, null)) this.calme(dt); else { if (this.finA) { const l = this.finA; this.finA = null; for (const ok of l) ok(true); } this.agit(dt); }
    const R = this.regardC, T = this.viseC; if (R) { const r = this.regardP || (this.regardP = { x: 0, y: 0, z: 0 }), q = R.entite || R; r.x = q.x; r.z = q.z; r.y = q.h !== undefined ? (q.y || 0) + q.h * 0.9 : q.y ?? this.y + 1.55; } else this.regardP = null; if (T) { const r = this.vis.p || (this.vis.p = { x: 0, y: 0, z: 0 }), q = T.entite || T; if (q.mort) this.vise(null); else { r.x = q.x; r.z = q.z; r.y = q.h !== undefined ? (q.y || 0) + q.h * 0.72 : q.y ?? this.y + 1.3; } }
    super.regarde(dt); this.pieds(dt); this.synchro(); E.x = this.x; E.y = this.y; E.z = this.z; E.cap = this.cap; E.vx = this.vx; E.vz = this.vz;
  }
  /** Traduit l'ordre en cours en vitesse voulue. */
  agit(dt) {
    const o = this.ordre; let ux = 0, uz = 0, cap = null; if (this.vis.oui && this.vis.p) cap = Math.atan2(this.vis.p.x - this.x, this.vis.p.z - this.z);
    if (this.geste && !o) { this.v = this.vx = this.vz = this.vr = 0; return; } if (!o || this.posture0 === 'assis' || this.posture0 === 'a_terre') { if (cap !== null && Math.abs(ecart(cap, this.cap)) < 0.45 && this.v < 0.1) cap = this.cap; this.deplace(dt, 0, 0, cap); return; }
    const lim = (a) => { let v = typeof a === 'number' ? a : ALLURES[a] ?? 1.35; if (this.acc > 0.5) v = Math.min(v, 1.5); if (this.vis.oui) v = Math.min(v, 2.9); if (this.boite > 0) v = Math.min(v * 0.5, 1.7); return v * this.vitesseMax * (0.95 + this.k * 0.1); };
    if (o.type === 'tourne') { this.deplace(dt, 0, 0, o.cap); if (Math.abs(ecart(o.cap, this.cap)) < 0.03) this.change(null); return; }
    let tx, tz, v = lim(o.allure), arrive = o.arrive ?? 0.35; o.t += dt;
    if (o.type === 'suit') { const c = o.cible.entite || o.cible; tx = c.x; tz = c.z; const d = Math.hypot(tx - this.x, tz - this.z), vc = Math.hypot(c.vx || 0, c.vz || 0); if (c.mort && o.cible.mort) { this.change(null); return; } o.va = d > o.d + (o.va ? 0.15 : 0.9); if (!o.va) { this.deplace(dt, 0, 0, cap ?? (d > 0.6 && Math.abs(ecart(Math.atan2(tx - this.x, tz - this.z), this.cap)) > 0.9 ? Math.atan2(tx - this.x, tz - this.z) : null)); return; } if (o.allure === 'auto') v = lim(Math.min(5.6, Math.max(1.1, vc * 1.05 + (d - o.d) * 0.55))); if (!o.pts || (o.t > 0.8 && (Math.hypot(tx - o.px, tz - o.pz) > 1.2 || o.t > 3))) { o.t = 0; o.px = tx; o.pz = tz; o.pts = this.A.chemins.cherche(this.x, this.z, tx, tz) || [[tx, tz]]; o.i = 0; } arrive = o.d; }
    else if (o.type === 'fuit') { o.reste -= dt; if (o.reste <= 0) { const ok = o.ok; o.ok = null; this.change(null); ok?.(true); return; } if (!o.pts || o.i >= o.pts.length || o.t > 5) { o.t = 0; o.pts = this.echappe(o.depuis); o.i = 0; } arrive = 0.6; }
    else { tx = o.x; tz = o.z; if (!o.pts || (o.long && o.i > 0 && o.t > 4)) { o.t = 0; const p = this.A.chemins.cherche(this.x, this.z, tx, tz); if (!p) { o.pts = [[tx, tz]]; o.force = true; } else { o.pts = p; o.long = !!p.long; } o.i = 0; } }
    if (!o.pts?.length) o.pts = [[tx ?? this.x + Math.sin(this.cap) * 3, tz ?? this.z + Math.cos(this.cap) * 3]]; if (o.i >= o.pts.length) o.i = o.pts.length - 1; const P = o.pts; let q = P[o.i], dx = q[0] - this.x, dz = q[1] - this.z, d = Math.hypot(dx, dz); const fin = o.i >= P.length - 1; if (!fin && (d < 0.55 || (d < 1.4 && this.A.chemins.voit(this.x, this.z, P[o.i + 1][0], P[o.i + 1][1])))) { o.i++; q = P[o.i]; dx = q[0] - this.x; dz = q[1] - this.z; d = Math.hypot(dx, dz) || 1e-6; }
    if (o.type !== 'fuit' && Math.hypot((tx ?? q[0]) - this.x, (tz ?? q[1]) - this.z) < arrive) { if (o.type === 'suit') { this.deplace(dt, 0, 0, cap); return; } if (o.abrite) this.posture = 'couvert'; const ok = o.ok; o.ok = null; const face = o.face ? Math.atan2(o.face.x - this.x, o.face.z - this.z) : o.cap; this.change(null); if (face !== null && face !== undefined) this.tourne(face); this.dis('arrive'); ok?.(true); return; }
    if (fin && o.type !== 'fuit') v = Math.min(v, 0.5 + Math.max(0, d - arrive) * 2.4); ux = (dx / (d || 1)) * v; uz = (dz / (d || 1)) * v; [ux, uz] = this.evite(ux, uz, v); if (o.type === 'fuit' || !this.vis.oui) cap = null; this.deplace(dt, ux, uz, cap);
    if (this.vr < v * 0.25) { o.bloque = (o.bloque || 0) + dt; if (o.bloque > 1.1) { o.bloque = 0; o.essais = (o.essais || 0) + 1; o.pts = null; const a = Math.atan2(ux, uz) + (this.k > 0.5 ? 1.5 : -1.5); this.x += Math.sin(a) * 0.12; this.z += Math.cos(a) * 0.12; if (o.essais > 6 && o.type === 'va') { const ok = o.ok; o.ok = null; this.change(null); ok?.(false); } } } else o.bloque = 0;
  }
  echappe(p) { const C = this.A.chemins, a0 = Math.atan2(this.x - p.x, this.z - p.z); for (const [da, l] of [[0, 26], [0.5, 24], [-0.5, 24], [1, 20], [-1, 20], [0, 12], [1.5, 16], [-1.5, 16], [0.7, 9], [-0.7, 9]]) { const a = a0 + da + (this.k - 0.5) * 0.4, x = this.x + Math.sin(a) * l, z = this.z + Math.cos(a) * l, q = C.pose(x, z, 6); if (!q) continue; const c = C.cherche(this.x, this.z, q.x, q.z); if (c) return c; } return [[this.x + Math.sin(a0) * 5, this.z + Math.cos(a0) * 5]]; }
  /** S'écarte des gens et des véhicules sur sa route. */
  evite(ux, uz, v) {
    const E = this.jeu.entites, L = this.lp || (this.lp = []); L.length = 0; if (!E) return [ux, uz]; E.pres(this.x, this.z, 2.4, (e) => e !== this.entite && !e.mort && e.genre !== 'objet' && e.genre !== 'vehicule', L); const l = Math.hypot(ux, uz) || 1, fx = ux / l, fz = uz / l; let c = 0, frein = 1;
    for (const e of L) { const dx = e.x - this.x, dz = e.z - this.z, av = dx * fx + dz * fz, co = dx * fz - dz * fx; if (av < -0.2 || Math.abs(co) > 0.75) continue; const w = (1 - Math.max(0, av) / 2.6) * (1 - Math.abs(co) / 0.75); c -= (Math.abs(co) < 0.05 ? (this.k > 0.5 ? 1 : -1) : Math.sign(co)) * w * 1.5; if (av < 0.75 && Math.abs(co) < 0.4) frein = Math.min(frein, 0.35); } if (!c && frein === 1) return [ux, uz]; const k = v * borne(c, -0.9, 0.9); return [ux * frein + fz * k, uz * frein - fx * k];
  }
}
const ax = (X, Z) => { const n = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, x = n(X), y = n([Z[1] * x[2] - Z[2] * x[1], Z[2] * x[0] - Z[0] * x[2], Z[0] * x[1] - Z[1] * x[0]]); return { X: x, Y: y, Z: [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]] }; };
void COUPS; const LEVES = { d: ax([0.05, 1, 0.08], [1, 0, 0.1]), g: ax([-0.05, 1, 0.08], [1, 0, -0.1]) };
void V;
