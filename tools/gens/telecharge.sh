#!/bin/bash
# Télécharge les sources (≈ 1 Go) dans /home/claude/raw/eq_gens : avatars .glb, textures d'origine, reflets et animations FBX. À lancer une seule fois.
D=/home/claude/raw/eq_gens; mkdir -p $D/{avatars,tex,spec,npz,etape,fini,brut}; cd "$(dirname "$0")" || exit 1; ICI=$PWD
for i in $(grep -v agee choisis.txt) police-male-06; do [ -s $D/avatars/$i.glb ] || for n in 1 2 3 4 5 6; do curl -sfL -m 120 -o $D/avatars/$i.glb "https://huggingface.co/datasets/codepawl/rocketbox-avatars-glb/resolve/main/objects/$i/$i.glb" && break; sleep $((n * 5)); done; done
node "$ICI/images.mjs"
[ -d $D/rb ] || git clone -q --filter=blob:none --no-checkout --depth 1 https://github.com/microsoft/Microsoft-Rocketbox.git $D/rb
cd $D/rb && git sparse-checkout set --no-cone '/LICENSE.md' '/Assets/Animations/*' '/Assets/Avatars/*/*/Textures/*specular.tga' && git checkout -q HEAD
python3 "$ICI/reflets.py"; for m in 'm_*' 'f_*'; do "$ICI/../verrou.sh" python3 "$ICI/anims_lit.py" "$m"; done
for p in 0 1 2 3 4; do python3 "$ICI/_grappes.py" $p; done
