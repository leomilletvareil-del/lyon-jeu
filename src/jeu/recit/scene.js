// Petites cinématiques : une suite de plans { camera, texte, action, duree }. Bandes noires, joueur immobile, passable.
import * as THREE from 'three';
import { borne, lisse } from '../outils.js';
const A = new THREE.Vector3(), B = new THREE.Vector3(), CADRES = { face: [1.35, 1.52, 34], epaule: [1.05, 1.62, 40], duo: [3.1, 1.45, 42], profil: [1.7, 1.5, 34], large: [7.5, 2.6, 48], dessus: [6, 8.5, 50] };       // distance, hauteur, focale (degrés)
const pt = (q) => ({ x: q.x, y: q.y, z: q.z, cap: q.cap || 0, h: q.entite?.h || q.h || 1.75 });

export class Scene {
  constructor(jeu, plans, { passable = true, m = null } = {}) { this.jeu = jeu; this.plans = plans; this.passable = passable; this.m = m; this.i = -1; this.fini = false; this.t = 0; this.fondu = 0; }
  lance() { const j = this.jeu; j.sceneActive = this; j.passeScene = () => this.passe(); j.bloque('scene'); j.ui.bandes(true); j.ui.scene?.(true); j.bus.emet('scene', { active: true }); j.cameraPrise = (cam, dt, brut) => this.camera(cam, brut); this.suivant(); return this; }
  /** le joueur passe la scène : les actions des plans restants sont quand même faites */
  passe() { if (!this.passable || this.fini || this.t < 0.25) return; this.jeu.dialogues.vide(); for (let k = this.i + 1; k < this.plans.length; k++) try { this.plans[k].action?.(this.m, true); } catch (e) { console.error('[scène]', e.stack || e); } this.finit(); }
  finit() { if (this.fini) return; this.fini = true; const j = this.jeu; if (j.sceneActive === this) { j.sceneActive = null; j.passeScene = null; j.cameraPrise = null; j.debloque('scene'); j.ui.bandes(false); j.ui.scene?.(false); j.cam.saut = true; j.cam.enchaine(0.7); j.bus.emet('scene', { active: false }); } }
  suivant() {
    this.i++; const p = this.plans[this.i]; if (!p) { this.finit(); return; } this.t = 0; this.attend = null; this.lignes = []; this.cadre = null; const tx = p.texte, l = !tx ? [] : Array.isArray(tx[0]) ? tx : [tx];
    for (const q of l) { const w = this.m ? this.m.qui(q[0]) : { nom: q[0] }; if (this.m && !this.lignes.length && !p.camera?.sur) this.m.dernierParleur = w.acteur || (w.cle === (this.jeu.personnages?.courant?.cle || 'moi') ? this.jeu.J : this.m.dernierParleur); this.lignes.push(this.jeu.dialogues.dis(w, q[1], q[2])); } if (p.action) { const r = p.action(this.m, false); if (r?.then) { this.attend = true; Promise.resolve(r).catch(() => {}).finally(() => { this.attend = false; }); } } this.duree = p.duree ?? (l.length ? 0.35 : 2.5);
  }
  maj(dt) { if (this.fini) return; this.t += dt; if (this.lignes.every((l) => l.fini) && !this.attend && this.t >= this.duree) this.suivant(); }
  // ---------- caméra
  /** place calculée une fois par plan, du côté dégagé */
  calcule(c) {
    const W = this.jeu.W, J = this.jeu.J, qui = (q) => (typeof q === 'string' ? this.m?.qui(q).acteur || J : q), S = pt(qui(c.sur) || this.m?.dernierParleur || J), V = c.avec ? pt(qui(c.avec)) : null, [d0, h0, f0] = CADRES[c.cadre] || CADRES.face, d = c.dist || d0, h = c.h ?? h0; let cap = S.cap, vise = { x: S.x, y: S.y + S.h * 0.86, z: S.z };
    if (V) { cap = Math.atan2(V.x - S.x, V.z - S.z); if (c.cadre === 'duo') vise = { x: (S.x + V.x) / 2, y: (S.y + V.y) / 2 + S.h * 0.8, z: (S.z + V.z) / 2 }; } if (c.cadre === 'large' || c.cadre === 'dessus') vise.y -= 0.4;
    const essaie = (cote) => { let x, z; const a = { face: cap + cote * 0.42, epaule: 0, duo: cap + cote * 1.45, profil: cap + cote * 1.35, large: cap + cote * 0.8, dessus: cap + cote * 0.6 }[c.cadre] ?? cap; if (c.cadre === 'epaule' && V) { x = V.x + Math.sin(cap) * 0.85 + Math.cos(cap) * cote * 0.42; z = V.z + Math.cos(cap) * 0.85 - Math.sin(cap) * cote * 0.42; } else { const o = c.cadre === 'duo' ? vise : S; x = o.x + Math.sin(a) * (d + (c.cadre === 'duo' && V ? Math.hypot(V.x - S.x, V.z - S.z) * 0.35 : 0)); z = o.z + Math.cos(a) * d; } const libre = W.murs.rayon(vise.x, vise.z, x, z); return { x: vise.x + (x - vise.x) * Math.min(1, libre * 0.92), z: vise.z + (z - vise.z) * Math.min(1, libre * 0.92), libre }; };
    let p = essaie(c.cote || 1); if (p.libre < 0.8) { const q = essaie(-(c.cote || 1)); if (q.libre > p.libre) p = q; } return { de: [p.x, S.y + h, p.z], vers: [vise.x, vise.y, vise.z], fov: c.fov || f0, y: true };
  }
  camera(cam, dt) {
    const p = this.plans[this.i], c = p?.camera; if (!c) { if (!this.libre) { this.libre = this.calcule({ cadre: 'large', sur: this.jeu.J }); } this.met(cam, this.libre, 0); return; }
    if (!this.cadre) { const W = this.jeu.W, abs = (q) => [q[0], W.h(q[0], q[2]) + q[1], q[2]]; this.cadre = c.de ? { de: abs(c.de), a: c.a ? abs(c.a) : null, vers: c.vers ? (Array.isArray(c.vers) ? abs(c.vers) : c.vers) : null, fov: c.fov || 45 } : this.calcule(c); } this.met(cam, this.cadre, lisse(0, 1, this.t / Math.max(1, this.lignes?.reduce((t, l) => t + (l.duree || 0), 0) || this.duree || 4)));
  }
  met(cam, q, k) {
    A.set(...q.de); if (q.a) A.lerp(B.set(...q.a), k); const v = q.vers; if (Array.isArray(v)) B.set(...v); else if (v) B.set(v.x, v.y + 1.5, v.z); const t = this.jeu.temps; cam.up.set(0, 1, 0); cam.position.set(A.x + Math.sin(t * 0.7) * 0.008, A.y + Math.sin(t * 0.9 + 1) * 0.008, A.z); cam.lookAt(B); cam.fov = borne(q.fov, 12, 80);
  }
}
