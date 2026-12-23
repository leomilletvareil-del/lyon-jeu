// Vues décomposées pour régler l'image hors ligne (tools/rendu/etalonne.py) : <vue>-a = tout ; <vue>-b = sans soleil direct ; <vue>-c = sans soleil ni lumière renvoyée par les murs.
// La lumière s'additionne : soleil = a − b, rebond = b − c, ciel et lampes = c. À passer en --js à tools/photo.mjs avec --brut (voir tools/rendu/etalonne.sh).
(() => {
  const jeu = window.__jeu, R = jeu.R, U = R.uniformes, avant = window.__photo; let vue = null;
  window.__photo = async (nom, n = 3) => {
    const m = nom.match(/^(.*)-([abc])$/); if (!m) { vue = null; return avant(nom, n); }
    let o; if (vue !== m[1]) { o = await avant(m[1], n); vue = m[1]; } if (m[2] === 'a') return o || { url: R.renderer.domElement.toDataURL('image/jpeg', .92), triangles: 0, appels: 0 };
    R.ciel.soleil.intensity = 0; U.lySoleilC.value.set(0, 0, 0); if (m[2] === 'c') { U.lyRebond.value.set(0, 0, 0); U.lyRebondDir.value.set(0, 0, 0); }
    R.post.oublie(); for (let i = 0; i < n; i++) R.rend(); const i = R.renderer.info.render; return { url: R.renderer.domElement.toDataURL('image/jpeg', .92), triangles: i.triangles, appels: i.calls };
  };
  return 'décomposition prête';
})()
