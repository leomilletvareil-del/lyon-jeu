// Bruits du joueur et du monde : pas selon la matière, portières, chocs, verre, corps, cris, tonnerre. Prend la place des sons calculés du jeu (jeu.son('pas'), …) quand l'enregistrement existe ; sinon rend la main.
import { borne } from './mixage.js';
const SOLS = [[/gravier|gore|stabil|sable|terre/, 'pas_gravier'], [/herbe|gazon|pelouse/, 'pas_herbe'], [/pav|galet|calade|moellon/, 'pas_pave'], [/bois|platelage|deck|parquet/, 'pas_bois'], [/metal|acier|grille|tole|fonte/, 'pas_metal'], [/marbre|carrel/, 'pas_carrelage'], [/feuille/, 'pas_feuilles'], [/eau/, 'pas_eau']];
const SALLES = [[/traboule|cour_|galerie|cave|carriere|chambre/, 'pave'], [/metro|gare|hopital|commissariat|superette|banque|salon|barbier|meche|tatoueur|musee|crampon|salle_sport/, 'carrelage'], [/garage|entrepot|armurerie|quincaillerie/, 'beton']];      // sol des lieux qui ne le disent pas
export class Effets {
  constructor(jeu, sys) { this.jeu = jeu; this.sys = sys; this.B = sys.banque; this.pied = 0; this.fins = []; const on = (n, f) => this.fins.push(jeu.bus.on(n, (e) => { if (this.sys.mix && !this.sys.muet) f(e); })), B = this.B, J = () => jeu.J.entite, chez = (e) => ({ x: e.x, y: e.y ?? jeu.camera.position.y, z: e.z });
    on('vitre', (e) => { B.joue('verre_casse', { ...chez(e), v: 1, r: 12, echo: 0.4 }); if ((e.L || 1) * (e.H || 1) > 1.5) B.joue('verre_tombe', { ...chez(e), v: 0.6, r: 8, retard: 0.35, echo: 0.3 }); });
    on('tonnerre', (e) => sys.apres(e.delai || 0, () => B.joue((e.distance || 2000) < 1400 ? 'tonnerre' : 'tonnerre_loin', { v: 0.5 + 0.8 * (e.force ?? 0.6), pan: Math.random() - 0.5, coupe: 12000 / (1 + (e.distance || 1500) / 700), dest: 'lieux', echo: 0.5 })));
    on('cri', (e) => { const f = /f|w/i.test(String(e.sexe || e.e?.sexe || '')[0] || ''), n = e.genre === 'coup' ? (f ? 'effort_femme' : 'effort_homme') : f ? 'cri_femme' : 'cri_homme'; B.joue(n, { ...chez(e), v: e.genre === 'peur' ? 0.75 : 0.6, r: 11, echo: 0.4, vite: 0.93 + ((e.e?.id ?? Math.random() * 7) % 7) * 0.024 }); });
    on('plouf', (e) => B.joue('plouf', { ...chez(e), v: borne(0.4 + (e.force || 1) * 0.15, 0.3, 1.2), r: 14, echo: 0.3 }));
    on('bouscule', (e) => { const p = e.e || e; if (p?.x !== undefined) B.joue('tissu', { ...chez(p), v: 0.5, r: 4 }); });
    on('renverse', (e) => { const p = e.e || e.v; if (p) { B.joue('coup_poing', { ...chez(p), v: 0.9, r: 12, vite: 0.75 }); B.joue('corps_tombe', { ...chez(p), v: 0.8, r: 10, retard: 0.25 }); } });
    on('mort', (e) => { const c = e.cible; if (c?.x !== undefined && c.genre !== 'vehicule') B.joue('corps_tombe', { ...chez(c), v: 0.6, r: 8, retard: 0.35 }); });
    on('entre', () => B.joue('porte_bois', { v: 0.4, echo: 0.3 })); on('quitte', () => B.joue('porte_bois', { v: 0.35, echo: 0.3 }));
    on('photo', () => B.joue('photo', { v: 0.5 })); on('argent', (e) => { if (e.delta && !jeu.sceneActive) B.joue('piece', { v: 0.28 }); }); void J; }
  /** un son demandé par son nom (jeu.son(nom, …)) ; vrai si on l'a pris */
  prend(nom, ...a) {
    const B = this.B, j = this.jeu, s = this.sys; if (!s.mix || !B.som || s.muet) return false; const o = (n, q) => { if (!B.a(n)) return false; B.joue(n, q); return true; };
    switch (nom) {
      case 'pas': return this.pas(a[0] || 1.4); case 'portiere': return B.a('portiere') && (B.joue('portiere_ouvre', { v: 0.55, echo: 0.2 }), B.joue('portiere', { v: 0.8, retard: 0.42, echo: 0.3 }), true); case 'demarre': return o('moteur_demarre', { v: 0.55, duree: 1.7, montee: false, jeuH: 0.03 });
      case 'choc': { const f = a[0] || 0.3; return f > 0.45 ? o('choc_tole', { v: 0.5 + f * 0.7, echo: 0.5 }) && (f > 0.75 && B.joue('verre_tombe', { v: 0.5, retard: 0.15 }), true) : o('choc_leger', { v: 0.4 + f * 1.1, echo: 0.3 }); } case 'metal': return o('tole_tombe', { v: 0.6, echo: 0.4 }); case 'pneu': return a.length > 1 ? o('crevaison', { x: a[0], z: a[1], v: 0.9, r: 12 }) : o('crevaison', { v: 0.8 });
      case 'plouf': return o('plouf', { v: 1, echo: 0.3 }); case 'piece': return true;                                              // l'événement « argent » s'en charge
      case 'klaxon': if (a.length < 2 || a[1] === undefined) return o('klaxon', { v: a[0] || 0.4, pan: Math.random() * 1.4 - 0.7, coupe: 3000, echo: 0.6 }); return a[2] === 'velo' ? o('sonnette_velo', { x: a[0], z: a[1], v: 0.5, r: 9 }) : o(/bus|camion/.test(a[2] || '') ? 'klaxon_camion' : 'klaxon', { x: a[0], z: a[1], v: 0.75, r: 17, echo: 0.6 }); case 'klaxonMoi': return j.J.modele === 'velo' ? o('sonnette_velo', { v: 0.5 }) : false;
      case 'verre': return o('trinque', { v: 0.6, echo: 0.2 }); case 'bouchon': return o('bouchon', { v: 0.7, echo: 0.2 }); case 'interrupteur': s.S.ton?.(1250, 0, 0.02, { type: 'square', v: 0.09 }); return o('choc_bois', { v: 0.55, vite: 1.5, echo: 0.5 }); case 'clic': s.S.ton?.(2600, 0, 0.016, { type: 'square', v: 0.08 }); s.S.ton?.(1900, 0.09, 0.02, { type: 'square', v: 0.07 }); return true; // menottes
      case 'porte': return o('porte_bois', { v: 0.6, echo: 0.3 }); case 'sirene': return o('sirene_deux_tons', { v: 0.5, duree: 7, pan: 0.4, coupe: 5000, echo: 0.5 }); case 'explosion': return o('explosion', { v: 0.4 + (a[0] ?? 0.6), echo: 0.8 }); case 'vent': return o('amb_vent_haut', { v: 0.9, duree: 6 }); case 'eau': return o('verse', { v: 0.6 }); case 'feu': return o('feu', { v: 0.6, duree: 5 });
      case 'cloches': return o('cloches_volee', { v: 0.55, duree: 14, coupe: 3200, echo: 0.7, pan: -0.3 }); case 'metro': return o('metro_arrive', { v: 0.7, duree: 12, echo: 0.6 });
      default: return false;
    }
  }
  /** le sol sous les pieds : la salle, sinon ce que le jeu sait de la rue (W.matiereSol : pavés, gore, herbe, bois, dalle, asphalte…) */
  matiere() { const j = this.jeu, J = j.J, W = j.W, S = W.salle, m = S ? String(S.matiereSol || S.sol || SALLES.find(([r]) => r.test(J.salle || ''))?.[1] || 'bois') : String(W.matiereSol?.(J.x, J.z) || ''); for (const [r, n] of SOLS) if (r.test(m)) return n; return 'pas_beton'; }
  /** un pas : la matière, l'allure, le pied gauche ou droit, l'eau par temps de pluie */
  pas(v) {
    const B = this.B, j = this.jeu; let n = this.matiere(); if (!B.a(n)) n = 'pas_beton'; if (!B.a(n)) return false; const y = j.J.y ?? 0, dy = Math.abs(y - (this.y0 ?? y)); this.y0 = y; if (dy > 0.19 && dy < 1 && !j.W.salle && B.a('pas_escalier')) n = 'pas_escalier'; /* on a monté ou descendu une marche depuis le pas d'avant */ const c = j.marcheur?.r?.mode === 'accroupi' || j.J.accroupi, f = c ? 0.16 : borne(0.26 + v * 0.085, 0.24, 0.85); this.pied ^= 1; B.joue(n, { v: f, pan: this.pied ? 0.12 : -0.12, echo: 0.16, vite: v > 3.6 ? 1.06 : 1, coupe: c ? 2600 : 0 }); if ((j.R?.ambiance?.mouille || 0) > 0.5 && !j.W.salle && Math.random() < 0.6) B.joue('pas_eau', { v: f * 0.45, pan: this.pied ? 0.12 : -0.12 }); if (Math.random() < 0.22) B.joue('tissu', { v: 0.07 }); return true;
  }
  /** les pas des passants les plus proches : chacun son allure, on les entend arriver derrière soi */
  maj(dt) {
    const B = this.B, j = this.jeu, c = j.camera.position, A = j.marcheur?.r?.actions; if (A && A.bruit !== this.reception) A.bruit = this.reception ||= (v) => { if (!this.sys.mix || this.sys.muet || !B.som) return; const n = this.matiere(), f = borne(Math.abs(v || 3) / 9, 0.2, 1); B.joue(B.a(n) ? n : 'pas_beton', { v: 0.4 + f * 0.6, vite: 0.82, echo: 0.3 }); if (f > 0.55) B.joue('corps_tombe', { v: f * 0.6, vite: 1.1, echo: 0.2 }); B.joue('tissu', { v: 0.2 }); }; /* réception d'un saut */
    if (!B.som || !j.J.pied) return; if ((this.tG = (this.tG || 0) - dt) <= 0) { this.tG = 0.3; const F = j.M?.gens?.foule; this.pres = (F?.proches?.(c.x, c.z, 9) || []).filter((p) => p.v > 0.5 && !p.lieu).slice(0, 5); this.sol2 = this.matiere(); if (!B.a(this.sol2)) this.sol2 = 'pas_beton'; }
    for (const p of this.pres || []) { if (!(p.v > 0.5)) continue; const n = (this.phases ||= new WeakMap()).get(p) ?? Math.random(), q = n + (p.v * dt) / (0.55 + p.v * 0.16); if (q >= 1) B.joue(this.sol2, { x: p.x, y: (p.y || 0) + 0.1, z: p.z, v: 0.15 + p.v * 0.07, r: 2.6, vite: 0.92 + ((p.av || 3) % 5) * 0.05 }); this.phases.set(p, q % 1); }
  }
  dispose() { for (const f of this.fins) f(); }
}
