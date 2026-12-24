// Prendre un taxi comme passager : on l'appelle au téléphone (application « Taxi »), ou l'on ouvre la portière arrière d'un taxi arrêté dans la rue (touche E). On choisit où aller,
// on regarde la ville passer, et l'on peut sauter le trajet. Le taxi est un vrai véhicule de la circulation, conduit par les pilotes du jeu ; le compteur tourne au kilomètre.
import { pointSur } from '../jeu/outils.js';
const FIXE = { avance: 0, cote: 0, course: false, lent: false }, borne = (x, a, b) => (x < a ? a : x > b ? b : x), ecart = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), t4 = [0, 0, 0, 0], PRISE = 4, KM = 2.2, MINI = 8;
/** grands repères proposés quand on ne sait pas où aller : noms publics, places retrouvées dans les lieux du jeu */
const CELEBRES = [/Bellecour/, /Terreaux/, /Fourvi/];
/** et dans tout Lyon, à leur vraie place (gares, stations et arrêts de la Métropole) ; seulement là où la ville est ouverte */
const GRANDS = [['Gare de la Part-Dieu', 2000, -484], ['Gare de Perrache', -366, 924], ['Parc de la Tête d’Or', 940, -1900], ['Confluence', -967, 1936], ['La Croix-Rousse', -60, -1861], ['Fourvière', -821, -480], ['Gare de Vaise', -2273, -2361], ['Gerland', -647, 2914], ['Musée des Confluences', -962, 2705], ['Brotteaux', 2105, -1057], ['Jean Macé', 839, 1276], ['Monplaisir', 3129, 1311], ['Grange Blanche', 3690, 1564]];
export class Taxi {
  constructor(jeu) {
    this.jeu = jeu; this.c = null; this.occupe_ = false; this.fins = []; if (jeu.invites) this.fins.push(jeu.invites.ajoute((J) => this.invite(J)));
    if (Array.isArray(jeu.applis)) jeu.applis.push({ cle: 'taxi', nom: 'Taxi', icone: 'taxi', neuf: () => this.c?.etat === 'attend', page: () => this.page() }); if (Array.isArray(jeu.epingles)) jeu.epingles.push(() => (this.c && /vient|attend/.test(this.c.etat) ? [{ x: this.c.v.x, z: this.c.v.z, ic: 'T', nom: 'Ton taxi', colle: true }] : []));
  }
  // ---------- où aller, à quel prix
  prix(d) { return Math.max(MINI, Math.round(PRISE + KM * d * 1.35 / 1000)); }
  /** ce que le chauffeur propose, du plus utile au plus loin */
  lieux(n = 16) {
    const { partie: P, J } = this.jeu, L = [], met = (cle, texte, p) => { if (!p || !isFinite(p.x) || L.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 60)) return; const d = Math.hypot(p.x - J.x, p.z - J.z); if (d > 130) L.push({ cle, texte, x: p.x, z: p.z, d }); };
    met('repere', 'À ton repère sur la carte', P?.repere); const g = [...(P?.garages || [])].sort((a, b) => Math.hypot(a.x - J.x, a.z - J.z) - Math.hypot(b.x - J.x, b.z - J.z))[0]; if (g) met('garage', g.name, g); for (const r of CELEBRES) { const d = (P?.dests || []).find((q) => r.test(q.name)); if (d) met('l' + L.length, d.name, d); }
    for (const [nom, x, z] of GRANDS) if (this.jeu.W.dedans?.(x, z, 20) && !L.some((q) => q.texte === nom)) met('l' + L.length, nom, { x, z }); return L.slice(0, n);
  }
  refus() { const { partie: P } = this.jeu, e = this.jeu.loi?.etoiles ?? P?.police?.etoiles ?? 0; return this.c ? 'Ton taxi est déjà en route.' : P?.m ? 'Termine d’abord ce que tu as commencé.' : e > 0 ? 'Aucun taxi ne vient tant que la police te cherche.' : this.jeu.J.salle ? 'Sors d’abord dans la rue.' : (P?.save?.money ?? 0) < MINI ? `Il faut au moins ${MINI} € pour une course.` : null; }
  page() {
    const non = this.refus(), j = this.jeu; if (this.c) return [{ titre: 'Ton taxi arrive', sous: `${Math.round(Math.hypot(this.c.v.x - j.J.x, this.c.v.z - j.J.z))} m`, texte: 'Il s’arrête au plus près, sur la chaussée.', bouton: 'Annuler', action: () => { this.annule(); j.tel?.ferme?.(); } }];
    if (non) return [{ titre: 'Taxi', texte: non }]; return this.lieux().map((l) => ({ titre: l.texte, sous: `${(l.d * 1.35 / 1000).toFixed(1).replace('.', ',')} km, environ ${this.prix(l.d)} €`, bouton: 'Appeler', action: () => { j.tel?.ferme?.(); this.appelle(l); } }));
  }
  // ---------- l'appeler, l'arrêter
  /** point de la chaussée le plus proche, dans le sens de la rue */
  rue(x, z, r = 60) { const q = this.jeu.W.reseau?.proche?.(x, z, r, (e) => e.t <= 6 && !e.tunnel && e.len > 18); if (!q) return null; pointSur(q.e.pts, q.e.cum, q.s, t4); return { x: t4[0], z: t4[1], cap: Math.atan2(t4[2], t4[3]) }; }
  appelle(but) {
    const j = this.jeu, J = j.J, ou = this.rue(J.x, J.z, 90), non = this.refus(); if (non || !ou) { j.ui.toast(non || 'Aucune rue assez proche pour un taxi.'); return false; } let d0 = null;
    for (let k = 0; k < 40 && !d0; k++) { const a = Math.random() * 6.283, d = 80 + Math.random() * 90, p = this.rue(ou.x + Math.sin(a) * d, ou.z + Math.cos(a) * d, 40); if (p && Math.hypot(p.x - J.x, p.z - J.z) > 65 && (k > 20 || !j.W.voit || !j.W.voit(J.x, J.z, p.x, p.z)) && !j.vehicules.pres(p.x, p.z, 7).length) d0 = p; } if (!d0) { j.ui.toast('Aucun taxi libre pour le moment.'); return false; }
    const v = j.vehicules.cree({ modele: 'taxi', x: d0.x, z: d0.z, cap: d0.cap, conducteur: true, mission: true }); if (!v) return false; this.c = { v, etat: 'vient', but, ou, t: 0 }; j.vehicules.dirige(v, { vers: { x: ou.x, z: ou.z }, style: 'calme', arret: true, fini: () => { if (this.c?.v === v) this.c.la = true; } }); j.ui.toast('Ton taxi arrive.'); return true;
  }
  annule() { const c = this.c; if (!c) return; this.c = null; this.renvoie(c.v); }
  /** il repart dans la ville, et disparaît une fois hors de vue */
  renvoie(v) { const j = this.jeu; if (!v || !(v.id >= 0) || v.etat === 'epave' || v === j.vehicules.joueur) return; v.mission = v.garde = false; const s = Math.sin(v.cap), c = Math.cos(v.cap), p = this.rue(v.x + s * 260, v.z + c * 260, 160); if (!p) { j.vehicules.libere(v); return; } j.vehicules.dirige(v, { vers: p, style: 'calme', arret: true, fini: () => { this.partis?.delete(v); if (v.id >= 0 && v !== j.vehicules.joueur) j.vehicules.libere(v); } }); (this.partis ||= new Set()).add(v); }
  /** taxi arrêté dont on touche la moitié arrière : on monte ; à l'avant, le jeu propose toujours de sortir le conducteur */
  arrete(J) { const l = this.jeu.vehicules.pres(J.x, J.z, 6); for (const v of l) { if (v.modele !== 'taxi' || !v.conducteur || v.etat === 'epave' || v.feu > 0 || (v.v || 0) > 2.4 || v === this.jeu.vehicules.joueur) continue; const s = Math.sin(v.cap), c = Math.cos(v.cap), dx = J.x - v.x, dz = J.z - v.z, u = dx * s + dz * c, w = Math.abs(dx * c - dz * s); if (u < .15 && u > -v.L / 2 - .4 && w < v.l / 2 + 1.5) return v; } return null; }
  invite(J) {
    const c = this.c; if (c?.etat === 'roule') return { d: 0, priorite: 3, texte: c.saute ? '' : 'Arriver tout de suite', action: () => this.saute() }; if (!J.pied || this.occupe_ || J.salle) return null;
    if (c?.etat === 'attend') { const d = Math.hypot(c.v.x - J.x, c.v.z - J.z); return d < 4.6 ? { d: .3, priorite: 2, texte: 'Monter dans le taxi', action: () => this.monte(c.v, c.but) } : null; }
    const v = !this.refus() && this.arrete(J); return v ? { d: .4, priorite: 1, texte: 'Prendre ce taxi', action: () => this.choisit(v) } : null;
  }
  async choisit(v) {
    const j = this.jeu, L = this.lieux(8), argent = j.partie.save.money; if (!L.length || this.occupe_) return; this.occupe_ = true; this.tenu = v; let k = null; try { k = await j.ui.choix('Où va-t-on ?', L.map((l) => ({ cle: l.cle, texte: l.texte, detail: `${(l.d * 1.35 / 1000).toFixed(1).replace('.', ',')} km`, prix: this.prix(l.d), bloque: argent < this.prix(l.d) })), { annulable: true }); } finally { this.occupe_ = false; this.tenu = null; }
    const but = L.find((l) => l.cle === k); if (but && v.id >= 0 && v.etat !== 'epave' && Math.hypot(v.x - j.J.x, v.z - j.J.z) < 12) this.monte(v, but);
  }
  // ---------- la course
  monte(v, but) {
    const j = this.jeu, M = j.marcheur, J = j.J, r = this.rue(but.x, but.z, 120) || but, c = (this.c = { v, but, r, etat: 'roule', t: 0, prix: this.prix(Math.hypot(but.x - v.x, but.z - v.z)), calme: 9, d: 6.4, p: null, saute: false }); v.mission = v.garde = true; j.vehicules.dirige(v, { vers: { x: r.x, z: r.z }, style: 'calme', arret: true, fini: () => { if (this.c === c) c.la = true; } });
    j.piloteMarche = () => FIXE; M.montre?.(false); if ('lacet' in M) M.lacet = v.cap; if (M.r && 'camTan' in M.r) M.r.camTan = .16; c.lac = M.lacet; c.vue = (cam, dt) => this.regarde(cam, dt || 1 / 60); j.cameraPrise = c.vue; j.son?.('portiere'); j.ui.toast(`Direction ${but.texte.replace(/^À ton /, 'ton ')}. Compteur : environ ${c.prix} €`); j.bus?.emet('taxi', { etat: 'monte', vers: but.texte }); this.suit();
  }
  /** le joueur est là où est la voiture ; un peu au-dessus, pour que personne ne croie qu'elle l'écrase */
  suit() { const { v } = this.c, j = this.jeu, J = j.J, M = j.marcheur, y = v.y + 5; M.montre?.(false); if (M.r) { M.r.x = v.x; M.r.z = v.z; M.r.y = y; M.r.synchro?.(); } M.position?.set?.(v.x, y, v.z); Object.assign(J, { x: v.x, y, z: v.z }); if (J.entite) Object.assign(J.entite, { x: v.x, y, z: v.z }); }
  regarde(cam, dt) {
    const c = this.c; if (!c) return; const j = this.jeu, M = j.marcheur, v = c.v, l = M.lacet ?? v.cap; if (Math.abs(ecart(l, c.lac)) > .004) c.calme = 0; else c.calme += dt; if (c.calme > 1.6 && 'lacet' in M) M.lacet += ecart(v.cap, l) * Math.min(1, dt * 1.1); c.lac = M.lacet ?? v.cap;
    const a = c.lac, h = borne(M.hauteur ?? -.16, -.75, .12), tx = v.x, ty = v.y + 1.25, tz = v.z; let d = 6.6; const ch = Math.cos(h), px = tx - Math.sin(a) * d * ch, pz = tz - Math.cos(a) * d * ch, k = j.collision?.vue?.(tx, tz, px, pz); if (k < 1) d = Math.max(1.6, d * k - .35); c.d += (d - c.d) * Math.min(1, dt * (d < c.d ? 12 : 2.5));
    const x = tx - Math.sin(a) * c.d * ch, z = tz - Math.cos(a) * c.d * ch, y = Math.max(ty - Math.sin(h) * c.d + .35, (j.W.h?.(x, z, v.y + 1) ?? -1e9) + .4); cam.up.set(0, 1, 0); cam.position.set(x, y, z); cam.fov = 60; cam.lookAt(tx + Math.sin(a) * 1.5, ty + .15, tz + Math.cos(a) * 1.5);
  }
  async saute() {
    const c = this.c, j = this.jeu; if (!c || c.saute || c.etat !== 'roule') return; c.saute = true; try { await j.ui.fondu(c.but.texte, async () => { if (this.c !== c) return; const v = c.v, r = c.r; this.rend(false); if (v.id >= 0) j.vehicules.retire(v); const p = this.trottoir({ x: r.x, z: r.z, cap: r.cap ?? 0, y: undefined, l: 1.8 }); await j.tp(p.x, p.z, p.cap, { pied: true }); }, .5); } finally { this.paie(c); }
  }
  /** où l'on pose le pied : du côté droit, sinon à gauche, sinon derrière */
  trottoir(v) { const W = this.jeu.W, s = Math.sin(v.cap), c = Math.cos(v.cap); for (const [w, u] of [[-1.6, -.4], [1.6, -.4], [-2.6, -.4], [2.6, -.4], [0, -4]]) { const x = v.x + c * w * (v.l / 1.8) + s * u, z = v.z - s * w * (v.l / 1.8) + c * u; if (!W.batimentA?.(x, z) && !W.surEau?.(x, z)) return { x, z, cap: v.cap + (w < 0 ? -Math.PI / 2 : w > 0 ? Math.PI / 2 : Math.PI) }; } return { x: v.x, z: v.z, cap: v.cap }; }
  /** rend la main au joueur */
  rend(pose = true) {
    const c = this.c, j = this.jeu, M = j.marcheur; if (!c) return; this.c = null; if (c.etat !== 'roule') return; if (j.cameraPrise === c.vue) j.cameraPrise = null; j.piloteMarche = null; if (pose) { const v = c.v, p = this.trottoir(v), y = j.W.h(p.x, p.z, v.y + .5); M.place(p.x, y, p.z, p.cap); Object.assign(j.J, { x: p.x, y, z: p.z }); j.son?.('portiere'); } M.montre?.(true); if (j.cam) j.cam.saut = true;
  }
  paie(c) { const j = this.jeu, P = j.partie, k = Math.min(c.prix, P.save.money); P.paie?.(-k, 'Taxi'); j.ui.toast(`Course : ${k} €`); j.bus?.emet('taxi', { etat: 'arrive', vers: c.but.texte, prix: k }); }
  maj(dt) {
    const j = this.jeu; if (this.tenu) this.tenu.arret = Math.max(this.tenu.arret || 0, .6); if (this.partis?.size) for (const v of this.partis) { if (!(v.id >= 0) || v === j.vehicules.joueur) this.partis.delete(v); else if (Math.hypot(v.x - j.J.x, v.z - j.J.z) > 140) { this.partis.delete(v); j.vehicules.retire(v); } }
    const c = this.c; if (!c) return; const v = c.v; c.t += dt; if (!(v.id >= 0) || v.etat === 'epave' || v.feu > 0 || v === j.vehicules.joueur) { if (c.etat === 'roule') this.rend(); else this.c = null; j.ui.toast('Ton taxi n’ira pas plus loin.'); return; }
    if (c.etat === 'vient') { const d = Math.hypot(v.x - c.ou.x, v.z - c.ou.z); if (d < 9 && (v.v || 0) < .8 || c.la) { c.etat = 'attend'; c.t = 0; c.la = false; j.son?.('klaxon', v.x, v.z, 'taxi'); } else if (c.t > 75) { j.vehicules.retire(v); const p = c.ou; const w = j.vehicules.cree({ modele: 'taxi', x: p.x, z: p.z, cap: p.cap, conducteur: true, mission: true }); if (w) { c.v = w; c.etat = 'attend'; c.t = 0; } else this.c = null; } }
    else if (c.etat === 'attend') { if (c.t > 70 || Math.hypot(v.x - j.J.x, v.z - j.J.z) > 90) { this.c = null; this.renvoie(v); j.ui.toast('Ton taxi est reparti.'); } }
    else if (c.etat === 'roule' && !c.saute) { if (j.J.entite?.mort || j.partie?.m) { this.rend(); return; } this.suit(); const d = Math.hypot(v.x - c.r.x, v.z - c.r.z); if (c.la || (d < 14 && (v.v || 0) < .5) || (c.t > 30 && d < 45 && (v.v || 0) < .3)) { this.rend(); this.paie(c); this.renvoie(v); } }
  }
  dispose() { if (this.c) { const v = this.c.v; this.rend(); if (v.id >= 0) this.jeu.vehicules.retire(v); } for (const f of this.fins) f?.(); }
}
