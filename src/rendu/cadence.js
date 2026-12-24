// Cadence : mesure le temps passé par la carte graphique, étape par étape, et tient l'image fluide sans à-coups.
//   R.cadence.etat()  -> { gpu, duree, limite, echelle, palier, passes }   (millisecondes)      R.cadence.detail = true : mesure aussi chaque étape, une par image
// On ne baisse la définition que si c'est bien la carte graphique qui peine : quand le processeur est en retard, une image plus floue n'arrangerait rien.
// Sans l'extension de mesure (Safari), on se rabat sur la durée des images.
export function creerCadence(R, regleEchelle) {
  const gl = R.renderer.getContext?.(), ext = gl?.getExtension?.('EXT_disjoint_timer_query_webgl2') || null, mesurable = !!(ext && ext.TIME_ELAPSED_EXT && gl.createQuery);
  const libres = [], vol = [], noms = [], duree = new Float32Array(45); let ouvert = null, image = 0, tour = 0, vise = null, i = 0, attente = 2, lourd = 0, leger = 0, plafond = R.echelle, depuis = 0, sature = 0, joue = 0;
  const demarre = (nom) => { if (vol.length > 10) return; const q = libres.pop() || gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); ouvert = { q, nom }; };
  const arrete = () => { if (ouvert) { gl.endQuery(ext.TIME_ELAPSED_EXT); vol.push(ouvert); ouvert = null; } };
  // les réponses arrivent deux ou trois images plus tard ; on ne les attend jamais. Une mesure sur huit images seulement, et jamais getParameter (GPU_DISJOINT) : cette question arrête le jeu jusqu'à ce que la carte ait tout fini (580 ms vus sur un Mac) ; une mesure faussée est écartée par la médiane
  const der = [], med = () => { const l = der.slice().sort((a, b) => a - b); return l[l.length >> 1]; };
  const releve = () => {
    while (vol.length && gl.getQueryParameter(vol[0].q, gl.QUERY_RESULT_AVAILABLE)) { const v = vol.shift(), ms = gl.getQueryParameter(v.q, gl.QUERY_RESULT) / 1e6; libres.push(v.q); if (!(ms >= 0 && ms < 500)) continue; if (v.nom === 'image') { der.push(ms); if (der.length > 5) der.shift(); C.gpu = C.gpu ? C.gpu + (med() - C.gpu) * .3 : ms; } else C.passes[v.nom] = C.passes[v.nom] ? C.passes[v.nom] + (ms - C.passes[v.nom]) * .25 : ms; } };
  const C = {
    mesurable, detail: false, gpu: 0, duree: 0, passes: {}, /** durée visée d'une image (s) */ cible: 1 / 60, limite: '', /** 0 tout ; 1 et 2 : ce qui se voit le moins est allégé */ palier: 0, palierMax: 2,
    debut() { if (!mesurable) return; arrete(); image++; if (!C.detail && image & 7) return; vise = C.detail && noms.length && image & 1 ? noms[tour++ % noms.length] : null; if (!vise) demarre('image'); },
    /** une étape de l'image commence */ marque(nom) { if (!mesurable || !C.detail) return; if (!noms.includes(nom)) noms.push(nom); if (vise) { arrete(); if (nom === vise) demarre(nom); } },
    fin() { if (!mesurable) return; arrete(); releve(); },
    etat: () => ({ gpu: +C.gpu.toFixed(2), duree: +(C.duree * 1000).toFixed(2), limite: C.limite, echelle: R.echelle, palier: C.palier, passes: Object.fromEntries(Object.entries(C.passes).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +v.toFixed(2)])) }),
    texte: () => `${C.gpu ? `carte ${C.gpu.toFixed(1)} ms, ` : ''}image ${(C.duree * 1000).toFixed(1)} ms, définition ${Math.round(R.echelle * 100)} %${C.palier ? `, allégé ${C.palier}` : ''}${C.limite ? `, ${C.limite}` : ''}${C.detail ? ' | ' + Object.entries(C.etat().passes).map(([k, v]) => `${k} ${v}`).join(' ') : ''}`,
    /** le niveau qui conviendrait à cette machine, après une vingtaine de secondes de jeu : 'ultra' | 'haute' | 'moyenne' | 'legere', ou null tant qu'on ne sait pas. À appliquer au démarrage suivant (changer de niveau demande de recharger). */
    conseil() { if (joue < 20) return null; const N = ['legere', 'moyenne', 'haute', 'ultra'], n = R.ultra ? 3 : N.indexOf(R.niveau), g = C.gpu / 1000 / C.cible; if (C.limite === 'carte graphique' && C.palier >= C.palierMax && R.echelle <= R.echelleMin + .02) return N[Math.max(0, n - 1)]; if (mesurable && C.gpu > 0 && C.palier === 0 && R.echelle >= R.echelleMax - .01 && g < (n === 2 ? .45 : .32)) return N[Math.min(3, n + 1)]; return N[n]; },
    /** juste avant la partie : dessine quelques images attendues jusqu'au bout et choisit tout de suite la bonne définition, au lieu de descendre marche après marche pendant dix secondes */
    etalonne(dessine) { if (!R.dynamique) return 0; const px = new Uint8Array(4), une = () => { dessine(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; for (let k = 0; k < 4; k++) une(); const t = performance.now(); for (let k = 0; k < 6; k++) une(); const ms = (performance.now() - t) / 6, g = ms / 1000 / C.cible; const e = Math.max(R.echelleMin, Math.min(R.echelleMax, R.echelle * Math.sqrt(.94 / g))); if (g > 1 || e > R.echelle + .02) { plafond = R.echelleMax; regleEchelle(e); } attente = 3; C.depart = { ms: +ms.toFixed(1), echelle: R.echelle }; return ms; },
    /** une fois par image, avec sa durée réelle */
    regle(dt) {
      if (dt <= 0 || dt > .25) return; duree[i++ % 45] = dt; attente -= dt; depuis += dt; joue += dt; if (i % 15) return; const l = Array.from(duree.subarray(0, Math.min(i, 45))).sort((a, b) => a - b); C.duree = l[l.length >> 1]; const lent = l[Math.floor(l.length * .8)];
      const T = C.cible, g = mesurable && C.gpu > 0 ? C.gpu / 1000 / (T * .90) : C.duree > T * 1.12 ? C.duree / T : C.duree < T * 1.03 && lent < T * 1.3 ? .7 : .9; C.limite = g > 1 ? 'carte graphique' : C.duree > T * 1.15 ? 'processeur' : '';
      if (!R.dynamique || attente > 0 || document.hidden) return; const e = R.echelle, mini = R.echelleMin - (C.palier > 1 ? .08 : 0);
      if (g > 1) { leger = 0; if (++lourd < 2) return; lourd = 0; if (e > mini + .01) { plafond = e; depuis = 0; regleEchelle(Math.max(mini, Math.min(e - .03, e * Math.max(.78, Math.sqrt(.94 / g))))); attente = 1; } else if (++sature > 3 && C.palier < C.palierMax) { sature = 0; C.palier++; R.allege?.(C.palier); attente = 3; } return; }
      lourd = 0; sature = 0; if (g > .80) { leger = 0; return; } // de la marge : on remonte prudemment, sans osciller autour de la limite
      if (++leger < (e + .05 >= plafond && depuis < 40 ? 60 : 8)) return; leger = 0; if (C.palier > 0 && e > .8 * R.echelleMax) { C.palier--; R.allege?.(C.palier); attente = 6; } else if (e < R.echelleMax) { regleEchelle(Math.min(R.echelleMax, e + Math.min(.08, e * (Math.sqrt(.9 / Math.max(g, .3)) - 1)))); attente = 2; }
    },
  };
  return C;
}
