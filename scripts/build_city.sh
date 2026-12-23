#!/usr/bin/env bash
# Régénère src/city.json à partir des données téléchargées par scripts/fetch_data.sh.
# Prérequis Python : pip install -r tools/requirements.txt
set -euo pipefail
cd "$(dirname "$0")/.."
RAW=data/raw
python3 tools/build_data.py \
  "$RAW/lyon.geojsonseq" \
  "$RAW/UD-Sample-data/GeoJSON/buildings_lyon1.geojson" \
  "$RAW/srtm_N45E004.tif" \
  "$RAW/UD-Sample-data/CityGML/LYON_1ER_BATI_2009-2018_hotel_de_ville/LYON_1ER_47BATI_2018.gml" \
  src/city.json
