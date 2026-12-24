// Chargement des modèles à la demande : un fichier par carrosserie, plus la bibliothèque de roues et les accessoires de toit.
// Les niveaux de la circulation (L0, L1, L2) sont rangés dans deux grandes géométries communes ; le modèle détaillé (H) n'est décodé que pour le joueur.
import * as THREE from 'three';
import { litGLB } from './decode.js';
import { mesurePieces } from './debris.js';
import { prepareCoque } from './parties.js';
import { PIECES } from './trame.js';
import FICHES from './fiches.js';
import { aSalle, conducteur, garnit, passagers } from './mannequins.js';
/** centres des optiques avant et arrière, d'après les feux portés par les sommets */
function lampes(m) {
  const P = m.position, C = m.aCanal, S = {}; let zav = -9, zar = 9; for (let i = 0; i < m.n; i++) { const c = C[i * 4], x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (z > zav) zav = z; if (z < zar) zar = z; if (c !== 1 && c !== 3) continue; const k = c + (x > .12 ? 'g' : x < -.12 ? 'd' : 'c'), s = S[k] ||= [0, 0, 0, 0]; s[0] += x; s[1] += y; s[2] += z; s[3]++; }
  const f = (k) => S[k] && S[k].slice(0, 3).map((q) => q / S[k][3]); return { av: [f('1g'), f('1d'), f('1c')].filter(Boolean), ar: [f('3g'), f('3d'), f('3c')].filter(Boolean), zav, zar };
}
/** le même maillage sans une pièce : le disque flou du rotor ne doit pas faire d'ombre */
const sansPiece = (m, nom) => { const p = PIECES.indexOf(nom), I = m.index, k = []; for (let i = 0; i < I.length; i += 3) if (m.aCanal[I[i] * 4 + 2] !== p) k.push(I[i], I[i + 1], I[i + 2]); return { ...m, index: new Uint32Array(k) }; };
export class Chargeur {
  static fiche(n) { return FICHES[n]; }
  /** corps, vitres : réserves communes de la flotte */
  constructor(ctx, corps, vitres) { this.ctx = ctx; this.dossier = (ctx.base || '') + 'assets/vehicules/'; this.corps = corps; this.vitres = vitres; this.M = new Map(); this.roues = {}; this.roues3 = {}; this.toits = {}; this.octets = 0; this.details = new Map(); this.ouvrier = undefined; this.att = new Map(); this.no = 0; }
  /** décode un .glb hors de la boucle du jeu (ouvrier.js) ; sous Node, ou si l'ouvrier manque, ici même. details : false = tout sauf le modèle détaillé, true = lui seul */
  decode(buf, details = false) {
    const ici = () => litGLB(buf, details ? (k) => k.startsWith('H') : (k) => !k.startsWith('H')); if (this.ouvrier === undefined) {
      try { this.ouvrier = this.ctx.ouvrier?.('src/vehicules/ouvrier.js') || null; } catch { this.ouvrier = null; } const w = this.ouvrier; if (w) {
        w.onmessage = ({ data: d }) => { const q = this.att.get(d.n); this.att.delete(d.n); if (!q) return; if (d.erreur) q.ici().then(q.ok, q.ko); else q.ok(d.M); };
        w.onerror = (e) => { e.preventDefault?.(); console.warn('[vehicules] ouvrier', e.message); this.ouvrier = null; for (const q of this.att.values()) q.ici().then(q.ok, q.ko); this.att.clear(); }; } }
    if (!this.ouvrier) return ici(); const n = ++this.no; return new Promise((ok, ko) => { this.att.set(n, { ok, ko, ici }); this.ouvrier.postMessage({ n, buf, details }); });
  }
  async telecharge(nom, priorite = 0) { const u = this.dossier + nom + '.glb', fl = this.ctx.flux || this.ctx.jeu?.flux; const b = await (fl ? fl.telecharge(u, { priorite }) : fetch(u).then((r) => { if (!r.ok) throw new Error(`${u} : ${r.status}`); return r.arrayBuffer(); })); this.octets += b.byteLength; return b; }
  async communs() {
    const [r, a, g] = await Promise.all([this.telecharge('roues', 3), this.telecharge('accessoires', 3).catch(() => null), this.telecharge('voyageurs', 3).catch(() => null)]); if (g) await this.decode(g).then(garnit, (e) => console.warn('[vehicules] voyageurs', e.message)); const R = await this.decode(r); this.bufRoues = R; for (const [k, m] of Object.entries(R)) if (k.endsWith('_2')) this.roues[k.slice(0, -2)] = this.corps.ajoute(m); else if (k.endsWith('_3')) this.roues3[k.slice(0, -2)] = m;
    if (a) for (const [k, m] of Object.entries(await this.decode(a))) this.toits[k] = Object.assign(this.corps.ajoute(m), { tab: m });
  }
  /** ceux qu'on voit à bord : hommes[0] et gens[0] de près, [1] de loin, plusieurs variantes au niveau haut ; sur téléphone, les corps légers partout */
  peuple(m, f) {
    const nv = this.ctx.niveau, fin = nv !== 'legere', N = fin ? (nv === 'moyenne' ? 2 : 3) : 1, range = (fn, max) => { const l = [[], []]; for (let n = 0; n < max; n++) { const p = fin ? fn(f, 'p', n) : fn(f, 'l', n) || fn(f, 'p', n), q = fin ? fn(f, 'l', n) : null; if (!p) break; const a = this.corps.ajoute(p); l[0].push(a); l[1].push(q ? this.corps.ajoute(q) : a); } return l[0].length ? l : null; };
    m.hommes = range(conducteur, N); m.gens = range(passagers, aSalle(f.nom) ? 1 : Math.min(2, N)); if (m.hommes) m.homme = m.hommes[0][0];
  }
  pret(nom) { const m = this.M.get(nom); return m?.pret ? m : null; }
  /** demande un modèle ; le même appel deux fois rend la même promesse */
  demande(nom, priorite = 0) {
    let m = this.M.get(nom); if (m) return m.p; const fiche = FICHES[nom]; if (!fiche) return Promise.reject(new Error('véhicule inconnu : ' + nom)); m = { nom, fiche, pret: false }; this.M.set(nom, m);
    m.p = this.telecharge(nom, priorite).then(async (b) => { m.buf = b; const o = await this.decode(b); m.lampes = lampes(o.L0); m.L0 = this.corps.ajoute(o.L0); m.L1 = this.corps.ajoute(o.L1); m.L2 = this.corps.ajoute(o.L2); if (fiche.helico) m.O = this.corps.ajoute(sansPiece(o.L1, 'mobile4')); if (o.L0_v) m.V0 = this.vitres.ajoute(o.L0_v); this.peuple(m, { nom, ...fiche }); m.coque = prepareCoque({ P: o.L2.position, F: o.L2.index, C: o.L2.aCanal }); m.pieces = mesurePieces(o.L0); m.rayon = Math.hypot(fiche.longueur, fiche.hauteur) / 2 + .3; m.pret = true; return m; }).catch((e) => { this.M.delete(nom); console.warn('[vehicules]', e.message); throw e; });
    return m.p;
  }
  /** modèle détaillé, pour le joueur : { H, H_v } (ou null s'il n'existe pas) ; on garde les quatre derniers */
  dispose() { this.ouvrier?.terminate?.(); this.ouvrier = null; }
  async detail(nom) { if (this.details.has(nom)) { const d = this.details.get(nom); this.details.delete(nom); this.details.set(nom, d); return d; } const p = this.demande(nom, 2).then((m) => (m.fiche.tri.H ? this.decode(m.buf, true) : null)); this.details.set(nom, p); if (this.details.size > 4) this.details.delete(this.details.keys().next().value); return p; }
}
export { FICHES };
