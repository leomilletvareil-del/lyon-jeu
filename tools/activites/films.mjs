// Les films : chacun lance une activité avec un pilote et prend des vues à intervalle régulier.
const jauge = (A) => { const C = A.cmd; let n = 0; C.auto = { tient: false }; A.ecran.jauge = (v, z) => { if (v === null) { C.auto.tient = n++ % 8 > 3; return; } if (v >= (z[0] + z[1]) / 2 - 0.02) C.auto.tient = false; }; };
export const FILMS = {
  async petanque({ jeu, A, THREE, pas, im, opt, PAS, N, DE }) {
    const P = A.get('petanque'), mode = opt('mode', ''); jauge(A); P.lance(opt('contre', 'truche'), { mise: 0 }); await pas(DE); let n = 0, k = 0, prend = false; const vues = [], boules = () => (P.partie?.boules || []).concat(P.partie?.jack || []).filter((b) => b?.o?.visible).map((b) => { const q = b.o.getWorldPosition(new THREE.Vector3()), r = b.r || 0.037; return { x: q.x, y: q.y, z: q.z, cap: 0, l: r * 2, h: r * 2, p: r * 2, coul: r < 0.03 ? [0.95, 0.6, 0.1] : b.eq ? [0.35, 0.37, 0.45] : [0.85, 0.86, 0.9] }; });
    await pas(300, () => { const Q = P.partie; if (!Q || (mode && Q.mode !== mode)) return false; if ((k += 1 / 30) < PAS) return false; k = 0; vues.push([Q.mode, Q.pts?.join?.('-') ?? '']); prend = true; return ++n >= N; }, async () => { if (prend) { prend = false; const v = vues[vues.length - 1]; await im(v.join(' '), boules()); } });
  },
  async sport({ jeu, A, THREE, pas, im, opt, PAS, N }) {
    const X = A.get('sport'), I = jeu.interieurs; await I?.entre?.('salle_sport', { fondu: false }); await pas(0.5); const P = { tapis: 'tapis_1', barre: 'barre', sac: 'sac_de_frappe' }; for (const q of (opt('quoi', 'tapis,barre,sac')).split(',')) { A.cmd.auto = { tient: false }; if (!X.commence(q, P[q])) { console.log(q, 'refusé'); continue; } let n = 0, k = 0, prend = false; const barre = () => { const g = jeu.scene.children.filter((o) => o.isGroup && o.children.length === 7).pop(); if (!g || q !== 'barre') return []; return [{ x: g.position.x, y: g.position.y, z: g.position.z, cap: g.rotation.y, l: 1.9, h: 0.03, p: 0.03, coul: [0.8, 0.82, 0.86] }, ...[-1, 1].map((s) => ({ x: g.position.x + Math.cos(g.rotation.y) * 0.76 * s, y: g.position.y, z: g.position.z - Math.sin(g.rotation.y) * 0.76 * s, cap: g.rotation.y, l: 0.05, h: 0.4, p: 0.4, coul: [0.1, 0.1, 0.12] }))]; };
      await pas(60, () => { if (!X.en) return true; if ((k += 1 / 30) < PAS) return false; k = 0; prend = true; return ++n > N / 3; }, async () => { if (prend) { prend = false; await im(q, barre()); } }); X.finit(null); X.S.jour = {}; await pas(0.3); void THREE; }
  },
  async style({ jeu, A, pas, im }) {
    const Y = A.get('style'), U = jeu.ui; let B = null; jeu.ui = new Proxy(U, { get: (o, k) => (k === 'boutique' ? (q) => { B = q; return { maj() {}, ferme() { q.fini?.(); } }; } : typeof o[k] === 'function' ? o[k].bind(o) : o[k]) }); for (const cle of ['fripes', 'bitume', 'valcourt']) { await jeu.interieurs?.entre?.(cle, { fondu: false }); await pas(0.4); Y.magasin(cle); for (const a of B.articles) { B.apercu(a.cle); await pas(0.7); await im(a.nom); } B.fini(); await pas(0.2); }
    await jeu.interieurs?.entre?.('barbier', { fondu: false }); await pas(0.4); Y.coiffeur('barbier'); await pas(0.5); await im('coiffeur'); B.fini(); jeu.ui = U;
  },
};
