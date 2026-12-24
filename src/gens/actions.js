// Actions du corps qui remplacent la marche un moment : saut, chute, enjambement, escalade, roulade, relevé, coups, nage, échelle, siège, couverture.
// Une action est une fonction f(dt, entrees) appelée chaque image ; elle rend false quand elle est finie. Le joueur et les acteurs partagent ce fichier.
// Les gestes viennent de captures (ensemble G de mouvements.pk) ; le jeu décide de la trajectoire, les mains et les pieds se posent par calcul.
import { decorDe } from './decor.js';
import { ecart, borne, lisse } from './corps.js';
import { axes } from './anim.js';
import { parachute } from './parachute.js';
const G = 11.8, LN2 = 0.69314718, VIDE = { avance: 0, cote: 0 }, doux = (h, dt) => 1 - Math.exp((-LN2 * dt) / h);
const SERRE = { d: axes([0.95, 0.1, -0.25], [0.1, 0.9, 0.2]), g: axes([-0.6, 0.5, 0.6], [0, -0.4, 0.9]), ld: axes([0.35, 0.9, 0.2], [0.8, -0.3, -0.4]), lg: axes([-0.35, 0.9, 0.2], [0.8, 0.3, 0.4]) }, REPOS = { v: 0, px: [0, 0, 0], pz: [0, 0, 0], dx: [0, 0, 0], dz: [1, 1, 1] };
const POSEE = axes([0, -0.12, 1], [1, 0, 0]), HAUT = { g: axes([0.05, 0.75, 0.65], [1, 0, 0]), d: axes([-0.05, 0.75, 0.65], [1, 0, 0]) }; // main à plat, doigts devant ; main accrochée
/** coups : clip, instant du contact, fin utile, vitesse, distance au contact, dégâts, force, membre */
export const COUPS = {
  jab: { t: 0.20, fin: 0.50, vit: 1.3, d: 0.86, degats: 7, force: 1.6, os: 9, h: 'tete' }, direct: { t: 0.28, fin: 0.66, vit: 1.35, d: 0.88, degats: 10, force: 2.2, os: 17, h: 'tete' }, crochet: { t: 0.30, fin: 0.78, vit: 1.3, d: 0.72, degats: 12, force: 2.6, os: 17, h: 'tete' },
  crochet_fort: { t: 0.28, fin: 0.95, vit: 1.05, d: 0.95, degats: 18, force: 4.4, os: 17, h: 'tete' }, coup_pied: { t: 0.50, fin: 0.92, vit: 1.35, d: 1.0, degats: 16, force: 4.2, os: 21, h: 'torse', pied: 1 }, coup_pied2: { t: 0.35, fin: 0.85, vit: 1.25, d: 1.05, degats: 15, force: 3.8, os: 13, h: 'torse', pied: 1 },
  batte1: { t: 0.28, fin: 0.85, vit: 1.25, d: 1.15, degats: 26, force: 4.6, os: 17, h: 'torse' }, batte2: { t: 0.30, fin: 0.90, vit: 1.25, d: 1.15, degats: 28, force: 5, os: 17, h: 'torse' }, batte3: { t: 0.17, fin: 0.62, vit: 0.85, d: 1.0, degats: 32, force: 4, os: 17, h: 'tete' },
};
const SUITES = { poing: ['jab', 'direct', 'crochet', 'coup_pied2', 'jab', 'direct', 'crochet_fort', 'coup_pied'], batte: ['batte1', 'batte2', 'batte3'], lame: ['direct', 'crochet', 'batte1'] };

export class Actions {
  constructor(c) { this.c = c; this.nom = null; this.f = null; this.t = 0; this.av = {}; this.D = decorDe(c.ctx); this.p = { x: 0, y: 0, z: 0 }; this.vx = this.vy = this.vz = 0; this.prof = 0; this.nCoup = 0; this.tCoup = 9; this.tVide = 0; }
  get occupe() { return !!this.f; }
  lance(nom, f) { this.nom = nom; this.f = f; this.t = 0; return true; }
  /** fin d'une action : le corps retrouve ses appuis */
  fini() { const c = this.c, q = this.quandFini; this.nom = null; this.f = null; this.quandFini = null; q?.(); c.brasForce = c.brasForce === this.mains ? null : c.brasForce; c.incl = null; c.basMax = undefined; c.yc = undefined; c.e.racine = null; c.enJeu = null; if (c.auSol === false) { c.auSol = undefined; c.vy = 0; for (const p of c.P) p.vu = false; } }
  coupe() { this.cible = null; this.D.sur = null; if (this.f || this.nom) this.fini(); this.c.brasForce = null; }
  /** direction voulue, dans le monde : [x, z] de longueur 0..1 */
  voulu(e) { const c = this.c; if (e.ux !== undefined) return [e.ux, e.uz]; const av = e.avance || 0, co = e.cote || 0, m = Math.hypot(av, co); if (m < 0.12) return [0, 0]; const a = c.camCap ?? c.cap, s = Math.sin(a), k = Math.cos(a), n = Math.min(1, m) / m; return [(s * av - k * co) * n, (k * av + s * co) * n]; }
  // ---------- une image
  maj(dt, e) {
    const c = this.c, A = this.av; this.tCoup += dt; if (this.f) { this.t += dt; const f = this.f, r = f(dt, e || VIDE); if (r !== false) { this.garde(e); return true; } if (this.f === f) this.fini(); }
    if (!c.F.mvt) { this.garde(e); return false; } // sol qui se dérobe, eau
    if (c.auSol !== false) { const h = c.sol(c.x, c.z, c.y); if (this.D.eau(c.x, c.z, c.y) && h < this.D.W.YEAU - 0.95 && c.y < this.D.W.YEAU - 0.2) { this.nage(); this.garde(e); return this.f(dt, e || VIDE), true; } if (c.y - h > 0.62) { c.y = Math.max(c.y, h); this.vole({ vx: c.vx, vz: c.vz, vy: 0 }); this.garde(e); return this.f(dt, e || VIDE), true; } }
    let ok = false; if (e) { const m = A, saut = e.saut && !m.saut, cou = e.couvert && !m.couvert, fr = (e.frappe && !m.frappe) || (e.tire && !m.tire && (!c.prise || c.prise.tenue === 'lame' || c.prise.tenue === 'batte')); if (saut) ok = this.saute(e); else if (fr) ok = this.frappe(e); else if (cou) ok = this.couvre(e); }
    this.garde(e); if (this.f && ok) this.f(dt, e); return !!this.f;
  }
  garde(e) { const A = this.av; if (!e) return; A.saut = e.saut; A.couvert = e.couvert; A.tire = e.tire; A.frappe = e.frappe; }
  bouge(dx, dz, o) { const c = this.c, p = this.p; p.x = c.x; p.y = c.y; p.z = c.z; if (this.D.salle && c.joueur) { const q = c.collision(c.x + dx, c.z + dz, 0.3); p.mur = Math.hypot(q.x - c.x - dx, q.z - c.z - dz) > 0.004; p.x = q.x; p.z = q.z; } else this.D.bouge(p, dx, dz, 0.3, o); c.x = p.x; c.z = p.z; return p.mur; }
  vit(vx, vz) { const c = this.c; c.vx = vx; c.vz = vz; c.v = c.vr = Math.hypot(vx, vz); c.acx = c.acz = c.vcap = 0; }
  // ---------- saut et chute
  /** saut en parachute (parachute.js) ; la voile se dessine d'après `this.voile` */
  parachute(o) { return parachute(this, o); }
  /** touche « saut » : esquive en garde, enjambe, grimpe ou saute selon ce qu'il y a devant */
  saute(e = VIDE) {
    const c = this.c, [ux, uz] = this.voulu(e), m = Math.hypot(ux, uz); if (c.vis.oui || c.enGarde) return this.roule(m ? Math.atan2(ux, uz) : c.cap + Math.PI, m > 0); if (c.boite > 0 && c.v < 2) { /* blessé : il essaie quand même */ }
    const ech = this.D.echelle(c.x, c.z, c.y); if (ech) return this.echelle(ech); const cap = m ? Math.atan2(ux, uz) : c.cap, o = this.D.devant(c.x, c.z, c.y, Math.sin(cap), Math.cos(cap), m ? 1.45 + c.v * 0.34 : 1.0);
    if (o && o.haut <= 2.75) { if (o.d > 0.72 + c.v * 0.06 && m) return this.approche(cap); return this.passe(o, e); }
    const v = c.v; if (v > 2.1) return this.vole({ vx: c.vx * 1.02, vz: c.vz * 1.02, vy: 3.7 + Math.min(0.6, (v - 2) * 0.15), clip: 'saute_course' }); return this.vole({ vx: ux * Math.max(v, 1.6), vz: uz * Math.max(v, 1.6), vy: 3.75, clip: 'saute_course2', appel: 0.10 });
  }
  /** ce qui est devant s'enjambe ou s'escalade */
  passe(o, e) { return o.haut <= 1.3 && o.ep <= 1.05 && o.apres < 0.7 ? this.enjambe(o, e) : this.grimpe(o); }
  /** l'obstacle est à deux pas : on finit sa foulée avant de s'élancer */
  approche(cap) { const c = this.c, s = Math.sin(cap), k = Math.cos(cap), v = Math.max(c.v, 2.4); return this.lance('approche', (dt, e) => { const [ux, uz] = this.voulu(e), o = this.D.devant(c.x, c.z, c.y, s, k, 2.2); if (!o || this.t > 0.7 || (!ux && !uz)) return false; if (o.d <= 0.74 + c.v * 0.06) { this.passe(o, e); return this.f ? this.f(dt, e) : false; } c.commande = undefined; c.deplace(dt, s * v, k * v); return true; }); }
  /** en l'air : vitesses du monde ; clip : geste du saut (sinon chute) ; appel : durée de l'impulsion */
  vole({ vx = 0, vz = 0, vy = 0, clip = null, appel = 0.05, de = null }) {
    const c = this.c; this.vx = vx; this.vz = vz; this.vy = vy; this.sommet = this.depart = c.y; this.tAir = 0; this.appel = clip ? appel : 0; this.saut = clip; const g = c.capture(clip || 'en_air', { demi: clip ? 0.05 : 0.14, vol: !!clip }); if (g && clip) { const b = g.bond(); g.i = de !== null ? de * 30 : Math.max(0, b[0] - this.appel * 30); g.vit = 1; this.phase = 0; } c.brasForce = null; return this.lance('saut', this.air);
  }
  air = (dt, e) => {
    const c = this.c, g = c.gs, D = this.D, W = D.W, [ux, uz] = this.voulu(e), k = doux(0.45, dt), v0 = Math.max(1.8, Math.hypot(this.vx, this.vz)); if (ux || uz) { this.vx += (ux * v0 - this.vx) * k; this.vz += (uz * v0 - this.vz) * k; }
    if (this.t < this.appel) { c.x += 0; g.i += dt * 30; this.bouge(this.vx * dt, this.vz * dt); c.y = Math.max(c.y, c.sol(c.x, c.z, c.y)); this.vit(this.vx, this.vz); return true; } // encore au sol, jambes qui poussent
    if (c.auSol !== false) { c.auSol = false; } this.tAir += dt; this.vy = Math.max(-38, this.vy - G * dt); c.y += this.vy * dt; this.sommet = Math.max(this.sommet, c.y); const x0 = c.x, z0 = c.z; if (this.bouge(this.vx * dt, this.vz * dt, { vol: true })) { this.vx = (c.x - x0) / dt; this.vz = (c.z - z0) / dt; if (this.saut && this.vy < 2.6 && (ux || uz) && this.t > 0.12) { const a = Math.atan2(ux, uz), o = D.devant(c.x, c.z, c.y, Math.sin(a), Math.cos(a), 0.7, 0.3); if (o && o.haut < 2.3) { this.grimpe(o); return this.f(dt, e); } } }
    this.vit(this.vx, this.vz); const h = D.appui(c.x, c.z, c.y - Math.min(0, this.vy * dt), 0.25), H = Math.max(0, c.y - h), tr = (this.vy + Math.sqrt(Math.max(0, this.vy * this.vy + 2 * G * H))) / G; if (c.v > 0.6) c.cap += ecart(Math.atan2(this.vx, this.vz), c.cap) * doux(0.10, dt);
    if (this.saut) { const b = g.bond(), u = Math.max(this.phase, this.tAir / Math.max(0.05, this.tAir + tr)), i = b[0] + (b[1] - b[0]) * u; g.vit = Math.max(0.2, (i - g.i) / (dt * 30)); g.i = i; this.phase = u; if (H > 2.2 && this.vy < -2) { this.saut = null; c.capture('en_air', { demi: 0.16 }); } } else g.avance(dt);
    if (c.eventail !== undefined) c.eventail = 0; if (D.eau(c.x, c.z, c.y) && c.y < W.YEAU - 0.55) { this.plouf(); return true; }
    if (c.y <= h + 0.005 && this.vy <= 0) { c.y = h; c.perche = !!D.sur; return this.recoit(e, ux, uz); } return true;
  };
  /** réception : on continue sa course, on plie les jambes, on roule ou on s'écrase */
  recoit(e, ux, uz) {
    const c = this.c, chute = this.sommet - c.y, v = Math.hypot(this.vx, this.vz), m = Math.hypot(ux, uz); c.auSol = undefined; c.vy = 0; for (const p of c.P) p.vu = false; c.brasForce = null; const force = Math.sqrt(2 * G * Math.max(0, chute)); this.bruit?.(force);
    if (chute > 3.4) { const roule = m > 0.3 && v > 1.5 && chute < 7, d = (chute - 3.4) * (roule ? 7 : 13); if (c.blesse) c.blesse({ type: 'chute', degats: d, force, dx: 0, dy: 1, dz: 0, partie: 'jambe', x: c.x, y: c.y, z: c.z }); if (c.mort) return false; if (chute > 7) { this.fini(); c.tombe({ vx: this.vx, vz: this.vz, vy: -1.5, tonus: 0.25, duree: 0.3 }); return true; } if (d > 12 && !roule) c.boite = Math.max(c.boite || 0, 6); }
    if (chute > 2.3 && m > 0.3 && v > 1.5) return this.roule(Math.atan2(this.vx, this.vz), true, 0.40);
    if (chute > 1.25 || (this.saut === null && chute > 0.9 && !m)) { c.capture('recoit', { demi: 0.05, de: 0.06, vit: 1.5 - Math.min(0.5, chute * 0.12) }); this.vit(this.vx * 0.4, this.vz * 0.4); return this.lance('reception', (dt, e2) => { const g = c.gs, fini = g.avance(dt), k = Math.exp((-LN2 / 0.07) * dt), [a, b] = this.voulu(e2); this.bouge(c.vx * dt, c.vz * dt); this.vit(c.vx * k, c.vz * k); return !(fini || (g.t > 0.55 && (a || b))); }); }
    if (v < 1.2 && !m) { c.capture('saute_course2', { demi: 0.05, de: c.gs.bond(c.gs.b.actions.saute_course2)[1] / 30 + 0.02, a: 2.55, vit: 1.35 }); this.vit(0, 0); return this.lance('reception', (dt, e2) => { const f = c.gs.avance(dt), [a, b] = this.voulu(e2); return !(f || a || b); }); }
    return false;
  }
  // ---------- enjamber, grimper
  /** mains posées sur un bord : p = [x, y, z] gauche et droite dans le monde ; poids : fonction du temps */
  tient(pg, pd, poids, main = null) { const c = this.c; this.mains = (md, mg) => { const f = c.fig, s = Math.sin(f.cap), k = Math.cos(f.cap), w = poids(); for (const [m, p] of [[mg, pg], [md, pd]]) { m.poids = p ? w : 0; if (!p) continue; const M = main ? (m === mg ? main.g : main.d) : POSEE, dx = p[0] - f.x, dz = p[2] - f.z, lx = (dx * k - dz * s) / f.ech, lz = (dx * s + dz * k) / f.ech, ly = (p[1] - f.y) / f.ech; m.main = M; m.cible[0] = lx - M.X[0] * 0.088; m.cible[1] = ly - M.X[1] * 0.088 + 0.025; m.cible[2] = lz - M.X[2] * 0.088; m.pole = [m === mg ? 0.75 : -0.75, -0.25, -0.6]; } }; c.brasForce = this.mains; }
  bord(o, cap) { const c = this.c, s = Math.sin(cap), k = Math.cos(cap), d = o.d + 0.10, y = c.y + o.haut, x = c.x + s * d, z = c.z + k * d; return { g: [x + k * 0.23, y, z - s * 0.23], d: [x - k * 0.23, y, z + s * 0.23], x: c.x + s * o.d, z: c.z + k * o.d, y }; }
  /** franchit un obstacle bas et étroit sans s'arrêter */
  enjambe(o, e) {
    const c = this.c, cap = o.cap, B = this.bord(o, cap), s = Math.sin(cap), k = Math.cos(cap), v = borne(c.v * 1.02, 3.1, 5.6), y0 = c.y, H = o.haut, haies = H < 0.62, d1 = Math.max(0.05, o.d - 0.28), D2 = o.d + Math.min(1.05, o.ep) + 0.28; let l = 0, cap0 = c.cap; const g = c.capture('grimpe', { demi: 0.06, de: 0.10 }); if (!g) return false; const i0 = g.i; this.saut = 'x'; c.auSol = false; this.D.sur = null;
    if (!haies) this.tient(B.g, B.d, () => borne((l - d1 + 0.30) / 0.22, 0, 1) * borne((o.d + 0.62 - l) / 0.2, 0, 1)); const x0 = c.x, z0 = c.z;
    return this.lance('enjambe', (dt) => {
      l += v * dt; const u = borne(l / d1, 0, 1), w = borne((l - d1) / Math.max(0.1, D2 - d1), 0, 1), i = l < d1 ? i0 + (8.5 - i0) * u : 8.5 + 4.5 * w; g.vit = Math.max(0.2, (i - g.i) / (dt * 30)); g.i = i; c.cap = cap0 + ecart(cap, cap0) * lisse(Math.min(1, l / 0.5)); c.x = x0 + s * l; c.z = z0 + k * l; // les pointes passent juste au-dessus
      const but = y0 + Math.max(0.08, H + 0.07 - g.bas()); c.y += (but - c.y) * (l < d1 ? doux(0.045, dt) * lisse(u) + 0.0 : doux(0.03, dt)); if (c.y < but && l > d1) c.y = but; this.vit(s * v, k * v); if (l < D2) return true;
      c.brasForce = null; this.vole({ vx: s * v * 0.95, vz: k * v * 0.95, vy: 0.3, clip: 'saute_course' }); this.appel = 0; this.phase = 0.62; g.i = 0.80 * 30; this.sommet = c.y; return this.f(dt, e);
    });
  }
  /** monte sur un obstacle : appui des mains jusqu'à 1,5 m, sinon saut, suspension et traction */
  grimpe(o) {
    const c = this.c, cap = o.cap, B = this.bord(o, cap), s = Math.sin(cap), k = Math.cos(cap), y0 = c.y, H = o.haut, haut = H > 1.55, cap0 = c.cap, x0 = c.x, z0 = c.z, dA = haut ? Math.max(0, o.d - 0.30) : 0, yA = haut ? y0 + H - 1.98 : y0, TA = haut ? 0.20 + Math.max(0, yA - y0) * 0.16 : 0, TB = haut ? 0.42 : 0, yB = haut ? y0 + H - 1.05 : y0; let t = 0, ph = 0; if (this.vx === undefined) this.vx = 0; const sur = o.sur; c.auSol = false; const g = c.capture(haut ? 'suspendu' : 'grimpe', haut ? { demi: 0.06, de: 0.6 } : { demi: 0.05, de: 0.06 }); if (!g) return false; let i0 = g.i, w = 0;
    this.tient(B.g, B.d, () => w, haut ? HAUT : null); const dF = o.d + Math.min(0.42, Math.max(0.2, o.ep * 0.6)), vit = H < 0.8 ? 1.25 : H < 1.2 ? 1.05 : 0.92; this.vit(0, 0);
    return this.lance('grimpe', (dt, e) => {
      t += dt; c.cap = cap0 + ecart(cap, cap0) * lisse(Math.min(1, t / 0.18)); let l;
      if (t < TA) { const u = t / TA; l = dA * lisse(u); c.y = y0 + (yA - y0) * Math.sin((u * Math.PI) / 2); w = lisse(borne((u - 0.35) / 0.6, 0, 1)); g.avance(dt * 0.4); } // saut vers le bord, bras tendus
      else if (t < TA + TB) { const u = (t - TA) / TB, q = u * u * (3 - 2 * u); l = dA; c.y = yA + (yB - yA) * q; w = 1; g.avance(dt * 0.6); if (u > 0.45 && !ph) { ph = 1; this.tient(B.g, B.d, () => w, null); } if (u > 0.72 && ph === 1) { ph = 2; c.capture('grimpe', { demi: 0.09, de: 0.10 }); i0 = g.i; } if (ph === 2) g.i += dt * 30 * 0.7; }
      else { const T = t - TA - TB; if (haut && ph < 3) { ph = 3; if (g.quoi !== 'grimpe') c.capture('grimpe', { demi: 0.09, de: 0.14 }); i0 = g.i; } g.vit = vit; g.i = Math.min(g.fin, i0 + T * 30 * vit); const q = g.t; l = dA + (dF - dA) * lisse(borne((q - 0.12) / 0.42, 0, 1)); const but = y0 + Math.max(yB - y0, H - g.bas()); c.y += (borne(but, yB, y0 + H + 0.05) - c.y) * doux(0.035, dt) * borne((q - 0.08) / 0.12, 0.05, 1); w = haut ? borne((0.42 - q) / 0.12, 0, 1) : borne((q - 0.10) / 0.10, 0, 1) * borne((0.50 - q) / 0.12, 0, 1);
        if (q > 0.52) { const [ux, uz] = this.voulu(e), m = Math.hypot(ux, uz); c.x = x0 + s * l; c.z = z0 + k * l; c.y = Math.max(c.y, y0 + H); c.y = this.D.appui(c.x, c.z, c.y, 0.3); c.perche = !!this.D.sur; void sur; this.vit(s * (m ? 1.6 : 0.2), k * (m ? 1.6 : 0.2)); return false; } }
      c.x = x0 + s * l; c.z = z0 + k * l; return true;
    });
  }
  // ---------- roulade, relevé
  /** roulade dans une direction ; de : instant de départ dans le geste (après une chute) */
  roule(cap, avant = true, de = 0) {
    const c = this.c, g = c.capture('roule', { demi: de ? 0.05 : 0.07, de, a: 1.14, vit: 1.18 }); if (!g) return false; const face = c.vis.oui ? c.camCap ?? c.cap : null, v0 = Math.hypot(c.vx, c.vz); c.esquive = 0.55; c.accVoulu = 0;
    return this.lance('roulade', (dt, e) => { const f = g.avance(dt); c.cap += ecart(cap, c.cap) * doux(0.045, dt); const k = 0.86 * c.fig.ech, s = Math.sin(cap), co = Math.cos(cap), dl = g.az * k + Math.max(0, v0 - 3.4) * 0.25 * dt; this.bouge(s * dl, co * dl); const v = dl / dt; this.vit(s * v, co * v); const [ux, uz] = this.voulu(e); void face; c.esquive -= dt; if (f || (g.t > 0.98 && (ux || uz || e.vise))) { this.vit(s * Math.min(v, 2.6), co * Math.min(v, 2.6)); return false; } return true; });
  }
  /** se relève depuis la pose du corps inerte */
  releve(vite = 1.15) { const c = this.c, g = c.depuisInerte(); if (!g) return false; g.vit = vite; this.vit(0, 0); return this.lance('releve', (dt, e) => { const f = g.avance(dt), s = Math.sin(c.cap), k = Math.cos(c.cap), e2 = c.fig.ech; this.bouge((g.ax * k + g.az * s) * e2, (g.az * k - g.ax * s) * e2); const [ux, uz] = this.voulu(e); return !(f || ((ux || uz) && g.i > g.fin * 0.78)); }); }
  /** recule de quelques pas sous un coup : direction (monde) et vitesse */
  chancelle(dx, dz, v) { const c = this.c, cap = Math.atan2(-dx, -dz), d = 0.30 + v * 0.10; return this.lance('chancelle', (dt) => { const k = 1 - borne(this.t / d, 0, 1); c.deplace(dt, dx * v * k, dz * v * k, cap); return this.t < d; }); }
  /** joue un geste capturé (ramasse, interagit, accoude, danse, pousse, lance…) une fois, ou `duree` secondes s'il boucle ; un pas l'interrompt */
  geste(nom, { duree = null, vit = 1, de = 0, a = null, demi = 0.12 } = {}) { const c = this.c, g = c.capture(nom, { demi, vit, de, a }); if (!g) return false; this.vit(0, 0); const fin = duree ?? (g.c.b ? 6 : 99); return this.lance(nom, (dt, e) => { const f = g.avance(dt), [ux, uz] = this.voulu(e), s = Math.sin(c.cap), k = Math.cos(c.cap); if (!g.c.b) this.bouge((g.ax * k + g.az * s) * c.fig.ech, (g.az * k - g.ax * s) * c.fig.ech); return !(f || this.t > fin || ((ux || uz) && this.t > 0.25)); }); }
  /** s'agenouille s secondes : soigner, crocheter, ramasser au sol */
  agenouille(s = 4) { const c = this.c, g = c.capture('repare', { demi: 0.12, vit: 1.1 }); if (!g) return false; this.vit(0, 0); return this.lance('genou', (dt, e) => { const f = g.avance(dt), [ux, uz] = this.voulu(e), fin = this.t >= s || ux || uz; if (g.t < 3.9 && g.t > 0.7 && fin) { c.e.raccorde(0.12); g.i = 4.25 * 30; } else if (g.t > 3.7 && g.t < 4 && !fin) { c.e.raccorde(0.14); g.i = 1.2 * 30; } return !f; }); }
  // ---------- coups
  /** choisit une cible proche dans la direction voulue */
  viseCible(cap, r = 2.7) { const c = this.c, E = c.ctx.jeu?.entites; if (!E) return null; let b = null, m = 1e9; for (const x of E.pres(c.x, c.z, r, (x) => x !== c.entite && x !== c.ctx.jeu.J?.entite || false)) { if (x.mort || x.genre === 'vehicule' || x.genre === 'objet' || x.auVolant || Math.abs((x.y || 0) - c.y) > 1.4) continue; const d = Math.hypot(x.x - c.x, x.z - c.z), a = Math.abs(ecart(Math.atan2(x.x - c.x, x.z - c.z), cap)); if (a > 1.35 && d > 1.1) continue; const k = d + a * 0.9 + (x === this.cible ? -0.6 : 0); if (k < m) { m = k; b = x; } } return b; }
  /** enchaîne les coups ; cible facultative (entité) ; genre : 'poing' | 'pied' | 'batte' | 'lame' */
  frappe(e = VIDE, cible = null, genre = null) {
    const c = this.c, [ux, uz] = this.voulu(e), cap = ux || uz ? Math.atan2(ux, uz) : c.vis.oui || c.enGarde ? c.camCap ?? c.cap : c.cap; cible = cible || this.viseCible(cap); this.cible = cible; const t = genre || (c.prise?.tenue === 'batte' ? 'batte' : c.prise?.tenue === 'lame' ? 'lame' : 'poing'); if (this.tCoup > 1.1) this.nCoup = 0; const S = SUITES[t] || SUITES.poing; let nom = t === 'pied' ? (this.nCoup % 2 ? 'coup_pied' : 'coup_pied2') : S[this.nCoup % S.length]; if (cible && (cible.h || 1.7) < 0.9 && t === 'poing') nom = 'coup_pied2'; if (t === 'poing' && c.joueur && c.accVoulu && cible && !cible.alerte && Math.cos((cible.cap || 0) - Math.atan2(cible.x - c.x, cible.z - c.z)) > 0.5 && Math.hypot(cible.x - c.x, cible.z - c.z) < 1.7 && this.etrangle(cible)) return true; this.nCoup++; return this.coup(nom, cible, cap);
  }
  /** par-derrière et sans bruit : bras autour du cou jusqu'à ce que l'autre s'effondre (assommé) */
  etrangle(e) {
    const c = this.c, j = c.ctx.jeu, a = e.acteur || (e.p && j.acteurs?.adopte(e.p)); if (!a || a.mort || a.inerte || a.vehicule || a.actions.occupe) return false; const x0 = c.x, z0 = c.z, cap0 = c.cap, n = [0, 0, 0]; let t = 0, w = 0; a.change(null); a.finGeste(true); a.posture = 'debout'; a.vis.oui = false; if (a.civil) a.civil.etat = 'pris'; c.accVoulu = 0; c.vis.oui = false;
    const pris = (m, x, y, z, f, M, pole, p) => { const s = Math.sin(f.cap), k = Math.cos(f.cap), dx = x - f.x, dz = z - f.z; m.poids = p; m.main = M; m.cible[0] = (dx * k - dz * s) / f.ech; m.cible[1] = (y - f.y) / f.ech; m.cible[2] = (dx * s + dz * k) / f.ech; m.pole = pole; };
    this.mains = (md, mg) => { a.os(4, n); const s = Math.sin(a.cap), k = Math.cos(a.cap); pris(md, n[0] + s * 0.13 + k * 0.12, n[1] + 0.02, n[2] + k * 0.13 - s * 0.12, c.fig, SERRE.d, [-0.8, -0.5, 0.3], w); pris(mg, n[0] - s * 0.05 + k * 0.05, n[1] + 0.13, n[2] - k * 0.05 - s * 0.05, c.fig, SERRE.g, [0.8, -0.3, 0], w); }; c.brasForce = this.mains; const lutte = (md, mg) => { a.os(4, n); const s = Math.sin(a.cap), k = Math.cos(a.cap), g = Math.sin(t * 19) * 0.02; for (const [m, q] of [[md, -1], [mg, 1]]) pris(m, n[0] + s * 0.17 + k * q * 0.09, n[1] - 0.02 + g * q, n[2] + k * 0.17 - s * q * 0.09, a.fig, q > 0 ? SERRE.lg : SERRE.ld, [q * 0.8, -0.5, 0.2], w * borne((t - 0.15) / 0.2, 0, 1)); }; a.brasForce = lutte; a.actions.lance('tenu', () => { a.vx = a.vz = a.v = a.vr = 0; a.choc[3] += Math.sin(t * 13) * 0.10; a.choc[4] += Math.cos(t * 17) * 0.12; return this.nom === 'etrangle'; });
    return this.lance('etrangle', (dt, en) => { t += dt; w = lisse(Math.min(1, t / 0.22)); const s = Math.sin(a.cap), k = Math.cos(a.cap), u = lisse(Math.min(1, t / 0.25)); c.cap = cap0 + ecart(a.cap, cap0) * u; c.x = x0 + (a.x - s * 0.34 - x0) * u; c.z = z0 + (a.z - k * 0.34 - z0) * u; this.vit(0, 0); if (c.e.source !== c.al && c.al) { c.e.source = c.al; c.al.force = true; c.e.raccorde(0.12); } if (c.al) { c.al.ensemble('V'); c.al.avance(dt, REPOS); } a.acc += ((t > 1.5 ? 0.85 : 0) - a.acc) * doux(0.18, dt); c.acc += ((t > 1.5 ? 0.6 : 0) - c.acc) * doux(0.18, dt);
      const fini = t > 2.2 || a.mort || a.inerte; if (fini) { a.brasForce = null; a.actions.coupe(); a.acc = 0.4; if (!a.mort && !a.inerte) { a.assomme?.(45); j.bus?.emet('assomme', { e: a.entite, de: c.entite || j.J?.entite }); } c.accVoulu = 1; } void en; return !fini; });
  }
  coup(nom, cible, cap) {
    const c = this.c, K = COUPS[nom], g = c.capture(nom, { demi: 0.05, vit: K.vit, a: K.fin + 0.25 }); if (!g) return false; let porte = false, suite = false, gel = 0; const e2 = c.fig.ech; if (!c.armeNom) c.e.poings = [1, 1]; this.vit(0, 0);
    return this.lance('coup', (dt, e) => {
      const av = this.av; if ((e.tire && !av.tire) || (e.frappe && !av.frappe)) suite = true; if (gel > 0) { gel -= dt; g.vit = 0.12; } else g.vit = K.vit; const f = g.avance(dt), s = Math.sin(c.cap), k = Math.cos(c.cap); let dx = (g.ax * k + g.az * s) * e2 * 0.6, dz = (g.az * k - g.ax * s) * e2 * 0.6;
      if (cible && !porte) { const x = cible.x - c.x, z = cible.z - c.z, d = Math.hypot(x, z) || 1, reste = Math.max(0.03, (K.t - g.t) / K.vit), av2 = borne((d - K.d - (cible.r || 0.3) * 0.3) / reste, -1.6, 4.5) * dt; dx = (x / d) * av2; dz = (z / d) * av2; c.cap += ecart(Math.atan2(x, z), c.cap) * doux(0.045, dt); } else if (!porte && !cible) c.cap += ecart(cap, c.cap) * doux(0.05, dt); // on se met à la bonne distance pendant l'élan
      c.basMax = 0.10; this.bouge(dx, dz, { bord: 0.9 }); if (dt > 1e-3 && !porte) { c.vx = dx / dt; c.vz = dz / dt; c.v = c.vr = Math.hypot(c.vx, c.vz); } else this.vit(0, 0); if (!porte && g.t >= K.t) { porte = true; if (this.porte(nom, K, cible)) gel = 0.055; } this.tCoup = 0;
      if (suite && g.t > K.t + 0.10) { if (!c.armeNom) c.e.poings = null; const [ux, uz] = this.voulu(e); void ux; void uz; this.frappe(e, null); return this.f(0.0001, VIDE); } const [ux, uz] = this.voulu(e); if (f || (g.t > K.fin * 0.86 && (ux || uz || e.vise))) { if (!c.armeNom) c.e.poings = null; return false; } return true;
    });
  }
  /** le coup arrive : dégâts par entites.frappe, ou par l'équipe ARMES pour une arme de mêlée */
  porte(nom, K, cible) {
    const c = this.c, j = c.ctx.jeu, p = c.os(K.os), arme = c.prise ? c.armeNom : K.pied ? 'pied' : 'poing'; if (j?.armes?.meleeDe) return !!j.armes.meleeDe(c, arme); const s = Math.sin(c.cap), k = Math.cos(c.cap); let x = cible; if (!x || Math.hypot(x.x - c.x, x.z - c.z) > K.d + 0.65) x = this.viseCible(c.cap, K.d + 0.55); if (!x) return this.dansLeDecor(p, s, k, K);
    const h = (x.h || 1.75) * (K.h === 'tete' ? 0.90 : 0.62), prof = j.entites?.frappe(x, { type: c.prise?.tenue === 'lame' ? 'lame' : 'poing', degats: K.degats * (c.poigne || 1), force: K.force, de: c.entite || j.J?.entite, arme, partie: K.h, x: x.x - s * 0.12, y: (x.y || 0) + h, z: x.z - k * 0.12, dx: s, dy: 0.05, dz: k }); void prof; return true;
  }
  /** poing ou pied dans une vitre, une porte de voiture : évènement, au véhicule et au décor de réagir */
  dansLeDecor(p, s, k, K) { const j = this.c.ctx.jeu, W = this.D.W; if (!W.rayon) return false; for (const v of this.D.vehicules(this.c.x, this.c.z, 4)) { const a = Math.sin(v.cap), b = Math.cos(v.cap), x = p[0] + s * 0.18 - v.x, z = p[2] + k * 0.18 - v.z; if (Math.abs(x * a + z * b) < v.L / 2 + 0.05 && Math.abs(x * b - z * a) < v.l / 2 + 0.05) { j.bus?.emet('impact', { x: p[0], y: p[1], z: p[2], nx: -s, ny: 0, nz: -k, matiere: p[1] - (v.y || 0) > 0.95 ? 'verre' : 'tole', v, de: this.c.entite || j.J?.entite, force: K.force }); if (v.entite) j.entites?.frappe(v.entite, { type: 'poing', degats: K.degats * 0.25, force: K.force, de: this.c.entite || j.J?.entite, partie: p[1] - (v.y || 0) > 0.95 ? 'vitre' : 'caisse', x: p[0], y: p[1], z: p[2], dx: s, dy: 0, dz: k }); return true; } } const r = W.rayon({ x: p[0] - s * 0.5, y: p[1], z: p[2] - k * 0.5 }, { x: s, y: 0, z: k }, 0.7); if (r) j.bus?.emet('impact', { ...r, de: this.c.entite || j.J?.entite, force: K.force, poing: true }); return !!r; }
  // ---------- eau
  plouf() { const c = this.c, W = this.D.W, v = -this.vy; c.ctx.jeu?.bus?.emet('plouf', { x: c.x, y: W.YEAU, z: c.z, force: v, de: c.entite || c.ctx.jeu?.J?.entite }); this.fini(); this.nage(Math.min(1.9, v * 0.16)); }
  nage(prof = 0) {
    const c = this.c, D = this.D, Y = D.W.YEAU; this.prof = prof; this.apnee = 0; let clip = '', vv = c.v * 0.5, tt = 0, q = 0; c.auSol = false; c.brasForce = null; c.e.haut(null); c.accVoulu = 0; let y1 = c.y; c.dansEau = true; void y1;
    return this.lance('nage', (dt, e) => {
      tt += dt; const [ux, uz] = this.voulu(e), m = Math.hypot(ux, uz), sous = this.prof > 0.35, vite = e.course && m, but = m * (vite ? 1.75 : 1.05); vv += (but - vv) * doux(0.22, dt); if (m) c.cap += ecart(Math.atan2(ux, uz), c.cap) * doux(0.16, dt); const s = Math.sin(c.cap), k = Math.cos(c.cap); // direction, puis geste accordé
      const n = vv > 0.45 || sous ? (vite && !sous ? 'crawl' : 'nage') : 'nage_place'; if (n !== clip) { clip = n; c.capture(n, { demi: 0.16 }); } const g = c.gs; g.vit = n === 'nage' ? 0.55 + vv * 0.45 : n === 'crawl' ? 1.15 : 0.9; g.avance(dt); const coup = n === 'nage' ? 1 + 0.45 * Math.sin((g.i / g.c.n) * 6.283 - 1.2) : 1;
      if (e.accroupi || (e.descend && this.prof < 4)) this.prof = Math.min(6, this.prof + dt * 1.2); else this.prof = Math.max(0, this.prof - dt * (e.saut ? 1.6 : 0.8)); this.apnee = sous ? this.apnee + dt : Math.max(0, this.apnee - dt * 4); if (this.apnee > 26 && c.blesse && Math.floor(this.apnee) !== Math.floor(this.apnee - dt)) c.blesse({ type: 'noyade', degats: 9, force: 0, dx: 0, dy: 0, dz: 0, partie: 'torse', x: c.x, y: c.y, z: c.z });
      const mur = this.bouge(s * vv * coup * dt, k * vv * coup * dt, { vol: true }); this.vit(s * vv, k * vv); const fond = D.sol(c.x, c.z, c.y), couche = lisse(borne((vv - 0.15) / 0.5, 0, 1)); q += ((n === 'nage_place' ? 0 : 1) - q) * doux(0.14, dt); let y = Y - (1.47 * (1 - q) + (n === 'crawl' ? 0.80 : 1.04) * q) - this.prof + 0.025 * Math.sin(tt * 1.9); void couche; y = Math.max(y, fond - (q > 0.5 ? 0.6 : 0)); c.y += (y - c.y) * doux(0.10, dt); c.incl = sous && q > 0.5 && e.accroupi ? [0.35, 0] : null;
      if (e.saut && this.t > 0.4 && !sous) { const a = m ? Math.atan2(ux, uz) : c.cap, o = D.devant(c.x, c.z, Y - 1.05, Math.sin(a), Math.cos(a), 1.0, 0.6); if (o && o.haut < 3.3) { c.dansEau = false; c.y = Y - 1.05; c.capture('nage_place', { demi: 0.1 }); return this.grimpe(o), this.f(dt, e); } } void mur;
      if (fond > Y - 1.02 && !sous) { c.y = fond; c.dansEau = false; this.fini(); return false; } return true;
    });
  }
  // ---------- échelle : { x, z, cap (vers le mur), y0, y1 } ; barreaux tous les 30 cm
  echelle(o) {
    const c = this.c, s = Math.sin(o.cap), k = Math.cos(o.cap); let y = Math.max(o.y0, Math.min(c.y, o.y1 - 1)), t = 0; const x0 = c.x, z0 = c.z, cap0 = c.cap, X = o.x - s * 0.44, Z = o.z - k * 0.44, P = 0.30; c.auSol = false; c.capture('suspendu', { demi: 0.12, de: 0.2 }); const J = c.jambes.membres, bas = o.y0; let ph = 0;
    const barre = (h) => bas + Math.round((h - bas) / P) * P; this.mains = (md, mg, GQ, GP) => { const f = c.fig; void GQ; for (let i = 0; i < 2; i++) { const m = i ? md : mg, u = ((ph + i * 0.5) % 1 + 1) % 1, l = u < 0.35 ? lisse(u / 0.35) : 1, base = barre(y + 1.42 + (u < 0.5 ? 0.15 : -0.15)); m.poids = 1; m.main = i ? HAUT.d : HAUT.g; m.cible[0] = i ? -0.17 : 0.17; m.cible[1] = (base - f.y) / f.ech - 0.05 + Math.sin(l * Math.PI) * 0.05; m.cible[2] = 0.40 - 0.05; m.pole = [i ? -0.7 : 0.7, -0.6, -0.1]; const j = J[i], v = ((ph + 0.5 + i * 0.5) % 1 + 1) % 1, pied = barre(y + 0.10 + (v < 0.5 ? 0.2 : -0.1)); j.cible = j.but || (j.but = [0, 0, 0]); j.cible[0] = i ? -0.12 : 0.12; j.cible[1] = (pied - f.y) / f.ech + 0.10; j.cible[2] = 0.30; j.avant = 0.4; j.decal = undefined; } void GP; }; c.brasForce = this.mains;
    return this.lance('echelle', (dt, e) => { t += dt; const a = lisse(Math.min(1, t / 0.35)); c.x = x0 + (X - x0) * a; c.z = z0 + (Z - z0) * a; c.cap = cap0 + ecart(o.cap, cap0) * a; const v = (e.avance || 0) * (e.course ? 1.7 : 1.05); y = borne(y + v * dt, o.y0, o.y1); ph += (v * dt) / (2 * P); c.y = y; this.vit(0, 0); if (y >= o.y1 - 0.95 && v > 0) { c.brasForce = null; const h = o.y1 - y; return this.grimpe({ d: 0.40, haut: h, ep: 9, cap: o.cap, sur: null }), this.f(dt, e); } if ((y <= o.y0 + 0.01 && v < 0 && t > 0.4) || (e.saut && !this.av.saut && t > 0.4)) { if (e.saut && y > o.y0 + 0.4) { c.brasForce = null; this.vole({ vx: -s * 1.6, vz: -k * 1.6, vy: 1.2 }); return this.f(dt, e); } return false; } return true; });
  }
  // ---------- s'asseoir : { x, y, z, cap } bassin ; clip d'attente assis
  assied(o, clip = 'assis') { const c = this.c, a = { x: c.x, y: c.y, z: c.z, cap: c.cap }; let t = 0, sort = false; c.auSol = false; c.e.joue(clip, { fondu: 0.7 }); const H = o.bassin ?? 0; return this.lance('assis', (dt, e) => { t += dt * (sort ? -1 : 1) / 0.75; t = Math.min(1, t); const k = lisse(Math.max(0, t)); c.x = a.x + (o.x - a.x) * k; c.z = a.z + (o.z - a.z) * k; c.y = a.y + ((o.y ?? a.y) + H - a.y) * k; c.cap = a.cap + ecart(o.cap, a.cap) * Math.min(1, k * 1.4); this.vit(0, 0); const [ux, uz] = this.voulu(e); if (!sort && t >= 1 && (ux || uz || e.saut)) { sort = true; c.e.joue('souffle', { fondu: 0.6 }); } return !(sort && t <= 0); }); }
  // ---------- couverture : dos au mur ou accroupi derrière un obstacle bas
  mur() { const c = this.c, W = this.D.W; if (!W.rayon) return null; let b = null; const cap = c.camCap ?? c.cap, r = {}; for (let i = 0; i < 8; i++) { const a = cap + i * 0.785, d = { x: Math.sin(a), y: 0, z: Math.cos(a) }, q = this.face(c.x, c.z, d); if (q && q.t < 1.25 && (!b || q.t + (i % 4 ? 0.2 : 0) < b.t)) b = q; } void r; return b; }
  /** paroi dans la direction d : { t, nx, nz, bas } ; bas : on peut tirer par-dessus */
  face(x, z, d, portee = 1.25) { const c = this.c, y = c.y, W = this.D.W, q = W.rayon({ x, y: y + 0.55, z }, d, portee), v = this.voiture(x, z, d, portee); let r = q && q.quoi !== 'sol' && q.quoi !== 'arbre' && Math.abs(q.ny) < 0.4 ? { t: q.t, nx: q.nx, nz: q.nz, sur: q.objet } : null; if (v && (!r || v.t < r.t)) r = v; if (!r) return null; if (r.bas === undefined) r.bas = !W.rayon({ x, y: y + 1.42, z }, d, portee + 0.3); return r; }
  voiture(x, z, d, portee) { let b = null; for (const v of this.D.vehicules(x, z, 5)) { const s = Math.sin(v.cap), c = Math.cos(v.cap), dx = x - v.x, dz = z - v.z, u = dx * s + dz * c, w = dx * c - dz * s, du = d.x * s + d.z * c, dw = d.x * c - d.z * s, hu = v.L / 2, hw = v.l / 2; if (Math.abs(u) < hu && Math.abs(w) < hw) continue; let t0 = -1e9, t1 = 1e9, ax = 0; for (const [p, q, h, i] of [[u, du, hu, 1], [w, dw, hw, 2]]) { if (Math.abs(q) < 1e-6) { if (Math.abs(p) > h) t0 = 1e9; continue; } let a = (-h - p) / q, e = (h - p) / q; if (a > e) [a, e] = [e, a]; if (a > t0) { t0 = a; ax = i; } t1 = Math.min(t1, e); } if (t0 > t1 || t0 < 0 || t0 > portee) continue; if (!b || t0 < b.t) { const k = ax === 1 ? -Math.sign(du) : -Math.sign(dw); b = { t: t0, nx: ax === 1 ? s * k : c * k, nz: ax === 1 ? c * k : -s * k, bas: (v.h || 1.45) < 1.7, sur: v }; } } return b; }
  couvre() {
    const c = this.c, m = this.mur(); if (!m) return false; const E = 0.36; let nx = m.nx, nz = m.nz, bas = m.bas, cote = 1, tx, tz, sortie = 0, bord = 0; { const a = c.camCap ?? c.cap; cote = Math.sin(a) * nz - Math.cos(a) * nx > 0 ? 1 : -1; } let px = c.x - nx * (m.t - E), pz = c.z - nz * (m.t - E), cap = Math.atan2(nx, nz); c.couvertInfo = { bas, nx, nz };
    return this.lance('couvert', (dt, e) => {
      const [ux, uz] = this.voulu(e), dehors = ux * nx + uz * nz; tx = nz; tz = -nx; const long = ux * tx + uz * tz, vise = e.vise || (e.tire && c.prise); if ((e.couvert && !this.av.couvert && this.t > 0.15) || (e.saut && !this.av.saut) || (dehors > 0.72 && !vise && this.t > 0.25) || (e.course && Math.abs(long) > 0.5)) { c.accVoulu = 0; c.couvertInfo = null; return false; }
      if (Math.abs(long) > 0.25) cote = Math.sign(long); let v = vise ? 0 : long * (e.course ? 1.8 : 1.15); if (v) { // longe la paroi ; s'arrête au coin
        const d = { x: -nx, y: 0, z: -nz }, X = c.x + tx * Math.sign(v) * 0.42, Z = c.z + tz * Math.sign(v) * 0.42, q = this.face(X, Z, d, 1.0); if (!q) { bord = Math.sign(v); v = 0; } else { bord = 0; if (Math.abs(q.nx * nx + q.nz * nz) > 0.8) { nx += (q.nx - nx) * doux(0.08, dt); nz += (q.nz - nz) * doux(0.08, dt); const l = Math.hypot(nx, nz); nx /= l; nz /= l; bas = q.bas; } } }
      const d = this.face(c.x, c.z, { x: -nx, y: 0, z: -nz }, 1.4), ec = d ? d.t - E : 0; cap = Math.atan2(nx, nz) - cote * 1.05; sortie += ((vise ? 1 : 0) - sortie) * doux(0.07, dt); const coin = bord && bord === cote; let vx = tx * v - nx * borne(ec, -0.3, 0.3) * 6, vz = tz * v - nz * borne(ec, -0.3, 0.3) * 6; c.accVoulu = bas && !(vise && !coin) ? 1 : 0; c.vis.oui = !!vise && !!c.prise; if (vise && !bas && coin && sortie < 0.95) { vx += tx * cote * 2.6; vz += tz * cote * 2.6; this.pas = (this.pas || 0) + 2.6 * dt; } else if (!vise && this.pas > 0) { vx -= tx * cote * 2.6; vz -= tz * cote * 2.6; this.pas -= 2.6 * dt; } c.couvertInfo = { bas, nx, nz, bord: !!coin, vise: !!vise };
      c.deplace(dt, vx, vz, vise ? c.camCap ?? c.cap : cap); void px; void pz; return true;
    });
  }
}
