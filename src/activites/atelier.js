// Au garage : quatre améliorations par voiture, achetées dans le panneau de JEU et posées sur la fiche de conduite (vitesse, freins, adhérence, solidité). Seulement sur la voiture du joueur : une voiture empruntée reste comme elle est.
import { euros } from './noyau.js';
export const LOTS = [
  { cle: 'moteur', nom: 'Moteur réveillé', prix: 420, texte: 'Meilleure reprise, un peu plus de vitesse. Il boudait, on lui a parlé.', f: (f) => ({ acc: f.acc * 1.1, puis: f.puis * 1.16, vmax: f.vmax * 1.05 }) },
  { cle: 'freins', nom: 'Freins convaincus', prix: 260, texte: 'Elle s’arrête avant le mur. C’est mieux que pendant.', f: (f) => ({ frein: f.frein * 1.18 }) },
  { cle: 'pneus', nom: 'Pneus de quai', prix: 300, texte: 'Ils tiennent les pavés, même mouillés.', f: (f) => ({ adh: f.adh * 1.07 }) },
  { cle: 'renfort', nom: 'Tôles doublées', prix: 340, texte: 'Les platanes gagnent encore, mais aux points.', f: (f) => ({ casse: f.casse * 0.65, masse: f.masse * 1.04 }) },
];
const TARIF = { citadine: 0.8, utilitaire: 1.1, sportive: 1.7 };
export function creer(jeu, A) {
  const S = { a: {} }; let t = 0, g = null; const voiture = () => jeu.partie?.save?.car || 'berline', a = (m = voiture()) => S.a[m] || {}, prix = (l, m = voiture()) => Math.round((l.prix * (TARIF[m] || 1)) / 10) * 10;
  /** pose les améliorations sur la voiture du joueur ; JEU remet la fiche d'origine à chaque changement de voiture */
  function pose() { const v = jeu.vehicules?.joueur, V = jeu.V; if (!v?.perso || !V?.fiche) return false; const L = LOTS.filter((l) => a(v.modele)[l.cle]), k = L.map((l) => l.cle).join('+'); if ((V.f.ateliers || '') === k) return false; let f = { ...(jeu.parc?.fiche?.(v.modele) || V.f) }; for (const l of L) f = { ...f, ...l.f(f) }; f.ateliers = k; V.fiche(v.modele, f); return true; }
  function achete(cle) { const l = LOTS.find((q) => q.cle === cle), m = voiture(), p = l && prix(l, m); if (!l || a(m)[cle] || A.argent < p) return false; A.paie(-p, 'Atelier'); (S.a[m] ||= {})[cle] = 1; A.fait('atelier'); pose(); jeu.son?.('piece'); jeu.bus.emet('activite', { genre: 'atelier', gagne: true, quoi: cle, voiture: m }); jeu.sauve?.(); return true; }
  const html = () => `<p style="margin:14px 0 6px">À l’atelier</p>${LOTS.map((l) => { const o = a()[l.cle], p = prix(l); return `<button class="lot${o ? ' sel' : ''}" data-am="${l.cle}" ${o || A.argent < p ? 'disabled' : ''}><b>${l.nom}<em>${o ? 'Posé' : euros(p)}</em></b><small>${l.texte}</small></button>`; }).join('')}`;
  /** le panneau du garage est à JEU : on y ajoute nos lignes après « Réparer » */
  function accroche() { const q = globalThis.__game?.garage; if (!q?.dessine || !q.el?.addEventListener) return false; g = q; const d0 = q.dessine.bind(q); q.dessine = () => { d0(); try { q.el.querySelector('[data-g=rep]')?.insertAdjacentHTML('afterend', html()); } catch (e) { console.error('[activités] atelier', e.stack || e); } }; q.el.addEventListener('click', (e) => { const b = e.target.closest?.('[data-am]'); if (!b || b.disabled) return; const y = q.el.scrollTop; if (achete(b.dataset.am)) { q.dessine(); q.el.scrollTop = y; } }); return true; }
  return { S, LOTS, achete, pose, prix, html, get panneau() { return g; }, maj(dt) { if ((t -= dt) > 0) return; t = 0.5; if (!g) accroche(); if (!jeu.J.pied) pose(); }, sauve: () => S, charge: (o) => { S.a = o.a || {}; } };
}
