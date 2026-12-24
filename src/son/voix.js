// Les voix : écoute l'événement « parle » (e.cle = nom de l'enregistrement), joue la réplique au bon endroit, à la bonne distance, dans le bon appareil, et donne la vraie fin (e.fin) et les lèvres.
//   Une voix qui manque ne bloque rien : le sous-titre reste, avec sa durée calculée.
import { Paquets, AVANCE } from './paquets.js';
import { borne, lisse } from './mixage.js';
const CLE = /^(.+)_\d+_[a-z0-9]+$/, HOTES = new Set(['josiane', 'mika', 'priscilla', 'jeando', 'raymond', 'q4', 'anselme', 'greffe', 'pub', 'auditeur', 'auditrice']);
const hexa = (c) => { const n = c.charCodeAt(0); return n < 58 ? n - 48 : n - 87; };

export class Voix {
  constructor(jeu, sys) { this.jeu = jeu; this.sys = sys; this.P = new Paquets(jeu, (jeu.base || '') + 'assets/son/voix/', jeu.niveau === 'legere' || jeu.mobile ? { gardes: 3, decodes: 14 } : { gardes: 5 }); this.som = null; this.l = []; this.ligne = false; this.radio = false; this.compte = { dites: 0, muettes: 0 }; }
  async charge() { try { const r = await fetch(`${this.P.base}voix.json`); if (r.ok) this.som = (await r.json()).f; } catch { /* pas de voix : sous-titres */ } return !!this.som; }
  fichier(cle) { const f = CLE.exec(cle || '')?.[1], s = f && this.som?.[f]; if (!s) return null; if (!s.c) return f; const n = +cle.slice(f.length + 1).split('_')[0]; return (s.c.find((q) => n <= q[0]) || s.c[s.c.length - 1])[1]; }          // un gros paquet est coupé en plusieurs (s.c)
  /** au début d'une mission : son paquet arrive pendant le titre */
  prepare(id) { if (!this.som || !id) return; for (const f in this.som) if (f === id || (f.startsWith(id) && /^[a-z]$/.test(f.slice(id.length)))) this.P.ouvre(f, 2).then((p) => { const ac = this.jeu.sonO?.ac; if (p && ac) for (const c of Object.keys(p.r).slice(0, 3)) this.P.decode(ac, f, c); }); /* les premières phrases sont prêtes avant qu’on en ait besoin */ }
  /** entre deux missions : la prochaine mission de l'histoire, si le joueur s'en approche, arrive sans se presser */
  guette(dt) {
    if (!this.som || (this.tG = (this.tG ?? 8) - dt) > 0) return; this.tG = 5; const j = this.jeu, P = j.partie; if (!P || P.m) return; const l = (P.visibles || []).filter((d) => d.genre === 'histoire' && this.som[d.id]), J = j.J, D = (d) => (d.lieu ? Math.hypot(d.lieu.x - J.x, d.lieu.z - J.z) : 0);
    const d = l.length === 1 ? l[0] : l.sort((a, b) => D(a) - D(b))[0]; if (d && D(d) < 260 && !this.P.pret(d.id)) this.P.ouvre(d.id, 0);
  }
  /** abonné à « parle », après l'histoire (qui pose la clé) */
  entend(e) {
    if (e.fin || !e.texte || !this.som) return; const j = this.jeu; if (!e.cle) e.cle = j.histoire?.cleDe?.(typeof e.qui === 'string' ? e.qui : e.qui?.cle || e.qui?.voix, e.texte) || null; const f = this.fichier(e.cle); if (!f || !this.sys.mix || (this.sys.S.r.voix ?? 1) <= 0.01) { this.compte.muettes++; return; }
    const a = e.acteur || (e.qui && typeof e.qui === 'object' && e.qui.x !== undefined ? e.qui : null), pq = this.P.pret(f), fi = pq?.r[e.cle]; if (pq && !fi) { this.compte.muettes++; return; }
    if (a && !j.partie?.m && this.sys.mix.place(a.x, (a.y || 0) + 1.6, a.z).d > (fi?.[4]?.includes('c') ? 60 : 24)) return;                 // un passant trop loin : on ne télécharge ni ne joue rien
    if (fi) { e.duree = Math.max(0.3, fi[2] / 1000 + 0.06); if (a && a.parleT !== undefined) a.parleT = e.duree; } if (j.instantane) return; /* partie jouée en accéléré par les essais : la bonne durée, sans attendre la voix */ e.fin = this.dit(e, f, a);
  }
  async dit(e, f, a) {
    const ac = this.sys.mix.ac, v = { cle: e.cle, qui: typeof e.qui === 'string' ? e.qui : null, a, fini: false, t0: 0, texte: e.texte }; this.l.push(v); const secours = Date.now() + (e.duree || 2) * 1000 + 300, attend = (ms) => new Promise((ok) => setTimeout(ok, ms));
    try {
      const b = await Promise.race([this.P.decode(ac, f, e.cle), attend(2600)]); if (v.fini) return; const fi = this.P.pret(f)?.r[e.cle];
      if (!b || !fi) { this.compte.muettes++; await attend(Math.max(0, secours - Date.now())); return; }
      v.b = b; v.dur = fi[2] / 1000; v.levres = fi[3] || ''; v.m = fi[4] || ''; v.fig = this.figure(v); this.branche(v); this.sys.mix.devant(1); v.devant = true; this.compte.dites++; this.suivantes(f, e.cle);
      await new Promise((ok) => { v.ok = ok; this.joue(v, 0); });
    } finally { this.finit(v); }
  }
  /** les deux répliques d'après sont décodées d'avance : pas de trou dans une conversation */
  suivantes(f, cle) { const P = this.P.pret(f); if (!P || f.startsWith('ambiance')) return; const k = (P.cles ||= Object.keys(P.r)), i = k.indexOf(cle); for (const c of k.slice(i + 1, i + 3)) this.P.decode(this.sys.mix.ac, f, c); }
  figure(v) { const j = this.jeu; if (v.a) return v.a.fig || null; return v.qui && (v.qui === 'moi' || v.qui === j.personnages?.courant?.cle) ? j.marcheur?.r?.fig || null : null; }
  /** la chaîne : par quoi passe cette voix avant d'arriver à l'oreille */
  branche(v) {
    const M = this.sys.mix, ac = M.ac, G = (x) => { const g = ac.createGain(); g.gain.value = x; return g; }, F = (type, f, q = 0.7, db = 0) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.gain.value = db; return n; }, moi = v.qui === 'moi' || v.qui === this.jeu.personnages?.courant?.cle;
    v.e = G(1); v.g = G(1); v.p = ac.createStereoPanner(); v.r = G(0); v.f = F('lowpass', 15000, 0.5); let mode = 'direct';
    if (this.radio && HOTES.has(v.qui)) mode = 'radio'; else if (!v.a && !moi && (v.m.includes('t') || this.ligne)) mode = 'tel'; else if (v.m.includes('d')) mode = 'derriere'; else if (moi && !v.a) mode = 'moi'; v.mode = mode; let n = v.e; const suit = (x) => { n.connect(x); n = x; };
    if (mode === 'tel') { suit(F('highpass', 330)); suit(F('lowpass', 3300, 0.9)); suit(F('peaking', 1700, 1.1, 5)); const w = ac.createWaveShaper(); w.curve = (Voix.courbe ||= Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 2.2) / Math.tanh(2.2))); suit(w); v.g.gain.value = 0.62; v.p.pan.value = 0.22; }
    else if (mode === 'radio') { suit(F('highpass', 140)); suit(F('lowpass', 6200, 0.6)); suit(F('peaking', 900, 0.8, 2.5)); v.g.gain.value = this.jeu.J.pied ? 0.12 : 0.72; }
    else if (mode === 'derriere') { suit(F('lowpass', 1500, 0.5)); suit(F('lowpass', 2600, 0.5)); suit(F('peaking', 420, 0.8, 3)); v.g.gain.value = 0.85; v.r.gain.value = 0.32; }
    suit(v.f); suit(v.g); suit(v.p); v.p.connect(M.voix); v.p.connect(v.r); v.r.connect(M.echo.entree); this.regle(v, true);
  }
  joue(v, depuis) { const ac = this.sys.mix.ac, s = ac.createBufferSource(); s.buffer = v.b; s.connect(v.e); s.onended = () => { if (v.s === s) v.ok?.(); }; v.s = s; v.t0 = ac.currentTime - depuis; s.start(0, AVANCE + depuis, v.dur + 0.09 - depuis); clearTimeout(v.garde); v.garde = setTimeout(() => v.ok?.(), (v.dur - depuis) * 1000 + 1500); }
  /** distance, côté, étouffement : à chaque image, la voix suit celui qui parle */
  regle(v, net = false) {
    if (v.mode === 'tel' || v.mode === 'radio') return; const M = this.sys.mix, j = this.jeu, t = M.ac.currentTime, mets = (p, x, tc = 0.06) => (net ? (p.value = x) : p.setTargetAtTime(x, t, tc)), mission = !!j.partie?.m || !!j.sceneActive; let q = null;
    if (v.a) q = M.place(v.a.x, (v.a.y || 0) + 1.62, v.a.z); else if (v.mode === 'moi' && j.J.pied) q = M.place(j.J.x, (j.J.y || 0) + 1.6, j.J.z);
    if (!q) { mets(v.p.pan, v.mode === 'moi' ? -0.08 : 0.14); mets(v.r.gain, v.mode === 'derriere' ? 0.32 : j.J.pied ? 0.1 : 0.03); return; }
    const crie = v.m.includes('c'), bas = v.m.includes('s'), port = (mission ? 9 : 3.4) * (crie ? 2.2 : bas ? 0.75 : 1); let g = 1 / (1 + (q.d / port) ** (mission ? 1.6 : 2)); if (mission) g = Math.max(g, bas ? 0.5 : 0.42);
    mets(v.g.gain, g * (v.mode === 'derriere' ? 0.85 : 1)); mets(v.p.pan, q.pan * (mission ? 0.7 : 1)); mets(v.f.frequency, 15000 / (1 + Math.max(0, q.d - 4) * (mission ? 0.05 : 0.16)) * (q.derriere > 0.3 ? 0.82 : 1)); mets(v.r.gain, (v.mode === 'derriere' ? 0.32 : 0.05 + 0.4 * lisse(2, 26, q.d)) * (crie ? 1.7 : 1));
  }
  maj() {
    if (!this.l.length) return; const t = this.sys.mix.ac.currentTime;
    for (const v of this.l) { if (!v.s || this.arrete) continue; this.regle(v); const i = Math.floor((t - v.t0) / 0.04) * 2, L = v.levres; if (v.fig) v.fig.levres = i >= 0 && i + 1 < L.length ? [hexa(L[i]) / 15, (hexa(L[i + 1]) - 7.5) / 7.5] : [0, 0]; }
  }
  /** pause du jeu : la phrase reprend où elle s'était arrêtée */
  pause(oui) { const ac = this.sys.mix?.ac; if (!ac || this.arrete === oui) return; this.arrete = oui; for (const v of this.l) { if (!v.b) continue; if (oui) { v.ou = borne(ac.currentTime - v.t0, 0, v.dur); const s = v.s; v.s = null; clearTimeout(v.garde); try { s?.stop(); } catch { /* finie */ } } else if (v.ou >= v.dur - 0.02) v.ok?.(); else this.joue(v, v.ou); } }
  /** se tait net (parole coupée, mission ratée) */
  silence(si = () => true) { for (const v of [...this.l]) if (si(v)) { const t = this.sys.mix?.ac.currentTime; v.g?.gain.setTargetAtTime(0, t, 0.02); const s = v.s; if (s) setTimeout(() => { try { s.stop(); } catch { /* finie */ } }, 90); v.s = null; v.ok?.(); this.finit(v); } }
  finit(v) { if (v.fini) return; v.fini = true; clearTimeout(v.garde); if (v.fig) v.fig.levres = null; if (v.devant) this.sys.mix.devant(-1); const i = this.l.indexOf(v); if (i >= 0) this.l.splice(i, 1); setTimeout(() => { try { v.p?.disconnect(); v.r?.disconnect(); } catch { /* déjà */ } }, 200); }
}
