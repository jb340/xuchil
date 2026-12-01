# Auditoría de Calidad 360° — Xuchil

[← 4. Resultados de Rendimiento y Observabilidad](../04-rendimiento-observabilidad/README.md) · [Índice del reporte](../../README.md) · [8. Matriz de Calidad del Producto (ISO/IEC 25010) →](../08-matriz-iso25010/README.md)

---

## 5. Diagnóstico de Cuello de Botella y Refactorización

**Síntoma.** La CPU de la app se satura al 100 % con ~45 req/s y la latencia se degrada de forma lineal con los VUs. Como el P95 sube por igual en todos los endpoints, el origen es **contención de CPU** (cola en el *event loop*), no un endpoint aislado lento.

**Causa raíz.** `GET /api/inventory/lots/:id/movements` ejecuta:

```sql
SELECT … FROM InventoryMovement WHERE inventoryLotId = ? ORDER BY movedAt DESC
```

**SQLite no crea índices para las llaves foráneas**, y el esquema Prisma no declaraba `@@index` en `InventoryMovement`, `InventoryLot` ni `InventoryItem`. El plan de ejecución lo confirma:

```
ANTES                                     DESPUÉS
|--SCAN InventoryMovement                 `--SEARCH InventoryMovement USING INDEX
`--USE TEMP B-TREE FOR ORDER BY              InventoryMovement_inventoryLotId_movedAt_idx (inventoryLotId=?)
   (26.5 ms en sqlite3, 400 000 filas)       (0.05 ms)
```

Cada petición recorría las 400 mil filas para devolver 20. Por la ley de utilización, este endpoint consumía el **66 % del tiempo de CPU** del perfil operativo. El mismo problema afecta al consumo FIFO (`consumeForStep`, lotes por ítem), a la entrega de pedidos (lotes por variante) y a la reversión (movimientos por `relatedOrderId`).

**Commit de mejora técnica** — `2221863 perf(db): índices en llaves foráneas de inventario`, aplicado en `prisma/schema.prisma`:

```prisma
model InventoryItem     { … @@index([rawMaterialId])  @@index([productVariantId]) }
model InventoryLot      { … @@index([inventoryItemId, receivedAt]) }      // filtro + orden FIFO
model InventoryMovement { … @@index([inventoryLotId, movedAt])            // filtro + ORDER BY (cubre el sort)
                            @@index([relatedOrderId])  @@index([relatedProcessRunId]) }
```

El índice compuesto `(inventoryLotId, movedAt)` resuelve el filtro **y** el ordenamiento, porque SQLite lo recorre en orden inverso. Por eso desaparece el B-tree temporal.

**Validación cuantitativa (después).** Ver [§4.4, punto 5](../04-rendimiento-observabilidad/README.md). En el estrés, el punto de quiebre por errores se desplazó de **100–200 VUs a 300–400 VUs** ([stages-stress-after.json](../../tests-performance/results/stages-stress-after.json)):

| Escalón de VUs | 0→50 | 50→100 | 100→200 | 200→300 | 300→400 |
|---|---|---|---|---|---|
| R (req/s) | 45.8 | **76.9** | 72.2 | 72.8 | 67.0 |
| P95 (ms) | 214 | 1 072 | 2 688 | 4 010 | 5 001 |
| Error % | 0 | 0 | 0 | 0 | **12.8** |

![Grafana — estrés después](../../tests-performance/screenshots/grafana-stress-after.png)

![Grafana — carga después](../../tests-performance/screenshots/grafana-load-after.png)

**Cuellos de botella residuales** (siguiente iteración), medidos en serie después del cambio ([serial-latency-after.txt](../../tests-performance/results/serial-latency-after.txt)):
1. `GET /api/inventory/items/:id`: 42 ms y **200 KB**, porque devuelve todos los lotes del ítem (incluidos los agotados) sin paginar. Recomendación: filtrar `qtyOnHand > 0` y paginar.
2. `GET /api/orders`: 28 ms y **266 KB**, porque devuelve todo el historial no cancelado. Recomendación: paginar o filtrar por rango de fechas.
3. Con 1 vCPU, el costo fijo de Next.js por petición (~2.5 ms incluso en `/api/health`) limita la capacidad a ~80 req/s. Para crecer hace falta escalar horizontalmente; en ese escenario, SQLite (un solo escritor) deja de ser opción y conviene PostgreSQL, como en producción.


---

[← 4. Resultados de Rendimiento y Observabilidad](../04-rendimiento-observabilidad/README.md) · [Índice del reporte](../../README.md) · [8. Matriz de Calidad del Producto (ISO/IEC 25010) →](../08-matriz-iso25010/README.md)
