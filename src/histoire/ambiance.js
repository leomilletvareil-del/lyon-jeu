// Ce qui se dit dans la rue et tout seul : passants, police, clans, Zef et Fine quand il ne se passe rien. Textes : docs/histoire/scenes/ambiance_*.txt.
//   jeu.histoire.replique(genre, { humeur, x, z, heure, quartier }) -> { texte, cle, qui } | null      genre : 'passants', 'police', un clan
//   jeu.histoire.cris(acteur) -> { vu, recharge, flanc, mort, perdu, repli, grenade, esquive, rend } (équipe ARMES) | null
import { AMBIANCE } from './repliques/ambiance.js';
import { PERSONNAGES } from './personnages.js';

const liste = (f, b) => { const q = AMBIANCE[f]?.[b]; if (!q) return null; return (q.l ||= q[2].map(([n, qui, texte, nom, geste]) => ({ cle: `ambiance_${f}_${String(n).padStart(2, '0')}_${qui}`, qui, texte, nom: nom || null, geste: geste || null }))); };
const CLANS_VOIX = { soyeux: 1, mutuelle: 1, mariniers: 1, bienveillance: 1, ravaleurs: 1 };
const NOMS = ['vu', 'recharge', 'flanc', 'mort', 'perdu', 'repli', 'grenade', 'esquive', 'rend'];
/** quartier du jeu -> famille de répliques */
const COIN = (q = '') => (/croix-rousse|pentes|saint-vincent|chartreux/i.test(q) ? 'pentes' : /jean|georges|paul|fourvi|just/i.test(q) ? 'vieux' : /ainay|bellecour|jacobins|cordeliers|nizier|terreaux|celestins|célestins/i.test(q) ? 'presquile' : null);

export function creer(jeu, D) {
  const J = jeu.J, dits = new Map(), S = { t: 30, calme: 0, vite: 0, dernier: 0 }, tirees = new Map(); let fini = [];
  /** au hasard, sans redire les dernières */
  const tire = (f, b) => { const l = liste(f, b); if (!l?.length) return null; const k = f + '/' + b, v = tirees.get(k) || []; let r = null; for (let i = 0; i < 12 && !r; i++) { const q = l[Math.floor(Math.random() * l.length)]; if (!v.includes(q.cle)) r = q; } r ||= l[0]; v.push(r.cle); while (v.length > l.length * 0.6) v.shift(); tirees.set(k, v); return r; };
  const replique = (genre, { humeur = 'potins', x = J.x, z = J.z, heure = jeu.heure, quartier = null } = {}) => {
    if (!AMBIANCE[genre]) return null; const L = []; if (genre === 'passants' && ['potins', 'indifference'].includes(humeur)) { const c = COIN(quartier || jeu.W.lieu(x, z).quartier); if (c) L.push('coin_' + c); if (heure > 21 || heure < 6) L.push('nuit'); if (jeu.ambiance === 'pluie') L.push('pluie'); if (heure > 6 && heure < 10) L.push('matin'); } const choix = [humeur, humeur, ...L].filter((b) => AMBIANCE[genre][b]); return choix.length ? tire(genre, choix[Math.floor(Math.random() * choix.length)]) : tire(genre, Object.keys(AMBIANCE[genre])[0]);
  };
  const cris = (a) => { const c = AMBIANCE[a?.qui] ? a.qui : AMBIANCE[a?.camp] ? a.camp : null; if (!c) return null; let q = dits.get(c); if (!q) { q = {}; for (const n of NOMS) { const l = liste(c, n); if (l) q[n] = l.map((r) => r.texte); } dits.set(c, q); } return Object.keys(q).length ? q : null; };

  // ---------- Zef et Fine, quand on les laisse tranquilles
  const ditA = new Map();
  const seul = (b, repos = 18) => { const c = D.cle, t = jeu.temps; if (!AMBIANCE[c]?.[b] || jeu.partie.m || jeu.sceneActive || jeu.figeUi || jeu.dialogues.occupe || t - S.dernier < repos || J.entite.mort) return false; let r = null; for (let i = 0; i < 5 && !r; i++) { const q = tire(c, b); if (q && t - (ditA.get(q.cle) ?? -9999) > 900) r = q; } if (!r) return false; ditA.set(r.cle, t); S.dernier = t; jeu.dialogues.dis({ cle: c, nom: PERSONNAGES[c].nom, couleur: PERSONNAGES[c].couleur, voix: c }, r.texte, { cle: r.cle }); return true; };
  const on = (n, f) => fini.push(jeu.bus.on(n, f)); on('choc', (e) => { if (e.v === J.vehicule && e.force > 5) seul('choc', 9); }); on('degats', (e) => { if (e.cible === J.entite && e.degats > 6) seul('blesse', 14); }); on('vol_vehicule', () => seul('vole', 6)); on('explosion', (e) => { if (Math.hypot(e.x - J.x, e.z - J.z) < 60) seul('explosion', 8); }); on('ambiance', (e) => { if (e.nom === 'pluie') S.t = Math.min(S.t, 3); });
  // ---------- la rue : les phrases toutes faites des passants deviennent les nôtres, et les gens se parlent quand on passe près d'eux
  const STOCK = { peur: /^(Au secours|Il est armé|Appelez la police|Mon Dieu|Courez|Prends-la|Ne me fais pas)/, colere: /^(Eh, ça va pas|Mais pousse|Tu me cherches|Non mais|Doucement, hein|Et le clignotant|Je note ta plaque|Tu l.as eu où|On fait un constat|Ma voiture ! Elle avait|Mais regarde devant)/, voleur: /^(Eh ! Ma voiture|Au voleur|Reviens ici|Il y a mon chat|Je t.ai vu, toi)/, arme: /^(D.accord, d.accord|J.ai rien fait|Prenez tout|Je bouge pas)/ };
  const dure = (t) => 1.1 + t.length * 0.058, femme = (f) => /^f/i.test(f?.sq?.nom || ''), genre = (f) => (femme(f) ? 'passante' : 'passant');
  const pour = (bloc, qui) => { for (let i = 0; i < 9; i++) { const r = tire('passants', bloc); if (!r) return null; if (r.qui === qui) return r; } return null; };
  const parText = new Map(); const cleA = (t) => { if (!parText.size) for (const f in AMBIANCE) for (const b in AMBIANCE[f]) for (const r of liste(f, b)) parText.set(r.texte, r.cle); return parText.get(t) || null; };
  fini.push(jeu.bus.on('parle', (e) => {
    if (e.cle || !e.texte) return; const c = cleA(e.texte); if (c) { e.cle = c; return; } const a = e.acteur || e.qui; if (!a || typeof a !== 'object' || (a.camp && a.camp !== 'civil')) return;
    for (const m in STOCK) if (STOCK[m].test(e.texte)) { const r = pour(m, genre(a.fig)); if (r) { e.texte = r.texte; e.cle = r.cle; e.duree = dure(r.texte); } return; }
  }, -9));
  /** un passant, un agent ou l'homme d'un clan dit quelque chose tout près ; rien ne l'a provoqué */
  const Vie = { t: 12, dit: new WeakMap() };
  const cause = () => {
    if (!J.pied || J.v > 3.4 || jeu.partie.m || jeu.sceneActive || jeu.figeUi || jeu.dialogues.occupe || jeu.police?.etoiles > 0 || jeu.interieurs?.courant || J.entite.mort) return 4; const t = jeu.temps, libre = (o) => t - (Vie.dit.get(o) ?? -999) > 150;
    const garde = jeu.acteurs?.pres?.(J.x, J.z, 8, (a) => !a.mort && !a.inerte && a.parle && (a.camp === 'police' || CLANS_VOIX[a.camp] || CLANS_VOIX[a.qui]) && libre(a))?.[0];
    if (garde && !garde.alerte) { const g = garde.camp === 'police' ? 'police' : CLANS_VOIX[garde.qui] ? garde.qui : garde.camp, h = jeu.heure, humeur = g === 'police' ? (h > 22 || h < 5 ? 'ronde_nuit' : Math.random() < 0.3 ? 'verbalise' : 'planton') : { ami: 'ami', cordial: 'ami', hostile: 'froid', ennemi: 'froid' }[jeu.histoire?.humeur?.(g)] && Math.random() < 0.6 ? { ami: 'ami', cordial: 'ami', hostile: 'froid', ennemi: 'froid' }[jeu.histoire.humeur(g)] : h > 21 || h < 6 ? 'nuit' : 'garde', r = tire(g, humeur) || tire(g, 'garde'); if (r) { Vie.dit.set(garde, t); garde.parle(r.texte, {}); return 14 + Math.random() * 14; } }
    const F = jeu.systemes?.get?.('gens')?.foule || jeu.gens?.foule, l = (F?.proches?.(J.x, J.z, 7.5) || []).filter((p) => !p.pan && !p.promu && p.f && libre(p)); if (!l.length) return 3; const p = l.find((q) => q.groupe) || l[(Math.random() * l.length) | 0], h = jeu.heure, L = ['potins', 'potins', 'meteo', 'foot', 'travaux', 'immobilier', 'clans', 'telephone'], c = COIN(jeu.W.lieu(p.x, p.z).quartier);
    if (c) L.push('coin_' + c, 'coin_' + c); if (c === 'vieux' || c === 'presquile') L.push('touriste'); if ((h > 11.5 && h < 14) || (h > 18.5 && h < 21.5)) L.push('gourmand', 'gourmand'); if (h > 21 || h < 5.5) L.push('nuit', 'nuit', 'nuit'); if (h > 5.5 && h < 9.5) L.push('matin', 'matin'); if (jeu.ambiance === 'pluie') L.push('pluie', 'pluie', 'pluie'); if (jeu.temps - (S.bruit ?? -999) < 150) L.push('apres_fait', 'apres_fait', 'apres_fait', 'apres_fait', 'apres_fait');
    if (!p.groupe && Math.random() < 0.12 && J.v < 1.6) L.splice(0, L.length, 'galant'); const r = pour(L[(Math.random() * L.length) | 0], genre(p.f)); if (!r) return 2; Vie.dit.set(p, t); const d = dure(r.texte); p.f.parle = true; setTimeout(() => { if (p.f) p.f.parle = false; }, d * 1000); jeu.bus.emet('parle', { qui: null, nom: '', acteur: p, texte: r.texte, voix: r.qui, cle: r.cle, duree: d }); return 13 + Math.random() * 17;
  };
  on('explosion', () => { S.bruit = jeu.temps; }); on('mort', () => { S.bruit = jeu.temps; });
  const FOURVIERE = { x: -745, z: -490 };
  const regarde = () => { const c = jeu.camera, d = Math.hypot(FOURVIERE.x - J.x, FOURVIERE.z - J.z); if (d < 260 || d > 1500 || !c?.getWorldDirection) return false; const v = (S.v ||= new jeu.THREE.Vector3()); c.getWorldDirection(v); const a = Math.atan2(FOURVIERE.x - J.x, FOURVIERE.z - J.z), b = Math.atan2(v.x, v.z); return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 0.22; };
  return {
    replique, cris, tire, seul,
    maj(dt) {
      if (jeu.ui.actif !== false && (Vie.t -= dt) <= 0) Vie.t = cause(); if (jeu.partie.m || jeu.ui.actif === false) return; S.vite = !J.pied && J.v > 24 ? S.vite + dt : 0; if (S.vite > 4) { S.vite = -20; seul('vitesse', 25); } S.calme = J.v < 0.3 && !jeu.figeUi ? S.calme + dt : 0; if (S.calme > 45) { S.calme = -60; seul('attente', 30); }
      if ((S.t -= dt) > 0) return; S.t = 48 + Math.random() * 70; const h = jeu.heure, c = COIN(jeu.W.lieu(J.x, J.z).quartier), L = ['seul', 'seul']; if (regarde()) L.push('fourviere', 'fourviere', 'fourviere'); if (jeu.ambiance === 'pluie') L.push('pluie', 'pluie'); if (h > 22 || h < 5) L.push('nuit', 'nuit'); if (h > 6 && h < 9.5) L.push('matin'); if (c) L.push('coin_' + c, 'coin_' + c); const F = AMBIANCE[D.cle] || {}, l = L.filter((b) => F[b]); if (l.length) seul(l[Math.floor(Math.random() * l.length)], 20);
    },
    sauve: () => undefined, charge() {}, dispose() { for (const f of fini) f(); fini = []; },
  };
}
