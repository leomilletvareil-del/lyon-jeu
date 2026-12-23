#!/bin/bash
# Lance un essai sans navigateur : tools/gens/essai.sh marche [arguments]   (assemble tools/gens/essais/marche.mjs et l'exécute sous Node)
cd "$(dirname "$0")/../.." || exit 1; n=$1; shift; o=tools/gens/_essai-$n-$$.mjs; trap 'rm -f "$o"' EXIT
npx esbuild "tools/gens/essais/$n.mjs" --bundle --platform=node --format=esm --external:three --external:three/* --external:sharp --outfile="$o" --log-level=error --banner:js="import{createRequire as __cr}from'node:module';const require=__cr('$PWD/package.json');" || exit 1
LYON_RAC=$PWD node ${PROF:+--cpu-prof --cpu-prof-dir=/tmp/prof} "$o" "$@"
