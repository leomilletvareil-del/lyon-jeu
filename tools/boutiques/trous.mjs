// Trous dans les rez-de-chaussée : chaque façade est projetée de face, puis à 50° à gauche et à droite ; toute case que rien ne couvre est un trou.
//   node tools/boutiques/trous.mjs 2_3[,2_4] [détail 2] [immeuble]        (sans image ; 0,1 s par immeuble)
import { charge, F, tuiles } from './essai.mjs';
const S = process.argv[2].split(','), det = +(process.argv[3] || 2), seul = process.argv[4], C = .03, bilan = [];
for (const s of S) {
  const L = await charge(s); let nf = 0, nt = 0, muets = 0;
  for (const b of L) {
    if (seul && b.id !== seul) continue; const im = tuiles.get(b.id), c = im.centre; let r; try { [r] = await F.immeuble({ id: b.id, det }); } catch (e) { console.log('faute', b.id, e.message); continue; }
    for (let k = 0; k < im.f.length; k++) {
      const f = im.f[k]; if (f.c !== 0 || !f.rd) continue; const [dx, dz] = f.d, nx = -dz, nz = dx, y0 = Math.max(f.s[0], f.s[1]) + .12, y1 = f.rd.y - .08, NX = Math.ceil(f.L / C), NY = Math.ceil((y1 - y0) / C); if (NY < 8 || NX < 8) continue; nf++; const noms = f.rd.lots.map((l) => `${l.t}${l.nom ? ' ' + l.nom : ''} ${l.u0.toFixed(1)}-${l.u1.toFixed(1)}`);
      let touche = 0; const res = [];
      for (const [tg, tv] of [[0, 0], [1.19, 0], [-1.19, 0], [0, .42], [.7, .3]]) { // de face, 50° à gauche et à droite, de haut (le regard du passant sur l'allège), de biais
        const G = new Uint8Array(NX * NY);
        for (const q of r ? [r.o, r.v] : []) { if (!q) continue; const P = q.P, I = q.I, n = P.length / 3, U = new Float32Array(n), Y = new Float32Array(n), W = new Float32Array(n); for (let i = 0; i < n; i++) { const x = P[i * 3] + c[0] - f.o[0], z = P[i * 3 + 2] + c[2] - f.o[1]; W[i] = x * nx + z * nz; U[i] = (x * dx + z * dz - W[i] * tg) / C; Y[i] = (P[i * 3 + 1] + c[1] - y0 - W[i] * tv) / C; }
          for (let t = 0; t < I.length; t += 3) { const a = I[t], e = I[t + 1], g = I[t + 2]; if (Math.max(W[a], W[e], W[g]) < -6 || Math.min(W[a], W[e], W[g]) > 1.2) continue; const ua = U[a], ub = U[e], uc = U[g], ya = Y[a], yb = Y[e], yc = Y[g]; const i0 = Math.max(0, Math.ceil(Math.min(ua, ub, uc) - .5)), i1 = Math.min(NX - 1, Math.floor(Math.max(ua, ub, uc) - .5)), j0 = Math.max(0, Math.ceil(Math.min(ya, yb, yc) - .5)), j1 = Math.min(NY - 1, Math.floor(Math.max(ya, yb, yc) - .5)); if (i1 < i0 || j1 < j0) continue; const A = (ub - ua) * (yc - ya) - (uc - ua) * (yb - ya); if (Math.abs(A) < 1e-9) continue; touche++;
            for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = i + .5, y = j + .5, p = ((ub - x) * (yc - y) - (uc - x) * (yb - y)) / A, h = ((uc - x) * (ya - y) - (ua - x) * (yc - y)) / A; if (p >= -1e-4 && h >= -1e-4 && 1 - p - h >= -1e-4) G[j * NX + i] = 1; } } }
        const m = tg ? Math.ceil(.9 / C) : 4; let vide = 0, u0 = 1e9, u1 = -1, v0 = 1e9, v1 = -1; const nh = tv ? Math.ceil(.6 / C) : 0; for (let j = 0; j < NY - nh; j++) for (let i = m; i < NX - m; i++) if (!G[j * NX + i]) { vide++; u0 = Math.min(u0, i); u1 = Math.max(u1, i); v0 = Math.min(v0, j); v1 = Math.max(v1, j); }
        const m2 = vide * C * C; if (m2 > .02) res.push(`${tv ? (tg ? 'de biais' : 'de haut') : tg ? (tg > 0 ? 'de gauche' : 'de droite') : 'de face'} ${m2.toFixed(2)} m² (u ${(u0 * C).toFixed(1)} à ${((u1 + 1) * C).toFixed(1)}, h ${(v0 * C + .12).toFixed(1)} à ${((v1 + 1) * C + .12).toFixed(1)})`);
      }
      if (!touche) muets++; if (res.length) { nt++; bilan.push([s, b.id, k]); if (nt <= 40 || seul) console.log(`${s} ${b.id}/${k} L ${f.L.toFixed(1)} ${im.st} ${f.r || ''} : ${touche ? res.join(' ; ') : 'RIEN DESSINÉ'} | ${noms.join(' | ').slice(0, 260)}`); }
    }
  }
  console.log(`${s} : ${nf} façades, ${nt} avec un trou, dont ${muets} sans aucun dessin`);
}
