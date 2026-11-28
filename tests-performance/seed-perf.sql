-- seed-perf.sql — Volumen de datos representativo de ~2 años de operación de Xuchil
-- para las pruebas de rendimiento. Se aplica sobre una BD ya sembrada con los seeds demo.
--   19 ítems de inventario (8 materias primas + 11 variantes)
--   20 000 lotes (≈1 050 por ítem)            → InventoryLot
--   400 000 movimientos (20 por lote)        → InventoryMovement
--   300 pedidos con 2 artículos cada uno     → Order / OrderItem
-- Las fechas se guardan como milisegundos epoch (formato de Prisma en SQLite).
PRAGMA journal_mode = WAL;
BEGIN;
DELETE FROM InventoryMovement; DELETE FROM StepMaterialUsage; DELETE FROM InventoryLot; DELETE FROM InventoryItem;
DELETE FROM OrderItem; DELETE FROM "Order";

INSERT INTO InventoryItem (itemType, rawMaterialId, defaultUnitId)
  SELECT 'RAW', id, defaultUnitId FROM RawMaterial;
INSERT INTO InventoryItem (itemType, productVariantId, defaultUnitId)
  SELECT 'PRODUCT', id, defaultUnitId FROM ProductVariant;

CREATE TEMP TABLE it AS SELECT row_number() OVER (ORDER BY id) - 1 AS rn, id FROM InventoryItem;
CREATE TEMP TABLE pv AS SELECT row_number() OVER (ORDER BY id) - 1 AS rn, id FROM ProductVariant;

WITH RECURSIVE seq(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM seq WHERE n < 20000)
INSERT INTO InventoryLot (inventoryItemId, lotCode, qtyOnHand, unitId, receivedAt)
  SELECT it.id,
         'LOT-' || printf('%06d', n),
         round(abs(random() % 5000) / 100.0, 2),
         1,
         1735689600000 + n * 3600000           -- desde 2025-01-01, un lote por hora
  FROM seq JOIN it ON it.rn = n % (SELECT count(*) FROM it);

WITH RECURSIVE seq(n) AS (SELECT 0 UNION ALL SELECT n + 1 FROM seq WHERE n < 399999)
INSERT INTO InventoryMovement (inventoryLotId, direction, qty, unitId, reason, note, movedAt)
  SELECT (n % 20000) + (SELECT min(id) FROM InventoryLot),
         CASE WHEN n < 20000 THEN 'IN' ELSE 'OUT' END,
         round(abs(random() % 300) / 100.0, 2),
         1,
         CASE WHEN n < 20000 THEN 'PURCHASE' ELSE 'CONSUMPTION_STEP' END,
         'mov-perf-' || n,
         1735689600000 + n * 150000
  FROM seq;

WITH RECURSIVE seq(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM seq WHERE n < 300)
INSERT INTO "Order" (clientName, addressText, deliveryDate, deliveryVariant, status)
  SELECT 'Cliente ' || n, 'Dirección ' || n, 1767225600000 + n * 86400000,
         CASE n % 3 WHEN 0 THEN 'MAIL' WHEN 1 THEN 'PERSONAL' ELSE 'CONSIGNMENT' END,
         CASE WHEN n % 10 = 0 THEN 'DELIVERED' ELSE 'SCHEDULED' END
  FROM seq;
INSERT INTO OrderItem (orderId, productVariantId, quantity, unitId)
  SELECT o.id, pv.id, 1 + o.id % 7, 5 FROM "Order" o JOIN pv ON pv.rn = o.id % (SELECT count(*) FROM pv)
  UNION ALL
  SELECT o.id, pv.id, 2, 5 FROM "Order" o JOIN pv ON pv.rn = (o.id + 3) % (SELECT count(*) FROM pv);
COMMIT;
ANALYZE;
SELECT 'items', count(*) FROM InventoryItem UNION ALL SELECT 'lots', count(*) FROM InventoryLot
UNION ALL SELECT 'movements', count(*) FROM InventoryMovement UNION ALL SELECT 'orders', count(*) FROM "Order";
