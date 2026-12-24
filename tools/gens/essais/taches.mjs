// Allure des taches de sang sur les vêtements (même formule que le shader) : trois personnes, buste, bras, dos.
import { studio } from '../studio.mjs'; const S = await studio({ L: 420, Ht: 420 });
for (const [av, m] of [['male-adult-10', false], ['business-male-02', true], ['female-adult-09', false]]) { const f = S.F.cree({ avatar: av, habits: { manteau: m, couleurs: m ? { manteau: 0xb3a084 } : {} } }); f.etat.joue('attente', { t: 0.5 }); S.poses(); const os = (b) => { const P = S.F.poses, o = f.ligne * 57 * 12 + b * 12, q = f.sq.rp, X = q[b * 3], Y = q[b * 3 + 1], Z = q[b * 3 + 2]; return [P[o] * X + P[o + 1] * Y + P[o + 2] * Z + P[o + 3], P[o + 4] * X + P[o + 5] * Y + P[o + 6] * Z + P[o + 7], P[o + 8] * X + P[o + 9] * Y + P[o + 10] * Z + P[o + 11]]; };
  const a = os(3), b = os(7); S.F.tache(f, 3, a[0] + 0.07, a[1] - 0.05, a[2] + 0.12, 0.056); S.F.tache(f, 7, b[0] + 0.03, b[1] - 0.12, b[2] + 0.02, 0.052);
  await S.case({ cam: { de: [0.55, 1.42, 1.25], vers: [0.04, 1.24, 0], fov: 34 }, texte: av }); await S.case({ cam: { de: [1.3, 1.4, 0.5], vers: [0.1, 1.22, 0], fov: 34 }, texte: 'bras' }); S.F.retire(f); }
await S.planche('taches', 3);
