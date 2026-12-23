// Parc de véhicules : fait le lien entre les règles du jeu et le module qui dessine les voitures (src/vehicules ou la version de secours).
import { FICHES, ficheDe } from './conduite.js';
const vide = () => 0;
const TAILLES = { citadine: [3.95, 1.74], compacte: [4.25, 1.8], berline: [4.55, 1.82], suv: [4.5, 1.86], break: [4.7, 1.83], utilitaire: [4.95, 1.95], taxi: [4.55, 1.82], sportive: [4.45, 1.92], ancienne: [3.8, 1.55], bus: [12, 2.55], scooter: [1.9, 0.75], velo: [1.75, 0.6], police: [4.5, 1.86] };
export function creerParc(mod) {
  const F = mod.flotte || { ajoute: vide, pose: vide, retire: vide }, D = mod.modeles || {}, liste = Array.isArray(D); let n = 0;
  const noms = (liste ? D : Object.keys(D)).map((m) => (typeof m === 'string' ? m : m.nom || m.id)).filter((m) => m && m !== 'police'), modeles = noms.length ? noms : ['citadine', 'berline', 'utilitaire', 'sportive'];
  const separe = F.pose.length > 3, o = { tangage: 0, roulis: 0, braquage: 0, vitesse: undefined, frein: 0, clignotant: 0, urgence: false, conduit: false };      // pose(id, x, y, z, cap, options) ou pose(id, état)
  return {
    mod, modeles, get nombre() { return n; }, connait: (m) => modeles.includes(m) || m === 'police' || (!liste && !!D[m]),
    /** tirage au sort de l'équipe VÉHICULES : ('roule' | 'gare', hasard, { route, quartier, heure }) -> { modele, couleur, options } ; null sans elle */
    tire: mod.tire || null,
    /** [longueur, largeur] réelles */
    gabarit(m) { const d = !liste && D[this.dispo(m)]; return d ? [d.longueur, d.largeur] : TAILLES[m] || TAILLES.berline; },
    /** fiche de conduite accordée aux dimensions du modèle dessiné */
    fiche(m) { const f = FICHES[m] || ficheDe(m), d = !liste && D[this.dispo(m)]; return d ? { ...f, label: d.titre || f.label, L: d.longueur, l: d.largeur, emp: d.empattement || f.emp, voie: d.voie || f.voie, roue: d.rayonRoue || f.roue, haut: d.hauteur || 1.45, physique: d.physique } : { ...f, haut: f.son === 'diesel' ? 1.95 : 1.45 }; },
    /** hauteur réelle du modèle */
    hauteur(m) { const d = !liste && D[this.dispo(m)]; return d?.hauteur; },
    ajoute(modele, couleur, o) { n++; try { return F.ajoute(this.dispo(modele), couleur, o || undefined); } catch (e) { console.warn('[jeu]', e.message); return -1; } },
    pose(id, c) {
      if (id < 0) return; if (!separe) { F.pose(id, c); return; }
      o.tangage = c.tang || 0; o.roulis = c.roul || 0; o.braquage = c.braq || 0; o.vitesse = c.eteint ? undefined : c.v; o.conduit = !c.eteint; o.frein = c.frein || 0; o.clignotant = c.clign || 0; o.urgence = !!c.gyro; F.pose(id, c.x, c.y, c.z, c.cap, o);
    },
    retire(id) { if (id === undefined || id < 0) return; n--; F.retire(id); },
    /** modèle dessinable le plus proche de celui demandé */
    dispo(m) { if (liste || D[m]) return m; const g = { citadine: ['compacte', 'suv'], berline: ['compacte', 'suv', 'break'], utilitaire: ['suv', 'break'], sportive: ['compacte', 'berline'] }[m] || []; return [...g, ...Object.keys(D).filter((k) => D[k].jouable)].find((k) => D[k]) || m; },
    joueur(modele, couleur, o) { return mod.joueur(this.dispo(modele), couleur, o || undefined); },
    /** ouvre et referme une portière du véhicule dessiné */
    porte(v, cote = 'avg', duree = 900) { const p = v?.portes?.[cote]; if (!p?.ouvre) return; p.ouvre(1); setTimeout(() => p.ferme?.(), duree); },
  };
}
