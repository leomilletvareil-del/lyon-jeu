// Un dessin fait au crayon (canvas 2D), donné à la carte en octets : Safari relit une toile donnée telle quelle et attend 40 à 220 ms à chaque envoi ; un tableau d'octets n'attend rien.
import * as THREE from 'three';
/** peinture(largeur, hauteur) -> { g (contexte de dessin), T (texture), envoie() } ; envoie() après chaque dessin */
export function peinture(l, h, { anisotropie = 4 } = {}) {
  l = Math.max(1, Math.round(l)); h = Math.max(1, Math.round(h)); const c = document.createElement('canvas'); c.width = l; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }), T = new THREE.DataTexture(new Uint8Array(l * h * 4), l, h); T.flipY = true; T.colorSpace = THREE.SRGBColorSpace; T.magFilter = THREE.LinearFilter; T.minFilter = THREE.LinearMipmapLinearFilter; T.generateMipmaps = true; T.anisotropy = anisotropie;
  return { c, g, T, envoie() { T.image.data.set(g.getImageData(0, 0, l, h).data); T.needsUpdate = true; return T; } };
}
