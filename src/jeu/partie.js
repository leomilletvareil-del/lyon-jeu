// Règles de la partie : argent, état de la voiture, garages, primes, lieux à découvrir, GPS, missions. Aucun affichage direct : tout passe par ui.
import { borne, arrondi5, projette, pointSur, auHasard } from './outils.js';
import { FICHES } from './conduite.js';
import { MISSIONS, CIRCUITS, TRABOULES, Recit, GENS } from './missions.js';

export const COULEURS = ['#b3121c', '#1f3f8f', '#e8e6e0', '#17181b', '#d99a1c', '#2f6b4a', '#7a2f6b', '#8d9096'];
const GARAGES = [[120, 230, 'Garage Bellecour'], [-40, -1750, 'Garage Croix-Rousse'], [720, -300, 'Garage Préfecture'], [-430, -150, 'Garage Saint-Georges'], [150, -900, 'Garage Terreaux']];
const VOULUS = ['Place Bellecour', 'Place des Terreaux', 'Place des Jacobins', 'Place des Célestins', 'Place de la République', 'Place des Cordeliers', 'Place Antonin-Poncet', 'Place Louis Pradel', 'Hôtel de ville', 'Opéra de Lyon', 'Grand Hôtel-Dieu', 'Cathédrale Saint-Jean', 'Palais de Justice Historique de Lyon', 'Place Saint Jean', 'Église Saint-Nizier', 'Place de la Bourse', 'Place Ampère', 'Place Sathonay', "Basilique Saint-Martin d'Ainay", 'Place Saint Paul', 'Place Gabriel Péri', 'Théâtre des Célestins', 'Hôtel de préfecture', 'Place Carnot', 'Basilique Saint-Bonaventure', 'Place Antoine Vollon', 'Place de la Comédie', 'Place du Change', 'Place de la Croix-Rousse', 'Esplanade du Gros Caillou', 'Le Gros Caillou', 'Place de Fourvière', 'Esplanade de Fourvière', 'Tour métallique de Fourvière', 'Théâtre Gallo-Romain de Fourvière', 'Place Colbert', 'Place Rouville', 'Place Tabareau', 'Place Bellevue', 'Place Chardonnet', 'Place des Minimes', 'Place Saint-Just', 'Église Saint-Bruno-les-Chartreux', 'Place Abbé Larue', 'Place du Lieutenant Morel', 'Jardin des Plantes', 'Place Bertone', 'Fontaine des Jacobins'];
const muet = new Proxy({}, { get: () => () => {} });
const t4 = [0, 0, 0, 0];

const SAUTS = [40, 26, 17, 11, 7, 4, 2];
export class Partie {
  constructor({ W, J, police, circulation, save, ecrit = () => {}, ui = muet, son = null, ui3d = null, monte = {} }) {
    Object.assign(this, { W, J, police, circulation, save, ecrit, ui, son, ui3d, monte }); this.jeu = null; this.m = null; this.reprise = null; this.cible = null; this.route = null; this.gps = W.gps; this.repere = null; this.tRoute = 0; this.tOffre = 40; this.offre = null; this.vMax = null; this.repos = 0; this.tDer = 0; this.repStyle = 0; this.pres = new Map(); this.tLieu = 0; this.garageVu = null; this.vehicule = null; this.boostGagne = 0; this.stats = save.stats || (save.stats = { km: 0, pied: 0, temps: 0, chocs: 0 });
    const s = save; s.found = s.found || []; s.best = s.best || {}; s.cars = s.cars || ['berline']; s.car = FICHES[s.car] ? s.car : 'berline'; s.color = s.color || COULEURS[0]; s.done = s.done || {}; s.money = s.money || 0; s.runs = s.runs || 0;
    this.nettoie(); this.dests = this.destinations(); this.garages = GARAGES.map(([x, z, name]) => ({ ...this.accroche(x, z), name })); this.missions = MISSIONS.map((d) => ({ ...d, lieu: d.circuit ? this.dests.find((q) => q.name === d.circuit.pts[0]) : d.depart ? this.accroche(...d.depart, d.genre === 'pied') : null }));
    for (const d of this.missions) if (d.circuit) d.desc = `${d.circuit.pts.length - 1} passages à enchaîner contre la montre.`;
    this.traboules = TRABOULES.map((t) => ({ ...t, brut: t, a: this.porte(t.a, t.b), b: this.porte(t.b, t.a) }));
  }
  get modele() { return this.J.modele; }
  /** état de la voiture du joueur, 0 à 100 (la dernière conduite quand il est à pied) */
  get hp() { return this.J.auto ? this.J.auto.vie : 100; }
  set hp(n) { const v = this.J.auto; if (v) this.monte.regle?.(v, n); }
  /** composante du réseau où l'on peut rouler partout (écarte cours fermées et culs-de-sac isolés) */
  nettoie() {
    const N = this.W.nodes, vu = new Int32Array(N.length).fill(-1); let best = 0, bi = -1, c = 0; for (let i = 0; i < N.length; i++) { if (vu[i] >= 0) continue; const p = [i]; vu[i] = c; let n = 0; while (p.length) { const k = p.pop(); n++; for (const o of N[k].tous) if (o.e.t <= 6 && vu[o.o] < 0) { vu[o.o] = c; p.push(o.o); } } if (n > best) { best = n; bi = c; } c++; }
    this.bonE = (e) => vu[e.a] === bi && e.t <= 6 && e.t > 0 && e.len > 9 && !e.b; this.spots = []; N.forEach((n, i) => { if (vu[i] === bi && n.t <= 6 && n.t > 0 && n.deg >= 2 && this.W.dedans(n.x, n.z, 40)) this.spots.push(n); });
  }
  /** point praticable le plus proche (chaussée, ou n'importe quelle rue à pied) */
  accroche(x, z, pied = false) {
    const f = pied ? (e) => e.t >= 3 && !e.b : (e) => this.bonE(e), q = this.W.reseau.proche(x, z, 90, f) || this.W.reseau.proche(x, z, 400, f); if (!q) return { x, z, cap: 0 }; const e = q.e, s = borne(q.s, Math.min(6, e.len / 2), Math.max(e.len - 6, e.len / 2)); pointSur(e.pts, e.cum, s, t4); return { x: t4[0], z: t4[1], cap: Math.atan2(t4[2], t4[3]), rue: e.name };
  }
  /** debout sur le trottoir, près d'une adresse, le regard dans l'axe de la rue : réveil à l'hôpital, sortie du poste */
  trottoir(x, z) {
    const W = this.W, f = (e) => e.t >= 3 && e.t <= 9 && !e.b && e.len > 8, q = W.reseau.proche(x, z, 90, f) || W.reseau.proche(x, z, 400, f); if (!q) return { x, z, cap: 0 }; pointSur(q.e.pts, q.e.cum, borne(q.s, Math.min(4, q.e.len / 2), Math.max(q.e.len - 4, q.e.len / 2)), t4); const [a, b, dx, dz] = t4, cote = (x - a) * dz - (z - b) * dx < 0 ? -1 : 1;
    for (const s of [cote, -cote]) for (const m of [1.5, 0.9, 2.4]) { const l = (q.e.width / 2 + m) * s, u = a + dz * l, v = b - dx * l; if (!W.batimentA(u, v) && !W.surEau(u, v) && W.murs.rayon(a, b, u, v) >= 1) { const vue = (k) => W.murs.rayon(u, v, u + dx * k * 40, v + dz * k * 40) + 3 * W.murs.rayon(u, v, u - dx * k * 7, v - dz * k * 7), k = vue(1) >= vue(-1) ? 1 : -1; return { x: u, z: v, cap: Math.atan2(dx * k, dz * k), rue: q.e.name }; } } return { x: a, z: b, cap: Math.atan2(dx, dz), rue: q.e.name };
  }
  /** trottoir devant une adresse : { x, z, ok } */
  devant(x, z) { const q = this.W.reseau.proche(x, z, 30, (e) => e.t >= 3 && !e.b); if (!q) return { x, z, ok: false }; pointSur(q.e.pts, q.e.cum, q.s, t4); let dx = x - t4[0], dz = z - t4[1]; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; const l = this.W.murs.rayon(t4[0], t4[1], t4[0] + dx * d, t4[1] + dz * d) * d; const r = Math.max(0, Math.min(l - 0.9, d)); return { x: t4[0] + dx * r, z: t4[1] + dz * r, ok: d < 28 }; }
  /** ville entière : les murs d'un secteur viennent d'arriver, ses portes se recalent dessus */
  recale(q) { const ici = (p) => Math.abs(p[0] - q.x) < 260 && Math.abs(p[1] - q.z) < 260; for (const t of this.traboules) { if (ici(t.brut.a)) Object.assign(t.a, this.porte(t.brut.a, t.brut.b)); if (ici(t.brut.b)) Object.assign(t.b, this.porte(t.brut.b, t.brut.a)); } }
  /** porte d'une traboule : contre le mur, côté rue */
  porte(a, b) { const [x, z, rue] = a, d = this.devant(x, z); return { x: d.ok ? d.x : x, z: d.ok ? d.z : z, rue, cap: Math.atan2(x - b[0], z - b[1]) }; }
  destinations() {
    const par = new Map(), out = []; for (const p of this.W.carte.lieux) if (VOULUS.includes(p[0])) { const q = par.get(p[0]); if (!q || p[4] > q[4]) par.set(p[0], p); }
    for (const p of par.values()) { if (!this.W.dedans(p[1], p[2], -30)) continue; const q = this.accroche(p[1], p[2]); if (Math.hypot(q.x - p[1], q.z - p[2]) < 150 && this.W.dedans(q.x, q.z, 8)) out.push({ name: p[0].replace('Historique de Lyon', 'historique').replace(/'/g, '’'), x: q.x, z: q.z, lx: p[1], lz: p[2] }); } return out;
  }
  tire(de, a, b) { for (let i = 0; i < 80; i++) { const n = auHasard(this.spots), d = Math.hypot(n.x - de.x, n.z - de.z); if (d >= a && d <= b) { const q = this.accroche(n.x, n.z); if (this.W.dedans(q.x, q.z, 20)) return q; } } return null; }
  trajet(A, B) { const g = this.gps, av = [g.a, g.tx, g.tz, g.mode]; if (!g.vise(B.x, B.z)) return Math.hypot(A.x - B.x, A.z - B.z) * 1.4; const r = g.route(A.x, A.z); const L = r ? r.len : Math.hypot(A.x - B.x, A.z - B.z) * 1.4; if (av[0]) g.vise(av[1], av[2], av[3]); else g.a = false; return L; }

  // ---------- objectif et GPS
  but(pt, o = {}) { this.cible = pt; this.optBut = o; this.route = null; this.tRoute = 0; this.modeGps = null; this.ui3d?.balise(pt, o); if (!pt) this.gps.a = false; }
  marque(x, z) { if (x === null) { this.repere = null; this.ui.repere?.(null); if (!this.m) this.but(null); return; } this.repere = { x, z }; this.ui.repere?.(this.repere); if (!this.cible) { this.tRoute = 0; this.modeGps = null; } }
  /** à pied, on coupe : les cent vingt premiers mètres perdent leurs coudes partout où la ligne droite est libre (ni mur, ni eau, ni marche plus haute qu'un escalier) */
  raccourcis(r) {
    const p = r.pts, n = p.length / 2, W = this.W, o = [p[0], p[1]]; let i = 0, fait = 0, len = 0;
    const libre = (a, b) => { const x = p[a * 2], z = p[a * 2 + 1], dx = p[b * 2] - x, dz = p[b * 2 + 1] - z, L = Math.hypot(dx, dz); if (L > 90 || W.murs.rayon(x, z, x + dx, z + dz) < 1) return false; let y = W.h(x, z); for (let s = 2; s < L; s += 2) { const u = x + (dx * s) / L, v = z + (dz * s) / L, h = W.h(u, v); if (Math.abs(h - y) > 1.2 || W.surEau(u, v)) return false; y = h; } return true; };
    while (i < n - 1) { let j = i + 1; if (fait < 120) for (const k of SAUTS) if (i + k < n + 6 && libre(i, Math.min(n - 1, i + k))) { j = Math.min(n - 1, i + k); break; } fait += Math.hypot(p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1]); o.push(p[j * 2], p[j * 2 + 1]); i = j; }
    for (let k = 2; k < o.length; k += 2) len += Math.hypot(o[k] - o[k - 2], o[k + 1] - o[k - 1]); return { ...r, pts: o, len, virages: [] };
  }
  /** la cible ou le repère suivi par le GPS */
  suitRoute(dt) {
    const c = this.cible || this.repere, J = this.J; if (!c) { this.route = null; return; } this.tRoute -= dt; const mode = J.pied && Math.hypot(c.x - J.x, c.z - J.z) < 900 ? 'pied' : 'voiture';
    if (this.modeGps !== mode || this.bx !== c.x || this.bz !== c.z) { this.modeGps = mode; this.bx = c.x; this.bz = c.z; this.tRoute = 0; this.g = null; if (mode === 'pied') { const g = this.W.gpsPied; if (g && g.vise(c.x, c.z, 'pied') && g.route(J.x, J.z)) this.g = g; } if (!this.g) { this.g = this.gps; this.gps.vise(c.x, c.z, mode); } }
    if (this.tRoute <= 0) { this.tRoute = 0.5; if (this.g === this.gps && (this.gps.tx !== c.x || this.gps.tz !== c.z || !this.gps.a)) this.gps.vise(c.x, c.z, mode); const r = this.g.route(J.x, J.z, J.pied ? null : J.cap, 2.5); if (this.g.pendante) this.tRoute = 0; /* longue distance : la suite à la prochaine image */ else this.route = r && mode === 'pied' ? this.raccourcis(r) : r; }
    if (!this.cible && this.repere && Math.hypot(c.x - this.J.x, c.z - this.J.z) < 18) { this.marque(null); this.ui.toast('Tu es arrivé à ton repère.'); }
  }

  // ---------- missions
  /** ajoute des missions et des personnages (équipes HISTOIRE, ACTIVITÉS, VIE) */
  inscris({ missions = [], gens = {} } = {}) {
    for (const k in gens) GENS[k] = { ...GENS[k], ...gens[k] };
    for (const d of missions) { const D = { icone: 'M', genre: 'annexe', desc: '', ...d }; D.lieu = d.lieu || (d.depart ? this.accroche(d.depart[0], d.depart[1], d.genre === 'pied') : null); const i = this.missions.findIndex((q) => q.id === d.id); if (i >= 0) this.missions[i] = D; else this.missions.push(D); }
  }
  /** peut-on la commencer ? (missions déjà faites, heure, personnage) */
  dispo(d) {
    const S = this.save; if (d.une !== false && (d.une || d.genre === 'histoire') && S.done[d.id]) return false; if (typeof d.apres === 'function' ? !d.apres(S) : d.apres && !d.apres.every((k) => S.done[k])) return false;
    if (d.personnage && this.jeu?.personnages && this.jeu.personnages.courant?.cle !== d.personnage) return false; return !d.cachee || (typeof d.cachee === 'function' ? !d.cachee(S) : false);
  }
  /** à la bonne heure ? heure: [20, 6] = de 20 h à 6 h */
  ouverte(d) { if (!d.heure || !this.jeu) return true; const [a, b] = d.heure, h = this.jeu.heure; return a < b ? h >= a && h < b : h >= a || h < b; }
  /** missions proposées en ce moment (liste relue toutes les secondes) */
  get visibles() { const t = this.jeu?.temps ?? 0; if (!this.lv || Math.abs(t - this.tv) > 1 || this.nv !== this.missions.length) { this.lv = this.missions.filter((d) => this.dispo(d)); this.tv = t; this.nv = this.missions.length; } return this.lv; }
  lance(id, arg, reprise = null) {
    if (id === 'course' && arg) id = 'course:' + arg; const d = this.missions.find((q) => q.id === id); if (!d) return false; if (this.m) this.termine(null); this.offre = null; this.ui.offre?.(null); if (d.genre !== 'police' && this.police.etoiles && !reprise) { this.ui.toast('Sème d’abord la police.'); return false; } if (!reprise && !this.ouverte(d)) { this.ui.toast(`Reviens entre ${d.heure[0]} h et ${d.heure[1]} h.`); return false; }
    this.repere = null; this.m = new Recit(this, d, arg, reprise); this.m.t = 0; this.ui.mission(this.m); if (!reprise) { this.ui.titreMission(d.titre, GENS[d.de]?.nom || ''); this.son?.('mission'); } this.jeu?.bus.emet('mission', { id: d.id, etat: reprise ? 'reprise' : 'debut' }); this.pas0(); return true;
  }
  pas0() { const r = this.m.pas(0, {}); if (r) this.termine(r); }
  termine(r) {
    const m = this.m; if (!m) return; if (r?.recommence) { this.m = null; m.range(false); this.lance(m.def.id, m.arg0, { journal: [], point: null }); return; }
    this.m = null; m.range(!!r?.ok); this.but(null); this.ui3d?.passager(null); this.fige(0); this.tOffre = 55; if (m.fuite && (!r || !r.ok)) { this.police.calme(); } this.ui.mission(null); this.jeu?.bus.emet('mission', { id: m.def.id, etat: !r ? 'abandon' : r.ok ? 'reussite' : 'echec', gain: r?.gain || 0 }); if (!r) return; const s = this.save;
    if (r.ok) { const g = r.gain || 0; s.money += g; s.runs++; s.done[m.type] = (s.done[m.type] || 0) + 1; if (m.def.id !== m.type) s.done[m.def.id] = (s.done[m.def.id] || 0) + 1; this.ecrit(); if (g) { this.ui.argent(s.money, g); this.jeu?.bus.emet('argent', { delta: g, total: s.money, raison: m.def.titre }); } if (r.banniere !== false) { this.ui.banniere('Mission réussie', r.texte || m.def.titre, g); this.son?.('reussite'); } return; }
    this.dernier = m.def.id; this.ui.banniere('Mission échouée', r.texte, null); this.son?.('echec'); if (r.definitif || !(m.dernierPoint || ['histoire', 'annexe'].includes(m.def.genre))) return; const p = m.dernierPoint, id = m.def.id; this.relance = { id, arg: m.arg0, p, t: 3.2 };
  }
  /** propose de reprendre après un échec, une fois le joueur de nouveau debout */
  proposeReprise(dt) {
    const R = this.relance; if (!R || this.J.entite?.mort || this.jeu?.figeUi) return; if ((R.t -= dt) > 0) return; this.relance = null;
    Promise.resolve(this.ui.echec?.({ texte: 'Mission échouée', point: !!R.p })).then((c) => { if (c === 'point' && R.p) this.lance(R.id, R.arg, { journal: R.p.journal, point: R.p }); else if (c === 'debut') this.lance(R.id, R.arg, { journal: [], point: null }); });
  }
  abandonne() { if (this.m) { this.termine(null); this.ui.toast('Mission abandonnée.'); } }
  /** petit gain affiché au milieu (prime, trouvaille) */
  gagne(v, label) { this.save.money += v; this.jeu?.bus.emet('argent', { delta: v, total: this.save.money, raison: label }); this.ecrit(); this.ui.argent(this.save.money, v); this.ui.prime(label, v); this.son?.('piece'); }
  /** argent gagné ou dépensé par une autre équipe ; faux s'il en manque */
  paie(delta, raison = '') { const S = this.save; if (delta < 0 && S.money + delta < 0) return false; S.money += delta; this.ecrit(); this.ui.argent(S.money, delta); this.jeu?.bus.emet('argent', { delta, total: S.money, raison }); this.son?.('piece'); return true; }
  fige(s) { this.J.fige?.(s); }

  // ---------- garage
  coutReparation() { return Math.ceil((100 - this.hp) * 0.8); }
  repare() { const k = this.coutReparation(); if (k <= 0 || this.save.money < k) return false; this.save.money -= k; this.hp = 100; this.ecrit(); this.ui.argent(this.save.money, -k); this.son?.('piece'); return true; }
  achete(nom) { const s = this.save, c = FICHES[nom]; if (!c) return false; if (!s.cars.includes(nom)) { if (s.money < c.prix) return false; s.money -= c.prix; s.cars.push(nom); this.son?.('reussite'); this.ui.argent(s.money, -c.prix); } s.car = nom; this.monte.maVoiture?.(); this.hp = 100; this.ecrit(); return true; }
  peins(hex) { this.save.color = hex; this.monte.couleur?.(hex); this.ecrit(); }

  // ---------- véhicules de mission
  depose(modele, couleur, p) { const v = this.monte.depose?.(modele, couleur, p) || { x: p.x, z: p.z }; v.mission = true; return v; }
  dans(v) { return !this.J.pied && this.J.auto === v; }
  existe(v) { return this.monte.existe ? this.monte.existe(v) || this.dans(v) : true; }
  rends(v) { this.monte.rends?.(v); }

  /** note une photo de mission : sujet dans le cadre, taille, dégagé */
  juge(ph, mo) {
    const [, nom, x, z, h] = mo, y = this.W.solAt(x, z), P = ph.projette, bas = P(x, y + h * 0.08, z), haut = P(x, y + h * 0.92, z), c = P(x, y + h * 0.5, z), d = Math.hypot(ph.x - x, ph.z - z); if (!c || c.z > 1 || !bas || !haut || Math.abs(c.x) > 1 || Math.abs(c.y) > 1) return { ok: false, texte: `On ne voit pas ${nom} sur la photo.` };
    const taille = Math.abs(haut.y - bas.y) / 2, coupe = haut.y > 1.02 || bas.y < -1.1; if (taille < 0.1) return { ok: false, texte: 'Trop loin : approche-toi ou allonge la focale.' }; if (coupe && taille > 1.15) return { ok: false, texte: 'Trop près : le sujet sort du cadre.' }; const l = this.W.murs.rayon(ph.x, ph.z, x, z); if (l < 1 && l * d < d - 70 && h < 30) return { ok: false, texte: 'Un immeuble cache le sujet.' };
    const tiers = Math.min(Math.abs(c.x), Math.abs(Math.abs(c.x) - 0.33)), note = Math.round(borne(100 - tiers * 120 - Math.abs(taille - 0.6) * 60 + (ph.doree ? 8 : 0) - (coupe ? 15 : 0), 35, 100)); return { ok: true, note, texte: note > 85 ? 'Superbe. Celle-là, je la mets en couverture.' : note > 65 ? 'Très bien, elle est prise.' : 'Un peu de travers, mais ça passe.' };
  }

  // ---------- à chaque image ; ev = { impact, eau, arrete, photo, voiture }
  maj(dt, ev) {
    const J = this.J, S = this.save, sp = J.v; this.stats.temps += dt; if (J.pied) this.stats.pied += (sp * dt) / 1000; else this.stats.km += (sp * dt) / 1000;
    if (!J.pied) {
      // état de la voiture
      this.repos -= dt; if (ev.impact > 4.5 && this.repos <= 0) { if (!J.auto?.casse) this.hp -= (ev.impact - 4) * 2.1 * (J.casse || 1); /* sinon la tôle a déjà encaissé */ this.repos = 0.35; this.stats.chocs++; } if (ev.eau) this.hp -= 20;
      if (this.hp <= 0) { const f = Math.min(S.money, 60); S.money -= f; this.ecrit(); this.ui.argent(S.money, -f); this.hp = 70; this.monte.remorque?.(); if (this.m && !J.auto?.mission) this.termine({ ok: false, texte: 'Voiture hors d’usage' }); else this.ui.banniere('Panne', `Dépannage : ${f} €`, null); this.ui.toast('La dépanneuse a remis la voiture en état. Passe au garage pour une vraie réparation.'); return; }
      J.puissance?.(this.hp < 22 ? 0.6 : this.hp < 40 ? 0.85 : 1);
      // primes : dérapage, frôlement
      this.repStyle -= dt; if (J.glisse > 0.35 && sp > 9 && !this.police.vu) this.tDer += dt; else if (J.glisse < 0.2 || sp < 6) { if (this.tDer > 1.2 && this.repStyle <= 0) { this.gagne(arrondi5(this.tDer * 8), 'Dérapage'); this.repStyle = 1; J.regagne?.(0.25); } this.tDer = 0; } if (ev.impact > 3) this.tDer = 0;
      if (sp > 14 && this.circulation) for (const c of this.circulation.cars) { const d = Math.hypot(c.x - J.x, c.z - J.z), st = this.pres.get(c); if (d < 3.4 + (c.L - 4) / 2 && !c.choc) { if (!st) this.pres.set(c, 1); } else if (st && d > 8) { this.pres.delete(c); if (!c.choc && this.repStyle <= 0) { this.gagne(10, 'Frôlement'); this.repStyle = 0.9; J.regagne?.(0.12); } } if (c.choc) this.pres.delete(c); } else if (this.pres.size) this.pres.clear();
    }
    // lieux et garages
    this.tLieu -= dt; if (this.tLieu <= 0) {
      this.tLieu = 0.4; for (const d of this.dests) { if (S.found.includes(d.name) || S.found.includes(d.name.replace(/’/g, "'")) || Math.min(Math.hypot(d.x - J.x, d.z - J.z), Math.hypot(d.lx - J.x, d.lz - J.z)) > 32) continue; S.found.push(d.name); const tout = S.found.length >= this.dests.length, g = tout ? 500 : 25; S.money += g; this.ecrit(); this.ui.argent(S.money, g); this.ui.lieu(d.name, S.found.length, this.dests.length, g, tout); this.son?.('lieu'); break; }
      if (!J.pied) { let g0 = null; for (const g of this.garages) if (Math.hypot(g.x - J.x, g.z - J.z) < 9) g0 = g; if (!g0) this.garageVu = null; else if (g0 !== this.garageVu && sp < 1.2 && !this.police.etoiles && !(this.m && this.cible)) { this.garageVu = g0; this.ui.garage(g0); } }
    }
    this.suitRoute(dt);
    // missions
    this.proposeReprise(dt); if (this.m) { if (ev.arrete) { this.termine({ ok: false, texte: 'Arrêté par la police' }); return; } const r = this.m.pas(dt, ev); if (r) this.termine(r); return; }
    if (this.offre) { this.offre.t -= dt; if (this.offre.t <= 0) { this.offre = null; this.ui.offre?.(null); this.tOffre = 80; } } else { this.tOffre -= dt; if (this.tOffre <= 0 && !this.police.etoiles && !this.muet) { const l = this.missions.filter((d) => !d.circuit && !['histoire', 'annexe', 'police'].includes(d.genre) && d.id !== this.dernier && this.dispo(d)), d = Math.random() < 0.5 ? l.find((q) => q.id === (Math.random() < 0.55 ? 'taxi' : 'livraison')) || l[0] : auHasard(l); if (!d) { this.tOffre = 60; return; } this.offre = { d, t: 16 }; this.ui.offre?.(d, [GENS[d.de]?.nom || '', GENS[d.de]?.couleur]); this.son?.('sms'); } }
  }
  accepte() { if (!this.offre) return false; const d = this.offre.d; this.offre = null; this.ui.offre?.(null); return this.lance(d.id); }
}
