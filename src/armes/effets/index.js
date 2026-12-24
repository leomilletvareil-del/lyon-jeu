// Ce que l'on voit quand une arme sert : flamme, éclair, fumée, douille, trait de balle, impact, sang, étincelles, explosion.
// Les dessins viennent du moteur de l'équipe lumière (R.particules, R.decalques, R.eclair) ; ici, le choix, les doses et l'enchaînement. Sans R (essais Node), tout est muet.
import { Traits } from './traits.js';
import { matiere } from '../matieres.js';
const HAUT = { x: 0, y: 1, z: 0 }, rien = () => {}, al = (a, b) => a + Math.random() * (b - a);
const DOUILLE = { pistolet: 'douille', gros_pistolet: 'douille', pm: 'douille', assaut: 'douille_fusil', carabine: 'douille_fusil', precision: 'douille_fusil', mitrailleuse: 'douille_fusil', pompe: 'cartouche' };
export function creerEffets(jeu) {
  const R = jeu.R, P = R?.particules, D = R?.decalques, W = jeu.W, bus = jeu.bus, muet = !P?.emet; const traits = R?.scene && !muet ? new Traits(R) : null, retards = [];
  if (muet) return { bouche: rien, impact: rien, corps: rien, trait: rien, explosion: rien, maj: rien, plus: rien, vide: rien, etincelle: rien, dispose: rien, muet: true };
  // langues de feu dressées dans le sens de leur montée, cœur jaune, et un pied plus rond : bien plus vrai que des bouffées seules (comparées dans lab/armes_tir.js, vues « feux »)
  P.recette?.('flammes', { base: 'feu', planche: 'feu', n: 2, vie: [.45, .95], vitesse: [.9, 2.1], taille0: [.40, .68], taille1: [.10, .20], cone: .17, etale: .40, monte: 3.8, frein: .9, turb: 1.5, vrot: 0, axe: 1, etire: .37, emission: [70, 12], chute: 1.2, additif: .80 });
  P.recette?.('flamme_yeux', { base: 'feu', planche: 'feu', n: 3, vie: [.035, .06], vitesse: [.5, 1.4], taille0: [.035, .055], taille1: [.07, .11], cone: .5, etale: .02, monte: .4, frein: 3, turb: .5, vrot: 1, axe: 0, emission: [34, 10], chute: 1, additif: .85, doux: .02, nez: .02 });
  P.recette?.('flammes_pied', { base: 'feu', planche: 'feu', n: 2, vie: [.5, 1.0], vitesse: [.3, .9], taille0: [.45, .7], taille1: [.25, .4], cone: .5, etale: .42, monte: 2.4, frein: 1.2, turb: 1.4, vrot: .4, emission: [36, 6], chute: 1.4, additif: .7 });
  const vue = () => R.camera.position, loin = (x, y, z) => { const c = vue(); return Math.hypot(c.x - x, c.y - y, c.z - z); };
  const plus = (t, f) => retards.push({ t, f });
  let nImpact = 0, tFrame = 0; const sangVu = new Map();
  const F = {
    plus,
    /** départ du coup : b = bouche {x,y,z}, d = direction, e = fenêtre d'éjection, cote = vecteur vers la droite de l'arme */
    bouche(a, b, d, { ejection = null, droite = null, haut = null, vx = 0, vz = 0, yeux = false } = {}) {
      const dist = loin(b.x, b.y, b.z); if (dist > 220) return; const E = a.eclair || {}, k = E.intensite || 3, sourd = a.sourd, o = { x: b.x, y: b.y, z: b.z, nx: d.x, ny: d.y, nz: d.z, vx, vz }, t = Math.min(1.5, 0.55 + k * 0.10), nuit = R.ambiance.nuit;
      if (a.type === 'impulsion') { R.eclair({ x: b.x, y: b.y, z: b.z, couleur: E.couleur, rayon: 5, intensite: 1.1, duree: 0.12, vacille: 0.6 }); P.emet('etincelles', { ...o, n: 0.4, force: 0.4, taille: 0.6, couleur: 0x9fd0ff }); return; }
      if (!sourd) { if (yeux) { const f = { ...o, x: b.x + d.x * 0.06, y: b.y + d.y * 0.06, z: b.z + d.z * 0.06 }; P.emet('eclat_bouche', { ...f, taille: t * 0.36 }); P.emet('flamme_yeux', { ...f, y: f.y + 0.012, taille: t }); } /* dans l'axe du canon, une flamme de profil serait dessinée de travers */ else { P.emet('flamme_bouche', { ...o, taille: t }); if (dist < 60) P.emet('eclat_bouche', { ...o, taille: t }); } /* par les yeux, la lumière part de sous le canon : sinon elle rase le dessus de la crosse, que l'arme devrait cacher, et la dore */ const ez = yeux ? 0.45 : 0.25, ey = yeux ? -0.12 : 0.03, h = haut || HAUT; R.eclair({ x: b.x + d.x * ez + h.x * ey, y: b.y + d.y * ez + h.y * ey, z: b.z + d.z * ez + h.z * ey, couleur: E.couleur, rayon: (E.rayon || 8) * 0.8, intensite: k * (0.32 - 0.19 * nuit), duree: 0.055 }); } // de nuit l’image est posée plus clair (LUMIÈRE réduit déjà au tiers) : il en faut moins
      if (dist < 45) { const auto = a.mode === 'auto', f = { ...o, taille: t * (sourd ? 0.6 : 0.9) * (yeux ? 0.6 : 1) * (auto ? 0.8 : 1) * (1 - 0.25 * nuit), n: (a.genre === 'pompe' ? 2 : 1) * (yeux ? 0.6 : 1), opacite: (yeux ? 0.5 : auto ? 0.28 : 0.8) * (1 - 0.5 * nuit), duree: auto ? 0.55 : 0.85 }; if (sourd) P.emet('fumee_bouche', f); else plus(0.05, () => { f.x += vx * 0.05; f.z += vz * 0.05; P.emet('fumee_bouche', f); }); } // la fumée suit la flamme : née dedans, elle prendrait tout l'éclair et ferait une boule blanche ; en rafale, elle ne doit pas voiler la cible
      const n = DOUILLE[a.cle]; if (n && ejection && droite && dist < 30 && a.mode !== 'pompe' && a.mode !== 'verrou') F.douille(n, ejection, droite, haut, d, vx, vz, yeux);
    },
    douille(n, e, dr, ha, d, vx = 0, vz = 0, yeux = false) { const h = ha || { x: 0, y: 1, z: 0 }, k = 0.75; let x = dr.x * k + h.x * 0.36 - d.x * 0.22, y = dr.y * k + h.y * 0.36 + 0.06, z = dr.z * k + h.z * 0.36 - d.z * 0.22; /* basse et vers l'arrière : elle ne passe pas devant le viseur */ const l = Math.hypot(x, y, z); P.emet(n, { x: e.x + (yeux ? d.x * 0.12 + dr.x * 0.05 : 0), y: e.y, z: e.z + (yeux ? d.z * 0.12 + dr.z * 0.05 : 0), nx: x / l, ny: y / l, nz: z / l, vx, vz, taille: yeux ? 0.7 : 1, force: yeux ? 1.7 : 1 }); }, // tout près de l'œil, une douille à sa taille cacherait la rue
    /** balle dans le décor */
    impact(m, force = 1, f = null, ras = false, calibre = 1) {
      const dist = loin(m.x, m.y, m.z); if (dist > 160) return; if (nImpact++ > 14) return; f ||= matiere(m.matiere); const plomb = calibre < 0.75, o = { x: m.x, y: m.y, z: m.z, nx: m.nx, ny: m.ny, nz: m.nz, force: (0.5 + 0.5 * force) * (0.8 + 0.2 * calibre), calibre: calibre * (0.7 + 0.3 * force), n: plomb ? 0.24 : 0.6, taille: plomb ? 0.6 : 0.78 }; /* la poussière ne doit pas cacher le mur */
      if (P.impact && D?.impact) { P.impact(f.effet, { ...o, duree: 0.62, opacite: 0.8 }); D.impact(f.effet, o); } else R.impact(f.effet, o); /* la bouffée passe vite, le trou reste */ if (dist < 40 && !plomb && Math.random() < 0.5 && /^(pierre|beton|enduit|brique)$/.test(f.effet)) plus(0.03, () => P.emet('poussiere_' + (f.effet === 'beton' ? 'beton' : f.effet), { ...o, taille: 0.6 * calibre, n: 0.35, opacite: 0.5 }));
      if (ras) P.emet('etincelles', { ...o, n: 0.7, force: 1.4 });
    },
    etincelle(o) { P.emet('etincelles', o); },
    /** balle ou lame dans un corps : brume à l'entrée, gouttes derrière, tache sur le mur proche */
    corps(coup, e) {
      const dist = loin(coup.x, coup.y, coup.z); if (dist > 90) return; const k = Math.min(1.6, 0.5 + (coup.degats || 10) / 40), tete = coup.partie === 'tete'; if (coup.type === 'impulsion') { P.emet('etincelles', { x: coup.x, y: coup.y, z: coup.z, nx: -coup.dx, ny: 0.3, nz: -coup.dz, n: 0.8, force: 0.5, couleur: 0x9fd0ff }); return; }
      if (coup.type === 'poing' || coup.type === 'objet') { if ((coup.degats || 0) > 18 && Math.random() < 0.5) P.emet('sang', { x: coup.x, y: coup.y, z: coup.z, nx: coup.dx, ny: 0.4, nz: coup.dz, n: 0.4, force: 0.6 }); return; }
      // une décharge de plombs part d'un seul coup : deux bouffées et quatre gerbes au plus, sinon huit nuages au même endroit font une boule rouge opaque
      const cle = e?.id ?? e ?? 0, deja = sangVu.get(cle) || 0; sangVu.set(cle, deja + 1); if (deja > 3) return;
      if (e?.gilet > 0 && !tete && coup.type === 'balle') { P.emet('poussiere_enduit', { x: coup.x, y: coup.y, z: coup.z, nx: -coup.dx, ny: 0.2, nz: -coup.dz, n: 0.4, taille: 0.4, opacite: 0.5 }); return; }
      if (deja < 2) P.emet('brume_sang', { x: coup.x, y: coup.y, z: coup.z, nx: -coup.dx, ny: -coup.dy + 0.15, nz: -coup.dz, taille: 0.44 * k, n: 1.5, force: 1.25, opacite: 0.8, duree: 0.68 }); P.emet('sang', { x: coup.x + coup.dx * 0.18, y: coup.y + coup.dy * 0.18, z: coup.z + coup.dz * 0.18, nx: coup.dx, ny: coup.dy + 0.1, nz: coup.dz, n: tete ? 1.4 : 0.8, force: k });
      if (coup.type === 'balle' || coup.type === 'lame') { const o = { x: coup.x + coup.dx * 0.3, y: coup.y + coup.dy * 0.3, z: coup.z + coup.dz * 0.3 }, dir = { x: coup.dx, y: coup.dy - 0.12, z: coup.dz }, l = Math.hypot(dir.x, dir.y, dir.z); dir.x /= l; dir.y /= l; dir.z /= l; const m = W.rayon?.(o, dir, 3.2, TMP); if (m) D.pose({ x: m.x, y: m.y, z: m.z, nx: m.nx, ny: m.ny, nz: m.nz, type: m.t < 1.4 ? 'sang' : 'sang_gouttes', taille: al(0.35, 0.6) * k * (1 + m.t * 0.25), angle: Math.random() * 6.28, opacite: 1 - m.t * 0.2, duree: 120, profondeur: Math.abs(m.ny) < 0.5 ? 0.14 : undefined }); } // trace peu épaisse au mur : elle ne déborde pas sur celui qui s'y adosse
    },
    trait(x0, y0, z0, x1, y1, z1, a) { traits?.ajoute(x0, y0, z0, x1, y1, z1, a); },
    /** o = { x, y, z, rayon, force } */
    explosion(o) {
      const r = Math.max(o.rayon || 5, 1), k = r / 6, h = W.hAt ? W.hAt(o.x, o.z, o.y + 1) : 0, y = Math.max(o.y ?? h, h + 0.35), p = { x: o.x, y, z: o.z, sol: h }, dist = loin(o.x, y, o.z), bas = y - h < 2.2 * k + 0.6, q = dist < 60 ? 1 : 0.6;
      // l'explosion est celle de LUMIÈRE, la même pour tout le jeu ; la mienne ne sert que si ma boule simulée est là, ou sans elle
      if (R.explosion && !P.recettes?.explosion_sim) { R.explosion({ x: o.x, y: o.y ?? h, z: o.z, rayon: r, force: o.force || 1 }); if (dist < 70) { plus(0.1, () => P.emet('papiers', { ...p, y: h + 0.4, n: 1.2, force: 2 })); } return; }
      // 1. éclair blanc très bref, puis lueur orange qui meurt
      R.eclair({ x: o.x, y: y + 0.8 * k, z: o.z, couleur: 0xfff0d8, rayon: 5 * r, intensite: 7 * k, duree: 0.07 }); R.eclair({ x: o.x, y: y + 1.6 * k, z: o.z, couleur: 0xff8a3c, rayon: 4.5 * r, intensite: 3.4 * k, duree: 1.0, vacille: 0.25 });
      // 2. boule de feu (planche simulée si elle est là), onde au ras du sol
      const sim = !!P.recettes?.explosion_sim, noire = P.recettes?.colonne_noire ? 'colonne_noire' : 'fumee_noire'; if (sim) P.emet('explosion_sim', { ...p, y: h, taille: k, n: 1 }); else { P.emet('boule_feu', { ...p, y: h + 0.9 * k, n: q, taille: k, force: k ** 0.5 }); plus(0.07, () => P.emet('boule_feu', { ...p, y: h + 1.9 * k, n: 0.45 * q, taille: 0.85 * k, force: 0.6 * k ** 0.5 })); } P.emet('souffle', { ...p, y: h + 0.25, n: q, taille: k, force: k });
      // 3. débris, étincelles, braises, morceaux enflammés qui laissent une traînée
      P.emet('etincelles', { ...p, y: h + 0.9 * k, n: 5 * q, force: 1.8, taille: 1.6 }); P.emet('braises', { ...p, y: h + k, n: 3 * q, force: 2.6, taille: 1.3 }); if (P.recettes?.brandon) P.emet('brandon', { ...p, y: h + 0.8 * k, n: q, force: Math.min(1.3, k ** 0.5) }); if (bas) { P.emet('eclats_beton', { ...p, y: h + 0.3, n: 3 * q, force: 2.7, taille: 2.2 }); P.emet('poussiere_beton', { ...p, y: h + 0.1, n: 3 * q, taille: 2.6 * k, force: 2.2 }); D.pose({ x: o.x, y: h, z: o.z, nx: 0, ny: 1, nz: 0, type: 'brulure', taille: 0.95 * r, angle: Math.random() * 6.28, duree: 300 }); }
      // 4. colonne de fumée noire qui monte, air chaud, papiers soulevés, poussière qui retombe
      for (const [t, dy, n, ta] of [[0.16, 1.5, 1.2, 1.05], [0.45, 1.3, 1, 0.9], [0.85, 1.1, 0.8, 0.8], [1.4, 0.9, 0.7, 0.7], [2.1, 0.8, 0.5, 0.6], [2.9, 0.7, 0.4, 0.55]]) plus(t, () => P.emet(noire, { ...p, y: h + dy * k, n: n * q, taille: ta * k }));
      if (dist < 70) { plus(0.1, () => P.emet('papiers', { ...p, y: h + 0.4, n: 1.2, force: 2 })); for (let i = 1; i <= 2; i++) plus(i * 0.35, () => P.emet('fumee', { ...p, y: h + 0.4, n: 1.2, taille: 1.4 * k, opacite: 0.3, force: 0.6 })); } R.chaleur({ ...p, rayon: 1.6 * k, force: 1.1, duree: 4 });
    },
    /** efface ce qui était prévu (changement de lieu, photo) */
    vide() { retards.length = 0; },
    maj(dt) { if (sangVu.size) sangVu.clear(); nImpact = Math.max(0, nImpact - 14 * dt * 6); tFrame += dt; for (let i = retards.length - 1; i >= 0; i--) { const q = retards[i]; if ((q.t -= dt) <= 0) { retards.splice(i, 1); q.f(); } } traits?.maj(dt); },
    dispose() { traits?.dispose(); retards.length = 0; },
  };
  void bus; return F;
}
const TMP = { t: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, matiere: '', quoi: '', objet: null };
