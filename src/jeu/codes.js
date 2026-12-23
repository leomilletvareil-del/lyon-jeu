// Codes de triche, tapés dans la petite fenêtre ouverte par la touche ² (à gauche du 1). Les succès sont suspendus jusqu'au prochain lancement.
const ARMES = ['pistolet', 'pm', 'pompe', 'assaut', 'precision', 'grenade', 'cocktail', 'couteau', 'batte'];
export const CODES = {
  MACHON: ['Le ventre plein, le gilet serré', (j) => { j.sante.soigne(100); j.sante.protege(100); }],
  GRATTONS: ['Des armes plein les poches', (j) => { const A = j.armes; if (!A?.donne) return 'Pas d’armurerie ouverte à cette heure.'; for (const c of ARMES) try { A.donne(c, { munitions: 200 }); } catch { /* arme pas encore livrée */ } }],
  SOYEUX: ['Un héritage inattendu', (j) => { j.save.money += 5000; j.ui.argent(j.save.money, 5000); }],
  PASVUPASPRIS: ['La police regarde ailleurs', (j) => j.loi.calme()], AUVOLEUR: ['Une étoile de plus', (j) => j.loi.etoiles(Math.min(5, j.loi.n + 1))],
  GROSCAILLOU: ['Dur comme la pierre', (j) => { j.J.entite.increvable = !j.J.entite.increvable; return j.J.entite.increvable ? null : 'Retour à la chair et aux os.'; }],
  BOLIDE: ['Livré devant ta porte', (j) => depose(j, 'sportive', '#a3171c')], BICLOU: ['Pédale !', (j) => depose(j, 'velo', '#c7a019')], TROLLEY: ['Il est un peu long', (j) => depose(j, 'bus', '#f1f1ee')], NAVETTE: ['Deux roues, zéro patience', (j) => depose(j, j.parc.connait('moto') ? 'moto' : 'scooter', '#1c1e22')],
  SAVON: ['Les pavés brillent', (j) => { j.savon = !j.savon; return j.savon ? null : 'Les pneus accrochent de nouveau.'; }], DOUCEMENT: ['On n’est pas pressés', (j) => j.ralenti(j.vitesse < 1 ? 1 : 0.35)],
  BROUILLARD: ['On n’y voit pas à trois mètres', (j) => meteo(j, 'brouillard')], ORAGE: ['Ça va tonner sur Fourvière', (j) => meteo(j, 'orage')], NEIGE: ['Il neige sur Bellecour', (j) => meteo(j, 'neige')], GRANDBEAU: ['Pas un nuage', (j) => meteo(j, 'beau')], MINUIT: ['Tout le monde dort', (j) => j.regleHeure(0, 2)], MIDI: ['À table', (j) => j.regleHeure(12, 2)],
};
const meteo = (j, nom) => { if (!j.R.ciel?.meteo) return 'Le ciel n’écoute pas.'; j.R.ciel.meteo(nom, 6); };
function depose(j, modele, couleur) { if (!j.parc.connait(modele)) return 'Ce véhicule n’est pas encore sorti de l’atelier.'; const { J } = j, s = Math.sin(J.cap), c = Math.cos(J.cap); for (const [u, w] of [[6, 0], [0, 4], [0, -4], [-7, 0], [10, 0]]) { const x = J.x + s * u + c * w, z = J.z + c * u - s * w; if (j.W.batimentA(x, z) || j.W.surEau(x, z) || j.vehicules.proche(x, z, 3.5) || j.W.murs.rayon(J.x, J.z, x, z) < 1) continue; const v = j.vehicules.cree({ modele, couleur, x, z, cap: J.cap }); v.vole = true; return; } return 'Pas la place ici.'; }

/** joue un code ; rend le texte à afficher, ou null s'il n'existe pas */
export function joueCode(jeu, texte) { const k = String(texte).toUpperCase().normalize('NFD').replace(/[^A-Z]/g, ''), c = CODES[k]; if (!c) return null; const r = c[1](jeu); jeu.bilan.triche = true; jeu.bus.emet('triche', { code: k }); return r || c[0]; }
/** la petite fenêtre où l'on tape */
export function fenetreCodes(jeu) {
  const champ = Object.assign(document.createElement('input'), { type: 'text', maxLength: 20, autocomplete: 'off', spellcheck: false, className: 'champ' }); champ.setAttribute('aria-label', 'Code'); const p = jeu.ui.panneau({ titre: 'Un mot à dire ?', contenu: champ, boutons: [{ texte: 'Dire', action: () => dit() }] });
  const dit = () => { const r = joueCode(jeu, champ.value); jeu.ui.toast(r || 'Ça ne me dit rien.'); if (r) jeu.son?.('prime'); }; champ.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { dit(); p.ferme(); } else if (e.key === 'Escape') p.ferme(); }); setTimeout(() => champ.focus(), 60);
}
