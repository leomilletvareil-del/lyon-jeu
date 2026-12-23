// Ce que partagent le moteur des récits et ses verbes.
export class Echec extends Error {}
/** valeur sur laquelle on peut faire yield* : attend que fini() soit vrai */
export const attente = (fini, valeur) => ({ get fini() { return fini(); }, *[Symbol.iterator]() { while (!fini()) yield; return typeof valeur === 'function' ? valeur() : valeur; } });

/** personnages connus par leur clé : { nom, couleur, avatar, habits, voix } */
export const GENS = {
  mado: { nom: 'Mado', couleur: '#6b5560' }, karim: { nom: 'Karim, central taxi', couleur: '#5a6272' }, ines: { nom: 'Inès, éditrice', couleur: '#476585' }, paulo: { nom: 'Paulo, garagiste', couleur: '#4f6a60' }, leon: { nom: 'Monsieur Léon', couleur: '#5f5a78' }, ben: { nom: 'Ben', couleur: '#4b6470' }, client: { nom: 'Client', couleur: '#737a84' }, inconnu: { nom: 'Numéro masqué', couleur: '#3a414c' },
};
/** réponse des verbes qui n'ont rien à attendre */
export const RIEN = attente(() => true);
