// Saut en parachute : chute libre à plat ventre, ouverture, vol piloté, arrondi, pose en courant ou en roulade. Le corps et le vol sont ici ; la voile se dessine ailleurs, d'après `actions.voile`.
//   r.actions.parachute({ vx, vz, vy, ouvre, auto, fini, vent })   ouvre : secondes avant l'ouverture d'office (sinon touche « saut ») ; auto : hauteur au-dessus du sol où elle s'ouvre toute seule (60 m)
//   actions.voile = { x, y, z, cap, tangage, roulis, ouverture 0..1, frein 0..1, corde } à chaque image ; null au sol. (x, y, z) : milieu des épaules, où s'accrochent les suspentes ; corde : longueur jusqu'à la voile (6,2 m)
//   commandes : gauche, droite = virage ; avancer = plonge et accélère ; reculer = freine (à tirer juste avant le sol) ; saut = ouvre, puis (reculer + saut) largue la voile
import { ecart, borne, lisse } from './corps.js';
const G = 9.81, LIBRE = 53, doux = (d, dt) => 1 - Math.exp((-0.6931 / d) * dt);
export function parachute(A, { vx = null, vz = null, vy = 1.2, ouvre = null, auto = 60, fini = null, vent = null } = {}) {
  const c = A.c, D = A.D, W = D.W; let phase = 'libre', X = vx ?? c.vx, Z = vz ?? c.vz, Y = vy, t = 0, tO = 0, tang = 0.25, roul = 0, frein = 0, o = 0, vr = 0, av0 = true, choc = 0, pend = 0, pendV = 0; if (Math.hypot(X, Z) < 1.5) { X = Math.sin(c.cap) * 2.4; Z = Math.cos(c.cap) * 2.4; } A.coupe(); c.auSol = false; A.saut = null; c.capture('en_air', { demi: 0.16, vol: true }); c.reculCam = 0; if (c.prise) c.prend?.(null);
  const V = (A.voile = { x: c.x, y: c.y + 1.4, z: c.z, cap: c.cap, tangage: 0, roulis: 0, ouverture: 0, frein: 0, corde: 6.2 });
  // bras : écartés en chute libre, mains aux commandes sous la voile. Repère de la personne : x à gauche, y en haut, z devant
  const bras = (md, mg, Q, P) => { const a = lisse(borne(t / 0.5, 0, 1)), k = lisse(o), s = Math.sin(c.incl ? c.incl[0] : 0), q = Math.cos(c.incl ? c.incl[0] : 0); for (const [m, e, i] of [[mg, 1, 7], [md, -1, 15]]) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], tire = borne(frein + e * vr * 0.55, 0, 1), up = 0.20 * (1 - k) + (0.44 - 0.46 * tire) * k, la = 0.42 * (1 - k) + 0.13 * k, de = -0.05 * (1 - k) + (0.14 + 0.05 * tire) * k; m.poids = a; m.cible[0] = x + e * la; m.cible[1] = y + up * q - de * s; m.cible[2] = z + up * s + de * q; m.main = null; m.pole = [e * 0.9, -0.3 - 0.4 * k, -0.35]; } void Q; };
  c.brasForce = A.mains = bras; const rend = (r) => { A.voile = null; c.reculCam = 0; c.incl = null; c.plis = null; c.brasForce = null; fini?.(r); };
  return A.lance('parachute', (dt, e) => {
    if (A.quandFini !== quand) A.quandFini = quand; t += dt; const av = e.avance || 0, co = e.cote || 0, sol = D.appui(c.x, c.z, c.y + 0.3, 0.25), H = c.y - sol, tape = !!e.saut && !av0; av0 = !!e.saut; const w = vent ? vent(c.x, c.y, c.z) : null;
    if (phase === 'libre') {
      const a = c.camCap ?? c.cap; c.cap += ecart(a, c.cap) * doux(0.5, dt); Y = Math.max(-LIBRE, Y - G * (1 - (Y * Y) / (LIBRE * LIBRE) * (Y < 0 ? 1 : -1)) * dt); const s = Math.sin(c.cap), k = Math.cos(c.cap), but = 13 * Math.min(1, -Y / 25), q = doux(0.7, dt); X += ((s * av - k * co) * but - X) * q; Z += ((k * av + s * co) * but - Z) * q; tang += (1.32 + av * 0.18 - tang) * doux(0.35, dt); roul += (co * 0.35 - roul) * doux(0.25, dt); c.reculCam = 1.4 * lisse(t / 2);
      if (tape || (ouvre !== null && t > ouvre) || (H < Math.max(auto, -Y * 1.8) && Y < -9)) { phase = 'ouvre'; tO = 0; pend = 0.9; pendV = 0; A.ouvreVoile?.(); }
    }
    if (phase !== 'libre') { // sous la voile
      tO += dt; const g0 = o; o = borne(tO / 1.25, 0, 1); if (g0 < 0.35 && o >= 0.35) { choc = 1; c.secoue?.(0, 0, 1.2); c.e.joue('souffle', { fondu: 0.7 }); } const k1 = lisse(o); frein += ((H < 1.2 ? Math.max(0.35, -av) : Math.max(0, -av)) - frein) * doux(0.16, dt); vr += (co - vr) * doux(0.28, dt); c.cap -= vr * (0.95 - 0.25 * frein) * k1 * dt;
      const plonge = Math.max(0, av), v = 8.2 + 3.6 * plonge - 4.6 * frein, chute = 4.3 + 2.6 * plonge - 2.5 * frein + Math.abs(vr) * 1.5, s = Math.sin(c.cap), k = Math.cos(c.cap), q = doux(0.75 - 0.35 * k1, dt); X += (s * v * k1 + X * (1 - k1) - X) * q; Z += (k * v * k1 + Z * (1 - k1) - Z) * q; Y += (-(chute * k1 + (1 - k1) * Math.max(chute, -Y)) - Y) * doux(0.30 - 0.12 * k1, dt);
      pendV += (-pend * 7.5 - pendV * 1.5) * dt; pend += pendV * dt; tang += ((0.04 + pend * 0.55 * (1 - 0.6 * k1) - 0.16 * frein + 0.12 * plonge) - tang) * doux(0.16, dt); roul += (-vr * 0.42 * k1 - roul) * doux(0.30, dt); c.reculCam = 1.4 + 3.2 * k1; if (choc > 0) choc -= dt; if (phase === 'ouvre' && o >= 1) phase = 'vol';
      if (tape && av < -0.4 && phase === 'vol' && H > 12) { phase = 'libre'; t = 0.6; o = 0; tang = 0.6; c.capture('en_air', { demi: 0.2, vol: true }); }
    }
    c.incl = [tang, roul]; { const k = phase === 'libre' ? 0 : lisse(o), b = Math.sin(t * 1.7) * 0.05 * k; c.plis = k > 0 ? [(0.30 + 0.25 * frein) * k + b, -(0.42 + 0.2 * frein) * k, 0.07 * Math.sin(t * 1.1) * k] : null; } const x0 = c.x, z0 = c.z, mur = A.bouge((X + (w ? w.x : 0)) * dt, (Z + (w ? w.z : 0)) * dt, { vol: true }); c.y += Y * dt; if (c.e.source) c.gs?.avance(dt); if (c.eventail !== undefined) c.eventail = 0;
    if (mur && dt > 0) { const v = Math.hypot(X, Z); X = (c.x - x0) / dt; Z = (c.z - z0) / dt; if (v - Math.hypot(X, Z) > 5.5) { A.sommet = c.y; const q = { vx: X * 0.3, vz: Z * 0.3, vy: Y * 0.3, tonus: 0.3, duree: 0.4 }; rend('mur'); A.fini(); c.auSol = undefined; c.blesse?.({ type: 'chute', degats: v * 2.2, force: v, dx: 0, dy: 0, dz: 0, x: c.x, y: c.y + 1, z: c.z }); if (!c.mort) c.tombe(q); return true; } }
    A.vit(X, Z); c.vy = Y; const s = Math.sin(c.cap), k = Math.cos(c.cap); V.cap = c.cap; V.tangage = tang; V.roulis = roul; V.ouverture = o; V.frein = frein; { const l = 0.42; V.x = c.x + (Math.sin(tang) * l) * s - Math.sin(roul) * l * k; V.y = c.y + 0.98 + Math.cos(tang) * Math.cos(roul) * l; V.z = c.z + (Math.sin(tang) * l) * k + Math.sin(roul) * l * s; }
    if (D.eau(c.x, c.z, c.y) && c.y < W.YEAU - 0.4) { rend('eau'); c.incl = null; A.plouf(); return true; }
    if (c.y <= sol + 0.02) { c.y = sol; const v = Math.hypot(X, Z), ux = v > 0.1 ? X / v : s, uz = v > 0.1 ? Z / v : k; if (o < 0.6) { A.sommet = c.y + (Y * Y) / (2 * G); A.vx = X; A.vz = Z; rend('ecrase'); return A.recoit(e, 0, 0); }
      A.sommet = c.y + 0.3; A.saut = 'x'; A.vx = X; A.vz = Z; c.auSol = undefined; const dur = -Y > 5.6 || v > 10.5; rend(dur ? 'roulade' : 'debout'); if (dur) return A.roule(Math.atan2(X, Z), true, 0.40); return A.recoit(e, v > 3 ? ux : 0, v > 3 ? uz : 0); }
    return true;
  });
  function quand() { if (A.voile) rend('coupe'); }
}
