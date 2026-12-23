// Témoins : ceux qui voient sortent leur téléphone. On a quelques secondes pour les en empêcher (les approcher arme au poing, les frapper, les tuer) ou pour filer.
const MAX = 3;
export class Temoins {
  constructor(loi) { this.loi = loi; this.jeu = loi.jeu; this.l = []; this.anonyme = 0; }
  get actifs() { return this.l.length > 0; }
  vide() { for (const t of this.l) this.lache(t); this.l.length = 0; this.anonyme = 0; }
  lache(t) { t.p?.appelle && (t.p.appelle = false); }
  /** personnes qui voient l'endroit : passants, acteurs civils, conducteurs */
  voyants(x, z, r, victime) {
    const { entites, circulation, M, W, J } = this.jeu, o = [], voit = (e) => W.voit(x, z, e.x, e.z);
    for (const e of entites.pres(x, z, r, (e) => !e.mort && e !== victime && e !== J.entite && (e.genre === 'passant' || (e.genre === 'acteur' && e.camp === 'civil' && !e.muet)))) if (voit(e)) o.push({ e, p: e.p || e.acteur || null, d: Math.hypot(e.x - x, e.z - z) });
    if (!o.length && M.gens.foule?.gens) for (const p of M.gens.foule.gens) { const d = Math.hypot(p.x - x, p.z - z); if (d < r && !p.mort && voit(p)) o.push({ e: p, p, d }); }
    for (const c of circulation.cars) { const d = Math.hypot(c.x - x, c.z - z); if (d < r * 0.8 && c.conducteur && c.entite !== victime && !c.deux && voit(c)) o.push({ e: c, v: c, p: null, d: d + 12 }); } return o.sort((a, b) => a.d - b.d);
  }
  alerte({ type, x, z, victime, g, vue, ouie }) {
    const J = this.jeu.J, S = { tenue: this.loi.tenue, vehicule: J.vehicule || null }, libres = this.voyants(x, z, vue, victime).filter((t) => !this.l.some((q) => q.e === t.e)); let n = 0; const veut = g >= 3 ? 3 : g >= 1 ? 2 : 1;
    for (const t of libres) { if (n >= veut || this.l.length >= MAX) break; if (Math.random() > 0.35 + g * 0.25) continue; n++; const duree = 5.5 + Math.random() * 4; this.l.push({ ...t, g, x, z, type, t: duree, duree, sig: S }); }
    // la victime encore debout appelle elle aussi
    if (victime && !victime.mort && victime.genre !== 'vehicule' && this.l.length < MAX && !this.l.some((q) => q.e === victime) && Math.random() < 0.8) this.l.push({ e: victime, p: victime.p || victime.acteur, d: 0, g, x, z, type, t: 8, duree: 8, sig: S, victime: true });
    if (!n && ouie > 0 && this.anonyme <= 0 && Math.random() < Math.min(0.9, ouie / 220)) { this.anonyme = 11 + Math.random() * 8; this.gAnonyme = Math.max(1, g * 0.7); this.ax = x; this.az = z; }      // un voisin a entendu : il appelle, mais n'a vu personne
  }
  maj(dt) {
    const J = this.jeu.J, armes = this.jeu.armeVisible?.();
    if (this.anonyme > 0 && (this.anonyme -= dt) <= 0) { this.loi.sait(this.gAnonyme, { x: this.ax, z: this.az }); this.jeu.ui.toast('Quelqu’un a entendu du bruit et appelé la police.'); }
    for (let i = this.l.length - 1; i >= 0; i--) {
      const t = this.l[i], e = t.e, d = Math.hypot(e.x - J.x, e.z - J.z), parti = e.mort || (t.v && !t.v.conducteur) || (t.v && !this.jeu.vehicules.existe(t.v)) || t.p?.retire_ || d > 160;
      if (parti) { this.l.splice(i, 1); continue; } if (J.pied && d < 7 && (armes || t.frappe) && this.jeu.W.voit(J.x, J.z, e.x, e.z)) { t.peur = (t.peur || 0) + dt; if (t.peur > 0.7) { this.lache(t); this.l.splice(i, 1); this.jeu.ui.toast('Le témoin a lâché son téléphone.'); this.jeu.bus.emet('temoin', { e, fait: 'intimide' }); continue; } }
      if (!t.dit && t.t < t.duree - 1.2) { t.dit = true; this.jeu.bus.emet('temoin', { e, p: t.p, fait: 'appelle', duree: t.t }); } t.t -= dt; if (t.t > 0) continue; this.l.splice(i, 1); this.lache(t); this.jeu.bus.emet('temoin', { e, p: t.p, fait: 'appele' }); this.loi.sait(t.g, { x: t.x, z: t.z, sig: t.sig }); this.jeu.ui.toast(t.victime ? 'Ta victime a appelé la police.' : 'Un témoin a appelé la police.');
    }
  }
}
