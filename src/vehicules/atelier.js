// L'atelier du garage : ce qu'on peut changer sur un véhicule, les prix, la pose et l'effet sur la conduite. L'écran se glisse dans celui du garage du jeu.
// Réglages d'un véhicule = simple objet { finition, couleur2, motif, jante, teinteJante, vitres, aileron, assiette, moteur, freins, pneus, coque } ; ils suivent le véhicule (identite), et la partie pour la voiture du joueur (save.atelier).
import { MODELES, JANTES, finition } from './catalogue.js';
const NOMS_JANTES = { sport: 'Cinq branches', multi: 'Multibranches', turbine: 'Turbine', etoile: 'Étoile', classique: 'Classique', enjoliveur: 'Enjoliveur', lames: 'Lames', aero: 'Aéro', gt: 'Course', batons: 'Bâtons', retro: 'Rétro', tole: 'Tôle', utilitaire: 'Utilitaire' };
const auto = (d) => !d.deuxRoues && !d.livree && (d.physique || 'voiture') === 'voiture', roulant = (d) => ['voiture', 'camion', 'moto'].includes(d.physique || 'voiture');
/** avertisseurs de l'atelier : [fréquence, début, durée] de chaque note ; joués par le son du jeu (S.klaxon) */
export const KLAXONS = { grave: [[220, 0, .5], [277, 0, .5]], route: [[311, 0, .55], [370, 0, .55], [466, 0, .55]], ancien: [[174, 0, .12], [233, .10, .34]], deux_tons: [[440, 0, .24], [349, .24, .30]], fanfare: [[523, 0, .13], [523, .15, .13], [659, .30, .13], [784, .45, .42]] };
/** rayons de l'atelier : pour(d) = proposé pour ce modèle ; choix = [valeur, nom, prix] ; la première valeur est celle d'origine */
export const RAYONS = [
  { cle: 'finition', nom: 'Peinture', pour: (d) => !d.livree, choix: [[null, 'D’origine', 0], ['laque', 'Laquée', 40], ['metal', 'Métallisée', 80], ['nacre', 'Nacrée', 180], ['mat', 'Mate', 150]] },
  { cle: 'motif', nom: 'Deux tons', pour: auto, choix: [[null, 'Aucun', 0], ['toit', 'Toit', 90], ['bandes', 'Bandes', 110], ['bas', 'Bas de caisse', 90], ['flanc', 'Filets', 70]] },
  { cle: 'couleur2', nom: 'Seconde teinte', pour: auto, si: (T) => T.motif, teintes: true, choix: [['#0f1012', 'Noir', 0], ['#ecece8', 'Blanc', 0], ['#a3171c', 'Rouge', 0], ['#1f3557', 'Bleu nuit', 0], ['#c7a019', 'Or', 0], ['#2f5d3a', 'Vert', 0], ['#c8501a', 'Orange', 0], ['#8b8e92', 'Gris', 0]] },
  { cle: 'jante', nom: 'Jantes', pour: auto, choix: (d) => [[null, 'D’origine', 0], ...(JANTES[d.jantes || 'voiture'] || []).map((j) => [j, NOMS_JANTES[j] || j, 120])] },
  { cle: 'teinteJante', nom: 'Teinte des jantes', pour: auto, choix: [[null, 'D’origine', 0], ['noir', 'Noires', 60], ['blanc', 'Blanches', 60], ['or', 'Dorées', 90], ['rouge', 'Rouges', 70], ['bronze', 'Bronze', 90]] },
  { cle: 'vitres', nom: 'Vitres', pour: auto, choix: [[0, 'Claires', 0], [.45, 'Fumées', 70], [.85, 'Noires', 120]] },
  { cle: 'aileron', nom: 'Aileron', pour: (d) => !!d.hasard?.aileron || !!d.options?.includes('aileron'), choix: [[false, 'Sans', 0], [true, 'Avec', 140]] },
  { cle: 'assiette', nom: 'Suspensions', pour: auto, choix: [[0, 'De série', 0], [-.025, 'Rabaissées', 110], [-.045, 'Au ras du sol', 190], [.045, 'Rehaussées', 130]] },
  { cle: 'moteur', nom: 'Moteur', pour: roulant, choix: [[0, 'De série', 0], [1, 'Réglé', 120], [2, 'Préparé', 260], [3, 'De course', 480]] },
  { cle: 'freins', nom: 'Freins', pour: roulant, choix: [[0, 'De série', 0], [1, 'Sport', 80], [2, 'De course', 170]] },
  { cle: 'pneus', nom: 'Pneus', pour: roulant, choix: [[0, 'De série', 0], [1, 'Sport', 90], [2, 'Tendres', 200]] },
  { cle: 'klaxon', nom: 'Avertisseur', pour: (d, jeu) => auto(d) && !!jeu?.son?.klaxons, choix: [[null, 'D’origine', 0], ['grave', 'Grave', 30], ['route', 'Grande route', 50], ['ancien', 'À poire', 40], ['deux_tons', 'Deux tons', 60], ['fanfare', 'Fanfare', 90]] },
  { cle: 'coque', nom: 'Renforts', pour: roulant, choix: [[0, 'Sans', 0], [1, 'Renforcée', 150], [2, 'Blindée', 380]] },
];
const JT = { noir: [.013, .013, .015], blanc: [.62, .62, .60], or: [.50, .30, .06], rouge: [.38, .02, .02], bronze: [.20, .10, .045] };
/** peinture demandée à l'atelier, par-dessus la teinte du véhicule */
export function repeint(v) { const T = v.tuning, p = (v.peintureSerie = v.peinture); if (T?.finition || T?.motif) v.peinture = finition({ couleur: p.hex, finition: T.finition || ['laque', 'metal', 'nacre', 'mat'][p.fin], couleur2: T.motif ? T.couleur2 || '#0f1012' : undefined, motif: T.motif || 'aucun' }); }
/** pose les réglages sur ce qui est dessiné (véhicule du joueur ou de la flotte), avant l'écriture de sa ligne ; neuf = il vient d'être créé, rien à défaire */
export function habille(v, T, neuf = true) {
  if (neuf || !v.origine) v.origine = { jante: v.jante, teinteJante: v.teinteJante, aileron: v.options.has('aileron') }; else { const o = v.origine; v.jante = o.jante; v.teinteJante = o.teinteJante; v.peinture = v.peintureSerie || v.peinture; if (o.aileron) v.options.add('aileron'); else v.options.delete('aileron'); }
  v.tuning = T || null; v.teinteVitres = T?.vitres || 0; v.assiette = T?.assiette || 0; if (T?.jante) v.jante = T.jante; if (JT[T?.teinteJante]) v.teinteJante = JT[T.teinteJante]; if (T?.aileron !== undefined) { if (T.aileron) v.options.add('aileron'); else v.options.delete('aileron'); } repeint(v);
}
/** ce qui rend un véhicule unique, réglages compris : à redonner à joueur() ou à flotte.ajoute() */
export function identite(v) { const o = v.origine, l = new Set(v.options); if (o) { if (o.aileron) l.add('aileron'); else l.delete('aileron'); } return { graine: v.graine, options: [...l], jante: o ? o.jante : v.jante, usure: v.usure, salete: v.salete, teinteJante: o ? o.teinteJante : v.teinteJante, tuning: (v.voulu !== undefined ? v.voulu : v.tuning) || undefined }; }
/** la même fiche de conduite, améliorée */
export function amelioree(f, T) { const m = T.moteur || 0, p = T.pneus || 0, c = T.coque || 0, bas = T.assiette < 0 ? 1.015 : T.assiette > 0 ? .97 : 1; return { ...f, puis: f.puis * (1 + .13 * m), acc: f.acc * (1 + .08 * m), vmax: f.vmax * (1 + .035 * m), frein: f.frein * (1 + .08 * (T.freins || 0)), adh: f.adh * (1 + .05 * p) * bas, casse: (f.casse ?? 1) * (1 - .24 * c), masse: f.masse * (1 + .035 * c) }; }
const euros = (n) => (n ? `${n} €` : ''), STYLE = '.atelier{margin:10px 0 4px}.atelier h3{margin:14px 0 2px;font-size:15px;letter-spacing:.02em}.atelier p{display:flex;flex-wrap:wrap;gap:5px;margin:2px 0 8px;align-items:center}.atelier p>span{flex:0 0 100%;font-size:12px;opacity:.72}.atelier button{font:inherit;font-size:13px;color:inherit;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);border-radius:7px;padding:7px 10px;min-height:34px;cursor:pointer}.atelier button:hover,.atelier button:focus-visible{background:rgba(255,255,255,.17)}.atelier button.sel{background:#e9e4d8;color:#14171d;border-color:#e9e4d8}.atelier button:disabled{opacity:.38;cursor:default}.atelier button u{text-decoration:none;opacity:.7;margin-left:6px;font-size:12px}.atelier button.t{width:32px;padding:0}';
export class Atelier {
  constructor(jeu) { this.jeu = jeu; this.t = 0; this.perso = null; this.el = null; }
  get save() { return this.jeu.partie?.save; }
  /** réglages du véhicule où se trouve le joueur, ou de v */
  de(v) { const j = this.jeu; return (v === j.vehicules.joueur ? j.vis?.o?.tuning : j.M.vehicules.flotte.v[v?.id]?.tuning) || null; }
  /** pose des réglages sur un véhicule du jeu, garé ou conduit */
  pose(v, T) {
    const j = this.jeu, F = j.M.vehicules.flotte; if (!v) return; T = T && Object.values(T).some((x) => x || x === false) ? { ...T } : null;
    if (v === j.vehicules.joueur && j.vis?.o) { j.vis.o.voulu = T; j.joueur.redessine(); if (j.V) j.V.tuning = T; } else if (v.id >= 0 && F.v[v.id]) { F.rhabille(v.id, T); v.identite = j.vehicules.garde(v); }
    if (v === j.perso && this.save) { (this.save.atelier ||= {})[v.modele] = T || undefined; j.partie.ecrit?.(); }
  }
  /** valeur en place ; d'origine, certaines voitures ont déjà un aileron */
  actuel(cle, C, T) { return T[cle] ?? (cle === 'aileron' ? !!this.jeu.vis?.o?.options?.has('aileron') : C[0][0]); }
  choisit(cle, k) {
    const j = this.jeu, v = j.vehicules.joueur, P = j.partie; if (!v) return; const R = RAYONS.find((r) => r.cle === cle), d = MODELES[v.modele] || {}, C = typeof R.choix === 'function' ? R.choix(d) : R.choix, c = C[k], T = { ...(this.de(v) || {}) }; if (!c || this.actuel(cle, C, T) === c[0]) return;
    if (c[2] && !P.paie(-c[2], `Atelier : ${R.nom.toLowerCase()}`)) return; T[cle] = c[0]; if (cle === 'motif' && c[0] && !T.couleur2) T.couleur2 = '#0f1012'; if (!c[0] && c[0] !== false) delete T[cle]; if (cle === 'motif' && !c[0]) delete T.couleur2; this.pose(v, T); j.son?.('portiere'); this.dessine();
  }
  dessine() {
    const j = this.jeu, v = j.vehicules?.joueur, hote = this.hote; if (!v || !hote) return; const d = MODELES[v.modele] || {}, T = this.de(v) || {}, argent = this.save?.money ?? 0, L = RAYONS.filter((r) => r.pour(d, j) && (!r.si || r.si(T))); if (!L.length) { this.el?.remove(); this.el = null; return; }
    if (!this.el || !hote.contains(this.el)) { this.el = document.createElement('div'); this.el.className = 'atelier'; this.el.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b) return; e.stopPropagation(); const [c, k] = b.dataset.a.split('|'); this.choisit(c, +k); }); const fin = hote.querySelector('[data-g="fin"]'); if (fin) hote.insertBefore(this.el, fin); else hote.append(this.el); }
    const y = hote.scrollTop; this.el.innerHTML = `<style>${STYLE}</style><h3>Atelier</h3>${L.map((r) => { const C = typeof r.choix === 'function' ? r.choix(d) : r.choix, a = this.actuel(r.cle, C, T); return `<p><span>${r.nom}</span>${C.map((c, i) => `<button class="${c[0] === a ? 'sel ' : ''}${r.teintes ? 't' : ''}" data-a="${r.cle}|${i}" ${c[2] > argent && c[0] !== a ? 'disabled' : ''} ${r.teintes ? `style="background:${c[0]}" aria-label="${c[1]}"` : ''}>${r.teintes ? (c[0] === a ? '•' : '') : c[1]}${c[0] === a || r.teintes ? '' : `<u>${euros(c[2])}</u>`}</button>`).join('')}</p>`; }).join('')}`; hote.scrollTop = y;
  }
  maj(dt) {
    const j = this.jeu, p = j.perso; if (j.V && j.vis?.o && j.V.tuning !== (j.vis.o.tuning || null)) j.V.tuning = j.vis.o.tuning || null; if ((this.t -= dt) > 0) return; this.t = .25;
    if (p && p !== this.perso) { this.perso = p; const T = this.save?.atelier?.[p.modele]; if (T && !this.de(p)) this.pose(p, T); }
    if (this.hote || typeof document === 'undefined') return; const h = (this.hote = document.getElementById('garage')); if (!h) return; // le garage refait son écran à chaque achat : on s'y remet aussitôt
    const voit = () => { if (!h.hidden && !h.querySelector('.atelier')) this.dessine(); }; this.oeil = new MutationObserver(voit); this.oeil.observe(h, { childList: true, attributes: true, attributeFilter: ['hidden'] }); voit();
  }
  dispose() { this.oeil?.disconnect(); this.el?.remove(); }
}
