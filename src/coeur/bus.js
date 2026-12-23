// Événements du jeu : les systèmes se parlent sans se connaître.
//   const fin = bus.on('tir', (e) => …);   bus.emet('tir', { x, y, z, bruit: 80, de });   fin();
// Noms communs et contenu : docs/CONTRAT2.md, « Événements ».
export class Bus {
  constructor() { this.t = new Map(); }
  on(nom, f, ordre = 0) { let l = this.t.get(nom); if (!l) this.t.set(nom, (l = [])); const e = { f, ordre }; l.push(e); l.sort((a, b) => a.ordre - b.ordre); return () => { const i = l.indexOf(e); if (i >= 0) l.splice(i, 1); }; }
  une(nom, f) { const fin = this.on(nom, (e) => { fin(); f(e); }); return fin; }
  /** renvoie l'événement ; un abonné peut y écrire e.annule = true */
  emet(nom, e = {}) { if (nom === this.muet) return e; const l = this.t.get(nom); if (l) for (const a of [...l]) try { a.f(e); } catch (err) { console.error(`[bus] ${nom}`, err); } return e; }
  /** exécute f sans que `nom` soit émis : quelqu'un d'autre l'a déjà annoncé */
  sans(nom, f) { const av = this.muet; this.muet = nom; try { return f(); } finally { this.muet = av; } }
  attend(nom, si = () => true) { return new Promise((ok) => { const fin = this.on(nom, (e) => { if (si(e)) { fin(); ok(e); } }); }); }
}
