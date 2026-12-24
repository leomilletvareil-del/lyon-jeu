// Fumée, feu et étincelles des véhicules, par les particules de l'équipe lumière (R.particules). Sans elles (niveau très léger, essais), rien ne s'affiche mais rien ne casse.
import * as THREE from 'three';
const m = new THREE.Matrix4(), p = new THREE.Vector3();
export class Foyers {
  constructor(ctx) { this.ctx = ctx; this.t = 0; this.tic = 0; this.feux = new Set(); }
  get P() { return this.ctx.R?.particules || this.ctx.particules || null; }
  emet(nom, o) { try { this.P?.emet?.(nom, o); } catch (e) { if (!this.dit) { this.dit = true; console.warn('[vehicules] particules', e.message); } } }
  /** réaction immédiate à ce qui vient de céder */
  evenement(e, v) {
    const q = e.monde; if (!q) return; if (e.type === 'vitre' || e.type === 'phare') this.emet('eclats_verre', { ...q, n: 10 }); else if (e.type === 'arrache' || e.type === 'bat') { this.emet('eclats_metal', { ...q, n: 6 }); this.emet('poussiere_beton', { ...q, n: 3 }); } else if (e.type === 'pneu') this.emet('fumee_bouche', { ...q, n: 5 }); else if (e.type === 'feu') this.emet('feu', { ...q, n: 6 });
    else if (e.type === 'explosion') { if (this.ctx.R?.explosion) { this.ctx.R.explosion({ x: q.x, y: q.y, z: q.z, rayon: 5.5, force: 1 }); return; } this.emet('boule_feu', { ...q, n: 16 }); this.emet('fumee_noire', { ...q, n: 14 }); this.emet('etincelles', { ...q, n: 40 }); this.emet('eclats_metal', { ...q, n: 24 }); this.emet('souffle', { ...q, n: 16 }); this.emet('braises', { ...q, n: 30 }); this.ctx.R?.eclair?.({ ...q, couleur: 0xffa050, portee: 40, intensite: 30, duree: .5 }); }
  }
  /** flammes dressées (recettes de l'équipe ARMES) : trois foyers qui suivent la carcasse, moteur d'abord, puis habitacle et coffre */
  flammes(v, k, M, d) {
    const P = this.P, r = P.recettes; if (!r?.flammes || !P.source) return false; if (!v.flammes) { const B = k.boites.moteur, f = v.fiche; v.flammes = [[0, B[4] - .05, (B[2] + B[5]) / 2, 1.35, 0], [f.largeur * .12, f.hauteur * .42, -f.longueur * .02, 1.8, 1], [-f.largeur * .10, f.hauteur * .40, -f.longueur * .33, 1.55, 1]].map(([x, y, z, t, apres], i) => ({ x, y, z, t, apres, s: P.source('flammes', { x: 0, y: -90, z: 0, debit: 0, taille: t }), p: i !== 1 && r.flammes_pied ? P.source('flammes_pied', { x: 0, y: -90, z: 0, debit: 0, taille: t }) : null })); this.feux.add(v); }
    v.tFeu = this.tic; const em = .8 + .8 * (1 - (this.ctx.R?.ambiance?.nuit || 0)), loin = Math.min(1, Math.max(.3, 26 / Math.max(1, d))); for (const f of v.flammes) { const force = Math.min(1, k.feu) * (f.apres && !k.explose ? Math.max(0, k.feu - .5) * 2 : 1); p.set(f.x, f.y, f.z).applyMatrix4(M); for (const [s, q] of [[f.s, 26], [f.p, 9]]) if (s) { s.x = p.x; s.y = p.y; s.z = p.z; s.debit = q * force * loin; s.taille = f.t * (.5 + .5 * Math.min(1, k.feu)); s.emission = em; } } return true;
  }
  etouffe(v) { if (v.flammes) for (const f of v.flammes) { f.s.arrete(); f.p?.arrete(); } v.flammes = null; this.feux.delete(v); }
  maj(dt, L, joueurs, camera) {
    if (!this.P || dt <= 0) return; this.t += dt; this.tic++; const c = camera.position, un = (v, M, vit) => {
      const k = v.casse; if (!k || (k.feu <= 0 && k.fumee <= 0)) return; const B = k.boites.moteur, d = Math.hypot(M.elements[12] - c.x, M.elements[14] - c.z); if (d > 160) return; const f = d > 70 ? .4 : 1, vx = Math.sin(vit.cap) * vit.v * .35, vz = Math.cos(vit.cap) * vit.v * .35, pose = (x, y, z) => p.set(x, y, z).applyMatrix4(M), au = (n) => Math.random() < n * dt * f;
      const mx = (Math.random() - .5) * .8, mz = B[2] + Math.random() * (B[5] - B[2]); if (k.fumee > 0 && k.feu <= 0 && au(3 + k.fumee * 5)) { pose(mx, B[4] + .1, mz); const noir = k.fumee > .82; this.emet(noir ? 'fumee_noire' : 'fumee', { x: p.x, y: p.y, z: p.z, vx, vy: 1.1, vz, n: .34, taille: noir ? .42 : .5 + .3 * k.fumee, opacite: noir ? .45 : .45 + .3 * k.fumee }); } // un filet de vapeur, puis une fumée sombre : jamais un mur opaque
      if (k.feu > 0) { const tout = k.explose, belles = this.flammes(v, k, M, d); if (!belles) for (let i = 0; i < (tout ? 3 : 1); i++) if (au((tout ? 26 : 12) * (.3 + k.feu))) { const long = v.fiche.longueur * .42; pose((Math.random() - .5) * v.fiche.largeur * .8, tout ? .45 + Math.random() * v.fiche.hauteur * .55 : B[4], tout ? (Math.random() * 2 - 1) * long : mz); this.emet('feu', { x: p.x, y: p.y, z: p.z, vx, vz, n: 1 }); } if (au(6.5 * k.feu)) { pose(mx, v.fiche.hauteur * .9, tout ? (Math.random() - .5) * 2 : mz); this.emet('fumee_noire', { x: p.x, y: p.y, z: p.z, vx, vy: 3.4, vz, n: .34, taille: .78, opacite: .62 }); } if (au(3)) { pose(mx, 1, mz); this.emet('braises', { x: p.x, y: p.y, z: p.z, n: 2 }); }
        if (!v.lueur && this.ctx.R?.lampes) v.lueur = this.ctx.R.lampes.ajoute([{ x: 0, y: 0, z: 0, couleur: 0xff8a36, portee: 14, intensite: 1, halo: 0, jour: .35 }]); if (v.lueur) { const q = v.lueur.lampes[0]; pose(0, 1.2, tout ? 0 : mz); q.x = p.x; q.y = p.y; q.z = p.z; q.intensite = k.feu * (2.2 + Math.sin(this.t * 17) * .5 + Math.sin(this.t * 31) * .4); v.lueur.change(); } } else if (v.lueur) { v.lueur.retire(); v.lueur = null; }
    };
    for (const v of L) if (v?.casse && v.vu) un(v, m.fromArray(v.M), { cap: v.cap, v: v.casse.vfA || 0 }); for (const j of joueurs) un(j, j.groupe.matrixWorld, { cap: j.groupe.rotation.y, v: j.casse.vfA || 0 }); for (const v of this.feux) if (v.tFeu !== this.tic) this.etouffe(v);
  }
  dispose() { for (const v of [...this.feux]) this.etouffe(v); }
}
