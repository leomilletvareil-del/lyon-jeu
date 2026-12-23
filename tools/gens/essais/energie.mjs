// Recherche de la source d'énergie du corps inerte : on désactive une contrainte à la fois.
import { studio } from '../studio.mjs'; import { creer } from '../../../src/gens/systeme.js'; import { Inerte } from '../../../src/gens/inerte.js';
const S = await studio(), sys = await creer(S.jeu), A = S.jeu.acteurs; S.camera([4, 1.4, 4], [0, 1, 0]);
const B = Inerte.prototype.butees, SO = Inerte.prototype.sol; const cas = { tout: {}, 'sans butees': { b: 1 } };
for (const [nom, c] of Object.entries(cas)) {
  Inerte.prototype.butees = c.b ? () => {} : B; let g = 5; const r = () => (g = (g * 16807) % 2147483647) / 2147483647; const E = [], P = {}; let lent = 0;
  for (let k = 0; k < 60; k++) { const a = A.cree({ avatar: k % 2 ? 'male-adult-07' : 'female-adult-05', x: 0, z: 0, cap: r() * 6, vie: 10 }); for (let i = 0; i < 3; i++) { sys.maj(1 / 30); S.pas(1 / 30); } a.vx = (r() - 0.5) * 8; a.vz = (r() - 0.5) * 8; const an = r() * 6.28; S.jeu.entites.frappe(a.entite, { type: 'balle', degats: 50, partie: 'torse', x: 0, y: 0.3 + r() * 1.4, z: 0, dx: Math.sin(an), dy: 0, dz: Math.cos(an), force: 1 + r() * 8 }); sys.maj(1 / 60); const I = a.inerte; let t = 0; while (!I.endormi && t < 8) { I.maj(1 / 60); t += 1 / 60; const n = Math.round(t * 60); if (n % 60 === 0) { let m = 0, q = 0; for (let i = 0; i < 18; i++) { const v = Math.hypot(I.V[i * 3], I.V[i * 3 + 1], I.V[i * 3 + 2]); if (v > m) { m = v; q = i; } } (E[n / 60] ||= []).push(m); if (t > 3.9 && t < 4.1) P[q] = (P[q] || 0) + 1; } } if (t >= 7) lent++; a.retire(); }
  console.log(nom, 'lents', lent, '/60 ; vitesse max médiane par seconde', E.slice(1).map((l) => l.sort((a, b) => a - b)[l.length >> 1].toFixed(3) + '(' + l.length + ')').join(' '), 'point le plus agité à 4 s', JSON.stringify(P));
}
