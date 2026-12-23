// Déplacement à pied : murs, poteaux, véhicules, parapets, marches. Sans affichage (utilisable sous Node).
import { borne } from './outils.js';

/** fabrique la fonction de collision d'un marcheur ; vehicules(x, z, r) renvoie les véhicules proches */
export function collisionPieton(W, vehicules = () => []) {
  const pousse = (p, S, id, r) => {
    const ax = S[id * 4], az = S[id * 4 + 1], ex = S[id * 4 + 2] - ax, ez = S[id * 4 + 3] - az, t = borne(((p.x - ax) * ex + (p.z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1);
    const nx = p.x - ax - ex * t, nz = p.z - az - ez * t, d = Math.hypot(nx, nz); if (d < r && d > 1e-5) { p.x += (nx / d) * (r - d); p.z += (nz / d) * (r - d); p.mur = true; }
  };
  return {
    h: (x, z, y) => W.h(x, z, y),
    /** déplace p {x, y, z} de (dx, dz) ; r = rayon du corps */
    bouge(p, dx, dz, r = 0.32) {
      p.mur = false; const L = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(L / 0.2)), S = W.salle;
      for (let k = 0; k < n; k++) {
        const ox = p.x, oz = p.z, ici = S && S.dans(ox, oz, p.y), M = ici ? S.murs : W.murs; p.x += dx / n; p.z += dz / n;      // dans une pièce : ses murs à elle, sans les poteaux de la rue
        for (let i = 0; i < 2; i++) M.autour(p.x, p.z, r, (id) => pousse(p, M.s, id, r));
        if (!ici) W.obstacles.autour(p.x, p.z, r + 0.5, (id) => { const q = W.poteaux[W.obstacles.meta[id]]; if (q && !q.tombe) pousse(p, W.obstacles.s, id, r + q.r); });
        for (const v of vehicules(p.x, p.z, 8)) {
          if (Math.abs((v.y || 0) - p.y) > 2.2 || (ici && !S.dans(v.x, v.z, v.y))) continue; const f0 = Math.sin(v.cap), f1 = Math.cos(v.cap), ax = p.x - v.x, az = p.z - v.z, u = ax * f0 + az * f1, w = ax * f1 - az * f0, hu = v.L / 2 + r, hw = v.l / 2 + r; if (Math.abs(u) >= hu || Math.abs(w) >= hw) continue;
          const eu = hu - Math.abs(u), ew = hw - Math.abs(w); if (eu < ew) { const s = Math.sign(u) || 1; p.x += f0 * eu * s; p.z += f1 * eu * s; } else { const s = Math.sign(w) || 1; p.x += f1 * ew * s; p.z -= f0 * ew * s; } p.mur = true;
        }
        const h = W.h(p.x, p.z, p.y), dh = h - p.y, pas = Math.hypot(p.x - ox, p.z - oz);
        if ((dh > 0.42 && dh > pas * 1.6) || (dh < -0.9 && -dh > pas * 2) || (!ici && ((W.surEau(p.x, p.z) && h < W.YEAU + 0.4) || !W.dedans(p.x, p.z, 2)))) {       // trop haut, trop bas, eau : on glisse le long
          const e = 0.4, gx = W.h(p.x + e, p.z, p.y) - W.h(p.x - e, p.z, p.y), gz = W.h(p.x, p.z + e, p.y) - W.h(p.x, p.z - e, p.y), g = Math.hypot(gx, gz) || 1, mx = p.x - ox, mz = p.z - oz, q = (mx * gx + mz * gz) / (g * g); const nx = ox + mx - gx * q, nz = oz + mz - gz * q; const h2 = W.h(nx, nz, p.y);
          if (Math.abs(h2 - p.y) < 0.4 && (ici || (!W.surEau(nx, nz) && W.dedans(nx, nz, 2)))) { p.x = nx; p.z = nz; } else { p.x = ox; p.z = oz; } p.mur = true;
        }
        p.y += borne(W.h(p.x, p.z, p.y) - p.y, -0.5, 0.35);
      }
      return p;
    },
    /** distance libre pour la caméra, de 0 à 1 */
    vue: (x0, z0, x1, z1) => { const S = W.salle; if (!S || !S.dans(x0, z0)) return W.murs.rayon(x0, z0, x1, z1); let t = S.murs.rayon(x0, z0, x1, z1); for (let i = 1; i <= 10; i++) if (i / 10 <= t + 0.1 && !S.dans(x0 + ((x1 - x0) * i) / 10, z0 + ((z1 - z0) * i) / 10)) { t = Math.min(t, (i - 1) / 10); break; } return t; }, /* le regard ne sort pas d'une pièce par sa porte */
  };
}
