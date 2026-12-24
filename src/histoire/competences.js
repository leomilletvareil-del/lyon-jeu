// Ce que chacun sait faire. X (ou la touche « competence ») :
//   Zef, au volant : la Débaroule. Le temps s'étire, la voiture tient, les escaliers deviennent des routes qui hésitent.
//   Fine, à pied : l'Oreille. La ville se tait, on voit battre les gens derrière les murs, et la porte qui respire.
//   Jo, à pied : le Regard. Le temps ralentit, et l'on lit sur les gens ce qu'ils ne disent pas.
import * as THREE from 'three';
import { borne } from '../jeu/outils.js';
import { REGARDS } from './textes_monde.js';
const DUREE = { debaroule: 7, oreille: 9, regard: 8 }, REPOS = { debaroule: 48, oreille: 26, regard: 28 }, NOMS = { debaroule: 'Débaroule', oreille: 'Oreille', regard: 'Regard' };
/** ce qu'on apprend au joueur, une seule fois, au moment où il en a besoin.  t('action') = la commande telle qu'il la voit ; q = 'clavier' | 'manette' | 'tactile' */
const CONSEILS = {
  marche: (t, q) => (q === 'manette' ? 'Stick gauche : marcher. Stick droit : regarder.' : q === 'tactile' ? 'Pouce gauche : marcher. Pouce droit : regarder autour de toi.' : `${t('haut')} ${t('gauche')} ${t('bas')} ${t('droite')} : marcher. Souris : regarder. ${t('maj')} : courir.`),
  voiture: (t, q) => (q === 'manette' ? 'Gâchettes : accélérer et freiner. Stick gauche : tourner.' : q === 'tactile' ? 'Pouce gauche : accélérer, freiner, tourner.' : `${t('haut')} : accélérer. ${t('bas')} : freiner, reculer. ${t('saut')} : frein à main. ${t('action')} : descendre.`),
  chemin: (t, q) => (q === 'tactile' ? 'Suis le trait sur le plan. Touche-le pour ouvrir la grande carte.' : `Suis le trait sur le plan rond. ${t('carte')} : la grande carte.`),
  scene: (t, q) => (q === 'tactile' ? 'Une scène se passe d’un doigt sur « Passer ».' : `${t('saut')} : passer une scène.`),
  discret: (t) => `${t('accroupi')} : marcher baissé, sans bruit. On te voit moins, on ne t’entend plus.`,
  perso: (t) => `${t('personnage')} : passer de Zef à Fine, quand tu veux.`,
  regard: (t) => `${t('competence')} : le Regard. Jo lit sur les gens ce qu’ils ne disent pas.`,
  oreille: (t) => `${t('competence')} : tendre l’oreille. Fine entend ce qu’il y a derrière les murs.`,
  debaroule: (t) => `${t('competence')}, au volant : la Débaroule. Le temps ralentit, les escaliers se prennent.`,
  velo: () => 'Le vélo-cargo est à toi. Il passe partout, il n’impressionne personne.',
  portes: (t) => `Un trousseau, quarante et une clés. Les petites portes de la ville s’ouvrent (${t('action')}).`,
  porte: () => 'Une porte de plus sur le trousseau.',
  viser: (t, q) => (q === 'tactile' ? 'Viser, puis tirer. Retiens ton souffle : la lunette se calme.' : `${t('viser')} : viser à la lunette. ${t('tirer')} : tirer. Bouge le moins possible.`),
  cygne: (t, q) => (q === 'tactile' ? 'Pouce gauche : pédaler et tourner. Relâche de temps en temps : les mollets reviennent.' : `${t('haut')} : pédaler. Relâche de temps en temps : les mollets reviennent.`),
  quatre: (t) => `Marche quand ils respirent fort. Dans le silence, ne bouge plus. ${t('accroupi')} : à pas de loup.`,
  aspirateur: (t, q) => (q === 'tactile' ? 'Bouton d’action : aspirer. Tant que ça ronfle, personne ne te voit. Le fil fait neuf mètres.' : `${t('action')}, tenu : aspirer. Tant que ça ronfle, personne ne te voit. Le fil fait neuf mètres.`),
  ballon: (t, q) => (q === 'tactile' ? 'Pouce gauche, vers le haut : le feu, on monte. Vers le bas : on descend. Le vent change avec la hauteur.' : `${t('haut')} : le feu, on monte. ${t('bas')} : on descend. Le vent change avec la hauteur.`),
  joute: (t, q) => `${q === 'tactile' ? 'Le manche, gauche et droite' : `${t('gauche')} et ${t('droite')}`} : l’équilibre. ${q === 'tactile' ? 'Haut et bas' : `${t('haut')} et ${t('bas')}`} : la lance. ${t('action')}, tenu juste avant le choc : encaisser.`,
};

export function creer(jeu, D) {
  const J = jeu.J, V = jeu.V, S = { charge: { debaroule: 1, oreille: 1, regard: 1 }, actif: null, t: 0, vus: new Set(jeu.save.conseils || []), indice: null }, R = jeu.R, image = !!R?.scene && typeof document !== 'undefined', ronds = []; let groupe = null;
  const cle = () => D.courant?.competence, possible = (c) => (c === 'debaroule' ? !J.pied && !!J.vehicule : c === 'oreille' ? J.pied || !!J.vehicule : c === 'regard' ? J.pied : false);
  const demarre = (c) => { S.actif = c; S.t = 0; jeu.ralenti?.(c === 'debaroule' ? 0.5 : 0.72); jeu.bus.emet(c, { actif: true }); jeu.bus.emet('competence', { cle: c, actif: true }); R.filtre?.(c === 'oreille' ? 'souvenir' : 'ralenti', c === 'oreille' ? 0.55 : 0.7, 0.3); if (c === 'oreille') montre(); if (c === 'regard') lis(0); };
  const arrete = () => { if (!S.actif) return; const c = S.actif; S.actif = null; jeu.ralenti?.(1); jeu.vitesse = 1; jeu.bus.emet(c, { actif: false }); jeu.bus.emet('competence', { cle: c, actif: false }); R.filtre?.(c === 'oreille' ? 'souvenir' : 'ralenti', 0, 0.3); for (const r of ronds) r.visible = false; for (const q of mots) q.o.visible = false; };
  const fins = [jeu.bus.on('touche', (e) => { if (!e.bas || !(e.nom === 'competence' || (e.nom === 'epaule' && !jeu.entrees?.k?.viser))) return; const c = cle(); if (!c || !possible(c) || jeu.figeUi || jeu.sceneActive) return; if (S.actif) arrete(); else if (S.charge[c] > 0.15) demarre(c); else jeu.ui.toast(c === 'oreille' ? 'Laisse-la se reposer les oreilles.' : c === 'regard' ? 'Elle ferme les yeux deux minutes.' : 'Gisèle souffle. Toi aussi.'); e.annule = true; }, -4),
    jeu.bus.on('argent', (e) => { if (e.raison === 'Frôlement' || e.raison === 'Dérapage') S.charge.debaroule = Math.min(1, S.charge.debaroule + 0.09); }), jeu.bus.on('oreille', (e) => { if (e.indice) S.indice = { x: e.indice.x, z: e.indice.z, t: 60 }; }), jeu.bus.on('mission', () => { S.indice = null; arrete(); }), jeu.bus.on('personnage', arrete), jeu.bus.on('scene', (e) => { if (e.active) arrete(); })];

  // ---------- l'Oreille : un anneau par personne, qui bat ; la porte qui respire bat plus lentement
  const montre = () => { if (!image || groupe) return; groupe = new THREE.Group(); groupe.name = 'oreille'; jeu.scene.add(groupe); const g = new THREE.RingGeometry(0.72, 1, 40); for (let i = 0; i < 30; i++) { const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#f5f1e8', transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); o.renderOrder = 900; o.frustumCulled = false; o.visible = false; groupe.add(o); ronds.push(o); } }; const proches = [];
  const ecoute = () => {
    if (!image) return; proches.length = 0; for (const e of jeu.entites.tout) { if (e === J.entite || e.L || e.mort || e.genre === 'objet') continue; const d = Math.hypot(e.x - J.x, e.z - J.z); if (d < 46 && Math.abs((e.y || 0) - J.y) < 9) proches.push([d, e]); } proches.sort((a, b) => a[0] - b[0]); const T = jeu.temps; let k = 0;
    const pose = (x, y, z, r, a, c) => { const o = ronds[k++]; if (!o) return; o.visible = true; o.position.set(x, y, z); o.quaternion.copy(jeu.camera.quaternion); o.scale.setScalar(r); o.material.opacity = a; o.material.color.set(c); };
    if (S.indice) { const u = (T * 0.45) % 1; pose(S.indice.x, jeu.W.h(S.indice.x, S.indice.z) + 1.3, S.indice.z, 0.3 + u * 1.5, (1 - u) * 0.95, '#d9b45a'); } for (const [d, e] of proches.slice(0, 28)) { const v = Math.hypot(e.vx || 0, e.vz || 0), u = (T * (1.05 + v * 0.35) + (e.x * 7 + e.z * 3) * 0.1) % 1; pose(e.x, e.y + 1.25, e.z, 0.16 + u * (0.45 + v * 0.12), (1 - u) * (1 - d / 52) * 0.9, e.camp === 'civil' ? '#f5f1e8' : '#ff8a6b'); } for (; k < ronds.length; k++) ronds[k].visible = false;
  };
  // ---------- le Regard : une phrase courte au-dessus de chacun ; ceux de l'histoire ont la leur (a.regardMot)
  const mots = []; const etiquette = (i) => { if (mots[i]) return mots[i]; const c = document.createElement('canvas'); c.width = 512; c.height = 96; const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: T, depthTest: false, depthWrite: false, transparent: true, fog: false, toneMapped: false })); o.renderOrder = 901; o.center.set(0.5, 0); o.visible = false; jeu.scene.add(o); return (mots[i] = { o, c, T, mot: '' }); };
  const mot = (e) => { const a = e.acteur || e.a; if (a?.regardMot) return a.regardMot; const l = REGARDS, k = Math.abs(Math.floor(((e.id?.length ? [...String(e.id)].reduce((s, q) => s * 31 + q.charCodeAt(0), 7) : 7) | 0) ^ Math.floor((e.n0 ??= Math.random() * 1e6)))) % l.length; return l[k]; };
  const lis = () => {
    if (!image) return; proches.length = 0; for (const e of jeu.entites.tout) { if (e === J.entite || e.L || e.mort || e.genre === 'objet') continue; const d = Math.hypot(e.x - J.x, e.z - J.z); if (d < 24 && Math.abs((e.y || 0) - J.y) < 5) proches.push([d, e]); } proches.sort((a, b) => a[0] - b[0]); let k = 0;
    for (const [d, e] of proches.slice(0, 7)) { const q = etiquette(k++), m = mot(e); if (q.mot !== m) { q.mot = m; const g = q.c.getContext('2d'); g.clearRect(0, 0, 512, 96); g.font = '600 34px Archivo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const l = Math.min(500, g.measureText(m).width + 40); g.fillStyle = 'rgba(14,16,20,.78)'; g.beginPath(); g.roundRect?.(256 - l / 2, 18, l, 60, 14); g.fill(); g.fillStyle = '#e9efe2'; g.fillText(m, 256, 50, 480); q.T.needsUpdate = true; } const s = 0.62 + d * 0.055; q.o.scale.set(s * 5.33 * 0.36, s * 0.36, 1); q.o.position.set(e.x, (e.y || 0) + 1.98, e.z); q.o.material.opacity = Math.min(1, S.t * 3) * (1 - d / 40); q.o.visible = true; } for (; k < mots.length; k++) if (mots[k]) mots[k].o.visible = false;
  };
  // ---------- la Débaroule : la voiture va où elle regarde, même sur des marches
  const roule = (dt) => { if (J.pied || !J.vehicule) { arrete(); return; } const s = Math.sin(V.cap), c = Math.cos(V.cap), l = V.vx * c - V.vz * s, f = V.vx * s + V.vz * c, k = Math.min(1, dt * 3.4), gaz = jeu.entrees?.conduite?.().gaz ?? 0; V.vx -= l * c * k; V.vz += l * s * k; if (gaz > 0.2 && f > 3 && f < 34) { V.vx += s * 3 * dt; V.vz += c * 3 * dt; } };
  const apprend = (c) => { const f = CONSEILS[c]; if (!f || (S.vus.has(c) && c !== 'porte')) return; S.vus.add(c); jeu.save.conseils = [...S.vus]; const u = jeu.ui, q = jeu.entrees?.dernier || 'clavier'; u.toast?.(f((a) => u.nomTouche?.(a) || a, q), 8); };
  jeu.bus.on('monte', () => { if (D.cle === 'zef' && jeu.partie.m?.def.id === 'h03') apprend('debaroule'); });
  return {
    S, apprend, arrete,
    maj(dt) {
      const c = cle(); if (S.actif) { const q = S.actif, brut = dt / (jeu.vitesse || 1); S.t += brut; S.charge[q] = borne(S.charge[q] - brut / DUREE[q], 0, 1); if (S.charge[q] <= 0 || c !== q) arrete(); else if (q === 'oreille') ecoute(); else if (q === 'regard') lis(); else roule(dt); } else for (const q in S.charge) S.charge[q] = borne(S.charge[q] + dt / REPOS[q], 0, 1);
      if (S.indice && (S.indice.t -= dt) <= 0) S.indice = null; const visible = c && (S.actif || (S.charge[c] < 0.995 && possible(c))); if (visible) { jeu.ui.jauge?.('competence', { valeur: S.charge[c], texte: NOMS[c], couleur: S.actif ? '#d9b45a' : '', rang: 9 }); S.jauge = true; } else if (S.jauge) { jeu.ui.jauge?.('competence', null); S.jauge = false; }
    },
    dispose() { for (const f of fins) f(); if (groupe) jeu.scene.remove(groupe); for (const q of mots) { jeu.scene.remove(q.o); q.T.dispose(); } },
  };
}
