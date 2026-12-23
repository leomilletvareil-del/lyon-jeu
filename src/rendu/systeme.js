// Lien entre l'image et la partie : sol et murs pour les particules, heure continue, météo, orage, réactions aux événements quand l'équipe concernée n'est pas là.
export async function creer(jeu) {
  const { R, W, bus } = jeu, P = R.particules, out = { t: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, matiere: '', quoi: '', objet: null }, o = { x: 0, y: 0, z: 0 }, d = { x: 0, y: 0, z: 0 }, fins = [];
  R.monde = W; const armes = () => jeu.systemes?.get('armes');
  /** mur sur le petit trajet d'un éclat : sa normale, ou null */
  P.mur = (x0, z0, x1, z1, y) => { const l = Math.hypot(x1 - x0, z1 - z0); if (l < 1e-4) return null; o.x = x0; o.y = y; o.z = z0; d.x = (x1 - x0) / l; d.y = 0; d.z = (z1 - z0) / l; const h = W.rayon?.(o, d, l, out); return h && h.quoi === 'mur' ? h : null; };
  P.quandTombe = (forme, x, y, z, v) => { if (forme === 3) bus.emet('douille_sol', { x, y, z, v }); };
  // heure : le ciel suit l'horloge du jeu, minute par minute
  R.ciel.suit(() => (jeu.photo?.ouvert || jeu.heureFigee ? null : jeu.heure));
  R.ciel.quandEclair = (e) => bus.emet('tonnerre', e); // { x, z, distance, delai, force } : SON joue le grondement après `delai` secondes
  fins.push(bus.on('explosion', (e) => { if (!armes()) R.explosion(e); }), bus.on('impact', (e) => { if (!armes()) R.impact(e.matiere, e); }));
  // phares : de vrais faisceaux pour le joueur et les voitures les plus proches. Ils éclairent murs, passants, fumée, et s'étirent sur le sol mouillé ; les autres véhicules gardent leur tache au sol (équipe VÉHICULES)
  const NF = { haute: 4, moyenne: 2, legere: 1 }[R.niveau] || 2, F = [], ph = (R.phares = { joueur: false, proches: new Set() }); let tri = 0, voisins = [];
  const faisceau = (i, x, y, z, cap, L, k) => { const e = (F[i] ||= R.eclair({ x, y, z, couleur: 0xfff0d6, rayon: 46, intensite: 0, duree: Infinity, dir: [0, -.07, 1], angle: .56 })), s = Math.sin(cap), c = Math.cos(cap); e.x = x + s * L * .5; e.y = y + .68; e.z = z + c * L * .5; e.dir[0] = s; e.dir[2] = c; e.intensite = 8 * k; };
  const phares = (dt) => {
    const a = R.ambiance, k = Math.max(Math.min(1, Math.max(0, a.nuit - .2) * 2.5), a.pluie > .4 ? .35 : 0), J = jeu.J, V = jeu.V, v = jeu.pharesVoulus, moi = J && V && !J.pied && !jeu.libre && (v === 1 || (v !== 0 && k > 0)); let n = 0; ph.joueur = !!moi; ph.proches.clear();
    if (moi) faisceau(n++, J.x, J.y, J.z, V.cap, J.L || 4.3, Math.max(k, .3));
    if (k > 0 && NF > 1) { const p = R.camera.position; if ((tri -= dt) < 0) { tri = .4; voisins = (jeu.circulation?.cars || []).filter((c) => c.conducteur && Math.abs(c.x - p.x) < 70 && Math.abs(c.z - p.z) < 70).sort((q, r) => Math.hypot(q.x - p.x, q.z - p.z) - Math.hypot(r.x - p.x, r.z - p.z)).slice(0, NF - 1); } for (const c of voisins) if (n < NF && c.conducteur) { faisceau(n++, c.x, c.y || 0, c.z, c.cap, c.L || 4.2, k * .8); ph.proches.add(c.id); } }
    for (; n < F.length; n++) if (F[n]) F[n].intensite = 0;
  };
  // l'heure avance sans à-coup : on prévient les modules (vitrines, réverbères, phares) quand la lumière a changé assez pour qu'ils s'en soucient
  const vu = { nuit: -1, mouille: -1, pluie: -1 }; let att = 0;
  const maj = (dt) => { phares(dt); if ((att -= dt) > 0) return; att = .25; const a = R.ambiance; if (Math.abs(a.nuit - vu.nuit) < .012 && Math.abs(a.mouille - vu.mouille) < .03 && Math.abs(a.pluie - vu.pluie) < .03) return; vu.nuit = a.nuit; vu.mouille = a.mouille; vu.pluie = a.pluie; jeu.ambianceModules?.(); };
  return { nom: 'rendu', maj, sauve: () => ({ meteo: R.ciel.E.meteoNom || null }), charge(s) { if (s?.meteo) R.ciel.meteo(s.meteo, 0); }, dispose() { for (const f of fins) f?.(); for (const e of F) e.arrete(0); R.ciel.suit(null); P.mur = null; } };
}
