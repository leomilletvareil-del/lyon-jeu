// Petits objets posés dans la ville : à ramasser, à déposer, preuves, butins. jeu.objets.pose({ genre, nom, x, z, y?, cap?, halo? }) -> { x, y, z, retire(), porte(oui) }
import * as THREE from 'three';
const boite = (l, h, p, x = 0, y = h / 2, z = 0) => new THREE.BoxGeometry(l, h, p).translate(x, y, z), cyl = (r, h, x = 0, y = h / 2, z = 0, n = 14) => new THREE.CylinderGeometry(r, r, h, n).translate(x, y, z), anse = (r, t, x, y, z, a = Math.PI) => new THREE.TorusGeometry(r, t, 6, 14, a).translate(x, y, z);
/** genre -> [[géométrie, matière, couleur], …], en mètres, posé à y = 0 */
const GENRES = {
  mallette: () => [[boite(0.46, 0.33, 0.13), 'plastique', '#17181b'], [boite(0.47, 0.012, 0.135, 0, 0.165), 'metal', '#8d9096'], [anse(0.055, 0.011, 0, 0.33, 0), 'plastique', '#101114'], [boite(0.04, 0.035, 0.01, -0.13, 0.2, 0.068), 'metal', '#c8b26a'], [boite(0.04, 0.035, 0.01, 0.13, 0.2, 0.068), 'metal', '#c8b26a']],
  sac: () => [[new THREE.CapsuleGeometry(0.17, 0.36, 5, 12).rotateZ(Math.PI / 2).scale(1, 0.86, 1).translate(0, 0.15, 0), 'tissu', '#2c3a2e'], [anse(0.13, 0.014, 0, 0.26, 0.05), 'tissu', '#151a16'], [anse(0.13, 0.014, 0, 0.26, -0.05), 'tissu', '#151a16'], [boite(0.5, 0.008, 0.02, 0, 0.297), 'metal', '#777b80']],
  colis: () => [[boite(0.4, 0.27, 0.3), 'tissu', '#a9855a'], [boite(0.402, 0.272, 0.05, 0, 0.136), 'plastique', '#c9b68d'], [boite(0.12, 0.001, 0.09, 0.09, 0.2705, 0.07), 'plastique', '#eeeeea']],
  dossier: () => [[boite(0.24, 0.03, 0.32), 'tissu', '#a5523c'], [boite(0.225, 0.024, 0.3, 0.004, 0.016), 'plastique', '#ecebe4']],
  telephone: () => [[boite(0.075, 0.009, 0.155), 'plastique', '#0d0e10'], [boite(0.069, 0.001, 0.146, 0, 0.0095), 'verre', '#1a2434']],
  cle: () => [[boite(0.045, 0.013, 0.07), 'plastique', '#141518'], [boite(0.008, 0.004, 0.05, 0, 0.007, 0.055), 'metal', '#b9bcc0'], [new THREE.TorusGeometry(0.018, 0.002, 5, 14).rotateX(Math.PI / 2).translate(0, 0.006, -0.048), 'metal', '#b9bcc0']],
  bidon: () => [[boite(0.24, 0.34, 0.15), 'plastique', '#8e2c22'], [cyl(0.026, 0.05, 0.07, 0.365), 'plastique', '#17181a'], [anse(0.05, 0.013, -0.04, 0.34, 0), 'plastique', '#8e2c22']],
  tableau: () => [[boite(0.72, 0.54, 0.035).translate(0, 0, 0), 'bois', '#7a5a2c'], [boite(0.62, 0.44, 0.004, 0, 0.27, 0.0185), 'tissu', '#5d6f66']],
  statuette: () => [[cyl(0.055, 0.04), 'pierre_grise', '#5b5a57'], [new THREE.CapsuleGeometry(0.036, 0.13, 5, 12).translate(0, 0.145, 0), 'laiton', '#b08d4a'], [new THREE.SphereGeometry(0.028, 14, 10).translate(0, 0.262, 0), 'laiton', '#b08d4a']],
  billets: () => [[boite(0.16, 0.022, 0.075), 'tissu', '#7d9a86'], [boite(0.161, 0.0225, 0.018), 'plastique', '#d9d3c0']], bouteille: () => [[cyl(0.037, 0.2), 'verre', '#22402c'], [cyl(0.014, 0.09, 0, 0.245), 'verre', '#22402c'], [cyl(0.0375, 0.07, 0, 0.1), 'plastique', '#e7e0cd']], disque: () => [[boite(0.115, 0.024, 0.078), 'metal', '#5b5f66']], carnet: () => [[boite(0.1, 0.014, 0.15), 'tissu', '#1c1d20'], [boite(0.094, 0.011, 0.146, 0.003, 0.0075), 'plastique', '#ece7da']],
};
export class Objets {
  constructor(jeu) { this.jeu = jeu; this.l = []; this.geos = new Map(); this.mats = new Map(); this.t = 0; }
  matiere(nom, couleur) { const k = nom + couleur; let m = this.mats.get(k); if (!m) { const M = this.jeu.ctx.mat; try { m = M.variante(nom, { color: new THREE.Color(couleur) }); } catch { m = M.get('plastique'); } this.mats.set(k, m); } return m; }
  forme(genre) { let g = this.geos.get(genre); if (!g) this.geos.set(genre, (g = (GENRES[genre] || GENRES.colis)())); const G = new THREE.Group(); for (const [geo, m, c] of g) { const x = new THREE.Mesh(geo, this.matiere(m, c)); x.castShadow = x.receiveShadow = true; G.add(x); } return G; }
  pose({ genre = 'colis', nom = '', x, z, y, cap = 0, halo = true, echelle = 1 }) {
    const o = { genre, nom, x, z, y: y ?? this.jeu.W.h(x, z), cap, el: this.forme(genre), halo: null, retire: () => this.retire(o) }; o.el.position.set(x, o.y, z); o.el.rotation.y = cap; o.el.scale.setScalar(echelle); this.jeu.scene.add(o.el); if (halo) { o.halo = this.jeu.reperes.halo(0xffffff, 0.34); o.halo.scale.y = 0.45; o.halo.visible = true; o.halo.position.set(x, o.y, z); } this.l.push(o); return o;
  }
  retire(o) { const i = this.l.indexOf(o); if (i < 0) return; this.l.splice(i, 1); this.jeu.scene.remove(o.el); if (o.halo) { this.jeu.reperes.groupe.remove(o.halo); o.halo.material.dispose(); o.halo.geometry.dispose(); } }
  maj(dt) { this.t += dt; const J = this.jeu.J; for (const o of this.l) if (o.halo) { const d = Math.hypot(o.x - J.x, o.z - J.z); o.halo.visible = d < 60; o.halo.material.uniforms.t.value = this.t; o.halo.material.uniforms.k.value = 0.5; } }
}
