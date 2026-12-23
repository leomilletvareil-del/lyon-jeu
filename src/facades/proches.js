// Les immeubles proches, en volume : 1 = complet (à quelques dizaines de mètres), 2 = simplifié (une rue de distance). Fondu par trame entre les paliers.
import * as THREE from 'three';
import { estAnnule } from './atelier.js';
import { GRANDE } from './matieres.js';
import { Reserve } from './reserve.js';
const DUREE = .45;
export class Proches {
  constructor(X) { this.X = X; this.actifs = new Set(); this.pages = new Map(); this.libres = Array.from({ length: X.Q.px }, (_, i) => X.Q.lo + i); this.tic = 0; this.t = 9; this.enCours = 0; this.manque = 0; this.octets = 0;
    this.R = X.Q.simple ? { mur: new Reserve(X.gr, X.M.mur, 96000, 180000, 'proches_mur'), vitre: new Reserve(X.gr, X.M.vitre, 16000, 24000, 'proches_vitre') } : null; }
  get reste() { return this.manque + this.enCours; }
  distance(b, dx, dz) { const { cam } = this.X, q = b.bb, x = cam.x + dx, z = cam.z + dz, a = Math.max(q[0] - x, 0, x - q[3]), y = Math.max(q[1] - cam.y, 0, cam.y - q[4]) * .8, c = Math.max(q[2] - z, 0, z - q[5]); return Math.sqrt(a * a + y * y + c * c); }
  maj(dt) { this.t += dt; if (this.t > .12) { this.t = 0; this.choisit(this.X.vite ? 5 : 3); } this.anime(this.X.vite ? 1e3 : dt); }
  choisit(max) {
    const { X } = this, { Q, cam } = X, L = []; this.tic++; const v = Math.hypot(X.allure.x, X.allure.z), k = v > 3 ? Math.min(1.6, 30 / v) : 0, ax = X.allure.x * k, az = X.allure.z * k;                   // on regarde aussi là où l'on sera dans un instant
    for (const s of X.secteurs.S.values()) {
      if (s.etat !== 'la' || s.app < .5) continue; const d = X.secteurs.loin(s); if (d > Q.r2 * 1.7 + 80) { if (s.px && !s.bats.some((b) => b.att)) this.oublieImages(s); continue; }
      for (const b of s.bats) {
        if (b.cache) continue; let d = this.distance(b, 0, 0); if (k && d > Q.r1) d = Math.min(d, this.distance(b, ax, az) + 6); b.d = d; b.but = d < Q.r1 * (b.but === 1 ? 1.12 : 1) ? 1 : d < Q.r2 * (b.but ? 1.1 : 1) ? 2 : 0;
        if (b.but || b.v[1] || b.v[2]) this.actifs.add(b); if (b.but && !b.att && !(b.rate > X.horloge)) { const g = b.v[b.but]; if (!g) L.push(b); else if (!Q.simple && Math.hypot(cam.x - g.oeil[0], cam.y - g.oeil[1], cam.z - g.oeil[2]) > (b.but === 1 ? 9 : 24)) { b.d += 25; L.push(b); } }   // grand immeuble : le détail suit l'œil
      }
    }
    L.sort((a, c) => a.d - c.d); this.manque = L.length; for (const b of L) { if (this.enCours >= max) break; this.enCours++; this.manque--; this.monte(b, b.but === 1 && !b.v[1] && !b.v[2] && b.d > 12 && !X.vite ? 2 : b.but).finally(() => { this.enCours--; }); }
  }
  /** paquet des images proches d'un secteur : demandé au premier immeuble, rendu quand on s'éloigne */
  images(s) { const { X } = this; if (!s.px) s.px = (async () => { if (s.couche !== 's' || !X.index.a('facades/p', s.I, s.J)) return false; const buf = await X.flux.telecharge(`${X.dossier}p_${s.cle}.pk`, { x: X.cam.x, z: X.cam.z, priorite: 1 }); await X.atelier.fais(s.k, 'prendProche', { cle: s.cle, buf }, { prio: 0, cle: s.cle, passe: [buf] }); return true; })().catch((e) => { if (!estAnnule(e)) console.warn('façades :', e.message); return false; }); return s.px; }
  oublieImages(s) { s.px = null; if (!this.X.atelier.mort) this.X.atelier.fais(s.k, 'oublieProche', { cle: s.cle }, { prio: 1e3 }).catch(() => {}); }
  /** couches tournantes : la moins récemment vue et dont aucun immeuble ne se sert plus est reprise */
  page(s, k) {
    const { X } = this, c = s.cle + '/' + k; let p = this.pages.get(c); if (p) { p.vu = this.tic; return p; }
    if (!this.libres.length) { let v = null; for (const [q, e] of this.pages) if (!e.n && e.prete && (!v || e.vu < v[1].vu)) v = [q, e]; if (!v || v[1].vu > this.tic - 2) return null; this.pages.delete(v[0]); this.libres.push(v[1].c); }
    p = { c: this.libres.pop(), n: 0, vu: this.tic, prete: false, s }; this.pages.set(c, p);
    p.p = this.images(s).then(async (ok) => { if (!ok) throw new Error('pas d’image proche ' + c); const x = await X.atelier.fais(s.k, 'pageProche', { cle: s.cle, k, page: X.Q.page }, { prio: 5, cle: s.cle }); await X.pose(() => { if (this.pages.get(c) === p) X.atlas.envoie(p.c, x.L); }, X.cam.x, X.cam.z, 'photo'); p.prete = true; }).catch((e) => { if (!estAnnule(e)) console.warn('façades :', e.message); p.prete = p.rate = true; if (this.pages.get(c) === p) { this.pages.delete(c); this.libres.push(p.c); } }); return p;
  }
  async monte(b, niv) {
    const { X } = this, { s } = b, oeil = [X.cam.x, X.cam.y, X.cam.z]; b.att = niv; const P = []; try {
      const px = {}; if (X.index.a('facades/p', s.I, s.J)) for (const k of b.pages) { const p = this.page(s, k); if (p) { p.n++; P.push([k, p]); } }
      await Promise.all(P.map(([, p]) => p.p)); for (const [k, p] of P) if (!p.rate) px[k] = p.c;
      const x = await X.atelier.fais(s.k, 'immeuble', { cle: s.cle, idx: b.idx, niv: X.Q.simple ? 3 : niv, px, oeil, sign: b.v[niv]?.sign }, { prio: () => b.d, cle: s.cle });
      if (x.pareil) { for (const [, p] of P) p.n--; if (b.v[niv]) b.v[niv].oeil = oeil; b.att = 0; return; }
      await X.pose(() => { if (s.etat === 'la') this.pose(b, niv, x, P, oeil); else for (const [, p] of P) p.n--; }, b.bb[0], b.bb[2], 'immeuble');
    } catch (e) { for (const [, p] of P) p.n--; if (!estAnnule(e)) { console.error('façades', b.id, e.message); b.rate = Infinity; } } b.att = 0;
  }
  pose(b, niv, x, P, oeil) {
    if (this.R) {                                                    // un seul maillage pour tous : rien à trier, pas d'ombre portée (le lointain s'en charge)
      if (b.v[niv]) this.retire(b, niv); const lots = []; for (const k of ['mur', 'vitre']) if (x[k]) { const e = this.R[k].pose(x[k]); if (e) lots.push([this.R[k], e]); else { for (const [r, q] of lots) r.retire(q); for (const [, p] of P) p.n--; b.rate = this.X.horloge + 5; return; } }
      const v = lots.find((l) => l[0] === this.R.vitre); b.v[niv] = { lots, tri: x.tri, P, oeil, sign: x.sign, visible: true, vitres: x.vitres, vitre: v ? this.R.vitre.m : null, base: v ? v[1].a : 0 }; this.X.vie.monte(b, b.v[niv]); return;
    }
    const { X } = this, g = new THREE.Group(); g.matrixAutoUpdate = false; g.tri = x.tri; g.P = P; g.oeil = oeil; g.sign = x.sign;
    if (x.mur) { const m = X.maille(x.mur, X.M.mur, 'mur'), n = x.mur.gros, G = m.geometry; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = X.M.ombreP; m.onBeforeShadow = (r, o, c, sc) => G.setDrawRange(0, sc.right > GRANDE ? 0 : n); m.onAfterShadow = () => G.setDrawRange(0, Infinity); g.add(m); g.mur = m; }
    if (x.vitre) { const cm = x.vitre.M, m = X.maille(x.vitre, X.M.vitre, 'vitre'); m.geometry.attributes.aMat.copie = cm; /* gardé : une vitre peut casser */ m.receiveShadow = true; g.add(m); g.vitre = m; g.vitres = x.vitres; }
    g.octets = g.children.reduce((s, m) => s + m.octets, 0); this.octets += g.octets; X.gr.add(g); if (b.v[niv]) this.retire(b, niv); b.v[niv] = g; X.vie.monte(b, g);
  }
  retire(b, niv) { const g = b.v[niv]; if (!g) return; b.v[niv] = null; if (g.lots) { for (const [r, e] of g.lots) r.retire(e); for (const [, p] of g.P) p.n--; return; } this.octets -= g.octets; this.X.gr.remove(g); for (const m of g.children) { m.geometry.dispose(); m.onBeforeShadow = m.onAfterShadow = () => {}; } for (const [, p] of g.P) p.n--; }
  anime(dt) {
    const v = dt / DUREE; for (const b of this.actifs) {
      const g1 = b.v[1], g2 = b.v[2], c1 = b.but === 1 && g1, c2 = b.but && (g2 || g1), a = b.f[0], c = b.f[1];
      // on ne quitte un palier que si celui qui prend la suite est monté
      const f1 = c1 ? 1 : b.but === 2 && !g2 ? a : 0, f2 = c2 ? 1 : 0, n1 = a < f1 ? Math.min(f1, a + v) : Math.max(f1, a - v), n2 = c < f2 && (g2 || a > .99) ? Math.min(f2, c + v) : c > f2 ? Math.max(f2, c - v) : c;
      if (n1 !== a || n2 !== c) { b.f[0] = n1; b.f[1] = n2; this.X.ecrit(b.idx, n1, Math.max(n1, n2), 1); }
      if (g1) { g1.visible = n1 > 0; if (g1.mur) g1.mur.castShadow = n1 >= .5; if (!n1 && b.but !== 1) this.retire(b, 1); }
      if (g2) { g2.visible = n2 > n1; if (g2.mur) g2.mur.castShadow = n1 < .5; if (!b.but && !n2) this.retire(b, 2); }
      if (!b.but && !b.v[1] && !b.v[2] && !b.att && !n1 && !n2) this.actifs.delete(b);
    }
  }
  /** le secteur s'en va : tout ce qui en dépend est rendu */
  oublie(s) { for (const b of s.bats) { this.retire(b, 1); this.retire(b, 2); this.actifs.delete(b); } for (const [c, p] of this.pages) if (p.s === s) { this.pages.delete(c); this.libres.push(p.c); } s.px = null; }
  palierDe(id) { for (const b of this.actifs) if (b.id === id) return b.f[0] >= .5 ? 1 : b.f[1] >= .5 ? 2 : 0; return 0; }
  dispose() { for (const b of this.actifs) { this.retire(b, 1); this.retire(b, 2); } this.actifs.clear(); if (this.R) for (const r of Object.values(this.R)) r.dispose(); }
}
