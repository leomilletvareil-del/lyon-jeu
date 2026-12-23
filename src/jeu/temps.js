// L'heure et le temps qu'il fait. Un jour dure une vingtaine de minutes ; l'ambiance d'image suit l'heure, la pluie passe par-dessus.
import { borne } from './outils.js';
/** [ambiance, heure de début, durée réelle en secondes] ; la nuit passe minuit */
const JOURNEE = [['matin', 6.8, 260], ['apresmidi', 11.5, 420], ['heuredoree', 18.8, 260], ['nuit', 21.2, 340]];
const FIN = (i) => (i === 3 ? 30.8 : JOURNEE[i + 1][1]);
export const NOMS_AMBIANCES = { matin: 'Matin', apresmidi: 'Après-midi', heuredoree: 'Heure dorée', nuit: 'Nuit', pluie: 'Pluie' };
export const ambianceDe = (h) => { h = ((h % 24) + 24) % 24; return h < 6.8 || h >= 21.2 ? 'nuit' : h < 11.5 ? 'matin' : h < 18.8 ? 'apresmidi' : 'heuredoree'; };

export class Temps {
  constructor(jeu) { this.jeu = jeu; this.tranche = 1; this.t = 120; this.tAmb = 0; this.hVue = -1; jeu.jour ??= 1; }
  /** h : 0..24 ; règle l'ambiance d'image qui va avec */
  regleHeure(h, duree = 4) { h = ((h % 24) + 24) % 24; const a = ambianceDe(h), i = JOURNEE.findIndex((j) => j[0] === a), d = JOURNEE[i][1], q = i === 3 && h < 12 ? h + 24 : h; this.tranche = i; this.t = borne((q - d) / (FIN(i) - d), 0, 0.999) * JOURNEE[i][2]; this.lis(); this.regle(this.jeu.ambiance === 'pluie' && a !== 'nuit' ? 'pluie' : a, duree); }
  /** ambiance choisie par le joueur, une mission ou la météo */
  regle(nom, duree = 6) {
    const jeu = this.jeu, i = JOURNEE.findIndex((j) => j[0] === nom); if (i >= 0 && i !== this.tranche) { this.tranche = i; this.t = JOURNEE[i][2] * 0.4; } if (jeu.ambiance === nom && this.fait) { this.lis(); return; } this.fait = true;
    jeu.ambiance = nom; jeu.R.regle(nom, duree); this.tAmb = duree + 0.5; jeu.circulation.pluie = nom === 'pluie' ? 1 : 0; jeu.ui.ambiance?.(nom); this.lis(); jeu.bus.emet('ambiance', { nom });
  }
  lis() { const [, d, s] = JOURNEE[this.tranche], h = d + (FIN(this.tranche) - d) * Math.min(1, this.t / s); this.jeu.heure = h % 24; }
  maj(dt) {
    const jeu = this.jeu; if (this.tAmb > 0) { this.tAmb -= dt; jeu.ambianceModules(); } if (!jeu.cycle || jeu.photo?.ouvert || jeu.heureFigee) return;
    this.t += dt; if (this.t > JOURNEE[this.tranche][2]) { this.t = 0; this.tranche = (this.tranche + 1) % 4; const p = JOURNEE[this.tranche][0]; this.regle(p === 'apresmidi' && Math.random() < 0.3 ? 'pluie' : p, 25); } this.lis();
    const h = Math.floor(jeu.heure); if (h !== this.hVue) { if (h === 0 && this.hVue > 0) { jeu.jour++; jeu.bus.emet('jour', { j: jeu.jour }); } this.hVue = h; jeu.bus.emet('heure', { h }); }
  }
}
