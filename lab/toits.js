// La ville vue de haut, dans le vrai jeu assemblé : node tools/photo.mjs lab/toits.js fourviere,fourviere_nuit --t 960x540 --n 3 --p floin=1250
//   vue libre : --p "vue=nom,x,h,z,cx,ch,cz,fov,ambiance"   (h = hauteur au-dessus du sol sous la caméra, ch = altitude visée)
import * as THREE from 'three';
await import('./jeu.js');
const jeu = window.__jeu, { R, W } = jeu, q = new URLSearchParams(location.search), canvas = document.querySelector('canvas');
//            x, hauteur, z            vise x, altitude, z     champ  ambiance
const VUES = {
  fourviere: [-700, 24, -545, 330, 4, -330, 40, 'matin'],
  fourviere_soir: [-700, 24, -545, 330, 4, -330, 40, 'heuredoree'],
  fourviere_nuit: [-700, 24, -545, 330, 4, -330, 40, 'nuit'],
  fourviere_large: [-700, 26, -545, 700, 10, -260, 66, 'apresmidi'],
  vieux_lyon: [-560, 34, -470, -330, 6, -640, 50, 'heuredoree'],
  croix_rousse: [330, 16, -1700, 1500, 20, -500, 52, 'heuredoree'],
  part_dieu: [1462, 178, -640, -400, 0, -520, 50, 'matin'],
  toits: [60, 42, -610, 118, 18, -500, 55, 'matin'],
  terreaux: [70, 1.7, -1062, 200, 12, -1098, 60, 'apresmidi'],
  confluence: [-250, 3, 1700, -330, 14, 1900, 62, 'apresmidi'],
  etats_unis: [2700, 14, 2600, 2900, 12, 2750, 60, 'apresmidi'],
  duchere: [-2050, 30, -3150, -2350, 100, -3350, 55, 'apresmidi'],
};
if (q.get('vue')) for (const v of q.get('vue').split(';')) { const [n, ...a] = v.split(','); VUES[n] = [...a.slice(0, 7).map(Number), a[7] || 'apresmidi']; }
window.__vues = q.get('vue') ? q.get('vue').split(';').map((v) => v.split(',')[0]) : Object.keys(VUES);
window.__photo = async (nom, images = 3) => {
  const [x, h, z, cx, cy, cz, fov, amb] = VUES[nom]; jeu.regleAmbiance(q.get('amb') || amb, 0); await W.relief.prepare?.(x, z, 700); const y = W.relief.hAt(x, z) + h; jeu.J.pied = true; jeu.marcheur?.place?.(x, y - h, z, 0); jeu.J.x = x; jeu.J.z = z; jeu.J.y = y - h; jeu.marcheur?.montre?.(false);
  jeu.libre = [x, y, z, cx, cy, cz, fov]; jeu.pas(1 / 30); await jeu.force({ x, y, z }); const F = jeu.M.facades; console.log(nom, JSON.stringify(F.bilan?.() || {}), 'horizon', F.X?.horizon.triangles, 'triangles'); let i; for (let k = 0; k < images; k++) { jeu.pas(1 / 60); jeu.rend(); i = R.renderer.info.render; }
  return { url: canvas.toDataURL('image/jpeg', 0.92), triangles: i.triangles, appels: i.calls };
};
void THREE;
