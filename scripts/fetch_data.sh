#!/usr/bin/env bash
# Télécharge les données brutes nécessaires pour régénérer src/city.json (environ 600 Mo, à faire une seule fois).
# Prérequis : curl, git, osmium-tool (macOS : brew install osmium-tool ; Ubuntu : sudo apt install osmium-tool).
# Le fichier OpenStreetMap peut être remplacé par un miroir : OSM_URL=... bash scripts/fetch_data.sh
set -euo pipefail
cd "$(dirname "$0")/.."
RAW=data/raw
mkdir -p "$RAW"

OSM_URL="${OSM_URL:-https://download.geofabrik.de/europe/france/rhone-alpes-latest.osm.pbf}"
SRTM_URL="${SRTM_URL:-https://huggingface.co/datasets/allenai/srtm-global-void-filled/resolve/main/N45/SRTM3N45E004V2.tif}"
BBOX="4.8120,45.7480,4.8500,45.7800"   # Presqu'île, Vieux Lyon, Fourvière, Croix-Rousse

echo "1/4 OpenStreetMap, région Rhône-Alpes"
[ -s "$RAW/rhone-alpes.osm.pbf" ] || curl -L --fail -o "$RAW/rhone-alpes.osm.pbf" "$OSM_URL"

echo "2/4 Découpe du centre de Lyon"
osmium extract -b "$BBOX" --strategy smart -O -o "$RAW/lyon.osm.pbf" "$RAW/rhone-alpes.osm.pbf"
osmium export "$RAW/lyon.osm.pbf" -O -f geojsonseq --add-unique-id=type_id -o "$RAW/lyon.geojsonseq"

echo "3/4 Relief NASA SRTM (dalle N45 E004)"
[ -s "$RAW/srtm_N45E004.tif" ] || curl -L --fail -o "$RAW/srtm_N45E004.tif" "$SRTM_URL"

echo "4/4 Hauteurs IGN BD TOPO et maquette 3D des Terreaux (dépôt VCityTeam/UD-Sample-data)"
if [ ! -d "$RAW/UD-Sample-data/.git" ]; then
  GIT_LFS_SKIP_SMUDGE=1 git clone --depth 1 --filter=blob:none --no-checkout https://github.com/VCityTeam/UD-Sample-data.git "$RAW/UD-Sample-data"
fi
git -C "$RAW/UD-Sample-data" checkout HEAD -- \
  GeoJSON/buildings_lyon1.geojson \
  "CityGML/LYON_1ER_BATI_2009-2018_hotel_de_ville/LYON_1ER_47BATI_2018.gml"

echo "Données prêtes dans $RAW. Étape suivante : npm run data:build"
