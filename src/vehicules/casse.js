// Casse d'un véhicule : pneus, vitres une à une, panneaux qui battent puis s'arrachent, tôle froissée, moteur, réservoir, feu, carcasse. Aucune image ici : tourne aussi sous Node.
// Le même objet sert à la flotte et à la voiture du joueur ; il passe de l'une à l'autre quand on change de véhicule (casse.lie).
// Repère du véhicule : x à gauche, y en haut, z devant, sol y = 0. Force 0 à 1 (1 ≈ choc à 90 km/h).
import { FIXE, PIECES, VITRES, TREILLIS, NOEUDS, MAX_IMPACTS, texelPiece, glisse } from './trame.js';
const [NX, NY, NZ] = TREILLIS, borne = (x, a, b) => (x < a ? a : x > b ? b : x), lisse = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** nom d'une partie visée -> numéro de vitre */
export const numVitre = (n) => VITRES.indexOf(n.replace(/^vitre_/, ''));
const TREMPEES = new Set(['lunette', 'avg', 'avd', 'arg', 'ard', 'cg', 'cd']); // verre trempé : tombe en miettes ; le pare-brise, feuilleté, s'étoile longtemps
export class Casse {
  constructor(fiche, modele = '') {
    this.f = fiche; this.modele = modele; const n = Math.max(4, fiche.roues?.length || 4); this.pneus = new Float32Array(n); this.butPneus = new Float32Array(n); this.rouesParties = null; this.pieces = {}; for (const k of Object.keys(fiche.pieces || {})) if (k !== 'volant' && !k.startsWith('mobile')) this.pieces[k] = { tenue: 1, angle: 0, w: 0, libre: false, partie: false, but: 0 };
    this.vitres = new Map(); this.brisees = 0; this.etoilees = 0; this.feux = 0; this.impacts = []; this.T = null; this.moteur = 100; this.reservoir = 100; this.caisse = 100; this.feu = 0; this.tFeu = 0; this.fuite = 0; this.brule = 0; this.explose = false; this.rayures = 0; this.file = []; this.vx = this.vz = 0; this.quand = null; this.sale = true; this.t = 0;
    const p = fiche.piecesZ || {}, L = fiche.longueur, h = fiche.hauteur, l = fiche.largeur; // centre approché de chaque panneau
    this.centres = { capot: [0, h * .60, L * .33], coffre: [0, h * .60, -L * .42], pc_av: [0, h * .34, L * .48], pc_ar: [0, h * .34, -L * .48], retro_g: [l * .55, h * .68, L * .17], retro_d: [-l * .55, h * .68, L * .17], ...p }; for (const k of Object.keys(this.pieces)) if (k.startsWith('battant')) this.centres[k] = [Math.sign(fiche.pieces[k].pivot[0]) * l * .25, h * .5, -L * .49]; else if (k.startsWith('porte')) { const a = fiche.pieces[k]; this.centres[k] = [Math.sign(a.pivot[0]) * l * .47, h * .42, a.pivot[2] - .5]; }
    const roues = fiche.roues || [], z = roues.map((r) => r[2]), zav = Math.max(...z, 1), zar = Math.min(...z, -1); this.zav = zav; this.zar = zar; this.arriere = !!fiche.moteurArriere; // boîtes du moteur et du réservoir
    this.boites = { moteur: this.arriere ? [-.45, .25, zar - .35, .45, .85, zar + .45] : [-.45, .22, zav - .35, .45, Math.min(.85, h * .58), Math.min(zav + .55, L / 2 - .25)], reservoir: this.arriere ? [-.4, .2, zar + .45, .4, .6, zar + .9] : [-.5, .18, zar - .10, .5, .46, zar + .55], ...(fiche.boites || {}) }; this.sansMoteur = !!fiche.pedalier || !!fiche.ballon || /^(barque|aviron|trottinette)/.test(fiche.nom || modele); if (this.sansMoteur) this.boites = { moteur: [0, -9, 0, 0, -9, 0] }; this.couche = 0; // vélos, barques : rien qui brûle ; couche : deux-roues à terre, -1 | 1
  }
  get mort() { return this.explose || this.moteur <= 0; }
  /** 0 neuf … 1 détruit */
  get degats() { return this.explose ? 1 : borne(1 - Math.min(this.caisse, this.moteur) / 100, 0, 1); }
  get fumee() { return this.explose ? Math.max(0, .6 - this.tFeu * .02) : this.moteur < 55 ? borne((55 - this.moteur) / 55, 0, 1) : 0; }
  // ---------- lien avec le dessin
  lie(porteur, reg) { this.p = porteur; this.reg = reg; this.sale = true; this.saleT = true; this.ecrit(); return this; }
  delie() { this.p = null; this.reg = null; }
  ecrit() {
    const r = this.reg, l = this.p?.l; if (!r || l === undefined || l < 0) return; this.sale = false; const T = FIXE, f = this.f; r.met(l, T.ETAT, this.brule, this.brisees, this.etoilees, this.p.teinteVitres || 0); r.met(l, T.CASSE, this.feux, this.impacts.length, this.rayures, f.deuxRoues ? 1 : 0); r.met(l, T.GABARIT, f.largeur, f.hauteur, f.longueur, this.T ? 1 : 0); this.impacts.forEach((q, i) => r.met(l, T.IMPACT + i, q[0], q[1], q[2], q[3]));
    for (const [k, q] of Object.entries(this.pieces)) { const i = PIECES.indexOf(k), a = f.pieces[k]; const t = texelPiece(i); r.met(l, t, a.pivot[0], a.pivot[1], a.pivot[2], q.angle); r.met(l, t + 1, a.axe[0], a.axe[1], a.axe[2], q.partie ? 0 : glisse(f, k)); }
    if (this.rouesParties) this.rouesParties.forEach((x, i) => { if (x && f.roues[i]) r.met(l, T.ROUE + i, f.roues[i][0], f.roues[i][1], f.roues[i][2], 0); }); if (this.saleT) { this.saleT = false; r.treillis(l, this.T); }
  }
  dit(type, o = {}) { const e = { type, ...o }; this.file.push(e); this.quand?.(e); return e; }
  // ---------- ouvertures commandées (portes, capot, coffre) : 0 fermé … 1 ouvert
  ouvre(piece, k = 1) { const q = this.pieces[piece]; if (q && !q.partie) { q.but = k; q.actif = true; } }
  // ---------- pneus
  creve(i, brut = false) { if (i < 0 || i >= this.butPneus.length || this.butPneus[i] >= 1) return false; this.butPneus[i] = 1; if (brut) this.pneus[i] = 1; const r = this.f.roues?.[i] || [0, 0, 0]; this.dit('pneu', { roue: i, x: r[0], y: .1, z: r[2] }); return true; }
  arracheRoue(i, dir = null) { this.rouesParties ||= []; if (this.rouesParties[i]) return false; this.rouesParties[i] = true; this.butPneus[i] = this.pneus[i] = 1; this.sale = true; const r = this.f.roues[i]; this.dit('roue', { roue: i, x: r[0], y: r[1], z: r[2], dir }); return true; }
  // ---------- vitres : 0 entière, 1 étoilée, 2 brisée
  vitre(nom, niveau, p = null) { const i = numVitre(nom); if (i < 1) return false; const e = this.vitres.get(i) || 0; if (niveau <= e) return false; this.vitres.set(i, niveau); const b = 2 ** i; if (niveau >= 1 && !(Math.floor(this.etoilees / b) % 2)) this.etoilees += b; if (niveau >= 2) { if (!(Math.floor(this.brisees / b) % 2)) this.brisees += b; this.dit('vitre', { vitre: VITRES[i], p }); } this.sale = true; return true; }
  touteVitre(k = 2) { for (const n of ['pare_brise', 'lunette', 'avg', 'avd', 'arg', 'ard', 'cg', 'cd', 'opt_avg', 'opt_avd', 'opt_arg', 'opt_ard', 'toit', 'v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8', 'v9', 'v10', 'v11']) this.vitre(n, k); }
  phare(i) { const b = 1 << i; if (this.feux & b) return false; this.feux |= b; this.sale = true; this.dit('phare', { i }); return true; }
  // ---------- balles
  /** partie : nom rendu par parties() ; p : point local ; degats : ceux de l'arme (pistolet ≈ 25). Rend le nom de ce qui a cédé, s'il y a lieu. */
  balle(partie, p, degats = 25, calibre = 1) {
    if (!partie) return null; let m; const lourd = degats > 70;
    if ((m = /^pneu(\d)/.exec(partie))) return this.creve(+m[1]) ? 'pneu' : null;
    if (partie.startsWith('vitre_')) { const n = partie.slice(6), i = numVitre(n), c = ((this.coups ||= {})[i] = (this.coups[i] || 0) + (lourd ? 4 : 1)); this.marque(p, .006 * calibre); const lim = TREMPEES.has(n) ? 2 : n.startsWith('opt') ? 1 : 9; if (n.startsWith('opt')) this.phare(numVitre(n) - 9); if (c >= lim) { this.vitre(n, 2, p); return 'vitre'; } this.vitre(n, 1, p); return null; }
    if (this.sansMoteur && (partie === 'moteur' || partie === 'reservoir')) return null;
    if (partie === 'moteur') { this.moteur = Math.max(0, this.moteur - degats * .55); if (this.moteur <= 0 && !this.feu) this.enflamme(); return this.moteur <= 0 ? 'moteur' : null; }
    if (partie === 'reservoir') { this.reservoir = Math.max(0, this.reservoir - degats * .8); this.fuite = Math.max(this.fuite, 1 - this.reservoir / 100); if (this.reservoir <= 0) this.enflamme(true); return this.reservoir <= 0 ? 'reservoir' : null; }
    if (partie === 'phare_g' || partie === 'phare_d' || partie === 'feu_g' || partie === 'feu_d') { this.phare(['phare_g', 'phare_d', 'feu_g', 'feu_d'].indexOf(partie)); return 'phare'; }
    if (partie.startsWith('retro')) { this.tire(partie, .7, p); return 'retro'; } this.marque(p, .0075 * calibre); this.caisse = Math.max(0, this.caisse - degats * .06); const q = this.pieces[partie]; if (q) this.tire(partie, lourd ? .35 : .05, p); return null;
  }
  /** ramène un point de choc sur la tôle la plus proche (coque de tir du modèle) */
  accroche(p) { const c = this.p?.mod?.coque; if (!c) return p; const { T, N } = c; let m = 1e9, b = null; for (let i = 0; i < N.length; i++) { if (N[i][0] === 'v') continue; const k = i * 9; for (let u = 0; u < 3; u++) { const x = T[k] + (T[k + 3] * (u === 1) + T[k + 6] * (u === 2)) * .8 + (T[k + 3] + T[k + 6]) * .1, y = T[k + 1] + (T[k + 4] * (u === 1) + T[k + 7] * (u === 2)) * .8 + (T[k + 4] + T[k + 7]) * .1, z = T[k + 2] + (T[k + 5] * (u === 1) + T[k + 8] * (u === 2)) * .8 + (T[k + 5] + T[k + 8]) * .1, d = (x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2; if (d < m) { m = d; b = { x, y, z }; } } } return b && m < .6 ? b : p; }
  /** zone de frottement autour d'un point touché (m) : éraflures, apprêt, métal nu. Au plus six ; un choc voisin élargit celle qui existe. */
  erafle(p, r) {
    if (!p || r < .04) return; r = Math.min(r, .60); p = this.accroche(p); const L = this.impacts, z = L.filter((q) => q[3] < 0), v = z.find((q) => Math.hypot(q[0] - p.x, q[1] - p.y, q[2] - p.z) < Math.max(.22, -q[3] * .7)); this.sale = true;
    if (v) { v[3] = -Math.min(.60, Math.max(-v[3], r) + r * .12); return; } const a = [p.x, p.y, p.z, -r]; if (z.length >= 6) { let k = 0; z.forEach((q, i) => { if (q[3] > z[k][3]) k = i; }); L[L.indexOf(z[k])] = a; } else if (L.length < MAX_IMPACTS) L.push(a); else L[L.findIndex((q) => q[3] > 0)] = a;
  }
  marque(p, r) { if (!p) return; const a = [p.x, p.y, p.z, r]; if (this.impacts.length < MAX_IMPACTS) this.impacts.push(a); else { let k = this.tourI || 0; do k = (k + 1) % MAX_IMPACTS; while (this.impacts[k][3] < 0); this.impacts[this.tourI = k] = a; } this.sale = true; }
  // ---------- panneaux
  /** affaiblit la fixation d'un panneau : il bat, pend, puis s'arrache */
  tire(k, force, p = null, elan = null) {
    const q = this.pieces[k]; if (!q || q.partie) return; q.tenue -= force; if (q.tenue < .62 && !q.libre) { q.libre = true; q.w = (this.f.pieces[k].angle > 0 ? 1 : -1) * (1 + force * 4); this.dit('bat', { piece: k }); } if (q.tenue <= 0) this.arrache(k, elan); this.sale = true;
  }
  arrache(k, elan = null) { const q = this.pieces[k]; if (!q || q.partie) return false; q.partie = true; q.libre = false; this.sale = true; const c = this.centres[k] || [0, .6, 0]; this.dit('arrache', { piece: k, x: c[0], y: c[1], z: c[2], angle: q.angle, elan }); for (const v of { porte_avg: ['avg'], porte_avd: ['avd'], porte_arg: ['arg'], porte_ard: ['ard'], coffre: ['lunette'] }[k] || []) this.vitres.set(numVitre(v), 2); return true; }
  // ---------- chocs
  /** p : point touché, d : sens dans lequel la tôle est poussée (repère du véhicule), force 0..1 */
  choc(p, d, force) {
    if (force < .02) return; const f = this.f, L = f.longueur, l = f.largeur, h = f.hauteur, n = Math.hypot(d.x, d.y, d.z) || 1, dx = d.x / n, dy = d.y / n, dz = d.z / n, k = borne(force, 0, 1.4), souple = f.solidite ? 1 / f.solidite : 1;
    if (k > .05) {
      const T = (this.T ||= new Float32Array(NOEUDS * 3)), prof = (.03 + .46 * k) * souple, R = .55 + .95 * k; this.saleT = true;
      for (let c = 0; c < NZ; c++) for (let b = 0; b < NY; b++) for (let a = 0; a < NX; a++) {
        const x = (a / (NX - 1) - .5) * l, y = (b / (NY - 1)) * h, z = (c / (NZ - 1) - .5) * L, e = Math.hypot((x - p.x) * .85, (y - p.y) * .75, z - p.z) / R; if (e >= 1) continue; const i = (a + b * NX + c * NX * NY) * 3, w = (1 - e * e) ** 2, cabine = 1 - .62 * lisse(L * .30, L * .12, Math.abs(z + L * .04)), j = Math.sin(a * 12.9 + b * 78.2 + c * 37.7 + this.t) * .5, q = prof * w * cabine * (1 + j * .45);
        T[i] += dx * q + (x > 0 ? 1 : -1) * Math.abs(dz) * q * .10; T[i + 1] += dy * q + Math.abs(dz) * q * (.16 * (b === 1 ? 1 : .2) + j * .25); T[i + 2] += dz * q; const m = Math.hypot(T[i], T[i + 1], T[i + 2]), max = (.62 - .30 * (1 - cabine)) * souple; if (m > max) { T[i] *= max / m; T[i + 1] *= max / m; T[i + 2] *= max / m; }
      } this.etale(T, l, L);
    }
    // panneaux proches
    for (const [nom, q] of Object.entries(this.pieces)) { if (q.partie) continue; const c = this.centres[nom]; if (!c) continue; const e = Math.hypot((c[0] - p.x) * (/capot|coffre|pc_/.test(nom) ? .45 : 1), (c[1] - p.y) * .6, c[2] - p.z), w = 1 - lisse(.35, 1.45, e); if (w > .05) this.tire(nom, w * k * (/^pc_/.test(nom) ? 1.05 : /^retro/.test(nom) ? 1.8 : .72), p, { x: dx * k * 6, y: 1.5 + k * 3, z: dz * k * 6 }); }
    // vitres et optiques
    for (const [nom, c] of Object.entries(this.lieuxVitres())) { const e = Math.hypot(c[0] - p.x, c[1] - p.y, c[2] - p.z), w = k * (1 - lisse(.4, 2.1, e)); if (nom.startsWith('opt')) { if (e < .62 && k > .12) { this.vitre(nom, 2); this.phare(numVitre(nom) - 9); } } else if (TREMPEES.has(nom)) { if (w > .30) this.vitre(nom, 2); } else if (w > .62) this.vitre(nom, 2); else if (w > .20) this.vitre(nom, 1); }
    // roues, mécanique
    (f.roues || []).forEach((r, i) => { const e = Math.hypot(r[0] - p.x, r[2] - p.z); if (e < .75 && k > .55) { this.creve(i); if (k > 1.0 && e < .5) this.arracheRoue(i, { x: dx, z: dz }); } }); const B = this.boites.moteur, pm = 1 - lisse(.2, 1.3, Math.abs(p.z - (B[2] + B[5]) / 2)); if (f.deuxRoues && k > .16) this.couche = Math.abs(dx) > .15 ? Math.sign(dx) : p.x > 0 ? -1 : 1; if (!this.sansMoteur) this.moteur = Math.max(0, this.moteur - k * k * 62 * pm * souple); this.caisse = Math.max(0, this.caisse - k * 36 * souple); if (k > .04) this.erafle(p, .07 + .42 * k); if (this.moteur <= 0 && !this.feu && Math.random() < .35) this.enflamme(); this.sale = true;
  }
  /** une tôle s'écrase, elle ne se replie pas à travers elle-même : l'écrasement se transmet vers la cabine, et deux nœuds voisins ne se rapprochent jamais de plus de la moitié de leur écart */
  etale(T, l, L) {
    const passe = (n, pas, i0, k, lim) => { for (const [de, a, s] of [[n - 1, n >> 1, -1], [0, (n - 1) >> 1, 1]]) { for (let c = de; c !== a; c += s) { const i = (i0 + c * pas) * 3 + k, j = i + s * pas * 3, e = (T[i] - T[j]) * s; if (e > lim) T[j] += .6 * (e - lim) * s; } for (let c = a; c !== de; c -= s) { const j = (i0 + c * pas) * 3 + k, i = j - s * pas * 3, e = (T[i] - T[j]) * s; if (e > lim) T[i] = T[j] + lim * s; } } };
    for (let b = 0; b < NY; b++) for (let a = 0; a < NX; a++) passe(NZ, NX * NY, a + b * NX, 2, .52 * L / (NZ - 1)); for (let c = 0; c < NZ; c++) for (let b = 0; b < NY; b++) passe(NX, 1, b * NX + c * NX * NY, 0, .50 * l / (NX - 1));
  }
  lieuxVitres() { if (this._lv) return this._lv; const f = this.f, L = f.longueur, l = f.largeur, h = f.hauteur, y = h * .80; return (this._lv = f.lieuxVitres || { pare_brise: [0, y, L * .16], lunette: [0, y, -L * .40], avg: [l * .42, y, L * .06], avd: [-l * .42, y, L * .06], arg: [l * .42, y, -L * .15], ard: [-l * .42, y, -L * .15], cg: [l * .42, y, -L * .29], cd: [-l * .42, y, -L * .29], opt_avg: [l * .36, h * .48, L * .46], opt_avd: [-l * .36, h * .48, L * .46], opt_arg: [l * .38, h * .60, -L * .47], opt_ard: [-l * .38, h * .60, -L * .47] }); }
  /** frottement contre un mur : éraflures au point p (repère du véhicule), sinon rayures légères sur les flancs */
  frotte(k, p = null) { if (p) this.erafle(p, .10 + k); else this.rayures = Math.min(1, this.rayures + k); this.caisse = Math.max(0, this.caisse - k * 6); this.sale = true; }
  // ---------- feu et explosion
  enflamme(vite = false) { if (this.feu || this.explose || this.sansMoteur) return; this.feu = .15; this.tFeu = vite ? 6 : 0; this.dit('feu', { x: 0, y: this.boites.moteur[4], z: (this.boites.moteur[2] + this.boites.moteur[5]) / 2 }); }
  eteint() { this.feu = 0; }
  /** explosion proche : p local, force 0..1 */
  souffle(p, force) { const n = Math.hypot(p.x, p.y, p.z) || 1; this.choc({ x: borne(p.x, -this.f.largeur / 2, this.f.largeur / 2), y: borne(p.y, 0, this.f.hauteur), z: borne(p.z, -this.f.longueur / 2, this.f.longueur / 2) }, { x: -p.x / n, y: .2, z: -p.z / n }, force); if (force > .25) this.touteVitre(2); if (force > .8) this.detruit(); else if (force > .5) { this.moteur = Math.min(this.moteur, 25); this.enflamme(true); } }
  detruit() {
    if (this.explose) return; if (this.f.deuxRoues) this.couche ||= 1; this.explose = true; this.feu = this.sansMoteur ? 0 : 1; this.tFeu = 0; this.moteur = this.reservoir = this.caisse = 0; this.touteVitre(2); this.feux = 15; const T = (this.T ||= new Float32Array(NOEUDS * 3)); this.saleT = true;
    for (let c = 0; c < NZ; c++) for (let b = 0; b < NY; b++) for (let a = 0; a < NX; a++) { const i = (a + b * NX + c * NX * NY) * 3, j = (k) => Math.sin(a * 12.9 * k + b * 78.2 + c * 37.7 * k) * .5; T[i] += (a / (NX - 1) - .5) * .12 + j(1) * .07; T[i + 1] += (b === 2 ? -.10 : b === 1 ? .03 : 0) + j(1.7) * .09; T[i + 2] += (c / (NZ - 1) - .5) * .06 + j(2.3) * .06; }
    for (const k of ['capot', 'coffre', 'porte_avg', 'porte_avd', 'pc_av', 'pc_ar', 'retro_g', 'retro_d']) if (this.pieces[k] && (k === 'capot' || Math.random() < .6)) this.arrache(k, { x: (Math.random() - .5) * 9, y: 5 + Math.random() * 7, z: (Math.random() - .5) * 9 }); else if (this.pieces[k]) this.tire(k, .5); for (let i = 0; i < this.butPneus.length; i++) this.butPneus[i] = 1; this.sale = true; if (!this.sansMoteur) this.dit('explosion', { x: 0, y: .6, z: 0 });
  }
  /** une fois par image pour les véhicules abîmés ; v = { x, z, cap } déjà posés */
  maj(dt, v) {
    this.t += dt; if (dt <= 0) return; let vf = 0, av = 0, lat = 0; if (v && this.px !== undefined) { const s = Math.sin(v.cap), c = Math.cos(v.cap), vx = (v.x - this.px) / dt, vz = (v.z - this.pz) / dt; if (Math.hypot(vx, vz) < 90) { vf = vx * s + vz * c; av = borne((vf - (this.vfA || 0)) / dt, -25, 25); lat = borne(vf * (v.cap - this.capA) / dt, -14, 14); this.vfA = vf; } } if (v) { this.px = v.x; this.pz = v.z; this.capA = v.cap; }
    for (let i = 0; i < this.pneus.length; i++) if (this.pneus[i] < this.butPneus[i]) this.pneus[i] = Math.min(1, this.pneus[i] + dt * 1.6);
    for (const [k, q] of Object.entries(this.pieces)) { // battement : ressort d'air, à-coups, butées
      if (q.partie || (!q.libre && !q.actif)) continue; const m = this.f.pieces[k].angle, sg = Math.sign(m), lim = Math.abs(m); let a = q.angle * sg, w = q.w * sg;
      if (q.actif && !q.libre) { const b = q.but * lim, e = b - a; w += (e * 60 - w * 13) * dt; a += w * dt; if (Math.abs(e) < .004 && Math.abs(w) < .03) { a = b; w = 0; if (!q.but) q.actif = false; } }
      else { let f = -w * 1.6; if (k.startsWith('battant')) f += av * .7 * Math.sin(a) + 1.2 * Math.cos(a) + lat * (k.endsWith('g') ? 1 : -1) * .8; else if (k.startsWith('porte')) { const g = k.endsWith('g') ? 1 : -1; f += -av * .9 * (1 - a * .4) + lat * g * .8 - vf * Math.abs(vf) * .020 * a; } else if (k === 'capot') { f += -9 * Math.cos(a) * .6 + (vf > 0 ? vf * vf * .016 * (a > .02 ? 1 : .35) : 0) + Math.sin(this.t * 23) * Math.min(3, Math.abs(vf) * .22); } else if (k === 'coffre') f += (a < .5 ? -2.5 : 1.2) - av * .5 + Math.sin(this.t * 17) * Math.min(2.5, Math.abs(vf) * .2); else f += (lim - a) * 38 + Math.sin(this.t * 29) * Math.min(14, Math.abs(vf) * .9);
        w += f * dt; a += w * dt; if (a < 0) { if (w < -2.5) q.tenue -= .012 * -w; a = 0; w *= -.28; } if (a > lim) { if (w > 3) q.tenue -= .03 * w; a = lim; w *= -.3; if (k === 'capot' && vf > 9) { this.vitre('pare_brise', 1); q.tenue -= .25; } } if (q.tenue <= 0) { this.arrache(k, { x: 0, y: 2.5, z: -vf * .25 }); continue; } }
      if (Math.abs(a * sg - q.angle) > 1e-4 || w) this.sale = true; q.angle = a * sg; q.w = w * sg;
    }
    if (this.fuite > .05 && this.feu <= 0 && !this.explose) this.reservoir = Math.max(0, this.reservoir - this.fuite * dt * .8);
    if (this.feu > 0) { this.tFeu += dt; if (!this.explose) { this.feu = Math.min(1, this.feu + dt * .09); this.moteur = Math.max(0, this.moteur - dt * 6); this.brule = Math.min(.45, this.brule + dt * .035); this.sale = true; if (this.tFeu > 11) this.detruit(); } else { this.brule = Math.min(1, this.brule + dt * .8); this.sale = this.sale || this.brule < 1; this.feu = Math.max(0, 1 - Math.max(0, this.tFeu - 14) / 16); } } else if (this.moteur <= 0 && !this.explose && (this.tPanne = (this.tPanne || 0) + dt) > 7 && Math.random() < dt * .12) this.enflamme();
    if (this.sale) this.ecrit();
  }
  repare() { const n = new Casse(this.f, this.modele); for (const k of ['pneus', 'butPneus', 'rouesParties', 'pieces', 'vitres', 'brisees', 'etoilees', 'feux', 'impacts', 'moteur', 'reservoir', 'caisse', 'feu', 'tFeu', 'fuite', 'brule', 'explose', 'rayures', 'couche']) this[k] = n[k]; this.coups = null; this.T = null; this.saleT = true; this.ecrit(); }
  sauve() { return { p: [...this.butPneus], v: [...this.vitres], q: Object.fromEntries(Object.entries(this.pieces).filter(([, q]) => q.partie || q.libre || q.tenue < 1).map(([k, q]) => [k, [q.tenue, q.angle, +q.libre, +q.partie]])), i: this.impacts.map((q) => q.map((x) => Math.round(x * 1e3) / 1e3)), T: this.T && [...this.T].map((x) => Math.round(x * 1e3) / 1e3), m: [this.moteur, this.reservoir, this.caisse, this.rayures, this.feux, this.brule, +this.explose] }; }
  charge(o) { if (!o) return this; this.pneus.set(o.p.slice(0, this.pneus.length)); this.butPneus.set(this.pneus); for (const [i, n] of o.v) this.vitre(VITRES[i], n); for (const [k, a] of Object.entries(o.q)) if (this.pieces[k]) Object.assign(this.pieces[k], { tenue: a[0], angle: a[1], libre: !!a[2], partie: !!a[3] }); this.impacts = o.i; this.T = o.T ? Float32Array.from(o.T) : null; this.saleT = true; [this.moteur, this.reservoir, this.caisse, this.rayures, this.feux, this.brule] = o.m; this.explose = !!o.m[6]; this.file.length = 0; this.ecrit(); return this; }
}
