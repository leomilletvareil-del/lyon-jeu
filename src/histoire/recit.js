// Couche d'écriture des missions de l'histoire, au-dessus des verbes de src/jeu/recit/ (docs/equipes/jeu.md, § 8).
//   const h = aide(m, 'h01');     h.joue('bloc')  h.cause('bavardage')  yield* h.scene('bloc', …)  yield* h.agit('bouchon:comptoir', 'Servir')
// Règles : les textes viennent des scènes écrites (textes.js), les lieux de lieux.js (« cle », « cle@auto », « interieur:point »), jamais de coordonnées ici.
// Tout reste sans effet pendant une reprise accélérée (m.rapide), et rien ne plante si un intérieur, un corps ou une arme manque.
import { bloc, existe } from './textes.js';
import { LIEUX, PORTES_INTERIEURS, INTERIEURS } from './lieux.js';
import { PERSONNAGES, varie } from './personnages.js';
import { Discretion, ronde } from './discretion.js';
import { Cadreur } from './cadre.js';
import { donneGestes } from './joueur.js';
import { objet } from './accessoires.js';

const SEMAINE = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const attente = (fini) => ({ get fini() { return fini(); }, arrete() {}, *[Symbol.iterator]() { while (!fini()) yield; } }), FINI = attente(() => true);
const ecart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** à la place d'un personnage que le jeu n'a pas pu créer : tout existe, rien ne bouge */
const fantome = (o) => ({ ...o, fantome: true, x: o.x, z: o.z, y: o.y || 0, cap: o.cap || 0, v: 0, qui: o.qui, nom: o.nom || '', entite: { x: o.x, y: 0, z: o.z, h: 1.75, vie: 100, mort: false }, va: async () => true, suit() {}, fuit: async () => true, arrete() {}, regarde() {}, vise() {}, tire: () => false, frappe() {}, joue: async () => true, finGeste() {}, parle() {}, monte: async () => true, descend() {}, place(x, z, c) { this.x = this.entite.x = x; this.z = this.entite.z = z; this.cap = c ?? this.cap; }, retire() {}, sur() { return this; }, tombe() {} });
/** le même acteur, dont parle() ne fait que bouger les lèvres (la réplique est déjà dite) */
const muets = new WeakMap(), levres = (a) => { if (!a || a.joueur || !a.parle) return a; let q = muets.get(a); if (!q) muets.set(a, (q = Object.create(a, { parle: { value: (t, o) => a.parle(t, { ...o, muet: true }) } }))); return q; };
/** coupe un texte en pages d'à peu près max caractères, à la fin d'une phrase si possible, sinon après une virgule */
export function pages(t, max) { if (t.length <= max) return [t]; const c = t.length / Math.ceil(t.length / max); let b = -1, bn = 1e9; for (let i = 0; i < t.length; i++) { if (t[i] !== ' ' || i > max || i < c * 0.4 || t.length - i < 14) continue; const f = /[.!?…]$/.test(t.slice(0, i)) || t[i - 1] === '»', v = /[,;:]$/.test(t.slice(0, i)), n = Math.abs(i - c) + (f ? 0 : v ? 34 : 75); if (n < bn) { bn = n; b = i; } } return b < 0 ? [t] : [t.slice(0, b), ...pages(t.slice(b + 1), max)]; }
export const aide = (m, fichier) => (m.aide ||= new Aide(m, fichier));

export class Aide {
  constructor(m, fichier) { this.m = m; this.jeu = m.jeu; this.f = fichier; this.vus = new Map(); this.dedans = null; this.guets = []; this.tChoc = 9; this.a = {}; this.rues = new Map(); if (existe(fichier, 'echec_mort')) m.defait.push(m.jeu.bus.on('mort', (e) => { if (e.cible === m.jeu.J.entite && m.jeu.partie.m === m) m.jeu.partie.termine({ ok: false, texte: this.texte('echec_mort') }); }, -5)); this.chaque((dt) => { this.tChoc = (m.choc || 0) > 4 ? 0 : this.tChoc + dt; try { donneGestes(m.jeu); m.jeu.marcheur?.r?.tique?.(dt); } catch { /* corps simple */ } }); m.defait.push(() => { try { m.jeu.marcheur?.r?.finGeste?.(); } catch { /* corps simple */ } }); this.sourdine(); this.feuillete(); }
  /** une longue réplique se lit en deux temps : trois lignes au plus à l'écran, coupées à la phrase */
  feuillete() {
    const u = this.jeu.ui, s0 = u?.sousTitre; if (!s0 || s0.pages || typeof document === 'undefined') return; let jeton = 0; const f = function (nom, texte, s) {
      const n = ++jeton; if (nom === null || typeof texte !== 'string') return s0.call(u, nom, texte, s); const P = pages(texte, document.body.classList.contains('tactile') ? 88 : 125); if (P.length < 2) return s0.call(u, nom, texte, s); const T = s ?? 1.4 + texte.length * 0.058, L = P.reduce((t, p) => t + p.length, 0); let t = 0; P.forEach((p, i) => { const d = (T * p.length) / L; if (!i) s0.call(u, nom, p, d + 0.4); else setTimeout(() => { if (n === jeton) s0.call(u, nom, p, d + 0.3); }, t * 1000); t += d; }); return undefined;
    }; f.pages = true; u.sousTitre = f;
  }
  /** enlève les voitures garées à moins de r mètres : on ne joue pas une scène dans une camionnette */
  vide(p, r = 4.5) { if (this.rapide) return; const G = this.jeu.garees, q = this.pt(p); try { for (const c of G?.alentour?.(q.x, q.z, r + 2.5) || []) if (!c.garde && !c.perso && Math.hypot(c.x - q.x, c.z - q.z) < r + (c.L || 4.5) / 2) G.enleve(c); } catch (e) { console.warn('[histoire] places', e.message); } }
  /** un bruit qui manque à la banque de sons ne doit jamais arrêter une mission */
  sourdine() { const j = this.jeu, s = j.son; if (!s || s.sur) return; const f = (...a) => { try { return s(...a); } catch (e) { if (!f.dit) { f.dit = true; console.warn('[histoire] son', a[0], e.message); } } }; f.sur = true; j.son = f; }
  get I() { return this.jeu.systemes?.get('interieurs') || null; }
  get J() { return this.jeu.J; }
  get rapide() { return this.m.rapide; }
  get D() { return this.jeu.dialogues; }

  // ---------- plusieurs surveillances à la fois ; renvoie de quoi l'arrêter
  chaque(f) { const m = this.m, l = this.guets; l.push(f); m.chaque = (dt) => { for (let i = l.length - 1; i >= 0; i--) l[i](dt); }; return () => { const i = l.indexOf(f); if (i >= 0) l.splice(i, 1); }; }
  /** fil parallèle : une fonction génératrice qui avance à chaque image pendant que le récit continue */
  fil(g) { if (this.rapide) return FINI; const it = g.call(this); let fini = false; const f = { get fini() { return fini; }, arrete() { fini = true; }, *[Symbol.iterator]() { while (!fini) yield; } }; this.m.suivis.push(() => { if (!fini && it.next().done) fini = true; return fini; }); return f; }

  // ---------- textes
  l(b, { de = 0, a = Infinity, si = null } = {}) { const q = typeof b === 'string' ? bloc(this.f, b) : b; return (q?.l || []).filter((r, i) => i >= de && i < a && (!si || si(r, i))); }
  bloc(b) { return bloc(this.f, b); }
  /** une variante au hasard, pas deux fois de suite la même */
  tire(b) { const L = this.l(b); if (!L.length) return null; let v = this.vus.get(b); if (!v || v.length >= L.length) this.vus.set(b, (v = v?.length > 1 ? [v[v.length - 1]] : [])); const R = L.filter((r) => !v.includes(r.cle)), r = R[Math.floor(Math.random() * R.length)] || L[0]; v.push(r.cle); return r; }
  texte(b) { return this.tire(b)?.texte || ''; }

  // ---------- parler
  /** le joueur, vu comme un acteur : pour la caméra et les lèvres */
  moi() { if (this.moi_) return this.moi_; const j = this.jeu, J = j.J, C = () => j.marcheur?.r, ess = (f) => { try { return f(); } catch { /* corps absent ou geste inconnu */ } }; return (this.moi_ = { joueur: true, get qui() { return j.personnages?.courant?.cle; }, get x() { return J.x; }, get y() { return J.y; }, get z() { return J.z; }, get cap() { return J.cap; }, get entite() { return J.entite; }, h: 1.76, parle: (t, o) => ess(() => C()?.parle?.(t, o)), joue: (n, o) => ess(() => C()?.joue?.(n, o)), regarde: (p) => ess(() => C()?.regarde?.(p)) }); }
  /** le corps de quelqu'un : acteur présent, joueur, ou null (voix seule) */
  corps(cle, nom = null) { if (cle && typeof cle === 'object') return cle; if (this.jeu.personnages?.courant?.cle === cle) return this.moi(); const L = this.m.acteurs.filter((q) => q.qui === cle && !q.entite?.mort && !q.parti), v = this.a[cle]; if (nom) { const r = L.find((q) => q.role === nom); if (r) return r; } if (L.length > 1 && /^(passante?|mutualiste|marinier|mariniere|collaborateur|portegant|ravaleur|agente?)$/.test(cle)) return L.reduce((b, q) => (ecart(q, this.J) < ecart(b, this.J) ? q : b)); return L.includes(v) ? v : L[L.length - 1] || null; }
  voix(r) { const p = PERSONNAGES[r.qui] || {}; return { cle: r.qui, nom: r.nom || p.nom || r.qui, couleur: p.couleur || '#5a6272', voix: r.qui, acteur: levres(this.corps(r.qui, r.nom)) }; }
  dis(r, o = {}) { if (this.rapide || !r) return FINI; const q = this.D.dis(this.voix(r), r.texte, { voix: r.qui, cle: r.cle, ...o }); return attente(() => q.fini); }
  *suite(L, fn = null) { let i = 0; for (const r of L) { if (r.silence) yield* this.m.attend(r.silence); fn?.[i++]?.(); yield* this.dis(r); } }
  /** ° toutes les répliques d'un bloc, l'une après l'autre ; yield* pour attendre la dernière. fn : { 2: () => … } exécutée quand commence la troisième (faite aussi en reprise) */
  joue(b, o) { const L = this.l(b, o), fn = o?.fn; if (this.rapide) { for (const k in fn || {}) fn[k](); return FINI; } return this.fil(function* () { yield* this.suite(L, fn); }); }
  /** ° une variante au hasard ; repos : secondes minimum entre deux ; urgent : coupe la parole */
  un(b, { repos = 0, urgent = false } = {}) { if (this.rapide) return FINI; const t = this.jeu.temps, k = 'r:' + b; if (repos && t - (this.vus.get(k) ?? -1e9) < repos) return FINI; if (!urgent && repos && this.D.occupe) return FINI; this.vus.set(k, t); return this.dis(this.tire(b), { urgent }); }
  /** le moment se prête-t-il à une conversation ? */
  get tranquille() { const j = this.jeu; return !j.sceneActive && !(j.police?.etoiles > 0) && this.tChoc > 2.2 && !j.figeUi; }
  /** ° bavardage : avance quand tout est calme, se tait dès que ça chauffe, reprend avec un mot de liaison. Un nouveau bavardage remplace le précédent. */
  cause(b, { apres = 1, ecart: gap = 0.45, si = null, de, a, avec = null } = {}) {
    if (this.rapide) return FINI; this.bavarde?.arrete(); const L = this.l(b, { de, a }), ok = () => this.tranquille && (!si || si()) && (!avec || this.avec(avec)); let n = 0;
    const f = this.fil(function* () {
      yield* this.m.attend(apres); let coupe = 0;
      for (let i = 0; i < L.length; i++) {
        n = i; let t = 0; while (!ok() || this.D.occupe) { t += this.m.dt; if (!ok()) coupe = Math.max(coupe, t); yield; }
        if (coupe > 2.5 && i > 0 && existe('joueurs', 'reprise_' + L[i].qui)) yield* this.dis(this.tireDe('joueurs', 'reprise_' + L[i].qui)); coupe = 0;
        if (L[i].silence) yield* this.m.attend(L[i].silence); const q = this.dis(L[i]); while (!q.fini) { if (this.tChoc < 0.2) { this.D.coupe(); coupe = 3; } yield; } yield* this.m.attend(gap);
      } n = L.length;
    }); Object.defineProperty(f, 'reste', { get: () => (f.fini ? 0 : L.length - n) }); return (this.bavarde = f);
  }
  /** arrivé trop tôt : laisse finir la conversation s'il n'en reste presque rien, sinon la coupe */
  *finit(f = this.bavarde, max = 5) { if (!f || this.rapide) return; if ((f.reste ?? 0) > max) { f.arrete(); return; } let t = 0; while (!f.fini && t < 40) { t += this.m.dt; yield; } f.arrete(); }
  tireDe(f, b) { const s = this.f; this.f = f; try { return this.tire(b); } finally { this.f = s; } }
  /** ° appel : la partie continue */
  tel(b) { if (this.rapide) return FINI; const B = this.bloc(b); if (!B) return FINI; const moi = this.jeu.personnages?.courant?.cle; return this.m.appel(B.avec || B.l.find((r) => r.qui !== moi)?.qui || 'inconnu', B.l.map((r) => [r.qui === moi ? 'moi' : r.qui, r.texte, { cle: r.cle, voix: r.qui }])); }
  /** ° messages écrits, l'un après l'autre */
  sms(b, delai = 0.4) { const L = this.l(b); return this.fil(function* () { yield* this.m.attend(delai); for (const r of L) { this.m.dit(r.qui, r.texte); yield* this.m.attend(1.6); } }); }
  /** ° conversations d'ambiance, dans le désordre, tant que le fil n'est pas arrêté */
  fond(b, { ecart: gap = 4, r = 30 } = {}) { return this.fil(function* () { for (;;) { yield* this.m.attend(gap * (0.6 + Math.random() * 0.8)); if (this.jeu.sceneActive || this.D.occupe) continue; const q = this.tire(b); if (!q) return; const a = this.corps(q.qui); if (a && !a.joueur && ecart(a, this.J) > r) continue; yield* this.dis(q); } }); }
  /** au grand coup : pendant que l'une perce, l'autre vend des obsèques, à l'étage */
  *scene_b() { yield* this.joue('b_zef'); yield* this.cause('b_conversation', { apres: 2, ecart: 1.6 }); }
  *echec(b) { this.m.echec(this.texte(b)); yield; }
  rate(b) { this.m.echec(this.texte(b)); }
  /** résultat de la mission : le procès-verbal de Basile */
  fin(gain = 0, b = 'bilan', o = {}) { return { gain, texte: this.texte(b), ...o }; }

  // ---------- lieux
  /** « cle » (à pied), « cle@auto » (garé), « interieur:point », [x, z, cap] ou { x, z } -> { x, z, y?, cap } */
  pt(ref) {
    if (!ref) return { x: this.J.x, z: this.J.z, cap: this.J.cap }; if (Array.isArray(ref)) return { x: ref[0], z: ref[1], cap: ref[2] || 0 }; if (typeof ref === 'object') return ref;
    if (ref.includes(':')) { const [c, p] = ref.split(':'), q = this.I && (this.I.point || this.I.ancre)?.call(this.I, c, p); return q ? { x: q.x, y: q.y, z: q.z, cap: q.cap ?? 0, dedans: c } : this.dehors(c, p); }
    const [c, mode] = ref.split('@'), L = LIEUX[c]; if (!L) { console.warn(`[histoire] lieu inconnu : ${ref}`); return { x: this.J.x, z: this.J.z, cap: 0 }; } if (mode === 'auto') { const a = L.auto || [L.x, L.z, L.cap]; return { x: a[0], z: a[1], cap: a[2] || 0, cle: c }; } return { x: L.x, z: L.z, cap: L.cap, cle: c };
  }
  /** sans l'équipe INTÉRIEURS : les points d'un intérieur sont rangés dans la rue, devant la porte */
  dehors(cle, nom) {
    const k = cle + ':' + nom, v = this.rues.get(k); if (v) return v; const W = this.jeu.W, [x, z, c] = PORTES_INTERIEURS[cle] || PORTES_INTERIEURS.bouchon, L = INTERIEURS[cle] || [], n = Math.max(0, L.indexOf(nom)), sx = Math.sin(c), sz = Math.cos(c); let b = null;
    for (let t = 0; t < 30 && !b; t++) { const u = (((n + t) % 9) - 4) * 1.7, w = 2.2 + Math.floor(((n + t) % 18) / 9) * 1.5, X = x + sx * w + sz * u, Z = z + sz * w - sx * u; if (!W.batimentA(X, Z) && !W.surEau?.(X, Z) && W.murs.rayon(x + sx * 2, z + sz * 2, X, Z) > 0.99) b = { x: X, z: Z, cap: c + Math.PI, dehors: true }; }
    b ||= { x: x + sx * 2.2, z: z + sz * 2.2, cap: c + Math.PI, dehors: true }; this.rues.set(k, b); return b;
  }
  /** un point libre à d mètres de ref, dans la direction a (relative au cap de ref) ou la plus proche possible ; tourné vers ref */
  pres(ref, d = 1.6, a = 0) { const p = this.pt(ref), W = this.jeu.W; for (let i = 0; i < 16; i++) { const g = (p.cap || 0) + a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.39, x = p.x + Math.sin(g) * d, z = p.z + Math.cos(g) * d; const S = p.dedans && W.salle?.dans(p.x, p.z, p.y) ? W.salle : null; if (S ? S.dans(x, z, p.y) && S.murs.rayon(p.x, p.z, x, z) > 0.98 : p.dedans || (!W.batimentA(x, z) && W.murs.rayon(p.x, p.z, x, z) > 0.98)) return { x, z, y: p.y, cap: g + Math.PI, dedans: p.dedans }; } return { ...p, cap: (p.cap || 0) + Math.PI }; }
  /** avance quelqu'un de L mètres sur son chemin, sans marcher (il était coincé) */
  pousse(a, p, L) { let q = null; try { q = this.jeu.W.itineraire('pied').cherche(a.x, a.z, p.x, p.z); } catch { /* pas de plan */ } let x = a.x, z = a.z, l = L; const R = q?.length >= 4 ? [...q.slice(2), p.x, p.z] : [p.x, p.z]; for (let i = 0; i < R.length && l > 0; i += 2) { const dx = R[i] - x, dz = R[i + 1] - z, d = Math.hypot(dx, dz); if (d <= l) { x = R[i]; z = R[i + 1]; l -= d; } else { x += (dx / d) * l; z += (dz / d) * l; l = 0; } } const o = this.degage({ x, z }); a.place?.(o.x, o.z, Math.atan2(p.x - o.x, p.z - o.z)); }
  /** le même point, écarté des poteaux, des bancs et des murs (grille de marche de l'équipe MOUVEMENT) */
  degage(p) { const C = this.jeu.acteurs?.chemins; if (!C?.pose || p.dedans) return p; let q = null; try { q = C.pose(p.x, p.z, 14); } catch { /* grille pas prête */ } return q ? { ...p, x: q.x, z: q.z } : p; }
  /** le repère d'une pièce, d'après un de ses points dont on connaît la place sur le plan (X, Y, cap en degrés) : rend P(X, Y, cap, Z) -> { x, y, z, cap, dedans } */
  repere(ref, X0, Y0, c0) { const S = this.pt(ref), t = (S.cap || 0) - Math.PI + (c0 * Math.PI) / 180, nx = Math.sin(t), nz = Math.cos(t); return (X, Y, c = 0, Z = 0) => ({ x: S.x + (X - X0) * nz - (Y - Y0) * nx, z: S.z - (X - X0) * nx - (Y - Y0) * nz, y: (S.y ?? 0) + Z, cap: t + Math.PI - (c * Math.PI) / 180, dedans: S.dedans }); }
  d(ref) { return ecart(this.pt(ref), this.J); }
  nomDe(cle) { return LIEUX[cle]?.nom || cle; }

  // ---------- se déplacer
  /** ° va la voiture : jusqu'au lieu, garé */
  *roule(ref, texte, o = {}) { yield* this.m.va(this.pt(typeof ref === 'string' && !ref.includes('@') && !ref.includes(':') ? ref + '@auto' : ref), { rayon: 12, texte, ...o }); }
  /** un trajet en voiture qui raconte quelque chose. cause : bavardage ; une fois la conversation finie, le joueur peut l'écourter (E, sauf passe: false) ; coupe : dans le prologue et pour les essais, au bout de ces secondes, le reste se fait tout seul dans un fondu */
  *trajet(ref, texte, { cause = null, fil = null, coupe = 0, titre = '', heure, avec = null, apres = 2.5, ecart: gap = 0.9, reste = 5, passe = true, ...o } = {}) {
    const m = this.m, j = this.jeu, J = this.J, force = coupe && (this.f === 'h00' || m.P.muet || j.faux), p = this.pt(typeof ref === 'string' && !ref.includes('@') ? ref + '@auto' : ref); if (this.rapide) { if (texte) m.ligne = texte; return; }
    const f = fil || (cause ? this.cause(cause, { apres, ecart: gap, avec }) : null); let t = 0, saute = false; const libre = () => (!f || f.fini) && ecart(p, J) > 320 && J.vehicule && !(j.police?.etoiles > 0) && !j.sceneActive;
    const inv = j.invites.point({ x: J.x, z: J.z, r: 1e7, voiture: true, priorite: 3, texte: 'Passer le trajet', si: () => passe && !J.pied && t > 12 && j.V.vitesse > 4 && libre(), action: () => (saute = true) }), otes = () => inv.retire(); m.defait.push(otes);
    const va = m.va(p, { rayon: 12, texte, ...o }); while (!va.next().done) { t += m.dt; if ((saute || (force && t > coupe)) && libre()) { m.P.but(null); yield* m.promesse(j.ui.fondu(titre, () => this.noirci(async () => { const de = { x: J.x, z: J.z }; if (heure !== undefined) j.regleHeure(heure, 0); await j.tp(p.x, p.z, p.cap || 0); j.cam.saut = true; await this.charge(de); }), 0.6)); break; } yield; } otes(); if (texte) m.ligne = texte; if (f) yield* this.finit(fil ? this.bavarde : f, reste);
  }
  *marche(ref, texte, o = {}) { yield* this.m.va(this.pt(ref), { pied: true, libre: true, rayon: 2.6, texte, ...o }); }
  /** joue une suite, mais l'abandonne (rend null) dès que fini() est vrai */
  *limite(g, fini) { for (;;) { if (fini()) { g.return?.(); this.m.P.but(null); this.D.vide(); return null; } const r = g.next(); if (r.done) return r.value; yield; } }
  /** attendre un appui sur E à cet endroit. maintien : secondes à rester */
  *agit(ref, texte, { ligne = null, r = 2, si = null, maintien = 0, geste = null, but = true } = {}) {
    const m = this.m; if (ligne) m.ligne = ligne; if (this.rapide) return; const c = ref?.entite ? ref : this.pt(ref); let fait = false; const inv = this.jeu.invites.point({ x: c.x, z: c.z, y: c.y, r, priorite: 3, texte, si, action: () => (fait = true) }), otes = () => inv.retire(); m.defait.push(otes); if (but) m.P.but(c, { pied: true, libre: true });
    while (!fait) { inv.x = c.x; inv.z = c.z; inv.y = c.y; yield; } otes(); m.P.but(null); if (geste) this.moi().joue(geste, { duree: Math.max(1.2, maintien) });
    if (maintien) { let t = 0; while (t < maintien) { t += m.dt; m.jauge('action', { valeur: t / maintien, texte }); yield; } m.jauge('action', null); }
  }
  /** tenir quelque chose, touche enfoncée (au doigt : un appui pour tenir, un autre pour lâcher). f(dt, tenu) à chaque image ; fini quand f rend vrai. doux() : les essais lâchent d'eux-mêmes */
  *tient(ref, f, { ligne = null, texte = 'Tenir (reste appuyé)', lache = 'Lâche pour laisser aller', r = 1.7, geste = 'pousse', doux = () => false } = {}) {
    const m = this.m, j = this.jeu, essai = !!(m.P.muet || j.faux); if (ligne) m.ligne = ligne; if (this.rapide) return; const c = this.pt(ref), doigt = () => typeof document !== 'undefined' && document.body.classList.contains('tactile'); let tenu = !!j.faux, en = false;
    const inv = j.invites.point({ x: c.x, z: c.z, y: c.y, r, priorite: 4, texte, action: () => { tenu = doigt() ? !tenu : true; } }), fin = () => { inv.retire(); if (en) try { j.marcheur?.r?.actions?.coupe?.(); } catch { /* corps simple */ } }; m.defait.push(fin); m.P.but(c, { pied: true, libre: true });
    for (;;) { if (tenu && !doigt() && !essai && !j.entrees?.k?.action) tenu = false; if (tenu && (ecart(c, this.J) > r + 0.5 || (essai && doux()))) tenu = false; inv.texte = tenu ? lache : texte; if (tenu !== en) { en = tenu; if (en) this.moi().joue(geste, { duree: 90 }); else try { j.marcheur?.r?.actions?.coupe?.(); } catch { /* corps simple */ } } if (f(m.dt, tenu)) break; yield; } fin(); en = false; m.P.but(null);
  }
  /** tourne quelqu'un vers un point ou quelqu'un d'autre (sans effet sur un corps simple) */
  vers(a, p) { try { if (typeof a?.tourne === 'function') a.tourne(p); else a?.regarde?.(p); } catch { /* corps simple */ } }
  /** plusieurs gestes possibles : { cle: { ref, texte, si } } -> la clé choisie (retenue en cas de reprise) */
  *agitUn(choix, { ligne = null, r = 2 } = {}) { if (ligne) this.m.ligne = ligne; return yield* this.m.note(this.agitUn_(choix, r), Object.keys(choix)[0]); }
  *agitUn_(choix, r) {
    const m = this.m; if (this.jeu.faux) { yield; const l = Object.keys(choix).filter((k) => !choix[k].si || choix[k].si()), k = this.jeu.prefere(l) || l[0], c = this.pt(choix[k].ref); this.J.x = c.x; this.J.z = c.z; return k; } let fait = null; const P = Object.entries(choix).map(([k, o]) => { const c = o.ref?.entite ? o.ref : this.pt(o.ref); return { k, c, inv: this.jeu.invites.point({ x: c.x, z: c.z, y: c.y, r: o.r || r, priorite: 3, texte: o.texte, si: o.si, action: () => (fait = k) }) }; }), otes = () => { for (const p of P) p.inv.retire(); }; m.defait.push(otes); let v = null, t = 0;
    while (!fait) { if ((t -= m.dt) <= 0) { t = 0.5; const b = P.filter((p) => !choix[p.k].si || choix[p.k].si()).reduce((x, p) => (!x || ecart(p.c, this.J) < ecart(x.c, this.J) ? p : x), null); if (b && b !== v) { v = b; m.P.but(b.c, { pied: true, libre: true }); } } for (const p of P) { p.inv.x = p.c.x; p.inv.z = p.c.z; } yield; } otes(); m.P.but(null); return fait;
  }

  // ---------- intérieurs
  /** aller à la porte et entrer */
  *entre(cle, texte = null, { par, porte = true } = {}) {
    const m = this.m, L = Object.values(LIEUX).find((l) => l.interieur === cle); if (porte && L && !this.estDans(cle)) yield* this.marche(L.cle, texte || `Entre : ${L.nom}`, { rayon: 5 }); this.dedans = cle; if (this.rapide || !this.I?.entre) return; this.chezNous(cle); if (!this.estDans(cle)) { const l = this.I.lieu?.(cle), c = l?.cle || cle, inv = l && porte ? this.jeu.invites.point({ x: l.x + Math.sin(l.cap || 0) * 0.6, z: l.z + Math.cos(l.cap || 0) * 0.6, r: 2.1, priorite: 5, texte: `Entrer : ${l.nom}`, si: () => !this.I.courant && this.J.pied, action: () => { this.I.entre(c, { par: par || 'porte' }); } }) : null; /* la porte passe avant la voiture garée devant */ if (inv) m.defait.push(() => inv.retire()); yield* m.interieur(cle, { texte: texte || undefined, par }); inv?.retire(); } this.remet();
  }
  /** ceux qu'on a créés dans une pièce avant qu'elle ne soit chargée ont pris le niveau de la rue, quarante mètres plus haut : on les y remet */
  remet() { const S = this.jeu.W.salle; if (!S) return; for (const a of this.m.acteurs) { const p = a.piece; if (!p || !a.place || a.vehicule || a.entite?.mort || Math.abs((a.y ?? p.y) - p.y) < 2.2 || !S.dans(p.x, p.z, p.y)) continue; a.place(p.x, p.z, a.cap, p.y); if (a.ordre) Object.assign(a.ordre, { pts: null, i: 0, t: 0 }); } }
  estDans(cle) { const c = this.I?.courant; return !!c && (c === cle || this.I.lieu?.(cle)?.cle === c); }
  *sort(o) { this.dedans = null; this.jeu.partie.sansSortie = false; if (this.rapide || !this.I?.courant) return; yield* this.m.sort(o); this.coupe(); }
  /** la caméra ne glisse pas d'un lieu à l'autre : elle coupe */
  coupe() { const c = this.jeu.cam; if (c) { c.fondu = 0; c.saut = true; } }
  /** dans le noir d'un fondu : poser le joueur quelque part, dedans ou dehors */
  async met(ref, { cap } = {}) {
    const I = this.I, j = this.jeu, dedans = typeof ref === 'string' && ref.includes(':'); if (dedans && I?.entre) { const [c, q] = ref.split(':'); this.chezNous(c); this.dedans = c; await I.entre(c, { fondu: false, par: q }); this.remet(); if (cap !== undefined && j.marcheur) { j.marcheur.lacet = cap; } return; }
    if (I?.courant) await I.sort?.({ fondu: false }); this.dedans = dedans ? ref.split(':')[0] : null; j.partie.sansSortie = false; const p = this.pt(ref); await j.tp(p.x, p.z, cap ?? p.cap ?? 0, { pied: true });
  }
  /** le lieu est à nous : ouvert, sans ses employés ni ses clients habituels, et l'on n'en sort pas par mégarde */
  chezNous(cle) { const I = this.I, P = this.jeu.partie; this.lieux ||= new Set(); if (!I || this.rapide) return; P.sansSortie = true; if (this.lieux.has(cle)) return; this.lieux.add(cle); I.ouvre?.(cle); I.peuple?.(cle, false); this.m.defait.push(() => { P.sansSortie = false; I.peuple?.(cle, undefined); }); }

  // ---------- personnages présents
  /** { qui, x, z… } : tenue et corps viennent de personnages.js ; invincible sauf o.mortel */
  acteur(cle, ref, o = {}) {
    const p = this.pt(ref), P = PERSONNAGES[cle] || {}, tenue = o.habits || varie(cle, P.habits), pluie = !!tenue?.parapluie, d = { qui: cle, x: p.x, z: p.z, cap: o.cap ?? p.cap ?? 0, invincible: !o.mortel, camp: 'civil', ...(p.y !== undefined ? { y: p.y } : {}), ...o, ...(pluie ? { habits: { ...tenue, parapluie: 0 } } : tenue !== P.habits && !o.habits ? { habits: tenue } : {}) }; delete d.mortel; for (const k in d) if (d[k] === undefined) delete d[k]; const a = this.m.acteur(d) || fantome({ ...d, nom: P.nom }); a.role = o.role || null; a.piece = p.y !== undefined && p.dedans ? { x: p.x, z: p.z, y: p.y } : null; this.a[cle] = a; if (pluie) this.abrite(a); return a;
  }
  /** parapluie ouvert : le bras le tient quoi qu'il dise ; il se ferme dans une pièce, en voiture ou assis */
  abrite(a) { if (!a.joue || a.fantome) return a; let t = 0; const ouvre = () => { try { a.joue('parapluie', { boucle: true }); } catch { /* corps simple */ } }; if (!a.nu && !this.jeu.W.salle && !a.vehicule) ouvre(); this.chaque((dt) => { if ((t -= dt) > 0 || a.entite?.mort) return; t = 0.35; const g = a.gesteH?.nom === 'parapluie', non = a.nu || a.vehicule || a.posture === 'assis' || a.posture === 'a_terre' || this.jeu.W.salle; if (non) { if (g) a.finGeste?.(true); } else if (!g && !a.geste) ouvre(); }); return a; }
  /** { mado: 'bouchon:comptoir', fine: [x, z] } -> les acteurs, par clé */
  troupe(l, o = {}) { const r = {}; for (const k in l) r[k] = this.acteur(k, l[k], o); return r; }
  /** n inconnus autour d'un point ; ils regardent vers le point */
  figurants(n, ref, { rayon = 4, qui = null, ...o } = {}) { const out = []; for (let i = 0; i < n; i++) { const p = this.pres(ref, rayon * (0.6 + 0.4 * ((i * 7) % 5) / 4), (i / n) * Math.PI * 2); out.push(this.acteur(qui || (i % 2 ? 'passant' : 'passante'), p, { avatar: i % 2 ? 'homme' : 'femme', ...o })); } return out; }
  /** quelqu'un qui reste avec le joueur : suit à pied, monte et descend tout seul */
  compagnon(a, { d = 2 } = {}) { if (!a || a.fantome) return a; let dans = null, sort = 0; const J = this.J; if (!this.rapide) a.suit?.(J, d); const fin = this.chaque((dt) => { if (a.entite?.mort || a.libre) return; const v = J.vehicule; if (v && !dans) { const e = ecart(a, v); if (e < 7 && v.v < 2.5) { dans = v; a.monte?.(v, 'passager'); } else if (e > 45) { dans = v; a.monte?.(v, 'passager', { vite: true }); if (!a.vehicule) { a.place?.(v.x, v.z); a.monte?.(v, 'passager', { vite: true }); } } } else if (!v && dans) { if ((sort += dt) > 0.3) { sort = 0; dans = null; a.descend?.(); a.suit?.(J, d); } } else if (!v && ecart(a, J) > 60) { const p = this.pres(J, 6, Math.PI); a.place?.(p.x, p.z, p.cap); a.suit?.(J, d); } }); a.quitte = () => { fin(); if (a.vehicule) a.descend?.(); a.arrete?.(); }; return a; }
  /** où en est un compagnon : dans la voiture avec moi, ou à portée de voix */
  /** quelqu'un est assis dans la voiture, tout de suite, où qu'il soit */
  embarque(a, v, place = 'passager') { if (!a || !v || a.vehicule === v) return a; if (ecart(a, v) > 3.4) { const s = Math.sin(v.cap || 0), c = Math.cos(v.cap || 0), k = place === 'conducteur' ? 1 : -1; a.place?.(v.x + c * k * 1.5, v.z - s * k * 1.5, v.cap || 0); } a.monte?.(v, place, { vite: true }); return a; }
  avec(a, r = 9) { return a.fantome || a.vehicule === this.J.vehicule || ecart(a, this.J) < r; }
  modele(...l) { const M = this.jeu.M?.vehicules?.modeles || {}; return l.find((k) => (Array.isArray(M) ? M.includes(k) : M[k])) || l[l.length - 1]; }
  /** un véhicule posé exactement à la place de stationnement d'un lieu */
  voiture(ref, { modele = 'berline', couleur, cap, ...o } = {}) { const p = this.pt(typeof ref === 'string' && !ref.includes('@') ? ref + '@auto' : ref); return this.m.vehicule({ route: false, modele: Array.isArray(modele) ? this.modele(...modele) : modele, couleur, x: p.x, z: p.z, cap: cap ?? p.cap ?? 0, garde: true, ...o }); }

  // ---------- se cacher, suivre, courir après
  discret(o) { this.conseil('discret', 0.6); return new Discretion(this, o); }
  ronde(a, points, o) { return ronde(this, a, points, o); }
  /** quelqu'un court le long d'étapes et règle sa vitesse sur le joueur : toujours devant, jamais trop loin. Rend 'arrive' ou 'attrape'. */
  *talonne(a, etapes, { ligne = null, max = 48, patience = 6, perdu = 'echec_seme', prise = 0, touche = null, lent = 1 } = {}) {
    const m = this.m, J = this.J; if (ligne) m.ligne = ligne; if (this.rapide) { const f = this.pt(etapes[etapes.length - 1]); a.place?.(f.x, f.z, f.cap); return 'arrive'; } m.P.but(a, { pied: true, libre: true, icone: 'cible' }); let loin = 0, i = 0, r = null, sec = 0;
    const P = etapes.map((p) => this.degage(this.pt(p))), va = (v) => { const p = P[i]; r = { fini: false, v }; const q = r; Promise.resolve(a.va?.(p.x, p.z, { allure: this.jeu.acteurs.secours ? 'course' : v, arrive: 1 })).then((ok) => { q.fini = true; q.ok = ok; }); }; let ax = a.x, az = a.z, tb = 0, cale = 0, mieux = 1e9, tm = 0, suivante = () => { i++; r = null; cale = 0; mieux = 1e9; tm = 0; }; const doublure = !!this.jeu.acteurs.secours;
    while (i < P.length) {
      const d = ecart(a, J), v = (d < 6 ? 5.6 : d < 14 ? 4.7 : d < 26 ? 3.9 : 3.1) * lent, reste = ecart(a, P[i]); if (reste < 1.7) { suivante(); continue; }
      if (!r) va(v); else if (Math.abs(v - r.v) > 0.5 && !this.jeu.acteurs.secours && (sec += m.dt) > 0.7) { sec = 0; r.v = v; if (a.ordre?.type === 'va') a.ordre.allure = v; else va(v); } if (r?.fini) { r = null; if (reste < 3) { suivante(); continue; } }
      if (reste < mieux - 1) { mieux = reste; tm = 0; } else if ((tm += m.dt) > (doublure ? 2.5 : 9)) { tm = 0; r = null; mieux = 1e9; this.pousse(a, P[i], 11); }
      if (!doublure && (tb += m.dt) > 1.2) { tb = 0; const f = Math.hypot(a.x - ax, a.z - az); ax = a.x; az = a.z; if (f < 0.5 && !a.entite?.mort) { cale++; if (cale === 1) r = null; else { const k = Math.min(1, 3 / Math.max(3, reste)), q = cale > 3 ? P[i] : this.degage({ x: a.x + (P[i].x - a.x) * k, z: a.z + (P[i].z - a.z) * k }); a.place?.(q.x, q.z, Math.atan2(P[i].x - a.x, P[i].z - a.z)); r = null; if (cale > 3) { suivante(); continue; } } } else cale = 0; }
      if (a.entite?.mort) m.echec(touche || 'Il ne dira plus rien'); if (prise && d < prise) { m.P.but(null); return 'attrape'; } loin = d > max ? loin + m.dt : 0; m.extra = loin > 1 ? 'Tu le perds de vue' : `${Math.round(d)} m`; if (loin > patience) this.rate(perdu); yield;
    } m.extra = ''; m.P.but(null); return 'arrive';
  }

  /** des voitures vous collent : on les perd (loin, ou cachées quelques secondes) sans quitter sa route des yeux. Elles se lassent : personne n'est jamais coincé là. bloque() si l'on reste arrêté sous leur nez */
  *echappe(F, { ligne = 'Sème-les', but = null, loin = 85, cache = 2.6, mou = 48, bloque = null, patience = 6, vif = 1 } = {}) {
    const m = this.m, j = this.jeu, J = this.J, W = j.W, essai = !!(m.P.muet || j.faux); if (ligne) m.ligne = ligne; if (this.rapide) return; if (but) m.P.but(this.pt(but), { libre: true }); let t = 0, hors = 0, arret = 0, tV = 0; const vifs = () => F.filter((v) => v.etat !== 'epave' && v.vie !== 0);
    for (;;) {
      t += m.dt; const L = vifs(); if (!L.length || (essai && t > 12)) break; const v = L.reduce((a, b) => (ecart(b, J) < ecart(a, J) ? b : a)), d = ecart(v, J), vu = W.voit(v.x, v.z, J.x, J.z);
      if ((tV -= m.dt) <= 0) { tV = 1.4; for (const q of L) { const e = ecart(q, J); j.vehicules.dirige(q, { suit: J, distance: 2, style: 'furieux', vitesse: vif * (t > mou ? Math.max(5, 14 - (t - mou) * 0.4) : e < 12 ? 14.5 : e < 40 ? 18 : 22) }); } }
      hors = d > loin || (!vu && d > 34) ? hors + m.dt : Math.max(0, hors - m.dt * 1.5); if (hors > cache) break; arret = d < 9 && (J.pied || J.v < 1.6) ? arret + m.dt : 0; if (arret > patience && bloque && !essai) bloque();
      m.extra = arret > 1.6 ? 'Ne reste pas là' : hors > 0.4 ? 'Il te cherche' : `${Math.round(d)} m derrière`; yield;
    }
    m.extra = ''; if (but) m.P.but(null); for (const v of F) if (v.etat !== 'epave') j.vehicules.dirige(v, { stop: true }); const parti = this.fil(function* () { yield* this.m.attend(3); for (;;) { const R = F.filter((v) => v.etat && v.etat !== 'epave' && ecart(v, J) > 70 && !W.voit(v.x, v.z, J.x, J.z)); for (const v of R) { F.splice(F.indexOf(v), 1); for (const a of this.m.acteurs) if (a.vehicule === v) a.retire?.(); j.vehicules.retire(v); } if (!F.length) return; yield* this.m.attend(1); } }); void parti;
  }
  /** la route que le joueur vient de faire : (d) -> le point où il était d mètres plus tôt, tourné dans le sens de la marche ; .L = longueur parcourue */
  trace() { const J = this.J, P = [[J.x, J.z]], a = (d) => { let i = P.length - 1, r = d; while (i > 0) { const [x1, z1] = P[i], [x0, z0] = P[i - 1], l = Math.hypot(x1 - x0, z1 - z0) || 1e-6; if (r <= l) return { x: x1 + ((x0 - x1) * r) / l, z: z1 + ((z0 - z1) * r) / l, cap: Math.atan2(x1 - x0, z1 - z0) }; r -= l; i--; } const [x0, z0] = P[0], q = P[Math.min(2, P.length - 1)]; return { x: x0, z: z0, cap: q === P[0] ? J.cap : Math.atan2(q[0] - x0, q[1] - z0) }; }; a.L = 0; a.fin = this.chaque(() => { const q = P[P.length - 1], l = Math.hypot(J.x - q[0], J.z - q[1]); if (l > 60) { P.length = 0; P.push([J.x, J.z]); a.L = 0; } else if (l > 2.5) { P.push([J.x, J.z]); a.L += l; if (P.length > 160) P.shift(); } }); return a; }
  /** une voiture avec ses deux hommes, à d mètres derrière le joueur, sur la route qu'il vient de prendre (trace) ou sur la rue la plus proche */
  suiveur(d, { trace = null, modele = ['artisan', 'utilitaire'], couleur = '#e9e7e0', qui = 'ravaleur', camp = 'ravaleurs', n = 2, mortel = true } = {}) {
    const m = this.m, J = this.J, p = trace && trace.L > d * 0.8 ? trace(d) : m.accroche(J.x - Math.sin(J.cap) * d, J.z - Math.cos(J.cap) * d), e = trace ? 0 : Math.atan2(Math.sin(p.cap - J.cap), Math.cos(p.cap - J.cap)), v = m.vehicule({ route: false, modele: this.modele(...modele), couleur, x: p.x, z: p.z, cap: Math.abs(e) > 1.6 ? p.cap + Math.PI : p.cap }); v.v = Math.max(6, J.v || 0); v.gens = [];
    for (let i = 0; i < n; i++) { const a = this.acteur(qui, p, { mortel, camp }); a.monte?.(v, i ? 'passager' : 'conducteur', { vite: true }); v.gens.push(a); } return v;
  }

  // ---------- scènes
  /** cadrage automatique : large pour poser, puis champ et contrechamp du même côté, un plan sur celui qui écoute à chaque silence */
  plans(L, o = {}, b = '') {
    const P = [], C = L.map((r) => this.corps(r.qui, r.nom)), premier = C.find(Boolean) || this.moi(); let k = 0, dern = null;
    const autre = (i) => { for (const [d, n] of [[-1, i], [1, L.length - i]]) for (let j = 1; j <= n; j++) { const q = C[i + d * j]; if (q && q !== C[i]) return q; } return C[i] !== this.moi() ? this.moi() : this.m.acteurs.find((a) => a !== C[i]) || null; };
    L.forEach((r, i) => {
      const S = C[i], T = o.vers || autre(i), cote = S === premier ? 1 : -1, w = this.voix(r), qui = { qui: r.qui, nom: w.nom, voix: r.qui, couleur: w.couleur, parle: (t, q) => S?.parle?.(t, { ...q, muet: true }) }, texte = [qui, r.texte, { cle: r.cle, voix: r.qui }], perso = o.plans?.[i] || o.plans?.[r.n];
      if (r.silence && !perso) P.push({ camera: T && S ? { cadre: 'face', sur: T, avec: S, cote: -cote } : dern, duree: Math.min(2.4, r.silence) });
      if (perso?.avant) for (const q of [].concat(perso.avant)) P.push({ duree: 1.6, ...q });
      let cam; if (perso && (perso.camera || perso.cadre)) cam = perso.camera || perso; else if (o.camera) cam = o.camera; else if (!S) cam = dern || { cadre: 'large', sur: premier }; else if (i === 0) cam = T ? { cadre: ecart(S, T) > 5 ? 'large' : 'duo', sur: S, avec: T, cote: 1 } : { cadre: 'large', sur: S }; else if (S === P.dernier && k % 3) cam = dern; else cam = ++k % 5 === 4 && T ? { cadre: 'duo', sur: premier, avec: S === premier ? T : S, cote: 1 } : { cadre: k % 2 || !T ? 'face' : 'epaule', sur: S, avec: T, cote };
      const av = P[P.length - 1]; if (av && cam === dern && av.texte && !perso?.action) av.texte.push(texte); else P.push({ camera: cam, texte: [texte], action: perso?.action, duree: perso?.duree }); dern = cam; P.dernier = S;
    });
    if (o.action) { const a = P[0]?.action; if (P[0]) P[0].action = (m, passe) => { a?.(m, passe); return o.action(m, passe); }; else P.push({ camera: o.camera, action: o.action, duree: 1.5 }); } if (o.fin) P.push({ ...o.fin }); if (o.debut) P.unshift(...[].concat(o.debut).map((q) => ({ ...q }))); P.forEach((p, i) => { p.camera &&= this.objectif(p.camera, `${b || ''} ${i}`); }); return P;
  }
  /** pose quelqu'un (ou le joueur) à une place, tourné comme il faut : à faire sur une coupe */
  pose(q, p) {
    if (this.rapide || !q) return; const P = Array.isArray(p) ? { x: p[0], z: p[1], cap: p[2] } : p, J = this.J, C = this.jeu.marcheur?.r; if (q === J || q.joueur) { try { C?.finGeste?.(true); } catch { /* corps simple */ } try { this.jeu.joueur.tp(P.x, P.z, P.cap ?? J.cap, { pied: true }); } catch { /* joueur simple */ } if (P.cap !== undefined) { J.cap = P.cap; if (C) C.cap = C.camCap = P.cap; } return; }
    q.arrete?.(); q.place?.(P.x, P.z, P.cap ?? q.cap ?? 0, P.y);
  }
  /** scène jouée devant la caméra. o : { debut : plans muets ; plans[i].avant : plans muets avant la réplique i ; plans: { i: {…} }, camera, vers, action, fin, de, a, si, passable, fixe : personne ne se tourne ni ne bouge } */
  /** la rue se tient à distance : à la coupe, ce qui roulait à travers la conversation n'est plus là ; ensuite, ce qui arrive attend un peu plus loin. Rend de quoi l'arrêter */
  ecarteRue(qui) {
    const C = this.jeu.circulation; if (this.rapide || !C?.cars || this.I?.courant || !qui.length) return () => {}; let x = 0, z = 0; for (const a of qui) { x += a.x; z += a.z; } x /= qui.length; z /= qui.length; const mien = new Set(this.m.vehicules || []); for (const c of [...C.cars]) if (!mien.has(c) && !c.garde && Math.hypot(c.x - x, c.z - z) < 15) try { C.enleve(c); } catch { /* déjà partie */ }
    let t = 0; return this.chaque((dt) => { if ((t -= dt) > 0) return; t = 0.25; for (const c of C.cars) { const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz); if (d < 26 && d > 4 && !mien.has(c) && (dx * Math.sin(c.cap || 0) + dz * Math.cos(c.cap || 0)) / d > 0.4) c.arret = Math.max(c.arret || 0, 0.6); } });
  }
  *scene(b, o = {}) { const L = this.l(b, o); this.bavarde?.arrete(); if (!this.rapide && !o.fixe) { this.ecarte(L); this.face(L); } const eteint = this.projecteurs(L, o.lumiere ?? 1), J = this.J, caches = new Set(), qui = this.rapide ? [] : [...new Set(L.map((r) => this.corps(r.qui, r.nom)).filter(Boolean))].slice(0, 8); let tV = 0; const vu = this.rapide ? null : this.chaque((dt) => { if ((tV -= dt) <= 0) { tV = 0.2; const F = this.jeu.systemes?.get?.('gens')?.foule, k = this.jeu.camera?.position; if (F?.proches && this.jeu.sceneActive) { const pres = new Set(); for (const q of [...qui.map((a) => [a.x, a.z, 1.9]), ...(k ? [[k.x, k.z, 1.5]] : [])]) for (const p of F.proches(q[0], q[1], q[2])) if (p.f) pres.add(p.f); for (const f of pres) if (f.visible !== false) { f.visible = false; caches.add(f); } for (const f of caches) if (!pres.has(f) && !this.masques?.includes(f)) { f.visible = true; caches.delete(f); } } } const f = this.jeu.marcheur?.r?.fig; if (f && J.pied && !f.visible && !this.masques?.includes(f)) f.visible = true; /* la caméra de jeu, trop près, l'avait effacé */ }); this.fige = !!o.fixe; const rue = this.ecarteRue([J, ...qui.filter((a) => !a.joueur)]); if (!this.rapide && !this.I?.courant) for (const p of [o.debut, o.fin, ...Object.values(o.plans || {})]) { const c = p?.camera; if (c && !c.cadre) for (const k of ['de', 'a']) { const q = c[k]; if (q) this.vide({ x: q[0], z: q[2] }, 1.2); } } if (this.m.P.muet && typeof window !== 'undefined' && !this.rapide) console.log(`[jeu] scène ${this.f} ${typeof b === 'string' ? b : ''} : ${[this.moi(), ...qui.filter((a) => !a.joueur)].map((a) => `${a.qui || 'joueur'} ${(a.x || 0).toFixed(1)}, ${(a.y || 0).toFixed(1)}, ${(a.z || 0).toFixed(1)} cap ${(a.cap || 0).toFixed(1)}`).join(' ; ')}`); yield* this.m.scene(this.plans(L, o, b), { passable: o.passable !== false }); this.fige = false; rue(); vu?.(); for (const f of caches) f.visible = true; this.demasque(); eteint(); }
  /** lumière de scène : la nuit et dans une pièce, une lampe douce à côté de la caméra, une plus froide derrière ceux qui parlent ; elles suivent chaque plan, sans ombre ni halo */
  projecteurs(L, force = 1) {
    const j = this.jeu, R = j.R, rien = () => {}, t = j.heure; if (this.rapide || !force || !R?.lampes?.ajoute || !(t >= 17.4 || t < 7.8 || this.I?.courant)) return rien;
    const q = R.lampes.ajoute([{ x: 0, y: -90, z: 0, couleur: 0xffd7ae, portee: 9, intensite: 0, halo: 0, jour: 1 }, { x: 0, y: -90, z: 0, couleur: 0xa8c2ff, portee: 7, intensite: 0, halo: 0, jour: 1 }]); if (!q?.lampes) return rien; const [cle, dos] = q.lampes, k = j.camera, qui = [...new Set(L.map((r) => this.corps(r.qui, r.nom)).filter(Boolean))]; let i = -1, x0 = 1e9, z0 = 1e9, fini = false;
    const regle = () => {
      const s = j.sceneActive; if (!s || !k?.matrixWorld) return; const p = k.position; if (s.i === i && Math.hypot(p.x - x0, p.z - z0) < 0.5) return; i = s.i; x0 = p.x; z0 = p.z; const e = k.matrixWorld.elements, ax = -e[8], az = -e[10]; let S = null, n = 1e9;
      for (const a of qui) { const dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz) || 1, c = (dx * ax + dz * az) / d; if (c < 0.3) continue; const v = d * (1.6 - c); if (v < n) { n = v; S = { x: a.x, y: (a.y || 0) + 1.6, z: a.z, d }; } }
      if (!S) { cle.intensite = dos.intensite = 0; q.change(); return; } const d = Math.min(9, S.d), ux = (S.x - p.x) / S.d, uz = (S.z - p.z) / S.d; Object.assign(cle, { x: p.x - uz * (0.5 + d * 0.32), y: S.y + 0.75, z: p.z + ux * (0.5 + d * 0.32), portee: d + 7, intensite: force * Math.min(0.95, 0.06 + 0.032 * d * d) }); Object.assign(dos, { x: S.x + ux * 1.7 + uz * 1.1, y: S.y + 0.9, z: S.z + uz * 1.7 - ux * 1.1, portee: 7, intensite: force * 0.13 }); q.change();
    }, arrete = this.chaque(regle), eteint = () => { if (fini) return; fini = true; arrete(); q.retire(); }; this.m.defait.push(eteint); return eteint;
  }
  /** mise en place, avant que la caméra ne tourne : une bonne distance de conversation (1,4 m), personne dans personne, ceux qui ne disent rien à deux pas */
  ecarte(L) {
    const J = this.J, j = this.jeu, parlent = new Set(L.map((r) => r.qui)), assis = (a) => a.posture === 'assis' || a.posture === 'a_terre'; if (J.vehicule || !J.pied) return; const parle = (a) => parlent.has(a.qui) || parlent.has(a.role);
    const A = this.m.acteurs.filter((a) => a.place && !a.vehicule && !a.fantome && !a.entite?.mort && ecart(a, J) < 9), S = A.filter(parle).sort((a, b) => ecart(a, J) - ecart(b, J)), R = A.filter((a) => !parle(a)), b = S[0]; for (const a of S) if (a.ordre?.type === 'va' && !a.libre && (a.v || 0) > 0.2) a.arrete?.();
    const libre = (p, qui, d) => !A.some((q) => q !== qui && Math.hypot(q.x - p.x, q.z - p.z) < d) && (qui === J || Math.hypot(J.x - p.x, J.z - p.z) >= d), autour = (c, a0, D, qui, d) => { for (const r of D) for (const e of [0, 0.45, -0.45, 0.9, -0.9, 1.5, -1.5, 2.2, -2.2, 3.1]) { const p = this.pres({ x: c.x, z: c.z, y: c.y, cap: 0, dedans: j.W.salle ? true : undefined }, r, a0 + e); if (Math.hypot(p.x - c.x, p.z - c.z) > r - 0.15 && libre(p, qui, d)) return p; } return null; };
    // le joueur recule d'un pas s'il est dans son interlocuteur (assis : il se met devant)
    if (b && !b.fixe) { const e = ecart(b, J), trop = assis(b) ? 1.25 : 1.05; if (e < trop) { const p = autour(b, assis(b) ? b.cap || 0 : e > 0.15 ? Math.atan2(J.x - b.x, J.z - b.z) : b.cap || 0, assis(b) ? [1.5, 1.35] : [1.4, 1.25, 1.1], J, 0.8); if (p) try { j.joueur.tp(p.x, p.z, p.cap, { pied: true }); } catch { /* joueur simple */ } } }
    const pose = [{ x: J.x, z: J.z }, ...S.slice(0, 1)]; for (const a of [...S.slice(1), ...R]) { const mini = parle(a) ? 0.95 : 1.15, q = a.fixe || assis(a) ? null : pose.find((o) => Math.hypot(o.x - a.x, o.z - a.z) < mini); if (q) { const p = autour(q, ecart(a, q) > 0.1 ? Math.atan2(a.x - q.x, a.z - q.z) : Math.random() * 6.28, parle(a) ? [1.25, 1.5] : [1.7, 2.2, 2.8], a, 0.8); if (p) a.place(p.x, p.z, a.cap, a.y); } pose.push(a); }
  }
  /** ceux qui se parlent se tournent les uns vers les autres ; ceux qui sont assis ne tournent que la tête */
  face(L) {
    const m = this.m, J = this.J, C = this.jeu.marcheur?.r, parlent = new Set(L.map((r) => r.qui)), A = m.acteurs.filter((a) => !a.vehicule && !a.entite?.mort && !a.fantome && parlent.has(a.qui) && ecart(a, this.J) < 9); let b = null, bd = 9;
    for (const a of A) { const d = ecart(a, J); if (d < bd) { bd = d; b = a; } } for (const a of A) { const v = a === b || !b ? J : ecart(a, J) < 3.2 ? J : b; a.regarde?.(v); if (a.posture === 'assis' || a.posture === 'a_terre' || a.fixe || a.libre) continue; if (a.geste && !a.gesteH) try { a.finGeste?.(true); } catch { /* corps simple */ } const c = Math.atan2(v.x - a.x, v.z - a.z); try { if (Math.abs(Math.atan2(Math.sin(c - (a.cap || 0)), Math.cos(c - (a.cap || 0)))) > 1.1 && a.place) a.place(a.x, a.z, c, a.y); else a.tourne?.(v); } catch { /* corps simple */ } }
    if (b && J.pied && C && !(C.gesteJ && !C.gesteJ.haut)) { if (C.geste && ecart(b, J) < 4) try { C.finGeste?.(true); } catch { /* corps simple */ } const c = Math.atan2(b.x - J.x, b.z - J.z); C.cap = c; C.camCap = c; J.cap = c; this.moi().regarde(b); }
  }
  /** ce qui se trouve entre l'objectif et le visage (un dos, un passant qui s'arrête) n'est pas dessiné le temps du plan */
  masque(q, c) {
    this.demasque(); if (this.rapide || !q?.de) return; const j = this.jeu, J = this.J, [ox, , oz] = q.de, dx = q.vers[0] - ox, dz = q.vers[2] - oz, L2 = dx * dx + dz * dz || 1, L = Math.sqrt(L2), de = (k) => (typeof k === 'string' ? this.a[k] : k), garde = [de(c.sur), de(c.avec)], moi = garde.some((g) => g && (g.joueur || g === J)), l = [];
    const teste = (x, z, y) => { const px = x - ox, pz = z - oz, t = (px * dx + pz * dz) / L2, e = Math.abs(px * dz - pz * dx) / L; return Math.abs((y || 0) + 0.9 - q.de[1]) < 2.4 && ((t > 0 && t < 0.94 && e < 0.4 + 0.12 * L * t * (L < 4 ? 1 : 0)) || Math.hypot(px, pz) < 0.62); };
    for (const a of this.m.acteurs) if (!garde.includes(a) && a.fig && a.fig.visible !== false && !a.vehicule && !a.entite?.mort && teste(a.x, a.z, a.y)) l.push(a.fig); if (!moi && J.pied && c.cadre !== 'large' && c.cadre !== 'dessus') { const f = j.marcheur?.r?.fig; if (f && f.visible !== false && teste(J.x, J.z, J.y)) l.push(f); }
    try { for (const p of j.systemes?.get?.('gens')?.foule?.proches?.(ox + dx / 2, oz + dz / 2, L / 2 + 3) || []) if (p.f && p.f.visible !== false && (teste(p.x, p.z, p.y) || (((p.x - ox) * dx + (p.z - oz) * dz) / L > -0.4 && Math.hypot(p.x - ox, p.z - oz) < 2.8))) l.push(p.f); } catch { /* sans foule */ } for (const f of l) f.visible = false; this.masques = l; if (l.length && !this.masqueFin) { this.masqueFin = true; this.m.defait.push(() => this.demasque()); }
  }
  demasque() { for (const f of this.masques || []) f.visible = true; this.masques = null; }
  /** gros plans : l'objectif suit une tête qui se lève ou qui se penche, avec un léger retard ; la caméra attend déjà à hauteur debout */
  suitTete(q, c, K) {
    q.tete = null; if (this.rapide || this.jeu.faux || !['face', 'epaule', 'profil'].includes(c.cadre)) return; const J = this.J, A = (typeof c.sur === 'string' ? K.qui(c.sur) : c.sur) || J, t0 = K.tete(A), v = q.vers, haut = t0.y - t0.pied; if (A.vehicule) return; const g = A === J ? this.jeu.marcheur?.r?.gesteJ?.nom : null; if ((A.posture || 'debout') === 'debout' && !/^(assis|attable)/.test(g || '') && haut < 1.3 && haut > 0.3) q.de = [q.de[0], q.de[1] + (1.58 - haut) * 0.85, q.de[2]];
    let x = v[0], y = v[1], z = v[2], t = this.jeu.temps; const maj = () => { const n = this.jeu.temps, dt = Math.min(0.1, Math.max(0, n - t)); if (!dt) return; t = n; const p = K.tete(A), k = 1 - Math.exp(-3.2 * dt), dx = p.x - t0.x, dy = p.y - t0.y, dz = p.z - t0.z, e = Math.hypot(dx, dy, dz), m = e > 0.07 ? Math.min(1, 1.4 / e) * ((e - 0.07) / e) : 0; x += (v[0] + dx * m - x) * k; y += (v[1] + dy * m - y) * k; z += (v[2] + dz * m - z) * k; };
    q.tete = { get x() { maj(); return x; }, get y() { return y - 1.5; }, get z() { return z; } };
  }
  /** à la coupe, celui qui parle fait face à celui qui écoute (et l'inverse quand on les voit tous les deux) */
  coupeVers(c) {
    if (this.rapide || this.fige || !c.avec || !['face', 'profil', 'duo', 'epaule'].includes(c.cadre)) return; const J = this.J, de = (k) => { const q = typeof k === 'string' ? this.a[k] : k; return q && (q.joueur || q === J) ? J : q; }, A = de(c.sur), B = de(c.avec); if (!A || !B || A === B) return;
    const tourne = (a, b) => { const e = ecart(a, b); if (e < 0.3 || e > 9) return; const cap = Math.atan2(b.x - a.x, b.z - a.z), d = Math.abs(Math.atan2(Math.sin(cap - (a.cap || 0)), Math.cos(cap - (a.cap || 0)))); if (d < 0.7) return; if (a === J) { const C = this.jeu.marcheur?.r; if (!J.pied || C?.geste || (C?.gesteJ && !C.gesteJ.haut)) return; J.cap = cap; if (C) { C.cap = C.camCap = cap; C.synchro?.(); } this.moi().regarde(b); return; }
      if (a.fixe || a.libre || a.vehicule || a.fantome || a.entite?.mort || !a.place || a.geste || a.posture === 'assis' || a.posture === 'a_terre' || (a.v || 0) > 0.3 || a.ordre?.type === 'va' || a.ordre?.type === 'fuit') return; a.place(a.x, a.z, cap, a.y); a.regarde?.(b); }; tourne(A, B); if (c.cadre === 'duo' || c.cadre === 'epaule') tourne(B, A);
  }
  /** cadrage calculé au moment du plan, là où sont vraiment les gens : cadre.js cherche une place d'où on les voit */
  objectif(c, nom = '') {
    if (!c.cadre) return c; const h = this, K = (this.cadreur_ ||= new Cadreur(this.jeu, (k) => (k === '*' ? this.m.acteurs : this.a[k] || this.m.qui(k)?.acteur || null))), W = this.jeu.W; let q = null; const f = () => { if (!q) { const C = { ...c, sur: c.sur ?? h.m.dernierParleur ?? h.J }; try { h.coupeVers(C); } catch (e) { console.error('[histoire] coupe', e.stack || e); } q = K.cadre(C); h.suitTete(q, C, K); h.jeu.histoire?.cadres?.push({ id: h.f, nom, cadre: c.cadre, qui: c.sur?.qui || (c.sur === h.J ? 'joueur' : ''), ...q }); try { h.masque(q, { ...c, sur: c.sur ?? h.m.dernierParleur ?? h.J }); } catch (e) { console.error('[histoire] masque', e.stack || e); } } return q; }, rel = (p) => [p[0], p[1] - W.h(p[0], p[2]), p[2]];
    return { get de() { return rel(f().de); }, get vers() { const v = f().vers; return f().tete ? f().tete : rel(v); }, get fov() { return f().fov; }, sur: c.sur };
  }
  /** caméra posée à la main, en coordonnées du monde (y absolu) : dans une pièce à étages, « 1,7 m au-dessus du sol » ne veut rien dire */
  vue(de, vers, fov = 40, a = null) {
    const W = this.jeu.W, r = (p) => [p.x, p.y - W.h(p.x, p.z), p.z], h = this; let vu = false; const libre = () => { if (vu || h.rapide || h.jeu.faux) return; vu = true; try { const K = (h.cadreur_ ||= new Cadreur(h.jeu, (k) => (k === '*' ? h.m.acteurs : h.a[k] || h.m.qui(k)?.acteur || null))), q = K.degage(a || de, vers), o = a || de, dx = q.x - o.x, dz = q.z - o.z; if (dx || dz) { de = { ...de, x: de.x + dx, z: de.z + dz }; if (a) a = { ...a, x: a.x + dx, z: a.z + dz }; } } catch (e) { console.warn('[histoire] vue', e.message); } };
    return { get de() { libre(); return r(de); }, get a() { libre(); return a ? r(a) : null; }, get vers() { return r(vers); }, fov, sur: true };
  }
  /** caméra posée devant le pare-brise d'un véhicule : on voit les deux de face */
  cabine(v, o = {}) { return { cadre: 'cabine', sur: v, ...o }; }
  /** scène entendue derrière une façade : la caméra regarde la fenêtre (éclairée, deux ombres à table) et s'approche très lentement */
  *facade(b, { porte, h = 4.6, recul = 9, fenetre = false, ...o } = {}) {
    this.bavarde?.arrete();
    const [x, z, c] = Array.isArray(porte) ? porte : PORTES_INTERIEURS[porte] || [this.J.x, this.J.z, 0], sol = this.jeu.W.h(x + Math.sin(c), z + Math.cos(c)); let L = null; if (fenetre && !this.rapide) { objet(this, 'fenetre_cuisine', { x: x + Math.sin(c) * 0.02, z: z + Math.cos(c) * 0.02, y: sol + h - 0.95, cap: c }); try { L = this.jeu.R?.lampes?.ajoute([{ x: x + Math.sin(c) * 0.9, y: sol + h + 0.1, z: z + Math.cos(c) * 0.9, couleur: 0xffb765, portee: 6, intensite: 0.35, halo: 0, jour: 1 }]); this.m.defait.push(() => L?.retire()); } catch { /* sans lampes */ } } yield* this.m.scene(this.plans(this.l(b, o), { ...o, camera: { cadre: 'facade', sur: [x, this.jeu.W.h(x + Math.sin(c), z + Math.cos(c)) + h, z, c], recul } }, b), { passable: true });
  }
  /** noir > 0 : l'écran est noir, un changement de lieu se prépare (les essais arrêtent leur montre) */
  async noirci(f) { this.noir = (this.noir || 0) + 1; try { return await f(); } finally { this.noir--; } }
  /** après un grand saut, on attend les façades et les gens d'ici (cinq secondes au plus) avant de rallumer */
  async charge(de) { const j = this.jeu, J = this.J; if (!j.force || j.faux || this.I?.courant || Math.hypot(J.x - de.x, J.z - de.z) < 120) return; await Promise.race([Promise.resolve(j.force(J)).catch(() => {}), new Promise((ok) => setTimeout(ok, 5000))]); }
  /** fondu au noir : le temps passe, on se retrouve ailleurs. { lieu, heure, ambiance, qui, fn } */
  *ellipse(texte = '', { lieu = null, heure, ambiance, qui = null, fn = null, cap } = {}) {
    const m = this.m, j = this.jeu, d = SEMAINE.indexOf(texte.split(/[\s,]/)[0].toLowerCase()); if (d >= 0) j.histoire?.jour?.(d); if (heure !== undefined || ambiance) m.decor({ heure, ambiance }); if (this.rapide) { if (qui) j.personnages?.impose?.(qui); if (typeof lieu === 'string' && lieu.includes(':')) this.dedans = lieu.split(':')[0]; else if (lieu) this.dedans = null; fn?.(true); return; }
    yield* m.promesse(j.ui.fondu(texte, () => this.noirci(async () => { const de = { x: this.J.x, z: this.J.z }; if (qui) j.personnages?.impose?.(qui); if (heure !== undefined) j.regleHeure(heure, 0); if (ambiance) { j.regleAmbiance(ambiance, 0); try { await Promise.race([Promise.resolve(j.R?.regle?.(ambiance, 0)), new Promise((ok) => setTimeout(ok, 2500))]); } catch { /* sans ciel */ } } if (lieu) await this.met(lieu, { cap }); await fn?.(false); this.coupe(); await this.charge(de); }), 0.6));
  }
  /** passer à l'autre personnage */
  *devient(qui, o = {}) { yield* this.ellipse(o.texte ?? PERSONNAGES[qui]?.nom ?? '', { ...o, qui }); }
  /** point de reprise ; remet() est appelée si l'on repart d'ici après un échec */
  *point(nom, remet = null) {
    const avant = this.rapide; this.m.point(nom); if (!avant || this.rapide) return; yield; yield; const c = this.dedans, I = this.I; if (c && I?.entre && !this.estDans(c)) yield* this.m.promesse(I.entre(c, { fondu: false })); this.D.vide(); await_(remet?.());
  }

  /** passer une vraie traboule du jeu (invite de JEU) ; b : de l'autre côté vers celui-ci */
  *traboule(id, texte, { sens = 'a' } = {}) {
    const m = this.m, t = m.P.traboules.find((q) => q.id === id); if (texte) m.ligne = texte; if (this.rapide || !t) return; const A = sens === 'b' ? t.b : t.a, B = sens === 'b' ? t.a : t.b; m.P.but(A, { pied: true, libre: true }); this.passage = { de: A, vers: B }; while (ecart(B, this.J) > 7 || !this.J.pied) yield; this.passage = null; m.P.but(null);
  }
  /** la façade la plus proche d'un point de rue : [x, z, cap vers la rue] */
  mur(ref, r = 14) { const p = this.pt(ref), W = this.jeu.W; let b = null, bd = 9; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, l = W.murs.rayon(p.x, p.z, x, z) * r; if (l < bd && l > 0.8) { bd = l; b = [p.x + Math.sin(a) * l, p.z + Math.cos(a) * l, a + Math.PI]; } } return b || [p.x, p.z + 3, Math.PI]; }

  /** ° un conseil de commande (competences.js, CONSEILS), une seule fois par partie, écrit pour ce que le joueur tient en main */
  conseil(cle, apres = 0) { if (this.rapide) return; if (!apres) { this.jeu.histoire?.apprend?.(cle); return; } this.fil(function* () { yield* this.m.attend(apres); this.jeu.histoire?.apprend?.(cle); }); }

  // ---------- armes, combats, jeux d'adresse
  /** ° donne une arme au joueur, chargée ; retirée à la fin de la mission si prete */
  arme(cle, munitions = 24, { prend = true, prete = false } = {}) { if (this.rapide) return; const A = this.jeu.armes; if (!A?.donne) return; const avait = A.possede?.(cle); try { A.donne(cle, { munitions, prend }); if (prete && !avait) this.m.defait.push(() => A.retire?.(cle)); } catch (e) { console.error('[histoire] arme', e.stack || e); } }
  range() { try { this.jeu.armes?.prend?.('poing'); } catch { /* sans armes */ } }
  /** fiche d'adversaire pour m.combat */
  ennemi(qui, ref, o = {}) { const p = this.pt(ref), P = PERSONNAGES[qui] || {}; return { qui, x: p.x, z: p.z, cap: p.cap || 0, camp: P.camp, arme: 'pistolet', vie: 70, precision: 0.4, ...(p.y !== undefined ? { y: p.y } : {}), ...o }; }
  /** pendant une bagarre voulue par l'histoire, personne n'appelle la police */
  huisClos(oui = true) { const L = this.jeu.loi; if (!L) return; if (oui && !this.muetNote) { this.muetNote = true; this.m.defait.push(() => { L.muet = false; }); } L.muet = oui; }
  /** jeu d'adresse (epreuves.js) : f() ouvre et rend une promesse ; le résultat est retenu pour les reprises */
  *epreuve(f, defaut = true) { const m = this.m; return yield* m.note((function* () { return yield* m.promesse(f()); })(), defaut); }

  /** même chose pour une épreuve jouée dans la ville (fonction génératrice) */
  *epreuve2(g, defaut = 0) { return yield* this.m.note(g, defaut); }

  // ---------- circonstances
  /** ° temps qu'il fait, au-delà des ambiances du jeu : 'brouillard', 'couvert', 'neige', 'orage', 'pluie', 'beau' */
  meteo(nom, s = 4) { const c = this.jeu.R?.ciel; if (!c?.meteo) return; if (!this.meteoNotee) { this.meteoNotee = true; this.m.defait.push(() => c.meteo('beau', 20)); } c.meteo(nom, this.rapide ? 0 : s); }
  /** ° heure, temps, foule, circulation : rendus à la fin de la mission */
  decor(o) { return this.m.decor(o); }
  /** ° joueur témoin d'un accrochage : f(force) à chaque choc du véhicule */
  surChoc(f, seuil = 3.5) { let t = 0; return this.chaque((dt) => { t -= dt; if ((this.m.choc || 0) > seuil && t <= 0) { t = 0.8; f(this.m.choc); } }); }
  /** ° police sur le dos */
  etoiles(n) { return this.m.etoiles(n); }
  /** vrai dans les essais sans écran */
  get muet() { return this.jeu.ui.actif === false; }
  /** ° quelque temps après la mission : message ou appel (bloc sms ou tel) */
  apres(b, delai = 20) { if (!this.rapide) this.jeu.histoire?.apres?.(this.f, b, delai); }
  save(cle, v) { const S = (this.jeu.save.recit ||= {}); if (v !== undefined && !this.rapide) S[cle] = v; return S[cle]; }
}
function await_(p) { p?.catch?.((e) => console.error('[histoire]', e.stack || e)); }
