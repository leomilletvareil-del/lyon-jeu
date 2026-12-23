// Les assiettes de la Mère Grenaille : elles défilent sur un fil, à trois distances ; une balle les casse.
import * as THREE from 'three';
export class Cibles {
  /** points : trois points du stand ; vue : là où se tient le tireur */
  constructor(h, points, vue) { this.h = h; this.P = points.map((p) => h.pt(p)); this.V = h.pt(vue); this.l = []; this.jeu = h.jeu; h.m.defait.push(() => this.retire()); }
  assiette(i, n, vite) {
    const j = this.jeu, p = this.P[i % this.P.length], V = this.V, a = Math.atan2(p.x - V.x, p.z - V.z), y0 = (p.y ?? j.W.h(p.x, p.z)), geo = (this.geo ||= new THREE.CylinderGeometry(0.17, 0.13, 0.025, 28).rotateX(Math.PI / 2)), mat = j.ctx.mat.variante ? j.ctx.mat.variante('plastique', { color: new THREE.Color(['#f2efe6', '#dfe6ee', '#efe0d2', '#e8ecd8'][i % 4]) }) : new THREE.MeshStandardMaterial({ color: '#f2efe6' }), el = new THREE.Mesh(geo, mat); j.scene.add(el);
    const o = { u: -1.5 - (i % 3) * 0.7, v: vite * (i % 2 ? -1 : 1), cassee: false, el, p, a, y: y0 + 1.15 + (i % 3) * 0.32 }; if (o.v < 0) o.u *= -1; o.e = j.entites.ajoute({ genre: 'objet', camp: 'cible', x: p.x, y: o.y, z: p.z, r: 0.22, h: 0.4, vx: 0, vz: 0, vie: 1, vieMax: 1, mort: false, touche: () => { this.casse(o); return false; } }); this.l.push(o); void n; return o;
  }
  casse(o) { if (o.cassee) return; o.cassee = true; this.n++; const j = this.jeu; j.scene.remove(o.el); j.son?.('verre'); j.bus.emet('vitre', { x: o.e.x, y: o.y, z: o.e.z, L: 0.3, H: 0.3, nx: 0, nz: 1, quoi: { L: 0.3, H: 0.3 } }); try { j.R?.particules?.emet?.('eclat', { x: o.e.x, y: o.y, z: o.e.z, n: 10 }); } catch { /* sans effets */ } setTimeout(() => j.entites.retire(o.e), 0); }
  /** n assiettes, s secondes ; rend le nombre de cassées */
  *service(n, s) {
    const m = this.h.m; this.n = 0; if (this.jeu.ui.actif === false) { yield* m.attend(1.2); return Math.ceil(n * 0.7); } const L = Array.from({ length: n }, (_, i) => this.assiette(i, n, 0.55 + (i % 3) * 0.22)); let t = 0; if (!this.jeu.armes) this.simple();
    while (t < s && this.n < n) { t += m.dt; for (const o of L) if (!o.cassee) { o.u += o.v * m.dt; if (Math.abs(o.u) > 2.1) o.v *= -1; const c = Math.cos(o.a), q = Math.sin(o.a); o.e.x = o.p.x + c * o.u; o.e.z = o.p.z - q * o.u; o.e.y = o.y - 0.2; o.el.position.set(o.e.x, o.y + Math.sin(t * 3 + o.u) * 0.03, o.e.z); o.el.rotation.y = o.a; } m.jauge('service', { valeur: 1 - t / s, texte: `${this.n} sur ${n}` }); yield; } m.jauge('service', null); this.fin?.(); for (const o of L) if (!o.cassee) { this.jeu.scene.remove(o.el); this.jeu.entites.retire(o.e); } return this.n;
  }
  /** sans l'équipe ARMES : un tir tout simple, au centre de l'écran */
  simple() { const j = this.jeu, d = new THREE.Vector3(); this.fin?.(); this.fin = j.bus.on('touche', (e) => { if (e.nom !== 'tirer' || !e.bas) return; j.camera.getWorldDirection(d); const o = j.camera.position, q = j.entites.rayon({ x: o.x, y: o.y, z: o.z }, { x: d.x, y: d.y, z: d.z }, 60, { sauf: j.J.entite }); j.son?.('choc', 0.5); if (q) j.entites.frappe(q.e, { type: 'balle', degats: 20, de: j.J.entite, partie: 'torse', dx: d.x, dy: d.y, dz: d.z, force: 1 }); }); }
  retire() { for (const o of this.l) { this.jeu.scene.remove(o.el); this.jeu.entites.retire(o.e); } this.l = []; this.fin?.(); this.fin = null; }
}
