// Commandes d'un petit jeu : les mêmes au clavier, à la souris, à la manette et au doigt. Rien d'autre ne réagit pendant qu'on joue.
//   cmd.prend({ quitte })  ->  à chaque image : cmd.dx, cmd.dy (regard, radians), cmd.x, cmd.y (flèches ou stick, -1..1), cmd.tient, cmd.appui, cmd.lache, cmd.second (tenu), cmd.cran (-1, 0, 1), cmd.chiffre
//   gros bouton : clic gauche, E, Espace, A ou RT, « Lancer » au doigt ; second : clic droit, LT ; cran : molette, croix, flèches ; quitter : B
export class Commandes {
  constructor(jeu, ecran) { this.jeu = jeu; this.ecran = ecran; this.actif = false; this.zero(); this.fin = jeu.bus.on('touche', (e) => this.touche(e), -60); this.auto = null; }
  zero() { this.dx = this.dy = this.x = this.y = 0; this.tient = this.appui = this.lache = this.second = this.second1 = false; this.cran = 0; this.chiffre = 0; this.crans = []; this.arme = false; this.c0 = 0; this.s0 = false; }
  prend({ quitte = null, pied = false } = {}) { this.zero(); this.actif = true; this.quitte = quitte; this.attendLache = true; if (!pied) this.jeu.bloque('activite'); }
  rend() { if (!this.actif) return; this.actif = false; this.zero(); this.jeu.debloque('activite'); }
  touche(e) {
    if (!this.actif) return; if (['pause', 'carte', 'code', 'mesure', 'perdu'].includes(e.nom)) return; e.annule = true; if (!e.bas) return; if (e.nom === 'parler') { this.quitte?.(); return; } if (e.nom === 'arme+' || e.nom === 'recharge') this.crans.push(1); else if (e.nom === 'arme-') this.crans.push(-1); else if (e.nom.startsWith('chiffre')) this.chiffre = +e.nom.slice(7);
  }
  maj() {
    if (!this.actif) return; const j = this.jeu, E = j.entrees, S = this.ecran; let t = false, s = false, x = 0, y = 0; this.dx = this.dy = 0;
    if (E) { const k = E.k || {}, T = E.tact || {}; t = !!(k.tirer || k.action || k.saut || k.valide || T.tire); s = !!(k.viser || T.vise); const m = E.marche?.(); if (m) { x = m.cote || 0; y = m.avance || 0; } if (E.vu) { this.dx = E.vu.x || 0; this.dy = E.vu.y || 0; } }
    if (S.tenu.a) t = true; if (S.tenu.b) s = true; for (const c of S.crans.splice(0)) this.crans.push(c); if (S.quitte) { S.quitte = false; this.quitte?.(); } if (this.auto) { const a = this.auto; if (a.tient !== undefined) t = a.tient; if (a.second !== undefined) s = a.second; x = a.x ?? x; y = a.y ?? y; this.dx = a.dx ?? this.dx; this.dy = a.dy ?? this.dy; }
    const c = x > 0.55 ? 1 : x < -0.55 ? -1 : 0; this.cote = c; if (this.attendLache) { if (t) t = false; else this.attendLache = false; } if (j.ui.trousse?.ouvert) t = s = false;
    this.appui = t && !this.tient; this.lache = !t && this.tient; this.second1 = s && !this.second; this.tient = t; this.second = s; this.x = x; this.y = y; this.cran = this.crans.shift() || 0;
  }
  /** nom d'une commande, tel que ce joueur la voit */
  nom(a) { const u = this.jeu.ui, d = this.jeu.entrees?.dernier; if (a === 'lance') return d === 'manette' ? 'A' : d === 'tactile' ? 'Lancer' : 'Clic gauche'; if (a === 'second') return d === 'manette' ? 'LT' : 'Clic droit'; if (a === 'cran') return d === 'manette' ? 'Croix' : 'Molette'; if (a === 'quitte') return 'B'; return u.nomTouche?.(a) || a; }
  dispose() { this.fin(); this.rend(); }
}
