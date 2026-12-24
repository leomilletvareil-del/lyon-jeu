// Ce que propose la touche E : descendre, monter, prendre une traboule, et tout ce que les autres équipes ajoutent.
//   const fin = jeu.invites.ajoute((J) => null | { texte, d, action, touche?, priorite? });
//   const p = jeu.invites.point({ x, z, r, texte, action, si? });  p.retire();
const DE_BASE = new Set(['sortir', 'monter', 'traboule']);
export class Invites {
  constructor(jeu) { this.jeu = jeu; this.sources = []; this.points = []; this.courante = null; this.t = 0; }
  ajoute(f) { this.sources.push(f); return () => { const i = this.sources.indexOf(f); if (i >= 0) this.sources.splice(i, 1); }; }
  point(p) { const q = { r: 2, ...p }; q.retire = () => { const i = this.points.indexOf(q); if (i >= 0) this.points.splice(i, 1); }; this.points.push(q); return q; }
  /** la meilleure proposition à cet instant : priorité, puis distance */
  cherche() {
    const jeu = this.jeu, J = jeu.J; if (jeu.figeUi || jeu.marcheur.occupe || J.entite.mort) return null; let b = null, bs = 1e9;
    /* pendant une mission, à pied et près du but : le décor (portes, bancs, boutiques) ne propose rien, sauf la porte qui est justement le but */
    const P = jeu.partie, but = P?.m && J.pied && P.optBut?.pied !== false ? P.cible : null, pres = but && !jeu.W.salle && Math.hypot(but.x - J.x, but.z - J.z) < 40;
    const voit = (i) => { if (!i || (pres && !(i.priorite > 0) && !DE_BASE.has(i.t) && Math.hypot(but.x - J.x, but.z - J.z) > 4.5)) return; const s = (i.d ?? 1) - (i.priorite || 0) * 100 - (i.t === 'monter' && P?.m && i.v === P.cible ? 150 : 0); /* le véhicule demandé par la mission passe avant tout, même devant une traboule */ if (s < bs) { bs = s; b = i; } };
    for (const p of this.points) { const d = Math.hypot(p.x - J.x, p.z - J.z); if (d < p.r && (p.y === undefined || Math.abs(p.y - J.y) < 2.5) && (J.pied || p.voiture) && (!p.si || p.si(J))) { p.d = d; voit(p); } }
    for (const f of this.sources) try { voit(f(J)); } catch (e) { console.error('[invites]', e.stack || e); this.sources.splice(this.sources.indexOf(f), 1); break; } return b;
  }
  /** 8 fois par seconde */
  maj(dt) { if ((this.t -= dt) > 0) return this.courante; this.t = 0.125; return (this.courante = this.cherche()); }
  agit() { const i = this.cherche(); if (!i) return false; this.t = 0; i.action?.(i); return true; }
}

/** distance d'un piéton à la carrosserie */
export function distanceCaisse(v, x, z) { const dx = x - v.x, dz = z - v.z, s = Math.sin(v.cap), c = Math.cos(v.cap); return Math.hypot(Math.max(0, Math.abs(dx * s + dz * c) - v.L / 2), Math.max(0, Math.abs(dx * c - dz * s) - v.l / 2)); }

/** propositions de base du jeu */
export function invitesDeBase(jeu) {
  const { invites, vehicules, W, partie, joueur } = jeu, l = [], sortir = { t: 'sortir', texte: 'Descendre', d: 0, action: () => joueur.sort() }, monter = { t: 'monter', texte: '', d: 0, v: null, c: null, action: (i) => jeu.monteDans(i.v) }, trab = { t: 'traboule', texte: '', d: 0, de: null, vers: null, nom: '', action: (i) => traboule(i) };
  invites.ajoute((J) => (J.pied || jeu.V.coule > 0 || jeu.V.vitesse > 3.2 ? null : sortir));
  invites.ajoute((J) => { if (!J.pied) return null; for (const t of partie.traboules) for (let k = 0; k < 2; k++) { const a = k ? t.b : t.a, b = k ? t.a : t.b, d = Math.hypot(a.x - J.x, a.z - J.z); if (d < 2.2) { trab.d = d; trab.de = a; trab.vers = b; trab.nom = t.nom; trab.texte = `Prendre la traboule vers ${/^(quai|passage)/.test(b.rue) ? 'le ' : 'la '}${b.rue}`; return trab; } } return null; });
  invites.ajoute((J) => {
    if (!J.pied) return null; l.length = 0; vehicules.pres(J.x, J.z, 9, null, l); let b = null, bd = 1.9; for (const v of l) { if (v.etat === 'epave' || v.feu > 0 || (v.v || 0) > 2.6 || Math.abs(v.y - J.y) > 2) continue; const d = distanceCaisse(v, J.x, J.z) - (partie.m && v === partie.cible ? 1.2 : 0); if (d < bd) { bd = d; b = v; } } if (!b) return null;
    monter.v = monter.c = b; monter.d = bd; monter.texte = b.perso ? 'Monter dans ta voiture' : b.mission || b === vehicules.joueur || b.vole ? 'Prendre le volant' : b.conducteur ? (b.deux ? 'Prendre le guidon' : 'Sortir le conducteur') : b.mortAuVolant ? 'Prendre le volant' : b.verrou ? 'Forcer la portière' : 'Voler ce véhicule'; return monter;
  });
  /** une traboule : on passe d'une rue à l'autre dans le noir d'un couloir */
  const traboule = async (i) => { jeu.bloque('traboule'); jeu.bus.emet('traboule', { nom: i.nom }); await jeu.ui.fondu(i.nom, () => { jeu.marcheur.place(i.vers.x, W.h(i.vers.x, i.vers.z), i.vers.z, i.vers.cap); jeu.J.x = i.vers.x; jeu.J.z = i.vers.z; jeu.M.facades.force?.({ x: i.vers.x, y: jeu.J.y, z: i.vers.z }); }); jeu.debloque('traboule'); };
}
