// Bruits enregistrés (domaine public et CC-BY, crédits : docs/credits/son.md), rangés par paquets : base (pas, portes, chocs), lieux, vehicules, gens, armes.
//   assets/son/bruits/bruits.json : { sons: { nom: [paquet, [variantes]] } }. Une boucle est gravée avec un peu d'avance et de retard : on y découpe la durée exacte, sans couture.
import { Paquets, AVANCE } from './paquets.js';
import { borne } from './mixage.js';
export class Banque {
  constructor(jeu, sys) { this.jeu = jeu; this.sys = sys; const petit = jeu.niveau === 'legere' || jeu.mobile; this.P = new Paquets(jeu, (jeu.base || '') + 'assets/son/bruits/', petit ? { gardes: 6, decodes: 36 } : { gardes: 9, decodes: 70 }); this.som = null; this.der = new Map(); this.bc = new Map(); this.n = 0; }
  async charge() { try { const r = await fetch(`${this.P.base}bruits.json`); if (r.ok) this.som = (await r.json()).sons; } catch { /* sons calculés du jeu */ } return !!this.som; }
  a(nom) { return !!this.som?.[nom]; }
  variantes(nom) { const s = this.som?.[nom]; return s ? s[1] : []; }
  /** une variante, jamais deux fois la même de suite */
  tire(nom) { const l = this.variantes(nom); if (l.length < 2) return l[0]; let k; do k = Math.floor(Math.random() * l.length); while (k === this.der.get(nom)); this.der.set(nom, k); return l[k]; }
  paquetDe(id) { const n = this.som?.[id] ? id : id.replace(/_\d+$/, ''); return this.som?.[n]?.[0]; }
  decode(id) { const p = this.paquetDe(id); return p ? this.P.decode(this.sys.mix.ac, p, id) : Promise.resolve(null); }
  fiche(id) { return this.P.pret(this.paquetDe(id))?.r[id]; }
  async boucle(id) {
    let p = this.bc.get(id); if (!p) { p = this.decode(id).then((b) => { const f = this.fiche(id); if (!b || !f) return null; const n = Math.round((f[2] / 1000) * b.sampleRate), a = Math.round((AVANCE + 0.1) * b.sampleRate); if (a + n > b.length) return b; const o = this.sys.mix.ac.createBuffer(1, n, b.sampleRate); o.copyToChannel(b.getChannelData(0).subarray(a, a + n), 0); this.P.b.delete(this.paquetDe(id) + '/' + id); /* la boucle découpée suffit : on rend l'original */ return o; }); this.bc.set(id, p); while (this.bc.size > (this.jeu.niveau === 'legere' ? 8 : 12)) this.bc.delete(this.bc.keys().next().value); } return p;
  }
  /** joue un son. x, y, z : à cet endroit ; sinon au centre (pan). v volume, r distance de confort, vite hauteur, coupe filtre, dest 'bruits' | 'lieux', echo, duree (coupe en fondu), retard */
  async joue(nom, o = {}) {
    const M = this.sys.mix; if (!M || !this.som || this.sys.muet || this.n > 26) return null; const id = o.exact ? nom : this.tire(nom); if (!id) return null; let d = 0, pan = o.pan || 0, g = o.v ?? 1, c = o.coupe || 0;
    if (o.x !== undefined) { const q = M.place(o.x, o.y ?? this.jeu.camera.position.y, o.z), r = o.r || 6; d = q.d; g *= 1 / (1 + (q.d / r) ** 1.7); pan = q.pan; const f = 16000 / (1 + Math.max(0, q.d - r) * 0.045); c = c ? Math.min(c, f) : f; if (this.jeu.W.salle && !o.dedans && o.dest === 'lieux') g *= 0.12; else if (o.dedans && this.jeu.W.salle) { g *= o.dedans; c = Math.min(c, 1200); } if (!this.jeu.J.pied && o.dest === 'lieux') { g *= 0.5; c = Math.min(c, 2600); } }
    if (g < 0.006) return null; const b = await this.decode(id); if (!b || !this.sys.mix) return null; const ac = M.ac, f = this.fiche(id), s = ac.createBufferSource(), a = ac.createGain(), p = ac.createStereoPanner(); s.buffer = b; s.playbackRate.value = (o.vite || 1) * (o.exact ? 1 : 1 + (Math.random() - 0.5) * (o.jeuH ?? 0.07)); a.gain.value = g * (o.exact ? 1 : 0.9 + Math.random() * 0.2); p.pan.value = borne(pan, -1, 1);
    let n = s; if (c && c < 15000) { const k = ac.createBiquadFilter(); k.type = 'lowpass'; k.frequency.value = c; n = s.connect(k); } n.connect(a).connect(p).connect(M[o.dest || 'bruits']); let e = null; if (o.echo) { e = ac.createGain(); e.gain.value = o.echo; p.connect(e).connect(M.echo.entree); }
    const t = ac.currentTime + (o.retard || 0) + (o.x !== undefined && d > 40 ? d / 343 : 0), L = f ? f[2] / 1000 : b.duration, D = o.duree ? Math.min(o.duree, L) : L; if (o.duree && o.duree < L) { a.gain.setValueAtTime(a.gain.value, t + D * 0.7); a.gain.linearRampToValueAtTime(0.0001, t + D); if (o.montee !== false && D > 3) { a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + D * 0.25); } }
    this.n++; s.onended = () => { this.n--; p.disconnect(); e?.disconnect(); }; s.start(t, AVANCE, D / Math.max(0.2, s.playbackRate.value) * s.playbackRate.value + 0.05); return { s, a, p, fin: (tc = 0.08) => { a.gain.setTargetAtTime(0, ac.currentTime, tc); setTimeout(() => { try { s.stop(); } catch { /* finie */ } }, tc * 5000); } };
  }
}
