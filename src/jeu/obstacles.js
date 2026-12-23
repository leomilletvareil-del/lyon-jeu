// Poteaux, arbres, tables, murets : relus autour du joueur auprès des modules, sans perdre ceux qui sont déjà tombés.
import { Segments } from './outils.js';
const PORTEE = 110;
export class Obstacles {
  constructor(jeu) { this.jeu = jeu; const { W, M } = jeu; this.fixes = [...W.poteaux]; this.sources = ['mobilier', 'vegetation', 'boutiques', 'monuments', 'sol'].filter((n) => typeof M[n].obstacles === 'function'); this.tombes = new Set(); this.x = this.z = 1e9; this.t = 0; }
  maj(dt) {
    const { jeu, sources } = this, { J, W, M } = jeu; if (!sources.length || (this.t -= dt) > 0) return; this.t = 0.5; if (Math.hypot(J.x - this.x, J.z - this.z) < 28 && jeu.temps > 6) return; this.x = J.x; this.z = J.z;
    for (const q of W.poteaux) if (q.tombe) this.tombes.add(q.cle);
    const H = new Segments(8, -1300, -2200), P = [], met = (o) => {
      const cle = o.cle ?? `${o.x.toFixed(1)}_${o.z.toFixed(1)}`; if (this.tombes.has(cle)) return; H.ajoute(o.x, o.z, o.x, o.z, P.length);
      const r = o.r ?? Math.max(0.18, ((o.dx || 0.4) + (o.dz || 0.4)) / 4), arbre = typeof cle === 'string' && cle.startsWith('arbre');
      P.push({ x: o.x, z: o.z, r, leger: !!o.leger, renverse: o.renverse, cle, o, y: null, h: o.h ?? (arbre ? 4.5 : o.leger ? 1.05 : r > 0.45 ? 1 : 5), matiere: o.matiere || (arbre ? 'bois' : 'metal'), quoi: arbre ? 'arbre' : 'mobilier' });
    };
    for (const o of this.fixes) if (Math.abs(o.x - this.x) < PORTEE && Math.abs(o.z - this.z) < PORTEE) met(o);
    for (const n of sources) try { for (const o of M[n].obstacles(this.x, this.z, 90)) met(o); } catch (e) { console.warn('[jeu] obstacles', n, e.message); sources.splice(sources.indexOf(n), 1); break; }
    W.obstacles = H; W.poteaux = P; if (jeu.attente && M.boutiques.terrasses) jeu.attente(M.boutiques.terrasses(this.x, this.z, 90));
  }
}
