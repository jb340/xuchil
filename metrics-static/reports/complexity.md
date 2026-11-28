# Complejidad ciclomática del backend (CFG explícito)

Funciones analizadas: **140** · V(G) promedio: **4.91** · máximo: **42** · funciones con V(G) > 10: **15** · consistencia E−N+2P = π+1 en **140/140** funciones.

| # | Archivo | Función | Línea | N | E | π | V(G)=E−N+2P | V(G)=π+1 | Riesgo |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `app/api/step-executions/[stepId]/[action]/route.ts` | `POST` | 10 | 127 | 167 | 41 | 42 | 42 | Muy alto |
| 2 | `app/api/process-runs/[id]/finish/route.ts` | `POST` | 11 | 128 | 166 | 39 | 40 | 40 | Alto |
| 3 | `app/api/orders/[id]/status/route.ts` | `PUT › callback de prisma.$transaction()` | 66 | 90 | 118 | 29 | 30 | 30 | Alto |
| 4 | `app/api/users/route.ts` | `POST` | 56 | 82 | 104 | 23 | 24 | 24 | Alto |
| 5 | `app/api/inventory/items/[id]/restock/route.ts` | `POST` | 7 | 62 | 80 | 19 | 20 | 20 | Moderado |
| 6 | `app/api/users/route.ts` | `PUT` | 162 | 62 | 79 | 18 | 19 | 19 | Moderado |
| 7 | `app/api/process-runs/[id]/reserve/route.ts` | `POST` | 8 | 48 | 62 | 15 | 16 | 16 | Moderado |
| 8 | `lib/availability.ts` | `getRawMaterialAvailability` | 29 | 44 | 56 | 13 | 14 | 14 | Moderado |
| 9 | `app/api/logbook/process-runs/route.ts` | `GET` | 7 | 39 | 50 | 12 | 13 | 13 | Moderado |
| 10 | `app/api/product-variants/route.ts` | `POST` | 69 | 41 | 52 | 12 | 13 | 13 | Moderado |
| 11 | `app/api/users/[id]/route.ts` | `PUT` | 44 | 41 | 52 | 12 | 13 | 13 | Moderado |
| 12 | `app/api/auth/login/route.ts` | `POST` | 7 | 36 | 46 | 11 | 12 | 12 | Moderado |
| 13 | `lib/consumption.ts` | `consumeForStep` | 45 | 38 | 48 | 11 | 12 | 12 | Moderado |
| 14 | `lib/ordersClient.ts` | `mapOrder › callback de ()` | 76 | 36 | 46 | 11 | 12 | 12 | Moderado |
| 15 | `lib/session.ts` | `callback de cache()` | 78 | 37 | 47 | 11 | 12 | 12 | Moderado |
| 16 | `app/api/logbook/my-tasks/route.ts` | `GET` | 6 | 30 | 38 | 9 | 10 | 10 | Bajo |
| 17 | `app/api/raw-materials/route.ts` | `POST` | 33 | 32 | 40 | 9 | 10 | 10 | Bajo |
| 18 | `app/api/step-executions/[stepId]/[action]/route.ts` | `POST › callback de prisma.$transaction()` | 78 | 32 | 40 | 9 | 10 | 10 | Bajo |
| 19 | `app/api/template-steps/[id]/route.ts` | `PUT` | 7 | 30 | 38 | 9 | 10 | 10 | Bajo |
| 20 | `app/api/templates/[id]/steps/route.ts` | `POST` | 7 | 30 | 38 | 9 | 10 | 10 | Bajo |
| 21 | `app/api/orders/[id]/status/route.ts` | `PUT` | 7 | 28 | 35 | 8 | 9 | 9 | Bajo |
| 22 | `app/api/process-templates/route.ts` | `POST` | 30 | 24 | 30 | 7 | 8 | 8 | Bajo |
| 23 | `app/api/process-runs/route.ts` | `POST` | 9 | 20 | 25 | 6 | 7 | 7 | Bajo |
| 24 | `app/api/users/route.ts` | `resolveDefaultEmployeeRoleId` | 14 | 22 | 27 | 6 | 7 | 7 | Bajo |
| 25 | `proxy.ts` | `proxy` | 26 | 21 | 26 | 6 | 7 | 7 | Bajo |
| 26 | `app/api/inventory/adjustments/route.ts` | `POST` | 12 | 18 | 22 | 5 | 6 | 6 | Bajo |
| 27 | `app/api/logbook/process-runs/[id]/route.ts` | `GET` | 6 | 18 | 22 | 5 | 6 | 6 | Bajo |
| 28 | `app/api/orders/[id]/route.ts` | `PUT` | 32 | 18 | 22 | 5 | 6 | 6 | Bajo |
| 29 | `app/api/process-templates/[id]/route.ts` | `PUT` | 43 | 18 | 22 | 5 | 6 | 6 | Bajo |
| 30 | `app/api/process-templates/create-with-steps/route.ts` | `POST` | 7 | 18 | 22 | 5 | 6 | 6 | Bajo |
| 31 | `app/api/product-variants/route.ts` | `GET` | 8 | 17 | 21 | 5 | 6 | 6 | Bajo |
| 32 | `app/api/users/[id]/route.ts` | `GET` | 10 | 18 | 22 | 5 | 6 | 6 | Bajo |
| 33 | `app/api/users/me/route.ts` | `PUT` | 31 | 17 | 21 | 5 | 6 | 6 | Bajo |
| 34 | `app/api/orders/[id]/route.ts` | `GET` | 7 | 15 | 18 | 4 | 5 | 5 | Bajo |
| 35 | `app/api/orders/[id]/route.ts` | `DELETE` | 87 | 15 | 18 | 4 | 5 | 5 | Bajo |
| 36 | `app/api/process-templates/[id]/route.ts` | `GET` | 7 | 15 | 18 | 4 | 5 | 5 | Bajo |
| 37 | `app/api/product-categories/route.ts` | `POST` | 7 | 15 | 18 | 4 | 5 | 5 | Bajo |
| 38 | `app/api/products/next-sku/route.ts` | `GET` | 16 | 15 | 18 | 4 | 5 | 5 | Bajo |
| 39 | `app/api/products/route.ts` | `POST` | 7 | 15 | 18 | 4 | 5 | 5 | Bajo |
| 40 | `app/api/users/[id]/route.ts` | `DELETE` | 95 | 15 | 18 | 4 | 5 | 5 | Bajo |
| 41 | `lib/schemas.ts` | `callback de z.strictObject()` | 266 | 14 | 17 | 4 | 5 | 5 | Bajo |
| 42 | `proxy.ts` | `isSessionValid` | 15 | 15 | 18 | 4 | 5 | 5 | Bajo |
| 43 | `app/api/health/route.ts` | `GET` | 4 | 13 | 15 | 3 | 4 | 4 | Bajo |
| 44 | `app/api/inventory/items/[id]/restock/route.ts` | `POST › callback de prisma.$transaction()` | 62 | 13 | 15 | 3 | 4 | 4 | Bajo |
| 45 | `app/api/inventory/items/[id]/route.ts` | `GET` | 5 | 12 | 14 | 3 | 4 | 4 | Bajo |
| 46 | `app/api/logbook/tasks/[id]/route.ts` | `GET` | 5 | 12 | 14 | 3 | 4 | 4 | Bajo |
| 47 | `app/api/logbook.ts` | `qs › callback de Object.entries()` | 50 | 11 | 13 | 3 | 4 | 4 | Bajo |
| 48 | `app/api/process-runs/[id]/release/route.ts` | `POST` | 6 | 12 | 14 | 3 | 4 | 4 | Bajo |
| 49 | `app/api/process-runs/[id]/route.ts` | `GET` | 5 | 12 | 14 | 3 | 4 | 4 | Bajo |
| 50 | `app/api/process-templates/create-with-steps/route.ts` | `POST › callback de prisma.$transaction()` | 31 | 12 | 14 | 3 | 4 | 4 | Bajo |
| 51 | `app/api/process-templates/route.ts` | `GET` | 7 | 12 | 14 | 3 | 4 | 4 | Bajo |
| 52 | `app/api/products/next-sku/route.ts` | `GET › callback de prisma.$transaction()` | 32 | 12 | 14 | 3 | 4 | 4 | Bajo |
| 53 | `app/api/products/route.ts` | `GET` | 31 | 11 | 13 | 3 | 4 | 4 | Bajo |
| 54 | `app/api/raw-materials/next-code/route.ts` | `GET › callback de prisma.$transaction()` | 14 | 12 | 14 | 3 | 4 | 4 | Bajo |
| 55 | `app/api/template-steps/[id]/route.ts` | `DELETE` | 84 | 12 | 14 | 3 | 4 | 4 | Bajo |
| 56 | `app/api/users/me/route.ts` | `GET` | 8 | 11 | 13 | 3 | 4 | 4 | Bajo |
| 57 | `app/api/users/route.ts` | `GET` | 38 | 12 | 14 | 3 | 4 | 4 | Bajo |
| 58 | `lib/cors.ts` | `getAllowedOrigin` | 18 | 13 | 15 | 3 | 4 | 4 | Bajo |
| 59 | `lib/ordersClient.ts` | `mapDeliveryVariant` | 12 | 10 | 12 | 3 | 4 | 4 | Bajo |
| 60 | `lib/ordersClient.ts` | `mapOrder` | 68 | 11 | 13 | 3 | 4 | 4 | Bajo |
| 61 | `lib/session.ts` | `updateSession` | 56 | 12 | 14 | 3 | 4 | 4 | Bajo |
| 62 | `app/api/inventory/lots/[id]/movements/route.ts` | `GET` | 5 | 9 | 10 | 2 | 3 | 3 | Bajo |
| 63 | `app/api/inventory/summary/route.ts` | `GET` | 5 | 9 | 10 | 2 | 3 | 3 | Bajo |
| 64 | `app/api/logbook.ts` | `qs` | 47 | 9 | 10 | 2 | 3 | 3 | Bajo |
| 65 | `app/api/logbook.ts` | `getJSON` | 57 | 9 | 10 | 2 | 3 | 3 | Bajo |
| 66 | `app/api/logbook.ts` | `fetchStepExecutionDetail` | 76 | 9 | 10 | 2 | 3 | 3 | Bajo |
| 67 | `app/api/logbook.ts` | `fetchProcessRunDetail` | 97 | 9 | 10 | 2 | 3 | 3 | Bajo |
| 68 | `app/api/orders/route.ts` | `POST` | 26 | 9 | 10 | 2 | 3 | 3 | Bajo |
| 69 | `app/api/process-templates/create-with-steps/route.ts` | `POST › callback de prisma.$transaction() › callback de validBody.steps.map()` | 48 | 9 | 10 | 2 | 3 | 3 | Bajo |
| 70 | `app/api/raw-materials/availability/route.ts` | `GET` | 5 | 8 | 9 | 2 | 3 | 3 | Bajo |
| 71 | `app/api/template-steps/[id]/route.ts` | `PUT › callback de prisma.$transaction()` | 52 | 9 | 10 | 2 | 3 | 3 | Bajo |
| 72 | `app/api/upload/route.ts` | `POST` | 7 | 8 | 9 | 2 | 3 | 3 | Bajo |
| 73 | `lib/availability.ts` | `toNumber` | 18 | 10 | 11 | 2 | 3 | 3 | Bajo |
| 74 | `lib/consumption.ts` | `toNumber` | 29 | 10 | 11 | 2 | 3 | 3 | Bajo |
| 75 | `lib/consumption.ts` | `consumeForStep › factorOf` | 65 | 10 | 11 | 2 | 3 | 3 | Bajo |
| 76 | `lib/cors.ts` | `handleCorsPreflight` | 47 | 8 | 9 | 2 | 3 | 3 | Bajo |
| 77 | `lib/ordersClient.ts` | `formatDateToMX` | 3 | 10 | 11 | 2 | 3 | 3 | Bajo |
| 78 | `lib/ordersClient.ts` | `putOrderStatusClient` | 86 | 9 | 10 | 2 | 3 | 3 | Bajo |
| 79 | `lib/session.ts` | `decrypt` | 28 | 8 | 9 | 2 | 3 | 3 | Bajo |
| 80 | `lib/session.ts` | `callback de cache()` | 120 | 9 | 10 | 2 | 3 | 3 | Bajo |
| 81 | `utils/date.ts` | `parseMXDateLocal` | 8 | 9 | 10 | 2 | 3 | 3 | Bajo |
| 82 | `app/api/auth/logout/route.ts` | `POST` | 5 | 5 | 5 | 1 | 2 | 2 | Bajo |
| 83 | `app/api/orders/route.ts` | `GET` | 6 | 5 | 5 | 1 | 2 | 2 | Bajo |
| 84 | `app/api/process-runs/[id]/finish/route.ts` | `POST › callback de [body.notes?.trim()` | 86 | 6 | 6 | 1 | 2 | 2 | Bajo |
| 85 | `app/api/process-runs/pending/route.ts` | `GET` | 6 | 5 | 5 | 1 | 2 | 2 | Bajo |
| 86 | `app/api/process-runs/route.ts` | `POST › callback de template.templateSteps.map()` | 46 | 7 | 7 | 1 | 2 | 2 | Bajo |
| 87 | `app/api/product-categories/route.ts` | `GET` | 30 | 5 | 5 | 1 | 2 | 2 | Bajo |
| 88 | `app/api/product-variants/route.ts` | `GET › callback de variants.map()` | 46 | 6 | 6 | 1 | 2 | 2 | Bajo |
| 89 | `app/api/product-variants/route.ts` | `GET › callback de variants.map() › callback de ()` | 48 | 6 | 6 | 1 | 2 | 2 | Bajo |
| 90 | `app/api/product-variants/route.ts` | `GET › callback de variants.map() › callback de () › callback de ()` | 51 | 6 | 6 | 1 | 2 | 2 | Bajo |
| 91 | `app/api/products/next-sku/route.ts` | `prefixFromName` | 11 | 6 | 6 | 1 | 2 | 2 | Bajo |
| 92 | `app/api/raw-materials/next-code/route.ts` | `GET` | 12 | 5 | 5 | 1 | 2 | 2 | Bajo |
| 93 | `app/api/raw-materials/route.ts` | `GET` | 19 | 5 | 5 | 1 | 2 | 2 | Bajo |
| 94 | `app/api/units/route.ts` | `GET` | 5 | 5 | 5 | 1 | 2 | 2 | Bajo |
| 95 | `lib/code-sequences.ts` | `reserveNextSequence` | 7 | 6 | 6 | 1 | 2 | 2 | Bajo |
| 96 | `lib/cors.ts` | `parseAllowedOrigins` | 6 | 6 | 6 | 1 | 2 | 2 | Bajo |
| 97 | `lib/cors.ts` | `applyCors` | 32 | 6 | 6 | 1 | 2 | 2 | Bajo |
| 98 | `lib/ordersClient.ts` | `fetchOrdersClient` | 25 | 6 | 6 | 1 | 2 | 2 | Bajo |
| 99 | `lib/ordersClient.ts` | `fetchOrderByIdClient` | 32 | 6 | 6 | 1 | 2 | 2 | Bajo |
| 100 | `lib/schemas.ts` | `requiredError › error` | 4 | 7 | 7 | 1 | 2 | 2 | Bajo |
| 101 | `utils/responses.ts` | `serverError` | 16 | 7 | 7 | 1 | 2 | 2 | Bajo |
| 102 | `app/api/logbook.ts` | `getJSON › callback de res.text()` | 60 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 103 | `app/api/logbook.ts` | `fetchMyTasks` | 67 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 104 | `app/api/logbook.ts` | `fetchProcessRuns` | 86 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 105 | `app/api/orders/[id]/route.ts` | `PUT › callback de validBody.orderItems.map()` | 69 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 106 | `app/api/orders/[id]/status/route.ts` | `PUT › callback de prisma.$transaction() › callback de outboundMovements.map()` | 169 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 107 | `app/api/orders/route.ts` | `POST › callback de validBody.orderItems.map()` | 43 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 108 | `app/api/process-runs/[id]/finish/route.ts` | `POST › callback de run.stepExecutions.some()` | 55 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 109 | `app/api/process-runs/[id]/reserve/route.ts` | `POST › callback de units.map()` | 44 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 110 | `app/api/process-runs/[id]/reserve/route.ts` | `POST › callback de items.map()` | 85 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 111 | `app/api/process-templates/create-with-steps/route.ts` | `POST › callback de prisma.$transaction() › callback de validBody.steps.map() › callback de ()` | 55 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 112 | `app/api/raw-materials/availability/route.ts` | `GET › callback de idsRaw
        .split()` | 12 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 113 | `app/api/raw-materials/availability/route.ts` | `GET › callback de idsRaw
        .split()` | 13 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 114 | `app/api/template-steps/[id]/route.ts` | `PUT › callback de prisma.$transaction() › callback de materials.map()` | 63 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 115 | `app/api/templates/[id]/steps/route.ts` | `POST › callback de ()` | 47 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 116 | `app/api/units/route.ts` | `GET › callback de units.map()` | 17 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 117 | `app/api/users/route.ts` | `generateTemporaryPassword` | 10 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 118 | `lib/consumption.ts` | `<anónima>` | 15 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 119 | `lib/consumption.ts` | `consumeForStep › callback de units.map()` | 64 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 120 | `lib/consumption.ts` | `consumeForStep › callback de items.map()` | 87 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 121 | `lib/consumption.ts` | `consumeForStep › callback de lots.reduce()` | 95 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 122 | `lib/consumption.ts` | `consumeForStep › callback de otherReserved.reduce()` | 110 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 123 | `lib/cors.ts` | `parseAllowedOrigins › callback de raw
    .split()` | 14 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 124 | `lib/ordersClient.ts` | `fetchOrdersClient › callback de data.filter()` | 29 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 125 | `lib/schemas.ts` | `requiredError` | 3 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 126 | `lib/schemas.ts` | `typeError` | 8 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 127 | `lib/schemas.ts` | `error` | 19 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 128 | `lib/schemas.ts` | `error` | 29 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 129 | `lib/schemas.ts` | `error` | 37 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 130 | `lib/schemas.ts` | `error` | 45 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 131 | `lib/schemas.ts` | `error` | 52 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 132 | `lib/session.ts` | `encrypt` | 20 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 133 | `lib/session.ts` | `createSession` | 40 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 134 | `lib/session.ts` | `deleteSession` | 73 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 135 | `proxy.ts` | `isPublicApiPath` | 11 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 136 | `proxy.ts` | `isPublicApiPath › callback de PUBLIC_API_PREFIXES.some()` | 12 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 137 | `utils/date.ts` | `keyFromLocalDate` | 1 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 138 | `utils/responses.ts` | `idError` | 4 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 139 | `utils/responses.ts` | `validationError` | 8 | 3 | 2 | 0 | 1 | 1 | Bajo |
| 140 | `utils/responses.ts` | `notFoundError` | 12 | 3 | 2 | 0 | 1 | 1 | Bajo |
