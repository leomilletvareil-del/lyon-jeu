// Système HISTOIRE : inscrit personnages et missions, tient la distribution (qui l'on joue), les compétences, les répliques d'ambiance, les textes du téléphone.
//   jeu.personnages (distribution.js)   jeu.histoire = { replique(genre, o), messagerie(), appli(cle), cleDe(qui, texte), avance }
import { gensDuJeu } from './personnages.js';
import { Distribution } from './distribution.js';
import { cleDe, bloc } from './textes.js';
import { recale } from './lieux.js';
import { CLANS, clanA, membre, vehiculeDe, relation, HUMEUR, EFFETS } from './clans.js';
import { missions, ENCHAINE, ANNONCES, JOURS } from './missions/index.js';
import { PERSONNAGES } from './personnages.js';
import { disque } from './disques.js';

export async function creer(jeu) {
  const D = (jeu.personnages = new Distribution(jeu)), defaits = [], abo = (n, f, o) => defaits.push(jeu.bus.on(n, f, o)); let etat = { version: 1 }, comp = null, amb = null, texs = null;
  recale(jeu.systemes.get('interieurs')); jeu.partie.inscris({ gens: gensDuJeu((id) => D.corps(id)), missions: missions(!!jeu.W?.secteurs) });

  // la clé d'une réplique : nom du fichier de voix, geste écrit dans la scène
  abo('parle', (e) => { e.cle ||= cleDe(e.qui, e.texte); if (!e.cle) return; const [f] = e.cle.split('_'), r = trouve(f, e.cle); if (r?.geste) try { e.acteur?.joue?.(r.geste, { duree: Math.min(3.5, e.duree) }); } catch { /* geste inconnu */ } }, -10);
  const vus = new Map(); const trouve = (f, c) => { if (!vus.size || !vus.has(c)) { const b = blocsDe(f); for (const r of b) vus.set(r.cle, r); } return vus.get(c); };
  const { blocs } = await import('./textes.js'); const blocsDe = (f) => blocs(f).flatMap((b) => bloc(f, b).l);

  const facultatif = async (nom, f) => { try { return await f(); } catch (e) { if (!/Cannot find|not found/i.test(e.message)) console.error(`[histoire] ${nom} :`, e.stack || e); return null; } };
  comp = await facultatif('compétences', async () => (await import('./competences.js')).creer(jeu, D));
  amb = await facultatif('ambiance', async () => (await import('./ambiance.js')).creer(jeu, D));
  texs = await facultatif('téléphone', async () => (await import('./telephone.js')).creer(jeu, D));

  const portes = await facultatif('portes', async () => (await import('./portes.js')).creer(jeu, D));
  const lettres = await facultatif('lettres', async () => (await import('./lettres.js')).creer(jeu, D));
  const rue = await facultatif('rue', async () => (await import('./rue.js')).creer(jeu));
  const ant = await facultatif('antenne', async () => (await import('./antenne.js')).creer(jeu));

  // on a tué un des leurs, ils s'en souviennent (hors mission : l'histoire règle ses comptes elle-même)
  abo('mort', (e) => { const c = e.cible?.camp; if (!CLANS[c] || jeu.partie.m || (e.de !== jeu.J.entite && e.coup?.de !== jeu.J.entite)) return; H.relation(c, -9, 'mort'); });
  abo('touche', (e) => { if (e.nom === 'personnage' && e.bas) { D.roue(); e.annule = true; } });
  const H = (jeu.histoire = { distribution: D, antenne: ant, rue, portes, lettres, disque, cleDe, get avance() { const S = jeu.save.done; return Object.keys(S).filter((k) => /^h\d\d/.test(k)).sort(); }, replique: (g, o) => amb?.replique(g, o) || null, messagerie: () => texs?.messagerie() || [], appli: (c) => texs?.appli(c) || [], astuce: () => texs?.astuce() || '', apprend: (c, n) => comp?.apprend(c, n), cris: (a) => amb?.cris(a) || null,
    clans: CLANS, clan: clanA, membre, vehiculeDe, relation: (c, d = 0, r) => { const v = relation(jeu.save, c, d, r); if (d) jeu.bus.emet('relation', { clan: c, valeur: v, delta: d, humeur: HUMEUR(v), raison: r }); return v; }, humeur: (c) => HUMEUR(relation(jeu.save, c)) });
  // messages et appels un peu après la mission, quand tout est calme
  const suite = (etat.suite ||= []); H.apres = (f, b, s = 20) => { suite.push({ f, b, t: s }); }; const libre = () => !jeu.partie.m && !jeu.sceneActive && !jeu.figeUi && !(jeu.police?.etoiles > 0) && !jeu.J.entite.mort && !jeu.dialogues.occupe;
  const livre = ({ f, b }) => { const B = bloc(f, b); if (!B) return; if (B.genre === 'sms') { B.l.forEach((r, i) => setTimeout(() => { const p = PERSONNAGES[r.qui] || {}; jeu.ui.message(p.nom || r.qui, r.texte, p.couleur || '#5a6272'); jeu.bus.emet('sms', { qui: r.qui, nom: p.nom, texte: r.texte, cle: r.cle }); }, i * 1500)); return; } const n = PERSONNAGES[B.avec]?.nom || ''; jeu.ui.enLigne?.(n.split(',')[0]); jeu.son?.('tel'); jeu.bus.emet('appel', { qui: B.avec, nom: n, actif: true }); let d = null; for (const r of B.l) { const p = PERSONNAGES[r.qui] || {}; d = jeu.dialogues.dis({ cle: r.qui, nom: r.nom || p.nom, couleur: p.couleur, voix: r.qui }, r.texte, { cle: r.cle }); } H.ligne = d; };
  // le Gros Caillou sur son socle : posé quand on approche ; o = {} (le vrai), { faux, nez } ou { sans: true } (on est en train de le voler)
  let roc = null, tR = 0; H.monument = (o) => { etat.roc = o || {}; if (roc) { roc.retire(); if (roc.socle) jeu.scene.remove(roc.socle); roc = null; } tR = 0; };
  const monument = async (dt) => {
    if ((tR -= dt) > 0 || jeu.M?.monuments?.gros_caillou) return; tR = 0.5; const J = jeu.J, W = jeu.W, d = Math.hypot(J.x - 187.4, J.z + 1868.1), o = etat.roc || {}; if (d > 520) { if (roc) { roc.retire(); if (roc.socle) jeu.scene.remove(roc.socle); roc = null; } return; } if (d > 430) return; if (!roc) { tR = 9; try { const C = await import('./caillou.js'); roc = C.esplanade(jeu, o); if (o.sans) roc.montre(false); } catch (e) { console.error('[histoire] caillou', e.stack || e); return; } tR = 0.5; }
    if (d < 120 && !o.sans && Array.isArray(W.poteaux) && !W.poteaux.some((q) => q.cle === 'gros_caillou')) try { W.obstacles?.ajoute?.(187.4, -1868.1, 187.4, -1868.1, W.poteaux.length); W.poteaux.push({ x: 187.4, z: -1868.1, r: 1.75, leger: false, cle: 'gros_caillou', o: {}, y: null, h: 3.6, matiere: 'pierre', quoi: 'mobilier' }); } catch { /* sans obstacles */ }
  };
  // l'horloge du jeu montre le jour : chaque mission a le sien, sans jamais reculer dans le calendrier
  H.jour = (d) => { const k = (((d - jeu.jourSemaine) % 7) + 7) % 7; if (d === undefined || !k || !Number.isFinite(k)) return; jeu.jour += k; jeu.bus.emet('jour', { j: jeu.jour }); }; abo('mission', (e) => { if (e.etat === 'debut') H.jour(JOURS[e.id]); }, -5);
  // une mission en appelle parfois une autre dans le même souffle
  let enchaine = null; abo('mission', (e) => { if (e.etat === 'reussite') for (const [f, b, s] of ANNONCES[e.id] || []) H.apres(f, b, s); if (e.etat === 'reussite') for (const [c, n] of EFFETS[e.id] || []) H.relation(c, n, e.id); if (e.etat === 'reussite' && ENCHAINE[e.id]) enchaine = { id: ENCHAINE[e.id], t: 4.5 }; else if (e.etat === 'debut') enchaine = null; });
  // une mission abandonnée ou finie ne laisse pas dans la peau de quelqu'un qu'on ne joue pas encore
  abo('mission', (e) => { if (e.etat === 'debut' || e.etat === 'reprise' || (e.etat === 'reussite' && ENCHAINE[e.id])) return; if (!D.ouverts.includes(D.cle)) { D.impose('zef'); if (e.id === 'h00') H.debut = 0; } });
  // point de départ d'une mission dans la ville : un halo, et E
  const halos = new Map(); let tH = 0; const departs = () => { if ((tH -= 0.1) > 0) return; tH = 1; const P = jeu.partie, vis = new Set(P.m || P.police?.etoiles ? [] : P.visibles.filter((d) => d.genre === 'histoire' && d.lieu)); for (const [d, o] of halos) if (!vis.has(d)) { o.halo.visible = false; o.inv.retire(); halos.delete(d); jeu.reperes.groupe.remove(o.halo); } for (const d of vis) if (!halos.has(d)) { const halo = jeu.reperes.halo(0xe0a458, 1.5); halo.visible = true; halo.position.set(d.lieu.x, jeu.W.h(d.lieu.x, d.lieu.z) - 0.05, d.lieu.z); const inv = jeu.invites.point({ x: d.lieu.x, z: d.lieu.z, r: 4.5, voiture: true, priorite: 1, texte: `${d.titre}, avec ${PERSONNAGES[d.de]?.nom || 'quelqu’un'}`, si: () => !P.m && jeu.V.vitesse < 4, action: () => P.lance(d.id) }); halos.set(d, { halo, inv }); } };
  // pendant une scène, pas de halo ni de balise dans le champ
  abo('scene', (e) => { const g = jeu.reperes?.groupe; if (g) g.visible = !e.active; });
  // première partie : le prologue commence tout seul ; ensuite, la suite de l'histoire se signale au téléphone
  abo('pret', () => { const S = jeu.save.done; if (!S.h00 && !Object.keys(S).some((k) => /^h\d\d/.test(k)) && jeu.reglages?.histoire !== false && jeu.ui.actif !== false && !jeu.save.runs) H.debut = 0.15; });

  return {
    nom: 'histoire',
    /** photographies et essais : amène le jeu à une réplique d'une mission (essai.js) */
    essai: async (id, n, o) => (await import('./essai.js')).essai(jeu, id, n, o),
    maj(dt) { if (H.debut > 0 && !jeu.figeUi && !jeu.pause && (H.debut -= dt) <= 0) { H.debut = 0; if (!jeu.partie.m) jeu.partie.lance('h00'); } if (enchaine && !jeu.partie.m && !jeu.sceneActive && (enchaine.t -= dt) <= 0) { const q = enchaine.id; enchaine = null; if (!jeu.save.done[q]) jeu.partie.lance(q); }
      if (H.ligne?.fini) { H.ligne = null; jeu.ui.enLigne?.(null); jeu.bus.emet('appel', { actif: false }); } if (suite.length && !enchaine && libre()) { suite[0].t -= dt; if (suite[0].t <= 0) livre(suite.shift()); } departs(); comp?.maj(dt); amb?.maj(dt); texs?.maj?.(dt); ant?.maj(dt); rue?.maj(dt); portes?.maj(dt); lettres?.maj(dt); if (typeof document !== 'undefined') monument(dt); },
    ambiance() {},
    sauve: () => ({ ...etat, distribution: D.sauve(), telephone: texs?.sauve?.(), ambiance: amb?.sauve?.(), antenne: ant?.sauve() }),
    charge(o) { etat = { version: 1 }; D.charge(o.distribution); texs?.charge?.(o.telephone); amb?.charge?.(o.ambiance); ant?.charge(o.antenne); },
    dispose() { for (const f of defaits) f(); comp?.dispose?.(); amb?.dispose?.(); ant?.dispose(); rue?.dispose(); portes?.dispose(); lettres?.dispose(); },
  };
}
