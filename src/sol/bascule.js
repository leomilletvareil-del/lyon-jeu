// Nouveau sol, nouveaux arbres, nouveau mobilier (un paquet par secteur, tirés du plan topographique) : en service dès que l'équipe RUES a posé `public/ville/sol/bascule_0_0.json`
// (vu par le sommaire) et que les 30 secteurs du centre existent. Pour les essais, dans l'adresse de la page : ?rues=1 garde l'ancien, ?rues=2 force le nouveau.
export function neuf(ctx) {
  const q = typeof location === 'object' && location ? new URLSearchParams(location.search).get('rues') : null; if (q) return q === '2';
  if (!ctx.index?.a?.('sol/bascule', 0, 0)) return false;
  for (const c of ['sol/t', 'sol/m', 'sol/v']) for (let I = 0; I < 5; I++) for (let J = 0; J < 6; J++) if (!ctx.index.a(c, I, J)) return false;
  return true;
}
