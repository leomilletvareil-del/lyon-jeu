#!/bin/bash
# Commerces de Lyon du jour, sur un serveur Overpass public (OpenStreetMap, ODbL) : quatre requêtes modestes, 3 Mo, une seule fois. Pour rafraîchir : effacer /home/claude/raw/eq_devantures/osm_neuf/*.json et relancer.
#   bash tools/devantures/overpass.sh && python3 tools/devantures/sources.py osm
mkdir -p /home/claude/raw/eq_devantures/osm_neuf
cd /home/claude/raw/eq_devantures/osm_neuf
S=https://maps.mail.ru/osm/tools/overpass/api/interpreter; B='45.7065,4.7700,45.8095,4.9000'
A='^(restaurant|cafe|bar|pub|fast_food|bank|pharmacy|post_office|cinema|theatre|ice_cream|nightclub|library|clinic|dentist|doctors|veterinary|driving_school|police|bureau_de_change|marketplace|arts_centre|kindergarten|school|college|social_facility|community_centre|townhall|biergarten|food_court|hookah_lounge|lounge|coworking_space|music_school|language_school|dojo|studio|childcare|car_rental|money_transfer|internet_cafe|payment_centre|casino|gambling|events_venue|social_centre|training|prep_school|dancing_school|swingerclub|stripclub|crematorium|funeral_hall|motorcycle_rental|vehicle_inspection|animal_shelter|conference_centre|kiosk)$'
req() { [ -s "$1.json" ] && return; curl -s -m 280 --compressed -o "$1.tmp" -w "$1 %{http_code} %{time_total}s %{size_download} octets %{errormsg}\n" -A "lyon-jeu/1.0 (outil hors ligne)" --data-urlencode "data=$2" "$S" && tail -c 5 "$1.tmp" | grep -q '}' && mv "$1.tmp" "$1.json"; sleep 8; }
req commerces "[out:json][timeout:240][maxsize:402653184];(nwr[shop]($B);nwr[craft]($B);nwr[office]($B);nwr[healthcare]($B);nwr[club]($B););out meta geom;"
req lieux "[out:json][timeout:240][maxsize:402653184];(nwr[amenity~\"$A\"]($B);nwr[tourism~\"^(hotel|hostel|guest_house|museum|gallery)$\"]($B);nwr[leisure~\"^(fitness_centre|escape_game|dance|amusement_arcade|bowling_alley|sauna|tanning_salon|adult_gaming_centre|outdoor_seating)$\"]($B);nwr[building=kiosk]($B);nwr[street_vendor]($B););out meta geom;"
req fermes "[out:json][timeout:240][maxsize:402653184];(nwr[~\"^(disused|was|abandoned):(shop|amenity|office|craft)$\"~\".\"]($B););out meta geom;"
req passages "[out:json][timeout:240][maxsize:402653184];(way[highway][covered]($B);way[highway][tunnel=building_passage]($B);way[highway][indoor=yes]($B);way[highway=corridor]($B););out meta geom;"
