// La Grande Traboule : quarante et une petites portes, un trousseau. Après la banque, chaque serrure essayée ajoute une porte au passage ; une porte ouverte mène à toutes les autres portes ouvertes.
// Les passages, cours et montées existent vraiment (lieux.js, PORTES) ; ce qu'il y a derrière est inventé. Textes : docs/histoire/scenes/portes.txt.
//   jeu.histoire.portes : { ouvertes, connues, ouvre(n) }      sauvegarde : save.recit.portes = [numéros]
import * as THREE from 'three';
import { PORTES } from './lieux.js';
import { bloc } from './textes.js';
/** ce que chaque mission met sur le chemin : les deux collines d'abord, le milieu ensuite */
const RESEAUX = { h11d: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 32, 33, 34, 35, 36, 37, 38, 39, 40], h15d: [12, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26], h17: [27, 28, 29, 30, 31] };
const JALONS = { 10: 500, 20: 1000, 30: 1500, 40: 4000 }, VUE = 34;

export function creer(jeu, D) {
  const { W, J } = jeu, image = !!jeu.scene?.add && typeof document !== 'undefined', ouvertes = () => ((jeu.save.recit ||= {}).portes ||= []), faites = () => jeu.save.done || {}; let ici = null, t = 0, occupe = false;
  const connues = () => Object.entries(RESEAUX).filter(([k]) => faites()[k]).flatMap(([, l]) => l), attend = (s) => new Promise((ok) => setTimeout(ok, s * 1000));
  /** devant la porte : sur le trottoir, au mur le plus proche ; un peu plus loin quand une traboule du jeu a déjà son entrée là */
  const lieux = new Map(), place = (n) => {
    if (lieux.has(n)) return lieux.get(n); const p = PORTES[n - 1], q = jeu.partie.devant(p.x, p.z); let x = q.x, z = q.z; if (Math.hypot(x - p.x, z - p.z) > 9) { x = p.x; z = p.z; }
    const r = W.reseau.proche(x, z, 30, (e) => !e.b), P = r?.e.pts, dx = P ? P[2] - P[0] : 0, dz = P ? P[3] - P[1] : 1, l = Math.hypot(dx, dz) || 1; const pris = (X, Z) => (jeu.partie.traboules || []).some((T) => [T.a, T.b].some((a) => Math.hypot(a.x - X, a.z - Z) < 3.4)) || (jeu.partie.missions || []).some((d) => d.lieu && Math.hypot(d.lieu.x - X, d.lieu.z - Z) < 6.4); if (pris(x, z)) for (const k of [3.8, -3.8, 5.5, -5.5, 7.5, -7.5, 9.5, -9.5, 12, -12]) { const X = x + (dx / l) * k, Z = z + (dz / l) * k; if (!W.batimentA(X, Z) && W.murs.rayon(x, z, X, Z) > 0.99 && !pris(X, Z)) { x = X; z = Z; break; } }
    let mur = null, bd = 7; for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2, d = W.murs.rayon(x, z, x + Math.sin(a) * 7, z + Math.cos(a) * 7) * 7; if (d < bd) { bd = d; mur = { x: x + Math.sin(a) * d, z: z + Math.cos(a) * d, a: a + Math.PI }; } } const o = { n, nom: p.nom, x, z, y: W.h(x, z), cap: mur ? mur.a : 0, mur: bd < 6.5 ? mur : null }; lieux.set(n, o); return o;
  };
  // ---------- la plaque de laiton : un numéro, à hauteur d'épaule
  let plaque = null; const montre = (p) => {
    if (!image) return; if (!plaque) { const c = document.createElement('canvas'); c.width = c.height = 128; const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.012, 28), new THREE.MeshStandardMaterial({ map: T, roughness: 0.34, metalness: 0.75, emissive: 0xffc35a, emissiveMap: T, emissiveIntensity: 0.35 })); m.castShadow = false; const a = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.014, 8, 48), new THREE.MeshBasicMaterial({ color: 0xd9b45a, transparent: true, opacity: 0.75 })); a.rotation.x = Math.PI / 2; plaque = { c, T, m, a, n: 0 }; jeu.scene.add(m, a); }
    const { c, T, m, a } = plaque; m.visible = a.visible = !!p; if (!p) return; const sue = ouvertes().includes(p.n); if (plaque.n !== p.n + (sue ? 100 : 0)) { plaque.n = p.n + (sue ? 100 : 0); const g = c.getContext('2d'); g.fillStyle = sue ? '#e0b95c' : '#8a7440'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#3a2c12'; g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 55, 0, 7); g.stroke(); g.fillStyle = '#2a1f0c'; g.font = '700 58px Archivo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.translate(64, 67); g.fillText(String(p.n), 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); T.needsUpdate = true; }
    const w = p.mur || { x: p.x, z: p.z, a: p.cap }; m.position.set(w.x + Math.sin(w.a) * 0.03, p.y + 1.55, w.z + Math.cos(w.a) * 0.03); m.rotation.set(Math.PI / 2, 0, -w.a, 'YXZ'); m.rotation.set(0, 0, 0); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(w.a), 0, Math.cos(w.a))); m.rotateY(Math.PI); a.position.set(p.x, p.y + 0.03, p.z); a.visible = !sue;
  };
  const dit = (b) => { const r = bloc('portes', b)?.l; if (r?.length) jeu.dialogues.dis({ cle: r[0].qui, nom: r[0].nom || '', voix: r[0].qui }, r[0].texte, { cle: r[0].cle }); };
  const ouvre = async (p) => { if (occupe) return; occupe = true; try { jeu.marcheur?.r?.joue?.('cherche', { duree: 1.1 }); } catch { /* corps simple */ } jeu.son?.('portiere'); await attend(jeu.instantane ? 0 : 1); const l = ouvertes(); if (!l.includes(p.n)) l.push(p.n); occupe = false; jeu.ui.toast?.(`${p.nom}. Porte ${l.length} sur 41.`, 5); dit('p_' + p.n); jeu.bus.emet('porte', { n: p.n, total: l.length }); jeu.partie.ecrit?.(); const g = JALONS[l.length]; if (g) { jeu.partie.gagne?.(g, `${l.length} portes`); jeu.histoire?.apres('portes', 'jalon_' + l.length, 25); } };
  const passe = async (p) => {
    if (occupe) return; const L = ouvertes().filter((n) => n !== p.n).map(place).map((q) => ({ q, d: Math.hypot(q.x - p.x, q.z - p.z) })).sort((a, b) => a.d - b.d); if (!L.length) { const V = bloc('portes', 'seule').l, r = V.find((v) => v.qui === D.cle) || V[0]; jeu.dialogues.dis({ cle: r.qui, nom: D.courant?.nom || '', voix: r.qui }, r.texte, { cle: r.cle }); return; }
    occupe = true; try { const op = L.slice(0, 7).map(({ q, d }) => ({ cle: String(q.n), texte: q.nom, detail: `${W.lieu(q.x, q.z).quartier || 'Lyon'}, ${d < 950 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`}` })), c = await jeu.ui.choix('Où ressort-on ?', [...op, { cle: 'rester', texte: 'Rester ici' }]); const s = L.find((x) => String(x.q.n) === c); if (!s) return; jeu.bloque?.('porte'); jeu.bus.emet('traboule', { nom: s.q.nom, porte: s.q.n }); await jeu.ui.fondu(s.q.nom, async () => { await jeu.tp(s.q.x, s.q.z, s.q.cap, { pied: true }); jeu.regleHeure?.((jeu.heure + s.d / 4200) % 24, 0); await Promise.race([Promise.resolve(jeu.force?.(J)).catch(() => {}), attend(4)]); jeu.cam.saut = true; }); } finally { jeu.debloque?.('porte'); occupe = false; }
  };
  const inv = { t: 'porte', texte: '', d: 0, priorite: 0.6, action: () => ici && (ouvertes().includes(ici.n) ? passe(ici) : ouvre(ici)) }, ote = jeu.invites.ajoute((j) => { if (!ici || !j.pied || occupe) return null; const d = Math.hypot(ici.x - j.x, ici.z - j.z); if (d > 1.9) return null; inv.d = d; inv.texte = ouvertes().includes(ici.n) ? 'Prendre le passage' : `Essayer la clé ${ici.n}`; return inv; });
  return {
    get ouvertes() { return [...ouvertes()]; }, connues, place, ouvre: (n) => ouvre(place(n)),
    maj(dt) { if ((t -= dt) > 0) return; t = 0.35; if (!J.pied || jeu.partie.m || jeu.interieurs?.courant || !faites().h11d) { if (ici) { ici = null; montre(null); } return; } let b = null, bd = VUE; for (const n of connues()) { const p = PORTES[n - 1]; if (!p || p.x === null || Math.abs(p.x - J.x) > VUE + 9 || Math.abs(p.z - J.z) > VUE + 9) continue; const q = place(n), d = Math.hypot(q.x - J.x, q.z - J.z); if (d < bd) { bd = d; b = q; } } if (b !== ici) { ici = b; } montre(ici); },
    dispose() { ote?.(); if (plaque) { jeu.scene.remove(plaque.m, plaque.a); plaque = null; } },
  };
}
