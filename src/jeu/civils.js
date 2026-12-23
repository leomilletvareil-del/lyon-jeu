// Conducteurs et propriétaires : sortis de force, en colère après un accrochage, affolés par des tirs, alertés par une alarme. Et le vol de voitures.
import { borne, auHasard } from './outils.js';
const COLERE = ['Non mais tu as vu ma portière ?', 'Et le clignotant, c’est pour décorer ?', 'Je note ta plaque, hein !', 'Tu l’as eu où, ton permis ? À la vogue ?', 'On fait un constat ou je crie ?', 'Ma voiture ! Elle avait trois semaines !', 'Mais regarde devant toi !'], VOLE = ['Eh ! Ma voiture !', 'Au voleur !', 'Reviens ici tout de suite !', 'Il y a mon chat dedans !', 'Je t’ai vu, toi !'], PEUR = ['Prends-la, prends-la !', 'Ne me fais pas de mal !', 'D’accord, d’accord !'];
const MAX = { haute: 9, moyenne: 6, legere: 3 };

export class Civils {
  constructor(jeu) { this.jeu = jeu; this.l = []; this.attente = []; const C = jeu.circulation; C.quandSort = (v, raison) => this.descend(v, raison); }
  /** le conducteur sort de son véhicule -> acteur (ou null s'il n'y a plus de place) ; raison : 'force' | 'peur' | 'colere' */
  descend(v, raison) {
    if (!v.conducteur || v.police || v.modele === 'bus' && raison === 'colere') return null; const j = this.jeu, s = Math.sin(v.cap), c = Math.cos(v.cap); if (this.l.length >= (MAX[j.niveau] || 6) && raison !== 'force') return null; let k = 1, x, z; for (k of [1, -1]) { x = v.x + c * k * (v.l / 2 + 0.6) - s * (raison === 'force' ? 1.1 : 0.1); z = v.z - s * k * (v.l / 2 + 0.6) - c * (raison === 'force' ? 1.1 : 0.1); if (!j.W.batimentA(x, z) && j.W.murs.rayon(v.x, v.z, x, z) >= 1) break; }
    const connu = v.conducteur !== true ? v.conducteur : null, a = connu?.descend ? (connu.descend(), connu) : j.acteurs.cree({ camp: 'civil', x, z, y: j.W.h(x, z, v.y), cap: v.cap + k * 1.2, vie: 100 }); v.conducteur = null; if (!a) return null; const q = { a, v, etat: raison, t: 0, tDit: 0 }; this.l.push(q); if (raison === 'force') { if (a.ejecte_ && j.marcheur.reel && !j.instantane) a.ejecte_(); /* reste au volant jusqu'à ce que la main l'attrape */ else if (!j.acteurs.secours) a.tombe?.({ vx: c * k * 2.4 + (v.vx || 0), vz: -s * k * 2.4 + (v.vz || 0), vy: 0.6, tonus: 0.6, duree: 0.8 }); } else j.son?.('portiere'); return a;
  }
  /** le propriétaire d'une voiture garée accourt */
  accourt(v) { const j = this.jeu, { W } = j; for (let i = 0; i < 14; i++) { const a = Math.random() * 6.283, d = 13 + Math.random() * 12, x = v.x + Math.sin(a) * d, z = v.z + Math.cos(a) * d; if (W.batimentA(x, z) || W.surEau(x, z) || !W.voit(v.x, v.z, x, z)) continue; const q = j.acteurs.cree({ camp: 'civil', x, z, cap: a + Math.PI }); if (!q) return; this.l.push({ a: q, v, etat: 'vole', t: 0, tDit: 0 }); q.va(v.x, v.z, { allure: 'course', arrive: 2 }); return; } }
  dit(q, l, attente = 6) { if (q.t < q.tDit) return; q.tDit = q.t + attente + Math.random() * 4; if (Math.hypot(q.a.x - this.jeu.J.x, q.a.z - this.jeu.J.z) < 26) q.a.parle?.(auHasard(l), {}); }

  // ---------- vol de voitures
  async monte(v) {
    const j = this.jeu, P = j.joueur; if (v.perso || v === j.vehicules.joueur || v.vole || (v.mission && !v.verrou)) return P.prends(v, { facon: 'clef' });
    if (v.conducteur) {
      v.arret = Math.max(v.arret || 0, 8); v.v = 0; if (v.police) { j.loi.crime({ type: 'agression', x: v.x, z: v.z, gravite: 2 }); for (let i = v.equipage || 0; i > 0; i--) j.loi.forces.debarque(v); v.conducteur = null; return P.prends(v, { facon: 'ejecte' }); }
      const a = this.descend(v, 'force'), ok = await P.prends(v, { facon: 'ejecte' }); if (ok && a) this.apresVol(v, a); return ok;
    }
    if (v.verrou) {
      let casse = false; const brise = () => { if (casse) return; casse = true; v.verrou = false; v.vitres |= 1; const s = Math.sin(v.cap), c = Math.cos(v.cap); j.bus.emet('vitre', { x: v.x + c * v.l * 0.45, y: v.y + 1.15, z: v.z - s * v.l * 0.45, L: 0.8, H: 0.42, nx: c, nz: -s, v }); j.son?.('metal'); if (Math.random() < 0.75) j.vehicules.alarme(v, 16); if (Math.random() < 0.35) this.attente.push({ t: 3 + Math.random() * 7, v }); }; const r = j.marcheur.r; if (r?.brise && !j.instantane) r.quandBrise = brise; /* la vitre casse quand le coude la touche */ else brise(); const ok = await P.prends(v, { facon: 'fils' }); if (ok) { brise(); j.V.fige = 1.9; j.ui.toast('Contact aux fils…', 1.8); } return ok;
    } return P.prends(v, { facon: 'libre' });
  }
  apresVol(v, a) { const q = this.l.find((x) => x.a === a); if (!q) return; q.etat = this.jeu.armeVisible?.() ? 'peur' : Math.random() < 0.55 ? 'peur' : 'vole'; q.t = 0; }

  maj(dt) {
    const j = this.jeu, J = j.J; for (let i = this.attente.length - 1; i >= 0; i--) if ((this.attente[i].t -= dt) <= 0) { const { v } = this.attente.splice(i, 1)[0]; if (j.vehicules.existe(v)) this.accourt(v); }
    for (let i = this.l.length - 1; i >= 0; i--) {
      const q = this.l[i], { a, v } = q; q.t += dt; const d = Math.hypot(a.x - J.x, a.z - J.z), dv = Math.hypot(a.x - v.x, a.z - v.z); if (a.entite.mort ? q.t > 60 && d > 45 : d > 95 || (q.t > 45 && d > 40)) { a.retire(); this.l.splice(i, 1); continue; } if (a.entite.mort) continue;
      if (a.entite.vie < 100 && !['peur', 'force'].includes(q.etat)) { q.etat = 'peur'; q.fuit = false; }
      if (q.etat === 'peur') { if (!q.fuit && q.t > 0.7) { q.fuit = true; this.dit(q, PEUR); a.fuit?.(J, 14); } }
      else if (q.etat === 'vole') { if (q.t > 0.8) { this.dit(q, VOLE, 5); a.regarde?.(v); if (!q.suit && q.t > 1) { q.suit = true; a.va?.(v.x, v.z, { allure: 'course', arrive: 3 }); } if (q.t > 7 && !q.appel) { q.appel = true; a.joue?.('telephone', { duree: 7 }); j.loi.temoins.l.push({ e: a.entite, p: a, d, g: 0.95, x: v.x, z: v.z, type: 'vol_vehicule', t: 6, duree: 6, sig: { tenue: j.loi.tenue, vehicule: v }, victime: true }); } } }
      else if (q.etat === 'colere') {                             // va dire ce qu'il pense, puis repart
        if (q.t < 9) { if (d > 2.4) { if (!q.va || q.t - q.va > 1) { q.va = q.t; a.va?.(J.x, J.z, { allure: 'marche', arrive: 2 }); } } else a.arrete?.(); a.regarde?.(J); this.dit(q, COLERE, 3.5); if (d < 4 && !q.geste) { q.geste = true; a.joue?.('proteste', { duree: 3 }); } } else if (!q.rentre) { q.rentre = true; a.regarde?.(null); a.va?.(v.x + Math.cos(v.cap) * 1.2, v.z - Math.sin(v.cap) * 1.2, { allure: 'marche', arrive: 1 }); }
        if (q.rentre && (dv < 1.9 || q.t > 22)) { if (j.vehicules.existe(v) && v.etat === 'roule' && !v.conducteur) { v.conducteur = true; v.arret = 0.6; v.choc = null; } a.retire(); this.l.splice(i, 1); }
      }
    }
  }
  vide() { for (const q of this.l) q.a.retire(); this.l.length = 0; this.attente.length = 0; }
}
void borne;
