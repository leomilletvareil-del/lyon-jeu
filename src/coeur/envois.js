// Compte ce qui part vers la carte graphique (images et formes), appel par appel, sans rien changer aux appels. La file de travail (flux.js) s'en sert : quand assez d'octets sont partis dans une image, le reste attend la suivante.
//   compteEnvois(gl, flux)      flux.envoye : octets partis depuis le dernier tour de la file
const src = (i) => (i ? (i.width || i.videoWidth || 0) * (i.height || i.videoHeight || 0) * 4 : 0);
const TAILLE = {
  texSubImage2D: (a) => (a.length < 9 ? src(a[6]) : a[4] * a[5] * 4), texImage2D: (a) => (a.length < 9 ? src(a[5]) : a[8] ? a[3] * a[4] * 4 : 0), texSubImage3D: (a) => a[5] * a[6] * a[7] * 4,
  compressedTexSubImage2D: (a) => a[4] * a[5] * 0.75, compressedTexSubImage3D: (a) => a[5] * a[6] * a[7] * 0.75,
  bufferData: (a) => a[1]?.byteLength || 0, bufferSubData: (a) => (a[4] ? a[4] * (a[2].BYTES_PER_ELEMENT || 1) : a[2]?.byteLength || 0),
};
export function compteEnvois(gl, flux) {
  if (!gl || gl.__compte) return; try { gl.__compte = true; for (const nom in TAILLE) { const o = gl[nom], t = TAILLE[nom]; if (typeof o !== 'function') continue; gl[nom] = function () { flux.envoye += t(arguments) || 0; return o.apply(gl, arguments); }; } } catch (e) { console.warn('[envois]', e.message); }
}
