# Auditoría de Calidad 360° — Xuchil

[← 2. Resultados de Inspección Estática](../02-inspeccion-estatica/README.md) · [Índice del reporte](../../README.md) · [4. Resultados de Rendimiento y Observabilidad →](../04-rendimiento-observabilidad/README.md)

---

## 3. Resultados de Pruebas Funcionales (Dimensión 2)

### 3.1 Pruebas unitarias de caja blanca (Vitest 3.2)

Diseño: cada caso fuerza resultados concretos de los nodos predicado del CFG (identificados como P#), con **análisis de valores frontera**. Prisma se reemplaza por un doble de prueba (`unit/prisma-mock.ts`) que soporta transacciones interactivas y de arreglo, y la sesión se prueba con JWT reales firmados.

| Archivo | Módulo bajo prueba | Casos | Enfoque |
|---|---|---|---|
| `step-executions.test.ts` | Top-1, V(G) = 42 | 31 | Cubre ambas salidas de los 41 predicados (base de caminos). Frontera: solapamiento de pausa = 0 min (C28); 3 materiales inválidos filtrados (C11) |
| `process-run-finish.test.ts` | Top-2, V(G) = 40 | 12 | Frontera de `Math.floor` (1499 g / 500 g = 2); `contentPerPackage = 0` → respaldo con `netContent` |
| `order-status.test.ts` | Top-3, V(G) = 30 | 12 | FIFO entre lotes, faltante = 1 unidad, reversión DELIVERED → SCHEDULED, idempotencia |
| `consumption.test.ts` | `consumeForStep`, disponibilidad, secuencias | 13 | Tolerancia `EPS` (libre + EPS/2 se permite; libre + 1 g falla), conversión de unidades, stock protegido por otras reservas |
| `auth-security.test.ts` | login, JWT, middleware, `/api/users`, responses | 30 | Token falsificado y expirado, temporal que expira en ±1 ms, contraseña de 7 vs. 8 caracteres, días temporales 0 vs. 1, CORS por *allowlist* |
| **Total** | | **98** | **98 aprobadas (100 %)** — [junit-unit.xml](../../tests-functional/reports/junit-unit.xml) |

**Cobertura** (V8, solo los 11 módulos críticos auditados; [coverage-summary.json](../../tests-functional/reports/coverage/coverage-summary.json)):

| Sentencias | Ramas | Funciones | Líneas |
|---|---|---|---|
| **97.78 %** (1150/1176) | **90.14 %** (320/355) | **96.42 %** (27/28) | **97.78 %** |

En el top-1 (`step-executions`), la cobertura de ramas es de **98.66 %**. Las ramas que quedan sin cubrir son valores de respaldo (`?? 1`, `?? 0`) que no se alcanzan con datos coherentes. Hay pruebas que **documentan defectos** afirmando el comportamiento real y marcándolo como tal (F12 → DEF-01, C31 → DEF-05, M7 → SEC-01, C5/R1 → SEC-02); así la suite queda en verde y sirve como prueba de regresión cuando se corrijan.

### 3.2 Pruebas de integración y contrato de API (Postman + Newman)

[`xuchil-api.postman_collection.json`](../../tests-functional/postman/xuchil-api.postman_collection.json): 6 carpetas y 58 requests, ejecutadas contra el servidor de producción real (`next start`) con la BD demo.

- **Aserciones de estado HTTP:** 200, 201, 204, 400, 401, 403, 404 y 409.
- **Validación de esquemas JSON** (`pm.response.to.have.jsonSchema`): health, error, error de validación Zod, producto (SKU `^[A-Z]{3}\d{3,}$`), pedido, corrida, paso y usuario público (con la restricción `not.required: passwordHash`).
- **Encadenamiento de variables dinámicas:** el token JWT se extrae del `Set-Cookie` del login (`{{adminToken}}`, `{{operatorToken}}`, `{{tempToken}}`, verificando el flag `HttpOnly`) y se envía en cada request. También se encadenan `nextSku → productId`, `variantId → orderId`, `templateId → runId → stepId` y `qaEmail → userId`.
- **Flujo completo de producción:** plantilla → corrida → `start` → `pause` → `resume` → `finish` del paso → `finish` de la corrida, con las transiciones inválidas intercaladas.

| Requests | Aserciones | Aprobadas | **Tasa de éxito** | Tiempo medio de respuesta |
|---|---|---|---|---|
| 58 | 166 | 157 | **94.58 %** | 42 ms |

Las **9 aserciones fallidas tienen justificación técnica**: cada una afirma el contrato esperado y el SUT lo viola. Son defectos reales:

| ID | Severidad | Request | Esperado | Obtenido | Causa raíz |
|---|---|---|---|---|---|
| DEF-01 | **Alta** | Finalizar la misma corrida dos veces | 409 | **200 + lote duplicado** | `finish` no valida `status === COMPLETED`, y además sus 4 escrituras no están en una transacción |
| DEF-02 | Media | Pedido con `quantity: -5` | 400 | **201** | `orderItemSchema.quantity` es `z.number()`, sin `.positive()` |
| DEF-03 | Media | JSON malformado en `/api/orders` y `/api/auth/login` | 400 | **500** | `request.json()` fuera del `try` (orders) o atrapado por el `catch` genérico (login) |
| DEF-04 | Media | SKU duplicado / DELETE de un pedido inexistente | 409 / 404 | **500** + texto de Prisma | Los errores conocidos P2002 y P2025 no se traducen a códigos HTTP |
| SEC-01 | **Alta** | Token de un usuario desactivado en `/api/orders` | 401 | **200** | Ver [§2.3](../02-inspeccion-estatica/README.md) (en cambio, `/api/users/me` sí responde 401 correctamente) |
| SEC-02 | Media | (aserción "sin fuga de detalles" en DEF-04) | sin SQL | `Invalid prisma.product.create() invocation…` | `serverError()` serializa `error.message` |

Además, las pruebas unitarias encontraron **DEF-05** (baja): `actualDurationMin` puede ser **negativo** cuando un paso se finaliza sin `startedAt`. Reportes: [newman-report.html](../../tests-functional/reports/newman-report.html) · [newman-report.json](../../tests-functional/reports/newman-report.json).

### 3.3 Prueba de humo (smoke test)

[`smoke/smoke-test.mjs`](../../tests-functional/smoke/smoke-test.mjs) espera hasta 60 s a que el servidor acepte conexiones y verifica 5 cosas: health (BD ok y secreto configurado), 401 sin sesión (middleware activo), login con cookie, catálogo sembrado y `/users/me`. Resultado: **SMOKE OK (5/5)** en 0.23 s. El proceso termina con código distinto de 0 si algo falla, para cortar el pipeline antes de las suites profundas.


---

[← 2. Resultados de Inspección Estática](../02-inspeccion-estatica/README.md) · [Índice del reporte](../../README.md) · [4. Resultados de Rendimiento y Observabilidad →](../04-rendimiento-observabilidad/README.md)
