// Panneau de mesure (F3) : images par seconde, triangles, appels, mémoire, temps processeur par module.
export class Mesure {
  constructor(R) { this.R = R; this.t = new Map(); this.pile = 0; this.nom = null; this.ips = 60; this.im = 0; this.acc = 0; this.pires = 0; this.el = null; this.dernier = 0; this.hist = new Float32Array(120); this.k = 0; }
  debut(nom) { this.nom = nom; this.pile = performance.now(); }
  fin() { const d = performance.now() - this.pile, q = this.t.get(this.nom) || [0, 0]; q[0] += (d - q[0]) * 0.06; q[1] = Math.max(q[1] * 0.995, d); this.t.set(this.nom, q); }
  image(dt) { this.hist[this.k++ % 120] = dt * 1000; this.acc += dt; this.im++; if (this.acc >= 0.5) { this.ips = this.im / this.acc; this.acc = 0; this.im = 0; if (this.el && !this.el.hidden) this.montre(); } }
  bascule(hote) {
    if (!this.el) { this.el = document.createElement('pre'); this.el.id = 'mesure'; hote.append(this.el); this.el.hidden = true; } this.el.hidden = !this.el.hidden; if (!this.el.hidden) this.montre();
  }
  montre() {
    const i = this.R.renderer.info, m = i.memory, j = performance.memory, l = [...this.t].sort((a, b) => b[1][0] - a[1][0]), h = [...this.hist].filter((v) => v > 0).sort((a, b) => b - a); const n = (v) => (v > 1e6 ? (v / 1e6).toFixed(2) + ' M' : v > 1e3 ? (v / 1e3).toFixed(0) + ' k' : v);
    this.el.textContent = `${this.ips.toFixed(0)} images/s   (1 % lentes : ${(h[1] || 0).toFixed(0)} ms)\n${n(i.render.triangles)} triangles, ${i.render.calls} appels\n${m.geometries} géométries, ${m.textures} textures${j ? `, ${(j.usedJSHeapSize / 1048576).toFixed(0)} Mo` : ''}\n` + (this.extra ? this.extra() + '\n' : '') + l.map(([k, v]) => `${k.padEnd(13)}${v[0].toFixed(2).padStart(6)} ms  max ${v[1].toFixed(1)}`).join('\n');
  }
}
