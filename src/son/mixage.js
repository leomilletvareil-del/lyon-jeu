// Branches de l'équipe SON sur le mixage du jeu (jeu.sonO) : voix, musique, lieux, bruits. La voix passe devant : quand quelqu'un parle, le reste baisse.
export const borne = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lisse = (a, b, x) => { const t = borne((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** salles : durée de l'écho, clarté, premiers retours */
const SALLES = { dehors: [0.35, 5200, 0.018], rue: [0.85, 4200, 0.022], traboule: [1.5, 2600, 0.011], cour: [1.15, 3600, 0.03], piece: [0.4, 3800, 0.006], grande: [1.3, 4200, 0.02], eglise: [4.2, 2300, 0.04], cave: [2.3, 1500, 0.016], voiture: [0.12, 2400, 0.002] };
export function impulsion(ac, nom) {
  const [T, clair, av] = SALLES[nom] || SALLES.rue, sr = ac.sampleRate, n = Math.ceil(sr * Math.min(T * 1.15, 4.6)), b = ac.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) { const o = b.getChannelData(c); let y = 0, z = 0; for (let i = Math.floor(av * sr); i < n; i++) { const t = i / sr, f = clair * Math.exp(-2.2 * t / T) + 350, a = 1 - Math.exp((-6.283 * f) / sr); y += a * (Math.random() * 2 - 1 - y); z += 0.004 * (y - z); o[i] = (y - z) * Math.exp((-6.9 * t) / T) * Math.min(1, (t - av) / 0.004); } for (let k = 1; k < 7; k++) { const i = Math.floor((av + av * k * (1.35 + c * 0.13)) * sr); if (i < n) o[i] += (0.55 / k) * (k % 2 ? 1 : -1); } let e = 0; for (let i = 0; i < n; i++) e += o[i] * o[i]; e = 1 / Math.sqrt(e + 1e-9); for (let i = 0; i < n; i++) o[i] *= e; }
  return b;
}
/** deux échos en fondu : changer de lieu ne claque pas */
class Echo {
  constructor(ac, sortie) { this.ac = ac; this.entree = ac.createGain(); this.nom = ''; this.i = 0; this.v = [0, 1].map(() => { const c = ac.createConvolver(), g = ac.createGain(); c.normalize = false; g.gain.value = 0; c.connect(g).connect(sortie); return { c, g }; }); this.fait = {}; this.force = 0.3; }
  va(nom, force = 0.3) { const t = this.ac.currentTime; if (nom === this.nom) { if (Math.abs(force - this.force) > 0.02) { this.force = force; this.v[this.i].g.gain.setTargetAtTime(force, t, 0.25); } return; } if (this.bouge > t) return; this.bouge = t + 0.9; this.nom = nom; this.force = force; const a = this.v[this.i], b = this.v[(this.i ^= 1)]; b.c.buffer = this.fait[nom] ||= impulsion(this.ac, nom); this.entree.connect(b.c); b.g.gain.setTargetAtTime(force, t, 0.18); a.g.gain.setTargetAtTime(0, t, 0.18); clearTimeout(this.h); this.h = setTimeout(() => { try { this.entree.disconnect(a.c); } catch { /* déjà débranché */ } }, 850); }
}
export class Mixage {
  constructor(S) {
    this.S = S; const ac = (this.ac = S.ac), G = (v, d) => { const g = ac.createGain(); g.gain.value = v; g.connect(d); return g; };
    this.sortie = G(1, S.maitre); const cv = ac.createDynamicsCompressor(); cv.threshold.value = -20; cv.ratio.value = 2.6; cv.attack.value = 0.006; cv.release.value = 0.18; const pv = ac.createBiquadFilter(); pv.type = 'peaking'; pv.frequency.value = 2700; pv.Q.value = 0.7; pv.gain.value = 2.2; this.gVoix = G(1.25, this.sortie); cv.connect(pv).connect(this.gVoix); this.voix = G(1, cv);
    this.gMusique = G(0.8, this.sortie); this.bMusique = G(1, this.gMusique); this.musique = this.bMusique; this.gLieux = G(0.8, this.sortie); this.bLieux = G(1, this.gLieux); this.lieux = this.bLieux; this.bruits = G(1, this.sortie);
    const H = S.radio?.hab; if (H) { this.bRadio = G(1, S.maitre); H.disconnect(); H.connect(this.bRadio); } /* la radio aussi s’efface devant la voix */ this.gEcho = G(1, this.sortie); this.echo = new Echo(ac, this.gEcho); this.echo.va('rue', 0.22); this.parle = 0; this.volumes();
  }
  /** réglages du menu : voix, musique, ville */
  volumes() { const r = this.S.r, t = this.ac.currentTime; this.gVoix.gain.setTargetAtTime(1.3 * (r.voix ?? 1), t, 0.1); this.gMusique.gain.setTargetAtTime(0.95 * (r.musique ?? 0.7), t, 0.1); this.gLieux.gain.setTargetAtTime(1.05 * (r.ville ?? 0.8), t, 0.1); this.r0 = [r.voix, r.musique, r.ville].join(); }
  /** quelqu'un parle : la musique et la ville s'effacent, puis reviennent doucement */
  devant(n) { this.parle = Math.max(0, this.parle + n); const t = this.ac.currentTime, p = this.parle > 0; this.bMusique.gain.setTargetAtTime(p ? 0.34 : 1, t, p ? 0.12 : 0.7); this.bLieux.gain.setTargetAtTime(p ? 0.62 : 1, t, p ? 0.15 : 0.6); this.bRadio?.gain.setTargetAtTime(p ? 0.32 : 1, t, p ? 0.12 : 0.8); this.S.bus?.gain.setTargetAtTime(p ? 0.6 : 1, t, p ? 0.15 : 0.6); /* moteur du joueur, vent, pneus */ }
  maj() { const r = this.S.r; if ([r.voix, r.musique, r.ville].join() !== this.r0) this.volumes(); }
  /** où l'on est par rapport à l'oreille (la caméra) : { d, pan, derriere } */
  place(x, y, z) { const m = this.S.j.camera.matrixWorld.elements, dx = x - m[12], dy = y - m[13], dz = z - m[14], d = Math.hypot(dx, dy, dz) || 1e-3; if (!Number.isFinite(Math.hypot(dx, dy, dz))) return { d: 2, pan: 0, derriere: 0 }; /* personnage sans position (retiré, pas encore posé) : on l’entend quand même */ return { d, pan: borne((dx * m[0] + dy * m[1] + dz * m[2]) / d, -1, 1) * borne(d / 3, 0, 1) * 0.82, derriere: (dx * m[8] + dy * m[9] + dz * m[10]) / d }; }
}
