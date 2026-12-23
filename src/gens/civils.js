// Ce que font les passants devant un danger : sursaut, fuite le long des trottoirs, corps baissé, couché, téléphone, bagarre, aide aux blessés.
// Tant qu'il n'est pas touché, un passant reste léger (foule.js) et suit le graphe ; touché, bousculé ou décidé à se battre, il devient un acteur (acteurs.js) avec la même silhouette.
import { Geste } from './allures.js';
import { Corps, ecart, borne } from './corps.js';
const JURONS = ['Eh, ça va pas ?', 'Mais pousse pas !', 'Tu me cherches, toi ?', 'Non mais je rêve !', 'Doucement, hein !'], PEUR = ['Au secours !', 'Il est armé !', 'Appelez la police !', 'Mon Dieu !', 'Courez !'], TENU = ['D’accord, d’accord ! Ne tirez pas !', 'J’ai rien fait !', 'Prenez tout, prenez tout !', 'Je bouge pas, je bouge pas !'], AIDE = ['Monsieur ? Vous m’entendez ?', 'Ne bougez pas, on appelle les secours !', 'Il respire encore ?'];
const auHasard = (l) => l[(Math.random() * l.length) | 0];

/** Entité d'un passant : se vise os par os, se touche, garde ses champs à jour (foule.place). */
export function entitePassant(p, F, foule) {
  const c = { F, fig: p.f, os: Corps.prototype.os }; const e = { genre: 'passant', camp: 'civil', p, x: p.x, y: p.y, z: p.z, cap: p.cap, vx: 0, vz: 0, r: 0.28, h: 1.72 * p.f.ech, vie: 100, vieMax: 100, mort: false, parties: (o, d, t) => Corps.prototype.parties.call(c, o, d, t), touche: (coup) => { const v = coup.vehicule; if (coup.type === 'choc' && v && v.etat !== 'joueur' && (v.etat === 'roule' || p.d > 40 || Math.random() < 0.75)) { foule.ecarte(p, v); return true; } /* circulation ordinaire : la personne saute de côté, personne n'est blessé */ const a = foule.promeut?.(p); if (a) { a.encaisse(coup); a.civil?.touche(coup); } return false; } }; return e;
}

/** Humeur d'un civil devenu acteur : se bat, fuit, proteste, appelle, aide, puis reprend sa route. */
export class Civil {
  constructor(a) { this.a = a; this.k = Math.random(); this.brave = this.k > 0.72; this.etat = 'route'; this.t = 0; this.tDit = 0; this.tCoup = 0; this.de = null; }
  dit(l, attente = 4) { if (this.t < this.tDit) return; this.tDit = this.t + attente; this.a.parle?.(auHasard(l), {}); }
  touche(coup) {
    const a = this.a, j = a.jeu, X = coup.de; this.de = X || this.de; this.tCalme = 0; j.bus?.emet('cri', { x: a.x, y: a.y + 1.6, z: a.z, e: a.entite, genre: coup.type === 'poing' ? 'coup' : 'douleur', sexe: a.fig.sq.nom }); if (a.mort || a.entite.vie - 0 <= 0) return; const arme = X === j.J?.entite && j.armeVisible?.();
    const v = coup.type === 'poing' && !arme && this.brave && a.entite.vie > 45 ? 'bagarre' : coup.type === 'choc' && (coup.degats || 0) < 12 && !this.brave ? 'proteste' : 'fuite'; if (this.etat !== v || v === 'fuite') this.passe(v);
  }
  /** tenu en joue : mains en l'air tant que l'arme est pointée */
  tiens(de) { if (this.a.mort || this.a.inerte || this.etat === 'bagarre') return; this.de = de; this.tVise = 0.5; if (this.etat !== 'otage') { this.t0 = this.t; this.passe('otage'); } }
  passe(v) { if (this.etat === 'otage' && v !== 'otage' && this.a.posture === 'mains_en_l_air') this.a.posture = 'debout'; this.etat = v; this.t0 = this.t; this.fait = false; if (v !== 'route') this.a.finGeste?.(true); }
  maj(dt) {
    const a = this.a, j = a.jeu, X = this.de; this.t += dt; if (a.mort || a.inerte || a.actions.occupe) return; const T = this.t - this.t0, dx = X ? X.x - a.x : 0, dz = X ? X.z - a.z : 0, d = X ? Math.hypot(dx, dz) : 99;
    if (this.etat === 'bagarre') {
      if (!X || X.mort || d > 16 || T > 40) { this.passe('route'); return; } if (a.entite.vie < 38 || (X === j.J?.entite && j.armeVisible?.())) { this.passe('fuite'); return; } a.enGarde = true; a.regarde(X); this.dit(JURONS, 5); this.tCoup -= dt;
      if (d > 1.35) { if (!this.suit) { this.suit = true; a.suit(X, 1.0, { allure: 'auto' }); } } else { if (this.suit) { this.suit = false; a.arrete(); } a.cap += borne(ecart(Math.atan2(dx, dz), a.cap), -dt * 7, dt * 7); if (this.tCoup <= 0 && !(X === j.J?.entite && !j.J.pied)) { this.tCoup = 0.55 + Math.random() * 1.2; a.poigne = 0.45; a.actions.frappe(undefined, X); if (Math.random() < 0.45) this.tCoup = 0.05; } } return;
    } a.enGarde = false; this.suit = false;
    if (this.etat === 'fuite') { if (!this.fait) { this.fait = true; if (Math.random() < 0.6) this.dit(PEUR); a.regarde(null); a.fuit(X || { x: a.x - Math.sin(a.cap), z: a.z - Math.cos(a.cap) }, 11 + this.k * 9).then((ok) => { if (ok && this.etat === 'fuite') this.passe('souffle'); }); } return; }
    if (this.etat === 'souffle') { if (!this.fait) { this.fait = true; a.arrete(); a.joue(this.k < 0.5 ? 'telephone' : 'regarde', { duree: 5 + this.k * 4 }); } if (T > 9) this.passe('route'); return; }
    if (this.etat === 'proteste') { if (!this.fait) { this.fait = true; this.dit(JURONS); if (X) a.tourne(X); } if (T > 0.6 && T < 0.8 && !a.geste) a.joue(this.k < 0.5 ? 'proteste' : 'fache', { duree: 2.6 }); if (T > 3.6) this.passe('route'); return; }
    if (this.etat === 'otage') { if (!this.fait) { this.fait = true; a.arrete(); a.posture = 'mains_en_l_air'; if (Math.random() < 0.7) this.dit(TENU); } if (X) { a.regarde(X); a.cap += borne(ecart(Math.atan2(dx, dz), a.cap), -dt * 4, dt * 4); } this.tVise = (this.tVise || 0) - dt; if (this.tVise < -1.6 - this.k * 2.5 || d > 18) { a.posture = 'debout'; this.passe('fuite'); } return; }
    if (this.etat === 'aide') { const b = this.blesse; if (!b || T > 26) { this.passe('route'); return; } const db = Math.hypot(b.x - a.x, b.z - a.z); if (!this.fait) { this.fait = true; const u = 0.75 / (db || 1); a.va(b.x - (b.x - a.x) * u, b.z - (b.z - a.z) * u, { allure: 'trot', arrive: 0.4 }).then((ok) => { if (!ok || this.etat !== 'aide') return; a.tourne(b); this.dit(AIDE); this.genou = true; }); } if (this.genou && !a.actions.occupe && !a.ordre) { this.genou = false; a.actions.agenouille?.(12); } return; }
    // reprend sa route : quelques pas vers un trottoir éloigné, puis disparaît hors champ
    if (!a.ordre && !a.geste) { const f = a.A.G.foule, q = f?.loinDe?.(a.x, a.z, X); if (q) a.va(q.x, q.z, { allure: 'marche', arrive: 1.2 }); else if (T > 6 && !a.fig.vu) { a.retire(); return; } } const c = j.camera?.position; if (this.t > 8 && c && !a.fig.vu && Math.hypot(a.x - c.x, a.z - c.z) > 22) a.retire();
  }
}

/** Panique d'un passant léger. mode : 'court' | 'fige' | 'baisse' | 'couche' | 'filme' */
export const Panique = {
  tire(p, d, force) { const k = Math.random(); if (p.para || p.etat === 'assis') return k < 0.8 ? 'court' : 'fige'; if (d < 22 && force >= 1) return k < 0.50 ? 'court' : k < 0.66 ? 'fige' : k < 0.88 ? 'baisse' : 'couche'; return k < 0.62 ? 'court' : k < 0.80 ? 'fige' : k < 0.93 ? 'filme' : 'baisse'; },
  commence(F, p, x, z, force, mode = null) {
    const d = Math.hypot(p.x - x, p.z - z), av = p.pan; if (av) { av.x = x; av.z = z; av.t = Math.max(av.t, 7); if (av.mode === 'filme' && d < 26) Panique.mode(F, p, 'court'); return; } if (p.lieu) { p.lieu.p = null; p.lieu = null; } if (p.groupe) { p.groupe.l = p.groupe.l.filter((q) => q !== p); if (p.groupe.chef === p) p.groupe.chef = p.groupe.l[0]; p.groupe = null; }
    if (p.occ) F.occupe(p, null); if (p.para) { p.f.porte('parapluie', false); p.para = false; } p.f.etat.haut(null); p.f.etat.ik = null; p.ck = null; p.fuite = null; p.pan = { x, z, t: 9 + p.k * 14, mode: '', T: 0, style: p.style, but: p.but }; p.retard = Math.min(0.9, 0.06 + d * 0.008 + Math.random() * 0.25); p.panM = mode || Panique.tire(p, d, force); void force;
  },
  mode(F, p, m) {
    const N = p.pan, e = p.f.etat; N.mode = m; N.T = 0; const G = F.F.mvt; if (m === 'baisse' || m === 'couche') { if (!G) m = N.mode = 'fige'; else { const g = p.gs || (p.gs = new Geste(G, p.f.sq)); e.raccorde(0.09); if (m === 'baisse') g.pose('baisse', { de: 0.45, vit: 1.3 }); else { g.pose('releve_ventre'); g.i = g.c.n - 8; g.vit = -1.7; } e.source = g; p.v = 0; N.duree = 4 + p.k * 7; } }
    if (m === 'fige') { p.v = 0; N.duree = 0.5 + p.k * 1.6; p.cap += ecart(Math.atan2(N.x - p.x, N.z - p.z), p.cap) * 0.0; e.joue('regarde', { fondu: 0.2 }); } if (m === 'filme') { p.v = 0; N.duree = 5 + p.k * 7; p.f.porte('telephone', true); e.joue('photo', { fondu: 0.3, t: 0 }); }
    if (m === 'court') { p.etat = 'marche'; p.style = p.k < 0.55 ? 'sprint' : 'course'; p.but = (p.k < 0.55 ? 4.7 : 3.7) * (0.92 + p.k * 0.2) * (p.f.inf.age ? 0.6 : 1); p.f.porte('telephone', false); if (!p.q || F.horsRoute(p)) F.raccroche(p); if (p.q) F.demiTourLoin(p, N); if (Math.random() < 0.35) F.crie?.(p); }
  },
  /** une image ; true : la panique mène le passant */
  maj(F, p, dt) {
    const N = p.pan, e = p.f.etat; if (p.retard > 0) { p.retard -= dt; if (p.retard <= 0) { Panique.mode(F, p, p.panM); } return false; } N.T += dt; N.t -= dt;
    if (N.mode === 'court') { if (N.t <= 0) { const d = Math.hypot(p.x - N.x, p.z - N.z); if (d < 34) { N.t = 4; return false; } Panique.fin(F, p); } return false; } p.v = 0; const cv = Math.atan2(N.x - p.x, N.z - p.z);
    if (N.mode === 'fige' || N.mode === 'filme') { p.cap += Math.max(-dt * 5, Math.min(dt * 5, ecart(cv, p.cap))); if (N.T > N.duree) { p.f.porte('telephone', false); if (N.mode === 'filme' && N.t <= 0) Panique.fin(F, p); else Panique.mode(F, p, 'court'); } return true; }
    const g = p.gs; if (N.mode === 'baisse') { const f = g.avance(dt); if (f && g.quoi === 'baisse') { e.raccorde(0.08); g.pose('baisse_tient'); } if (N.T > N.duree && g.quoi !== 'baisse_fin') { e.raccorde(0.1); g.pose('baisse_fin', { vit: 1.4 }); } else if (f && g.quoi === 'baisse_fin') { e.raccorde(0.12); Panique.mode(F, p, 'court'); } return true; }
    if (N.mode === 'couche') { g.i += dt * 30 * g.vit; if (g.vit < 0 && g.i < 1) { g.i = 0.5; g.vit = 0; } if (g.vit === 0 && N.T > N.duree) { g.vit = 1.35; e.raccorde(0.1); } if (g.vit > 0 && g.i > g.c.n * 0.86) { Panique.mode(F, p, 'court'); } return true; } return false;
  },
  fin(F, p) { const N = p.pan; p.pan = null; p.style = N.style; p.but = N.but; p.etat = 'marche'; if (Math.random() < 0.3) F.occupe(p, 'appel'); },
};
