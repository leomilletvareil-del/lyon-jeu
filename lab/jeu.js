// Photographie le vrai jeu assemblé : node tools/photo.mjs lab/jeu.js [vues] [--q niveau] [--amb nuit] [--p "secours=facades,sol"]
// Chaque vue place le joueur, laisse vivre la ville quelques secondes sans dessiner, attend les chargements, puis dessine 2 ou 3 images.
import * as THREE from 'three';
import { creerRendu } from '../src/rendu/index.js';
import { creerJeu } from '../src/jeu/jeu.js';

const q = new URLSearchParams(location.search), niveau = q.get('q') || 'haute', ambiance = q.get('amb') || 'apresmidi', [LA, HA] = (q.get('t') || '1280x720').split('x').map(Number);
document.body.style.cssText = 'margin:0;background:#000;overflow:hidden'; const canvas = document.createElement('canvas'); document.body.append(canvas);
const choix = {}; for (const n of (q.get('sans') || '').split(',').filter(Boolean)) choix[n] = false; for (const n of (q.get('secours') || '').split(',').filter(Boolean)) choix[n] = 'secours';
// [x, z, vers x, vers z, à pied ?, ambiance, caméra, options]
// options : place [x, z, cap] = où mettre la voiture ; de [x, z, hauteur], vers, fov = plan fixe ; fait = code joué avant l'image, avec jeu et vit(secondes) ; essai = [équipe, nom…] = scène préparée par le système de cette équipe, qui rend { de, vers, fov, avant?(k) } ou rien
export const VUES = {
  bellecour: [62, 86, -200, 60, false, 'apresmidi', 'poursuite'],
  republique: [277, -470, 279, -650, true, 'matin'],
  jacobins: [128, -262, 100, -330, false, 'heuredoree', 'poursuite'],
  terreaux: [70, -1062, 200, -1098, true, 'apresmidi'],
  quai_saint_antoine: [-52, -520, -30, -640, false, 'heuredoree', 'poursuite'],
  saint_jean: [-366, -480, -329, -605, true, 'matin'],
  grande_cote: [-68.5, -1492, -69, -1385, true, 'heuredoree'],
  fourviere: [-724, -541, 60, -380, true, 'apresmidi'],
  bellecour_nuit: [62, 86, -200, 60, false, 'nuit', 'poursuite'],
  jacobins_nuit: [128, -262, 100, -330, true, 'nuit'],
  quai_pluie: [-52, -520, -30, -640, false, 'pluie', 'poursuite'],
  republique_nuit: [274.5, -452, 278, -640, true, 'nuit'],
  capot: [205, -760, 180, -900, false, 'apresmidi', 'capot'],
  interieur: [205, -760, 180, -900, false, 'heuredoree', 'interieur'],
  // écran titre : la passerelle rouge du palais de justice devant Fourvière au couchant ; le mât au tiers droit, le titre se pose en bas à gauche
  accueil: [-58, -371, -300, -400, true, 'heuredoree', null, { de: [-66, -380, 4], vers: [-378, -452, 38], fov: 46 }],
  accueil2: [-58, -371, -300, -400, true, 'heuredoree', null, { de: [-70, -372, 2.4], vers: [-380, -440, 44], fov: 50 }],
  accueil5: [-74, -378, -300, -400, true, 'heuredoree', null, { de: [-77, -377, 2.2], vers: [-380, -448, 46], fov: 50 }],
  accueil7: [-74, -378, -300, -400, true, 'heuredoree', null, { de: [-76, -375.5, 2], vers: [-380, -440, 52], fov: 47 }],
  accueil8: [-76, -380, -300, -400, true, 'heuredoree', null, { de: [-79, -379.5, 1.9], vers: [-380, -447, 56], fov: 52 }],
  accueil9: [-74, -378, -300, -400, true, 'nuit', null, { de: [-77, -377, 2.2], vers: [-380, -448, 50], fov: 50 }],
  pentes_voiture: [-105, -1420, -120, -1600, false, 'matin', 'poursuite'],
};
window.__VUES = VUES;   // le tour permanent (tools/tour.sh) y ajoute les vues demandées par les équipes
const R = await creerRendu({ canvas, niveau, ambiance, base: '/' }); R.taille(LA, HA);
const ouvrier = (chemin) => new Worker('/__w/' + chemin, { type: 'module' });
const t0 = performance.now(), jeu = await creerJeu({ R, base: '/', niveau, ouvrier, choix, reglages: { histoire: false }, limite: 400000, ville: q.has('ville') && q.get('ville') !== '0', etape: (t, f) => { if (q.has('bavard')) console.log(`${Math.round(f * 100)} % ${t} ${Math.round(performance.now() - t0)} ms`); } });
console.log('modules :', JSON.stringify(jeu.M.etat), Math.round(performance.now() - t0), 'ms'); jeu.cycle = false; jeu.partie.muet = true; window.__jeu = jeu;
if (q.get('js')) await (0, eval)(q.get('js'));
const vit = (s) => { for (let i = 0; i < s * 30; i++) jeu.pas(1 / 30); };
// plan fixe : la caméra du jeu est remplacée au moment de dessiner
const cadre = (p) => { const c = R.camera, h = jeu.W.h(p.de[0], p.de[1]); c.position.set(p.de[0], h + p.de[2], p.de[1]); c.fov = p.fov; c.updateProjectionMatrix(); c.lookAt(p.vers[0], h + p.vers[2], p.vers[1]); c.updateMatrixWorld(true); };
window.__vues = q.get('vues') ? q.get('vues').split(',') : Object.keys(VUES);
window.__photo = async (nom, images = 2) => {
  const v = VUES[nom], [x, z, vx, vz, pied, amb, cam, plan] = v; jeu.regleAmbiance(q.get('amb') || amb, 0); const cap = Math.atan2(vx - x, vz - z);
  let px = x, pz = z, pc = cap; if (!pied) { const e = jeu.W.reseau.proche(x, z, 60, (o) => o.t <= 6 && o.len > 12), p = [0, 0, 0, 0]; const { pointSur, decale } = await import('../src/jeu/outils.js'); pointSur(e.e.pts, e.e.cum, e.s, p); let h = Math.atan2(p[2], p[3]), s = Math.cos(h - cap) < 0 ? -1 : 1; if (e.e.o) s = Math.cos(h - cap) < -0.2 ? -1 : 1; if (s < 0) h += Math.PI; const f = jeu.W.reseau.file(e.e, e.e.o ? 1 : s, 0); void f; px = p[0]; pz = p[1]; pc = h; if (!e.e.o) { const o = Math.min(2.6, e.e.width / 4); px += -Math.cos(h) * o; pz += Math.sin(h) * o; } }
  else if (jeu.W.batimentA(x, z)) { const a = jeu.partie.accroche(x, z, true); px = a.x; pz = a.z; }
  await jeu.tp(px, pz, pc, { pied }); if (cam) jeu.cam.regle(cam); jeu.circulation.vide(); jeu.circulation.premier = true; jeu.pas(1 / 30); jeu.circulation.premier = true; vit(1.2); if (pied) jeu.marcheur.lacet = cap; await jeu.force(jeu.J); vit(0.7); if (!pied) { const a = 7; jeu.V.vx = Math.sin(pc) * a; jeu.V.vz = Math.cos(pc) * a; jeu.pilote = () => ({ gaz: 0.25, frein: 0, volant: 0 }); vit(0.5); jeu.pilote = null; }
  if (plan?.place) { await jeu.tp(plan.place[0], plan.place[1], plan.place[2], { pied: !!plan.pied }); if (!plan.pied) jeu.phares?.(true); vit(0.3); await jeu.force(jeu.J); }
  const scene = plan?.essai ? await jeu.systemes.get(plan.essai[0])?.essai?.(...plan.essai.slice(1)) : null; if (plan?.fait) await (0, eval)(`(async (jeu, vit) => { ${plan.fait} })`)(jeu, vit);
  jeu.cam.saut = true; let i; for (let k = 0; k < images; k++) { scene?.avant?.(k); jeu.pas(1 / 60); if (plan?.de || scene?.de) cadre(scene?.de ? scene : plan); jeu.rend(); i = R.renderer.info.render; } return { url: canvas.toDataURL('image/jpeg', 0.92), triangles: i.triangles, appels: i.calls };
};
window.__pret = true;
if (!q.has('photo')) { let t = performance.now(); R.renderer.setAnimationLoop(() => { const n = performance.now(), d = Math.min(0.05, (n - t) / 1000); t = n; jeu.pas(d); jeu.rend(); }); }
