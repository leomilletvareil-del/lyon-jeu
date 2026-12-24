// Le corps du joueur sait marcher, courir, grimper ; dans une scène il doit aussi parler, téléphoner, s'asseoir, hausser les épaules. Mêmes gestes que les autres (équipe MOUVEMENT, GESTES), posés sur le marcheur.
//   donneGestes(jeu)      -> marcheur.r.joue(nom, { boucle, duree }), .parle(texte, { duree }), .finGeste(), .gesteJ, .tique(dt)      (sans effet si l'équipe MOUVEMENT les fournit un jour)
export function donneGestes(jeu) {
  const c = jeu.marcheur?.r; if (!c?.e || !c.fig || !c.actions || c.recit) return; if (c.joue && c.parle) return; c.recit = true; let G = null, voix = 0, main = false;
  const range = (g) => { if (g.porte) try { c.fig.porte(g.porte, false); } catch { /* sans objet */ } if (g.haut) c.e.haut(null); };
  c.finGeste = () => { const g = G; if (!g) return; G = null; range(g); };
  c.joue = (nom, { boucle, duree = null, poids = 1 } = {}) => {
    const g = jeu.acteurs?.gestes?.[nom]; if (!g) return c.fais?.(nom, duree || 4); if (c.mode !== 'pied') return false; c.finGeste(); if (main) { main = false; c.e.haut(null); } const b = boucle ?? g.boucle ?? true, q = { nom, haut: !!g.haut, porte: g.porte, reste: duree ?? (b ? 1e9 : c.F.anims.clip(g.haut || g.clip, c.fig.sq).duree) }; if (g.porte) c.fig.porte(g.porte, true); G = q;
    if (g.haut) c.e.haut(g.haut, { masque: g.masque || 'haut', poids }); else { if (c.actions.occupe) c.actions.coupe?.(); c.vx = c.vz = c.v = c.vr = 0; c.e.joue(g.clip, { fondu: 0.35, t: b ? null : 0 }); c.actions.lance('geste', () => G === q && c.mode === 'pied'); } return true;
  };
  /** les lèvres, et une main qui accompagne si elle est libre */
  c.parle = (texte, { duree = null } = {}) => { voix = duree ?? Math.max(1.1, 0.35 + String(texte).length * 0.058); c.fig.parle = true; if (!G && !main && !c.armeNom && c.mode === 'pied' && !c.actions.occupe && (c.v || 0) < 0.3 && String(texte).length > 9) { c.e.haut(['parle', 'parle2', 'parle3'][String(texte).length % 3], { poids: 0.9 }); main = true; } return true; };
  c.tique = (dt) => { if (voix > 0 && (voix -= dt) <= 0) { c.fig.parle = false; if (main) { main = false; if (!G?.haut) c.e.haut(null); } } if (G && (G.reste -= dt) <= 0) c.finGeste(); if (G && c.mode !== 'pied') { const g = G; G = null; range(g); } };
  Object.defineProperty(c, 'gesteJ', { configurable: true, get: () => G });
}
