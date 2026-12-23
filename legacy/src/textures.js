import * as THREE from 'three';
import { rng } from './util.js';

let K = 1;
function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w * K; c.height = h * K;
  if (K !== 1) c.getContext('2d').scale(K, K);
  return c;
}
function tex(c, aniso, repeat = true, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
function grain(g, r, S, n) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? '70,60,45' : '255,255,255'},${0.02 + r() * 0.035})`;
    g.fillRect(r() * S, r() * S, 2 + r() * 10, 1 + r() * 3);
  }
}
function litWindow(ge, r, x, y, w, h, p) {
  const lit = r();
  if (lit >= p) return;
  const warm = lit < p * 0.75;
  const lg = ge.createLinearGradient(0, y, 0, y + h);
  lg.addColorStop(0, warm ? '#ffd58a' : '#cfe0ff'); lg.addColorStop(1, warm ? '#e08d2e' : '#7f9ccf');
  ge.globalAlpha = 0.45 + r() * 0.55;
  ge.fillStyle = lg; ge.fillRect(x, y, w, h);
  ge.globalAlpha = 1;
}

// Façade classique de la Presqu'île : 4 travées x 4 étages, fenêtres hautes, persiennes, garde-corps
function facade(aniso) {
  const S = 512, C = 128;
  const c = canvas(S, S), g = c.getContext('2d');
  const e = canvas(S, S), ge = e.getContext('2d');
  const r = rng(11);
  g.fillStyle = '#f0ece4'; g.fillRect(0, 0, S, S);
  grain(g, r, S, 5000);
  ge.fillStyle = '#000'; ge.fillRect(0, 0, S, S);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x0 = col * C, y0 = row * C;
      g.fillStyle = 'rgba(105,92,72,.38)'; g.fillRect(x0, y0 + 121, C, 3);
      g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x0, y0 + 124, C, 3);
      const wx = x0 + 41, wy = y0 + 20, ww = 46, wh = 88;
      g.fillStyle = '#fbf9f3'; g.fillRect(wx - 6, wy - 7, ww + 12, wh + 11);
      g.fillStyle = 'rgba(80,70,55,.45)'; g.fillRect(wx - 7, wy + wh + 4, ww + 14, 3);
      g.fillStyle = 'rgba(80,70,55,.25)'; g.fillRect(wx - 6, wy - 9, ww + 12, 2);
      // ombre portée de l'embrasure
      g.fillStyle = 'rgba(40,34,26,.3)'; g.fillRect(wx, wy, ww, 5); g.fillRect(wx, wy, 4, wh);
      if (r() < 0.2) {
        g.fillStyle = ['#cdc7b8', '#bdb6a4', '#d9d3c5', '#aeb7b3'][Math.floor(r() * 4)];
        g.fillRect(wx, wy, ww, wh);
        g.fillStyle = 'rgba(55,50,40,.28)';
        for (let y = wy + 3; y < wy + wh; y += 5) g.fillRect(wx + 1, y, ww - 2, 1.5);
        g.fillRect(wx + ww / 2 - 1, wy, 2, wh);
      } else {
        const lg = g.createLinearGradient(0, wy, 0, wy + wh);
        lg.addColorStop(0, '#5d7086'); lg.addColorStop(0.55, '#34414f'); lg.addColorStop(1, '#232b35');
        g.fillStyle = lg; g.fillRect(wx, wy, ww, wh);
        g.fillStyle = 'rgba(205,225,245,.13)';
        g.beginPath(); g.moveTo(wx, wy + wh * 0.5); g.lineTo(wx + ww, wy + wh * 0.15); g.lineTo(wx + ww, wy + wh * 0.38); g.lineTo(wx, wy + wh * 0.75); g.fill();
        if (r() < 0.5) { g.fillStyle = 'rgba(238,232,215,.4)'; g.fillRect(wx + 2, wy + 2, ww * 0.3, wh - 4); g.fillRect(wx + ww * 0.7 - 2, wy + 2, ww * 0.3, wh - 4); }
        litWindow(ge, r, wx + 2, wy + 2, ww - 4, wh - 4, 0.42);
        ge.fillStyle = '#000'; ge.fillRect(wx + ww / 2 - 1.5, wy, 3, wh); ge.fillRect(wx, wy + wh * 0.3, ww, 2);
        g.strokeStyle = '#ece8e0'; g.lineWidth = 3; g.strokeRect(wx + 1.5, wy + 1.5, ww - 3, wh - 3);
        g.fillStyle = '#ece8e0'; g.fillRect(wx + ww / 2 - 1.5, wy, 3, wh); g.fillRect(wx, wy + wh * 0.3, ww, 2);
      }
      g.strokeStyle = 'rgba(25,25,28,.85)'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(wx - 3, wy + wh - 24); g.lineTo(wx + ww + 3, wy + wh - 24); g.moveTo(wx - 3, wy + wh - 1); g.lineTo(wx + ww + 3, wy + wh - 1); g.stroke();
      g.lineWidth = 1;
      g.beginPath();
      for (let x = wx - 2; x <= wx + ww + 2; x += 4.5) { g.moveTo(x, wy + wh - 24); g.lineTo(x, wy + wh - 1); }
      g.stroke();
    }
  }
  return { map: tex(c, aniso), emissive: tex(e, aniso) };
}

// Façade Renaissance du Vieux Lyon : enduit coloré, fenêtres à meneaux, étages serrés
function facadeOld(aniso) {
  const S = 512, C = 128;
  const c = canvas(S, S), g = c.getContext('2d');
  const e = canvas(S, S), ge = e.getContext('2d');
  const r = rng(31);
  g.fillStyle = '#f3efe8'; g.fillRect(0, 0, S, S);
  grain(g, r, S, 9000);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(90,70,50,${0.03 + r() * 0.05})`; g.fillRect(r() * S, r() * S, 20 + r() * 80, 8 + r() * 40); }
  ge.fillStyle = '#000'; ge.fillRect(0, 0, S, S);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x0 = col * C, y0 = row * C;
      g.fillStyle = 'rgba(190,180,160,.55)'; g.fillRect(x0, y0 + 120, C, 5);
      g.fillStyle = 'rgba(70,55,40,.35)'; g.fillRect(x0, y0 + 125, C, 2);
      const wide = r() < 0.35;
      const ww = wide ? 74 : 44, wh = 70 + Math.floor(r() * 3) * 6, wx = x0 + (C - ww) / 2, wy = y0 + 34 - (wh - 70) / 2;
      g.fillStyle = '#d9d2c2'; g.fillRect(wx - 6, wy - 6, ww + 12, wh + 12);
      const lg = g.createLinearGradient(0, wy, 0, wy + wh);
      lg.addColorStop(0, '#4c5a68'); lg.addColorStop(1, '#1f252c');
      g.fillStyle = lg; g.fillRect(wx, wy, ww, wh);
      g.fillStyle = 'rgba(30,24,18,.35)'; g.fillRect(wx, wy, ww, 6); g.fillRect(wx, wy, 4, wh);
      litWindow(ge, r, wx + 1, wy + 1, ww - 2, wh - 2, 0.36);
      // meneaux en pierre
      g.fillStyle = '#d9d2c2'; ge.fillStyle = '#000';
      const cols = wide ? 3 : 2;
      for (let k = 1; k < cols; k++) { g.fillRect(wx + (ww * k) / cols - 2.5, wy, 5, wh); ge.fillRect(wx + (ww * k) / cols - 2.5, wy, 5, wh); }
      g.fillRect(wx, wy + wh * 0.36 - 2.5, ww, 5); ge.fillRect(wx, wy + wh * 0.36 - 2.5, ww, 5);
      g.fillStyle = 'rgba(60,48,36,.5)'; g.fillRect(wx - 7, wy + wh + 6, ww + 14, 3);
    }
  }
  return { map: tex(c, aniso), emissive: tex(e, aniso) };
}

// Immeuble moderne : bandeaux vitrés et allèges en béton
function facadeMod(aniso) {
  const S = 512, C = 128;
  const c = canvas(S, S), g = c.getContext('2d');
  const e = canvas(S, S), ge = e.getContext('2d');
  const r = rng(47);
  g.fillStyle = '#e9e9e6'; g.fillRect(0, 0, S, S);
  grain(g, r, S, 3000);
  ge.fillStyle = '#000'; ge.fillRect(0, 0, S, S);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x0 = col * C, y0 = row * C;
      const wx = x0 + 5, wy = y0 + 26, ww = C - 10, wh = 74;
      const lg = g.createLinearGradient(0, wy, 0, wy + wh);
      lg.addColorStop(0, '#6f8598'); lg.addColorStop(1, '#2c3844');
      g.fillStyle = lg; g.fillRect(wx, wy, ww, wh);
      g.fillStyle = 'rgba(210,228,245,.12)';
      g.beginPath(); g.moveTo(wx, wy + wh * 0.7); g.lineTo(wx + ww, wy + wh * 0.2); g.lineTo(wx + ww, wy + wh * 0.5); g.lineTo(wx, wy + wh); g.fill();
      if (r() < 0.3) { g.fillStyle = 'rgba(235,235,228,.55)'; g.fillRect(wx, wy, ww, wh * (0.3 + r() * 0.5)); }
      litWindow(ge, r, wx, wy, ww, wh, 0.3);
      g.fillStyle = '#3a4047'; ge.fillStyle = '#000';
      g.fillRect(wx + ww / 2 - 1.5, wy, 3, wh); ge.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
      g.fillStyle = 'rgba(60,60,60,.3)'; g.fillRect(x0, y0 + 102, C, 2); g.fillRect(x0, y0 + 24, C, 2);
    }
  }
  return { map: tex(c, aniso), emissive: tex(e, aniso) };
}

// Rez-de-chaussée : 4 devantures (stores, vitrines, portes)
function shops(aniso) {
  const W = 512, H = 128, C = 128;
  const c = canvas(W, H), g = c.getContext('2d');
  const e = canvas(W, H), ge = e.getContext('2d');
  const r = rng(23);
  g.fillStyle = '#e9e4da'; g.fillRect(0, 0, W, H);
  ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
  const awn = ['#6e1f28', '#1f3b2e', '#1d2a44', '#2a2a2c'];
  for (let col = 0; col < 4; col++) {
    const x0 = col * C;
    g.fillStyle = 'rgba(95,85,70,.3)'; g.fillRect(x0, 0, C, 5);
    g.fillStyle = '#3a3835'; g.fillRect(x0, H - 9, C, 9);
    const sx = x0 + 9, sy = 30, sw = C - 18, sh = H - 39;
    g.fillStyle = '#26282b'; g.fillRect(sx - 3, sy - 3, sw + 6, sh + 3);
    const lg = g.createLinearGradient(0, sy, 0, sy + sh);
    lg.addColorStop(0, '#4c5d70'); lg.addColorStop(1, '#1d242c');
    g.fillStyle = lg; g.fillRect(sx, sy, sw, sh);
    g.fillStyle = 'rgba(210,225,240,.12)';
    g.beginPath(); g.moveTo(sx, sy + sh * 0.6); g.lineTo(sx + sw, sy + sh * 0.1); g.lineTo(sx + sw, sy + sh * 0.35); g.lineTo(sx, sy + sh * 0.85); g.fill();
    // étalage suggéré
    for (let k = 0; k < 5; k++) { g.fillStyle = `hsla(${Math.floor(r() * 360)},35%,${45 + r() * 25}%,.5)`; g.fillRect(sx + 6 + r() * (sw - 30), sy + sh - 30 - r() * 22, 10 + r() * 14, 14 + r() * 16); }
    const dx = sx + (col % 2 ? sw - 30 : 4);
    g.strokeStyle = '#191a1c'; g.lineWidth = 2.5; g.strokeRect(dx, sy + 6, 26, sh - 6);
    g.fillStyle = '#191a1c'; g.fillRect(sx + sw / 2 - 1.5, sy, 3, sh);
    g.fillStyle = awn[col]; g.fillRect(sx - 5, 10, sw + 10, 20);
    g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(sx + 14, 17, sw - 28, 5);
    g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(sx - 5, 28, sw + 10, 3);
    if (col !== 2) {
      const lg2 = ge.createLinearGradient(0, sy, 0, sy + sh);
      lg2.addColorStop(0, '#fff0cf'); lg2.addColorStop(1, '#f2b866');
      ge.globalAlpha = 0.6 + r() * 0.4; ge.fillStyle = lg2; ge.fillRect(sx, sy, sw, sh); ge.globalAlpha = 1;
      ge.fillStyle = '#000'; ge.fillRect(sx + sw / 2 - 1.5, sy, 3, sh);
    }
  }
  const m = tex(c, aniso), em = tex(e, aniso);
  m.wrapT = em.wrapT = THREE.ClampToEdgeWrapping;
  return { map: m, emissive: em };
}

// Rez-de-chaussée du Vieux Lyon : arcs en pierre, portes en bois, échoppes
function shopsOld(aniso) {
  const W = 512, H = 128, C = 128;
  const c = canvas(W, H), g = c.getContext('2d');
  const e = canvas(W, H), ge = e.getContext('2d');
  const r = rng(59);
  g.fillStyle = '#e4dccb'; g.fillRect(0, 0, W, H);
  grain(g, r, W, 2500);
  ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
  for (let col = 0; col < 4; col++) {
    const x0 = col * C, ax = x0 + 18, aw = C - 36, top = 26;
    const arch = (ctx) => { ctx.beginPath(); ctx.moveTo(ax, H - 6); ctx.lineTo(ax, top + aw / 2); ctx.arc(ax + aw / 2, top + aw / 2, aw / 2, Math.PI, 0); ctx.lineTo(ax + aw, H - 6); ctx.closePath(); };
    g.fillStyle = '#cfc6b2'; g.save(); g.translate(0, 0); arch(g); g.lineWidth = 12; g.strokeStyle = '#d6cdb9'; g.stroke(); g.restore();
    if (col % 2 === 0) {
      const lg = g.createLinearGradient(0, top, 0, H);
      lg.addColorStop(0, '#4b5866'); lg.addColorStop(1, '#1c2228');
      g.fillStyle = lg; arch(g); g.fill();
      for (let k = 0; k < 4; k++) { g.fillStyle = `hsla(${Math.floor(r() * 360)},35%,${45 + r() * 25}%,.5)`; g.fillRect(ax + 6 + r() * (aw - 26), H - 40 - r() * 20, 10 + r() * 12, 14 + r() * 14); }
      const lg2 = ge.createLinearGradient(0, top, 0, H);
      lg2.addColorStop(0, '#ffe9c0'); lg2.addColorStop(1, '#eeb05a');
      ge.globalAlpha = 0.55 + r() * 0.4; ge.fillStyle = lg2; arch(ge); ge.fill(); ge.globalAlpha = 1;
    } else {
      g.fillStyle = ['#4a3526', '#2f3d33', '#5a2c26'][Math.floor(r() * 3)]; arch(g); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(ax + aw / 2, top); g.lineTo(ax + aw / 2, H - 6); g.stroke();
      for (let y = top + 28; y < H - 10; y += 22) { g.strokeRect(ax + 8, y, aw / 2 - 14, 16); g.strokeRect(ax + aw / 2 + 6, y, aw / 2 - 14, 16); }
    }
    g.fillStyle = '#4a4640'; g.fillRect(x0, H - 7, C, 7);
  }
  const m = tex(c, aniso), em = tex(e, aniso);
  m.wrapT = em.wrapT = THREE.ClampToEdgeWrapping;
  return { map: m, emissive: em };
}


// Façade monumentale : pierre de taille, hautes fenêtres à fronton, pilastres
function facadeMon(aniso) {
  const S = 512, C = 128;
  const c = canvas(S, S), g = c.getContext('2d');
  const e = canvas(S, S), ge = e.getContext('2d');
  const r = rng(71);
  g.fillStyle = '#f2eee6'; g.fillRect(0, 0, S, S);
  grain(g, r, S, 6000);
  // joints de pierre
  g.fillStyle = 'rgba(95,82,62,.16)';
  for (let y = 0; y < S; y += 16) g.fillRect(0, y, S, 1);
  for (let y = 0; y < S; y += 16) for (let x = (y / 16) % 2 ? 0 : 16; x < S; x += 32) g.fillRect(x, y, 1, 16);
  ge.fillStyle = '#000'; ge.fillRect(0, 0, S, S);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x0 = col * C, y0 = row * C;
      // corniche et pilastres
      g.fillStyle = '#fbf8f1'; g.fillRect(x0, y0 + 118, C, 7);
      g.fillStyle = 'rgba(70,60,45,.45)'; g.fillRect(x0, y0 + 125, C, 3);
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x0, y0, 12, 118); g.fillStyle = 'rgba(70,60,45,.22)'; g.fillRect(x0 + 12, y0, 2, 118);
      const wx = x0 + 44, wy = y0 + 26, ww = 46, wh = 84;
      g.fillStyle = '#fdfbf6'; g.fillRect(wx - 8, wy - 6, ww + 16, wh + 10);
      // fronton, triangulaire ou cintré selon l'étage
      g.fillStyle = '#fdfbf6'; g.beginPath();
      if (row % 2) { g.moveTo(wx - 11, wy - 6); g.lineTo(wx + ww / 2, wy - 20); g.lineTo(wx + ww + 11, wy - 6); } else { g.moveTo(wx - 11, wy - 6); g.quadraticCurveTo(wx + ww / 2, wy - 26, wx + ww + 11, wy - 6); }
      g.fill();
      g.fillStyle = 'rgba(70,60,45,.4)'; g.fillRect(wx - 11, wy - 6, ww + 22, 2);
      const lg = g.createLinearGradient(0, wy, 0, wy + wh);
      lg.addColorStop(0, '#5a6c80'); lg.addColorStop(1, '#222a33');
      g.fillStyle = lg; g.fillRect(wx, wy, ww, wh);
      g.fillStyle = 'rgba(35,28,20,.32)'; g.fillRect(wx, wy, ww, 6); g.fillRect(wx, wy, 4, wh);
      g.fillStyle = 'rgba(205,225,245,.12)';
      g.beginPath(); g.moveTo(wx, wy + wh * 0.55); g.lineTo(wx + ww, wy + wh * 0.2); g.lineTo(wx + ww, wy + wh * 0.42); g.lineTo(wx, wy + wh * 0.78); g.fill();
      litWindow(ge, r, wx + 2, wy + 2, ww - 4, wh - 4, 0.3);
      g.fillStyle = '#efebe3'; ge.fillStyle = '#000';
      g.fillRect(wx + ww / 2 - 1.5, wy, 3, wh); ge.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
      for (const f of [0.28, 0.62]) { g.fillRect(wx, wy + wh * f, ww, 2); ge.fillRect(wx, wy + wh * f, ww, 2); }
      // balustre
      g.fillStyle = '#f7f3ea'; g.fillRect(wx - 8, wy + wh - 14, ww + 16, 3);
      g.fillStyle = 'rgba(247,243,234,.9)';
      for (let x = wx - 5; x < wx + ww + 6; x += 7) g.fillRect(x, wy + wh - 11, 3, 11);
    }
  }
  return { map: tex(c, aniso), emissive: tex(e, aniso) };
}

// Soubassement monumental : bossages et grandes arcades
function groundMon(aniso) {
  const W = 512, H = 128, C = 128;
  const c = canvas(W, H), g = c.getContext('2d');
  const e = canvas(W, H), ge = e.getContext('2d');
  const r = rng(83);
  g.fillStyle = '#e6dfd0'; g.fillRect(0, 0, W, H);
  grain(g, r, W, 2500);
  g.fillStyle = 'rgba(70,60,45,.3)';
  for (let y = 10; y < H; y += 14) g.fillRect(0, y, W, 2);
  ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
  for (let col = 0; col < 4; col++) {
    const x0 = col * C, ax = x0 + 30, aw = C - 60, top = 30;
    const arch = (ctx) => { ctx.beginPath(); ctx.moveTo(ax, H - 8); ctx.lineTo(ax, top + aw / 2); ctx.arc(ax + aw / 2, top + aw / 2, aw / 2, Math.PI, 0); ctx.lineTo(ax + aw, H - 8); ctx.closePath(); };
    arch(g); g.lineWidth = 10; g.strokeStyle = '#f3eee2'; g.stroke();
    const lg = g.createLinearGradient(0, top, 0, H);
    lg.addColorStop(0, '#46525e'); lg.addColorStop(1, '#191e24');
    g.fillStyle = col === 1 ? '#3c2b20' : lg; arch(g); g.fill();
    if (col !== 1 && r() < 0.7) { const lg2 = ge.createLinearGradient(0, top, 0, H); lg2.addColorStop(0, '#ffe9c0'); lg2.addColorStop(1, '#e7a955'); ge.globalAlpha = 0.5; ge.fillStyle = lg2; arch(ge); ge.fill(); ge.globalAlpha = 1; }
    g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(ax + aw / 2, top); g.lineTo(ax + aw / 2, H - 8); g.moveTo(ax, top + aw / 2 + 6); g.lineTo(ax + aw, top + aw / 2 + 6); g.stroke();
    g.fillStyle = '#55504a'; g.fillRect(x0, H - 9, C, 9);
  }
  const m = tex(c, aniso), em = tex(e, aniso);
  m.wrapT = em.wrapT = THREE.ClampToEdgeWrapping;
  return { map: m, emissive: em };
}

// Toit : rangs de tuiles canal (gris neutre multiplicatif)
function roof(aniso) {
  const S = 128, c = canvas(S, S), g = c.getContext('2d');
  const r = rng(97);
  g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 8) {
    const lg = g.createLinearGradient(x, 0, x + 8, 0);
    lg.addColorStop(0, 'rgba(70,70,70,.5)'); lg.addColorStop(0.45, 'rgba(255,255,255,.35)'); lg.addColorStop(1, 'rgba(90,90,90,.42)');
    g.fillStyle = lg; g.fillRect(x, 0, 8, S);
  }
  for (let y = 0; y < S; y += 16) { g.fillStyle = 'rgba(40,40,40,.3)'; g.fillRect(0, y, S, 1.5); }
  for (let i = 0; i < 260; i++) { const v = r() < 0.5 ? 40 : 255; g.fillStyle = `rgba(${v},${v},${v},${0.05 + r() * 0.1})`; g.fillRect(Math.floor(r() * 16) * 8, Math.floor(r() * 8) * 16, 8, 16); }
  return tex(c, aniso);
}

// Grain de sol (pavés / enrobé), gris neutre multiplicatif
function ground(aniso) {
  const S = 256, c = canvas(S, S), g = c.getContext('2d');
  const r = rng(5);
  g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) {
    const v = 150 + Math.floor(r() * 105);
    g.fillStyle = `rgba(${v},${v},${v},${0.1 + r() * 0.25})`;
    g.fillRect(r() * S, r() * S, 1 + r() * 2.5, 1 + r() * 2.5);
  }
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `rgba(90,90,90,${0.015 + r() * 0.025})`;
    const x = r() * S, y = r() * S;
    g.beginPath(); g.ellipse(x, y, 10 + r() * 30, 6 + r() * 16, r() * 3, 0, 7); g.fill();
  }
  return tex(c, aniso);
}

function glow() {
  const S = 64, c = canvas(S, S), g = c.getContext('2d');
  const rg = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.25, 'rgba(255,255,255,.55)');
  rg.addColorStop(0.6, 'rgba(255,255,255,.14)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeTextures(aniso, scale = 1) {
  K = scale;
  const facades = [facade(aniso), facadeOld(aniso), facadeMod(aniso), facadeMon(aniso)], shopsT = [shops(aniso), shopsOld(aniso), groundMon(aniso)];
  K = 1;
  return { facades, shops: shopsT, roof: roof(aniso), ground: ground(aniso), glow: glow() };
}
