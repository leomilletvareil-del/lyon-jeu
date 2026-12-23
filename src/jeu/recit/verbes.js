// Les verbes des missions : rejoindre, parler, mettre en scène, combattre, filer, poursuivre, voler, livrer, photographier, fouiller, choisir…
import { GENS, attente, RIEN } from './commun.js';
import { Scene } from './scene.js';
import { borne, duree } from '../outils.js';

const plan = (p) => (Array.isArray(p) ? { x: p[0], z: p[1], cap: p[2] } : p);
const hors = (c) => !c || !!c.entite?.mort || c.etat === 'epave' || c.hors === true;
const ecart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const verbes = {
  // ---------- qui parle
  /** clé de gens, acteur ou 'moi' -> { cle, nom, couleur, acteur, voix } */
  qui(q) {
    if (q && typeof q === 'object') return { cle: q.qui || null, nom: q.nom || '', acteur: q, voix: q.voix || GENS[q.qui]?.voix, couleur: q.couleur || '#5a6272' };
    if (q === 'moi') { const p = this.jeu.personnages?.courant; return { cle: p?.cle || 'moi', nom: p?.nom || 'Moi', acteur: null, voix: p?.voix, couleur: '#78aeff' }; }
    const g = GENS[q] || { nom: q, couleur: '#5a6272' }; return { cle: q, nom: g.nom, couleur: g.couleur, voix: g.voix || q, acteur: this.acteurs.find((a) => a.qui === q && !a.entite?.mort) || null };
  },
  dit(q, texte, o = {}) { if (!this.rapide) { const w = this.qui(q); this.jeu.ui.message(w.nom, texte, w.couleur); this.jeu.bus.emet('sms', { qui: w.cle, nom: w.nom, texte, cle: o.cle || null }); } return RIEN; },
  /** oublie les répliques en attente, après la phrase en cours ; { net: true } coupe tout de suite */
  tais({ net = false } = {}) { this.jeu.dialogues.tais(net); return RIEN; },
  parle(q, texte, o = {}) { if (this.rapide) return RIEN; const w = this.qui(q); this.dernierParleur = w.acteur || (w.cle === (this.jeu.personnages?.courant?.cle || 'moi') ? this.jeu.J : this.dernierParleur); const l = this.jeu.dialogues.dis(w, texte, o); return attente(() => l.fini); },
  appel(q, lignes) {
    if (this.rapide) return RIEN; const w = this.qui(q), D = this.jeu.dialogues, l = [].concat(lignes).map((x) => (Array.isArray(x) ? D.dis(x[0] === 'moi' ? this.qui('moi') : { ...this.qui(x[0]), acteur: null }, x[1], x[2]) : D.dis({ ...w, acteur: null }, x))); this.jeu.ui.enLigne?.(w.nom.split(',')[0]); this.jeu.son?.('tel'); this.jeu.bus.emet('appel', { qui: w.cle, nom: w.nom, actif: true });
    let clos = false; const fini = () => { const f = l.every((x) => x.fini); if (f && !clos) { clos = true; this.jeu.ui.enLigne?.(null); this.jeu.bus.emet('appel', { qui: w.cle, nom: w.nom, actif: false }); } return f; }; this.suivis.push(fini); return attente(fini);
  },
  /** cinématique : [{ camera, texte, action, duree }, …] */
  scene(plans, o = {}) { if (this.rapide) { for (const p of plans) p.action?.(this, true); return RIEN; } this.P.but(null); const S = (this.scene_ = new Scene(this.jeu, plans, { passable: o.passable !== false, m: this })).lance(); return attente(() => S.fini); },

  // ---------- acteurs et véhicules de la mission
  acteur(o) { const g = GENS[o.qui] || {}, p = o.lieu ? { ...o, ...plan(o.lieu) } : o, a = this.jeu.acteurs.cree({ avatar: g.avatar, habits: g.habits, voix: g.voix || o.qui, nom: g.nom, camp: 'civil', ...Object.fromEntries(Object.entries(p).filter((e) => e[1] !== undefined)), y: p.y ?? this.jeu.W.h(p.x, p.z) }); if (!a) return null; a.qui = o.qui || a.qui; a.nom ||= g.nom || ''; if (o.joue) a.joue?.(o.joue, { boucle: true }); a.garde = !!o.garde; this.acteurs.push(a); return a; },
  groupe(l) { return l.map((o) => this.acteur(o)); },
  vehicule(o) { const p = o.route === false ? o : { ...o, ...(o.accroche === false ? {} : (({ x, z, cap }) => ({ x, z, cap: o.cap ?? cap }))(this.accroche(o.x, o.z))) }, v = this.jeu.vehicules.cree({ modele: 'berline', ...p, mission: true, garde: o.garde || true }); this.vehicules.push(v); return v; },

  // ---------- se déplacer
  *va(p, { rayon = 13, arret = true, pied = false, libre = false, icone = null, texte = null } = {}) {
    if (texte) this.ligne = texte; if (this.rapide) return; const c = plan(p); this.P.but(c, { pied, libre, icone, arret }); let t = 0; const base = this.ligne, J = this.P.J;
    for (;;) { const d = ecart(c, J), bon = d < rayon && (!pied || J.pied) && (!arret || pied || J.v < 3); if (d < rayon * 2.4 && arret && !pied && !bon && !J.pied) this.ligne = base.replace(/^[^:,]+/, 'Arrête-toi'); else this.ligne = pied && !J.pied && d < 60 ? base + ' (descends de voiture : E)' : base; t = bon ? t + this.dt : 0; if (t > (arret && !pied ? 0.45 : 0.05)) break; yield; } this.ligne = base; this.P.but(null);
  },
  *pause(s, fige = true) { if (this.rapide) return; if (fige) this.P.fige(s); let t = 0; while (t < s) { t += this.dt; yield; } },
  *attend(c) { if (this.rapide) return; if (typeof c === 'number') { let t = 0; while (t < c) { t += this.dt; yield; } return; } if (c?.then) return yield* this.promesse(c); let v; while (!(v = c())) yield; return v; },
  *promesse(p) { let ok = false, v, err = null; Promise.resolve(p).then((r) => { v = r; ok = true; }, (e) => { err = e; ok = true; }); while (!ok) yield; if (err) throw err; return v; },

  // ---------- combattre
  *combat({ ennemis = [], vagues = null, texte = 'Élimine les adversaires', camp = 'clan', cible = null, rayon = 0 } = {}) {
    const V = vagues || [ennemis]; if (this.rapide) { for (const l of V) for (const o of l) if (!o.entite) this.acteur({ camp, arme: 'pistolet', ...o })?.retire(); return; } const total = V.reduce((s, l) => s + l.length, 0); let faits = 0; void rayon;
    for (const l of V) { const L = l.map((o) => (o.entite ? o : this.acteur({ camp, arme: 'pistolet', ...o }))).filter(Boolean); for (const a of L) this.jeu.combats.engage(a, cible || this.jeu.J.entite); yield* this.elimine(L, { texte, extra: (n) => (total > 1 ? `${faits + L.length - n} sur ${total}` : '') }); faits += L.length; if (l !== V[V.length - 1]) yield* this.attend(1.2); }
  },
  *elimine(liste, { texte = null, extra = (n) => (n > 1 ? `Il en reste ${n}` : '') } = {}) {
    const L = [].concat(liste); if (this.rapide) { for (const c of L) if (c.retire) c.retire(); else if (c.etat) this.jeu.vehicules.retire(c); return; } if (texte) this.ligne = texte; const J = this.P.J; let vise = null, t = 0;
    for (;;) { const R = L.filter((c) => !hors(c)); if (!R.length) break; if ((t -= this.dt) <= 0 || hors(vise)) { t = 1; const b = R.reduce((a, c) => (ecart(c, J) < ecart(a, J) ? c : a)); if (b !== vise) { vise = b; this.P.but(b, { libre: true, icone: 'cible' }); } } this.extra = extra(R.length); yield; } this.extra = ''; this.P.but(null);
  },
  protege(a, texte = null) { this.gardes.push({ a, texte: texte || `${a.nom || 'Ton protégé'} est mort` }); return RIEN; },
  *escorte(a, B, { texte = null, rayon = 12 } = {}) {
    if (texte) this.ligne = texte; this.protege(a); if (this.rapide) { a.place?.(B.x, B.z); return; } const J = this.P.J, c = plan(B); let dans = null; a.suit?.(J, 2.2); this.P.but(c, { libre: true });
    for (;;) { const v = J.vehicule; if (v && !dans && ecart(a, v) < 7 && v.v < 2) { dans = v; a.monte?.(v, 'passager'); } else if (!v && dans) { dans = null; a.descend?.(); a.suit?.(J, 2.2); } this.extra = !dans && ecart(a, J) > 25 ? `Attends ${a.nom || 'la personne que tu accompagnes'}` : ''; if (ecart(J, c) < rayon && (dans || ecart(a, c) < rayon + 6) && J.v < 3) break; yield; } if (dans) a.descend?.(); a.arrete?.(); this.extra = ''; this.P.but(null);
  },

  // ---------- suivre, poursuivre
  *file(v, { min = 14, max = 90, vers = null, texte = 'Suis-le sans te faire remarquer', vitesse = 9.5 } = {}) {
    if (this.rapide) return; this.ligne = texte; const J = this.P.J, S = this.jeu; let arrive = false, pres = 0, loin = 0; this.P.but(v, { libre: true, icone: 'oeil' }); if (vers) { const c = plan(vers); if (v.etat) S.vehicules.dirige(v, { vers: { x: c.x, z: c.z }, vitesse, style: 'calme', fini: () => (arrive = true) }); else v.va(c.x, c.z, { allure: 'marche' }).then(() => (arrive = true)); }
    while (!arrive) { const d = ecart(v, J), vu = S.W.voit(v.x, v.z, J.x, J.z); if (hors(v)) this.echec('Ta cible est hors d’état'); pres = d < min && vu ? pres + this.dt : Math.max(0, pres - this.dt * 0.5); loin = d > max ? loin + this.dt : 0; if (pres > 3 || (this.choc > 4 && d < 8)) this.echec('Tu t’es fait repérer'); if (loin > 7) this.echec('Tu as perdu ta cible'); this.jauge('filature', { valeur: borne(pres / 3, 0, 1), texte: loin > 0 ? 'Trop loin' : pres > 0.4 ? 'Trop près' : 'Discrétion', couleur: loin > 0 || pres > 1.2 ? 'var(--rouge)' : '' }); this.extra = `${Math.round(d)} m`; yield; } this.jauge('filature', null); this.extra = ''; this.P.but(null);
  },
  *poursuit(v, { but = 'arrete', texte = null, limite = 0, distance = 280, touches = 3 } = {}) {
    if (this.rapide) return; const S = this.jeu, J = this.P.J, auto = !!v.etat; this.ligne = texte || { arrete: 'Force-le à s’arrêter', detruit: 'Détruis le véhicule', touche: 'Rentre-lui dedans' }[but]; this.P.but(v, { libre: true, icone: 'cible' }); if (auto) S.vehicules.dirige(v, { fuit: J, style: 'furieux', vitesse: 20 }); else v.fuit?.(J, 60); let loin = 0, arr = 0, n = 0, t = 0, rep = 0;
    for (;;) { t += this.dt; const d = ecart(v, J); if (but === 'detruit' ? hors(v) : but === 'touche' ? n >= touches : hors(v) || arr > 1.6) break; if (but !== 'detruit' && v.etat === 'epave') this.echec('Le véhicule est détruit'); rep -= this.dt; if (auto && S.ev.touche?.a === v && S.ev.touche.force > 2.5 && rep <= 0) { rep = 1.2; n++; S.vehicules.perd(v, 9); } if (auto && v.vie < 40 && v.ordre && !v.ordre.stop && but !== 'detruit') { S.vehicules.dirige(v, { fuit: J, style: 'presse', vitesse: v.vie < 22 ? 0.1 : 9 }); if (v.vie < 22) v.ordre = { stop: true }; } arr = d < 14 && (v.v || 0) < 1.4 ? arr + this.dt : 0; loin = d > distance ? loin + this.dt : 0; if (loin > 9) this.echec('Il t’a semé'); if (limite && t > limite) this.echec('Trop tard'); this.extra = but === 'touche' ? `${n} sur ${touches}` : auto && v.vie < 99 ? `État ${Math.round(v.vie)} %` : ''; yield; } this.extra = ''; this.P.but(null); if (auto && v.etat === 'pilote') v.ordre = { stop: true };
  },
  *vole(v, { texte = 'Prends le véhicule' } = {}) { if (this.rapide) return; this.ligne = texte; this.P.but(v, { libre: true, pied: true }); while (this.P.J.vehicule !== v) { if (hors(v)) this.echec('Le véhicule est détruit'); if (!this.P.existe(v)) this.echec('Le véhicule a disparu'); yield; } this.P.but(null); },
  *conduit(v, B, { texte = null, etat = 0, rayon = 10 } = {}) {
    if (texte) this.ligne = texte; if (this.rapide) return; const c = plan(B), J = this.P.J, base = this.ligne; let dedans = true, dehors = 0, t = 0; this.P.but(c, { libre: false });
    for (;;) { if (hors(v)) this.echec('Le véhicule est détruit'); if (etat && v.vie < etat) this.echec('Le véhicule est trop abîmé'); const d = J.vehicule === v; if (d !== dedans) { dedans = d; this.ligne = d ? base : 'Remonte dans le véhicule'; this.P.but(d ? c : v, { libre: !d }); } dehors = d ? 0 : dehors + this.dt; if (dehors > 75) this.echec('Tu as abandonné le véhicule'); if (etat) this.extra = `État ${Math.round(v.vie)} %`; t = d && ecart(c, J) < rayon && J.v < 3 ? t + this.dt : 0; if (t > 0.45) break; yield; } this.extra = ''; this.P.but(null);
  },

  // ---------- police
  etoiles(n) { if (!this.rapide) this.jeu.loi ? this.jeu.loi.etoiles(n) : this.P.police.regle(n, this.P.J); return RIEN; },
  *seme({ texte = 'Sème la police' } = {}) { if (this.rapide) return; this.ligne = texte; this.fuite = true; let t = 0; while (this.P.police.etoiles > 0 || t < 0.5) { t += this.dt; this.extra = this.P.police.etoiles ? (this.P.police.etat === 'recherche' ? 'Ils te cherchent : reste caché' : 'Ils te voient') : ''; yield; } this.extra = ''; this.fuite = false; },

  // ---------- photo, objets, fouille, mini-jeux
  *photo(s, { texte = null, note: mini = 0 } = {}) { return yield* this.note(this.photo_(s, texte, mini), 80); },
  *photo_(s, texte, mini) {
    const P = this.P, mo = typeof s === 'string' ? P.W.carte.monuments.find((q) => q[0] === s) : null, nom = mo ? mo[1] : s.nom || 'le sujet'; this.ligne = texte || `Photographie ${nom} (G)`; this.prise = null; if (!mo) P.but(s, { libre: true, icone: 'photo' }); else P.but(null);
    for (;;) { const ph = this.prise; this.prise = null; if (ph) { const n = P.juge(ph, mo || [null, nom, s.x, s.z, s.h || s.entite?.h || 1.8]); if (n.ok && n.note >= mini) { P.but(null); P.ui.toast(n.texte); return n.note; } P.ui.toast(n.ok ? 'Pas assez bonne : recommence.' : n.texte); } yield; }
  },
  *ramasse(o, { texte = null, rayon = 1.9 } = {}) {
    if (this.rapide) return o; if (texte) this.ligne = texte; const ob = this.jeu.objets.pose(o), J = this.P.J; this.objets.push(ob); let pris = false; const inv = this.jeu.invites.point({ x: ob.x, z: ob.z, r: rayon, priorite: 2, texte: `Prendre ${o.nom || 'l’objet'}`, action: () => (pris = true) }); this.defait.push(() => inv.retire()); this.P.but({ x: ob.x, z: ob.z }, { pied: true, libre: true }); while (!pris) { if (o.auto && J.pied && ecart(ob, J) < 1.2) break; yield; } inv.retire(); ob.retire(); this.jeu.son?.('piece'); this.P.but(null); return o;
  },
  *pose(o, p, { texte = null, rayon = 2.2 } = {}) { if (this.rapide) return; const c = plan(p); if (texte) this.ligne = texte; let fait = false; const inv = this.jeu.invites.point({ x: c.x, z: c.z, r: rayon, priorite: 2, texte: `Déposer ${o.nom || 'l’objet'}`, action: () => (fait = true) }); this.defait.push(() => inv.retire()); this.P.but(c, { pied: true, libre: true }); while (!fait) yield; inv.retire(); this.objets.push(this.jeu.objets.pose({ ...o, x: c.x, z: c.z })); this.P.but(null); },
  *fouille(p, { duree: s = 4, texte = 'Fouille l’endroit', invite = 'Fouiller', rayon = 2.4 } = {}) {
    if (this.rapide) return; const c = plan(p), J = this.P.J; this.ligne = texte; let actif = false, t = 0; const inv = this.jeu.invites.point({ x: c.x, z: c.z, r: rayon, priorite: 2, texte: invite, si: () => !actif, action: () => (actif = true) }); this.defait.push(() => inv.retire()); this.P.but(c, { pied: true, libre: true });
    while (t < s) { if (actif) { if (!J.pied || ecart(c, J) > rayon + 0.6) { actif = false; t = 0; this.jauge('fouille', null); } else { t += this.dt; this.jauge('fouille', { valeur: t / s, texte: invite }); } } yield; } this.jauge('fouille', null); inv.retire(); this.P.but(null);
  },
  *epreuve(genre, { niveau = 1, essais = 3, titre } = {}) { return yield* this.note(this.promesse(this.rapide ? true : this.jeu.ui.epreuve(genre, { niveau, essais, titre })), true); },
  /** guide jusqu'à la porte d'un lieu, puis attend que le joueur soit dedans ; direct : l'y met tout de suite, en fondu */
  *interieur(cle, { texte = null, direct = false, par = 'porte' } = {}) {
    const I = this.jeu.systemes?.get('interieurs'), l = I?.lieu?.(cle); if (this.rapide) return; if (!l) { yield* this.promesse(this.jeu.ui.fondu('', () => {}, 0.4)); this.jeu.bus.emet('entre', { interieur: cle }); return; }
    const c = l.cle || cle; if (I.courant === c) return; I.prepare?.(c); if (direct) { yield* this.promesse(I.entre(c, { par })); return; } this.ligne = texte || this.ligne || `Entre : ${l.nom}`; this.P.but({ x: l.x, z: l.z }, { pied: true, libre: true }); while (I.courant !== c) yield; this.P.but(null);
  },
  /** remet le joueur dehors ; libre : attend qu'il sorte de lui-même */
  *sort({ texte = null, libre = false, par } = {}) { if (this.rapide) return; const I = this.jeu.systemes?.get('interieurs'); if (!I?.sort) { this.jeu.bus.emet('quitte', { interieur: null }); return; } if (!I.courant) return; if (!libre) { yield* this.promesse(I.sort({ par })); return; } this.ligne = texte || 'Sors'; const p = I.point(I.courant, 'porte'); if (p) this.P.but(p, { pied: true, libre: true }); while (I.courant) yield; this.P.but(null); },

  // ---------- temps, choix, décor
  chrono(s, { texte = '', echec = 'Trop tard' } = {}) { if (s === null || s === undefined) { this.tChrono = null; this.jeu.ui.chrono?.(null); } else { this.tChrono = s; this.texteChrono = texte; this.echecChrono = echec; } return RIEN; },
  *choix(titre, options, o = {}) { return yield* this.note(this.promesse(this.rapide ? null : this.jeu.ui.choix(titre, options, o)), null); },
  *personnage(cle) { if (this.rapide) return; const p = this.jeu.personnages; if (p?.passe) yield* this.promesse(p.passe(cle, { mission: true })); },
  decor({ heure, ambiance, foule, circulation } = {}) { const j = this.jeu, av = { h: j.heure, a: j.ambiance, d: j.densiteCirculation, c: j.cycle, f: j.densiteFoule }; if (!this.decorNote) { this.decorNote = true; this.defait.push(() => { j.cycle = av.c; j.densiteCirculation = av.d; j.densiteFoule = av.f; }); } if (heure !== undefined) { j.cycle = false; j.regleHeure(heure, this.rapide ? 0 : 3); } if (ambiance) { j.cycle = false; j.regleAmbiance(ambiance, this.rapide ? 0 : 3); } if (circulation !== undefined) j.densiteCirculation = circulation; if (foule !== undefined) j.densiteFoule = foule; return RIEN; },
  musique(nom) { this.jeu.bus.emet('musique', { nom, mission: this.def.id }); if (nom && !this.musiqueNotee) { this.musiqueNotee = true; this.defait.push(() => this.jeu.bus.emet('musique', { nom: null })); } return RIEN; },
  jauge(cle, o) { (this.jauges ||= new Set()).add(cle); if (!this.rapide) this.jeu.ui.jauge?.(cle, o); return RIEN; },
  duree(s) { return duree(s); },
};
