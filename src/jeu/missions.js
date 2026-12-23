// Petites missions du jeu : taxi, livraisons, courses, traboules, photos. Celles de l'histoire sont dans src/histoire/.
// Verbes disponibles : recit/verbes.js et docs/equipes/jeu.md, § 8.
import { arrondi5, duree, auHasard, borne } from './outils.js';
export { Recit } from './recit/recit.js';
export { GENS } from './recit/commun.js';

const PHRASES = ['{d}, s’il vous plaît.', 'Vous pouvez me déposer {d} ? Je suis en retard.', 'Direction {d}, et doucement dans les virages.', '{d}. Évitez les pavés si possible !', 'Bonsoir. {d}. Prenez les quais, c’est plus joli.'];
const FIN = ['Merci, gardez la monnaie.', 'Parfait, bonne journée !', 'Vous conduisez bien, vous.', 'Je note votre numéro.'];
const min = (t) => t.replace(/^(Place|Rue|Quai|Théâtre|Palais|Jardin|Opéra)/, (q) => ({ Place: 'place', Rue: 'rue', Quai: 'quai', Théâtre: 'au théâtre', Palais: 'au palais', Jardin: 'au jardin', Opéra: 'à l’Opéra' })[q]);

export const CIRCUITS = [
  { id: 'presquile', name: 'Tour de la Presqu’île', pts: ['Place Bellecour', 'Place de la République', 'Place des Cordeliers', 'Place des Terreaux'] },
  { id: 'fourviere', name: 'Montée de Fourvière', pts: ['Place Saint Jean', 'Théâtre Gallo-Romain de Fourvière', 'Place de Fourvière', 'Tour métallique de Fourvière'] },
  { id: 'pentes', name: 'Pentes de la Croix-Rousse', pts: ['Place des Terreaux', 'Place Sathonay', 'Place Colbert', 'Place de la Croix-Rousse', 'Esplanade du Gros Caillou'] },
  { id: 'quais', name: 'Quais du Rhône', pts: ['Place Antonin-Poncet', 'Grand Hôtel-Dieu', 'Place des Cordeliers', 'Opéra de Lyon'] },
];
/** passages réels (OpenStreetMap), à prendre à pied : une porte de chaque côté */
export const TRABOULES = [
  { id: 'longue', nom: 'La Longue Traboule', a: [-366.5, -462.5, 'rue Saint-Jean'], b: [-445.5, -488.8, 'rue du Bœuf'] },
  { id: 'merciere', nom: 'Traboule du quai Saint-Antoine', a: [-11.5, -528, 'quai Saint-Antoine'], b: [45.5, -525, 'rue Mercière'] },
  { id: 'gouverneur', nom: 'Traboule du Gouverneur', a: [-258.5, -662, 'quai Romain Rolland'], b: [-299, -660, 'place du Gouvernement'] },
  { id: 'tolozan', nom: 'Passage Tolozan', a: [131.4, -847.5, 'rue Longue'], b: [125.7, -923, 'place Tolozan'] },
  { id: 'thiaffait', nom: 'Passage Thiaffait', a: [27.5, -1399.5, 'rue Burdeau'], b: [58, -1329.5, 'rue René Leynaud'] },
  { id: 'voraces', nom: 'Cour des Voraces', a: [220.5, -1570.5, 'place Colbert'], b: [160, -1597, 'montée Saint-Sébastien'] },
];

export const MISSIONS = [
  { id: 'taxi', titre: 'Taxi', icone: 'T', de: 'karim', genre: 'voiture', desc: 'Prends un client et dépose-le en douceur. Pourboire si tu es dans les temps.',
    *recit(m) {
      const A = m.tire(120, 450) || m.tire(60, 900), loin = m.P.dests.filter((d) => Math.hypot(d.x - A.x, d.z - A.z) > 450 && !d.pied), B = auHasard(loin.length ? loin : m.P.dests); m.B = B;
      m.passager(A); m.ligne = 'Rejoins le client, ' + min(m.rue(A)); yield* m.va(A, { icone: 'client' }); m.passager(null); yield* m.pause(0.8); m.etape = 1;
      m.dit('client', auHasard(PHRASES).replace('{d}', min(B.name)).replace(/^./, (c) => c.toUpperCase())); yield* m.course(B, { texte: 'Dépose le client : ' + min(B.name), eau: 'Le client est tombé à l’eau' });
      const dansTemps = m.t <= m.par; m.dit('client', dansTemps ? auHasard(FIN) : 'Un peu long, non ? Enfin… merci.'); return { gain: arrondi5((18 + m.L * 0.055) * (0.5 + m.confort / 200) * (dansTemps ? 1.3 : 1)), texte: B.name + (dansTemps ? ' · pourboire' : '') };
    } },
  { id: 'livraison', titre: 'Livraison express', icone: 'L', de: 'karim', genre: 'voiture', desc: 'Trois colis fragiles, un chrono serré : chaque gros choc en casse un.',
    *recit(m) {
      const A = m.tire(100, 400) || m.tire(60, 900); m.ligne = 'Récupère les colis, ' + min(m.rue(A)); yield* m.va(A, {}); yield* m.pause(0.6); m.etape = 1;
      const B = m.tire(450, 1200, A) || m.tire(250, 2000, A); m.colis = 3; m.limite = m.longueur(B) / 10.5 + 18; m.t = 0; m.dit('karim', 'Trois colis fragiles à bord. Chaque gros choc en casse un, alors du calme.');
      m.chaque = (dt) => { m.repos = (m.repos || 0) - dt; if (m.choc > 6.5 && m.repos <= 0) { m.repos = 1; m.colis--; m.P.ui.toast(m.colis ? `Un colis est cassé. Il en reste ${m.colis}.` : 'Le dernier colis est cassé.'); if (!m.colis) m.echec('Tous les colis sont cassés'); } const r = m.limite - m.t; if (r <= 0) m.echec('Trop tard, le client a annulé'); m.extra = `Temps ${duree(r)} · Colis ${m.colis}/3`; };
      m.ligne = 'Livre avant la fin du temps, ' + min(m.rue(B)); yield* m.va(B, {}); const r = m.limite - m.t; return { gain: arrondi5((25 + m.L * 0.07 + r * 1.5) * (m.colis / 3) * (m.P.modele === 'utilitaire' ? 1.25 : 1)), texte: `Livré avec ${duree(r)} d’avance` };
    } },
  { id: 'correspondance', titre: 'La correspondance', icone: 'G', de: 'karim', genre: 'voiture', depart: [-352, -890], desc: 'Une voyageuse descend du train à Saint-Paul. Son TGV part de Perrache, de l’autre côté de la Presqu’île.',
    *recit(m) {
      const A = m.accroche(-352, -890), B = m.accroche(-290, 690); m.dit('karim', 'Course spéciale : une dame arrive gare Saint-Paul et son TGV part de Perrache. Elle est très en retard.'); m.passager(A); m.ligne = 'Rejoins la gare Saint-Paul'; yield* m.va(A, {}); m.passager(null); yield* m.pause(1); m.etape = 1;
      const L = m.longueur(B); m.limite = L / 11 + 16; m.t = 0; m.confort = 100; m.dit('client', 'Perrache, côté place Carnot ! Le train n’attendra pas.');
      m.chaque = (dt) => { m.sensible(dt, 2); const r = m.limite - m.t; if (r <= 0) m.echec('Le TGV est parti sans elle'); m.extra = `Départ du train dans ${duree(r)} · Confort ${Math.round(m.confort)} %`; }; m.ligne = 'Fonce à Perrache, place Carnot'; yield* m.va(B, {});
      m.dit('client', 'Vous êtes un magicien. Voie C, je cours !'); return { gain: arrondi5(70 + (m.limite - m.t) * 2 + m.confort * 0.3), texte: 'Le train est à quai' };
    } },
  { id: 'bouchon', titre: 'Le coup de feu', icone: 'B', de: 'mado', genre: 'pied', depart: [-52, -430], desc: 'Mado manque de tout pour le service. Va au marché du quai Saint-Antoine, puis livre rue Mercière à pied.',
    *recit(m) {
      const A = m.accroche(-52, -430); m.dit('mado', 'Mon petit, j’ai quarante couverts et plus une quenelle ! Passe au marché du quai Saint-Antoine.'); m.ligne = 'Va au marché du quai Saint-Antoine'; yield* m.va(A, { rayon: 16 });
      m.dit('mado', 'La rue Mercière est piétonne : gare-toi et finis à pied. Trois tables attendent.'); m.etape = 1; const T = m.commerces('r', 52, -520, 130, 3); if (!T.length) T.push({ x: 42, z: -534, nom: 'le bouchon' });
      m.limite = 210; m.t = 0; m.chaque = () => { const r = m.limite - m.t; if (r <= 0) m.echec('Le service est fini, les clients sont partis'); m.extra = `Service dans ${duree(r)} · Livrés ${m.n || 0}/${T.length}`; };
      for (const p of T) { m.ligne = 'Livre à pied : ' + p.nom; yield* m.va(p, { pied: true, rayon: 5 }); m.n = (m.n || 0) + 1; m.P.son?.('tic'); } m.dit('mado', 'Tu me sauves la vie. Ce soir, le tablier de sapeur est pour moi !'); return { gain: arrondi5(80 + (m.limite - m.t) * 0.8), texte: 'Le service peut commencer' };
    } },
  { id: 'carte-postale', titre: 'Cartes postales', icone: 'P', de: 'ines', genre: 'photo', depart: [-330, -330], desc: 'Inès prépare un livre sur la ville. Trois vues à photographier avec l’appareil du téléphone.',
    *recit(m) {
      const S = [{ nom: 'la cathédrale Saint-Jean', cle: 'saint_jean', ou: [-318, -312], consigne: 'La façade entière, en pied.' }, { nom: 'la fontaine Bartholdi', cle: 'bartholdi', ou: [90, -1068], consigne: 'Les chevaux, d’assez près.' }, { nom: 'la basilique de Fourvière', cle: 'fourviere', ou: [-160, -430], consigne: 'Vue de loin, depuis les quais de Saône.' }];
      m.dit('ines', 'Salut ! Il me faut trois cartes postales de Lyon. Prends ton temps, la lumière compte autant que le sujet.'); let total = 0;
      for (const s of S) {
        m.etape++; const O = m.accroche(s.ou[0], s.ou[1]); m.ligne = 'Va photographier ' + s.nom; yield* m.va(O, { rayon: 45, arret: false }); m.dit('ines', s.consigne + ' Touche G pour sortir l’appareil.');
        m.extra = `Photo ${m.etape}/3`; total += yield* m.photo(s.cle, { texte: 'Photographie ' + s.nom + ' (G)' });
      } return { gain: arrondi5(60 + total * 1.4), texte: `Trois photos retenues, note ${Math.round(total / 3)}/100` };
    } },
  { id: 'traboules', titre: 'Par les traboules', icone: 'V', de: 'leon', genre: 'pied', depart: [-352, -455], desc: 'Un pli urgent à porter à pied par les passages du Vieux Lyon, avant la fermeture des portes.',
    *recit(m) {
      const A = m.accroche(-352, -455, true); m.dit('leon', 'J’ai des lettres à remettre en main propre. En voiture, vous n’arriverez jamais à temps : passez par les traboules.'); m.ligne = 'Rejoins monsieur Léon, rue Saint-Jean, à pied'; yield* m.va(A, { pied: true, rayon: 6 });
      m.etape = 1; m.t = 0; m.limite = 235; m.dit('leon', 'Trois plis. La porte au numéro 54, puis la rue du Bœuf, puis le palais du Gouverneur.'); m.chaque = () => { const r = m.limite - m.t; if (r <= 0) m.echec('Les portes sont fermées'); m.extra = `Fermeture dans ${duree(r)}`; };
      const [L, , G] = TRABOULES; m.ligne = 'Prends la Longue Traboule jusqu’à la rue du Bœuf'; yield* m.va({ x: L.a[0], z: L.a[1] }, { pied: true, rayon: 3.5, libre: true }); yield* m.va({ x: L.b[0], z: L.b[1] }, { pied: true, rayon: 7, libre: true }); m.P.ui.toast('Premier pli remis.');
      const T = m.commerces('l', -430, -560, 160, 1)[0] || { x: -418, z: -560, nom: 'la Tour Rose' }; m.ligne = 'Deuxième pli : ' + T.nom; yield* m.va(T, { pied: true, rayon: 6 }); m.P.ui.toast('Deuxième pli remis.');
      m.ligne = 'Dernier pli : place du Gouvernement'; yield* m.va({ x: G.b[0], z: G.b[1] }, { pied: true, rayon: 8, libre: true }); m.dit('leon', 'Vous connaissez la ville mieux que les facteurs. Merci.'); return { gain: arrondi5(90 + (m.limite - m.t) * 0.7), texte: 'Trois plis remis à pied' };
    } },
  { id: 'gateau', titre: 'La pièce montée', icone: 'C', de: 'mado', genre: 'pied', depart: [-55, -1705], desc: 'Descendre un gâteau de mariage par la montée de la Grande-Côte, à pied. Courir le fait pencher.',
    *recit(m) {
      const A = m.accroche(-40, -1700); m.dit('mado', 'Une pièce montée à descendre des pentes. À pied : les pavés la mettraient en miettes. Et ne cours pas trop !'); m.ligne = 'Va chercher le gâteau en haut de la Grande-Côte'; yield* m.va(A, { rayon: 16 }); m.ligne = 'Prends le gâteau à pied'; yield* m.va(m.accroche(-52, -1690, true), { pied: true, rayon: 9 });
      m.etape = 1; m.t = 0; m.limite = 330; m.eq = 100; m.chaque = (dt) => { if (m.P.J.pied) { const v = m.P.J.v; m.eq = borne(m.eq + (v > 3 ? -(v - 2.4) * 2.6 : 3.5) * dt - (m.P.J.heurte ? 14 * dt : 0), 0, 100); } else m.eq -= 12 * dt; if (m.eq <= 0) m.echec('Le gâteau est par terre'); const r = m.limite - m.t; if (r <= 0) m.echec('Le mariage a commencé sans gâteau'); m.extra = `Équilibre ${Math.round(m.eq)} % · ${duree(r)}`; };
      m.ligne = 'Descends la montée de la Grande-Côte'; yield* m.va(m.accroche(-66, -1430, true), { pied: true, rayon: 14 }); m.ligne = 'Continue jusqu’au bas des pentes'; yield* m.va(m.accroche(-32, -1275, true), { pied: true, rayon: 9 }); m.dit('mado', 'Entier ! Tu as des mains en or.'); return { gain: arrondi5(80 + m.eq * 0.9), texte: `Gâteau livré, équilibre ${Math.round(m.eq)} %` };
    } },
  { id: 'recuperation', titre: 'Retour au garage', icone: 'R', de: 'paulo', genre: 'voiture', depart: [205, -1530], desc: 'Paulo a prêté une sportive et on ne la lui a pas rendue. Elle dort place Colbert : ramène-la sans une rayure.',
    *recit(m) {
      const g = m.P.garages.find((q) => /Terreaux/.test(q.name)) || m.P.garages[0], A = m.accroche(205, -1530); const v = m.P.depose('sportive', '#d99a1c', A); m.dit('paulo', 'Ma sportive jaune traîne place Colbert depuis trois jours. Les clés sont dessus. Ramène-la-moi, sans une rayure !'); m.ligne = 'Rejoins la place Colbert'; yield* m.va(A, { rayon: 24, arret: false });
      m.ligne = 'Monte dans la sportive jaune (E)'; m.P.but(v, { libre: true }); while (m.P.vehicule !== v && !m.P.dans(v)) { if (!m.P.existe(v)) m.echec('La voiture a disparu'); yield; } m.etape = 1; m.t = 0; const e0 = m.P.hp; m.limite = m.longueur(g) / 8.5 + 30;
      m.chaque = () => { if (!m.P.dans(v)) { m.dehors = (m.dehors || 0) + 1; if (m.dehors > 900) m.echec('Tu as abandonné la voiture'); } else m.dehors = 0; const pe = Math.max(0, e0 - m.P.hp); if (pe > 45) m.echec('La voiture est trop abîmée'); m.extra = `Rayures ${Math.round(pe)} % · ${duree(m.t)}`; }; m.dit('paulo', 'Doucement sur l’accélérateur, elle part vite de l’arrière.'); m.ligne = 'Ramène-la au ' + g.name; yield* m.va(g, { rayon: 11 });
      const pe = Math.max(0, e0 - m.P.hp); m.dit('paulo', pe < 3 ? 'Impeccable. Tu peux revenir quand tu veux.' : 'C’est quoi cette marque, là ? Bon. Merci quand même.'); m.P.rends(v); return { gain: arrondi5(150 - pe * 2), texte: pe < 3 ? 'Sans une rayure' : 'Rendue avec quelques marques' };
    } },
  ...CIRCUITS.map((ci) => ({ id: 'course:' + ci.id, titre: ci.name, icone: 'O', de: 'ben', genre: 'course', circuit: ci, desc: '',
    *recit(m) {
      const cps = m.ci.cps; m.dit('ben', `${ci.name}. Le départ est ${min(cps[0].name)}. On verra ce que tu vaux.`); m.extra = `Or ${duree(m.or)} · Argent ${duree(m.arg)} · Bronze ${duree(m.bronze)}`; m.ligne = 'Rejoins le départ : ' + min(cps[0].name); yield* m.va(cps[0], {});
      for (let k = 3; k > 0; k--) { m.ligne = 'Départ dans ' + k; m.P.ui.compte(k); m.P.son?.('tic'); m.P.fige(1.05); yield* m.pause(1, false); } m.P.fige(0); m.P.ui.compte(0); m.P.son?.('go'); m.etape = 2; m.t = 0;
      for (let i = 1; i < cps.length; i++) { m.i = i; m.ligne = `Passage ${i}/${cps.length - 1} : ${min(cps[i].name)}`; m.chaque = () => { m.extra = `${duree(m.t)} · Or ${duree(m.or)}`; }; yield* m.va(cps[i], { rayon: 20, arret: false, icone: 'course' }); m.P.son?.('tic'); }
      const med = m.t <= m.or ? 'or' : m.t <= m.arg ? 'argent' : m.t <= m.bronze ? 'bronze' : null, S = m.P.save, best = S.best[ci.id], rec = !best || m.t < best; if (rec) S.best[ci.id] = Math.round(m.t * 10) / 10; if (med === 'or') S.or = (S.or || 0) + 1; return { gain: { or: 160, argent: 100, bronze: 50 }[med] || 15, texte: `${ci.name} en ${duree(m.t)}${med ? ' · médaille ' + (med === 'bronze' ? 'de ' : 'd’') + med : ''}${rec ? ' · record' : ''}` };
    } })),
  { id: 'fuite', titre: 'Fuite', icone: 'F', de: 'inconnu', genre: 'police', desc: 'Trois étoiles d’entrée : sème la police.',
    *recit(m) {
      m.dit('inconnu', 'Ils ont ta plaque. Bouge, et ne te retourne pas.'); m.etape = 1; m.ligne = 'Sème la police'; m.P.police.regle(3, m.P.J); m.fuite = true; m.chaque = () => { m.extra = `${m.P.police.etat === 'recherche' ? 'Ils te cherchent : reste caché' : 'Ils te voient'} · ${duree(m.t)}`; };
      while (m.P.police.etoiles > 0 || m.t < 2) yield; return { gain: arrondi5(140 + Math.max(0, 120 - m.t)), texte: `Police semée en ${duree(m.t)}` };
    } },
];
