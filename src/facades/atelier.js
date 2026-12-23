// Côté page : les ouvriers (Web Workers) des façades et les réserves qu'on se partage.
export const NBAT = 16384;                                         // immeubles présents à la fois (un point chacun dans la texture d'état)
/** Nombre fixe d'ouvriers. Chacun a sa file ; deux travaux d'avance au plus, pour que le plus urgent passe vite même quand on roule. */
export class Atelier {
  constructor(fabrique, n, avance = 2) {                            // avance : travaux envoyés d'avance à chaque ouvrier (1 sur téléphone : un seul secteur ouvert à la fois en mémoire)
    this.mort = false; this.avance = avance; this.o = Array.from({ length: n }, () => { const o = { w: fabrique(), file: [], cours: new Map(), n: 0 }; o.w.onmessage = (e) => this.recu(o, e.data); o.w.onerror = (e) => console.error('ouvrier façades :', e.message || e); return o; });
  }
  /** k : ouvrier (n'importe quel entier) ; prio : nombre ou fonction, le plus petit d'abord ; cle : pour tout annuler d'un coup ; passe : tampons donnés à l'ouvrier */
  fais(k, t, d = {}, { prio = 0, cle = null, passe = [] } = {}) {
    if (this.mort) return Promise.reject(annule()); const N = this.o.length, o = this.o[((k % N) + N) % N];
    return new Promise((ok, ko) => { o.file.push({ t, d, prio, cle, passe, ok, ko }); this.lance(o); });
  }
  tous(t, d) { return Promise.all(this.o.map((_, k) => this.fais(k, t, d, { prio: -1e9 }))); }
  lance(o) {
    while (o.cours.size < this.avance && o.file.length) {
      let m = 0, b = Infinity; o.file.forEach((q, i) => { const p = typeof q.prio === 'function' ? q.prio() : q.prio; if (p < b) { b = p; m = i; } });
      const q = o.file.splice(m, 1)[0], n = ++o.n; o.cours.set(n, q); o.w.postMessage({ t: q.t, n, ...q.d }, q.passe);
    }
  }
  recu(o, { n, r, erreur }) { const q = o.cours.get(n); if (!q) return; o.cours.delete(n); this.lance(o); if (erreur) q.ko(new Error(erreur)); else q.ok(r); }
  annule(cle) { for (const o of this.o) { const L = o.file.filter((q) => q.cle === cle); if (!L.length) continue; o.file = o.file.filter((q) => q.cle !== cle); for (const q of L) q.ko(annule()); } }
  get attente() { return this.o.reduce((s, o) => s + o.file.length + o.cours.size, 0); }
  dispose() { this.mort = true; for (const o of this.o) { o.w.terminate(); for (const q of [...o.file, ...o.cours.values()]) q.ko(annule()); o.file = []; o.cours.clear(); } }
}
const annule = () => Object.assign(new Error('annulé'), { name: 'AbortError' });
export const estAnnule = (e) => e?.name === 'AbortError';

/** Entiers de 0 à n - 1 prêtés par plages contiguës, rendus et recollés. */
export class Plages {
  constructor(n) { this.n = n; this.L = [[0, n]]; }
  prend(k) { if (!k) return 0; for (let i = 0; i < this.L.length; i++) { const p = this.L[i]; if (p[1] < k) continue; const a = p[0]; p[0] += k; p[1] -= k; if (!p[1]) this.L.splice(i, 1); return a; } return -1; }
  rend(a, k) { if (!k || a < 0) return; let i = 0; while (i < this.L.length && this.L[i][0] < a) i++; this.L.splice(i, 0, [a, k]); for (let j = Math.max(0, i - 1); j < this.L.length - 1 && j <= i;) { const p = this.L[j], q = this.L[j + 1]; if (p[0] + p[1] === q[0]) { p[1] += q[1]; this.L.splice(j + 1, 1); } else j++; } }
  get libres() { return this.L.reduce((s, p) => s + p[1], 0); }
}
