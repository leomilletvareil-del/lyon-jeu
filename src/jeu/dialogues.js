// Répliques jouées pendant l'action : une file, une à la fois, sous-titrées. L'équipe SON écoute « parle » et peut régler e.duree ou e.fin (promesse).
export const dureeDe = (t) => 0.95 + String(t).length * 0.058;
const OUIE = 18;                                                 // un passant ou un policier qui parle plus loin que cela n'est pas sous-titré
export class Dialogues {
  constructor(jeu) {
    this.jeu = jeu; this.file = []; this.c = null; this.t = 0; this.propre = false; this.levres = null;
    // paroles dites sans passer par ici (acteur.parle : passants, policiers, voleurs) : sous-titrées si on est assez près et si aucune réplique n'est en cours
    jeu.bus.on('parle', (e) => { if (this.propre || this.c || !e.texte || jeu.sceneActive) return; const a = e.acteur || (e.qui && typeof e.qui === 'object' ? e.qui : null); if (!a || Math.hypot(a.x - jeu.J.x, a.z - jeu.J.z) > OUIE) return; e.acteur = a; jeu.ui.sousTitre(e.nom || '', e.texte, (e.duree || dureeDe(e.texte)) + 0.2); });
  }
  /** qui : { cle, nom, acteur, voix } ; cle (options) = clé du fichier son ; renvoie la réplique, dont `fini` passe à vrai */
  dis(qui, texte, { voix = qui.voix, duree, urgent = false, cle = null, jeu = null } = {}) { const l = { qui, texte, voix, duree, cle, jeu, fini: false }; if (urgent) { this.coupe(); this.file.unshift(l); } else this.file.push(l); return l; }
  coupe() { if (this.c) { this.c.fini = true; this.c = null; this.bouche(null); this.jeu.ui.sousTitre(null); this.jeu.bus.emet('silence', {}); } }
  /** oublie ce qui reste à dire ; net : coupe aussi la phrase en cours */
  tais(net = false) { if (net) this.coupe(); for (const l of this.file) l.fini = true; this.file.length = 0; }
  vide() { this.tais(true); }
  get occupe() { return !!this.c || this.file.length > 0; }
  /** les lèvres du joueur, quand c'est lui qui parle */
  bouche(l) { if (this.levres) { this.levres.parle = false; this.levres = null; } if (!l || l.qui.acteur) return; const j = this.jeu, k = l.qui.cle; if (k !== 'moi' && (!k || k !== j.personnages?.courant?.cle)) return; this.levres = j.marcheur?.r?.fig || null; if (this.levres) this.levres.parle = true; }
  maj(dt) {
    if (this.c) { this.t -= dt; if (this.t > 0 || this.c.attend) return; this.c.fini = true; this.c = null; this.bouche(null); this.repos = 0.14; } if (this.repos > 0 && (this.repos -= dt) > 0) return; const l = this.file.shift(); if (!l) return;
    const e = { qui: l.qui.cle || null, nom: l.qui.nom, acteur: l.qui.acteur || null, texte: l.texte, voix: l.voix, cle: l.cle, jeu: l.jeu, duree: l.duree ?? dureeDe(l.texte), fin: null }; this.propre = true; this.jeu.bus.emet('parle', e); this.propre = false; this.c = l; this.t = e.duree; if (e.fin?.then) { l.attend = true; e.fin.finally(() => { l.attend = false; this.t = 0; }); }
    this.jeu.ui.sousTitre(l.qui.nom, l.texte, e.duree + 0.3); this.bouche(l); if (l.qui.acteur?.parle) this.jeu.bus.sans('parle', () => l.qui.acteur.parle(l.texte, { voix: l.voix, duree: e.duree }));
  }
}
