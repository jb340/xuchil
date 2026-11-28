# Acoplamiento (CBO) y cohesión (LCOM4) — backend

Módulos: **51** · CBO promedio: **6.33** · CBO-datos promedio: **1.39** · módulos con LCOM4 > 1: **16**

| Módulo | LOC | Fn | Ca | Ce(int) | Ce(ext) | **CBO** | Entidades Prisma | I | LCOM4 |
|---|---|---|---|---|---|---|---|---|---|
| `lib/db.ts` | 13 | 0 | 38 | 0 | 1 | **39** | 0  | 0 | 0 |
| `utils/responses.ts` | 22 | 4 | 36 | 0 | 2 | **38** | 0  | 0 | 4 |
| `lib/session.ts` | 143 | 7 | 23 | 1 | 3 | **27** | 1 (authUser) | 0.04 | 2 |
| `lib/schemas.ts` | 293 | 3 | 17 | 0 | 1 | **18** | 0  | 0 | 1 |
| `app/api/step-executions/[stepId]/[action]/route.ts` | 275 | 1 | 0 | 5 | 3 | **8** | 3 (processPause, processRun, stepExecution) | 1 | 1 |
| `app/api/raw-materials/route.ts` | 95 | 2 | 0 | 4 | 3 | **7** | 4 (inventoryItem, inventoryLot, inventoryMovement, rawMaterial) | 1 | 2 |
| `app/api/process-runs/route.ts` | 63 | 1 | 0 | 4 | 3 | **7** | 2 (processRun, processTemplate) | 1 | 1 |
| `app/api/product-variants/route.ts` | 133 | 2 | 0 | 4 | 2 | **6** | 4 (inventoryItem, inventoryLot, inventoryMovement, productVariant) | 1 | 2 |
| `app/api/process-runs/[id]/reserve/route.ts` | 104 | 1 | 0 | 4 | 2 | **6** | 3 (materialReservation, processRun, unit) | 1 | 1 |
| `app/api/users/route.ts` | 246 | 5 | 0 | 3 | 3 | **6** | 2 (authUser, role) | 1 | 2 |
| `app/api/orders/[id]/status/route.ts` | 190 | 1 | 0 | 2 | 3 | **5** | 4 (inventoryLot, inventoryMovement, order, unit) | 1 | 1 |
| `app/api/inventory/items/[id]/restock/route.ts` | 93 | 1 | 0 | 3 | 2 | **5** | 3 (inventoryItem, inventoryLot, inventoryMovement) | 1 | 1 |
| `app/api/orders/[id]/route.ts` | 107 | 3 | 0 | 4 | 1 | **5** | 2 (order, orderItem) | 1 | 3 |
| `app/api/process-templates/create-with-steps/route.ts` | 82 | 1 | 0 | 4 | 1 | **5** | 2 (processTemplate, productVariant) | 1 | 1 |
| `app/api/template-steps/[id]/route.ts` | 98 | 2 | 0 | 4 | 1 | **5** | 2 (stepRequiredMaterial, templateStep) | 1 | 2 |
| `app/api/users/me/route.ts` | 51 | 2 | 0 | 4 | 1 | **5** | 2 (authUser, worker) | 1 | 2 |
| `app/api/auth/login/route.ts` | 63 | 1 | 0 | 3 | 2 | **5** | 1 (authUser) | 1 | 1 |
| `app/api/inventory/adjustments/route.ts` | 43 | 1 | 0 | 4 | 1 | **5** | 1 (inventoryMovement) | 1 | 1 |
| `app/api/logbook/process-runs/route.ts` | 75 | 1 | 0 | 3 | 2 | **5** | 1 (processRun) | 1 | 1 |
| `app/api/process-templates/[id]/route.ts` | 70 | 2 | 0 | 4 | 1 | **5** | 1 (processTemplate) | 1 | 2 |
| `app/api/process-templates/route.ts` | 74 | 2 | 0 | 4 | 1 | **5** | 1 (processTemplate) | 1 | 2 |
| `app/api/product-categories/route.ts` | 42 | 2 | 0 | 4 | 1 | **5** | 1 (productCategory) | 1 | 2 |
| `app/api/products/route.ts` | 58 | 2 | 0 | 4 | 1 | **5** | 1 (product) | 1 | 2 |
| `app/api/templates/[id]/steps/route.ts` | 62 | 1 | 0 | 4 | 1 | **5** | 1 (templateStep) | 1 | 1 |
| `lib/availability.ts` | 82 | 2 | 3 | 1 | 1 | **5** | 1 (rawMaterial) | 0.25 | 1 |
| `app/api/upload/route.ts` | 24 | 1 | 0 | 1 | 4 | **5** | 0  | 1 | 1 |
| `lib/ordersClient.ts` | 99 | 6 | 4 | 1 | 0 | **5** | 0  | 0.2 | 2 |
| `app/api/process-runs/[id]/finish/route.ts` | 182 | 1 | 0 | 2 | 2 | **4** | 5 (inventoryItem, inventoryLot, inventoryMovement, processRun, unit) | 1 | 1 |
| `app/api/process-runs/[id]/release/route.ts` | 34 | 1 | 0 | 2 | 2 | **4** | 2 (materialReservation, processRun) | 1 | 1 |
| `app/api/products/next-sku/route.ts` | 70 | 2 | 0 | 3 | 1 | **4** | 2 (product, productCategory) | 1 | 1 |
| `app/api/logbook/my-tasks/route.ts` | 64 | 1 | 0 | 3 | 1 | **4** | 1 (stepExecution) | 1 | 1 |
| `app/api/logbook/process-runs/[id]/route.ts` | 47 | 1 | 0 | 3 | 1 | **4** | 1 (processRun) | 1 | 1 |
| `app/api/orders/route.ts` | 66 | 2 | 0 | 3 | 1 | **4** | 1 (order) | 1 | 2 |
| `app/api/process-runs/pending/route.ts` | 44 | 1 | 0 | 2 | 2 | **4** | 1 (processRun) | 1 | 1 |
| `app/api/raw-materials/next-code/route.ts` | 45 | 1 | 0 | 3 | 1 | **4** | 1 (rawMaterial) | 1 | 1 |
| `app/api/users/[id]/route.ts` | 126 | 3 | 0 | 3 | 1 | **4** | 1 (authUser) | 1 | 3 |
| `lib/consumption.ts` | 172 | 3 | 1 | 1 | 1 | **3** | 6 (inventoryItem, inventoryLot, inventoryMovement, materialReservation, stepMaterialUsage, unit) | 0.5 | 1 |
| `app/api/inventory/items/[id]/route.ts` | 44 | 1 | 0 | 2 | 1 | **3** | 1 (inventoryItem) | 1 | 1 |
| `app/api/inventory/lots/[id]/movements/route.ts` | 24 | 1 | 0 | 2 | 1 | **3** | 1 (inventoryMovement) | 1 | 1 |
| `app/api/inventory/summary/route.ts` | 40 | 1 | 0 | 2 | 1 | **3** | 1 (inventoryItem) | 1 | 1 |
| `app/api/logbook/tasks/[id]/route.ts` | 34 | 1 | 0 | 2 | 1 | **3** | 1 (stepExecution) | 1 | 1 |
| `app/api/process-runs/[id]/route.ts` | 34 | 1 | 0 | 2 | 1 | **3** | 1 (processRun) | 1 | 1 |
| `app/api/units/route.ts` | 27 | 1 | 0 | 2 | 1 | **3** | 1 (unit) | 1 | 1 |
| `lib/code-sequences.ts` | 28 | 1 | 2 | 0 | 1 | **3** | 1 (codeSequence) | 0 | 1 |
| `app/api/auth/logout/route.ts` | 12 | 1 | 0 | 2 | 1 | **3** | 0  | 1 | 1 |
| `app/api/raw-materials/availability/route.ts` | 22 | 1 | 0 | 2 | 1 | **3** | 0  | 1 | 1 |
| `proxy.ts` | 59 | 3 | 0 | 1 | 2 | **3** | 0  | 1 | 1 |
| `app/api/health/route.ts` | 22 | 1 | 0 | 1 | 1 | **2** | 0  | 1 | 1 |
| `app/api/logbook.ts` | 96 | 6 | 2 | 0 | 0 | **2** | 0  | 0 | 1 |
| `lib/cors.ts` | 64 | 4 | 1 | 0 | 1 | **2** | 0  | 0 | 1 |
| `utils/date.ts` | 11 | 2 | 1 | 0 | 0 | **1** | 0  | 0 | 2 |

Clase `InsufficientStockError`: métodos=1, atributos=3, P=0, Q=0, **LCOM=0**
