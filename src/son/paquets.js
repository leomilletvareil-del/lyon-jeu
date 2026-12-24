// Paquets de sons : « VXL1 » + fiche JSON + petits MP3 mis bout à bout (fabriqués par tools/son/voix/paquets.py et tools/son/bruits/banque.py).
// On garde le fichier compressé ; chaque son se décode seul, juste avant de servir : jamais une mission entière décodée en mémoire.
const texte = new TextDecoder();
export const AVANCE = 0.045;                                     // silence que tout décodeur MP3 ajoute au début

export class Paquets {
  constructor(jeu, base, { gardes = 4, decodes = 26 } = {}) { this.jeu = jeu; this.base = base; this.l = new Map(); this.b = new Map(); this.gardes = gardes; this.decodes = decodes; }
  /** promesse du paquet { r: { clé: [début, octets, durée ms, lèvres, manière] }, oct } ; null s'il manque */
  ouvre(nom, priorite = 1) {
    let p = this.l.get(nom); if (p) { this.l.delete(nom); this.l.set(nom, p); return p.p; }
    p = { v: null }; p.p = this.charge(nom, priorite).then((v) => { p.v = v; return v; }, (e) => { console.warn(`[son] paquet ${nom} :`, e.message); this.l.delete(nom); return null; }); this.l.set(nom, p);
    if (this.l.size > this.gardes) for (const [k, q] of this.l) { if (this.l.size <= this.gardes) break; if (q.v && !q.tient && k !== nom) this.l.delete(k); } return p.p;
  }
  async charge(nom, priorite) {
    const url = `${this.base}${nom}.vx`, F = this.jeu.flux, o = F?.telecharge ? await F.telecharge(url, { priorite }) : await fetch(url).then((r) => { if (!r.ok) throw new Error(`${url} : ${r.status}`); return r.arrayBuffer(); });
    const t = new DataView(o); if (t.getUint32(0, false) !== 0x56584c31) throw new Error('ce n’est pas un paquet de sons'); const n = t.getUint32(4, true), j = JSON.parse(texte.decode(new Uint8Array(o, 8, n))); return { nom, r: j.r, info: j, oct: o, d: 8 + n };
  }
  /** déjà là ? (sans attendre) */
  pret(nom) { return this.l.get(nom)?.v || null; }
  /** ne libère pas ce paquet tant qu'on ne l'a pas relâché */
  tient(nom, oui = true) { const p = this.l.get(nom); if (p) p.tient = oui; }
  /** sur téléphone, on décode à 24 kHz (la cadence d'origine des voix) : moitié moins de mémoire, même son dans un petit haut-parleur */
  decodeur(ac) { if (this.jeu.niveau !== 'legere' && !this.jeu.mobile) return ac; if (Paquets.petit === undefined) try { const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; Paquets.petit = new O(1, 64, 24000); } catch { Paquets.petit = null; } return Paquets.petit || ac; }
  /** promesse d'un AudioBuffer */
  decode(ac, nom, cle) {
    const id = nom + '/' + cle; let p = this.b.get(id); if (p) { this.b.delete(id); this.b.set(id, p); return p; }
    p = this.ouvre(nom).then((P) => { const f = P?.r[cle]; if (!f) return null; const s = P.oct.slice(P.d + f[0], P.d + f[0] + f[1]); return new Promise((ok, ko) => { const q = this.decodeur(ac).decodeAudioData(s, ok, ko); q?.catch?.(ko); }); }).catch((e) => { console.warn(`[son] ${id} illisible :`, e?.message || e); this.b.delete(id); return null; });
    this.b.set(id, p); while (this.b.size > this.decodes) this.b.delete(this.b.keys().next().value); return p;
  }
}
