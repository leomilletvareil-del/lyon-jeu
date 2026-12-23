// Compose les façades des immeubles sans photo (fichiers v_I_J.pk, `gen: 1`) : travées, étages, balcons, portes, selon l'époque et l'usage.
// Résultat au même format que les vraies données : f.ou (ouvertures), f.li (éléments filants), f.rd.lots (rez-de-chaussée), f.mr (mur-rideau).
import { graine, tirage, dedans, croise } from './maille.js';
//            travée, fenêtre l x h, allège, portée des volets…
const TYPES = {
  renaissance: { pas: 3.0, w: 1.15, h: 1.95, al: .85, cour: .75 }, classique: { pas: 2.75, w: 1.10, h: 2.15, al: .75, cour: .8 }, haussmann: { pas: 2.6, w: 1.15, h: 2.35, al: .55, cour: .85 }, canut: { pas: 2.25, w: 1.12, h: 2.75, al: .80, cour: .9 },
  art_deco: { pas: 2.9, w: 1.45, h: 1.65, al: .85, cour: .85 }, moderne: { pas: 3.1, w: 1.60, h: 1.35, al: .95, cour: .95 }, contemporain: { pas: 2.9, w: 1.10, h: 2.05, al: .25, cour: .95 }, maison: { pas: 3.1, w: 1.10, h: 1.30, al: .92, cour: .8 }, bureaux: { pas: 1.45, w: 1.30, h: 1.75, al: .85, cour: 1 },
};
/** ajoute un élément filant, seulement là où le mur existe (contour en marches, pignon) */
function file(f, [type, y, u0, u1, ...suite]) { const p = f.p, plein = (u) => dedans(p, Math.min(f.L - .02, Math.max(.02, u)), y + .25), n = Math.max(2, Math.ceil((u1 - u0) / 1.2)); let a = null; for (let i = 0; i <= n; i++) { const u = u0 + ((u1 - u0) * i) / n, ok = plein(u); if (ok && a === null) a = u; if ((!ok || i === n) && a !== null) { const b = ok ? u : u - (u1 - u0) / n; if (b - a > 1.1 || (a === u0 && b === u1)) f.li.push([type, y, a, b, ...suite]); a = null; } } }
const bornes = (p) => { let a = 1e9, b = -1e9; for (const q of p) { if (q[1] < a) a = q[1]; if (q[1] > b) b = q[1]; } return [a, b]; };
export function compose(b) {
  const g = graine(b.id), urbain = b.an < 1946 && b.niv > 2, maison = /individuel/.test(b.us || ''), bureaux = /Tertiaire/.test(b.us || '') && b.an > 1955, vide = b.us === 'Dépendance' || b.cu || (/Tertiaire/.test(b.us || '') && b.h < 9 && b.f.some((f) => f.L > 34));
  const T = maison ? TYPES.maison : bureaux ? TYPES.bureaux : TYPES[b.st] || TYPES.classique, rideau = bureaux && (b.h > 26 || (b.an > 1984 && g % 3 === 0)), variante = (g >>> 6) % 4;
  for (let k = 0; k < b.f.length; k++) {
    const f = b.f[k]; f.ou = []; f.li = f.li || []; if (!f.p || f.p.length < 3) continue; const r = tirage(g ^ Math.imul(k + 1, 2654435761)), [v0, v1] = bornes(f.p), sol = f.s ? Math.max(...f.s) : v0, L = f.L, H = v1 - sol, terre = v0 < b.y0 + 6;
    const petit = L < 1.5; if (H < 2.4 || (petit && !(rideau && L > .7))) { if (f.rd) f.rd = null; continue; }
    const tient = (u, y, w, h) => u > .2 && u + w < L - .2 && dedans(f.p, u + w / 2, y + h / 2) && !croise(f.p, u - .08, y - .05, u + w + .08, y + h + .12), met = (t, u, y, w, h, o = {}) => { if (tient(u, y, w, h)) { f.ou.push([t, u, y, w, h, o]); return true; } return false; };
    if (vide) { if (f.rd) f.rd.lots = [{ u0: 0, u1: L, t: 'mur' }]; continue; }
    const h0 = f.rd ? f.rd.y - sol : maison ? 2.75 : urbain ? 3.5 : 2.9, nE = Math.max(terre ? 0 : 1, Math.round((H - (terre ? h0 : 0) - (b.st === 'moderne' || b.st === 'contemporain' ? .5 : .7)) / (H / Math.max(1, b.niv)))), et = Math.max(2.45, Math.min(4.6, (H - (terre ? h0 : 0) - .45) / Math.max(1, nE)));
    if (f.rd) { if (petit) f.rd = null; else f.rd.lots = lots(b, f, r, L); }
    const base = sol + (terre ? h0 : 0);
    if (rideau && f.c < 2) { if (H - (terre ? h0 : 0) > 3) f.mr = { y0: base, y1: v1 - .5, et, tr: L / Math.max(1, Math.round(L / (variante % 2 ? 1.35 : 1.5))), al: variante < 2 ? .25 : .85 }; continue; }
    if (f.c === 2) { if (L > 5 && g % 4 === 0) { const u = L * (.3 + .4 * r()); for (let e = 0; e < nE; e++) met('f', u, base + e * et + .95, .8, b.st === 'canut' ? 1.7 : 1.1, { v: 0, b: 0, e: 0 }); } continue; }
    // rez-de-chaussée des façades sans boutiques
    const n = Math.max(1, Math.round((L - .6) / T.pas)), pas = (L - .6) / n, axe = (i) => .3 + pas * (i + .5);
    if (terre && !f.rd) { let porte = f.c === 0 || maison ? Math.floor(r() * n) : -1; for (let i = 0; i < n; i++) { const w = Math.min(T.w, pas - .5), u = axe(i) - w / 2; if (i === porte) { porte = -1; met('pf', axe(i) - .5, sol + .05, 1.0, 2.15, { v: 0, b: 0, e: maison ? 0 : 'linteau' }); } else if (r() < T.cour) met('f', u, sol + 1.0, w, Math.min(T.h, h0 - 1.35), { b: 0, ...(maison ? { v: 'persienne', vf: r() < .2 ? .9 : .2, e: 0 } : {}) }); } }
    if (b.st === 'moderne' && !maison && !bureaux) barre(f, { L, nE, base, et, r, g, variante, met });
    else if (b.st === 'contemporain' && !maison && !bureaux) recent(f, { L, nE, base, et, r, g, variante, met });
    else for (let e = 0; e < nE; e++) for (let i = 0; i < n; i++) {
      if (f.c === 1 && r() > T.cour) continue; const der = e === nE - 1 && nE > 2, w = Math.min(T.w, pas - .45), h = Math.min(et - .8, T.h * (der && urbain ? .74 : 1)), noble = b.st === 'haussmann' && e < 2 && f.c === 0, y = base + e * et + (noble ? .06 : Math.min(T.al, et - h - .3));
      met(noble ? 'pf' : 'f', axe(i) - w / 2, y, w, noble ? Math.min(et - .55, h + .45) : h, maison ? { v: 'persienne', vf: r() < .15 ? .9 : .2, b: 0, e: 0 } : bureaux ? { v: 0, b: 0, e: 0 } : f.c === 1 ? { e: 0 } : {});
    }
    // éléments filants des immeubles anciens
    if (f.c === 0 && urbain) {
      if (f.rd) file(f, ['bandeau', f.rd.y - .02, 0, L, .07, .2]); const plat = f.p.filter((q) => q[1] > v1 - .15), lar = plat.length > 1 ? Math.max(...plat.map((q) => q[0])) - Math.min(...plat.map((q) => q[0])) : 0; if (lar > L * .8 && b.st !== 'art_deco') f.li.push(['corniche', v1 - .46, 0, L, b.st === 'haussmann' ? .46 : .34, .46]);
      if (b.st === 'haussmann' && L > 6 && nE > 3) { file(f, ['balcon', base + (nE - 2) * et + .02, .2, L - .2, .62, .16]); if (g % 2) file(f, ['balcon', base + et + .02, L * .2, L * .8, .62, .16]); }
      if (b.st === 'art_deco' && L > 6) for (let e = 1; e < nE; e++) file(f, ['balcon', base + e * et + .02, L / 2 - 1.7, L / 2 + 1.7, .7, .16]);
    }
  }
  return b;
}
/** barres et immeubles des Trente Glorieuses : balcons filants, loggias ou fenêtres en bandes */
function barre(f, { L, nE, base, et, r, g, variante, met }) {
  const rue = f.c === 0 || (g >>> 9) % 2 === 0, mod = variante === 0 ? 6.4 : variante === 1 ? 5.2 : 3.2, n = Math.max(1, Math.round((L - .4) / mod)), pas = (L - .4) / n;
  for (let e = 0; e < nE; e++) {
    const y = base + e * et; for (let i = 0; i < n; i++) {
      const a = .2 + pas * i, m = i % 2 ? 1 : 0;
      if (rue && variante === 0) { const w1 = pas * .30, w2 = pas * .44; met('f', a + (m ? pas - w1 - .35 : .35), y + .95, w1, 1.35, { v: 'roulant', b: 0, e: 0 }); met('pf', a + (m ? .3 : pas - w2 - .3), y + .08, w2, 2.2, { v: 'roulant', b: 0, e: 0 }); if (L > 5) file(f, ['balcon', y + .02, a + (m ? .05 : pas - w2 - .7), a + (m ? w2 + .7 : pas - .05), 1.25, .2, 'plein']); }
      else if (rue && variante === 1) { met('pf', a + .5, y + .08, pas * .4, 2.15, { v: 'roulant', b: 0, e: 0 }); met('f', a + pas * .62, y + .95, pas * .26, 1.3, { v: 'roulant', b: 0, e: 0 }); }
      else met('f', a + pas * .16, y + .92, pas * .68, 1.38, { v: variante === 3 ? 'roulant' : 0, b: 0, e: 0 });
    }
    if (rue && variante === 1 && L > 5) file(f, ['balcon', y + .02, .1, L - .1, 1.15, .2, 'barreaux']); else if (variante >= 2) file(f, ['bandeau', y - .10, 0, L, .035, .2]);
  }
}
/** immeubles récents : portes-fenêtres toute hauteur décalées d'un étage à l'autre, grands balcons vitrés */
function recent(f, { L, nE, base, et, r, g, variante, met }) {
  const n = Math.max(1, Math.round((L - .5) / 2.9)), pas = (L - .5) / n; for (let e = 0; e < nE; e++) { const y = base + e * et, dec = variante % 2 ? (e % 2 ? .28 : -.28) : 0; for (let i = 0; i < n; i++) { const large = (i + e * (variante > 1 ? 1 : 0) + (g >>> 4)) % 3 === 0, w = large ? Math.min(2.2, pas - .5) : .95, u = .25 + pas * (i + .5) - w / 2 + dec; met('pf', u, y + .06, w, 2.2, { v: 0, b: large ? 0 : 'garde', e: 0 }); if (large && f.c === 0 && e > 0) file(f, ['balcon', y + .02, Math.max(.1, u - .5), Math.min(L - .1, u + w + .5), 1.5, .2, variante < 2 ? 'verre' : 'barreaux']); } }
}
/** rez-de-chaussée sur rue */
function lots(b, f, r, L) {
  const o = [], centre = b.an < 1950, com = centre ? .5 : b.st === 'contemporain' ? .22 : .10, n = Math.max(1, Math.round(L / 3.9)), w = L / n, p = Math.floor(r() * n); for (let i = 0; i < n; i++) o.push({ u0: +(w * i).toFixed(2), u1: +(w * (i + 1)).toFixed(2), t: i === p && L > 2.2 ? (centre && L > 14 && r() < .4 ? 'cochere' : 'porte') : r() < com ? 'boutique' : !centre && r() < .3 ? 'garage' : 'fenetre' }); return o;
}
