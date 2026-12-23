// Sommaire de la ville : quels secteurs existent, couche par couche (public/ville/index.json, fait par tools/index_ville.py).
export async function chargeIndex(base = '') {
  const d = await fetch(base + 'ville/index.json').then((r) => (r.ok ? r.json() : null)).catch(() => null); const t = {};
  for (const c in d?.couches || {}) t[c] = new Map(Object.entries(d.couches[c]));
  return {
    present: !!d, version: d?.version || 0,
    /** ce secteur a-t-il un fichier dans cette couche ? */
    a: (couche, I, J) => !!t[couche]?.has(I + '_' + J),
    octets: (couche, I, J) => t[couche]?.get(I + '_' + J) || 0,
    /** [[I, J], …] */
    secteurs: (couche) => [...(t[couche]?.keys() || [])].map((k) => k.split('_').map(Number)),
  };
}
