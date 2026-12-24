// Se vêtir et se faire coiffer : essayage en direct devant la caméra, garde-robe gardée, et une police qui cherche quelqu'un d'habillé autrement.
import { MAGASINS, PIECES, GENRES, COUPES } from './donnees/tenues.js';
import { auHasard } from './noyau.js';
import { cadre } from './cadre.js';

export function creer(jeu, A) {
  const S = { a: [], porte: {}, coupes: 0 }, moi = () => jeu.personnages?.cle || 'zef', porte = (c = moi()) => (S.porte[c] ||= {}); /* pièces portées, par personnage : { haut: 'bleu_travail', … } */ let ouvert = null;
  /** habits d'origine du personnage, sans ce que j'ai ajouté ni un déguisement de mission */
  const origine = (c) => { const P = jeu.personnages; if (!P?.fiche) return { avatar: null, habits: {} }; const t = P.tenues?.[c]; if (t) delete P.tenues[c]; let f = null; try { f = P.fiche(c); } finally { if (t) P.tenues[c] = t; } return { avatar: f?.avatar || null, habits: f?.habits || {} }; };
  const habits = (pieces, c) => { const o = origine(c).habits, h = { ...o, couleurs: { ...(o.couleurs || {}) } }; for (const k of Object.values(pieces)) { const p = PIECES[k]; if (!p) continue; const { couleurs, ...r } = p.h; Object.assign(h, r); Object.assign(h.couleurs, couleurs || {}); } return h; };
  const montre = (pieces) => { const c = moi(), r = jeu.marcheur?.r; try { r?.apparence?.({ avatar: origine(c).avatar, habits: habits(pieces, c) }); } catch (e) { console.error('[activités] tenue', e.stack || e); } };
  const enfile = (pieces) => { const c = moi(); S.porte[c] = { ...pieces }; const t = { avatar: origine(c).avatar, habits: habits(pieces, c), de: 'activites' }; if (jeu.personnages?.tenue) jeu.personnages.tenue(c, t); else montre(pieces); if (jeu.loi?.change) jeu.loi.change('tenue'); };
  const vendeur = (cle) => jeu.interieurs?.gens?.(cle)?.employe || { nom: MAGASINS[cle]?.titre || '', voix: 'passante' };
  const finCadre = (c) => { c.ferme(); jeu.debloque('essayage'); ouvert = null; };

  /** cabine : la liste à gauche, le personnage à droite ; chaque ligne visée s'essaie aussitôt */
  function magasin(cle) {
    const M = MAGASINS[cle]; if (!M || ouvert) return null; const avant = { ...porte() }; let ici = { ...avant }, vu = null; jeu.bloque('essayage'); const C = cadre(jeu, { dist: 3.1, vise: 0.98, cote: 0.62, fov: 38, face: true }); A.parle(vendeur(cle), auHasard(M.bonjour)); let achats = 0;
    const lignes = () => M.articles.map((a) => ({ ...a, groupe: GENRES[a.genre], icone: 'veste', achete: S.a.includes(a.cle), choisi: ici[a.genre] === a.cle }));
    const B = jeu.ui.boutique({ titre: M.titre, sous: M.sous, bouton: 'Sortir', articles: lignes(),
      apercu: (k) => { if (!k || k === vu) return; vu = k; const a = PIECES[k]; montre({ ...ici, [a.genre]: k }); C.regle(a.genre === 'bonnet' || a.genre === 'echarpe' ? { dist: 1.5, vise: 1.5, cote: 0.34 } : a.genre === 'bas' ? { dist: 2.7, vise: 0.7, cote: 0.55 } : { dist: 3.1, vise: 0.98, cote: 0.62 }); },
      achete: (k) => { const a = PIECES[k]; if (S.a.includes(k)) { if (ici[a.genre] === k) { delete ici[a.genre]; jeu.son?.('tic'); } else ici = { ...ici, [a.genre]: k }; } else { if (A.argent < a.prix) return false; A.paie(-a.prix, `${M.titre} : ${a.nom}`); S.a.push(k); achats++; ici = { ...ici, [a.genre]: k }; jeu.son?.('piece'); A.parle(vendeur(cle), auHasard(M.merci)); } enfile(ici); montre(ici); return lignes(); },
      fini: () => { montre(ici); finCadre(C); if (achats) { A.fait('vetements', achats); if (cle === 'valcourt') A.fait('valcourt', achats); jeu.bus.emet('activite', { genre: 'tenue', gagne: true, n: achats }); jeu.sauve?.(); } } }); ouvert = B; return B;
  }
  /** chez soi : ce que l'on possède, à mettre ou à ôter */
  function garderobe() {
    if (ouvert) return null; if (!S.a.length) { jeu.ui.toast('Une seule tenue : celle que tu portes. Il y a des magasins pour ça.'); return null; } let ici = { ...porte() }, vu = null; jeu.bloque('essayage'); const C = cadre(jeu, { dist: 3, vise: 0.98, cote: 0.6, fov: 38, face: true });
    const lignes = () => S.a.map((k) => PIECES[k]).filter(Boolean).sort((a, b) => Object.keys(GENRES).indexOf(a.genre) - Object.keys(GENRES).indexOf(b.genre)).map((a) => ({ ...a, groupe: GENRES[a.genre], icone: 'veste', achete: true, choisi: ici[a.genre] === a.cle, detail: ici[a.genre] === a.cle ? 'Choisis encore pour l’enlever.' : a.detail }));
    const B = jeu.ui.boutique({ titre: 'Garde-robe', sous: 'Se changer fait perdre ta trace.', bouton: 'Fermer', articles: lignes(), apercu: (k) => { if (!k || k === vu) return; vu = k; montre({ ...ici, [PIECES[k].genre]: k }); }, achete: (k) => { const a = PIECES[k]; if (ici[a.genre] === k) delete ici[a.genre]; else ici[a.genre] = k; enfile(ici); return lignes(); }, fini: () => { montre(ici); finCadre(C); } }); ouvert = B; return B;
  }
  /** le coiffeur : change le signalement, et raconte. Ce qu'il raconte se retrouve sur la carte. */
  function coiffeur(cle = 'barbier') {
    if (ouvert) return null; jeu.bloque('essayage'); const r = jeu.marcheur?.r, I = jeu.interieurs, J = jeu.J, F = ['fauteuil_1', 'fauteuil_2'].map((k) => I?.point?.(cle, k)).filter(Boolean).sort((a, b) => Math.hypot(a.x - J.x, a.z - J.z) - Math.hypot(b.x - J.x, b.z - J.z))[0]; if (F && r?.actions?.assied) try { r.actions.coupe(); r.actions.assied({ x: F.x, y: F.y + 0.08, z: F.z, cap: F.cap }); } catch (e) { console.warn('[activités] fauteuil', e.message); } const C = cadre(jeu, { dist: 1.7, vise: F ? 1.12 : 1.48, cote: 0.34, fov: 36 }), qui = vendeur(cle); A.parle(qui.nom ? qui : { nom: 'Le barbier', voix: 'passant' }, auHasard(['Asseyez-vous. Le bonnet, on le garde ? On le garde.', 'Fauteuil deux. Le un, il descend tout seul.', 'Je vous fais comme d’habitude ? Moi non plus, je ne sais pas ce que c’est.']));
    const L = COUPES.map((c) => ({ ...c, icone: 'ciseaux' })); const B = jeu.ui.boutique({ titre: 'Coupe-Gorge', sous: 'Coiffeur, barbier, confident. On ressort méconnaissable, ou presque.', bouton: 'Se lever', articles: L, achete: (k) => {
      const c = COUPES.find((x) => x.cle === k); if (A.argent < c.prix) return false; A.paie(-c.prix, `Coupe-Gorge : ${c.nom}`); S.coupes++; A.fait('coiffeur'); jeu.son?.('piece'); jeu.loi?.change?.('coupe'); const p = qui.nom ? qui : { nom: 'Le barbier', voix: 'passant' }; A.parle(p, auHasard(c.dit)); const q = A.rumeur?.(); if (q) A.parle(p, q); jeu.bus.emet('activite', { genre: 'coiffeur', gagne: true }); return L; }, fini: () => { r?.actions?.coupe?.(); finCadre(C); jeu.sauve?.(); } }); ouvert = B; return B;
  }

  jeu.bus.une('pret', () => {
    const I = jeu.interieurs; if (!I?.service) return; for (const cle of Object.keys(MAGASINS)) { for (const p of ['portant_1', 'portant_2', 'portant_3', 'miroir', 'comptoir']) I.service(cle, p, () => ({ texte: p === 'comptoir' ? 'Voir ce qu’il y a' : 'Essayer des vêtements', action: () => magasin(cle) })); const q = A.porte(cle); if (q) A.epingle({ cle: 'tenue_' + cle, x: q.x, z: q.z, ic: 'veste', nom: MAGASINS[cle].titre, sous: { fripes: 'Friperie : de quoi changer de tête pour le prix d’un sandwich.', bitume: 'Vêtements de rue. On essaie, on se voit, on paie.', valcourt: 'Tailleur. Très beau, très cher, très lent.' }[cle], halo: 0 }); }
    for (const p of ['fauteuil_1', 'fauteuil_2']) I.service('coiffeur', p, (l) => ({ texte: 'S’asseoir', action: () => coiffeur(l?.cle || 'barbier') })); const b = A.porte('barbier'); if (b) A.epingle({ cle: 'coiffeur', x: b.x, z: b.z, ic: 'ciseaux', nom: 'Coupe-Gorge', sous: 'Barbier. Change ton signalement, et sait des choses.', halo: 0 });
    for (const g of ['planque', 'appartement']) I.service(g, 'garde_robe', () => ({ texte: 'Se changer', action: () => garderobe() }));
  });
  return { magasin, garderobe, coiffeur, S, porte, sauve: () => ({ a: S.a, porte: S.porte, coupes: S.coupes }), charge: (o) => { S.a = (o.a || []).filter((k) => PIECES[k]); S.porte = o.porte || {}; S.coupes = o.coupes || 0; } };
}
