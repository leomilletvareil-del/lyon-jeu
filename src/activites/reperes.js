// Ce que d'autres équipes ont déjà fait et qu'il fallait montrer sur la carte (stand de tir), et les rumeurs du coiffeur, qui mènent toutes quelque part.
import { auHasard } from './noyau.js';
const MEDAILLE = ['', 'bronze', 'argent', 'or'];
export function creer(jeu, A) {
  const S = { dites: [] };
  const stand = () => { const B = jeu.armes?.boutique, L = B?.epreuves || [], n = L.filter((e) => B.records?.[e.cle]?.medaille).length, or = L.filter((e) => B.records?.[e.cle]?.medaille === 3).length; return `Au sous-sol : ${L.length || 5} épreuves, arme et balles prêtées. ${n ? `${n} médaille${n > 1 ? 's' : ''}${or ? `, dont ${or} en or` : ''}.` : 'La médaille paie, et le vendeur te sort ses belles pièces.'}`; }; void MEDAILLE;
  const RUMEURS = [
    { cle: 'muet', si: () => !A.records.muet, dit: 'Un muet joue aux boules la nuit, place Colbert. Il ne perd pas. Il ne s’en vante pas non plus.' },
    { cle: 'louche', si: () => !A.get('biens')?.S.c.louche, dit: 'Le local des Terreaux est à vendre. Le petit. Celui qui sent déjà la soupe.' },
    { cle: 'tramassac', si: () => !A.get('biens')?.S.c.pas_perdu, dit: 'Rue Tramassac, un cordonnier pour neuf cents euros. À ce prix-là, il y a la colle avec.' },
    { cle: 'odile', dit: 'Odile Baryté, la rédactrice de « De Traviole ». Elle renvoie les photos floues à leur auteur. Encadrées.' },
    { cle: 'nadege', dit: 'La Nadège Toupie, qui court la nuit sur les quais. Elle n’a pas de rétroviseurs. Elle dit que ça l’attristait.' },
    { cle: 'lumignon', si: () => !!A.get('collections')?.indice, dit: () => A.get('collections').indice() },
  ];
  A.rumeur = () => { const L = RUMEURS.filter((r) => (!r.si || r.si()) && !S.dites.includes(r.cle)); if (!L.length) { S.dites = []; return null; } const r = auHasard(L); S.dites.push(r.cle); return typeof r.dit === 'function' ? r.dit() : r.dit; };
  jeu.bus.une('pret', () => { for (const [cle, ou] of [['quincaillerie', 'Quincaillerie Grenaille'], ['armurerie_beraud', 'Armurerie Béraud']]) { const q = A.porte(cle); if (q && jeu.armes?.boutique) A.epingle({ cle: 'stand_' + cle, x: q.x, z: q.z, ic: 'cible', nom: `Stand de tir, ${ou}`, sous: stand, halo: 0 }); } });
  return { rumeurs: RUMEURS, sauve: () => S, charge: (o) => Object.assign(S, o) };
}
