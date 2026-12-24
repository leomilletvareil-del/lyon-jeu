// Tout Lyon : murs, immeubles, escaliers, commerces et raccords des rues, secteur de 512 m par secteur autour du joueur. Rien n'est dessiné ici.
//   données : public/assets/jeu/s/s_I_J.pk (src/jeu/donnees/secteurs.py) ; relief fin : ville/relief/r_I_J.pk
import { Paquet } from '../core/paquet.js';
import { TX0, TZ0, COTE_SECTEUR as COTE } from '../core/const.js';
import { pointSur } from './outils.js';

const PRES = 850, LOIN = 1300, t = [0, 0, 0, 0], RIEN = [];
export const cleSecteur = (x, z) => Math.floor((x - TX0) / COTE) + '_' + Math.floor((z - TZ0) / COTE);
export const boite = (p) => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { if (p[i] < x0) x0 = p[i]; if (p[i] > x1) x1 = p[i]; if (p[i + 1] < z0) z0 = p[i + 1]; if (p[i + 1] > z1) z1 = p[i + 1]; } return [x0, z0, x1, z1]; };

/** polygones rangés par case de 64 m */
export class Grille {
  constructor(cote = 64) { this.c = cote; this.m = new Map(); }
  cle(i, j) { return (i + 5000) * 10000 + j + 5000; }
  mets(o, x0, z0, x1, z1) { const c = this.c; for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) { const k = this.cle(i, j); let a = this.m.get(k); if (!a) this.m.set(k, (a = [])); a.push(o); } }
  ote(o, x0, z0, x1, z1) { const c = this.c; for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) { const k = this.cle(i, j), a = this.m.get(k); if (!a) continue; const q = a.indexOf(o); if (q >= 0) { a[q] = a[a.length - 1]; a.pop(); } if (!a.length) this.m.delete(k); } }
  a(x, z) { return this.m.get(this.cle(Math.floor(x / this.c), Math.floor(z / this.c))) || RIEN; }
  dans(x0, z0, x1, z1) { const s = new Set(), c = this.c; for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) { const a = this.m.get(this.cle(i, j)); if (a) for (const o of a) s.add(o); } return s; }
}

/** lit une emprise d'immeuble dans le tableau compact ; rend { trou, h, y0, p } et la position suivante dans lit.i */
export function lit(bat, i, ox = 0, oz = 0) { const m = bat[i++], trou = (m & 0x4000) > 0, n = m & 0x3fff, h = bat[i++] / 10, y0 = bat[i++] / 10, p = new Float32Array(n * 2); for (let k = 0; k < n * 2; k += 2) { p[k] = ox + bat[i++] / 10; p[k + 1] = oz + bat[i++] / 10; } lit.i = i; return { trou, h, y0, p }; }

export class Secteurs {
  constructor(W, { base = '', flux, index }) {
    this.W = W; this.base = base; this.flux = flux; this.S = new Map(); this.x = 1e9; this.z = 1e9; const sols = new Set((index.secteurs('sol/t') || []).map(([i, j]) => i + '_' + j)); /* on ne joue que là où le sol est dessiné : le relief va plus loin */ this.liste = new Set(index.secteurs('relief/r').map(([i, j]) => i + '_' + j).filter((k) => !sols.size || sols.has(k))); this.E = new Map(); this.quandMonte = []; this.quandDemonte = [];
    for (const e of W.edges) { const v = new Set(), n = Math.max(1, Math.ceil(e.len / 40)); for (let i = 0; i <= n; i++) { pointSur(e.pts, e.cum, (e.len * i) / n, t); v.add(cleSecteur(t[0], t[1])); } e.sect = [...v]; for (const k of v) { let l = this.E.get(k); if (!l) this.E.set(k, (l = [])); l.push(e); } }
  }
  /** ce point est-il dans la ville ? */
  dedans(x, z) { return this.liste.has(cleSecteur(x, z)); }
  la(k) { return !this.liste.has(k) || this.S.get(k)?.la === true; }
  /** suit le joueur : charge devant, libère derrière */
  maj(x, z) {
    if (Math.hypot(x - this.x, z - this.z) < 60) return; this.x = x; this.z = z; this.voulus(x, z, PRES, (k) => this.demande(k)); for (const [k, q] of this.S) if (Math.hypot(Math.max(0, Math.abs(q.x - x) - COTE / 2), Math.max(0, Math.abs(q.z - z) - COTE / 2)) > LOIN) this.oublie(k, q); this.W.relief.libere?.(x, z, LOIN + 150);
  }
  voulus(x, z, r, f) { const a = Math.floor((x - r - TX0) / COTE), b = Math.floor((x + r - TX0) / COTE), c = Math.floor((z - r - TZ0) / COTE), d = Math.floor((z + r - TZ0) / COTE); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const cx = TX0 + (i + 0.5) * COTE, cz = TZ0 + (j + 0.5) * COTE; if (Math.hypot(Math.max(0, Math.abs(cx - x) - COTE / 2), Math.max(0, Math.abs(cz - z) - COTE / 2)) <= r && this.liste.has(i + '_' + j)) f(i + '_' + j, i, j); } }
  /** attend que tout soit là autour d'un point */
  async pret(x, z, r = 320) { const l = []; this.voulus(x, z, r, (k) => l.push(this.demande(k))); await Promise.all(l); }
  demande(k) { let q = this.S.get(k); if (q) return q.p; const [i, j] = k.split('_').map(Number); q = { k, i, j, x: TX0 + (i + 0.5) * COTE, z: TZ0 + (j + 0.5) * COTE, la: false, fini: false, ids: [], im: [], marches: [], com: [] }; this.S.set(k, q); q.p = this.charge(q).catch((e) => { if (e?.name !== 'AbortError') console.warn('[jeu] secteur', k, e.message); }); return q.p; }
  async charge(q) {
    const o = { x: q.x, z: q.z }, [buf] = await Promise.all([this.flux.telecharge(`${this.base}assets/jeu/s/s_${q.k}.pk`, { ...o, cle: 'jeu:' + q.k, priorite: 1 }).catch(() => null), this.W.relief.prepare(q.x, q.z, 10)]); if (q.fini) return;
    let bat = null, infos = null; if (buf) { const pk = new Paquet(buf); bat = new Int16Array(await pk.bin('bat')); infos = await pk.json('infos'); } if (q.fini) return; await this.flux.tache(() => this.monte(q, bat, infos), { ...o, nom: 'jeu' });
  }
  *monte(q, bat, infos) {
    const W = this.W, ox = q.x - COTE / 2, oz = q.z - COTE / 2; let n = 0, o = null, rang = -1; W.oublieSol?.();
    if (bat) for (let i = 0; i < bat.length;) {
      const b = lit(bat, i, ox, oz); i = lit.i; if (b.trou && o) o.trous.push(b.p); else { const c = boite(b.p); o = { h: b.h < 2.2 ? 12 : b.h, y0: b.y0 < -900 ? W.relief.solAt(b.p[0], b.p[1]) : b.y0, p: b.p, trous: [], b: c, matiere: undefined, monument: W.monumentDe(c, b.p) }; const l = Math.min(c[2] - c[0], c[3] - c[1]); if (!o.monument && o.h > 25 && o.h > l * 4) o.h = Math.max(6, l * 2); /* cabanon qui a reçu la hauteur de la tour voisine */ rang = W.placeImmeuble(o); q.im.push(rang); W.gBat.mets(o, ...c); }
      W.monteMurs(b.p, o.y0 - 6, o.y0 + o.h, rang, q.ids); if (++n % 10 === 0) yield; if (q.fini) return;
    }
    yield; if (infos) { for (const m of infos.marches) for (let i = 1; i + 3 < m.length; i += 2) q.marches.push(W.marches.ajoute(m[i] / 10, m[i + 1] / 10, m[i + 2] / 10, m[i + 3] / 10, m[0] / 10)); yield; W.ajouteCommerces(infos.commerces, q); } yield;
    q.la = true; W.oublieSol?.(); n = 0; const neufs = []; for (const e of this.E.get(q.k) || RIEN) { if (e.rampes || !e.sect.every((k) => this.la(k))) continue; e.rampes = W.raccordeTroncon(e); neufs.push(e); if (++n % 6 === 0) yield; if (q.fini) return; } for (const e of neufs) { if (e.rampes) e.rampes.push(...W.lisseTroncon(e)); yield; if (q.fini) return; } for (const f of this.quandMonte) f(q);
  }
  oublie(k, q) {
    const W = this.W; q.fini = true; this.S.delete(k); this.flux.annule('jeu:' + k); if (q.la) for (const f of this.quandDemonte) f(q); for (const e of this.E.get(k) || RIEN) if (e.rampes) { W.oteRampes(e.rampes); e.rampes = null; W.noeudY.delete(e.a); W.noeudY.delete(e.b2); }
    W.murs.libere(q.ids); W.marches.libere(q.marches); for (const r of q.im) { const o = W.immeubles[r]; if (o) W.gBat.ote(o, ...o.b); W.oteImmeuble(r); } W.oteCommerces(q); q.la = false;
  }
}
