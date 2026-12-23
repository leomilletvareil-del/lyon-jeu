// Stand de tir, au sous-sol des armuriers : cinq épreuves, médailles, records, réputation. L'arme et les balles sont prêtées ; ni témoins ni police.
//   S.stand.choisit(lieu)   S.stand.debut(cle, repere)   repere = { x, y, z, cap } du pas de tir (les cibles sont devant, à 6..12 m)
import * as THREE from 'three';
import { ARMES, equipe } from './catalogue.js';
import { svg } from './icones.js';
const al = (a, b) => a + Math.random() * (b - a), MEDAILLES = ['', 'bronze', 'argent', 'or'], GAIN = [0, 60, 140, 300];
/** façon de présenter les cibles : dt entre deux, vie d'une cible (s), taille (rayon ou demi-largeur, hauteur), en même temps */
const JEU = { fixe: { vie: [2.0, 1.15], vague: 1, l: 0.25, h: 0.80 }, mobile: { vie: [2.3, 2.3], vague: 1, l: 0.25, h: 0.80, rail: true }, rafale: { vie: [2.4, 1.7], vague: 3, l: 0.25, h: 0.80 }, pompe: { vie: [2.2, 2.2], vague: 1, l: 0.085, h: 0.17, vol: true }, loin: { vie: [5.5, 4.2], vague: 1, l: 0.045, h: 0.09, mire: true } };
export class Stand {
  constructor(S) { this.S = S; this.en = null; this.pool = []; }
  branche(I, cle) { this.I = I; I.service(cle, 'stand', () => (this.en ? null : { texte: 'Stand de tir', action: () => this.choisit({ cle }) })); }
  choisit(l) {
    const S = this.S, B = S.boutique, ui = S.jeu.ui; let b = null; const L = () => B.epreuves.map((e) => { const r = B.records[e.cle]; return { cle: e.cle, nom: e.nom, detail: `${ARMES[e.arme].nom}, ${e.cibles} cibles en ${e.temps} s. ` + (r?.points ? `Record : ${r.points}${r.medaille ? ', ' + MEDAILLES[r.medaille] : ''}.` : `Bronze dès ${e.bronze}.`), prix: 20, groupe: 'Épreuves', svg: svg(e.arme, 64) }; });
    b = ui.boutique?.({ titre: 'Stand de tir', sous: 'Arme et balles prêtées', articles: L(), achete: (c) => { const p = this.I?.point(l.cle, 'stand'); if (!p || !B.paie(20, 'stand de tir')) return false; b?.ferme?.(); this.debut(c, p); return true; } }); return b;
  }
  debut(cle, p) {
    const S = this.S, e = S.boutique.epreuves.find((x) => x.cle === cle); if (!e || this.en) return false; const s = Math.sin(p.cap), c = Math.cos(p.cap); this.en = { e, J: JEU[cle], p, f: [s, c], g: [c, -s], t: -3, n: 0, points: 0, l: [], attente: 0, avant: S.instantane(), dit: '' }; S.exercice = true;
    S.donne(e.arme, { munitions: 0, prend: true }); if (cle === 'loin') S.sac.monte(e.arme, 'lunette'); const J = S.jeu.J; S.jeu.joueur?.tp?.(p.x, p.z, p.cap, { pied: true, y: p.y }); if (S.corps) { S.corps.camCap = p.cap; S.corps.camTan = -0.03; } void J; S.jeu.ui.toast?.(`${e.nom} : ${e.cibles} cibles`); return true;
  }
  fin(abandon = false) {
    const E = this.en, S = this.S; if (!E) return; this.en = null; S.exercice = false; for (const c of E.l) this.ote(c); S.jeu.ui.chrono?.(null); S.restaure(E.avant); if (abandon) { S.jeu.ui.toast?.('Épreuve abandonnée'); return; }
    const av = S.boutique.records[E.e.cle]?.medaille || 0, r = S.boutique.note(E.e.cle, E.points), g = r.medaille > av ? GAIN[r.medaille] - GAIN[av] : 0; if (g) S.boutique.paie(-g, 'stand de tir'); S.jeu.ui.toast?.(`${E.points} sur ${E.e.cibles}${r.medaille ? `, médaille ${r.medaille === 1 ? 'de bronze' : r.medaille === 2 ? 'd’argent' : 'd’or'}` : ', pas de médaille'}${r.record ? ', record battu' : ''}`); S.bus.emet('stand', { epreuve: E.e.cle, points: E.points, medaille: r.medaille, record: r.record }); return r;
  }
  maj(dt) {
    const E = this.en; if (!E) return; const S = this.S, J = S.jeu.J, { e, J: K } = E; E.t += dt; if (!J.pied || J.entite.mort || Math.hypot(J.x - E.p.x, J.z - E.p.z) > 3.2) return this.fin(true); const a = S.etat.a; if (a.mun) S.sac.mun[a.mun] = Math.max(S.sac.mun[a.mun] || 0, a.chargeur * 2);
    const reste = Math.max(0, e.temps - Math.max(0, E.t)), dit = E.t < 0 ? `${Math.ceil(-E.t)}` : `${Math.floor(reste / 60)}:${String(Math.floor(reste % 60)).padStart(2, '0')}`; S.jeu.ui.chrono?.(dit, `${E.points} touchées, ${e.cibles - E.n} à venir`, reste < 8 && E.t > 0); if (E.t < 0) return;
    if (E.n < e.cibles && reste > 0 && (E.attente -= dt) <= 0 && E.l.filter((c) => !c.touchee).length < K.vague) { const k = E.n / e.cibles, vie = K.vie[0] + (K.vie[1] - K.vie[0]) * k; for (let i = 0; i < Math.min(K.vague, e.cibles - E.n); i++) this.montre(E, vie, i); E.n += Math.min(K.vague, e.cibles - E.n); E.attente = K.vol ? 0.5 : K.vague > 1 ? 0.35 : al(0.15, 0.45); }
    for (let i = E.l.length - 1; i >= 0; i--) { const c = E.l[i]; this.anime(c, dt); if (c.fini) { this.ote(c); E.l.splice(i, 1); } } if ((E.n >= e.cibles && !E.l.length) || reste <= 0) this.fin();
  }
  /** place : u = côté (m), d = profondeur (m), h = hauteur du bas */
  montre(E, vie, i) {
    const S = this.S, K = E.J, d = K.mire ? al(11, 12.4) : K.vol ? al(6.5, 9) : al(6.5, 12), large = K.vol ? 2.4 : 2.0, u = K.vague > 1 ? (i - 1) * 1.35 + al(-0.3, 0.3) : al(-large, large), c = { d, u, bas: K.mire ? al(0.9, 1.8) : 0.55, t: 0, vie, K, vu: 0, touchee: 0, vx: 0, vh: 0, o: null }; if (K.rail) { const s = Math.random() < 0.5 ? 1 : -1; c.u = -s * 2.6; c.vx = s * E.e.vitesse; } if (K.vol) { const s = Math.random() < 0.5 ? 1 : -1; c.u = -s * 2.7; c.vx = s * al(2.2, 3.2); c.bas = 0.6; c.vh = al(4.4, 5.3); }
    const x = c.ent = { genre: 'cible', camp: 'cible', x: 0, y: 0, z: 0, r: 0.6, h: 2, vie: 1, vieMax: 1, mort: false, parties: (o, v, tm) => this.perce(c, E, o, v, tm), touche: (coup) => { this.surCoup(c, E, coup); return true; } }; this.pose(c, E); S.entites.ajoute(x); E.l.push(c); if (S.image) this.dessine(c, E); S.son.joue('pompe', x.x, x.y + 1, x.z, { doux: true });
  }
  pose(c, E) { const { p, f, g } = E, x = c.ent; x.x = p.x + f[0] * c.d + g[0] * c.u; x.y = p.y; x.z = p.z + f[1] * c.d + g[1] * c.u; }
  /** la balle traverse-t-elle le panneau (ou le disque) ? */
  perce(c, E, o, v, tm) { if (c.touchee || c.vu < 0.5) return null; const { f, g } = E, x = c.ent, n = v.x * f[0] + v.z * f[1]; if (Math.abs(n) < 0.05) return null; const t = ((x.x - o.x) * f[0] + (x.z - o.z) * f[1]) / n; if (t < 0 || t > tm) return null; const u = (o.x + v.x * t - x.x) * g[0] + (o.z + v.z * t - x.z) * g[1], h = o.y + v.y * t - x.y - c.bas, K = c.K, ok = K.vol || K.mire ? Math.hypot(u, h - K.h / 2) < K.h / 2 + 0.012 : Math.abs(u) < K.l && h > 0 && h < K.h && (h < K.h * 0.72 || Math.abs(u) < 0.11); return ok ? { t, partie: 'cible', nx: -f[0], ny: 0, nz: -f[1] } : null; }
  surCoup(c, E, coup) { if (c.touchee || this.en !== E) return; c.touchee = 0.001; E.points++; const S = this.S; S.effets.impact?.({ x: coup.x, y: coup.y, z: coup.z, nx: -E.f[0], ny: 0.1, nz: -E.f[1], matiere: c.K.vol ? 'brique' : 'bois' }, 0.7); S.son.joue('douille', coup.x, coup.y, coup.z); if (c.K.vol) { S.R?.particules?.emet?.('eclats_brique', { x: coup.x, y: coup.y, z: coup.z, nx: 0, ny: 1, nz: 0, n: 1.6 }); c.fini = true; } }
  anime(c, dt) { const K = c.K, E = this.en; c.t += dt; if (c.touchee) { c.touchee += dt; c.vu = Math.max(0, 1 - c.touchee / 0.16); if (c.touchee > 0.18) c.fini = true; } else { c.vu = Math.min(1, c.t / 0.12) * Math.min(1, Math.max(0, (c.vie - c.t) / 0.12)); if (c.t > c.vie) c.fini = true; } c.u += c.vx * dt; if (K.vol) { c.vh -= 9.81 * dt; c.bas += c.vh * dt; if (c.bas < 0.02) c.fini = true; } if (E) this.pose(c, E); const o = c.o; if (o && E) { o.position.set(c.ent.x, c.ent.y + c.bas, c.ent.z); if (K.vol) o.rotation.set(1.25, E.p.cap + c.t * 9, 0); else { o.rotation.y = E.p.cap + Math.PI; o.children[0].rotation.x = (1 - c.vu) * 1.5; } } }
  ote(c) { this.S.entites.retire(c.ent); if (c.o) { c.o.visible = false; c.o.userData.libre = true; c.o = null; } }
  dessine(c, E) {
    const g = c.K.vol ? 'disque' : c.K.mire ? 'mire' : 'homme'; let o = this.pool.find((q) => q.userData.libre && q.userData.g === g); if (!o) { o = new THREE.Group(); const M = this.matiere(g), K = c.K, m = new THREE.Mesh(g === 'disque' ? new THREE.CylinderGeometry(0.085, 0.085, 0.022, 24) : g === 'mire' ? new THREE.CircleGeometry(0.045, 32) : new THREE.PlaneGeometry(0.62, 0.86), M); if (g !== 'disque') m.geometry.translate(0, K.h / 2, 0); m.castShadow = true; o.add(m); o.userData.g = g; this.S.ctx.scene.add(o); this.pool.push(o); } o.userData.libre = false; o.visible = true; c.o = o; this.anime(c, 0); void E;
  }
  matiere(g) {
    this.M ||= {}; if (this.M[g]) return this.M[g]; let map = null; if (g !== 'disque') { const c = document.createElement('canvas'); c.width = 248; c.height = 344; const x = c.getContext('2d'); if (g === 'homme') { x.fillStyle = '#e9e2cf'; x.fillRect(0, 0, 248, 344); x.fillStyle = '#17181a'; x.beginPath(); x.ellipse(124, 62, 38, 46, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(96, 96); x.quadraticCurveTo(30, 116, 24, 190); x.lineTo(24, 344); x.lineTo(224, 344); x.lineTo(224, 190); x.quadraticCurveTo(218, 116, 152, 96); x.fill(); x.strokeStyle = '#e9e2cf'; x.lineWidth = 2.5; for (const r of [18, 42, 68]) { x.beginPath(); x.ellipse(124, 208, r, r * 1.25, 0, 0, 7); x.stroke(); } x.fillStyle = '#c8452e'; x.beginPath(); x.arc(124, 208, 9, 0, 7); x.fill(); } else { for (const [r, k] of [[172, '#f1ecdd'], [130, '#17181a'], [88, '#f1ecdd'], [46, '#c8452e']]) { x.fillStyle = k; x.beginPath(); x.ellipse(124, 172, r * 0.72, r, 0, 0, 7); x.fill(); } } map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; }
    const m = new THREE.MeshStandardMaterial({ name: 'cible_' + g, map, color: g === 'disque' ? 0xd9622a : 0xffffff, roughness: 0.85, metalness: 0, side: THREE.DoubleSide }); this.S.ctx.mat.prepare(m, { interieur: true }); return (this.M[g] = m);
  }
  dispose() { if (this.en) this.fin(true); for (const o of this.pool) o.removeFromParent(); for (const m of Object.values(this.M || {})) { m.map?.dispose(); m.dispose(); } }
}
void equipe;
