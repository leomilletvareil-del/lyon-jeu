// Petite image dessinée au lancement (aucun fichier) : 1024 × 2048.
// Moitié haute, de haut en bas : compteur | écran — caractères de plaques (13 × 3) — girouettes (8 lignes de 3) — mots POLICE et TAXI.
// Moitié basse : 12 enseignes d'artisans inventés (1024 × 48), mots des services (MOTS), autocollants (5 vignettes).
import * as THREE from 'three';
export const LETTRES = 'ABCDEFGHJKLMNPQRSTVWXYZ0123456789-F'; // 23 lettres (sans I, O, U), 10 chiffres, tiret, F du bandeau
/** girouettes : huit de bus, tirées au sort, puis les rames : tram (8 + 2 × ligne + sens), métro */
export const LIGNES = ['C3  GARE SAINT-PAUL', 'C3  VAULX-EN-VELIN', 'C13  GRANGE BLANCHE', 'C13  MONTESSUY', 'C18  CROIX-ROUSSE', 'C14  LES SOURCES', 'S1  CORDELIERS', 'SANS VOYAGEURS', 'T1  IUT FEYSSINE', 'T1  DEBOURG', 'T2  HÔTEL DE RÉGION', 'T2  ST-PRIEST BEL AIR', 'T3  PART-DIEU VILLETTE', 'T3  MEYZIEU', 'T4  IUT FEYSSINE', 'T4  HÔP. FEYZIN', 'T5  PARC DU CHÊNE', 'T5  GRANGE BLANCHE', 'T6  LA DOUA', 'T6  DEBOURG', 'D  GARE DE VAISE', 'D  GARE DE VÉNISSIEUX', 'C  CUIRE', 'C  HÔTEL DE VILLE'];
export const largeurGlyphes = new Float32Array(LETTRES.length);
let tex = null;
export function atlas() {
  if (tex) return tex; const N = 1024, c = document.createElement('canvas'); c.width = N; c.height = 2 * N; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, N, 2 * N);
  // --- combiné d'instruments (0,0)-(512,256)
  g.save(); g.fillStyle = '#05070a'; g.fillRect(0, 0, 512, 256); const cadran = (x, max, pas, unite, val) => {
    g.strokeStyle = '#8fa6b8'; g.lineWidth = 2; g.beginPath(); g.arc(x, 134, 100, Math.PI * .78, Math.PI * 2.22); g.stroke(); g.strokeStyle = '#1c78d8'; g.lineWidth = 7; g.beginPath(); g.arc(x, 134, 92, Math.PI * .78, Math.PI * (.78 + 1.44 * val)); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; for (let v = 0; v <= max; v += pas) { const a = Math.PI * (.78 + 1.44 * v / max), co = Math.cos(a), si = Math.sin(a); g.strokeStyle = '#dfe9f2'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + co * 100, 134 + si * 100); g.lineTo(x + co * 86, 134 + si * 86); g.stroke(); g.fillStyle = '#e8f0f6'; g.font = '600 17px Arial, sans-serif'; g.fillText(v, x + co * 69, 134 + si * 69); }
    g.fillStyle = '#9fb2c2'; g.font = '15px Arial, sans-serif'; g.fillText(unite, x, 190); };
  cadran(122, 220, 40, 'km/h', .16); cadran(390, 7, 1, '× 1000', .24); g.fillStyle = '#f2f6fa'; g.font = '700 44px Arial, sans-serif'; g.fillText('32', 122, 134); g.font = '700 30px Arial, sans-serif'; g.fillText('D2', 390, 134);
  g.fillStyle = '#0d1a26'; g.fillRect(214, 60, 84, 130); g.fillStyle = '#7fd0ff'; g.font = '600 17px Arial, sans-serif'; g.fillText('15:42', 256, 82); g.fillStyle = '#cfe0ec'; g.font = '14px Arial, sans-serif'; g.fillText('21 °C', 256, 110); g.fillText('412 km', 256, 134); g.fillStyle = '#2fbf5b'; g.fillText('ECO', 256, 164); g.restore();
  // --- écran central : plan de rues stylisé (512,0)-(1024,256)
  g.save(); g.beginPath(); g.rect(512, 0, 512, 256); g.clip(); g.fillStyle = '#10202c'; g.fillRect(512, 0, 512, 256); g.strokeStyle = '#1e5a86'; g.lineWidth = 30; g.beginPath(); g.moveTo(560, -10); g.bezierCurveTo(600, 80, 540, 160, 600, 270); g.stroke(); g.lineWidth = 34; g.beginPath(); g.moveTo(900, -10); g.bezierCurveTo(880, 90, 930, 150, 890, 270); g.stroke();
  g.strokeStyle = '#3b4d5a'; g.lineWidth = 5; for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(620 + k * 32, 0); g.lineTo(608 + k * 32, 256); g.stroke(); } for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(610, 22 + k * 44); g.lineTo(890, 30 + k * 44); g.stroke(); }
  g.strokeStyle = '#39a4ff'; g.lineWidth = 9; g.beginPath(); g.moveTo(744, 256); g.lineTo(740, 160); g.lineTo(804, 162); g.lineTo(800, 28); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(742, 178); g.lineTo(730, 206); g.lineTo(742, 199); g.lineTo(754, 206); g.fill();
  g.fillStyle = 'rgba(6,12,18,.86)'; g.fillRect(512, 214, 512, 42); g.fillStyle = '#dfe9f2'; g.font = '600 20px Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('Presqu\'île   ·   350 m', 536, 236); g.textAlign = 'right'; g.fillText('15:42', 1004, 236); g.restore();
  // --- caractères des plaques : 13 colonnes × 3 rangées, y de 256 à 512
  const cw = N / 13, ch = 256 / 3; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'; [...LETTRES].forEach((l, i) => { const x = (i % 13 + .5) * cw, y = 256 + (Math.floor(i / 13) + 1) * ch - 9; g.save(); g.translate(x, y); g.font = '700 92px "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif'; const w = g.measureText(l).width; g.scale(Math.min(1, 60 / w), 1); g.fillText(l, 0, 0); g.restore(); });
  // --- girouettes : 8 lignes de trois, 341 × 32 chacune, y de 512 à 768, en points
  const p = document.createElement('canvas'); p.width = 256; p.height = 64; const q = p.getContext('2d', { willReadFrequently: true });
  LIGNES.forEach((t, k) => { q.fillStyle = '#000'; q.fillRect(0, 0, 256, 64); q.fillStyle = '#fff'; q.textBaseline = 'middle'; q.textAlign = 'center'; q.font = '700 13px Arial, sans-serif'; const w = q.measureText(t).width; q.save(); q.translate(85, 6.6); q.scale(Math.min(1.25, 164 / w), 1); q.fillText(t, 0, 0); q.restore(); const d = q.getImageData(0, 0, 171, 13).data; for (let y = 0; y < 12; y++) for (let x = 0; x < 170; x++) { const v = d[(y * 171 + x) * 4]; g.fillStyle = v > 105 ? '#ffb02a' : '#140c02'; g.fillRect((k % 3) * 341.33 + x * 2 + .9, 512 + Math.floor(k / 3) * 32 + y * 2.6 + .5, 1.6, 2); } });
  // --- mots, y de 768 à 1024 : POLICE (0..512 × 128), TAXI (512..768 × 128), blanc
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 112px Arial, "Liberation Sans", sans-serif'; g.save(); g.translate(256, 836); g.scale(Math.min(1.2, 490 / g.measureText('POLICE').width), 1.02); g.fillText('POLICE', 0, 0); g.restore(); g.save(); g.translate(640, 836); g.scale(.86, 1); g.fillText('TAXI', 0, 0); g.restore(); g.fillRect(960, 960, 64, 64);
  bas(g);
  tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; return tex;
}
/** Artisans et commerces inventés, peints sur les flancs des utilitaires. */
export const ENSEIGNES = ['VANNIER & FILS · PLOMBERIE', 'LE FOURNIL DES PENTES', 'ÉLECTRICITÉ BROTTEAUX', 'FLEURS DE SERIN', 'ROCHE DÉMÉNAGEMENTS', 'PRIMEURS DU QUAI', 'ATELIER CANUT · MENUISERIE', 'PRESTO COLIS', 'SERRURERIE PERRACHE', 'TRABOULE LOCATION', 'CHAUFFAGE DURAND-FEYZIN', 'AU BON MÂCHON · TRAITEUR'];
/** mots des services : [texte, x, y (depuis le haut de la moitié basse), largeur, hauteur] */
export const MOTS = { ambulance: ['AMBULANCE', 0, 592, 640, 112], pompiers: ['POMPIERS', 640, 592, 384, 112], proprete: ['PROPRETÉ', 0, 712, 512, 104], intervention: ['INTERVENTION', 512, 712, 512, 104] };
function bas(g) {
  const Y = 1024; g.save(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  ENSEIGNES.forEach((t, i) => { g.save(); g.translate(512, Y + i * 48 + 25); g.font = `${i % 3 === 1 ? 'italic 700' : i % 3 ? '700' : '800'} 40px ${i % 4 === 1 ? 'Georgia, "Liberation Serif", serif' : 'Arial, "Liberation Sans", sans-serif'}`; g.scale(Math.min(1.25, 1000 / g.measureText(t).width), 1); g.fillText(t, 0, 0); g.restore(); });
  for (const [t, x, y, l, h] of Object.values(MOTS)) { g.save(); g.translate(x + l / 2, Y + y + h / 2 + 4); g.font = `900 ${Math.round(h * 0.86)}px Arial, "Liberation Sans", sans-serif`; g.scale(Math.min(1.2, (l - 16) / g.measureText(t).width), 1); g.fillText(t, 0, 0); g.restore(); }
  // autocollants : collines et fleuves, « à vendre », damier, étoile, note de musique
  const v = (i, f) => { g.save(); g.translate(i * 192 + 96, Y + 832 + 96); f(); g.restore(); }; g.lineWidth = 9; g.strokeStyle = '#fff'; g.lineCap = 'round';
  v(0, () => { g.beginPath(); g.arc(0, 0, 80, 0, 7); g.stroke(); g.beginPath(); g.moveTo(-70, 25); g.quadraticCurveTo(-35, -55, 0, 10); g.quadraticCurveTo(35, -40, 70, 25); g.stroke(); for (const d of [40, 58]) { g.beginPath(); g.moveTo(-50, d); g.quadraticCurveTo(-20, d - 14, 0, d); g.quadraticCurveTo(24, d + 12, 48, d); g.stroke(); } });
  v(1, () => { g.fillRect(-88, -56, 176, 112); g.fillStyle = '#000'; g.font = '900 40px Arial, sans-serif'; g.fillText('À VENDRE', 0, -14, 164); g.font = '700 26px Arial, sans-serif'; g.fillText('petit prix', 0, 26, 160); g.fillStyle = '#fff'; });
  v(2, () => { for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) g.fillRect(-84 + i * 28, -56 + j * 28, 28, 28); });
  v(3, () => { g.beginPath(); for (let k = 0; k < 10; k++) { const a = Math.PI * k / 5 - Math.PI / 2, r = k % 2 ? 34 : 82; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); });
  v(4, () => { g.beginPath(); g.ellipse(-34, 48, 28, 20, -0.4, 0, 7); g.ellipse(44, 34, 28, 20, -0.4, 0, 7); g.fill(); g.lineWidth = 12; g.beginPath(); g.moveTo(-10, 44); g.lineTo(-10, -56); g.lineTo(68, -70); g.lineTo(68, 30); g.stroke(); });
  g.restore();
}
/** rectangle d'un mot dans l'image, en coordonnées de texture (v vers le haut) */
export const rect = (nom) => { const [, x, y, l, h] = MOTS[nom]; return `vec4( ${(x / 1024).toFixed(5)}, ${(1 - (1024 + y + h) / 2048).toFixed(5)}, ${(l / 1024).toFixed(5)}, ${(h / 2048).toFixed(5)} )`; };
