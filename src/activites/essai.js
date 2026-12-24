// Scènes d'essai dans le vrai jeu, pour les photos : jamais chargé pendant une partie.
//   lab/jeu.js : __VUES.x = [x, z, vx, vz, true, 'apresmidi', null, { essai: ['activites', 'petanque', { contre: 'truche', phase: 'vise' }] }]
const dors = (ms = 0) => new Promise((r) => setTimeout(r, ms));
export async function essai(jeu, A, nom, o = {}) {
  const C = A.cmd, pas = async (s, f) => { for (let t = 0; t < s; t += 1 / 30) { jeu.pas(1 / 30); if (f?.() === true) return true; if (Math.random() < 0.1) await dors(); } return false; };
  if (nom === 'petanque') {
    const P = A.get('petanque'), cle = o.contre || 'truche', phase = o.phase || 'vise', M = { vise: 'vise', pres: 'pres', lui: 'lui', roule: 'suit', dessus: 'dessus', accueil: 'accueil', tir: 'tir' }; jeu.regleHeure?.(o.heure ?? (cle === 'muet' ? 23 : 16), 0); P.lance(cle, { mise: 0 }); let n = 0; C.auto = { tient: false }; A.ecran.jauge = (v, z) => { if (v === null) { C.auto.tient = n++ % 8 > 3; return; } if (v >= (z[0] + z[1]) / 2 - 0.02) C.auto.tient = false; }; let passe = 0;
    await pas(400, () => { const Q = P.partie; if (!Q) return false; const assez = Q.boules.length >= (o.boules ?? 3) || phase === 'accueil'; if (Q.mode === M[phase] && assez) passe += 1 / 30; else passe = 0; return passe > (o.t ?? 0.9); }); C.auto = { tient: false }; if (jeu.force) await jeu.force(jeu.J); if (phase === 'vise') { C.auto = { tient: true }; await pas(0.5); } return {};
  }
  return {};
}
