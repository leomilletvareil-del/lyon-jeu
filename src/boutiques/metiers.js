// Du commerce réel (catégorie OpenStreetMap, cuisine, nom) à son allure : pièce, peinture, lettres, étalage, horaires. Aucune charte de marque n'est imitée.
import { tirage, graine, hex } from './maille.js';
// numéros des polices dans lettres.pk
export const PO = { playfair: 0, cormorant: 1, cinzel: 2, josefin: 3, montserrat: 4, oswald: 5, bebas: 6, lobster: 7, pacifico: 8, dancing: 9, abril: 10, limelight: 11, raleway: 12, zilla: 13, fredoka: 14, marker: 15, fell: 16, playball: 17, caveat: 18, poiret: 19, alfa: 20 };
const CAPS = new Set([2, 3, 5, 6, 11, 16, 19, 20]);                       // polices composées en capitales
// peintures de devanture, telles qu'on les voit à Lyon
export const PEINT = { vert: ['1F3A30', '2A4A3C', '24392B', '3F5A48'], bordeaux: ['4E1A20', '5E2126', '6E2A2C'], bleu: ['1C2B42', '233A56', '2C4A5E', '3E5C70'], noir: ['17181A', '202224', '26282B'], gris: ['5C6062', '7C7F7E', '8F928F', 'A8AAA5'], blanc: ['E6E1D4', 'EDEAE0', 'D8D2C2', 'CFC8B4'], bois: ['6A4A30', '7E5A3A', '5A3E2A'], ocre: ['B8863C', 'A8702E'], rouge: ['8E1F1E', '7A1C1C'], canard: ['1F4A50', '2B5C5C'], prune: ['4A2E44'], sauge: ['8A9A82', '9CA892'], rose: ['C9A09A', 'B98A84'] };
const F = (int, peint, po, o = {}) => ({ int, peint, po, ...o });
const RESTO = ['vert', 'bordeaux', 'bleu', 'noir', 'bois', 'canard', 'blanc', 'gris'];
export const M = {
  boulangerie: F(['boulangerie'], ['bois', 'blanc', 'bleu', 'canard', 'ocre'], [0, 10, 7, 9, 13, 11], { store: .6, sous: ['Boulangerie', 'Pâtisserie', 'Pains au levain'] }),
  boucherie: F(['boucherie'], ['rouge', 'bordeaux', 'blanc'], [5, 20, 0, 6], { store: .5, sous: ['Boucherie', 'Charcuterie', 'Traiteur'] }),
  fromager: F(['fromager'], ['bois', 'vert', 'blanc', 'ocre'], [13, 0, 10], { store: .5, sous: ['Fromages affinés', 'Crèmerie'] }),
  fleuriste: F(['fleuriste'], ['vert', 'sauge', 'noir', 'rose'], [9, 1, 3, 17], { store: .4, etal: 'fleurs' }),
  librairie: F(['librairie'], ['vert', 'bordeaux', 'bleu', 'noir', 'rouge'], [16, 13, 0, 1], { store: .25, etal: 'livres' }),
  mode: F(['mode_femme', 'mode_homme', 'mode_vive', 'mode_femme'], ['noir', 'blanc', 'gris', 'rose', 'bleu'], [4, 12, 1, 3, 2, 19], { net: .55 }),
  homme: F(['mode_homme'], ['noir', 'bleu', 'gris', 'vert'], [2, 4, 0, 12], { net: .5 }),
  chaussures: F(['chaussures_'], ['noir', 'blanc', 'gris', 'bordeaux'], [4, 0, 12, 3], { net: .5 }),
  opticien: F(['opticien'], ['blanc', 'gris', 'noir', 'bleu', 'canard'], [4, 12, 3], { net: .6 }),
  bijoutier: F(['bijoutier'], ['noir', 'bleu', 'bordeaux', 'vert'], [2, 1, 0], { or: .7 }),
  pharmacie: F(['pharmacie'], ['vert', 'blanc', 'gris'], [4, 13, 0], { net: .6, croix: 1 }),
  coiffeur: F(['coiffeur'], ['noir', 'blanc', 'gris', 'prune', 'rose'], [12, 9, 19, 3, 4, 17], { net: .35 }),
  cafe: F(['cafe'], ['vert', 'bordeaux', 'bois', 'noir', 'bleu', 'rouge'], [7, 11, 0, 10, 17, 5], { store: .85, soir: .55, resto: 1 }),
  bouchon: F(['bouchon'], ['bordeaux', 'vert', 'bois', 'rouge'], [10, 7, 17, 0], { store: .7, soir: 1, resto: 1, ardoise: 1 }),
  restaurant: F(['restaurant', 'bouchon', 'restaurant', 'cafe'], RESTO, [0, 10, 13, 1, 4, 3, 7], { store: .65, soir: 1, resto: 1, ardoise: .8 }),
  pizzeria: F(['pizzeria'], ['vert', 'rouge', 'blanc', 'bois'], [7, 0, 8, 17, 13], { store: .7, soir: 1, resto: 1, ardoise: .7 }),
  asiatique: F(['asiatique'], ['noir', 'rouge', 'bois', 'vert'], [3, 6, 4, 13], { store: .4, soir: 1, resto: 1, ardoise: .5 }),
  rapide: F(['rapide'], ['rouge', 'noir', 'ocre', 'vert', 'blanc'], [6, 5, 14, 20, 15], { store: .5, soir: .95, resto: 1, net: .35, neon: .3 }),
  bar: F(['bar'], ['noir', 'bleu', 'vert', 'bordeaux', 'canard'], [6, 11, 5, 15, 20, 10], { store: .45, soir: 1, resto: 1, neon: .55 }),
  nuit: F(['bar'], ['noir', 'prune'], [6, 11, 19], { soir: 1, neon: .9, occulte: 1 }),
  banque: F(['banque'], ['gris', 'blanc', 'bleu'], [4, 3], { net: .85 }),
  immo: F(['agence_immo'], ['blanc', 'gris', 'bleu', 'noir'], [4, 12, 3], { net: .6, allume: 1 }),
  bureau: F(['bureau', 'agence_immo', 'bureau'], ['gris', 'blanc', 'bleu', 'noir'], [4, 13, 3], { net: .5, discret: 1 }),
  technique: F(['bureau'], ['gris', 'blanc', 'noir', 'bleu'], [4, 12, 13], { net: .65 }), // téléphones, électroménager, pressing, bricolage : salle claire sans objet trompeur, en attendant leur vraie pièce
  jeux: F(['librairie'], ['noir', 'bleu', 'gris', 'rouge'], [20, 5, 4], { net: .5 }),
  presse: F(['librairie'], ['vert', 'bleu', 'gris'], [4, 5], { store: .4, etal: 'presse' }),
  superette: F(['superette'], ['vert', 'rouge', 'blanc', 'gris'], [4, 5, 20], { net: .6, soir: .6, store: .35 }),
  primeur: F(['primeur'], ['vert', 'bois', 'ocre'], [7, 13, 20, 18], { store: .95, etal: 'fruits' }),
  tabac: F(['tabac'], ['rouge', 'gris', 'bois', 'blanc'], [5, 4, 6], { carotte: 1, store: .5, soir: .35, etal: 'presse' }),
  antiquaire: F(['antiquaire'], ['vert', 'bordeaux', 'noir', 'bleu'], [16, 2, 1, 0], { or: .6 }),
  galerie: F(['galerie'], ['blanc', 'noir', 'gris'], [12, 4, 19, 3], { net: .45, discret: 1 }),
  deco: F(['deco'], ['blanc', 'gris', 'sauge', 'canard', 'rose'], [9, 1, 3, 12, 0], { store: .25 }),
  caviste: F(['caviste'], ['bordeaux', 'bois', 'noir'], [0, 13, 10, 1], { store: .35, etal: 'tonneau' }),
  chocolatier: F(['chocolatier'], ['bois', 'noir', 'bordeaux', 'blanc', 'canard'], [0, 9, 1, 11], { or: .5, store: .4 }),
  glacier: F(['chocolatier', 'cafe'], ['blanc', 'rose', 'canard'], [8, 14, 7], { store: .8, soir: .5, resto: 1 }),
  cosmetique: F(['cosmetique'], ['blanc', 'noir', 'rose', 'sauge'], [12, 1, 4, 19], { net: .5 }),
  vide: F(['vide_'], ['gris', 'blanc', 'noir', 'bois'], [4], { vacant: 1 }),
  hotel: F(['hotel'], ['noir', 'bordeaux', 'blanc', 'bleu'], [2, 0, 11, 1], { soir: 1, or: .5, marquise: .4 }),
  musique: F(['musique'], ['noir', 'bordeaux', 'bleu', 'bois'], [10, 6, 13, 0]),
  jouets: F(['jouets'], ['rouge', 'bleu', 'ocre', 'canard'], [14, 7, 8], { store: .3 }),
  atelier: F(['atelier_'], ['bois', 'vert', 'bleu', 'gris'], [13, 5, 0, 20], {}),
  spectacle: F(['galerie', 'hotel'], ['noir', 'rouge', 'bordeaux'], [11, 6, 2], { soir: .8, net: .4 }),
  public: F(['bureau'], ['gris', 'blanc', 'bleu'], [4, 13], { discret: 1, net: .5 }),
  funeraire: F(['bureau'], ['noir', 'gris', 'bordeaux', 'bleu'], [2, 4, 0], { or: .4, net: .2, discret: 1 }),
  // lieux inventés où l'on entre
  armurerie: F(['atelier_'], ['vert', 'noir', 'bois'], [2, 13], { or: .8, sous: ['Armes · Chasse · Tir', 'Coutellerie'] }),
  quincaillerie: F(['atelier_'], ['bordeaux', 'vert'], [20, 13], { sous: ['Quincaillerie générale', 'Clés · Serrures · Outils'] }),
  tatoueur: F(['coiffeur'], ['noir'], [16, 3], { net: .5, soir: .6, neon: .4, sous: ['Tatouage', 'Sur rendez-vous ou pas'] }),
  sante: F(['pharmacie'], ['blanc'], [4], { net: 1, soir: 1 }),
  sport: F(['homme'], ['noir'], [20], { net: 1, soir: 1, sous: ['Musculation · Boxe'] }),
};
/** pièce la plus proche quand un rendu manque : jamais un métier pour un autre */
export const VOISINE = { pharmacie: 'agence_immo', coiffeur: 'bureau', bar: 'cafe', superette: 'bureau', opticien: 'bijoutier', cosmetique: 'bijoutier', deco: 'mode_femme', mode_vive: 'mode_femme', banque: 'agence_immo', galerie: 'agence_immo', pizzeria: 'restaurant', asiatique: 'restaurant', rapide: 'cafe', hotel: 'agence_immo', antiquaire: 'librairie', tabac: 'librairie', caviste: 'librairie', primeur: 'fromager', chocolatier: 'boulangerie', atelier_: 'chaussures_', musique: 'mode_homme', jouets: 'librairie', homme: 'mode_homme', vide_: 'bureau', bureau: 'agence_immo' };
const T = {}; const met = (k, s) => { for (const c of s.split(' ')) T[c] = k; };
met('boulangerie', 'bakery pastry'); met('boucherie', 'butcher seafood'); met('fromager', 'cheese dairy deli pasta spices tea coffee'); met('fleuriste', 'florist garden_centre'); met('librairie', 'books stationery library copyshop religion collector'); met('mode', 'clothes department_store mall baby_goods artisan:dressmaker');
met('homme', 'tailor artisan:tailor outdoor sports military_surplus'); met('chaussures', 'shoes leather bag'); met('opticien', 'optician hearing_aids'); met('bijoutier', 'jewelry watches gold_buyer artisan:jeweller'); met('pharmacie', 'pharmacy chemist medical_supply nutrition_supplements'); met('coiffeur', 'hairdresser tattoo piercing'); met('cafe', 'cafe'); met('rapide', 'fast_food'); met('bar', 'bar pub artisan:brewery'); met('nuit', 'nightclub erotic'); met('banque', 'bank bureau_de_change post_office'); met('immo', 'bureau:estate_agent estate_agent bureau:property_management travel_agency bureau:travel_agent');
met('superette', 'convenience supermarket frozen_food'); met('technique', 'electronics mobile_phone computer hifi appliance e-cigarette cannabis hardware doityourself paint pet pet_grooming laundry dry_cleaning'); met('presse', 'kiosk'); met('jeux', 'video_games video'); met('primeur', 'greengrocer marketplace'); met('tabac', 'tobacco newsagent ticket'); met('antiquaire', 'antiques'); met('galerie', 'art frame artisan:photographer photo photo_studio artisan:pottery pottery arts_centre museum'); met('deco', 'interior_decoration furniture houseware gift craft kitchen lighting tableware candles artisan:handicraft curtain doors flooring'); met('caviste', 'alcohol wine'); met('chocolatier', 'chocolate confectionery'); met('glacier', 'ice_cream'); met('cosmetique', 'cosmetics perfumery beauty massage'); met('vide', 'vacant'); met('hotel', 'hotel'); met('musique', 'musical_instrument music luthier artisan:luthier artisan:musical_instrument'); met('jouets', 'toys games model anime pyrotechnics');
met('atelier', 'shoe_repair locksmith artisan:shoemaker artisan:upholsterer artisan:bookbinder artisan:cabinet_maker artisan:joiner bicycle bicycle_repair motorcycle motorcycle_repair car_repair artisan:electronics_repair artisan:printmaker'); met('spectacle', 'theatre cinema'); met('public', 'school college kindergarten police townhall community_centre social_facility driving_school clinic dentist doctors veterinary');
// types rares : la vitrine la plus proche du vrai métier, sinon une salle claire sans objet trompeur (« technique »), jamais des mannequins
met('public', 'fitness dojo dancing_school music_school language_school training coworking_space social_centre childcare laboratory studio events_venue scuba_diving'); met('funeraire', 'funeral_directors'); met('deco', 'bed household_linen carpet bathroom_furnishing tiles window_blind fabric sewing party boutique creations astronomy'); met('superette', 'variety_store grocery'); met('technique', 'car trade electrical car_rental hvac tool_hire glaziery security pest_control repair rental storage_rental small_electric_vehicle scooter kick_scooter boat wholesale internet_cafe mobile_phone_accessories telecommunication printer_ink yes');
met('atelier', 'vehicle_inspection car_parts tyres weapons'); met('nuit', 'escape_game amusement_arcade casino stripclub swingerclub bowling_alley'); met('bar', 'hookah_lounge biergarten'); met('tabac', 'hookah lottery'); met('bijoutier', 'fashion_accessories'); met('coiffeur', 'wigs'); met('cosmetique', 'sauna swimming_pool hairdresser_supply'); met('banque', 'money_transfer money_lender pawnbroker'); met('antiquaire', 'charity auction_house'); met('primeur', 'farm'); met('fromager', 'delicatessen food health_food herbalist cannery beekeeping oyster'); met('caviste', 'beverages'); met('rapide', 'food_court'); met('galerie', 'camera'); met('librairie', 'printing'); met('pharmacie', 'medicines'); met('opticien', 'soin:optometrist');
const EST = /pizz|ital/, ASIE = /asian|japan|sushi|thai|chin|vietnam|korea|ramen|taiwan|bubble|nouille/, VITE = /burger|kebab|sandwich|taco|chicken|hot_dog|friture|fish_and/, LYON = /regional|local|bistro|lyonn/;
export function metier(l, st) {
  if (!l.cat && !l.nom) return tirage(graine('?' + st + l.u0 + l.u1)).parmi(['vide', 'bureau', 'mode', 'atelier', 'deco', 'bureau', 'coiffeur', 'galerie']); // devanture vue sur la photo, commerce inconnu
  const c = l.cat || '', q = (l.cuisine || '').toLowerCase(), n = (l.nom || '').toLowerCase(); let k = T[c] || T[c.split(';')[0]] || (c.startsWith('bureau') ? 'bureau' : c.startsWith('artisan') ? 'atelier' : c.startsWith('soin') ? 'public' : c === 'second_hand' ? (/cash|troc|tech|phone|game|info/i.test(l.nom || '') ? 'technique' : 'mode') : 'technique');
  if (l.vacant || c === 'vacant') k = 'vide';
  if (c === 'restaurant' || c === 'cafe' || c === 'fast_food') {
    if (c !== 'cafe' && (/bouchon|mère |canut|gones?\b|lyonnais/.test(n) || LYON.test(q))) k = 'bouchon'; else if (EST.test(q) || /pizz|trattor|pasta/.test(n)) k = 'pizzeria'; else if (ASIE.test(q) || /sushi|wok|ramen|thaï|bubble/.test(n)) k = c === 'cafe' ? 'glacier' : 'asiatique'; else if (VITE.test(q)) k = 'rapide'; else if (c === 'restaurant') k = st === 'renaissance' && /french/.test(q) ? 'bouchon' : 'restaurant';
  }
  if (k === 'mode' && /homme|men\b|tailleur|costume|father/.test(n)) k = 'homme';
  return k;
}
const HEXA = /^[0-9A-F]{6}$/;
/** allure complète d'un commerce : stable d'une partie à l'autre */
export function allure(l, st, cle) {
  const D = l.fixe || {}, k = D.k || metier(l, st), f = M[k] || M.bureau, r = tirage(graine((l.nom || k) + cle)); let p = r.parmi(f.peint);
  if (l.te && !D.col) { const [a, b, c] = l.te; let m = 1e9; for (const q of f.peint.concat(['noir', 'gris', 'blanc'])) for (const h of PEINT[q]) { const [x, y, z] = hex(h), d = (x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2; if (d < m) { m = d; p = q; } } }
  const h = D.col || r.parmi(PEINT[p]), col = hex(HEXA.test(h) ? h : '202224'), L = .3 * col[0] + .59 * col[1] + .11 * col[2], clair = L > 130;
  const or = D.or ? !clair : r.oui(f.or ?? .3) && !clair && !l.fixe, let_ = or ? [201, 160, 84] : clair ? r.parmi([[28, 30, 32], hex('1C2B42'), hex('4E1A20'), hex('2A4A3C')]) : r.parmi([[238, 232, 216], [246, 244, 238], [232, 214, 176]]);
  const po = D.po ?? r.parmi(f.po), soir = r() < (f.soir ?? .12), ri = r() < ((f.net || 0) >= .5 ? .05 : .15), ta = r() < .62; return { k, f, r, peint: p, col, clair, or, let_, po, int: D.int || r.parmi(f.int), ouvertSoir: l.fixe ? !!D.soir || !!f.resto : soir, rideau: l.fixe ? !D.soir && !f.resto : ri || (!!f.resto && r() < .12), tamise: ta, veille: f.resto ? .3 : f.occulte ? 0 : f.discret ? (ta ? .45 : .15) : ta || f.allume ? .95 : .7, // vitrine éclairée après la fermeture, jusqu'à 1 h du matin
     forme: D.g || null };
}
const ACC = { ϵ: 'e', Κ: 'K', ι: 'i', φ: 'f', '№': 'N°', '`': "'", _: ' ', '[': '(', ']': ')' };
export function propre(nom) { return (nom || '').replace(/[ϵΚιφ№`_[\]]/g, (c) => ACC[c] || c).replace(/\s+/g, ' ').trim(); }
export function casse(nom, po) { return CAPS.has(po) ? nom.toLocaleUpperCase('fr') : nom === nom.toUpperCase() && nom.length > 4 && [7, 8, 9, 17].includes(po) ? nom.charAt(0) + nom.slice(1).toLocaleLowerCase('fr') : nom; }
/** nom trop long pour une enseigne : on garde l'essentiel */
export function court(nom, max = 26) { let n = propre(nom); if (n.length <= max) return n; const c = n.split(/ [-–•|:] | \(/)[0].trim(); if (c.length >= 4 && c.length <= max) return c; if (c.length >= 4) n = c; return n; }
