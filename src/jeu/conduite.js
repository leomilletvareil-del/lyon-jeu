// Physique d'une voiture : deux essieux, transfert de masse, pneus qui saturent, suspension sur le relief réel, chocs glissants.
// Sans affichage : tourne aussi sous Node (voir tools/sims/). Pas fixe conseillé : 1/120 s.
import { borne, lisse, ecartAngle, cumule, pointSur } from './outils.js';

// acc : reprise maximale (m/s²) ; puis : puissance massique (W/kg) ; adh : adhérence ; pont : part du moteur sur l'essieu arrière
export const FICHES = {
  citadine: { label: 'Citadine', prix: 150, masse: 1050, L: 3.95, l: 1.74, emp: 2.45, voie: 1.48, cg: 0.5, acc: 4.9, puis: 66, vmax: 45, adh: 1.3, pont: 0, braq: 0.66, casse: 1.25, frein: 10.5, roue: 0.3, son: 'quatre', desc: 'Courte et vive : idéale dans les petites rues du Vieux Lyon.' },
  berline: { label: 'Berline', prix: 0, masse: 1420, L: 4.55, l: 1.82, emp: 2.72, voie: 1.56, cg: 0.52, acc: 5.5, puis: 88, vmax: 56, adh: 1.26, pont: 0.45, braq: 0.6, casse: 1, frein: 10.5, roue: 0.33, son: 'quatre', desc: 'Équilibrée. Ta voiture de départ.' },
  utilitaire: { label: 'Utilitaire', prix: 320, masse: 1980, L: 4.95, l: 1.95, emp: 3.05, voie: 1.62, cg: 0.72, acc: 4.4, puis: 55, vmax: 41, adh: 1.1, pont: 0, braq: 0.6, casse: 0.55, frein: 9.2, roue: 0.35, son: 'diesel', desc: 'Lent mais très solide. Livraisons payées 25 % de plus.' },
  sportive: { label: 'Sportive', prix: 950, masse: 1340, L: 4.45, l: 1.92, emp: 2.58, voie: 1.64, cg: 0.44, acc: 8.4, puis: 195, vmax: 73, adh: 1.5, pont: 0.85, braq: 0.58, casse: 1.1, frein: 12.5, roue: 0.34, son: 'six', desc: 'Rapide et accrocheuse. Pour les contre-la-montre.' },
};
/** véhicules qu'on ne vend pas au garage mais qu'on peut prendre. deux : deux-roues, qui penche ; base : fiche complétée */
const AUTRES = {
  suv: { base: 'berline', masse: 1760, cg: 0.5, acc: 5.2, puis: 84, vmax: 53, adh: 1.2, casse: 0.8 }, ancienne: { base: 'citadine', masse: 820, acc: 3.7, puis: 40, vmax: 34, adh: 1.12, frein: 8.5, casse: 1.35 }, police: { base: 'berline', masse: 1720, acc: 6.6, puis: 128, vmax: 63, adh: 1.36, casse: 0.7, frein: 11.5 },
  bus: { base: 'utilitaire', masse: 11000, L: 12, l: 2.55, emp: 5.9, voie: 2.1, cg: 0.5, acc: 2.1, puis: 15, vmax: 25, adh: 1.05, pont: 1, braq: 0.72, frein: 7.5, casse: 0.22 }, camion: { base: 'utilitaire', masse: 9500, L: 8, l: 2.45, emp: 4.6, voie: 2, acc: 2.6, puis: 20, vmax: 28, adh: 1.05, pont: 1, braq: 0.65, frein: 7.5, casse: 0.25 },
  scooter: { base: 'citadine', deux: true, masse: 195, L: 1.9, l: 0.75, emp: 1.32, voie: 0.24, cg: 0.55, acc: 3.9, puis: 58, vmax: 27, adh: 1.18, pont: 1, braq: 0.62, frein: 8.2, casse: 1.6, roue: 0.24 }, moto: { base: 'sportive', deux: true, masse: 270, L: 2.1, l: 0.8, emp: 1.44, voie: 0.2, cg: 0.5, acc: 8.8, puis: 250, vmax: 70, adh: 1.36, pont: 1, braq: 0.5, frein: 10.5, casse: 1.4, roue: 0.31 },
  velo: { base: 'citadine', deux: true, masse: 92, L: 1.75, l: 0.6, emp: 1.06, voie: 0.14, cg: 0.55, acc: 2.3, puis: 9.5, vmax: 12.5, adh: 1.05, pont: 1, braq: 0.7, frein: 6, casse: 0, roue: 0.34, son: 'aucun' },
};
const G = 9.81, RAPPORTS = [0, 0.19, 0.33, 0.48, 0.65, 0.83, 1.04];         // part de la vitesse maximale atteinte au régime maxi

/** fiche utilisable pour n'importe quel modèle de la flotte */
export function ficheDe(modele) {
  if (FICHES[modele]) return FICHES[modele];
  const a = AUTRES[modele] || AUTRES[/moto|roadster|trail|cross/.test(modele) ? 'moto' : /scooter|cyclo/.test(modele) ? 'scooter' : /velo|trottinette/.test(modele) ? 'velo' : /camion|benne|pompier|poids|porteur/.test(modele) ? 'camion' : /police|gendarme/.test(modele) ? 'police' : /^(bus|car|trolley)/.test(modele) ? 'bus' : '']; if (a) return { ...FICHES[a.base], ...a, label: modele[0].toUpperCase() + modele.slice(1).replace(/_/g, ' '), prix: null };
  const g = { break: 'berline', compacte: 'citadine', taxi: 'berline', camionnette: 'utilitaire', fourgon: 'utilitaire', ambulance: 'utilitaire', cabriolet: 'sportive', coupe: 'sportive', supercar: 'sportive' }[modele] || (/fourg|util|ambul|van/.test(modele) ? 'utilitaire' : /sport|coupe|cabrio/.test(modele) ? 'sportive' : 'berline');
  return { ...FICHES[g], label: modele[0].toUpperCase() + modele.slice(1), prix: null };
}

export class Voiture {
  constructor(monde, modele = 'berline') {
    this.W = monde; this.x = this.y = this.z = this.cap = 0; this.vx = this.vz = this.vy = this.w = 0; this.vf = this.vl = 0;
    this.volant = 0; this.braquage = 0; this.tang = this.roul = this.vt = this.vr = 0; this.solT = this.solR = 0;
    this.roues = [0, 0, 0, 0]; this.hr = [0, 0, 0, 0]; this.tour = 0; this.contact = 1; this.regime = 0.12; this.rapport = 1; this.coupe = 0;
    this.adherence = 1; this.puissance = 1; this.boost = 1; this.enBoost = false; this.fige = 0; this.coule = 0;
    this.choc = 0; this.chocN = null; this.secousse = 0; this.glisse = 0; this.patine = 0; this.axl = 0; this.ayl = 0; this.pente = 0; this.sur = { x: 0, z: 0, cap: 0 }; this.tSur = 0; this.gaz = 0; this.freine = 0;
    this.pneus = [1, 1, 1, 1];                                   // 1 bon, 0 crevé (avant gauche, avant droite, arrière gauche, arrière droite)
    this.poteaux = null;                                         // renversement d'un poteau léger : (poteau, dx, dz, vitesse)
    this.fiche(modele);
  }
  fiche(modele, f = ficheDe(modele)) { this.modele = modele; this.f = f; this.inertie = f.masse * (f.emp * f.emp * 0.23 + f.L * f.L * 0.03); const roulement = 0.14; this.cx = (f.puis / f.vmax - roulement) / (f.vmax * f.vmax); }
  place(x, z, cap, y) {
    this.x = x; this.z = z; this.cap = cap; this.vx = this.vz = this.vy = this.w = this.vf = this.vl = 0; this.coule = 0; this.tang = this.roul = this.vt = this.vr = 0; this.volant = this.braquage = 0; this.contact = 1;
    this.y = this.W.h(x, z, y); this.hauteurs(); this.yT = this.y; this.sur = { x, z, cap, y: this.y };
  }
  hauteurs() {
    const s = Math.sin(this.cap), c = Math.cos(this.cap), a = this.f.emp / 2, b = this.f.voie / 2, H = this.hr;
    for (let i = 0; i < 4; i++) { const u = i < 2 ? a : -a, v = i % 2 ? -b : b; H[i] = this.W.h(this.x + s * u + c * v, this.z + c * u - s * v, this.y) - (this.pneus[i] ? 0 : 0.07); }   // 0 av. gauche, 1 av. droite, 2 ar. gauche, 3 ar. droite
    return H;
  }
  get vitesse() { return Math.hypot(this.vx, this.vz); }
  get kmh() { return Math.abs(this.vf) * 3.6; }

  /** e = { gaz 0..1, frein 0..1, volant -1..1 (positif à gauche), main, boost } ; renvoie un évènement éventuel : 'eau', 'noye', 'bord' */
  pas(dt, e) {
    const W = this.W, f = this.f; let ev = null;
    if (this.coule > 0) {
      this.coule += dt; const fond = (this.eauY ?? W.YEAU) - 2.6; this.y = Math.max(fond, this.y - dt * (0.5 + this.coule * 2.6)); this.x += this.vx * dt; this.z += this.vz * dt; this.vx *= 1 - 1.6 * dt; this.vz *= 1 - 1.6 * dt; this.tang += (-0.35 - this.tang) * dt * 0.8; this.glisse = 0;
      return this.coule > 2.4 ? 'noye' : null;
    }
    let gaz = e.gaz || 0, frein = e.frein || 0, main = !!e.main, vol = borne(e.volant || 0, -1, 1);
    if (this.fige > 0) { this.fige -= dt; gaz = 0; frein = this.vitesse > 0.4 ? 1 : 0; main = true; vol = 0; }
    let s = Math.sin(this.cap), c = Math.cos(this.cap), vf = this.vx * s + this.vz * c, vg = this.vx * c - this.vz * s;      // avant, gauche
    const v = Math.abs(vf), a = f.emp * f.cg, b = f.emp - a;       // a : du centre de masse à l'essieu avant
    // ---------- commandes
    const mu0 = f.adh * this.adherence, kv = vol === 0 || Math.sign(vol) !== Math.sign(this.volant) ? 7.5 : 4.2;
    this.volant += borne(vol - this.volant, -kv * dt, kv * dt);
    const beta = v > 3 ? Math.atan2(vg, v) : 0;
    const lim = Math.min(f.braq, (f.emp * mu0 * G * 1.12) / Math.max(1, v * v) + 0.085);
    const cible = this.volant * lim + (vf > 3 ? borne(beta * 0.62, -0.42, 0.42) : 0);
    this.braquage += (borne(cible, -f.braq, f.braq) - this.braquage) * Math.min(1, dt * 16);
    const boost = (this.enBoost = !!e.boost && this.boost > 0.02 && gaz > 0.1 && vf > 1);
    this.boost = borne(this.boost + (boost ? -0.3 : 0.05) * dt, 0, 1);
    // marche arrière quand on freine à l'arrêt
    let mot = 0, fr = 0;
    if (gaz > 0) { if (vf < -0.6) fr = gaz; else mot = gaz; }
    if (frein > 0) { if (vf > 0.6) { fr = Math.max(fr, frein); mot = 0; } else if (gaz <= 0) mot = -frein * (vf > -9 ? 0.75 : 0); }
    this.gaz = gaz; this.freine = fr > 0.05 || (main && v > 1) ? Math.max(fr, main ? 0.4 : 0) : 0;
    // ---------- boîte et moteur
    const vmaxi = f.vmax * (boost ? 1.12 : 1), rel = v / f.vmax; let r = this.rapport;
    if (vf < -0.5) r = 1; else if (this.coupe <= 0) { if (r < 6 && rel > RAPPORTS[r] * (0.55 + 0.42 * gaz)) { r++; this.coupe = 0.16; } else if (r > 1 && rel < RAPPORTS[r - 1] * (0.4 + 0.3 * gaz)) { r--; this.coupe = 0.08; } }
    this.rapport = r; this.coupe -= dt;
    const rc = borne(rel / RAPPORTS[r], 0, 1.05), patin = this.patine > 0.2 ? 0.25 : 0;
    const regC = Math.max(0.12 + gaz * (r === 1 ? 0.28 * (1 - rc) : 0.02), rc * 0.95 + patin * gaz);
    this.regime += (borne(regC, 0.1, 1.05) - this.regime) * Math.min(1, dt * (this.coupe > 0 ? 7 : 14));
    const pui = f.puis * this.puissance * (boost ? 1.55 : 1), aMot = Math.min(f.acc * (0.7 + 0.3 * this.puissance) * (boost ? 1.25 : 1), pui / Math.max(1, v)) * (this.coupe > 0 ? 0.35 : 1);
    let Fm = mot * aMot * f.masse; if (mot > 0 && vf > vmaxi) Fm = 0;
    // ---------- charges
    const hcg = f.son === 'diesel' ? 0.75 : 0.52, m = f.masse, dT = borne((m * this.axl * hcg) / f.emp, -m * G * 0.35, m * G * 0.35), con = this.contact;
    const Nf = Math.max(0, (m * G * b) / f.emp - dT) * con, Nr = Math.max(0, (m * G * a) / f.emp + dT) * con;
    // ---------- pneus
    const d = this.braquage, cd = Math.cos(d), sd = Math.sin(d), vgF = vg + this.w * a, vgR = vg - this.w * b;
    const lF = -vf * sd + vgF * cd, uF = Math.abs(vf * cd + vgF * sd), aF = Math.atan2(lF, uF + 0.6), aR = Math.atan2(vgR, v + 0.6);
    const Q = this.pneus, creves = 4 - Q[0] - Q[1] - Q[2] - Q[3];
    const muF = mu0 * (0.5 + 0.25 * (Q[0] + Q[1])), muR = mu0 * (main ? 0.34 : 1.07) * (0.5 + 0.25 * (Q[2] + Q[3])), pneu = (al) => Math.sin(1.42 * Math.atan(9.5 * al));
    let xF = Fm * (1 - f.pont), xR = Fm * f.pont;
    const Fb = fr * f.frein * m * this.adherence * Math.sign(vf) * lisse(0, 0.6, v);
    xF -= Fb * 0.62; xR -= Fb * 0.38; if (main) xR -= Math.sign(vf) * Nr * mu0 * 0.62 * lisse(0, 1, v);
    const cF = muF * Nf, cR = muR * Nr + (main ? Nr * mu0 * 0.3 : 0); this.patine = 0;
    if (Math.abs(xF) > cF * 0.96) { if (mot > 0) this.patine = borne((Math.abs(xF) - cF) / (cF + 1), 0, 1); xF = Math.sign(xF) * cF * 0.92; }
    if (Math.abs(xR) > cR * 0.96) { if (mot > 0) this.patine = Math.max(this.patine, borne((Math.abs(xR) - cR) / (cR + 1), 0, 1)); xR = Math.sign(xR) * cR * 0.9; }
    const rF = Math.sqrt(Math.max(0.06, 1 - (xF / (cF + 1)) ** 2)), rR = Math.sqrt(Math.max(0.1, 1 - (xR / (cR + 1)) ** 2));
    const yF = -muF * Nf * pneu(aF) * rF, yR = -muR * Nr * pneu(aR) * rR;
    // ---------- bilan
    if (creves && con > 0) this.w += (Q[1] - Q[0] + (Q[3] - Q[2]) * 0.5) * borne(vf, -8, 8) * 0.09 * dt;     // tire du côté crevé
    const resist = ((0.14 + creves * 0.55) * Math.sign(vf) * lisse(0, 0.5, v) + this.cx * vf * v + (gaz <= 0 && fr <= 0 && !main ? Math.sign(vf) * 0.75 * lisse(0, 2, v) : 0)) * m * con;
    let ax = (xF * cd - yF * sd + xR - resist) / m, ay = (xF * sd + yF * cd + yR) / m;
    const gp = G * Math.sin(this.solT) * con, gl = G * Math.sin(this.solR) * con;      // la pente tire vers le bas
    const tenu = v < 0.35 && mot === 0 && Math.abs(gp) < mu0 * G * 0.8;
    ax -= gp; ay -= gl;
    this.axl += ((xF * cd - yF * sd + xR - resist) / m - this.axl) * Math.min(1, dt * 12); this.ayl += ((yF * cd + yR + xF * sd) / m - this.ayl) * Math.min(1, dt * 12);
    vf += ax * dt; vg += ay * dt; this.w += ((a * (yF * cd + xF * sd) - b * yR) / this.inertie) * dt;
    if (tenu) { vf *= 1 - Math.min(1, 12 * dt); vg *= 1 - Math.min(1, 12 * dt); }
    // stabilité : très bas régime = géométrie pure ; ensuite aide discrète, relâchée au frein à main
    const kc = 1 - lisse(1.2, 5.5, v), wg = (vf * Math.tan(d)) / f.emp;
    if (kc > 0 && con > 0) { const q = Math.min(1, kc * 14 * dt); this.w += (wg - this.w) * q; vg += (this.w * b * (vf > 0 ? 1 : -1) * 0.35 - vg) * q * (main ? 0.4 : 1); }
    if (v > 4 && con > 0) { const wr = borne(wg, (-mu0 * G * 1.05) / v, (mu0 * G * 1.05) / v), derape = Math.abs(beta) > 0.16; this.w += (wr - this.w) * Math.min(1, (main ? 0.15 : derape && gaz > 0.6 ? 0.9 : 3) * dt); }
    this.w = borne(this.w, -3.6, 3.6);
    this.vx = s * vf + c * vg; this.vz = c * vf - s * vg; this.cap += this.w * dt; s = Math.sin(this.cap); c = Math.cos(this.cap);
    this.x += this.vx * dt; this.z += this.vz * dt;
    this.tour += (vf / f.roue) * dt * (this.patine > 0.3 ? 2.2 : 1);
    this.glisse = con * borne(Math.max(Math.abs(aR) - 0.13, Math.abs(aF) - 0.2) * 4 * lisse(2.5, 6, this.vitesse) + (main && v > 5 ? 0.5 : 0) + this.patine * 0.5 + (fr > 0.95 && v > 6 ? 0.25 : 0), 0, 1);
    // ---------- obstacles
    this.murs(); ev = this.limites() || ev;
    // ---------- suspension
    this.suspension(dt);
    s = Math.sin(this.cap); c = Math.cos(this.cap); this.vf = this.vx * s + this.vz * c; this.vl = this.vx * c - this.vz * s;
    // escaliers : on passe, mais lentement et secoué
    if ((this.tMar = (this.tMar || 0) - dt) <= 0) { this.tMar = 0.09; this.marches = this.contact > 0.4 && !!W.surMarches?.(this.x, this.z); } if (this.marches && this.vitesse > 0.6) { const k = Math.exp(-dt * Math.max(0, this.vitesse - 3.2) * 0.75); this.vx *= k; this.vz *= k; this.secousse = Math.max(this.secousse, Math.min(0.5, 0.1 + this.vitesse * 0.045)); this.vt += Math.sin(this.tour * 3) * dt * 7; }
    const nv = W.niveauEau ? W.niveauEau(this.x, this.z) : W.surEau(this.x, this.z) ? W.YEAU : null; if (nv !== null && this.y < nv + 0.5) { this.eauY = nv; this.coule = 0.001; this.vy = 0; return 'eau'; }
    this.tSur += dt;
    if (this.tSur > 0.8 && this.contact > 0.9 && this.vitesse > 0.5 && Math.abs(this.solT) < 0.35) { const q = W.reseau.proche(this.x, this.z, 9, (o) => o.t <= 7); this.tSur = 0; if (q && q.d < q.e.width / 2 + 1) this.sur = { x: this.x, z: this.z, cap: this.cap, y: this.y }; }
    return ev;
  }

  suspension(dt) {
    const f = this.f, H = this.hr, p0 = H[0], p1 = H[1], p2 = H[2], p3 = H[3]; this.hauteurs();
    // un mur de soutènement ou un parapet ne se grimpe pas : la roue garde son ancienne hauteur
    for (let i = 0; i < 4; i++) { const av = i === 0 ? p0 : i === 1 ? p1 : i === 2 ? p2 : p3, dh = H[i] - av, prevu = Math.tan(this.solT) * this.vf * dt * (1); const saut = dh - prevu; if (Math.abs(saut) > 0.045 && Math.abs(saut) < 0.6) { const k = Math.abs(saut) * Math.min(1.6, 0.35 + this.vitesse * 0.09); this.secousse = Math.max(this.secousse, k); const perte = 1 - Math.min(0.05, Math.abs(saut) * 0.18); this.vx *= perte; this.vz *= perte; } }
    const yT = (H[0] + H[1] + H[2] + H[3]) / 4, tT = Math.atan2((H[0] + H[1] - H[2] - H[3]) / 2, f.emp), rT = Math.atan2((H[0] + H[2] - H[1] - H[3]) / 2, f.voie);
    const vT = borne((yT - (this.yT ?? yT)) / dt, -12, 12); this.yT = yT; this.solT += (tT - this.solT) * Math.min(1, dt * 14); this.solR += (rT - this.solR) * Math.min(1, dt * 14); this.pente = this.solT;
    /* le sol vient de monter d'un coup sous la voiture (secteur qui arrive, bosse du relief) : on la pose dessus ; sans cela le ressort, comprimé de plusieurs mètres, l'envoyait à cent mètres de haut */
    if (yT - this.y > 0.6) { this.y = yT - 0.05; this.vy = 0; }
    const ecart = yT - this.y, SOUPLE = 0.13;
    if (ecart > -SOUPLE) { const k = 210, am = 15; this.vy += (k * ecart - am * (this.vy - vT)) * dt; this.contact = Math.min(1, this.contact + dt * 8); } else { this.vy -= G * dt; this.contact = Math.max(0, this.contact - dt * 7); }
    this.y += this.vy * dt;
    if (yT - this.y > 0.16) { const chute = vT - this.vy; if (chute > 2.5) this.secousse = Math.max(this.secousse, Math.min(1.5, chute * 0.16)); this.y = yT - 0.16; this.vy = Math.max(this.vy, vT); }
    // caisse : assiette du terrain + tangage et roulis des accélérations
    const con = this.contact, mou = f.son === 'diesel' ? 1.5 : f.son === 'six' ? 0.55 : 1, tC = this.solT + borne(this.axl * 0.0068 * mou, -0.075, 0.075), rC = f.deux ? borne(-Math.atan2(this.ayl, G) * 1.02, -0.85, 0.85) * con : this.solR + borne(this.ayl * 0.0075 * mou, -0.095, 0.095);      // un deux-roues penche vers l'intérieur du virage
    if (con > 0.3) { this.vt += (110 * (tC - this.tang) - 11.5 * this.vt) * dt; this.vr += (100 * (rC - this.roul) - 10.5 * this.vr) * dt; } else { this.vt += -0.35 * dt; }
    this.vt = borne(this.vt, -4, 4); this.vr = borne(this.vr, -4, 4); this.tang += this.vt * dt; this.roul += this.vr * dt;
    const tt = Math.tan(this.tang) * f.emp * 0.5, tr = Math.tan(this.roul) * f.voie * 0.5;
    for (let i = 0; i < 4; i++) { const plan = this.y + (i < 2 ? tt : -tt) + (i % 2 ? -tr : tr); this.roues[i] = borne(H[i] - plan, -0.12, 0.13); }
  }

  /** choc d'un point du véhicule : normale n (vers la voiture), enfoncement p */
  heurte(rx, rz, nx, nz, pen, rebond = 0.12, frot = 0.22, mAutre = Infinity, vax = 0, vaz = 0) {
    const m = this.f.masse, I = this.inertie * 1.8;
    this.x += nx * pen; this.z += nz * pen;
    const cx = this.vx + this.w * rz - vax, cz = this.vz - this.w * rx - vaz, vn = cx * nx + cz * nz; if (vn >= 0) return 0;
    const cr = nx * rz - nz * rx, inv = 1 / m + (cr * cr) / I + 1 / mAutre, j = (-(1 + rebond) * vn) / inv;
    this.vx += (j * nx) / m; this.vz += (j * nz) / m; this.w += (j * cr) / I;
    const tx = -nz, tz = nx, vt = cx * tx + cz * tz, ct = tx * rz - tz * rx, jt = borne(-vt / (1 / m + (ct * ct) / I), -frot * j, frot * j);
    this.vx += (jt * tx) / m; this.vz += (jt * tz) / m; this.w += (jt * ct) / I;
    if (-vn > this.choc) { this.choc = -vn; this.chocN = [nx, nz]; }
    return j;
  }
  murs() {
    const W = this.W, R = this.f.l / 2, o = this.f.L / 2 - R, s = Math.sin(this.cap), c = Math.cos(this.cap), M = W.murs.s, Y = W.murY, P = W.obstacles.s;
    for (let k = -1; k <= 1; k++) {
      const rx = s * o * k, rz = c * o * k;
      W.murs.autour(this.x + rx, this.z + rz, R, (id) => { if (Y && (Y[id * 2 + 1] < this.y + 0.3 || Y[id * 2] > this.y + 1.6)) return; this.contre(M, id, rx, rz, R); });
      W.obstacles.autour(this.x + rx, this.z + rz, R + 0.4, (id) => {
        const q = W.poteaux[W.obstacles.meta[id]]; if (!q || q.tombe) return; const cx = this.x + rx, cz = this.z + rz; let nx = cx - P[id * 4], nz = cz - P[id * 4 + 1]; const d = Math.hypot(nx, nz), rr = R + q.r; if (d >= rr || d < 1e-4) return; nx /= d; nz /= d;
        const vn = -(this.vx * nx + this.vz * nz);
        if (q.leger && vn > 2.5) { q.tombe = true; const v = this.vitesse, k2 = 1 - Math.min(0.16, 1.2 / (v + 2)); this.vx *= k2; this.vz *= k2; this.choc = Math.max(this.choc, 2.6); this.chocN = [nx, nz]; this.secousse = Math.max(this.secousse, 0.4); this.poteaux?.(q, this.vx / (v || 1), this.vz / (v || 1), v); return; }
        this.heurte(rx - nx * R, rz - nz * R, nx, nz, rr - d, 0.1, 0.1);
      });
    }
  }
  contre(M, id, rx, rz, R) {
    const cx = this.x + rx, cz = this.z + rz, ax = M[id * 4], az = M[id * 4 + 1], ex = M[id * 4 + 2] - ax, ez = M[id * 4 + 3] - az, t = borne(((cx - ax) * ex + (cz - az) * ez) / (ex * ex + ez * ez || 1), 0, 1);
    let nx = cx - ax - ex * t, nz = cz - az - ez * t; const d = Math.hypot(nx, nz); if (d >= R) return;
    if (d < 1e-4) { const l = Math.hypot(ex, ez) || 1; nx = -ez / l; nz = ex / l; } else { nx /= d; nz /= d; }
    this.heurte(rx - nx * R, rz - nz * R, nx, nz, Math.min(0.25, R - d));
  }
  /** parapets, murs de soutènement et bord de la carte */
  limites() {
    const W = this.W, f = this.f, s = Math.sin(this.cap), c = Math.cos(this.cap), av = f.L / 2 + 0.1, la = f.l / 2; let ev = null;
    const y = this.y;
    for (let i = 0; i < 4; i++) {
      const u = i < 2 ? av : -av, w = i % 2 ? -la : la, rx = s * u + c * w, rz = c * u - s * w, px = this.x + rx, pz = this.z + rz;
      const yl = y + (i < 2 ? 1 : -1) * Math.tan(this.solT) * av, h = W.h(px, pz, yl), dh = h - yl;
      if (dh < 0.5 && dh > -1.15) continue;
      const E = 0.5, gx = W.h(px + E, pz, yl) - W.h(px - E, pz, yl), gz = W.h(px, pz + E, yl) - W.h(px, pz - E, yl), l = Math.hypot(gx, gz); if (l < 0.55) continue;
      const sg = dh > 0 ? -1 : 1, nx = (sg * gx) / l, nz = (sg * gz) / l;
      if (dh < 0 && this.contact < 0.5) continue;                                     // déjà en l'air : on ne rattrape pas
      this.heurte(rx, rz, nx, nz, 0.03, 0.08, 0.2);
    }
    if (this.x < W.minX + 3) { this.heurte(0, 0, 1, 0, W.minX + 3 - this.x); ev = 'bord'; } else if (this.x > W.maxX - 3) { this.heurte(0, 0, -1, 0, this.x - W.maxX + 3); ev = 'bord'; }
    if (this.z < W.minZ + 3) { this.heurte(0, 0, 0, 1, W.minZ + 3 - this.z); ev = 'bord'; } else if (this.z > W.maxZ - 3) { this.heurte(0, 0, 0, -1, this.z - W.maxZ + 3); ev = 'bord'; }
    return ev;
  }
}

/** ligne redécoupée tous les `pas` mètres, angles arrondis */
export function lisseLigne(p, pas = 2, tours = 3) {
  const c = cumule(p), L = c[c.length - 1], n = Math.max(2, Math.round(L / pas) + 1), o = new Float32Array(n * 2), t = [0, 0, 0, 0];
  for (let i = 0; i < n; i++) { pointSur(p, c, (L * i) / (n - 1), t); o[i * 2] = t[0]; o[i * 2 + 1] = t[1]; }
  for (let k = 0; k < tours; k++) { let ax = o[0], az = o[1]; for (let i = 1; i < n - 1; i++) { const x = o[i * 2], z = o[i * 2 + 1]; o[i * 2] = (ax + 2 * x + o[i * 2 + 2]) / 4; o[i * 2 + 1] = (az + 2 * z + o[i * 2 + 3]) / 4; ax = x; az = z; } }
  return o;
}
/** pilote automatique : suit une ligne [x, z, …] ; sert à la police, au mode cinéma et aux essais */
export class Pilote {
  constructor(voiture) { this.v = voiture; this.i = 0; this.bloque = 0; this.recule = 0; this.pts = null; this.reste = 0; this.loin = 0; this.lat = 4.2; this.e = { gaz: 0, frein: 0, volant: 0, main: false, boost: false }; }
  met(gaz, frein, volant, main = false) { const e = this.e; e.gaz = gaz; e.frein = frein; e.volant = volant; e.main = main; return e; }
  arrete() { return this.met(0, this.v.vf > 0.5 ? 1 : 0, 0, true); }
  nouvelle(pts) { this.pts = lisseLigne(pts); this.i = 0; const n = this.pts.length / 2, k = (this.k = new Float32Array(n)); const p = this.pts; for (let i = 0; i < n; i++) { const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2), h0 = Math.atan2(p[i * 2] - p[a * 2], p[i * 2 + 1] - p[a * 2 + 1]), h1 = Math.atan2(p[b * 2] - p[i * 2], p[b * 2 + 1] - p[i * 2 + 1]); k[i] = i === a || i === b ? 0 : Math.abs(ecartAngle(h1, h0)) / 4; } this.reste = n * 2; }
  entree(dt, vmax, arret = true) {
    const V = this.v, p = this.pts; if (!p) return this.arrete();
    const n = p.length / 2; let bd = 1e18, bi = this.i;
    for (let i = Math.max(0, this.i - 3); i < Math.min(n, this.i + 16); i++) { const d = (p[i * 2] - V.x) ** 2 + (p[i * 2 + 1] - V.z) ** 2; if (d < bd) { bd = d; bi = i; } }
    this.i = bi; const sp = V.vitesse, j = Math.min(n - 1, bi + Math.max(2, Math.round((3.4 + sp * 0.42) / 2))); this.reste = (n - 1 - bi) * 2; this.loin = Math.sqrt(bd);
    let lim = vmax; const hor = Math.min(n, bi + Math.ceil((8 + (sp * sp) / 9 + sp) / 2)); for (let i = bi; i < hor; i++) if (this.k[i] > 0.01) { const vc = Math.max(3.2, Math.sqrt(this.lat / this.k[i])), v = Math.sqrt(vc * vc + 2 * 5 * Math.max(0, (i - bi - 1) * 2)); if (v < lim) lim = v; }
    if (arret) lim = Math.min(lim, Math.sqrt(2 * 3.6 * Math.max(0, this.reste - 1)));
    const e = ecartAngle(Math.atan2(p[j * 2] - V.x, p[j * 2 + 1] - V.z), V.cap); if (Math.abs(e) > 0.6) lim = Math.min(lim, 4.5);
    return this.agit(dt, e, lim, arret && this.reste < 2 && sp < 2);
  }
  /** droit sur un point, sans itinéraire */
  fonce(dt, x, z, vmax) { const V = this.v, e = ecartAngle(Math.atan2(x - V.x, z - V.z), V.cap); this.pts = null; return this.agit(dt, e, Math.abs(e) > 0.6 ? Math.min(vmax, 5.5) : vmax, false); }
  /** écart de cap et vitesse voulue -> commandes ; recule quand la voiture est coincée */
  agit(dt, e, lim, main) {
    const V = this.v, sp = V.vitesse; if (this.recule > 0) { this.recule -= dt; return this.met(0, 1, borne(-e * 2, -1, 1)); }
    if (sp < 0.6 && lim > 1.5 && V.fige <= 0) { this.bloque += dt; if (this.bloque > 1.2) { this.bloque = 0; this.recule = 1.3 + Math.random() * 0.6; } } else this.bloque = Math.max(0, this.bloque - dt);
    return this.met(borne((lim - V.vf) * 0.55, 0, 1), V.vf > 0.8 ? borne((V.vf - lim - 0.4) * 0.45, 0, 1) : 0, borne(e * 2.3, -1, 1), main);
  }
}
Voiture.Pilote = Pilote;                                        // le pilote automatique des essais et du mode démonstration
