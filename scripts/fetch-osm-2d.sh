#!/usr/bin/env bash
# Downloads OpenStreetMap data for UBC Point Grey campus + surroundings (ODbL).
set -euo pipefail
BBOX="49.2420,-123.2690,49.2800,-123.2240"   # south,west,north,east
OUT="$(dirname "$0")/../data/ubc-osm-2d.json"
QUERY="[out:json][timeout:120];
(
  way[building](${BBOX});
  relation[building](${BBOX});
  way[highway](${BBOX});
  way[natural](${BBOX});
  relation[natural](${BBOX});
  way[landuse](${BBOX});
  relation[landuse](${BBOX});
  way[leisure](${BBOX});
  relation[leisure](${BBOX});
  way[waterway](${BBOX});
  way[amenity=parking](${BBOX});
  node[natural=tree](${BBOX});
  node[amenity~\"^(cafe|restaurant|fast_food|library|bus_station|bicycle_parking)$\"](${BBOX});
  node[public_transport=station](${BBOX});
);
out geom;"
curl -sS --fail -A "hackathon-map-builder/1.0" --data-urlencode "data=${QUERY}" https://overpass-api.de/api/interpreter -o "$OUT"
echo "wrote $OUT ($(wc -c < "$OUT") bytes)"
