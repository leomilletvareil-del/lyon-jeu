// Ce qui roule, vole ou glisse sur des rails près de l'oreille : trams, funiculaires, bus, hélicoptère de la police (boucles enregistrées, trois à la fois), voitures qui passent, pneus qui crient, freins à air des bus.
// Les moteurs des voitures proches restent ceux du jeu (src/jeu/son) : on y ajoute le vrai bruit des pneus sur la chaussée, sèche ou mouillée.
import { borne } from './mixage.js';
const GENRES = { tram: ['tram', 0.85, 15], funi: ['funiculaire', 0.7, 12], bus: ['bus', 0.75, 12], helico: ['helicoptere', 1, 60] };
export class Engins {
  constructor(jeu, sys) { this.jeu = jeu; this.sys = sys; this.l = new Map(); this.t = 0; this.tp = 0; this.vus = new WeakMap(); this.crie = 0; }
  autour() {
    const j = this.jeu, p = j.camera.position, L = [], met = (cle, genre, o, v) => { const d = Math.hypot(o.x - p.x, (o.y ?? p.y) - p.y, o.z - p.z), g = GENRES[genre]; if (d < g[2] * 7) L.push({ cle, genre, o, v: Math.abs(v || 0), n: d / g[2] }); };
    const R = j.systemes?.get?.('vehicules')?.rails; if (R?.rames) for (const r of R.rames.values()) { let m = null, md = 1e9; for (const q of r.mods) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < md) { md = d; m = q; } } if (m && !m.cache) met(r, r.q.genre === 'funi' ? 'funi' : 'tram', m, r.v); }
    for (const c of j.circulation?.cars || []) if (/^(bus|trolleybus)/.test(c.modele || '')) met(c, 'bus', c, c.v); const h = j.loi?.forces?.helico; if (h?.actif && h.x !== undefined) met(h, 'helico', h, 20); return L.sort((a, b) => a.n - b.n).slice(0, 3);
  }
  maj(dt) {
    const B = this.sys.banque, M = this.sys.mix, j = this.jeu; if (B.som && ((this.tm = (this.tm || 0) - dt) <= 0)) { this.tm = 0.1; this.metro(B, M); } if (!B.som || j.W.salle) { if (this.l.size) for (const k of [...this.l.keys()]) this.tait(k); return; }
    if ((this.t -= dt) <= 0) { this.t = 0.4; const L = this.autour(); for (const [k] of this.l) if (!L.some((q) => q.cle === k)) this.tait(k); for (const q of L) { const e = this.l.get(q.cle); if (e) { if (q.genre === 'bus' && e.v > 2.5 && q.v < 0.4) B.joue('freins_air', { x: q.o.x, z: q.o.z, v: 0.5, r: 9, echo: 0.3 }); e.v = q.v; e.o = q.o; } else this.lance(q); } }
    const t = M.ac.currentTime; for (const e of this.l.values()) if (e.g) { const [, v, r] = GENRES[e.genre], q = M.place(e.o.x, e.o.y ?? j.camera.position.y, e.o.z), f = e.genre === 'helico' ? 1 : 0.22 + 0.78 * borne(e.v / 8); e.g.gain.setTargetAtTime((v * f * (j.J.pied ? 1 : 0.55)) / (1 + (q.d / r) ** 1.7), t, 0.15); e.p.pan.setTargetAtTime(q.pan, t, 0.1); e.f.frequency.setTargetAtTime(14000 / (1 + Math.max(0, q.d - r) * 0.05), t, 0.2); if (e.genre !== 'helico') e.s.playbackRate.setTargetAtTime(0.86 + 0.26 * borne(e.v / 12), t, 0.4); }
    this.passages(dt, B); this.pneus(dt, B);
  }
  /** le métro : la rame qu'on entend venir du tunnel, ses portes, son départ ; à bord, le roulement selon la vitesse */
  metro(B, M) {
    const R = this.jeu.systemes?.get?.('vehicules')?.rails, Q = R?.sousTerre, S = Q?.station; if (!S || S.x === undefined) { this.quai = null; this.roule(0); return; }
    const o = { x: S.x, y: S.y + 1, z: S.z, r: 12, echo: 0.6, dedans: 1 }; if (S.etat !== this.quai) { const av = this.quai; this.quai = S.etat; if (S.etat === 'part' && av === 'quai' && !Q.bord) B.joue('metro_part', { ...o, v: 0.8, duree: 11, montee: false }); }
    const po = S.po > 0.02 && S.po < 0.98; if (po && !this.portes) B.joue('metro_portes', { ...(Q.bord ? { v: 0.5 } : { ...o, v: 0.7 }), duree: 4, montee: false }); this.portes = po; this.roule(Q.bord ? borne(Math.abs(S.v || 0) / 11) : 0); void M;
  }
  /** à bord : une seule boucle, dont le volume et la hauteur suivent la vitesse */
  async roule(k) {
    const M = this.sys.mix, ac = M.ac, B = this.sys.banque; if (!this.bordS) { if (k < 0.03 || this.bordC) return; this.bordC = true; const V = B.variantes('amb_metro_dedans'), b = V.length ? await B.boucle(V[0]) : null; this.bordC = false; if (!b) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(M.lieux); s.start(); this.bordS = { s, g, m: 0 }; }
    const t = ac.currentTime, o = this.bordS; o.g.gain.setTargetAtTime(k > 0.03 ? 0.25 + 0.75 * k : 0, t, 0.5); o.s.playbackRate.setTargetAtTime(0.8 + 0.25 * k, t, 0.6); o.m = k > 0.03 ? 0 : o.m + 1; if (o.m > 200) { o.s.stop(); o.g.disconnect(); this.bordS = null; }
  }
  async lance(q) {
    const B = this.sys.banque, M = this.sys.mix, ac = M.ac, e = { genre: q.genre, o: q.o, v: q.v }; this.l.set(q.cle, e); const V = B.variantes(GENRES[q.genre][0]); if (!V.length) return; const b = await B.boucle(V[Math.floor(Math.random() * V.length)]); if (!b || this.l.get(q.cle) !== e) return;
    e.s = ac.createBufferSource(); e.s.buffer = b; e.s.loop = true; e.f = ac.createBiquadFilter(); e.f.type = 'lowpass'; e.f.frequency.value = 8000; e.g = ac.createGain(); e.g.gain.value = 0; e.p = ac.createStereoPanner(); e.s.connect(e.f).connect(e.g).connect(e.p).connect(M.lieux); e.r = ac.createGain(); e.r.gain.value = 0.25; e.p.connect(e.r).connect(M.echo.entree); e.s.start(0, Math.random() * b.duration);
  }
  tait(k) { const e = this.l.get(k); this.l.delete(k); if (!e?.g) return; e.g.gain.setTargetAtTime(0, this.sys.mix.ac.currentTime, 0.25); setTimeout(() => { try { e.s.stop(); e.p.disconnect(); e.r.disconnect(); } catch { /* finie */ } }, 1600); }
  /** une voiture passe tout près : ses pneus, une fois par passage */
  passages(dt, B) {
    if ((this.tp -= dt) > 0) return; this.tp = 0.15; const j = this.jeu, p = j.camera.position, eau = (j.R?.ambiance?.mouille || 0) > 0.35, lim = eau ? 5 : 8;
    for (const c of j.circulation?.cars || []) { const v = Math.abs(c.v || 0); if (v < lim || /velo|trott/.test(c.modele || '')) continue; const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz); if (d > 16 || (j.temps - (this.vus.get(c) ?? -99)) < 9) continue; const ap = -(Math.sin(c.cap) * dx + Math.cos(c.cap) * dz) * Math.sign(c.v || 1); if (ap < 0) continue; this.vus.set(c, j.temps); B.joue(eau ? 'voiture_passe_mouille' : /bus|util|camion|fourgon/.test(c.modele || '') ? 'camion_passe' : 'voiture_passe', { x: c.x + Math.sin(c.cap) * d * 0.7, z: c.z + Math.cos(c.cap) * d * 0.7, v: borne(v / 14, 0.3, 1) * (j.J.pied ? 0.5 : 0.22), r: 7, dest: 'lieux', echo: 0.25, vite: 0.9 + v * 0.008, duree: 5 }); break; }
  }
  /** les pneus du joueur crient au début d'une glissade */
  pneus(dt, B) { this.crie -= dt; const j = this.jeu, V = j.V, g = !j.J.pied && V?.contact > 0.5 && V.vitesse > 5 ? V.glisse || 0 : 0; if (g > 0.55 && this.crie <= 0 && (j.R?.ambiance?.mouille || 0) < 0.5) { this.crie = 1.6; B.joue('pneu_crisse', { v: 0.25 + 0.35 * borne(g), duree: 1.4, montee: false, echo: 0.35 }); } }
  dispose() { for (const k of [...this.l.keys()]) this.tait(k); }
}
