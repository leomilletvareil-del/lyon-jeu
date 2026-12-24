#!/bin/bash
# tools/activites/film.sh petanque [--contre dede] [--mode vise] [--de s] [--pas s] [--n images] : planche shots/gens/film/act_<nom>.jpg
cd "$(dirname "$0")/../.." || exit 1; o=tools/activites/_film-$$.mjs; trap 'rm -f "$o"' EXIT
node tools/gens/_assemble.mjs tools/activites/film.mjs "$o" || exit 1
LYON_RAC=$PWD node "$o" "$@"
