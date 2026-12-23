// Ce que le joueur possède : armes, chargeurs, munitions, accessoires, objets à lancer. Rangé dans save.armes.
import { ARMES, MUNITIONS, arme, equipe } from './catalogue.js';
const borne = (v, a, b) => (v < a ? a : v > b ? b : v);
export class Sac {
  constructor(S) { this.S = S; this.armes = { poing: {} }; this.mun = {}; this.objets = {}; this.courante = 'poing'; this.coffre = {}; this.trousses = 0; }
  a(cle) { cle = arme(cle).cle; return cle === 'poing' || (ARMES[cle].genre === 'lancer' ? (this.objets[cle] || 0) > 0 || (ARMES[cle].colle && !!this.armes[cle]) : !!this.armes[cle]); }
  fiche(cle) { return this.armes[cle] || null; }
  liste() { return Object.keys(ARMES).filter((c) => this.a(c)); }
  /** peut-on s'en servir tout de suite ? */
  utile(cle) { const a = ARMES[cle]; if (!a) return false; if (a.mode === 'melee') return true; if (a.genre === 'lancer') return this.nombre(cle) > 0 || !!a.colle; return (this.armes[cle]?.chargeur || 0) + this.reserve(a.mun) > 0; }
  montre(cle) { const a = ARMES[cle]; return a.genre !== 'lancer' || this.nombre(cle) > 0; }
  nombre(cle) { return this.objets[cle] || 0; }
  reserve(m) { return m ? this.mun[m] || 0 : 0; }
  prend(m, n) { this.mun[m] = Math.max(0, (this.mun[m] || 0) - n); }
  use(cle) { this.objets[cle] = Math.max(0, (this.objets[cle] || 0) - 1); }
  chargeur(cle, n) { if (this.armes[cle]) this.armes[cle].chargeur = n; }
  donne(cle, { munitions = null, accessoires = null, teinte = null, prend = false } = {}) {
    const a = arme(cle); cle = a.cle; if (a.genre === 'lancer') { this.objets[cle] = borne((this.objets[cle] || 0) + (munitions ?? 1), 0, a.max); this.armes[cle] ||= {}; } else if (cle !== 'poing') { const neuve = !this.armes[cle], f = (this.armes[cle] ||= { acc: {}, usure: 0.35 + Math.random() * 0.3 }); if (accessoires) for (const k of [accessoires].flat()) this.monte(cle, k); if (teinte) f.teinte = teinte; if (a.mun) { const A = equipe(cle, f.acc); if (neuve) f.chargeur = A.chargeur; const n = munitions ?? (neuve ? A.chargeur * 2 : A.chargeur); this.ajoute(a.mun, n); } }
    this.S.etats.delete(cle); if (this.S.courante === cle || prend) this.S.prend(cle, false); this.S.affichage?.arme(); return true;
  }
  ajoute(m, n) { m = MUNITIONS[m] ? m : arme(m).mun; if (!m) return 0; const av = this.mun[m] || 0; this.mun[m] = borne(av + n, 0, MUNITIONS[m].max); this.S.affichage?.arme(); return this.mun[m] - av; }
  retire(cle) { cle = arme(cle).cle; delete this.armes[cle]; delete this.objets[cle]; this.S.etats.delete(cle); if (this.S.courante === cle) this.S.prend('poing'); }
  /** arme trouvée par terre */
  ramasse(cle, n = 6) { const a = arme(cle); if (a.genre === 'lancer') { if ((this.objets[a.cle] || 0) >= a.max) return false; return this.donne(a.cle, { munitions: 1 }); } if (!this.a(a.cle)) { this.donne(a.cle, { munitions: a.mun ? n : 0 }); if (a.mun) this.armes[a.cle].chargeur = Math.min(a.chargeur, Math.max(1, n)); this.S.etats.delete(a.cle); if (this.S.courante === 'poing' && this.S.combat?.actif?.()) this.S.prend(a.cle); return true; } return a.mun ? this.ajoute(a.mun, n || 6) > 0 : false; }
  /** accessoire : cle de ACCESSOIRES ; oui = false pour démonter */
  monte(cle, k, fente, oui = true) { const f = this.armes[cle]; if (!f) return; f.acc ||= {}; const q = fente || FENTES[k]; if (oui) f.acc[q] = k; else delete f.acc[q]; this.S.etats.delete(cle); if (this.S.courante === cle) this.S.prend(cle, true); }
  texte(cle) { const a = ARMES[cle]; if (a.mode === 'melee') return ''; if (a.genre === 'lancer') return '× ' + this.nombre(cle); return `${this.armes[cle]?.chargeur ?? 0} | ${this.reserve(a.mun)}`; }
  confisque() { this.armes = { poing: {} }; this.mun = {}; this.objets = {}; this.S.etats.clear(); this.S.etats.set('poing', this.S.etat); this.S.prend('poing', true); this.S.sac.courante = 'poing'; }
  /** armes laissées dans le coffre d'une voiture (clé : plaque) */
  depose(plaque, cle) { if (!this.armes[cle] || cle === 'poing') return false; (this.coffre[plaque] ||= {})[cle] = this.armes[cle]; this.retire(cle); return true; }
  reprend(plaque, cle) { const c = this.coffre[plaque]; if (!c?.[cle]) return false; this.armes[cle] = c[cle]; delete c[cle]; this.S.etats.delete(cle); return true; }
  maj() {}
  sauve() { for (const [k, e] of this.S.etats) if (this.armes[k] && ARMES[k].mun) this.armes[k].chargeur = e.chargeur; return JSON.parse(JSON.stringify({ armes: this.armes, mun: this.mun, objets: this.objets, courante: this.courante, coffre: this.coffre, trousses: this.trousses })); }
  charge(o) { if (!o) return; const net = (q) => Object.fromEntries(Object.entries(q || {}).filter(([k]) => ARMES[k])); this.armes = { poing: {}, ...net(o.armes) }; this.mun = Object.fromEntries(Object.entries(o.mun || {}).filter(([k]) => MUNITIONS[k])); this.objets = net(o.objets); this.coffre = o.coffre || {}; this.trousses = o.trousses || 0; this.courante = ARMES[o.courante] ? o.courante : 'poing'; this.S.etats.clear(); this.S.etats.set('poing', this.S.etat.a.cle === 'poing' ? this.S.etat : (this.S.etats.get('poing') || this.S.etat)); }
}
const FENTES = { point_rouge: 'dessus', lunette: 'dessus', silencieux: 'canon', chargeur_long: 'chargeur', lampe: 'dessous', laser: 'dessous' };
