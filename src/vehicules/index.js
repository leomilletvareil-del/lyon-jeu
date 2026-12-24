// Équipe véhicules. Interface complète : docs/equipes/vehicules.md
import { identite } from './atelier.js';
import * as THREE from 'three';
import { matiereCorps, matiereVitre, temps, meteo } from './matieres.js';
import { Registre } from './registre.js';
import { Reserve } from './lots.js';
import { Chargeur, FICHES } from './charge.js';
import { Flotte } from './flotte.js';
import { Joueur } from './joueur.js';
import { Effets } from './effets.js';
import { Debris } from './debris.js';
import { Foyers } from './foyers.js';
import { touche } from './parties.js';
import { MODELES, PEINTURES, peintureAuHasard, tireVehicule, reglesConnus } from './catalogue.js';
export { MODELES, PEINTURES, peintureAuHasard };
// toujours là dès l'écran titre, deux-roues compris ; le reste arrive un par un, à mesure que la rue en tire. MAX_MODELES : modèles gardés en mémoire pour la rue
const PREMIERS = { legere: ['compacte', 'citadine', 'berline', 'utilitaire', 'scooter', 'velo'], haute: ['compacte', 'citadine', 'berline', 'suv', 'utilitaire', 'break', 'scooter', 'velo'] }, MAX_MODELES = { legere: 10, moyenne: 20 };
export async function creer(ctx) {
  const haute = ctx.niveau === 'haute' || ctx.niveau === undefined, legere = ctx.niveau === 'legere', reg = new Registre(), [nc, ni] = haute ? [1150000, 4400000] : legere ? [320000, 1200000] : [660000, 2500000], corps = new Reserve(nc, ni), vitres = new Reserve(haute ? 26000 : 14000, haute ? 105000 : 56000), charge = new Chargeur(ctx, corps, vitres);
  let file = Promise.resolve(); const max = MAX_MODELES[ctx.niveau] || 99, voulus = new Set(); reglesConnus((f) => !!FICHES[f], (f) => !!charge.pret(f), (f) => { if (voulus.has(f) || charge.M.size >= max) return; voulus.add(f); file = file.then(() => charge.demande(f, 0)).catch(() => { voulus.delete(f); }); });
  const mats = { vernis: matiereCorps(ctx, reg, { simple: !haute, rue: haute }), simple: matiereCorps(ctx, reg, { simple: true, rue: haute }), loin: matiereCorps(ctx, reg, { simple: true, loin: true }), vitre: matiereVitre(ctx, reg, { rue: haute }), vitreJoueur: null, joueur: null }; mats.joueur = matiereCorps(ctx, reg, { simple: legere, rue: !legere, ecran: haute }); mats.vitreJoueur = legere ? mats.vitre : matiereVitre(ctx, reg, { rue: true }); // réserves à leur taille finale : un modèle qui arrive n'envoie que ses propres sommets
  await charge.communs(); await Promise.all((PREMIERS[legere ? 'legere' : 'haute']).filter((n) => FICHES[n]).map((n) => charge.demande(n, 2).catch(() => null)));
  const toile = (ctx.R?.renderer || ctx.renderer)?.domElement, rendu = () => reg.renvoie(); toile?.addEventListener?.('webglcontextrestored', rendu);
  const effets = new Effets(ctx.scene, { legere }), flotte = new Flotte(ctx, reg, charge, corps, vitres, mats, effets), debris = new Debris(flotte, ctx.monde, haute ? 18 : legere ? 4 : 10), foyers = new Foyers(ctx), joueurs = new Set(), modeles = {};
  // dimensions de tous les modèles, chargés ou non ; seules les voitures courantes sont énumérées
  for (const [k, m] of Object.entries(MODELES)) { const f = FICHES[m.fichier]; if (!f) continue; const { longueur, largeur, hauteur, empattement, voie, rayonRoue, roues, conducteur, passager, places, tri } = f; Object.defineProperty(modeles, k, { enumerable: ['courant', 'taxi', 'police', 'transport', 'deux_roues'].includes(m.usage) && !m.cache, value: { longueur, largeur, hauteur, empattement, voie, rayonRoue, roues, conducteur, passager, places, triangles: tri, jouable: !!m.jouable, titre: m.titre || k, deuxRoues: !!m.deuxRoues, usage: m.usage, physique: m.physique || 'voiture' } }); }
  Joueur.prepare(ctx, flotte, mats); flotte.chauffe = 4; // tous les programmes existent et servent une fois pendant le chargement : rien à compiler en montant dans la première voiture
  const porteur = (x) => (typeof x === 'number' ? flotte.v[x] : x), pos = new THREE.Vector3();
  const V = {
    modeles, charge, registre: reg, quand: null,
    joueur(modele = 'compacte', couleur, o) { const j = new Joueur(ctx, flotte, mats, effets); j.charge(modele, couleur, o); joueurs.add(j); const fin = j.dispose.bind(j); j.dispose = () => { joueurs.delete(j); fin(); }; j.change = (m, c, q) => j.charge(m, c, q); return j; },
    flotte: { ajoute: (m, c, o) => flotte.ajoute(m, c, o), pose: (id, x, y, z, cap, o) => flotte.pose(id, x, y, z, cap, o), retire: (id) => flotte.retire(id), /** a-t-il une carrosserie à l'écran ? sinon, ni conducteur ni passager */ dessine: (id) => flotte.dessine(id), get stats() { return flotte.stats; }, get nombre() { return flotte.nombre; }, /** fiches vivantes, réservées à notre système de jeu */ get v() { return flotte.v; }, rhabille: (id, T) => flotte.rhabille(id, T), coulisse: (id, c, k) => flotte.coulisse(id, c, k), masque: (id, b, h) => flotte.masque(id, b, h), articule: (id, p, k) => flotte.articule(id, p, k), /** Map(id -> 1 conducteur, 2 passagers) */ set occupes(m) { flotte.occupes = m; }, get occupes() { return flotte.occupes; }, /** (x0, z0, x1, z1, haut) -> derrière les murs ? */ set cache(f) { flotte.cache = f; } },
    /** état de casse d'un véhicule de la flotte (créé au premier appel) */ casse: (id) => (typeof id === 'number' ? flotte.casse(id) : id?.casse),
    /** ce qui rend ce véhicule unique : à redonner à joueur() ou à flotte.ajoute() */ identite(x) { const v = porteur(x); return v ? identite(v) : {}; },
    /** ce que touche un tir : voir parties.js */ parties(x, o, d, tmax = 1e3, occupants = null) { const v = porteur(x); if (!v?.mod?.pret) return null; let q = v; if (v.groupe) { const g = v.groupe; q = { x: g.position.x, y: g.position.y, z: g.position.z, cap: g.rotation.y, tan: -g.rotation.x - (v.fiche.deuxRoues ? v.caisse.rotation.x : 0), rou: g.rotation.z + (v.fiche.deuxRoues ? v.caisse.rotation.z : 0) }; } return touche(v.fiche, v.mod.coque, v.casse, q, o, d, tmax, occupants); },
    tire: tireVehicule, peintureAuHasard, precharge: (l) => Promise.all(l.map((m) => MODELES[m] && charge.demande(MODELES[m].fichier, 1).catch(() => null))), detail: (m) => charge.detail(MODELES[m]?.fichier || m), debris, effets, FICHES,
    /** À appeler une fois par image, après les pose() et joueur.maj(). */
    maj(dt, camera) { temps.value = (temps.value + dt) % 3600; effets.debut(); debris.maj(dt); flotte.maj(dt, camera, joueurs); for (const j of joueurs) { j.dessine(); j.effetsImage(); } if (joueurs.size) { for (const p of flotte.P) p.fin(); flotte.V.fin(); } this.evenements(); foyers.maj(dt, flotte.v, joueurs, camera); effets.fin(); reg.envoie(); },
    evenements() { const f = (v) => { const c = v?.casse; if (!c?.file.length) return; const l = c.file.splice(0); for (const e of l) { const M = v.groupe ? v.groupe.matrixWorld : pos.m.fromArray(v.M); if (e.x !== undefined) { pos.set(e.x, e.y, e.z).applyMatrix4(M); e.monde = { x: pos.x, y: pos.y, z: pos.z }; } if (e.type === 'arrache' || e.type === 'roue') debris.ajoute(v, e, vitesse(v)); foyers.evenement(e, v); V.quand?.(e, v); } }; for (const v of flotte.v) f(v); for (const j of joueurs) f(j); },
    ambiance(e) { meteo.nuit.value = e.nuit || 0; meteo.mouille.value = e.mouille || 0; meteo.pluie.value = e.pluie || 0; },
    dispose() { toile?.removeEventListener?.('webglcontextrestored', rendu); for (const j of [...joueurs]) j.dispose(); foyers.dispose(); charge.dispose(); Joueur.oublie(); flotte.dispose(); effets.dispose(); reg.dispose(); corps.dispose(); vitres.dispose(); },
  };
  pos.m = new THREE.Matrix4(); const vitesse = (v) => { const c = v.casse, cap = v.groupe ? v.groupe.rotation.y : v.cap, k = c?.vfA || 0; return { x: Math.sin(cap) * k, y: 0, z: Math.cos(cap) * k }; };
  if (ctx.monde === undefined) debris.W = null; return V;
}
