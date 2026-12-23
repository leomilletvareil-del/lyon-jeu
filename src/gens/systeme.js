// Système MOUVEMENT : monte jeu.acteurs, fait de chacun une cible, relie la foule et le corps du joueur aux événements du jeu.
import { Acteurs } from './acteurs.js';
import { chargePrises } from './prises.js';
import { Panique } from './civils.js';
export async function creer(jeu) {
  const G = jeu.M?.gens; if (!G?.figures?.anims) return { nom: 'gens', maj() {}, dispose() {} };       // version de secours des personnages : jeu/secours/acteurs.js reste en place
  await chargePrises(); const A = new Acteurs(jeu, G), F = G.foule, { bus, entites, J } = jeu; jeu.acteurs = A; G.acteurs = A; const fini = [], sur = (n, f) => { const d = bus?.on(n, f); if (typeof d === 'function') fini.push(d); };
  if (entites) F.relie({ entites, promeut: (p) => A.adopte(p), joueur: J, bus }); let m = null, tTir = -9; const attente = [];
  /** le joueur à pied : ses parties du corps, ses réactions aux coups */
  const lie = () => { const r = jeu.marcheur?.r, E = J?.entite; if (!r?.encaisse || r.vide || !E) return; m = r; m.entite = E; E.parties = (o, d, t) => (J.pied && m.mode !== 'voiture' ? m.parties(o, d, t) : null); E.touche = (c) => { if (J.pied) m.encaisse(c); return false; }; };
  const moi = (e) => e === J?.entite;
  sur('tir', (e) => { const t = jeu.temps || 0; if (t - tTir < 0.2) return; tTir = t; F.alarme(e.x, e.z, { rayon: Math.min(95, (e.bruit || 80) * 0.7) * (e.sourd ? 0.3 : 1), force: 1 }); });
  sur('explosion', (e) => F.alarme(e.x, e.z, { rayon: 115, force: 2 }));
  sur('degats', (e) => { const c = e.cible; if (!c || c.genre === 'vehicule' || c.genre === 'objet' || (e.type !== 'poing' && e.type !== 'lame' && e.type !== 'objet')) return; F.alarme(c.x, c.z, { rayon: e.type === 'lame' ? 16 : 9, force: e.type === 'lame' ? 1 : 0.5 }); });
  sur('renverse', (e) => { if (e.e) F.alarme(e.e.x, e.e.z, { rayon: 15, force: 0.5 }); });
  sur('mort', (e) => { const c = e.cible; if (!c || c.genre === 'vehicule' || c.genre === 'objet' || moi(c)) return; F.alarme(c.x, c.z, { rayon: 15, force: 1 }); attente.push({ c, t: 9 + Math.random() * 8, n: 0 }); if (attente.length > 6) attente.shift(); });
  sur('temoin', (e) => { const p = e.p; if (!p) return; if (e.fait === 'appelle') { if (p.f && F.gens.includes(p)) F.telephone(p, e.duree || 7); else if (p.joue && p.valide) p.joue('telephone', { duree: e.duree || 7 }); } else if (e.fait === 'intimide' && p.f && F.gens.includes(p)) Panique.commence(F, p, J.x, J.z, 1, 'court'); });
  sur('touche', (e) => { if (e.nom === 'vue' && e.bas && !e.annule && J.pied && m && m.mode === 'pied') { m.changeVue(); e.annule = true; } }); // à pied : par-dessus l'épaule ou par ses yeux
  // s'asseoir sur un banc ou une chaise libre
  if (jeu.invites?.ajoute) { const q = jeu.invites.ajoute(() => { if (!m || !J.pied || m.mode !== 'pied' || m.actions.occupe || m.inerte) return null; let b = null, d0 = 1.35; for (const l of F.lieux || []) if ((l.type === 'banc' || l.type === 'terrasse') && !l.p) { const d = Math.hypot(l.x - m.x, l.z - m.z); if (d < d0) { d0 = d; b = l; } } return b && { texte: 'S’asseoir', d: d0 + 0.6, priorite: -1, action: () => { b.p = { lieu: b, assis: true }; m.actions.assied({ x: b.x, z: b.z, y: b.y ?? jeu.W.h(b.x, b.z, m.y), cap: b.cap || 0 }, b.type === 'banc' ? 'assis2' : 'attable'); m.actions.quandFini = () => { b.p = null; }; } }; }); if (typeof q === 'function') fini.push(q); }
  /** quelqu'un vient en aide à un corps au sol quand le calme est revenu */
  const secours = (dt) => { for (let i = attente.length - 1; i >= 0; i--) { const q = attente[i], c = q.c; if ((q.t -= dt) > 0) continue; if (F.zone && Math.hypot(F.zone.x - c.x, F.zone.z - c.z) < F.zone.r + 10) { q.t = 5; continue; } attente.splice(i, 1); if (!c.acteur || c.acteur.parti) continue; let b = null, d0 = 26; for (const p of F.gens) { const d = Math.hypot(p.x - c.x, p.z - c.z); if (d < d0 && !p.pan && p.etat !== 'assis' && !p.f.inf.age) { d0 = d; b = p; } } const a = b && A.adopte(b); if (a) { a.civil.blesse = c; a.civil.de = null; a.civil.passe('aide'); } } };
  /** l'arme pointée sur quelqu'un : mains en l'air ; autour, on recule */
  let tV = 0, tA = 0; const tientEnJoue = (dt) => {
    if ((tV -= dt) > 0) return; tV = 0.2; tA -= 0.2; if (!m || !J.pied || m.vis.k < 0.6 || !m.prise || ['lame', 'batte', 'lancer'].includes(m.prise.tenue)) return; const vu = (x, z) => !jeu.W.voit || jeu.W.voit(m.x, m.z, x, z), cone = (x, z, l) => { const d = Math.hypot(x - m.x, z - m.z), a = Math.atan2(x - m.x, z - m.z) - m.camCap; return d < l && Math.cos(a) > 0.9 && Math.abs(Math.sin(a)) * d < 0.55 ? d : 99; };
    let b = null, d0 = 13; for (const p of F.gens) { if (p.pan?.mode === 'couche' || p.etat === 'assis') continue; const d = cone(p.x, p.z, d0); if (d < d0 && vu(p.x, p.z)) { d0 = d; b = p; } } for (const a of A.liste) if (a.civil && a.valide) { const d = cone(a.x, a.z, d0); if (d < d0 && vu(a.x, a.z)) { d0 = d; b = a; } }
    if (b) { const a = b.civil ? b : p0(b) ? A.adopte(b) : null; if (a) { a.civil.tiens(J.entite); bus.emet('en_joue', { e: a.entite }); } } if (tA <= 0) { tA = 3; F.alarme(m.x, m.z, { rayon: 11, force: 0.7 }); }
  }; const p0 = (p) => p.k > 0.25 || !p.pan; // un sur quatre détale quand même
  /** Terrasses et files d'attente : relues dès que les boutiques du quartier arrivent, puis quand on avance ou que l'heure tourne. */
  let nP = '', tP = 0, files = []; if (typeof jeu.attente === 'function') { const f0 = jeu.attente; jeu.attente = (l) => f0([...l.filter((a) => a.type !== 'file'), ...files]); } const FILES = { boulangerie: [[7, 9.6], [11.6, 14], [16.4, 19.2]], glacier: [[14, 19]] }; const places = (dt) => {
    if ((tP -= dt) > 0) return; tP = 1.2; const B = jeu.M?.boutiques, W = jeu.W; if (!B?.terrasses || typeof jeu.attente !== 'function') return; const h = jeu.heure ?? 14, k = Math.floor(h * 2), l = B.terrasses(J.x, J.z, 90), P = B.portes ? B.portes(J.x, J.z, 80) : [], c = `${l.length}_${P.length}_${k}_${Math.round(J.x / 30)}_${Math.round(J.z / 30)}`; if (c === nP) return; nP = c; files = [];
    for (const p of P) { const H = FILES[p.genre]; if (!H || p.ouvert === false || !H.some(([a, b]) => h >= a && h < b)) continue; const u = Math.abs(Math.sin(p.x * 12.9898 + p.z * 78.233) * 43758.5453) % 1, n = 2 + Math.floor(u * 5), s = Math.sin(p.cap), q = Math.cos(p.cap); // la file part de la porte et longe la façade
      for (const cote of u > 0.5 ? [1, -1] : [-1, 1]) { const L = []; for (let i = 0; i < n; i++) { const a = i === 0 ? 0 : cote * (0.35 + i * 0.78), e = i === 0 ? 0.95 : 1.05 + 0.10 * Math.sin(i * 2.3 + u * 9), x = p.x + q * a + s * e, z = p.z - s * a + q * e; if (W.batimentA?.(x, z) || !F.degage(x, z, 0.3)) break; const d = i ? Math.atan2(L[i - 1].x - x, L[i - 1].z - z) : p.cap + Math.PI; L.push({ x, z, cap: d, type: 'file' }); } if (L.length === n || L.length > 2) { files.push(...L); break; } } }
    jeu.attente(l); };
  return { nom: 'gens', acteurs: A, foule: F, maj(dt) { places(dt); if (!m) lie(); else if (J.pied) { const E = J.entite; E.h = m.inerte ? 0.5 : (1.78 - 0.5 * m.acc) * m.fig.ech; } secours(dt); tientEnJoue(dt); A.maj(dt); }, dispose() { for (const f of fini) f(); A.dispose(); } };
}
