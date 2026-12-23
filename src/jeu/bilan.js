// Statistiques de la partie et succès. Tout vient des événements : aucune équipe n'a rien à appeler. Rangé dans save.stats et save.succes.
const CHAMPS = ['vols', 'volsPolice', 'volsBus', 'passants', 'policiers', 'adversaires', 'epaves', 'explosions', 'tirs', 'morts', 'arrestations', 'etoilesMax', 'semees', 'traboules', 'plouf', 'photos', 'velo', 'reussies', 'ratees', 'joursCalmes', 'temoins'];
/** [clé, nom, ce qu'il faut faire, condition(stats, sauvegarde, jeu)] */
export const SUCCES = [
  ['gone', 'Premier pas de gone', 'Réussir une mission.', (s) => s.reussies >= 1], ['canut', 'Bistanclaque', 'Réussir vingt-cinq missions.', (s) => s.reussies >= 25],
  ['emprunt', 'Emprunt à durée indéterminée', 'Voler un véhicule.', (s) => s.vols >= 1], ['parking', 'Parking en libre-service', 'Voler cinquante véhicules.', (s) => s.vols >= 50], ['service', 'Service public', 'Voler une voiture de police.', (s) => s.volsPolice >= 1], ['terminus', 'Terminus, tout le monde descend', 'Prendre le volant d’un bus.', (s) => s.volsBus >= 1],
  ['etoiles', 'Cinq étoiles sans le petit-déjeuner', 'Atteindre cinq étoiles de recherche.', (s) => s.etoilesMax >= 5], ['brume', 'Dans la brume du Rhône', 'Semer la police avec au moins quatre étoiles.', (s) => s.semees >= 1], ['chut', 'Chut', 'Faire taire dix témoins.', (s) => s.temoins >= 10],
  ['traboule', 'Passe-muraille', 'Prendre dix traboules.', (s) => s.traboules >= 10], ['cartes', 'Présentoir de cartes postales', 'Découvrir tous les lieux.', (s, S, j) => S.found.length >= j.partie.dests.length], ['mollets', 'Les mollets des Pentes', 'Marcher vingt kilomètres.', (s) => s.pied >= 20], ['bouchon', 'Tunnel sous Fourvière un samedi', 'Rouler deux cents kilomètres.', (s) => s.km >= 200], ['velo', 'Montée de la Grande Côte', 'Faire dix kilomètres à vélo.', (s) => s.velo >= 10],
  ['plouf', 'Quenelle', 'Tomber trois fois à l’eau.', (s) => s.plouf >= 3], ['gratin', 'Gratin', 'Se réveiller dix fois à l’hôpital.', (s) => s.morts >= 10], ['habitue', 'Un habitué de la maison', 'Être arrêté cinq fois.', (s) => s.arrestations >= 5], ['calme', 'Sainte patience', 'Rester une heure sans une seule étoile.', (s) => s.joursCalmes >= 1],
  ['laine', 'Bas de laine', 'Avoir dix mille euros en poche.', (s, S) => S.money >= 10000], ['soie', 'Bas de soie', 'Avoir un million d’euros en poche.', (s, S) => S.money >= 1e6], ['podium', 'Personne devant', 'Obtenir la médaille d’or dans une course.', (s, S) => (S.or || 0) >= 1], ['oeil', 'L’œil du photographe', 'Prendre cinquante photos.', (s) => s.photos >= 50],
];

export class Bilan {
  constructor(jeu) {
    this.jeu = jeu; const S = jeu.save, s = (this.s = jeu.partie.stats), b = jeu.bus, moi = jeu.J.entite; for (const k of CHAMPS) s[k] ??= 0; S.succes ||= {}; this.t = 5; this.calme = 0; this.triche = false; const plus = (k, n = 1) => (s[k] += n);
    b.on('vol_vehicule', (e) => { plus('vols'); if (e.v.police) plus('volsPolice'); if (e.v.modele === 'bus') plus('volsBus'); }); b.on('mort', (e) => { if (e.de !== moi || !e.cible || e.cible === moi) return; const c = e.cible; plus(c.genre === 'vehicule' ? 'epaves' : c.camp === 'police' || c.genre === 'police' ? 'policiers' : c.camp === 'civil' ? 'passants' : 'adversaires'); });
    b.on('tir', (e) => { if (e.de === moi) plus('tirs'); }); b.on('explosion', (e) => { if (e.de === moi) plus('explosions'); }); b.on('hopital', () => plus('morts')); b.on('arrete', () => plus('arrestations')); b.on('etoiles', (e) => { s.etoilesMax = Math.max(s.etoilesMax, e.n); if (e.n === 0 && e.raison === 'seme' && e.avant >= 4) plus('semees'); if (e.n) this.calme = 0; });
    b.on('traboule', () => plus('traboules')); b.on('plouf', () => plus('plouf')); b.on('photo', () => plus('photos')); b.on('temoin', (e) => { if (e.fait === 'intimide') plus('temoins'); }); b.on('mission', (e) => { if (e.etat === 'reussite') plus('reussies'); else if (e.etat === 'echec') plus('ratees'); });
  }
  get obtenus() { return Object.keys(this.jeu.save.succes).length; }
  /** toutes les deux secondes : rien d'urgent ici */
  maj(dt) {
    const j = this.jeu, J = j.J; if (!J.pied && J.vehicule?.modele === 'velo') this.s.velo += (J.v * dt) / 1000; if (!j.loi.n) this.calme += dt; if ((this.t -= dt) > 0) return; this.t = 2; if (this.calme > 3600) { this.calme = 0; this.s.joursCalmes++; } if (this.triche || j.partie.muet) return; const S = j.save;
    for (const [cle, nom, , f] of SUCCES) { if (S.succes[cle] || !f(this.s, S, j)) continue; S.succes[cle] = 1; j.ui.titreMission(nom, 'Succès obtenu'); j.son?.('prime'); j.bus.emet('succes', { cle, nom }); break; }
  }
}
