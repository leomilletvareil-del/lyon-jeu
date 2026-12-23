// Fumée, feu et étincelles des véhicules, par les particules de l'équipe lumière (R.particules). Sans elles (niveau très léger, essais), rien ne s'affiche mais rien ne casse.
import * as THREE from 'three';
const m = new THREE.Matrix4(), p = new THREE.Vector3();
export class Foyers {
  constructor(ctx) { this.ctx = ctx; this.t = 0; }
  get P() { return this.ctx.R?.particules || this.ctx.particules || null; }
  emet(nom, o) { try { this.P?.emet?.(nom, o); } catch (e) { if (!this.dit) { this.dit = true; console.warn('[vehicules] particules', e.message); } } }
  /** réaction immédiate à ce qui vient de céder */
  evenement(e, v) {
    const q = e.monde; if (!q) return; if (e.type === 'vitre' || e.type === 'phare') this.emet('eclats_verre', { ...q, n: 10 }); else if (e.type === 'arrache' || e.type === 'bat') { this.emet('eclats_metal', { ...q, n: 6 }); this.emet('poussiere_beton', { ...q, n: 3 }); } else if (e.type === 'pneu') this.emet('fumee_bouche', { ...q, n: 5 }); else if (e.type === 'feu') this.emet('feu', { ...q, n: 6 });
    else if (e.type === 'explosion') { if (this.ctx.R?.explosion) { this.ctx.R.explosion({ x: q.x, y: q.y, z: q.z, rayon: 5.5, force: 1 }); return; } this.emet('boule_feu', { ...q, n: 16 }); this.emet('fumee_noire', { ...q, n: 14 }); this.emet('etincelles', { ...q, n: 40 }); this.emet('eclats_metal', { ...q, n: 24 }); this.emet('souffle', { ...q, n: 16 }); this.emet('braises', { ...q, n: 30 }); this.ctx.R?.eclair?.({ ...q, couleur: 0xffa050, portee: 40, intensite: 30, duree: .5 }); }
  }
  maj(dt, L, joueurs, camera) {
    if (!this.P || dt <= 0) return; this.t += dt; const c = camera.position, un = (v, M, vit) => {
      const k = v.casse; if (!k || (k.feu <= 0 && k.fumee <= 0)) return; const B = k.boites.moteur, d = Math.hypot(M.elements[12] - c.x, M.elements[14] - c.z); if (d > 160) return; const f = d > 70 ? .4 : 1, vx = Math.sin(vit.cap) * vit.v * .35, vz = Math.cos(vit.cap) * vit.v * .35, pose = (x, y, z) => p.set(x, y, z).applyMatrix4(M), au = (n) => Math.random() < n * dt * f;
      const mx = (Math.random() - .5) * .8, mz = B[2] + Math.random() * (B[5] - B[2]); if (k.fumee > 0 && au(5 + k.fumee * 14)) { pose(mx, B[4] + .1, mz); this.emet(k.fumee > .55 ? 'fumee_noire' : 'fumee', { x: p.x, y: p.y, z: p.z, vx, vy: .4, vz, n: 1 }); }
      if (k.feu > 0) { const tout = k.explose; for (let i = 0; i < (tout ? 3 : 1); i++) if (au((tout ? 26 : 12) * (.3 + k.feu))) { const long = v.fiche.longueur * .42; pose((Math.random() - .5) * v.fiche.largeur * .8, tout ? .45 + Math.random() * v.fiche.hauteur * .55 : B[4], tout ? (Math.random() * 2 - 1) * long : mz); this.emet('feu', { x: p.x, y: p.y, z: p.z, vx, vz, n: 1 }); } if (au(8 * k.feu)) { pose(mx, v.fiche.hauteur * .9, tout ? (Math.random() - .5) * 2 : mz); this.emet('fumee_noire', { x: p.x, y: p.y, z: p.z, vx, vz, n: 1 }); } if (au(3)) { pose(mx, 1, mz); this.emet('braises', { x: p.x, y: p.y, z: p.z, n: 2 }); }
        if (!v.lueur && this.ctx.R?.lampes) v.lueur = this.ctx.R.lampes.ajoute([{ x: 0, y: 0, z: 0, couleur: 0xff8a36, portee: 14, intensite: 1, halo: 0, jour: .35 }]); if (v.lueur) { const q = v.lueur.lampes[0]; pose(0, 1.2, tout ? 0 : mz); q.x = p.x; q.y = p.y; q.z = p.z; q.intensite = k.feu * (2.2 + Math.sin(this.t * 17) * .5 + Math.sin(this.t * 31) * .4); v.lueur.change(); } } else if (v.lueur) { v.lueur.retire(); v.lueur = null; }
    };
    for (const v of L) if (v?.casse && v.vu) un(v, m.fromArray(v.M), { cap: v.cap, v: v.casse.vfA || 0 }); for (const j of joueurs) un(j, j.groupe.matrixWorld, { cap: j.groupe.rotation.y, v: j.casse.vfA || 0 });
  }
  dispose() {}
}
