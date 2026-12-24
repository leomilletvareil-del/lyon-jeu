// Quelques sons de l'histoire, fabriqués à la volée : cordes de piano, sifflement, métier à tisser. Muet sans navigateur.
// L'équipe SON peut tout remplacer : elle écoute siffle, corde, metier et pose jeu.son.histoire = true.
let ac = null, sortie = null, volume = 0.7;
const pret = () => { if (typeof window === 'undefined') return null; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; if (!ac) try { ac = new AC(); sortie = ac.createGain(); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 7200; sortie.connect(f).connect(ac.destination); } catch { return null; } if (ac.state === 'suspended') ac.resume?.().catch(() => {}); sortie.gain.value = volume; return ac; };
export const regleVolume = (v) => { volume = v; };
/** le contexte et la sortie communs, ou null sans navigateur (orchestre.js) */
export const studio = () => { const A = pret(); return A ? { A, sortie } : null; };
/** mi, sol dièse, si : le thème. On n'entend que les deux premières jusqu'à la mission 26. */
export const THEME = [659.26, 830.61, 987.77];

/** une corde frappée : partiels légèrement inharmoniques */
export function frappe(f, { t = 0, duree = 2.2, v = 0.16, ecart = 0 } = {}) {
  const A = pret(); if (!A) return; const t0 = A.currentTime + t; for (let i = 1; i <= 6; i++) { const o = A.createOscillator(), g = A.createGain(), d = duree / (0.6 + i * 0.55); o.frequency.value = f * i * Math.sqrt(1 + 0.0004 * i * i) * 2 ** (ecart / 1200); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v / (i * i * 0.7 + 0.3), t0 + 0.006); g.gain.exponentialRampToValueAtTime(1e-4, t0 + d); o.connect(g).connect(sortie); o.start(t0); o.stop(t0 + d + 0.05); }
}
/** quelqu'un siffle : une note tenue, un peu de souffle, un léger vibrato */
export function siffle(notes, { v = 0.07, pas = 0.42 } = {}) {
  const A = pret(); if (!A) return; notes.forEach((f, i) => { if (!f) return; const t = A.currentTime + 0.05 + i * pas, o = A.createOscillator(), g = A.createGain(), l = A.createOscillator(), lg = A.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f * 2 * 0.97, t); o.frequency.exponentialRampToValueAtTime(f * 2, t + 0.07); l.frequency.value = 5.4; lg.gain.value = 7; l.connect(lg).connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.05); g.gain.setValueAtTime(v, t + pas * 0.7); g.gain.linearRampToValueAtTime(0, t + pas * 0.96); o.connect(g).connect(sortie); o.start(t); l.start(t); o.stop(t + pas); l.stop(t + pas); });
}
/** coup de bois et de fer du métier : 0 bis (pédale), 1 tan (navette), 2 claque (battant), 3 pan */
export function metier(k, v = 0.3) {
  const A = pret(); if (!A) return; const t = A.currentTime, F = [150, 520, 240, 95][k % 4], n = Math.floor(A.sampleRate * 0.12), b = A.createBuffer(1, n, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp((-i / n) * (k === 1 ? 16 : 9)); const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = F * 3; f.Q.value = 1.6; g.gain.value = v; s.connect(f).connect(g).connect(sortie); s.start(t); const o = A.createOscillator(), h = A.createGain(); o.frequency.setValueAtTime(F, t); o.frequency.exponentialRampToValueAtTime(F * 0.6, t + 0.12); h.gain.setValueAtTime(v * 0.8, t); h.gain.exponentialRampToValueAtTime(1e-4, t + 0.16); o.connect(h).connect(sortie); o.start(t); o.stop(t + 0.18);
}
/** deux cordes à l'unisson, ou presque : on entend battre l'écart */
export class Cordes {
  constructor(f) { const A = (this.A = pret()); if (!A) return; this.f = f; this.g = A.createGain(); this.g.gain.value = 0; this.g.connect(sortie); this.o = [0, 1].flatMap((k) => [1, 2, 3].map((i) => { const o = A.createOscillator(), g = A.createGain(); o.type = i === 1 ? 'triangle' : 'sine'; o.frequency.value = f * i; g.gain.value = 0.5 / (i * i); o.connect(g).connect(this.g); o.start(); return { o, i, k }; })); this.g.gain.setTargetAtTime(0.09, A.currentTime, 0.2); }
  maj(hertz) { if (!this.A) return; for (const { o, i, k } of this.o) if (k) o.frequency.setTargetAtTime((this.f + hertz) * i, this.A.currentTime, 0.03); }
  fin() { if (!this.A || this.mort) return; this.mort = true; const t = this.A.currentTime; this.g.gain.setTargetAtTime(0, t, 0.12); for (const { o } of this.o) o.stop(t + 0.8); }
}
/** un talon sur le trottoir, à gauche ou à droite (-1..1), plus ou moins loin (0..1) : on suit quelqu'un qu'on ne voit pas */
export function talon(pan = 0, v = 0.3, f = 1500) {
  const A = pret(); if (!A || v < 0.004) return; const t = A.currentTime, n = Math.floor(A.sampleRate * 0.05), b = A.createBuffer(1, n, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp((-i / n) * 11); const s = A.createBufferSource(), q = A.createBiquadFilter(), g = A.createGain(), P = A.createStereoPanner ? A.createStereoPanner() : null; s.buffer = b; q.type = 'bandpass'; q.frequency.value = f * (0.92 + Math.random() * 0.16); q.Q.value = 2.2; g.gain.value = v; if (P) P.pan.value = Math.max(-1, Math.min(1, pan)); s.connect(q).connect(g); (P ? g.connect(P) : g).connect(sortie); s.start(t); s.stop(t + 0.07);
}
