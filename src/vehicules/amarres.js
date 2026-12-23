// Bateaux à quai et engins posés dans la ville au démarrage. x, z : endroit voulu ; un bateau se range de lui-même contre la rive la plus proche.
export const AMARRES = [
  { modele: 'zodiac', x: -40, z: -505, couleur: '#5b5f64' }, { modele: 'barque', x: -58, z: -770, couleur: '#2f5d3a' }, { modele: 'barque', x: -60, z: -778, couleur: '#8c2f28' }, { modele: 'vedette', x: -250, z: -560, couleur: '#1f3557' }, { modele: 'aviron', x: -330, z: -80, couleur: '#a3171c' }, { modele: 'zodiac', x: -420, z: 330, couleur: '#a3171c' }, { modele: 'vedette', x: 560, z: -300, couleur: '#6b2a1c' }, { modele: 'barque', x: 575, z: 200, couleur: '#38618f' }, { modele: 'zodiac', x: 540, z: 420, couleur: '#0f1012' },
  { modele: 'peniche', x: -560, z: 560, couleur: '#1d3b2c' }, { modele: 'peniche', x: -548, z: 505, couleur: '#1f2f4a' }, { modele: 'peniche_fete', x: 590, z: -120, couleur: '#101114' },
];
/** place contre la rive la plus proche de (x, z) : { x, z, cap } ou null. larg, long : coque */
export function amarre(W, x, z, larg, long, prises = []) {
  const eau = (a, b) => W.surEau(a, b); let px = null, pz = 0; for (let r = 0; r <= 90 && px === null; r += 2) for (let k = 0; k < 24; k++) { const a = (k / 24) * 6.2832, u = x + Math.cos(a) * r, v = z + Math.sin(a) * r; if (eau(u, v)) { px = u; pz = v; break; } } if (px === null) return null;
  const bord = (u, v) => { let m = 1e9, nx = 0, nz = 0; for (let k = 0; k < 32; k++) { const a = (k / 32) * 6.2832, c = Math.cos(a), s = Math.sin(a); for (let r = .5; r < Math.min(m, 40); r += .5) if (!eau(u + c * r, v + s * r)) { m = r; nx = c; nz = s; break; } } return { d: m, nx, nz }; };
  for (let essai = 0; essai < 9; essai++) {
    let u = px, v = pz, b = null; for (let i = 0; i < 8; i++) { b = bord(u, v); if (b.d > 1e8) return null; const e = b.d - (larg / 2 + .55); u += b.nx * e * .7; v += b.nz * e * .7; if (Math.abs(e) < .15) break; } const cap = Math.atan2(-b.nz, b.nx), s = Math.sin(cap), c = Math.cos(cap), libre = [-1, -.5, 0, .5, 1].every((k) => eau(u + s * long * .5 * k, v + c * long * .5 * k)) && prises.every((q) => Math.hypot(q.x - u, q.z - v) > (q.long + long) * .5 + 1);
    if (libre) return { x: u, z: v, cap }; const g = (essai % 2 ? -1 : 1) * Math.ceil((essai + 1) / 2) * (long * .6 + 3); px = u - b.nz * g - b.nx * 2; pz = v + b.nx * g - b.nz * 2; if (!eau(px, pz)) { px = u; pz = v; }
  } return null;
}
