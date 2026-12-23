// Essaie chaque verbe des missions sous Node, puis une mort suivie d'une reprise au dernier point. node tools/sims/recit.mjs
import { jeuSansImage } from './jeu.mjs';
const jeu = await jeuSansImage(), { J, W, partie: P } = jeu, DT = 1 / 30; let ko = 0; jeu.instantane = true; P.muet = true; jeu.cycle = false; jeu.circulation.actif = 0; jeu.circulation.vide();
const dit = (n, ok, v = '') => { if (!ok) ko++; console.log(ok ? 'ok   ' : 'ÉCHEC', n, v); }, joue = async (id, max = 60, aide = null, suite = false) => { if (!suite) P.lance(id); const m = P.m; let t = 0, k = 0; while (P.m === m && t < max) { aide?.(m, t); jeu.pas(DT); t += DT; if (k++ % 20 === 0) await new Promise((r) => setTimeout(r)); } return { t, fini: P.m !== m, dernier: jeu.ui.journal.filter((l) => l.startsWith('banniere')).at(-1) || '' }; };
const O = P.accroche(20, -118); await jeu.tp(O.x, O.z, O.cap, { pied: true }); jeu.pas(DT);
const pres = (dx, dz) => { const x = J.x + dx, z = J.z + dz; return { x, z }; }, vers = (c) => { const m = jeu.marcheur; jeu.piloteMarche = () => { m.lacet = Math.atan2(c.x - J.x, c.z - J.z); return { avance: 1, cote: 0, course: 1 }; }; };
const M = (id, recit, plus = {}) => P.inscris({ missions: [{ id, titre: id, genre: 'histoire', une: false, recit, ...plus }] });
P.inscris({ gens: { tito: { nom: 'Tito', couleur: '#555', voix: 'tito' } } });

M('v-parle', function* (m) { m.dit('mado', 'Un message.'); yield* m.parle('tito', 'Salut.'); yield* m.appel('mado', ['Allô ?', ['moi', 'Oui.']]); const c = yield* m.choix('On y va ?', ['oui', 'non']); m.c = c; yield* m.attend(0.5); return { gain: 10, texte: 'dit ' + c }; });
{ const r = await joue('v-parle'); dit('dit, parle, appel, choix, attend', r.fini && r.dernier.includes('dit oui'), r.dernier + ` en ${r.t.toFixed(1)} s`); dit('sous-titres', jeu.ui.journal.some((l) => l.includes('Tito : Salut'))); }

M('v-scene', function* (m) { const a = m.acteur({ qui: 'tito', ...pres(3, 0), cap: 0 }), b = m.acteur({ nom: 'Lise', ...pres(4, 1) }); let n = 0; yield* m.scene([{ camera: { cadre: 'face', sur: a }, texte: ['tito', 'Regarde.'] }, { camera: { cadre: 'duo', sur: a, avec: b }, texte: [['tito', 'Un.'], [b, 'Deux.']], action: () => { n++; } }, { camera: { de: [J.x + 5, 3, J.z], vers: [J.x, 1, J.z], a: [J.x + 2, 2, J.z] }, duree: 1, action: () => { n++; } }]); if (n !== 2) m.echec('actions'); return { texte: 'scène' }; });
{ const r = await joue('v-scene'); dit('scène', r.fini && r.dernier.includes('réussie') && !jeu.sceneActive && !jeu.figeUi, r.dernier); }
M('v-passe', function* (m) { let n = 0; yield* m.scene([{ texte: ['mado', 'Une très longue réplique qui dure vraiment longtemps, pour voir si on peut la passer.'] }, { duree: 20, action: () => { n++; } }]); return { texte: 'passée ' + n }; });
{ const r = await joue('v-passe', 30, (m, t) => { if (t > 1) jeu.passeScene?.(); }); dit('scène passée', r.t < 3 && r.dernier.includes('passée 1'), r.dernier + ` ${r.t.toFixed(1)} s`); }

M('v-combat', function* (m) { yield* m.combat({ ennemis: [{ ...pres(9, 0), arme: 'pistolet' }, { ...pres(0, 9), arme: null }], vagues: null }); return { texte: 'combat' }; });
{ jeu.piloteMarche = () => ({ avance: 0, cote: 0 }); const r = await joue('v-combat', 40, (m, t) => { J.entite.vie = 100; if (t > 2) for (const a of m.acteurs) if (!a.entite.mort) jeu.entites.frappe(a.entite, { type: 'balle', degats: 3, partie: 'torse', de: J.entite }); }); dit('combat', r.dernier.includes('réussie'), r.dernier + ` ${r.t.toFixed(1)} s`); }
M('v-echec', function* (m) { const a = m.acteur({ nom: 'Lise', ...pres(3, 0) }); m.protege(a, 'Lise est morte'); yield* m.attend(() => false); });
{ const r = await joue('v-echec', 10, (m, t) => { if (t > 1) jeu.entites.frappe(m.acteurs[0].entite, { type: 'balle', degats: 500 }); }); dit('protège', r.dernier.includes('Lise est morte'), r.dernier); P.relance = null; }

M('v-objets', function* (m) { const o = { nom: 'la mallette', genre: 'mallette', ...pres(2.5, 0) }; yield* m.ramasse(o); yield* m.pose(o, pres(2, 0)); yield* m.fouille(pres(0.4, 0), { duree: 1 }); const r = yield* m.epreuve('serrure', { niveau: 2 }); return { texte: 'objets ' + r }; });
{ const r = await joue('v-objets', 40, (m) => { if (P.cible) vers(P.cible); if (jeu.invites.courante) jeu.action(); }); dit('ramasse, pose, fouille, épreuve', r.dernier.includes('objets true'), r.dernier + ` ${r.t.toFixed(1)} s`); jeu.piloteMarche = null; }

M('v-chrono', function* (m) { m.chrono(1.5, { texte: 'Vite', echec: 'Trop lent' }); yield* m.attend(9); });
{ const r = await joue('v-chrono', 10); dit('chrono', r.dernier.includes('Trop lent') && r.t < 2.5, r.dernier); P.relance = null; }

M('v-vole', function* (m) { const v = m.vehicule({ modele: 'sportive', x: J.x + 6, z: J.z + 2 }); yield* m.vole(v); const B = m.tire(150, 260); m.B = B; yield* m.conduit(v, B, { texte: 'Amène la voiture', etat: 5 }); return { texte: 'volée' }; });
{ const { Pilote } = jeu.V.constructor, pil = new Pilote(jeu.V); let route = null; const r = await joue('v-vole', 200, (m) => { const v = m.vehicules[0]; if (J.pied) { const d = Math.hypot(v.x - J.x, v.z - J.z); if (d > 1.6 + v.l / 2) vers(v); if (jeu.invite()?.v === v) jeu.action(); } else { jeu.pilote = (dt) => { if (P.route && P.route !== route && pil.reste < 1e9) { if (!route || pil.reste < 8) pil.nouvelle(P.route.pts); route = P.route; } const c = P.cible; return c && Math.hypot(c.x - J.x, c.z - J.z) < 8 ? pil.arrete() : pil.entree(dt, 13); }; } }); jeu.pilote = jeu.piloteMarche = null; dit('vole, conduit', r.dernier.includes('volée'), r.dernier + ` ${r.t.toFixed(0)} s`); }

M('v-file', function* (m) { const v = m.vehicule({ modele: 'berline', x: J.x + 30, z: J.z + 10 }), B = m.tire(150, 300, v); yield* m.file(v, { vers: B, min: 3, max: 160, vitesse: 11 }); return { texte: 'filé' }; });
{ const { Pilote } = jeu.V.constructor, pil = new Pilote(jeu.V); let r = null, essai = 0; for (; essai < 7 && !r?.dernier.includes('filé'); essai++) { let t0 = 0; P.relance = null; if (J.pied) jeu.joueur.tp(O.x, O.z, O.cap); r = await joue('v-file', 120, (m, t) => { const v = m.vehicules[0]; if (!v) return; if (t > t0) { t0 = t + 2; W.gps.vise(v.x, v.z); const q = W.gps.route(J.x, J.z, J.cap); if (q) pil.nouvelle(q.pts); } const d = Math.hypot(v.x - J.x, v.z - J.z); jeu.pilote = (dt) => (d < 28 ? pil.arrete() : pil.entree(dt, 14)); }); jeu.pilote = null; } dit('file', r.dernier.includes('filé'), r.dernier + ` ${r.t.toFixed(0)} s, ${essai} essai(s)`); P.relance = null; }

M('v-poursuit', function* (m) { const v = m.vehicule({ modele: 'berline', x: J.x + 25, z: J.z + 10 }); yield* m.poursuit(v, { but: 'detruit' }); return { texte: 'détruit' }; });
{ const r = await joue('v-poursuit', 60, (m, t) => { const v = m.vehicules[0]; if (v && t > 3 && v.etat !== 'epave') jeu.entites.frappe(v.entite, { type: 'balle', degats: 12, partie: 'moteur', de: J.entite }); }); dit('poursuit, détruit', r.dernier.includes('détruit'), r.dernier + ` ${r.t.toFixed(0)} s`); P.relance = null; }

// reprise : premier essai, un point, un échec ; la reprise doit sauter le début et rendre les mêmes tirages
const vu = []; M('v-point', function* (m) { const h = m.hasard(); m.dit('mado', 'début'); yield* m.attend(2); const c = yield* m.choix('Lequel ?', ['a', 'b']); m.point('milieu'); vu.push([h, c, J.x]); yield* m.attend(1); if (vu.length === 1) m.echec('raté'); return { texte: 'repris' }; });
{ jeu.ui.apresEchec = () => 'point'; const x0 = J.x; await joue('v-point', 10); dit('échec noté', !!P.relance?.p); let t = 0; while (!P.m && t < 8) { jeu.pas(DT); t += DT; await new Promise((r) => setTimeout(r)); } dit('reprise proposée', !!P.m); const r = await joue('v-point', 10, null, true); dit('reprise au point', r.dernier.includes('repris') && vu.length === 2 && vu[0][0] === vu[1][0] && vu[0][1] === vu[1][1] && r.t < 2, JSON.stringify(vu) + ` ${r.t.toFixed(1)} s ` + r.dernier); void x0; }
console.log(ko ? `ÉCHEC : ${ko}` : 'OK'); process.exit(ko ? 1 : 0);
