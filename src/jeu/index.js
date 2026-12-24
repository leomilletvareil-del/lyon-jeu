// Entrée du jeu dans la page : écran d'accueil, réglages, chargement, boucle d'images, commandes. Le jeu lui-même est dans jeu.js.
import STYLE from './interface/style.css';
import { creerRendu } from '../rendu/index.js';
import { creerJeu, NOMS_AMBIANCES } from './jeu.js';
import { Entrees } from './entrees.js';
import { Fond } from './interface/carte.js';
import { Ath } from './interface/ath.js';
import { Telephone } from './interface/telephone.js';
import { Menu, Garage, pageCommandes, pageSources } from './interface/menu.js';
import { pageReglages, applique, nomTouche, NIVEAUX, DEFAUTS, RECUS } from './interface/reglages.js';
import { Tactile } from './interface/tactile.js';
import { AppareilPhoto } from './interface/photo.js';
import { Son } from './son/index.js';
import { NOMS_CAMERAS } from './camera.js';
import { STATIONS } from './son/radio.js';
import { fenetreCodes } from './codes.js';
import { allege, rends } from './regime.js';
import { envoieImages } from './chauffe.js';
import CREDITS from 'credits:jeu';
/** ouvre les neuf arrondissements à tout le monde : à passer à `true` quand le sol détaillé couvre la ville (public/ville/sol/t_I_J.pk, 234 secteurs). Essai avant cela : ?ville ; retour au centre : ?ville=0 */
const TOUTE_LA_VILLE = true;   // ordinateur et tablette ; le téléphone reste au centre tant qu'il n'a pas été essayé partout (décision du CHEF, 24 décembre, 7 h 33)

{ const s = document.createElement('style'); s.textContent = STYLE; document.head.append(s); }
const $ = (s) => document.querySelector(s), hote = $('#interface'), canvas = $('#vue'), P0 = new URLSearchParams(location.search);
const lit = (k, d) => { try { return Object.assign(d, JSON.parse(localStorage.getItem(k) || '{}')); } catch { return d; } }, garde = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage refusé : la partie reste en mémoire */ } };
const mobile = matchMedia('(pointer: coarse)').matches, tablette = mobile && Math.min(screen.width, screen.height) >= 740, doigt = mobile || navigator.maxTouchPoints > 0;
const reglages = lit('lyon-reglages', { ...DEFAUTS, secousses: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.2 : 1 }); applique(reglages, hote);
{ const q = P0.get('qualite') || P0.get('q'); if (NIVEAUX[q]) reglages.qualite = q; }
const save = lit('lyon-sauvegarde', { money: 0, runs: 0 }); if (typeof save.money !== 'number') save.money = 0;      // même clé et mêmes champs que les premières versions du jeu
const reprise = !!(save.pos || save.runs || (save.found && save.found.length));

/** Un téléphone ferme de force la page qui prend trop de mémoire, sans prévenir. Le témoin « lyon-vivant » reste alors allumé : au lancement suivant, le jeu s'allège (un cran de qualité, puis moins de voitures et de passants, images plus petites). */
const temoin = (v) => { try { localStorage.setItem('lyon-vivant', v ? '1' : '0'); } catch { /* stockage refusé */ } }; let chutes = 0;
if (mobile) try { chutes = +(localStorage.getItem('lyon-chutes') || 0); if (localStorage.getItem('lyon-vivant') === '1') localStorage.setItem('lyon-chutes', String((chutes = Math.min(3, chutes + 1)))); temoin(false); } catch { /* stockage refusé */ }
/** niveau conseillé d'après la carte graphique, la mémoire et l'appareil */
function detecte() {
  let g = '', s3 = false; try { const c = document.createElement('canvas').getContext('webgl2'); if (!c) return 'legere'; s3 = !!c.getExtension('WEBGL_compressed_texture_s3tc'); const e = c.getExtension('WEBGL_debug_renderer_info'); g = String(c.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : c.RENDERER)); c.getExtension('WEBGL_lose_context')?.loseContext(); } catch { return 'legere'; } if (mobile) return s3 && tablette && !chutes && /apple/i.test(g) ? 'moyenne' : 'legere'; /* parmi les tablettes, seuls les iPad à puce M (8 Go et plus) lisent le S3TC */
  const coeurs = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 8; if (/swiftshader|llvmpipe|software|basic render/i.test(g)) return 'legere'; if (/apple/i.test(g)) return coeurs >= 8 ? 'haute' : 'moyenne'; if (/RTX|GTX 1[06-9]|RX [5-9]\d{2,3}|Radeon Pro|Arc\(?TM\)? A/i.test(g)) return mem >= 8 ? 'haute' : 'moyenne'; if (/HD Graphics|UHD Graphics 6[01]|Mali|Adreno|Vega 3/i.test(g) || mem < 4) return 'legere'; return 'moyenne';
}
/** première partie : l'histoire commence toute seule (équipe HISTOIRE, mission h00) */
const prologue = () => reglages.histoire !== false && !save.pos && !save.runs && !Object.keys(save.done || {}).some((k) => /^h\d\d/.test(k));
/** en « auto » : d'après l'appareil, puis d'après ce que la partie précédente a mesuré ; un téléphone ne monte jamais (mémoire) */
const niveau = () => { if (reglages.qualite !== 'auto') return reglages.qualite; const d = (niveau.v ||= detecte()), c = reglages.conseil; return c && NIVEAUX[c] && (!mobile || ORDRE.indexOf(c) <= ORDRE.indexOf(d)) ? c : d; }, ORDRE = ['legere', 'moyenne', 'haute', 'ultra'];
let lettres = /^fr/i.test(navigator.language || 'fr') ? 'ZQSD' : 'WASD'; navigator.keyboard?.getLayoutMap?.().then((m) => { const l = ['KeyW', 'KeyA', 'KeyS', 'KeyD'].map((k) => (m.get(k) || '').toUpperCase()).join(''); if (l.length === 4) lettres = l; }).catch(() => {});
const touches = () => ({ marche: [...lettres], point: lettres === 'ZQSD' ? ':' : '.' });

// ---------- accueil
const accueil = $('#accueil'); let jeu = null, En = null, ath = null, tel = null, menu = null, garage = null, photo = null, son = null, tactile = null;
$('#jouer').textContent = reprise ? 'Reprendre' : 'Jouer'; $('#jouer').disabled = false; if (!reprise) $('#neuve').hidden = true;
const dessus = (h) => { const d = document.createElement('div'); d.id = 'dessus'; d.innerHTML = `<div class="colonnes">${h()}</div><button class="jouer" data-fin="1">Retour</button>`; accueil.append(d); d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.fin) d.remove(); else if (b.dataset.c) { regle(...b.dataset.c.split(':')); d.querySelector('.colonnes').innerHTML = h(); } }); d.addEventListener('input', (e) => e.target.dataset.r && regle(e.target.dataset.r, +e.target.value)); };
$('#bReglages').addEventListener('click', () => dessus(() => pageReglages(reglages) + `<p class="texte">Avec « Auto », cet appareil jouera en qualité ${NIVEAUX[reglages.qualite === 'auto' ? niveau() : reglages.conseil || (niveau.v ||= detecte())].toLowerCase()}.</p>`)); $('#bCommandes').addEventListener('click', () => dessus(() => pageCommandes(touches(), mobile))); $('#bSources').addEventListener('click', () => dessus(() => pageSources(CREDITS)));
$('#neuve').addEventListener('click', () => { const b = $('#neuve'); if (b.dataset.sur) { for (const k of Object.keys(save)) delete save[k]; Object.assign(save, { money: 0, runs: 0 }); garde('lyon-sauvegarde', save); demarre(); } else { b.dataset.sur = 1; b.textContent = 'Tout effacer et recommencer ?'; } });
$('#jouer').addEventListener('click', () => { pleinEcran(); demarre(); });
/** l'écran ne s'éteint pas pendant la partie */
function veille() { if (mobile && !document.hidden) try { navigator.wakeLock?.request('screen').catch(() => {}); } catch { /* refusé */ } }
/** sur téléphone : plein écran et paysage quand le navigateur le permet (Android) ; sur iPhone, seul le jeu ajouté à l'écran d'accueil est en plein écran */
function pleinEcran() { if (!mobile || document.fullscreenElement) return; try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); } catch { /* refusé */ } }
const ASTUCES = ['Gare-toi et descends : beaucoup de rues du Vieux Lyon se découvrent à pied.', 'Le frein à main, un coup de volant, puis du gaz : tu tiens le dérapage.', 'Sous la pluie, les pavés glissent. Freine plus tôt.', 'Une traboule est un passage à travers les immeubles. Cherche les portes dorées à pied.', 'Touche G : l’appareil photo a une vraie ouverture, donc un vrai flou.', 'Si la police ne te voit plus, reste caché : les étoiles s’éteignent.', 'Un passant qui téléphone, c’est la police dans quelques secondes. Fais-le taire, ou file.', 'Changer de veste ou de voiture brouille ton signalement.', 'Fracturer une voiture garée déclenche souvent l’alarme. Prendre celle qui roule fait crier son conducteur.', 'Tiens B pour lever les mains : la police cesse de tirer.', 'Au volant, une balle dans un pneu vaut mieux que dix dans la portière.', 'Le garage répare, repeint et vend des voitures.', 'La ville est entière : neuf arrondissements, deux collines, deux fleuves. Prends la route.', 'Le parc de la Tête d’Or a un vrai lac. La voiture n’y flotte pas.', 'Clique sur la carte pour poser un repère : l’itinéraire suit les sens uniques.'];

function regle(k, v) {
  if (['inverse', 'ips', 'sousTitres', 'sousFond'].includes(k)) reglages[k] = v === true || v === '1' || v === 1; else if (typeof reglages[k] === 'number') reglages[k] = +v; else reglages[k] = v; garde('lyon-reglages', reglages); applique(reglages, hote);
  if (En) { En.sens = reglages.sensibilite; En.inverse = reglages.inverse; } if (jeu) jeu.cam.intensite = reglages.secousses; son?.volumes(); if (k === 'nettete') { echelle = 1; netteteR(); ajuste(); } if (ips) ips.hidden = !reglages.ips; if (k === 'cadence' && jeu?.R.cadence) jeu.R.cadence.cible = 1 / reglages.cadence; if (k === 'qualite') { chutes = 0; try { localStorage.removeItem('lyon-chutes'); } catch { /* stockage refusé */ } reglages.conseil = null; garde('lyon-reglages', reglages); } if (k === 'qualite' && jeu && reglages.qualite !== 'auto' && reglages.qualite !== jeu.niveau && !(reglages.qualite === 'ultra' && jeu.R.ultra)) ath?.toast('La qualité changera au prochain lancement du jeu.');
}

// ---------- taille d'affichage : netteté plafonnée, puis ajustée à la fluidité
const PLAFOND = { haute: 3.7e6, moyenne: 2.1e6, legere: 0.95e6 }; let echelle = 1, ips = null;
function ajuste() { if (!jeu) return; const w = innerWidth, h = innerHeight, dpr = devicePixelRatio || 1, k = Math.min(dpr, Math.sqrt((jeu.economie ? 0.7e6 : tablette && jeu.niveau === 'legere' ? 1.5e6 : PLAFOND[jeu.niveau]) / (w * h))) * (reglages.nettete === 'auto' ? echelle : +reglages.nettete); jeu.R.taille(Math.max(320, Math.round(w * k)), Math.max(180, Math.round(h * k))); jeu.camera.aspect = w / h; jeu.camera.zoom = w / h < 1.25 ? Math.max(0.58, 1 - (1.25 - w / h) * 0.53) : 1; /* téléphone tenu droit : on élargit le champ */ jeu.camera.updateProjectionMatrix(); }
/** le rendu a sa propre définition dynamique : on la laisse faire, sinon on la remplace ici */
function netteteR() { const R = jeu.R; if (R.dynamique === undefined) return; R.dynamique = reglages.nettete === 'auto' && !P0.has('arret'); }
addEventListener('resize', ajuste); addEventListener('orientationchange', () => setTimeout(ajuste, 250));

async function demarre() {
  if (demarre.fait) return; demarre.fait = true; accueil.classList.add('charge'); $('#boutons').hidden = true; $('#avance').hidden = false; const barre = $('#avance i'), txt = $('#avance p'), ast = $('#astuce'); let k = Math.floor(Math.random() * ASTUCES.length); ast.textContent = ASTUCES[k]; const ta = setInterval(() => { ast.textContent = ASTUCES[++k % ASTUCES.length]; }, 6000); let max = 0; const etapes = (window.__etapes = []); const etape = (t, f) => { etapes.push([t, Math.round(performance.now())]); max = Math.max(max, f); barre.style.transform = `scaleX(${max})`; txt.innerHTML = `<span></span><span>${Math.round(max * 100)} %</span>`; txt.firstChild.textContent = t; };
  etape('Préparation', 0.02); son = new Son({ ctx: {} }, reglages); son.ouvre(); if (mobile) temoin(true); const V = niveau(), ultra = V === 'ultra', N = ultra ? 'haute' : V, PRO = prologue();
  try {
    await new Promise((r) => setTimeout(r, 40)); let R; try { R = await creerRendu({ canvas, niveau: N, ...(ultra ? { ultra } : {}), ambiance: 'apresmidi', base: '', mobile: mobile && N === 'legere' }); if (R.cadence) R.cadence.cible = 1 / (reglages.cadence || 60); } catch (e) { throw new Error('l’affichage 3D (WebGL 2) n’a pas pu démarrer sur cet appareil. ' + e.message); }
    const choix = {}; for (const n of (P0.get('secours') || '').split(',').filter(Boolean)) choix[n] = 'secours'; for (const n of (P0.get('sans') || '').split(',').filter(Boolean)) choix[n] = false;
    jeu = await creerJeu({ R, base: '', niveau: N, mobile: mobile && N === 'legere', economie: chutes > (tablette ? 1 : 0), prologue: PRO, ouvrier, save, ecrit: () => garde('lyon-sauvegarde', save), etape, choix, reglages, ville: P0.has('ville') ? P0.get('ville') !== '0' : TOUTE_LA_VILLE && !(mobile && N === 'legere'), limite: P0.has('attente') ? +P0.get('attente') * 1000 : undefined, assemble: (j) => { jeu = j; assemble(); } }); netteteR(); etape('Les façades autour de toi', 0.93); ajuste(); if (PRO) { jeu.regleHeure(20.66, 0); jeu.regleAmbiance('nuit', 0); } else if (save.heure !== undefined) jeu.regleHeure(save.heure, 0); else jeu.regleAmbiance('apresmidi', 0); jeu.pas(1 / 60); /* la carte commence à fabriquer ses programmes pendant qu'on attend les façades */ try { await R.amorce?.(); } catch (e) { console.warn('[rendu] amorce :', e.message); } await jeu.force(jeu.J); etape('Les images', 0.94); if (!jeu.mobile) await envoieImages(R, jeu.scene, (f) => etape('Les images', 0.94 + f * 0.02)); /* le téléphone réduit ses photos d'abord (regime.js) */ etape('Premier regard', 0.96); await R.precompile?.((f) => etape('Premier regard', 0.96 + f * 0.03)).catch(() => {}); etape('Premier regard', 0.99); if (jeu.mobile) await allege(R, { cote: jeu.economie ? 1024 : 2048 }); jeu.pas(1 / 60); jeu.rend(); await new Promise((r) => setTimeout(r, 30)); /* répétition derrière l'écran de chargement : jusqu'à ce que plus rien ne manque à l'image */ for (let k = 0, calme = 0, t1 = performance.now(); R.doux?.actif && calme < 2 && k < 200 && performance.now() - t1 < 9000; k++) { jeu.pas(1 / 60); jeu.rend(); await new Promise((r) => setTimeout(r, 8)); calme = R.doux.attente ? 0 : calme + 1; }
  } catch (e) { console.error(e); if (mobile) temoin(false); clearInterval(ta); txt.textContent = 'Le jeu n’a pas pu démarrer : ' + e.message; ast.textContent = 'Essaie la qualité « Légère » dans les réglages, ou un autre navigateur.'; $('#boutons').hidden = false; demarre.fait = false; return; }
  if (jeu.mobile) for (const s of [2, 20, 90]) setTimeout(() => { try { rends(R_()); } catch (e) { console.warn('[régime]', e.message); } }, s * 1000); clearInterval(ta); veille(); if (son.ac) son.lance().catch((e) => console.error('[son]', e.stack || e)); etape('C’est parti', 1); accueil.classList.add('fini'); setTimeout(() => accueil.remove(), 1000); ath.montre(true); if (!PRO) entree(); dernier = performance.now(); if (!P0.has('arret')) requestAnimationFrame(image); window.__pret = true; accueille(); if (chutes && jeu.mobile) ath.toast('La dernière partie s’est arrêtée faute de mémoire : les images sont allégées.', 7);
}
const R_ = () => jeu.R;
/** premiers conseils, une fois la première scène finie ; au doigt ou au clavier selon l'appareil */
function accueille() {
  let dit = false; const doigts = tactile?.oui, une = () => { if (dit) return; dit = true; if (jeu.partie.m?.def.id === 'h00') { const t = (a) => nomTouche(En.codeDe(a)); ath.toast(doigts ? 'Pouce gauche : avancer, courir en poussant plus loin. Pouce droit : glisser pour regarder.' : En.dernier === 'manette' ? 'Stick gauche : avancer. Stick droit : regarder. Y : agir.' : `${['haut', 'gauche', 'bas', 'droite'].map(t).join(' ')} : avancer. Souris : regarder. ${t('action')} : agir.`, 9); return; } if (doigts && innerHeight > innerWidth) ath.toast('Tourne ton téléphone : la ville est plus large.', 6); ath.toast(doigts ? (reprise ? 'Content de te revoir. Le téléphone, en haut à droite, ouvre tout le reste.' : 'Pouce gauche : avancer et tourner. Pouce droit : glisser pour regarder. Le téléphone, en haut, ouvre le reste.') : reprise ? 'Content de te revoir. T : téléphone, J : missions.' : 'Bienvenue à Lyon. T : téléphone, J : missions, E : descendre de voiture.', 8); };
  const fin = jeu.bus.on('scene', (e) => { if (!e.active) { fin(); setTimeout(une, 900); } }); setTimeout(() => { if (!jeu.sceneActive && !prologue()) une(); }, reprise ? 600 : 4000);
}
const ouvrier = (chemin) => { const m = chemin.match(/src\/([^/]+)\/ouvrier(?:[_-]?(\w+))?\.js$/); return new Worker(new URL('w/' + (m ? m[1] + (m[2] ? '_' + m[2] : '') : chemin.replace(/\W+/g, '_')) + '.js', document.baseURI), { type: 'module' }); };
/** premier plan : la caméra descend des toits vers le joueur */
function entree() { const J = jeu.J, s = Math.sin(J.cap), c = Math.cos(J.cap); jeu.camera.position.set(J.x - s * 26, J.y + 24, J.z - c * 26); jeu.camera.lookAt(J.x + s * 30, J.y + 6, J.z + c * 30); jeu.camera.updateMatrixWorld(); jeu.cam.enchaine(3.4); }

function assemble() {
  son.j = jeu; jeu.sonO = son; jeu.son = (n, ...a) => son.joue(n, ...a); jeu.cam.intensite = reglages.secousses; jeu.cycle = reglages.cycle; const fond = new Fond(jeu.W, jeu.mobile ? 100 : 420);
  En = new Entrees(canvas, { surAction: action, sensibilite: reglages.sensibilite, touches: reglages.touches }); En.inverse = reglages.inverse; jeu.entrees = En; En.fenetre = () => ath.trousse.ouvert || garage.ouvert; En.fleches = () => tel.ouvert; En.surSouris = (dx, dy) => { const f = ath.trousse.pile[ath.trousse.pile.length - 1]; if (f?.vise) { f.vise(dx, dy); En.dx = En.dy = 0; } };
  ath = new Ath(hote, jeu, fond, { touche: nomAction, surOffre: (oui) => (oui ? jeu.partie.accepte() : ((jeu.partie.offre = null), (jeu.partie.tOffre = 90), ath.offre(null))) });
  const radio = { stations: STATIONS, get i() { return son.radio?.i ?? -1; }, regle: (i) => { reglages.radio = i; garde('lyon-reglages', reglages); if (son.radio) son.radio.regle(i); else son.radioVoulue = i; } }; son.radioVoulue = reglages.radio;
  photo = new AppareilPhoto(hote, jeu, { album: [], surFerme: () => { En.actif = true; } }); tel = new Telephone(hote, jeu, { ouvreMenu: (p) => pause(p), photo: () => prendsPhoto(), radio, lance: (id) => jeu.partie.lance(id) }); tel.album = photo.album; tel.messages = () => ath.messages; tel.o.voir = (p) => photo.voir(p); let avaitSouris = false; const souris = (v) => { if (v) { avaitSouris ||= En.capture; En.lache(); } else if (avaitSouris && !pauseOn && !tel.ouvert && !ath.trousse.ouvert) { avaitSouris = false; En.prend(); } }; tel.surOuvre = ath.trousse.surOuvre = souris;
  menu = new Menu(hote, jeu, fond, { reglages, regle, reprend: () => { pause(null); if (!mobile) En.prend(); }, touches, credits: CREDITS, entrees: () => En }); jeu.tel = tel; jeu.menu = menu; garage = new Garage(hote, jeu, { surFerme: () => { En.actif = true; ath.montre(true); if (!mobile) En.prend(); } }); ath.garage = (g) => { En.lache(); ath.montre(false); garage.ouvre(g); };
  ath.nomTouche = nomAction; if (doigt) { tactile = new Tactile(hote, jeu, En, action, { libre: () => !pauseOn && !ath.trousse.ouvert && !garage.ouvert && !tel.ouvert, surFond: () => { if (tel.ouvert) tel.ferme(); else ath.trousse.pile[ath.trousse.pile.length - 1]?.dehors?.(); } }); if (mobile) { En.dernier = 'tactile'; tactile.montre(true); } } ath.mode(jeu.J.pied);
  jeu.bus.on('coup', (e) => { if (e.cible === jeu.J.entite && e.type !== 'chute') e.degats *= RECUS[reglages.difficulte] ?? 1; }, -20);
  jeu.ui = ath; ips = document.createElement('div'); ips.id = 'mesure'; ips.style.cssText = 'top:auto;bottom:4px;right:6px;padding:2px 7px;font-size:11px'; ips.hidden = !reglages.ips; hote.append(ips); jeu.mesure.extra = () => `définition ${(100 * (jeu.R.echelle ?? echelle)).toFixed(0)} %, ${jeu.circulation.cars.length} véhicules, ${jeu.garees.vus.size} garées`;
  window.__game = apiEssais();
}
/** nom de la commande d'une action, tel que ce joueur la voit : touche du clavier, bouton de la manette ou bouton à l'écran */
const PAD = { action: 'Y', valide: 'X', saut: 'A', parler: 'B', recharge: 'X', roue: 'LB', couvert: 'RB', vue: 'Vue', telephone: 'Croix haut', personnage: 'Croix bas', competence: 'Les deux sticks', viser: 'LT', tirer: 'RT' }, DOIGT = { action: 'Bouton clair', valide: 'Toucher', competence: 'Talent', epaule: 'Talent', parler: 'Se rendre', photo: 'Lancer' };
function nomAction(a) { return En.dernier === 'manette' ? PAD[a] || nomTouche(En.codeDe(a)) : tactile?.oui ? DOIGT[a] || tactile.b[a]?.getAttribute('aria-label') || '' : a === 'competence' ? nomTouche(En.codeDe('epaule')) : a === 'tirer' ? 'Clic gauche' : a === 'viser' ? 'Clic droit' : nomTouche(En.codeDe(a)); }
/** l'appareil photo du téléphone */
function prendsPhoto() { if (!jeu || pauseOn || garage.ouvert) return; if (photo.ouvert) { photo.ferme(); return; } if (!jeu.J.pied && jeu.V.vitesse > 2) { ath.toast('Arrête-toi pour sortir l’appareil.'); return; } tel.ferme(); photo.ouvre(); }

// ---------- actions
let pauseOn = false, tPerdu = 0;
function pause(p) {
  if (!jeu) return;
  if (p) { if (photo.ouvert) photo.ferme(); if (garage.ouvert) garage.ferme(); tel.ferme(); pauseOn = true; En.lache(); En.relache(); En.actif = false; menu.ouvre(p); ath.montre(false); son.metPause(true); jeu.bus.emet('pause', { oui: true }); sauvePos(); tactile?.maj(1); }
  else { pauseOn = false; menu.ferme(); En.actif = true; En.relache(); ath.montre(true); dernier = performance.now(); son.metPause(false); jeu.bus.emet('pause', { oui: false }); canvas.focus(); }
}
/** ce que fait chaque touche quand aucune fenêtre ni aucune équipe ne l'a prise */
const PAR_DEFAUT = {
  action: () => jeu.action(), vue: () => { if (!jeu.J.pied) ath.station('Caméra', NOMS_CAMERAS[jeu.cam.suivante()]); }, klaxon: () => { if (!jeu.J.pied) jeu.klaxonne(); }, recharge: () => { if (!jeu.J.pied) jeu.remet(); }, phares: () => { if (!jeu.J.pied) jeu.phares(); },
  code: () => fenetreCodes(jeu), telephone: () => tel.bascule(), missions: () => pause('missions'), carte: () => pause('carte'), pause: () => pause('carte'), photo: () => prendsPhoto(), radio: () => son.radio?.suivante(1), radioMoins: () => son.radio?.suivante(-1), roue: () => { if (!jeu.J.pied) roueRadio(); },
  ambiance: () => { const l = Object.keys(NOMS_AMBIANCES), n = l[(l.indexOf(jeu.ambiance) + 1) % l.length]; jeu.regleAmbiance(n, 4); ath.station(NOMS_AMBIANCES[n], ''); }, valide: () => { if (jeu.partie.offre) jeu.partie.accepte(); }, valideManette: () => { if (jeu.partie.offre) jeu.partie.accepte(); },
};
/** les stations, choisies en tenant Tab au volant */
function roueRadio() {
  const r = son.radio; if (!r) return; const w = ath.roue({ titre: 'Radio', courant: 'r' + r.i, ralenti: 0, cases: [{ cle: 'r-1', nom: 'Éteinte', icone: 'muet' }, ...r.stations.map((s, i) => ({ cle: 'r' + i, nom: s.nom, detail: s.genre, icone: 'musique' }))], choix: (k) => { reglages.radio = +k.slice(1); garde('lyon-reglages', reglages); r.regle(reglages.radio); }, fini: () => (roue = null) }); roue = w;
}
let roue = null;                                                 // roue ouverte par une touche tenue : se valide au relâchement
const TEL = { 'nav:haut': 'haut', 'nav:bas': 'bas', 'nav:gauche': 'gauche', 'nav:droite': 'droite', valide: 'valide', retour: 'retour', valideManette: 'valide' };
/** toute action passe ici : fenêtres d'abord, puis les équipes (événement « touche »), puis le jeu */
function action(a, bas = true) {
  if (!jeu) return; if (a === 'mesure') { if (bas) jeu.mesure.bascule(hote); return; } const tirage = document.querySelector('#tirage'); if (tirage) { if (bas) tirage.remove(); return; }
  if (a === 'perdu') tPerdu = performance.now(); if (a === 'pause' && performance.now() - tPerdu < 350) return;      // Échap rend la souris et peut arriver deux fois
  if (pauseOn) { if (!bas) return; if (['pause', 'retour'].includes(a) || (a === 'carte' && menu.p === 'carte') || (a === 'missions' && menu.p === 'missions')) pause(null); else if (a.startsWith('nav:')) menu.nav(a.slice(4)); return; }
  if (a === 'roue' && !bas && roue) { roue.valide(); return; } if (a === 'perdu' && (ath.trousse.ouvert || garage.ouvert)) return; if (ath.trousse.recoit(a, bas)) return;
  if (garage.ouvert) { if (bas && ['pause', 'retour', 'action'].includes(a)) garage.ferme(); return; }
  if (tel.ouvert && bas) { const n = TEL[a]; if (n) { tel.nav(n); return; } if (a === 'telephone' || a === 'pause') { tel.ferme(); return; } if (En.dernier === 'manette') { if (a === 'carte' || a === 'personnage') return tel.nav('bas'); if (a === 'radio') return tel.nav('droite'); if (a === 'radioMoins') return tel.nav('gauche'); } }
  if (photo.ouvert) { if (!bas) return; if (['photo', 'pause', 'retour', 'telephone'].includes(a)) photo.ferme(); else if (['tirer', 'valide', 'saut', 'valideManette'].includes(a)) photo.declenche(); else if (a.startsWith('molette')) { /* la hauteur se règle par En.molette */ } return; }
  if (a === 'perdu') { if (!tel.ouvert && !document.hidden) pause('carte'); return; } if (jeu.sceneActive) { if (bas && ['valide', 'valideManette', 'saut', 'action', 'pause'].includes(a)) jeu.passeScene?.(); return; }
  if (a === 'molette+' || a === 'molette-') { if (En.molette) En.molette = 0; a = a === 'molette+' ? 'arme-' : 'arme+'; } if (jeu.bus.emet('touche', { nom: a, bas, annule: false }).annule || !bas) return; PAR_DEFAUT[a]?.();
}
document.addEventListener('visibilitychange', () => { if (mobile && demarre.fait) temoin(!document.hidden); if (!document.hidden && jeu) veille(); if (document.hidden && jeu && !pauseOn && !P0.has('arret')) pause('carte'); });
const sauvePos = () => { if (!jeu) return; const J = jeu.J; /* dans une pièce ou au tapis : on garde la dernière position dehors */ if (!jeu.W.salle && !J.entite.mort && !jeu.sante?.phase) { save.pos = [Math.round(J.x * 10) / 10, Math.round(J.z * 10) / 10, Math.round(J.cap * 100) / 100]; save.pied = J.pied ? 1 : 0; } save.v = 5; garde('lyon-sauvegarde', save); }; addEventListener('pagehide', () => { sauvePos(); if (mobile) temoin(false); });
// le son ne démarre que dans un geste ; sur téléphone, c'est le doigt qui se lève qui compte
for (const t of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, () => { if (!demarre.fait || !son) return; if (jeu) son.lance(); else son.ouvre?.(); }, { passive: true, capture: true });
// le téléphone coupe parfois l'affichage quand la mémoire manque : la partie est gardée, on propose de reprendre
canvas.addEventListener('webglcontextlost', (e) => { /* ordinateur : on repart un niveau plus bas, sauf si le joueur a choisi le sien */ if (!mobile && jeu && reglages.qualite === 'auto') { reglages.conseil = ORDRE[Math.max(1, ORDRE.indexOf(jeu.R.ultra ? 'ultra' : jeu.niveau) - 1)]; garde('lyon-reglages', reglages); } if (mobile) { chutes = Math.min(3, chutes + 1); try { localStorage.setItem('lyon-chutes', String(chutes)); } catch { /* stockage refusé */ } } e.preventDefault(); if (!jeu || P0.has('arret')) return; sauvePos(); jeu.gele = true; const d = document.createElement('div'); d.id = 'coupe'; d.innerHTML = '<p>L’appareil a coupé l’image, sans doute par manque de mémoire. Ta partie est gardée, elle reprend toute seule.</p><button class="jouer">Reprendre</button>'; if (!mobile) setTimeout(() => d.isConnected && !document.hidden && d.lastChild.click(), 5000); d.lastChild.addEventListener('click', () => { const u = new URL(location.href); u.searchParams.set('auto', '1'); location.replace(u); }); document.body.append(d); });

// ---------- boucle
let dernier = 0, tSauve = 0, nSauve = 0, somme = 0, nb = 0, chaud = 0, calme = 0;
function image(t) {
  requestAnimationFrame(image); if (reglages.cadence < 100 && t - dernier < 12) return; /* écran à 120 : une image sur deux */ const brut = (t - dernier) / 1000; dernier = t; En.litManette(); if (pauseOn) { menu.maj(); return; } if (jeu.gele || brut <= 0) return; const dt = Math.min(0.05, brut); jeu.mesure.image(brut); jeu.regulateur.maj(brut); tour(dt, dt); jeu.rend();
  // définition dynamique : on baisse vite, on remonte prudemment
  if (reglages.nettete === 'auto' && jeu.R.dynamique === undefined && brut < 0.25) { somme += brut; nb++; chaud += brut; if (somme > 1.2) { const m = somme / nb; somme = 0; nb = 0; if (chaud > 5) { if (m > 1 / 47 && echelle > 0.55) { echelle = Math.max(0.55, echelle * 0.88); calme = 0; ajuste(); } else if (m < 1 / 56 && echelle < 1 && ++calme > 6) { calme = 0; echelle = Math.min(1, echelle * 1.08); ajuste(); } } } }
  if (reglages.ips && ips) ips.textContent = Math.round(jeu.mesure.ips) + ' images/s' + (jeu.R.cadence?.texte ? ', ' + jeu.R.cadence.texte() : '');
}
function tour(dt, brut) { En.pied = jeu.J.pied; jeu.pas(dt, brut); jeu.mesure.debut('interface'); ath.maj(dt); tactile?.maj(brut); tel.maj(); jeu.mesure.fin(); jeu.mesure.debut('son'); son.maj(dt); jeu.mesure.fin(); if ((tSauve += dt) > 12) { tSauve = 0; if (reglages.qualite === 'auto') { const c = jeu.R.cadence?.conseil?.(); if (c && c !== reglages.conseil) { reglages.conseil = c; garde('lyon-reglages', reglages); } } reglages.cycle = jeu.cycle; sauvePos(); if (++nSauve % 5 === 0 && !jeu.partie.m && !jeu.loi.n && !jeu.J.entite.mort) jeu.sauve(); } }

/** outils d'essai, dans la console et dans tools/smoke.mjs */
function apiEssais() {
  const g = { jeu, W: jeu.W, game: jeu.partie, partie: jeu.partie, player: jeu.V, J: jeu.J, traffic: jeu.circulation, police: jeu.police, dests: jeu.partie.dests, save, renderer: jeu.R.renderer, M: jeu.M, tel, menu, garage, photo, ath, son, En, action, pause, regle, reglages, get tactile() { return tactile; },
    tp: (x, z, cap = 0, o) => { jeu.libre = null; return jeu.tp(x, z, cap, o); }, view: (...a) => { jeu.libre = a.length ? a : null; }, setPreset: (i) => jeu.regleAmbiance(typeof i === 'number' ? ['heuredoree', 'apresmidi', 'nuit', 'pluie', 'matin'][i] : i, 0), setCam: (m) => jeu.cam.regle(m), setWanted: (n) => jeu.police.regle(n, jeu.J), state: () => ({ ambiance: jeu.ambiance, etoiles: jeu.police.etoiles, pause: pauseOn, pied: jeu.J.pied, etat: jeu.M.etat, systemes: jeu.systemes.etat }),
    /** avance la partie de s secondes sans dessiner */ avance: (s, dt = 1 / 30) => { for (let t = 0; t < s; t += dt) tour(dt, dt); }, force: () => jeu.force(jeu.J), dessine: () => { jeu.rend(); const i = jeu.R.renderer.info.render; return { triangles: i.triangles, appels: i.calls }; }, get fps() { return jeu.mesure.ips; }, get scale() { return echelle; } }; return g;
}
if (P0.has('auto')) demarre();
