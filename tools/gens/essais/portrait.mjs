// Portraits de près : tools/gens/essai.sh portrait id,id [planche]
import { studio } from '../studio.mjs';
const S = await studio({ L: 420, Ht: 440 }), L = (process.argv[2] || 'female-adult-13,business-male-07').split(','); let n = 0;
for (const id of L) { const f = S.F.cree({ avatar: id, habits: {} }); if (!f) { console.log('absent', id); continue; } f.etat.joue('souffle', { t: 0.4 }); f.x = 0; f.z = n * 6; n++; S.poses(); const h = 1.64 * f.ech * (f.sq.nom === 'f' ? 0.955 : 1); for (const [x, z] of [[0.18, 0.95], [0.95, 0.15]]) await S.case({ cam: { de: [x, h + 0.02, f.z + z], vers: [0, h - 0.03, f.z], fov: 26 }, texte: id }); await S.case({ cam: { de: [1.6, 1.3, f.z + 2.6], vers: [0, 0.9, f.z], fov: 38 }, texte: id }); S.F.retire(f); }
await S.planche(process.argv[3] || 'portrait', 6);
