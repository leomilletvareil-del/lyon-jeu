// Les essais d'activités : chacun joue vraiment, avec des commandes automatiques. Rendent un résumé ; { ko: … } = échec.
const auRoulant = (jeu) => { // suit l'itinéraire du jeu, s'arrête au but, appuie sur E quand une invite de mission le propose
  const P = new jeu.V.constructor.Pilote(jeu.V); P.lat = 4.6; let r0 = null, t = 0; return { P, conduit: (dt) => { const p = jeu.partie, c = p.cible; if (!c) return P.arrete(); const d = Math.hypot(c.x - jeu.J.x, c.z - jeu.J.z); if (p.route && (p.route !== r0 && ((t -= dt) <= 0 || !P.pts))) { r0 = p.route; t = 1.5; P.nouvelle(Array.from(p.route.pts)); } if (d < 7) return P.arrete(); return P.entree(dt, 12, p.optBut?.arret !== false || d < 40); } };
};
export const ESSAIS = {
  async petanque({ jeu, A, avance, bavard, opt }) {
    const P = A.get('petanque'), n = +opt('n', 1), S = []; for (let k = 0; k < n; k++) for (const cle of (opt('contre', 'truche,dede,notaire,yasmine,muet')).split(',')) {
      const av = jeu.save.money; if (!P.lance(cle)) return { ko: 'refus de lancer ' + cle }; let fini = null, menes = 0, t = 0; const off = jeu.bus.on('activite', (e) => { fini = e; }), C = A.cmd; let j0 = jeu.ui.journal.length;
      // pilote : attend la marque, avec une petite erreur humaine
      let n0 = 0, cible = 0; C.auto = { tient: false }; const e0 = A.ecran.jauge; A.ecran.jauge = (v, z) => { if (v === null) { C.auto.tient = n0++ % 8 > 3; return; } const m = (z[0] + z[1]) / 2 + cible; if (v >= m - 0.02) { C.auto.tient = false; cible = (Math.random() - 0.5) * 0.09; } };
      t = await avance(1500, () => { menes = P.partie?.menes || menes; return !!fini && !jeu.partie.m; }); A.ecran.jauge = e0; C.auto = null; off(); if (!fini) return { ko: `partie contre ${cle} jamais finie : ${P.partie?.mode} ${P.partie?.pts} ligne ${jeu.partie.m?.ligne}` };
      S.push(`${cle} ${fini.points.join('-')} en ${menes} mènes, ${Math.round(t)} s${fini.carreaux ? ', carreau' : ''}, ${jeu.save.money - av >= 0 ? '+' : ''}${jeu.save.money - av} €`); if (bavard) console.log(jeu.ui.journal.slice(j0).filter((l) => /sousTitre|note/.test(l)).slice(0, 30).join('\n'));
    } return S.join(' ; ');
  },
  async courses({ jeu, A, avance, bavard, opt }) {
    const M = A.get('courses'), S = [], cles = (opt('cle', '') || M.circuits.map((c) => c.cle).join(',')).split(','); jeu.partie.stats.chocs = 0;
    for (const cle of cles) {
      jeu.regleHeure(/velo/.test(cle) ? 14 : 23, 0); if (jeu.police.etoiles) jeu.loi.calme(); if (!M.lance(cle)) return { ko: 'refus ' + cle }; let fini = null, P = null, t = 0, dep = 0; const off = jeu.bus.on('activite', (e) => { fini = e; }), L = []; let tP = 0, imm = 0;
      t = await avance(+opt('max', 900), (dt) => {
        const C = M.course; if (!C?.T) return !!fini && !jeu.partie.m; if (C.t > 0 && !P) { P = new jeu.V.constructor.Pilote(jeu.V); const R = C.ligne({ i: 5, cote: ((C.C.parts || [0, 0.5])[0] + (C.C.parts || [0, 0.5])[1]) / 2 }); P.nouvelle(R); P.lat = C.C.lat * 1.05; jeu.pilote = (d) => P.entree(d, C.C.allure * +opt('allure', 1.04), false); dep = 1; }
        if (P && (tP -= dt) <= 0) { tP = 10; L.push(`${Math.round(C.t)} s : ${C.rang}e, porte ${C.porte}/${C.portes.length}, moi ${Math.round(C.s)}, eux ${C.l.map((q) => Math.round(q.s) + (q.fini ? '*' : '')).join(' ')}`); }
        for (const q of C.l) if (P && !q.fini && q.v.v < 0.5) imm += dt; return !!fini && !jeu.partie.m;
      }); jeu.pilote = null; off(); if (bavard || !fini) console.log(L.join('\n')); if (!fini) return { ko: `${cle} jamais finie : ${jeu.partie.m?.ligne || 'mission close'} ${jeu.ui.journal.filter((l) => /banniere/.test(l)).slice(-1)}` };
      S.push(`${cle} : ${fini.rang}e en ${fini.temps.toFixed(1)} s (${Math.round(imm)} s d’adversaires arrêtés)`); void dep;
    } return S.join(' ; ');
  },
  /** photographie chaque sujet fixe avec un bon et un mauvais réglage : la bonne doit être prise, la mauvaise refusée */
  async photo({ jeu, A, bavard }) {
    const M = A.get('photo'), THREE = jeu.THREE, S = []; let ko = null; const cam = jeu.camera; cam.aspect = 1.5; const prends = (x, y, z, vx, vy, vz, R) => { cam.position.set(x, y, z); cam.up.set(0, 1, 0); cam.lookAt(vx, vy, vz); cam.fov = (2 * Math.atan(12 / R.f) * 180) / Math.PI; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); const v = new THREE.Vector3(); return { x, y, z, projette: (a, b, c) => { v.set(a, b, c).project(cam); return { x: v.x, y: v.y, z: v.z }; } }; };
    for (const C of M.commandes) {
      const m = C.sujet.monument && jeu.W.carte.monuments.find((q) => q[0] === C.sujet.monument); if (!m || !C.ou) continue; const v = C.veut, h = C.sujet.h || m[4], x = C.ou[0], z = C.ou[1], y = jeu.W.h(x, z) + (v.contre_plongee ? 0.5 : 1.62), yb = jeu.W.solAt(m[2], m[3]), d = Math.hypot(m[2] - x, m[3] - z); if (v.heure) jeu.regleHeure((v.heure[0] + 1.5) % 24, 0); else jeu.regleHeure(v.ambiance ? 19.5 : 10, 0); if (v.ambiance) jeu.regleAmbiance(v.ambiance[0], 0);
      const taille = v.taille ? (v.taille[0] + Math.min(0.8, v.taille[1])) / 2 : 0.6, f = Math.max(v.focale?.[0] || 18, Math.min(v.focale?.[1] || 200, (taille * 24 * d) / h)), R = { f, n: 8, mp: 1e4, ev: 0, roulis: 0, format: v.format?.[0] || '3:2', rendu: v.rendu || 'couleur', haut: v.contre_plongee ? 0.5 : 1.62, site: 0.3 }; const tx = v.place === 'tiers' ? 1 / 3 : v.place === 'centre' ? 0 : 0.3, c0 = Math.atan2(m[2] - x, m[3] - z) + Math.atan(tx * 1.5 * (12 / f)), dy = v.place === 'haut' ? -0.3 : 0, py = yb + h / 2 - (dy ? (0.4 * 12 * d) / f : 0);
      const bon = M.juge(C, prends(x, y, z, x + Math.sin(c0) * d, py, z + Math.cos(c0) * d, R), R, jeu), nul = M.juge(C, prends(x, y, z, x + Math.sin(c0) * d, py, z + Math.cos(c0) * d, R), { ...R, n: 1.4, mp: 1.2, roulis: 7, ev: 1.9 }, jeu); if (bavard) console.log(C.cle.padEnd(12), `d ${Math.round(d)} f ${Math.round(f)} : ${bon.note} ${bon.defaut || ''} | raté ${nul.note} ${nul.defaut || ''} ;`, bon.points.map((p) => `${p[1]} ${Math.round(p[2])}/${p[3]}`).join(', ')); S.push(`${C.cle} ${bon.note}/${nul.note}`); if (nul.note >= 60 || (bon.note < 45 && !v.soleil)) ko = `${C.cle} : bonne ${bon.note}, ratée ${nul.note}`;
    } if (ko) return { ko, S: S.join(' ') }; return S.join(' ; ');
  },
  async zou({ jeu, A, avance, bavard, opt }) {
    const M = A.get('metiers'), S = []; jeu.instantane = true; const noms = opt('client', '') ? [opt('client')] : M.clients.slice(0, +opt('n', 3)).map((c) => c.nom); if (jeu.J.pied) { const p = jeu.partie.accroche(jeu.J.x, jeu.J.z); jeu.joueur.maVoiture(p); jeu.joueur.installe(); }
    for (const nom of noms) { let r = null, i = 0, tE = 0; const R = auRoulant(jeu), off = jeu.bus.on('activite', (e) => { r = e; }), j0 = jeu.ui.journal.length; jeu.ui.repond = () => 'non'; jeu.pilote = R.conduit; if (!M.zou(nom)) return { ko: 'refus' }; const C = M.clients.find((c) => c.nom === nom);
      const t = await avance(+opt('max', 620), (dt) => { tE -= dt; const v = jeu.invites.courante; if (C.parle && tE <= 0 && v && /^Répondre/.test(v.texte)) { tE = 2; i++; jeu.invites.agit(); } return !!r && !jeu.partie.m; }); jeu.pilote = null; off(); jeu.ui.repond = null; const l = jeu.ui.journal.slice(j0); if (bavard || !r) console.log(l.filter((x) => /sousTitre|prime|banniere|message/.test(x)).slice(-24).join('\n')); if (!r) return { ko: `${nom} : pas fini, ligne ${jeu.partie.m?.ligne}, ${l.slice(-1)}` }; S.push(`${nom} ${r.etoiles} étoiles en ${Math.round(t)} s, ${i} réponses`); }
    return S.join(' ; ');
  },
  async colis({ jeu, A, avance, bavard, opt }) {
    const M = A.get('metiers'); jeu.instantane = true; let r = null, tE = 0; const R = auRoulant(jeu), off = jeu.bus.on('activite', (e) => { r = e; }), j0 = jeu.ui.journal.length; if (jeu.J.pied) { const p = jeu.partie.accroche(jeu.J.x, jeu.J.z); jeu.joueur.maVoiture(p); jeu.joueur.installe(); } jeu.pilote = R.conduit; M.colis(4); let pied = 0;
    const t = await avance(+opt('max', 620), (dt) => { const c = jeu.partie.cible, J = jeu.J; tE -= dt; if (c) { const d = Math.hypot(c.x - J.x, c.z - J.z); if (!J.pied && d < 22 && J.v < 1 && tE <= 0) { tE = 1; jeu.joueur.sort(); } if (J.pied) { pied += dt; if (pied > 0.8) { jeu.joueur.tp(c.x, c.z, 0, { pied: true }); if (jeu.invites.courante && /^Livrer/.test(jeu.invites.courante.texte)) { jeu.invites.agit(); pied = 0; const p = jeu.partie.accroche(J.x, J.z); jeu.joueur.maVoiture(p); jeu.joueur.installe(); } } } } return !!r && !jeu.partie.m; }); void 0; if (!r && !jeu.pilote) jeu.pilote = null; off(); const l = jeu.ui.journal.slice(j0); if (bavard || !r) console.log(l.filter((x) => /sousTitre|prime|banniere|message|toast/.test(x)).slice(-16).join('\n')); jeu.pilote = null; return r ? `livré en ${Math.round(t)} s, avance ${Math.round(r.avance)} s, casse ${r.casse}` : { ko: `pas fini : ${jeu.partie.m?.ligne} ${jeu.partie.m?.extra}` };
  },
};
