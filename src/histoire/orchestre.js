// L'orchestre de l'Opéra (mission 17) : il joue fort, il joue doucement, et l'on ne marche que dans le bruit.
//   const O = new Orchestre({ fort: [8, 11], doux: [4.5, 6.5], annonce: (vers) => …, change: (fort) => … });   O.maj(dt) à chaque image ;  O.fort, O.reste, O.niveau (0..1) ;  O.fin()
// La musique est fabriquée ici (cordes, cuivres, timbales, une flûte), en do mineur : jamais mi, sol dièse, si ensemble. L'équipe SON peut la remplacer : événement `orchestre { fort, reste }` et jeu.son.histoire = true.
import { studio } from './notes.js';
const hz = (n) => 440 * 2 ** ((n - 69) / 12), borne = (v, a, b) => Math.min(b, Math.max(a, v));
/** une mesure par accord : quatre voix de cordes (notes MIDI), et la phrase de la flûte par-dessus */
const ACCORDS = [[48, 55, 63, 67], [44, 56, 60, 63], [41, 56, 60, 65], [43, 55, 59, 65], [48, 55, 60, 63], [51, 55, 58, 67], [49, 56, 61, 65], [43, 55, 62, 65]], FLUTE = [[79, 82, 84, 87], [84, 80, 79, 75], [77, 80, 84, 82], [79, 77, 74, 71], [72, 75, 79, 84], [82, 79, 75, 79], [80, 77, 73, 77], [74, 77, 79, 83]], MESURE = 2.7;

export class Orchestre {
  constructor({ fort = [8, 11], doux = [4.5, 6.5], avant = 2.6, annonce = null, change = null, hasard = Math.random, muet = false } = {}) {
    Object.assign(this, { durees: { fort, doux }, avant, annonce, change, hasard }); this.fort = true; this.reste = fort[1] + 2; this.niveau = 0.35; this.dit = false; this.t = 0; this.n = -1; if (!muet) this.monte();
  }
  tire(k) { const [a, b] = this.durees[k]; return a + (b - a) * this.hasard(); }
  maj(dt, sourdine = 1) {
    if (this.mort) return; this.t += dt; this.reste -= dt; if (!this.dit && this.reste < this.avant) { this.dit = true; this.annonce?.(!this.fort); }
    if (this.reste <= 0) { this.fort = !this.fort; this.reste = this.tire(this.fort ? 'fort' : 'doux'); this.dit = false; this.change?.(this.fort); if (this.fort) this.coup(); } const but = this.fort ? 1 : 0; this.niveau += (but - this.niveau) * Math.min(1, dt * (this.fort ? 3.4 : 6)); this.joue(sourdine);
  }
  // ---------- la musique
  monte() {
    const S = studio(); if (!S) return; const A = (this.A = S.A), sr = A.sampleRate, g = (this.g = A.createGain()); g.gain.value = 0; g.connect(S.sortie);
    const n = Math.floor(sr * 2.3), ir = A.createBuffer(2, n, sr); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2.6 * (i < sr * 0.012 ? i / (sr * 0.012) : 1); } const salle = A.createConvolver(), mouille = A.createGain(), sec = A.createGain(); salle.buffer = ir; mouille.gain.value = 0.55; sec.gain.value = 0.75; const bus = A.createGain(); bus.connect(sec).connect(g); bus.connect(salle).connect(mouille).connect(g);
    this.fCordes = A.createBiquadFilter(); this.fCordes.type = 'lowpass'; this.fCordes.frequency.value = 900; this.gCordes = A.createGain(); this.gCordes.gain.value = 0.05; this.fCordes.connect(this.gCordes).connect(bus); this.fCuivres = A.createBiquadFilter(); this.fCuivres.type = 'lowpass'; this.fCuivres.frequency.value = 700; this.gCuivres = A.createGain(); this.gCuivres.gain.value = 0; this.fCuivres.connect(this.gCuivres).connect(bus);
    const osc = (type, vers, v, ecart = 0) => { const o = A.createOscillator(), q = A.createGain(); o.type = type; o.detune.value = ecart; q.gain.value = v; o.connect(q).connect(vers); o.start(); return o; }; this.cordes = ACCORDS[0].map((_, i) => [-8, 0, 7].map((e) => osc('sawtooth', this.fCordes, [0.3, 0.22, 0.2, 0.18][i] / 3, e + i))); this.cuivres = [0, 1, 2].map((i) => osc('sawtooth', this.fCuivres, 0.2, i * 3 - 3)); const lfo = A.createOscillator(), lg = (this.trem = A.createGain()); lfo.frequency.value = 7.4; lg.gain.value = 0; lfo.connect(lg).connect(this.gCordes.gain); lfo.start(); this.lfo = lfo;
    this.flute = osc('sine', (this.gFlute = A.createGain()), 0.8); this.flute2 = osc('triangle', this.gFlute, 0.12); this.gFlute.gain.value = 0; this.gFlute.connect(bus); const vib = A.createOscillator(), vg = A.createGain(); vib.frequency.value = 5.2; vg.gain.value = 9; vib.connect(vg); vg.connect(this.flute.detune); vg.connect(this.flute2.detune); vib.start(); this.vib = vib; this.bus = bus; const b = (this.bruit = A.createBuffer(1, sr, sr)), d = b.getChannelData(0); for (let i = 0; i < sr; i++) d[i] = Math.random() * 2 - 1; this.tous = [...this.cordes.flat(), ...this.cuivres, lfo, this.flute, this.flute2, vib];
  }
  /** timbale, et cymbale quand l'orchestre éclate */
  timbale(v = 0.5, f = 65) { const A = this.A; if (!A) return; const t = A.currentTime, o = A.createOscillator(), g = A.createGain(); o.frequency.setValueAtTime(f * 1.18, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.07); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(1e-4, t + 1.1); o.connect(g).connect(this.bus); o.start(t); o.stop(t + 1.15); }
  coup() { const A = this.A; if (!A) return; this.timbale(0.75); const t = A.currentTime, s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = this.bruit; f.type = 'highpass'; f.frequency.value = 5200; g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(1e-4, t + 1.9); s.connect(f).connect(g).connect(this.bus); s.start(t); s.stop(t + 2); }
  joue(sourdine) {
    const A = this.A; if (!A) return; const t = A.currentTime, k = this.niveau, m = Math.floor(this.t / MESURE), C = ACCORDS[m % ACCORDS.length];
    // si le jeu s'arrête (pause, onglet caché), plus personne ne relance ces enveloppes : la musique s'éteint d'elle-même
    const G = this.g.gain; G.cancelScheduledValues(t); G.setTargetAtTime(0.5 * sourdine, t, 0.12); G.setTargetAtTime(0, t + 0.5, 0.25);
    if (m !== this.n) { this.n = m; C.forEach((n, i) => this.cordes[i].forEach((o) => o.frequency.setTargetAtTime(hz(n), t, 0.05))); [C[1], C[2], C[3]].forEach((n, i) => this.cuivres[i].frequency.setTargetAtTime(hz(n - (i ? 0 : 12)), t, 0.02)); if (k > 0.6) { this.timbale(0.5, hz(C[0] < 45 ? C[0] : C[0] - 12)); } }
    const temps = Math.floor((this.t % MESURE) / (MESURE / 4)); if (temps !== this.tf) { this.tf = temps; const n = FLUTE[m % FLUTE.length][temps]; this.flute.frequency.setTargetAtTime(hz(n), t, 0.018); this.flute2.frequency.setTargetAtTime(hz(n), t, 0.018); if (k > 0.7 && temps === 2) this.timbale(0.32, 49); }
    this.gCordes.gain.setTargetAtTime(0.035 + 0.3 * k * k, t, 0.08); this.fCordes.frequency.setTargetAtTime(620 + 3900 * k ** 1.6, t, 0.1); this.trem.gain.setTargetAtTime(0.085 * k * k, t, 0.1); this.gCuivres.gain.setTargetAtTime(0.3 * borne((k - 0.45) / 0.55, 0, 1), t, 0.09); this.fCuivres.frequency.setTargetAtTime(500 + 1500 * k, t, 0.12); this.gFlute.gain.setTargetAtTime(0.1 * (1 - k), t, 0.16);
  }
  fin() { if (this.mort) return; this.mort = true; const A = this.A; if (!A) return; const t = A.currentTime; this.g.gain.cancelScheduledValues(t); this.g.gain.setTargetAtTime(0, t, 0.35); for (const o of this.tous) try { o.stop(t + 2); } catch { /* déjà arrêté */ } setTimeout(() => { try { this.g.disconnect(); } catch { /* page fermée */ } }, 2600); }
}
