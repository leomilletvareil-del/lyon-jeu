// Lumières brèves : tirs, explosions, étincelles, feux, gyrophares. Quelques-unes à la fois, lues par tous les matériaux dans trois petits tableaux d'uniformes : rien à recompiler, aucune grille à refaire.
import * as THREE from 'three';
export const LUM = 55; // intensité 1 = un lampadaire de rue courant (même échelle que lampes.js)
const tmp = new THREE.Color(), hasard = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
export function creerEclairs(U, niveau, horloge) {
  const MAX = { haute: 8, moyenne: 6, legere: 4 }[niveau] || 6, vifs = [], A = U.lyEclA.value, B = U.lyEclB.value, C = U.lyEclC.value; let t = 0;
  /** { x, y, z, couleur, rayon | portee, intensite, duree, montee, vacille, dir, angle } -> l'éclair, à déplacer ou à arrêter */
  const eclair = (o) => {
    const c = o.couleur ?? 0xffc27a; if (Array.isArray(c)) tmp.fromArray(c); else tmp.set(c);
    const e = { x: o.x, y: o.y, z: o.z, r: tmp.r, g: tmp.g, b: tmp.b, rayon: o.rayon ?? o.portee ?? 9, intensite: o.intensite ?? 3, duree: o.duree ?? .06, montee: o.montee ?? 0, vacille: o.vacille ?? 0, dir: o.dir || null, angle: o.angle ?? .6, age: 0, ne: horloge(), vu: 0, fin: Infinity, fondu: 0, g0: Math.random() * 1e3, k: 0,
      /** éteint en `s` secondes */ arrete(s = 0) { if (e.fin === Infinity) { e.fin = horloge() - e.ne + s; e.fondu = Math.max(s, 1e-3); } }, couleurs(h) { tmp.set(h); e.r = tmp.r; e.g = tmp.g; e.b = tmp.b; } };
    vifs.push(e); if (vifs.length > 64) { const i = vifs.findIndex((q) => q.duree < 1e6); vifs.splice(i < 0 ? 0 : i, 1); /* un feu ou un phare ne cède jamais sa place à un tir */ } return e;
  };
  /** une fois par image, après la caméra */
  const maj = (dt, cam, dose = 1) => { // dose : 1 la nuit ou dans un lieu clos, 0,14 en plein jour (l'image est posée huit fois plus clair)
    t += dt; let n = 0; const T = horloge();
    for (let i = vifs.length - 1; i >= 0; i--) { const e = vifs[i]; e.age = T - e.ne; const vie = Math.min(e.duree, e.fin); if (e.age >= vie && (e.vu > 0 || dt > .2)) { vifs.splice(i, 1); continue; }
      let k = 1; if (e.montee > 0) k = Math.min(1, e.age / e.montee); if (e.duree < 1e6) { const q = Math.max(0, 1 - Math.max(0, e.age - e.montee) / Math.max(e.duree - e.montee, 1e-3)); k *= q * q * (3 - 2 * q) * .75 + q * .25; } if (e.fin < Infinity) k *= Math.min(1, Math.max(0, (e.fin - e.age) / e.fondu)); if (e.vu === 0 && dt < .2) k = Math.max(k, .6); // un tir plus court qu'une image se voit quand même
      if (e.vacille) { const s = t * 11 + e.g0, a = Math.floor(s), f = s - a; k *= 1 - e.vacille * (.55 * (hasard(a) * (1 - f) + hasard(a + 1) * f) + .45 * hasard(Math.floor(s * 3.7) + 9)); }
      e.k = k * e.intensite; e.poids = e.k * e.rayon / (4 + Math.hypot(e.x - cam.x, e.y - cam.y, e.z - cam.z)); e.vu++; }
    if (vifs.length > MAX) vifs.sort((a, b) => b.poids - a.poids);
    for (const e of vifs) { if (n >= MAX) break; if (e.k <= 0) continue; const f = Math.min(e.k, 10 + 260 * dose) * LUM * dose; A[n].set(e.x, e.y, e.z, 1 / (e.rayon * e.rayon)); if (e.dir) { const l = Math.hypot(...e.dir) || 1, ce = Math.cos(e.angle), ci = Math.cos(e.angle * .5); C[n].set(e.dir[0] / l, e.dir[1] / l, e.dir[2] / l, ce); B[n].set(e.r * f, e.g * f, e.b * f, 1 / Math.max(ci - ce, 1e-3)); } else { C[n].set(0, 0, 0, -1); B[n].set(e.r * f, e.g * f, e.b * f, 1); } n++; }
    U.lyEclN.value = n; E.n = n;
  };
  const E = { eclair, maj, vifs, MAX, n: 0, vide() { vifs.length = 0; U.lyEclN.value = 0; } }; return E;
}
