// Garde le jeu fluide : LUMIÈRE baisse la définition quand la carte graphique peine (R.cadence) ; ici, on allège la ville quand cela ne suffit pas, ou quand c'est le processeur qui est en retard.
//   sous 50 images par seconde pendant 4 s : un cran de moins (passants, voitures, façades lointaines) ; plus de marge pendant 25 s : un cran de plus. Rien ne disparaît sous les yeux : on naît moins, on part derrière la caméra.
const CRANS = [{ foule: 1, garees: 1, trafic: 1, loin: 1 }, { foule: 0.75, garees: 0.8, trafic: 0.85, loin: 0.75 }, { foule: 0.55, garees: 0.6, trafic: 0.7, loin: 0.55 }, { foule: 0.35, garees: 0.4, trafic: 0.5, loin: 0.42 }];
export class Regulateur {
  constructor(jeu) { this.jeu = jeu; this.cran = 0; this.lent = 0; this.libre = 0; this.t = 0; this.attente = 12; this.f = CRANS[0]; this.actif = true; this.retours = 0; }
  /** duree : temps réel depuis l'image précédente (s) */
  maj(duree) {
    if (!this.actif || !(duree > 0) || duree > 0.5) return; this.attente -= duree; if ((this.t += duree) < 1) return; const n = this.t; this.t = 0; if (this.attente > 0) return;
    const C = this.jeu.R.cadence, d = C?.duree || 0; if (!d) return; const seuil = C.cible * (C.cible < 0.012 ? 1.5 : 1.2), /* 50 images par seconde quand on en vise 60, 25 quand on en vise 30 */ saturee = C.limite !== 'carte graphique' || this.jeu.R.echelle <= (this.jeu.R.echelleMin ?? 0.5) + 0.03 || C.palier > 0;
    if (d > seuil && saturee) { this.libre = 0; if ((this.lent += n) >= 4) this.regle(this.cran + 1); } else if (d < C.cible * 1.06 && !C.limite) { this.lent = 0; if ((this.libre += n) > 25 * (1 + this.retours)) { this.regle(this.cran - 1); } } else { this.lent = Math.max(0, this.lent - n / 2); this.libre = 0; }
  }
  regle(k) {
    k = Math.max(0, Math.min(CRANS.length - 1, k)); this.lent = this.libre = 0; if (k === this.cran) return; if (k > this.cran) this.retours++; this.attente = 5; this.cran = k; const f = (this.f = CRANS[k]), j = this.jeu; j.garees.part = f.garees; j.circulation.part = f.trafic; try { j.M.facades?.portee?.(f.loin); } catch (e) { console.warn('[régulateur]', e.message); }
  }
}
