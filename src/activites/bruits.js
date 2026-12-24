// Petits bruits fabriqués pour les activités, avec le mixage du jeu (jeu.sonO) : acier, gravier, bois, corde, foule. Muets sans son.
export class Bruits {
  constructor(jeu) { this.jeu = jeu; }
  get S() { const S = this.jeu.sonO; return S?.env && S.ac ? S : null; }
  lieu(x, z, portee = 60) { const S = this.S; return S && x !== undefined ? S.place(x, z, portee) : { v: 1, pan: 0, d: 0 }; }
  /** deux boules qui se cognent : clair et bref, plus aigu si c'est fort */
  acier(force, x, z) { const S = this.S; if (!S) return; const p = this.lieu(x, z), v = Math.min(1, force / 6) * (0.25 + p.v * 0.9); for (const [f, d, a] of [[2870, 0.09, 0.10], [4310, 0.06, 0.07], [6120, 0.035, 0.05], [1240, 0.05, 0.05]]) S.ton(f * (0.985 + Math.random() * 0.03), 0, d * (0.7 + force * 0.06), { v: a * v, type: 'triangle' }); S.coup(S.b.pas1, { v: 0.9 * v, vite: 1.9, pan: p.pan, echo: 0.6 }); }
  /** boule qui tombe sur le sol */
  gravier(force, x, z) { const S = this.S; if (!S) return; const p = this.lieu(x, z), v = Math.min(1, force / 5) * (0.25 + p.v); S.coup(S.b.pas0, { v: 1.5 * v, vite: 0.55 + Math.random() * 0.1, pan: p.pan, coupe: 1700, echo: 0.2 }); S.coup(S.b.pas2, { v: 0.5 * v, vite: 1.3, pan: p.pan, echo: 0.1 }); }
  bois(force = 0.6, x, z) { const S = this.S; if (!S) return; const p = this.lieu(x, z), v = force * (0.25 + p.v); S.ton(310, 0, 0.09, { v: 0.12 * v, type: 'triangle', fin: 240 }); S.ton(820, 0, 0.03, { v: 0.06 * v, type: 'square' }); S.coup(S.b.pas1, { v: 0.8 * v, vite: 0.9, pan: p.pan }); }
  souffle(force = 0.5) { const S = this.S; if (!S?.b?.rose) return; S.coup(S.b.pas2, { v: 0.35 * force, vite: 0.7, coupe: 900, echo: 0 }); }
  /** de petites mains */
  applaudit(n = 8, v = 0.5) { const S = this.S; if (!S) return; for (let i = 0; i < n * 5; i++) setTimeout(() => S.coup(S.b['pas' + (i % 3)], { v: v * (0.25 + Math.random() * 0.4), vite: 1.7 + Math.random() * 0.9, pan: Math.random() * 1.4 - 0.7, echo: 0.6 }), 60 + Math.random() * 1500); }
  note(f, t = 0, d = 0.3, v = 0.08, type = 'triangle') { this.S?.ton(f, t, d, { v, type }); }
  /** cloche d'argent : quelque chose de trouvé */
  trouvaille() { [[659, 0], [988, 0.09], [1319, 0.18], [1976, 0.30]].forEach(([f, t]) => this.note(f, t, 1.1, 0.06)); }
}
