#!/usr/bin/env bash
# run-perf.sh <load|stress> <TEST_ID>
# Ejecuta un escenario de k6 contra el stack de docker-compose y deja el resumen en
# results/summary-<TEST_ID>.json (más las series en InfluxDB, visibles en Grafana).
set -euo pipefail
cd "$(dirname "$0")"
SCENARIO=${1:?load|stress}; TEST_ID=${2:?test id}
DB=../prisma/perf.db
export LOT_MIN=$(sqlite3 "$DB" "select min(id) from InventoryLot") LOT_MAX=$(sqlite3 "$DB" "select max(id) from InventoryLot")
export ITEM_MIN=$(sqlite3 "$DB" "select min(id) from InventoryItem") ITEM_MAX=$(sqlite3 "$DB" "select max(id) from InventoryItem")
echo "[$TEST_ID] lotes $LOT_MIN-$LOT_MAX · ítems $ITEM_MIN-$ITEM_MAX · índices: $(sqlite3 "$DB" "select group_concat(name) from sqlite_master where type='index' and tbl_name like 'Inventory%' and name not like 'sqlite_%'")"
date -u +%FT%TZ > "results/$TEST_ID.start"
docker compose run --rm -e TEST_ID="$TEST_ID" ${EXTRA_ENV:-} k6 run --quiet "/scripts/${SCENARIO}_test.js" 2>&1 | tail -60 > "results/$TEST_ID.log" || true
date -u +%FT%TZ > "results/$TEST_ID.end"
cat "results/summary-$TEST_ID.json"
