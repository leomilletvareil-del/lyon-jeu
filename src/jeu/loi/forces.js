// Les forces de l'ordre : patrouilles, policiers à pied, renforts, barrages et herses, hélicoptère, groupe d'assaut (fictif).
// Voitures : véhicules dirigés (pilotes.js). À pied : acteurs (équipe MOUVEMENT), armés et animés au combat par l'équipe ARMES.
import { borne, pointSur } from '../outils.js';
import { Gps } from '../reseau.js';
import { Helico } from './helico.js';
import { Barrages } from './barrages.js';
const t4 = [0, 0, 0, 0], VOITURES = { haute: 6, moyenne: 5, legere: 3 }, AGENTS = { haute: 10, moyenne: 7, legere: 4 }, SOMMATIONS = ['Police ! Ne bouge plus !', 'Arrête-toi, tout de suite !', 'Les mains en l’air !', 'À terre, allez !'], PERDU = ['Il était là, cherchez !', 'Je ne le vois plus.', 'On boucle le quartier.'];

export class Forces {
  constructor(loi) { this.loi = loi; this.jeu = loi.jeu; this.autos = []; this.agents = []; this.pres = 1e9; this.agentPres = 1e9; this.tNais = 0; this.tAgent = 0; this.tRoute = 0; this.gps = null; this.helico = new Helico(this); this.barrages = new Barrages(this); this.cadence = 0; }
  get maxAutos() { return VOITURES[this.jeu.niveau] || 4; } get maxAgents() { return AGENTS[this.jeu.niveau] || 6; }
  /** un policier assiste-t-il à la scène, ou l'entend-il tout près ? */
  assiste(x, z, D, bruit = 0) { const W = this.jeu.W, vue = Math.min(75, D[1] + 25), ouie = Math.max(D[2], bruit || 0) * 0.55, voit = (o) => { const d = Math.hypot(o.x - x, o.z - z); return d < ouie || (d < vue && W.voit(o.x, o.z, x, z)); }; for (const a of this.agents) if (!a.entite.mort && voit(a)) return true; for (const v of this.autos) if (v.etat === 'pilote' && v.conducteur && voit(v)) return true; return this.helico.voit; }

  /** une unité est-elle arrivée dans la zone ? */
  enPlace(c, r) { if (this.helico.actif) return true; for (const v of this.autos) if (!v.part && Math.hypot(v.x - c.x, v.z - c.z) < r) return true; for (const a of this.agents) if (!a.entite.mort && Math.hypot(a.x - c.x, a.z - c.z) < r) return true; return false; }

  // ---------- naissance
  /** une voiture arrive par une rue hors de vue ; la première unité surgit tout près, les suivantes de plus loin */
  envoie(genre = 'patrouille') {
    const j = this.jeu, W = j.W, D = this.loi.dernier, cam = j.camera.position; if (!this.gps) this.gps = new Gps(W.reseau); if (this.gps.tx !== D.x || this.gps.tz !== D.z) this.gps.vise(D.x, D.z, 'voiture', false); let bon = null, vus = 0; const vite = this.pres > 130;
    for (let k = 0; k < 30 && vus < 5; k++) {
      const a = Math.random() * 6.283, d = vite ? 65 + Math.random() * 85 : 110 + Math.random() * 120, q = W.reseau.proche(D.x + Math.sin(a) * d, D.z + Math.cos(a) * d, 40, (e) => e.t <= 5 && e.len > 20); if (!q) continue; pointSur(q.e.pts, q.e.cum, q.s, t4); const x = t4[0], z = t4[1];
      if (!W.dedans(x, z, 10) || W.voit(cam.x, cam.z, x, z) || Math.hypot(x - j.J.x, z - j.J.z) < 55 || this.autos.some((c) => Math.hypot(c.x - x, c.z - z) < 12) || j.vehicules.proche(x, z, 6)) continue; const r = this.gps.route(x, z); if (!r || r.len > 750) continue; vus++;
      if (!bon || r.len < bon.len) bon = { x, z, len: r.len, cap: Math.atan2(r.pts[4] - x || t4[2], r.pts[5] - z || t4[3]), y: W.hRue(q.e, x, z) }; if (r.len < d * 1.6) break;
    } return bon ? this.pose(genre, bon.x, bon.z, bon.cap, bon.y, vite ? 14 : 9) : null;
  }
  pose(genre, x, z, cap, y, vitesse = 0) {
    const j = this.jeu, assaut = genre === 'assaut', v = j.vehicules.cree({ modele: assaut && j.parc.connait('fourgon_police') ? 'fourgon_police' : assaut ? 'utilitaire' : 'police', couleur: assaut ? '#14161a' : '#f3f3f1', x, z, y, cap, camp: 'police', conducteur: true, garde: true, police: true }); v.v = vitesse; v.gyro = true; v.genre = genre; v.equipage = assaut ? 4 : 2; v.part = false; v.tTir = 1 + Math.random(); v.vieMax = assaut ? 100 : 100; this.autos.push(v); if (genre !== 'barrage') this.poursuit(v); return v;
  }
  poursuit(v) { this.jeu.vehicules.dirige(v, { suit: this.jeu.J, contact: true, style: 'furieux', vue: 95, vitesse: 18 + this.loi.n * 1.8 }); v.mission_ = 'poursuit'; }
  /** un agent descend de voiture */
  debarque(v) {
    if (v.equipage <= 0 || this.agents.length >= this.maxAgents) return null; v.equipage--; const j = this.jeu, assaut = v.genre === 'assaut', k = v.equipage % 2 ? 1 : -1, s = Math.sin(v.cap), c = Math.cos(v.cap), av = v.equipage > 1 ? -1.4 : 0.3; let x = v.x + s * av + c * k * (v.l / 2 + 0.55), z = v.z + c * av - s * k * (v.l / 2 + 0.55); if (j.W.batimentA(x, z) || j.W.murs.rayon(v.x, v.z, x, z) < 1) { x = v.x - s * (v.L / 2 + 0.7); z = v.z - c * (v.L / 2 + 0.7); }
    const a = j.acteurs.cree({ avatar: assaut ? 'assaut' : 'police', genre: 'police', camp: 'police', nom: assaut ? 'Groupe d’assaut' : 'Police', x, z, y: j.W.h(x, z, v.y), cap: v.cap, vie: assaut ? 130 : 100, gilet: assaut ? 100 : this.loi.n > 2 ? 40 : 0, arme: assaut ? 'fusil' : this.loi.n >= 4 ? 'pm' : 'pistolet', precision: assaut ? 0.6 : 0.42, voix: 'police' }); if (!a) return null; a.assaut = assaut; a.voiture = v; a.etatP = 'approche'; a.t = 0; a.soupcon = 0; a.tVu = Math.random() * 0.3; a.arretes = 0; v.conducteur = v.equipage > 0 ? true : null; j.son?.('portiere'); this.agents.push(a); return a;
  }
  retireAgent(a) { const i = this.agents.indexOf(a); if (i >= 0) this.agents.splice(i, 1); this.jeu.combats.arrete(a); a.retire(); }
  /** fin de l'alerte : chacun remonte et s'en va */
  rentre() { for (const v of this.autos) v.part = true; for (const a of this.agents) { a.etatP = 'rentre'; a.t = 0; this.jeu.combats.arrete(a); } this.helico.rentre(); this.barrages.rentre(); }
  vide() { for (const v of this.autos) if (this.jeu.vehicules.existe(v)) this.jeu.vehicules.retire(v); this.autos.length = 0; for (const a of [...this.agents]) this.retireAgent(a); this.helico.vide(); this.barrages.vide(); }

  // ---------- à chaque image ; renvoie vrai si quelqu'un voit le joueur
  maj(dt) {
    const j = this.jeu, J = j.J, L = this.loi, n = L.n; let vu = false; this.pres = 1e9; this.agentPres = 1e9; this.dt = dt;
    if (n) {
      let actifs = 0, assauts = 0; for (const v of this.autos) if (!v.part && v.genre !== 'barrage' && v.etat === 'pilote') { actifs++; if (v.genre === 'assaut') assauts++; } const voulu = Math.min(this.maxAutos, n + (n > 2 ? 1 : 0));
      if ((this.tNais -= dt) <= 0 && actifs < voulu && this.autos.length < this.maxAutos + 3) { this.tNais = n > 2 ? 1.6 : 3; this.envoie(n >= 4 && assauts < n - 2 ? 'assaut' : 'patrouille'); } this.barrages.maj(dt, n); this.helico.maj(dt, n);
    } else { this.barrages.maj(dt, 0); this.helico.maj(dt, 0); }
    if (this.helico.voit) vu = true; for (let i = this.autos.length - 1; i >= 0; i--) if (this.auto(this.autos[i], i, n)) vu = true; for (let i = this.agents.length - 1; i >= 0; i--) if (this.agent(this.agents[i], n)) vu = true; this.ecarte(); return vu;
  }
  /** deux voitures de police ne se montent pas dessus */
  ecarte() { const L = this.autos; for (let i = 0; i < L.length; i++) for (let k = 0; k < i; k++) { const a = L[i].V, b = L[k].V; if (!a || !b) continue; const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz); if (d < 3.1 && d > 0.01) { const p = (3.1 - d) / 2; a.x += (dx / d) * p; a.z += (dz / d) * p; b.x -= (dx / d) * p; b.z -= (dz / d) * p; } } }
  /** le joueur est-il reconnu ? le soupçon monte avec la ressemblance et la proximité */
  reconnait(o, d, voit, porte) { const k = L1(this.loi.ressemble()); if (!voit || d > porte) { o.soupcon = Math.max(0, (o.soupcon || 0) - this.dt * 0.4); return false; } if (this.loi.etat === 'poursuite' && this.loi.vu) return true; o.soupcon = Math.min(1.2, (o.soupcon || 0) + this.dt * k * (1.35 - d / porte) * 2.4); return o.soupcon >= 1; }

  auto(v, i, n) {
    const j = this.jeu, J = j.J, L = this.loi; if (!j.vehicules.existe(v) || v.etat === 'epave' || v.etat === 'joueur') { this.autos.splice(i, 1); return false; } const d = Math.hypot(v.x - J.x, v.z - J.z), agents = this.agents.some((a) => a.voiture === v && !a.entite.mort);
    if (d > 460 || (v.V?.coule > 1.5) || (v.part && d > 95 && !agents && !j.W.voit(j.camera.position.x, j.camera.position.z, v.x, v.z))) { j.vehicules.retire(v); this.autos.splice(i, 1); return false; }
    if (v.part) { if (!agents && v.mission_ !== 'part') { v.mission_ = 'part'; v.gyro = false; if (v.conducteur || v.equipage) { v.conducteur = true; const q = j.W.reseau.proche(v.x + Math.sin(v.cap) * 170, v.z + Math.cos(v.cap) * 170, 130, (o) => o.t <= 5); if (q) { pointSur(q.e.pts, q.e.cum, q.s, t4); j.vehicules.dirige(v, { vers: { x: t4[0], z: t4[1] }, vitesse: 10, style: 'calme', arret: false }); } } } return false; }
    if (!v.conducteur && !v.equipage) return false; if (d < this.pres) this.pres = d; v.tVu = (v.tVu ?? 0) - this.dt; if (v.tVu <= 0) { v.tVu = 0.28; v.voit = d < 95 && (d < 16 || j.W.voit(v.x, v.z, J.x, J.z)); } const vu = this.reconnait(v, d, v.voit, 95);
    if (v.genre === 'barrage') return vu; const o = v.ordre, sait = L.vu || L.tPerdu < 0;
    if (L.etat === 'recherche' && !vu) {
      const dl = Math.hypot(v.x - L.dernier.x, v.z - L.dernier.z); v.tBloc = v.v < 1.5 ? (v.tBloc || 0) + this.dt : 0;
      if (v.venu !== L.dernier.n) {                                // d'abord filer à la dernière position connue ; deux agents descendent fouiller
        if (v.mission_ !== 'accourt') { v.mission_ = 'accourt'; j.vehicules.dirige(v, { vers: { x: L.dernier.x, z: L.dernier.z }, vitesse: 17 + n * 2, style: 'furieux' }); }
        if (dl < 16 || (dl < 75 && v.tBloc > 1.5) || o?.stop) { v.venu = L.dernier.n; v.tSort = 0.4; v.aFouiller = 2; v.ordre = { stop: true }; }
      } else if (v.aFouiller > 0) { if ((v.tSort -= this.dt) <= 0 && v.v < 1.6) { v.tSort = 0.5; v.aFouiller--; if (v.equipage > (v.genre === 'assaut' ? 0 : 1) || v.aFouiller === 0) this.debarque(v); if (!v.conducteur && v.equipage) v.conducteur = true; } }
      else if (v.equipage > 0 && (v.mission_ !== 'cherche' || v.ordre?.stop)) { v.mission_ = 'cherche'; const a = Math.random() * 6.283, r = Math.random() * L.zone, q = j.W.reseau.proche(L.dernier.x + Math.sin(a) * r, L.dernier.z + Math.cos(a) * r, 90, (e) => e.t <= 6 && e.len > 14); if (q) { pointSur(q.e.pts, q.e.cum, q.s, t4); j.vehicules.dirige(v, { vers: { x: t4[0], z: t4[1] }, vitesse: 9 + n, style: 'presse' }); } }
    } else {
      if (v.mission_ !== 'poursuit' && v.mission_ !== 'arrete' && v.equipage > 0) this.poursuit(v); if (v.ordre?.suit) { v.ordre.x = sait ? undefined : L.dernier.x; v.ordre.z = sait ? undefined : L.dernier.z; v.ordre.vitesse = 18 + n * 1.8; }
      const pied = J.pied || J.v < 1.5; v.tBloc = v.mission_ === 'poursuit' && v.v < 2.3 ? (v.tBloc || 0) + this.dt : 0;      // coincée contre un mur ou des voitures garées : on finit à pied
      if (pied && vu && (d < (L.letal ? 32 : 19) || (d < 60 && v.tBloc > 1.1)) && v.mission_ === 'poursuit') { if (v.ordre) v.ordre = { stop: true }; v.mission_ = 'arrete'; v.tSort = 0.35; }
      if (v.mission_ === 'arrete') { v.tSort -= this.dt; if (v.v < 1.8 && v.tSort <= 0 && v.equipage > 0) { if (!this.debarque(v)) v.tSort = 1; else v.tSort = 0.45; } if (!agents && (!pied || d > 45) && v.equipage > 0) { v.conducteur = true; this.poursuit(v); } }
      if (L.letal && n >= 3 && v.equipage > 1 && vu && d < 42 && (v.tTir -= this.dt) <= 0) { v.tTir = 0.7 + Math.random() * 1.3; const s = Math.sin(v.cap), c = Math.cos(v.cap); j.combats.tir({ x: v.x + s * 0.4 - c * 0.95, y: v.y + 1.15, z: v.z + c * 0.4 + s * 0.95 }, J.vehicule ? J.vehicule.entite : J.entite, { de: v.entite, arme: n >= 4 ? 'pm' : 'pistolet', precision: 0.3, camp: 'police' }); }
    } return vu;
  }
  agent(a, n) {
    const j = this.jeu, J = j.J, L = this.loi, dt = this.dt; if (a.entite.mort) { a.tMort = (a.tMort || 0) + dt; if (a.tMort > 45 || Math.hypot(a.x - J.x, a.z - J.z) > 110) this.retireAgent(a); return false; } const d = Math.hypot(a.x - J.x, a.z - J.z); a.t += dt;
    if (a.vehicule) return false; if (d < this.agentPres && Math.abs((a.y || 0) - J.y) < 2.5) this.agentPres = d; a.tVu -= dt; if (a.tVu <= 0) { a.tVu = 0.25; a.voit = d < 80 && (d < 6 || j.W.voit(a.x, a.z, J.x, J.z)); } const vu = n > 0 && this.reconnait(a, d, a.voit, 70), v = a.voiture, proche = v && j.vehicules.existe(v) && v.etat !== 'epave' && v !== j.vehicules.joueur;
    const va = (x, z, allure, arrive = 1) => { if (a.but_ && Math.hypot(a.but_.x - x, a.but_.z - z) < 2.5 && a.t - a.tBut < 2.5) return; a.but_ = { x, z }; a.tBut = a.t; a.va(x, z, { allure, arrive }); };
    if (a.etatP === 'rentre' || !n || (!J.pied && J.v > 5 && d > 24 && !vu)) {
      if (a.enCombat) { a.enCombat = false; j.combats.arrete(a); } if (proche) { const dv = Math.hypot(v.x - a.x, v.z - a.z); if (dv < 2.9) { v.equipage++; v.conducteur = true; if (!v.part && n) this.poursuit(v); else v.mission_ = ''; this.retireAgent(a); return false; } va(v.x + Math.cos(v.cap) * 1.2, v.z - Math.sin(v.cap) * 1.2, n ? 'course' : 'marche', 1.2); if (dv > 60 || a.t > 40) { if (d > 50) this.retireAgent(a); } } else if (d > 60) this.retireAgent(a); else if (!a.occupe) va(a.x + (Math.random() - 0.5) * 60, a.z + (Math.random() - 0.5) * 60, 'marche'); return false;
    }
    if (L.vu || vu) {
      if (L.letal) { if (!a.enCombat) { a.enCombat = true; a.but_ = null; j.combats.engage(a, J.entite, { profil: a.assaut ? 'assaut' : 'police' }); } } else {
        if (a.enCombat) { a.enCombat = false; j.combats.arrete(a); } if (d > 1.7) va(J.x, J.z, d > 7 ? 'course' : 'trot', 1.4); a.regarde?.(J); if (a.t > (a.tCri || 0) && d < 22) { a.tCri = a.t + 5 + Math.random() * 6; if (this.jeu.temps - (this.tCri || -9) > 3) { this.tCri = this.jeu.temps; a.parle?.(SOMMATIONS[Math.floor(Math.random() * SOMMATIONS.length)]); } } if (d < 2 && J.v < 2.6) a.joue?.('interpelle', { duree: 1 }); }
    } else {
      if (a.enCombat) { a.enCombat = false; j.combats.arrete(a); } if (!a.fouille || a.t > a.fouille) { a.fouille = a.t + 6 + Math.random() * 6; const r = Math.min(45, L.zone * 0.5), x = L.dernier.x + (Math.random() - 0.5) * r * 2, z = L.dernier.z + (Math.random() - 0.5) * r * 2; if (!j.W.batimentA(x, z)) va(x, z, 'trot'); if (d < 30 && Math.random() < 0.3) a.parle?.(PERDU[Math.floor(Math.random() * PERDU.length)]); }
    } return vu;
  }
}
const L1 = (k) => borne(k, 0.03, 1);
