#!/bin/bash
# Machine de la ferme : dessin 3D sans carte graphique par lavapipe (Mesa), comme sur notre serveur. SwiftShader, le secours de Chromium, refuse les grosses réserves d'images du niveau haut.
set -e
sudo apt-get install -y -qq --no-install-recommends mesa-vulkan-drivers >/dev/null 2>&1 || { sudo apt-get update -qq; sudo apt-get install -y -qq --no-install-recommends mesa-vulkan-drivers >/dev/null; }
ls /usr/share/vulkan/icd.d/
for b in ~/.cache/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell ~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome; do
  [ -e "$b" ] || continue; [ -e "$b.vrai" ] || mv "$b" "$b.vrai"
  cat > "$b" <<'X'
#!/bin/bash
a=(); for x in "$@"; do case "$x" in --use-angle=*|--use-gl=*|--enable-unsafe-swiftshader|--disable-dev-shm-usage) ;; *) a+=("$x");; esac; done
export VK_ICD_FILENAMES=$(ls /usr/share/vulkan/icd.d/lvp_icd*.json | head -1)
exec "$0.vrai" --use-angle=vulkan --ignore-gpu-blocklist --disable-gpu-compositing --disable-gpu-rasterization --disable-gpu-watchdog "${a[@]}"
X
  chmod +x "$b"; echo "habillé : $b"
done
