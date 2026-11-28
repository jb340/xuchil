# Auditoría de Calidad del Software 360° — Xuchil

**Portafolio Integral de SQA · Verificación y Validación (V&V) bajo ISO/IEC 25010**

> El README original del proyecto (instalación y descripción funcional) se encuentra en [docs/README_PROYECTO.md](docs/README_PROYECTO.md).

## Resumen ejecutivo

| Dimensión | Indicador clave | Resultado |
|---|---|---|
| Inspección estática | V(G) promedio / máximo (140 funciones del backend) | **4.91 / 42** · 15 funciones con V(G) > 10 |
| | Duplicación de código (jscpd) | **6.65 %** (72 clones, 1 344 líneas) |
| | Vulnerabilidades en dependencias (`npm audit`) | **6** (1 crítica, 5 altas) |
| Pruebas funcionales | Pruebas unitarias de caja blanca (Vitest) | **98/98 aprobadas (100 %)** |
| | Cobertura de módulos críticos | **97.78 %** sentencias · **90.14 %** ramas |
| | Colección Postman (Newman): 58 requests | **157/166 aserciones (94.58 %)**; las 9 fallas son defectos reales |
| | Smoke test | **5/5** |
| Rendimiento (carga nominal, 30 VUs) | P95 antes → después | **122.5 ms → 91.4 ms** (−25.4 %), 0 % de errores |
| Rendimiento (estrés, hasta 400 VUs) | Tasa de error antes → después | **46.32 % → 4.18 %** (−91.0 %) |
| | Throughput efectivo R antes → después | **24.62 → 66.31 req/s** (+169 %) |
| Cuello de botella | `GET /api/inventory/lots/:id/movements` | SCAN de 400 mil filas → índice compuesto; **63.5 ms → 4.0 ms (−93.7 %)** |
| **Dictamen** | Calificación ISO 25010 ponderada | **3.3 / 5 — "suficientemente bueno" para piloto interno, NO listo para producción** (ver §7) |

---

## Estructura del repositorio

```
/metrics-static/          Dimensión 1 — análisis estático
  eslint.sonar.config.mjs   ESLint + eslint-plugin-sonarjs (motor de reglas de SonarCloud, local)
  cfg-metrics.mjs           Construye el CFG de cada función (API del compilador TS) → V(G)
  coupling-metrics.mjs      CBO, Ca/Ce, inestabilidad, LCOM4 (Chidamber & Kemerer adaptado)
  reports/                  complexity.md|json, cfg/top1-3.md (grafos Mermaid), coupling.md|json,
                            eslint-sonar.json, jscpd/, npm-audit.json
/tests-functional/        Dimensión 2 — arnés de pruebas
  unit/                     98 pruebas de caja blanca (Vitest) + doble de prueba de Prisma
  postman/                  colección v2.1 + entorno (+ generador build-collection.mjs)
  smoke/smoke-test.mjs      verificación rápida previa a las suites profundas
  reports/                  JUnit, cobertura, reporte Newman (JSON + HTML), salida del smoke
/tests-performance/       Dimensión 3 — rendimiento y observabilidad
  docker-compose.yml        app · InfluxDB · Telegraf · Grafana · image-renderer · k6
  k6/                       common.js (perfil operativo), load_test.js, stress_test.js
  seed-perf.sql             volumen de datos representativo (20 mil lotes, 400 mil movimientos)
  grafana/                  datasources y dashboard provisionados
  run-perf.sh, analyze-stages.mjs
  results/                  resúmenes JSON por corrida, análisis por escalón, latencia en serie
  screenshots/              capturas de Grafana (antes/después, carga/estrés)
README.md                 este reporte técnico
```

### Reproducción

```bash
# 0) Requisitos: Node 24, Docker. En la raíz: .env con SESSION_SECRET y DATABASE_URL="file:./dev.db"
npm install && npx prisma db push && npm run prisma:seed:demo && npx next build

# 1) Inspección estática
(cd metrics-static && npm install)
metrics-static/node_modules/.bin/eslint -c metrics-static/eslint.sonar.config.mjs --format json -o metrics-static/reports/eslint-sonar.json src
(cd metrics-static && node cfg-metrics.mjs && node coupling-metrics.mjs && npm run dup)
npm audit --omit=dev --json > metrics-static/reports/npm-audit.json

# 2) Pruebas funcionales
cd ../tests-functional && npm install
npm run test:unit                                 # Vitest + cobertura
npx next start &  npm run test:smoke && npm run test:api    # servidor en :3000

# 3) Rendimiento (BD de rendimiento independiente: prisma/perf.db)
DATABASE_URL=file:./perf.db npx prisma db push && (seeds demo) && sqlite3 prisma/perf.db < tests-performance/seed-perf.sql
cd tests-performance && docker compose up -d app influxdb telegraf grafana renderer
./run-perf.sh load load-before && ./run-perf.sh stress stress-before
#   → aplicar commit 2221863 (índices) + prisma db push → reiniciar app
./run-perf.sh load load-after && ./run-perf.sh stress stress-after
node analyze-stages.mjs stress-before stress-after   # Grafana: http://localhost:3001
```

---

## 1. Descripción del Sistema Bajo Prueba (SUT)

| Aspecto | Detalle |
|---|---|
| **Sistema** | **Xuchil**: plataforma de gestión de producción, inventario y pedidos para una cooperativa productora de alimentos (harinas, galletas, frijol, sustituto de café). |
| **Materia previa** | *[Completar: materia en la que se desarrolló — p. ej. Programación Web / Bases de Datos]* (proyecto EPICS, rama `develop/uao-integration`). |
| **Arquitectura** | Monolito modular *full-stack* con Next.js App Router. El backend REST son **Route Handlers** (`src/app/api/**/route.ts`, 39 archivos, 54 operaciones HTTP). Un middleware (`src/proxy.ts`) valida la sesión en todas las rutas `/api/*` salvo `/api/auth/*` y `/api/health`. Capa de datos con Prisma ORM; lógica de dominio en `src/lib` (consumo FIFO de inventario, disponibilidad, secuencias de códigos, sesión). |
| **Lenguaje / framework** | TypeScript 5.8 · Next.js 16.4.5 (Turbopack) · React 19 · Node.js 24 |
| **Base de datos** | SQLite (desarrollo y pruebas) / PostgreSQL (producción en Heroku, seleccionado por `scripts/set-db-provider.mjs`) vía Prisma 6.19 — 22 modelos |
| **Seguridad** | JWT HS256 (`jose`) en cookie `httpOnly`/`sameSite=lax`, vigencia de 48 h; contraseñas con `bcrypt` (costo 10); validación de entrada con Zod 4 |
| **Entorno de pruebas** | Codespace de 2 vCPU / 7 GiB; app en contenedor limitado a **1 vCPU / 1 GiB** para que las mediciones sean deterministas |

**Endpoints evaluados**

| Grupo | Endpoints | Evaluación |
|---|---|---|
| Salud / autenticación | `GET /api/health`, `POST /api/auth/login`, `POST /api/auth/logout` | Unitarias, Postman, smoke, k6 |
| Producción | `POST /api/process-runs`, `POST /api/process-runs/:id/finish`, `POST /api/step-executions/:stepId/:action`, `POST /api/process-templates/create-with-steps`, `GET /api/process-runs/pending` | Unitarias (top-1 y top-2 de V(G)), Postman, k6 |
| Inventario | `GET /api/inventory/items/:id`, `GET /api/inventory/lots/:id/movements`, `lib/consumption`, `lib/availability` | Unitarias, k6 (cuello de botella) |
| Pedidos | `GET/POST /api/orders`, `GET/DELETE /api/orders/:id`, `PUT /api/orders/:id/status` | Unitarias (top-3 de V(G)), Postman, k6 |
| Catálogos | `GET /api/units`, `GET/POST /api/products`, `GET /api/products/next-sku`, `GET /api/product-variants` | Postman, k6 |
| Usuarios | `GET/POST/PUT /api/users`, `GET /api/users/me` | Unitarias, Postman |

---

## 2. Resultados de Inspección Estática (Dimensión 1)

### 2.1 Complejidad ciclomática de McCabe

`metrics-static/cfg-metrics.mjs` recorre el AST con la API del compilador de TypeScript y **construye explícitamente el grafo de flujo de control (CFG)** de cada una de las 140 funciones del backend. Después calcula V(G) con las dos fórmulas y verifica que coincidan:

- **V(G) = E − N + 2P**, donde E son las aristas, N los nodos y P = 1 componente conexo.
- **V(G) = π + 1**, donde π es el número de nodos predicado: `if`, `?:`, cada `case`, `for`/`for…of`/`while`, `catch`, `&&`, `||`, `??`, `?.` y los valores por defecto. Es la misma política que la regla `complexity` de ESLint.

Ambas fórmulas coinciden en **140/140** funciones, y los valores son idénticos a los que reporta ESLint (validación cruzada). Las funciones anidadas (callbacks) se miden por separado. Los nodos secuenciales se fusionan en bloques básicos; la fusión no altera E − N.

**Las 3 funciones más densas del backend**

| # | Función | N | E | π | V(G) = E − N + 2P | V(G) = π + 1 | Detalle |
|---|---|---|---|---|---|---|---|
| 1 | `POST` — `api/step-executions/[stepId]/[action]/route.ts` | 127 | 167 | 41 | 167 − 127 + 2 = **42** | 41 + 1 = **42** | [CFG y predicados](metrics-static/reports/cfg/top1.md) |
| 2 | `POST` — `api/process-runs/[id]/finish/route.ts` | 128 | 166 | 39 | 166 − 128 + 2 = **40** | 39 + 1 = **40** | [CFG y predicados](metrics-static/reports/cfg/top2.md) |
| 3 | callback de `prisma.$transaction` en `PUT` — `api/orders/[id]/status/route.ts` | 90 | 118 | 29 | 118 − 90 + 2 = **30** | 29 + 1 = **30** | [CFG y predicados](metrics-static/reports/cfg/top3.md) |

**Trazado de los nodos predicado de la función #1** (`step-executions`, 41 predicados). La tabla completa con número de línea y el grafo Mermaid están en [top1.md](metrics-static/reports/cfg/top1.md).

| Bloque | Predicados | Decisiones |
|---|---|---|
| Validación de entrada | P1–P5 | `isNaN(stepId)`, acción ∉ {start, pause, resume, finish}, `payload?.workerId ?? null`, `!currentStep` |
| `case "start"` | P6–P19 | estado ≠ PENDING; body opcional (try/catch); `for…of materials` con 3 validaciones de tipo encadenadas con `&&` y `?.`; try/catch de la transacción; `instanceof InsufficientStockError` |
| `case "resume"` | P20–P23 | corrida ≠ PAUSED; paso ≠ BLOCKED; sin pausa activa |
| `case "pause"` | P24–P28 | paso ≠ IN_PROGRESS; JSON inválido (try/catch); esquema Zod; la corrida ya estaba pausada |
| `case "finish"` | P29–P40 | estado válido (`&&`); paso BLOCKED; pausa abierta; corrida PAUSED; `for…of` de pausas con solapamiento de intervalos (`&&`, 2 ternarios, `overlapEnd > overlapStart`) |
| Manejo global | P41 | `try/catch` externo → 500 |

**Interpretación.** Con V(G) = 42, esta función necesita al menos 42 casos para cubrir una base de caminos independientes; en la escala del SEI eso es **riesgo alto o muy alto** (> 40 = "no testeable"). La función es un *dispatcher* de 4 acciones en un solo `switch`, y cada rama es una máquina de estados con su propia persistencia: un candidato claro a dividirse en 4 funciones con V(G) ≤ 12. Las funciones #2 y #3 mezclan reglas de negocio (conversión a empaques, FIFO) con orquestación de E/S.

**Distribución global** ([complexity.md](metrics-static/reports/complexity.md)): 125 funciones (89.3 %) tienen riesgo bajo (≤ 10); 12 tienen riesgo moderado (11–20); 2, alto (21–40); y 1, muy alto (> 40).

### 2.2 Métricas orientadas a objetos: CBO y LCOM

El backend casi no tiene clases (solo `InsufficientStockError`), así que las métricas de Chidamber & Kemerer se aplican usando **el módulo como unidad**: cada `route.ts` encapsula estado (imports) y operaciones (GET/POST…). Además de CBO, se calculan el acoplamiento aferente (Ca), el eferente (Ce), la inestabilidad I = Ce / (Ca + Ce), el número de entidades Prisma manipuladas (acoplamiento a datos) y **LCOM4** (componentes conexos del grafo de funciones del módulo). Datos completos en [coupling.md](metrics-static/reports/coupling.md).

| Módulo | Ca | Ce | CBO | I | LCOM4 | Diagnóstico |
|---|---|---|---|---|---|---|
| `lib/db.ts` | **38** | 0 | **39** | 0.00 | — | *Hub* de persistencia: el 100 % de los handlers depende del singleton de Prisma, sin una capa de repositorio. Cualquier cambio de ORM o BD impacta 38 módulos. |
| `utils/responses.ts` | **36** | 0 | 38 | 0.00 | **4** | Estable pero **no cohesivo**: 4 *helpers* independientes. Aceptable para utilidades, pero `serverError` propaga la fuga de información SEC-02 a 36 módulos. |
| `lib/session.ts` | 23 | 1 | 27 | 0.04 | 2 | Mezcla criptografía JWT (`encrypt`/`decrypt`) con consultas a BD (`verifySession`/`getUser`): dos responsabilidades. |
| `lib/schemas.ts` | 17 | 0 | 18 | 0.00 | 1 | 293 líneas con todos los esquemas Zod: es la **clase saturada (*God module*) de validación**. |
| `step-executions/.../route.ts` | 0 | 5 | 8 | 1.00 | 1 | El CBO es moderado, pero la complejidad es la más alta: es una *God function* más que una *God class*. |
| `orders/[id]/status/route.ts` | 0 | 2 | 5 | 1.00 | 1 | Manipula 4 entidades (order, inventoryLot, inventoryMovement, unit) en una sola transacción. |

- CBO promedio del backend: **6.33**. Hay 16 de 51 módulos con LCOM4 > 1 (`orders/[id]` = 3 y `users/[id]` = 3 agrupan GET/PUT/DELETE sin estado compartido; es normal en REST, pero indica que no hay una capa de servicio).
- Clase `InsufficientStockError`: 1 método y 3 atributos → P = Q = 0 → **LCOM = 0** (cohesiva).
- **Conclusión:** no hay *God classes* en sentido estricto. El patrón de riesgo es el de **handlers gordos** (lógica de dominio + persistencia + HTTP en una sola función), acoplados directamente a la infraestructura (`db.ts`).

### 2.3 Auditoría de deuda técnica

Herramientas: **ESLint 9 + `eslint-plugin-sonarjs` 3.0** (el mismo motor de reglas SonarJS que usa SonarCloud, ejecutado localmente), **jscpd** para duplicación y **npm audit** para vulnerabilidades. Reportes crudos en [metrics-static/reports/](metrics-static/reports/).

**Code smells:** 180 hallazgos en 50 de 127 archivos de `src/` (133 advertencias y 47 errores). De ellos, 42 están en el backend:

| Regla | Total `src/` | Backend | Significado |
|---|---|---|---|
| `complexity` (> 10) | 59 | 16 | Complejidad ciclomática excesiva |
| `max-lines-per-function` (> 80) | 45 | 7 | Funciones largas |
| `sonarjs/no-nested-functions` | 15 | 0 | Anidamiento de funciones (frontend) |
| `sonarjs/cognitive-complexity` (> 15) | 14 | 6 | Difícil de comprender |
| `sonarjs/no-nested-conditional` | 12 | 2 | Ternarios anidados |
| `react-hooks/set-state-in-effect` | 11 | 0 | Renders en cascada (frontend) |
| `@typescript-eslint/no-explicit-any` | 10 | 6 | Pérdida de tipado (`filter: any` en consultas Prisma) |
| `max-depth` (> 4) | 5 | 3 | Anidamiento profundo |
| `sonarjs/slow-regex` | 2 | 0 | Posible ReDoS (frontend) |

**Duplicación (jscpd, ≥ 50 tokens):** **6.65 %** de las líneas (1 344 de 20 217; 72 clones). En la API hay 16 clones; los más relevantes:
- `users/[id]/route.ts` duplica tres veces el bloque de autorización y parseo de id (18–19 líneas).
- `process-runs/[id]/reserve`, `release` y `finish` repiten la carga y validación de la corrida.
- La lógica de "cerrar pausa abierta" está copiada entre `orders/[id]/status` y `step-executions`.

**Vulnerabilidades en dependencias (`npm audit --omit=dev`):** 6 en total, **1 crítica y 5 altas**:
- `tar` (crítica, *path traversal* por hardlinks): llega transitivamente por `bcrypt` → `@mapbox/node-pre-gyp`.
- `prisma` → `@prisma/config` → `effect` (ReDoS) y `deepmerge-ts` (agotamiento de pila).

Además, el proyecto declara **`bcrypt` y `bcryptjs` a la vez**: una dependencia redundante y deuda técnica.

**Vulnerabilidades de código (revisión manual, confirmadas con pruebas en §3):**

| ID | Severidad | Hallazgo |
|---|---|---|
| SEC-01 | **Alta** | El middleware `proxy.ts` solo verifica la firma del JWT. **22 operaciones** (`/api/orders`, `/api/inventory/*`, `/api/process-runs/*`, entre otros) no llaman a `verifySession()`, así que un usuario **desactivado o temporal expirado** sigue accediendo durante las 48 h de vigencia del token. El logout solo borra la cookie del cliente: no hay revocación en el servidor. |
| SEC-02 | Media | `serverError()` devuelve `error.name` y `error.message` al cliente. Los 40 handlers que le pasan la excepción **filtran el texto interno de Prisma** (modelo, campos, restricción violada). |
| SEC-03 | Alta | Dependencias con CVE (crítica en `tar`). |
| SEC-04 | Media | No hay *rate limiting* ni bloqueo por intentos en `/api/auth/login` (fuerza bruta). |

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
| **Total** | | **98** | **98 aprobadas (100 %)** — [junit-unit.xml](tests-functional/reports/junit-unit.xml) |

**Cobertura** (V8, solo los 11 módulos críticos auditados; [coverage-summary.json](tests-functional/reports/coverage/coverage-summary.json)):

| Sentencias | Ramas | Funciones | Líneas |
|---|---|---|---|
| **97.78 %** (1150/1176) | **90.14 %** (320/355) | **96.42 %** (27/28) | **97.78 %** |

En el top-1 (`step-executions`), la cobertura de ramas es de **98.66 %**. Las ramas que quedan sin cubrir son valores de respaldo (`?? 1`, `?? 0`) que no se alcanzan con datos coherentes. Hay pruebas que **documentan defectos** afirmando el comportamiento real y marcándolo como tal (F12 → DEF-01, C31 → DEF-05, M7 → SEC-01, C5/R1 → SEC-02); así la suite queda en verde y sirve como prueba de regresión cuando se corrijan.

### 3.2 Pruebas de integración y contrato de API (Postman + Newman)

[`xuchil-api.postman_collection.json`](tests-functional/postman/xuchil-api.postman_collection.json): 6 carpetas y 58 requests, ejecutadas contra el servidor de producción real (`next start`) con la BD demo.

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
| SEC-01 | **Alta** | Token de un usuario desactivado en `/api/orders` | 401 | **200** | Ver §2.3 (en cambio, `/api/users/me` sí responde 401 correctamente) |
| SEC-02 | Media | (aserción "sin fuga de detalles" en DEF-04) | sin SQL | `Invalid prisma.product.create() invocation…` | `serverError()` serializa `error.message` |

Además, las pruebas unitarias encontraron **DEF-05** (baja): `actualDurationMin` puede ser **negativo** cuando un paso se finaliza sin `startedAt`. Reportes: [newman-report.html](tests-functional/reports/newman-report.html) · [newman-report.json](tests-functional/reports/newman-report.json).

### 3.3 Prueba de humo (smoke test)

[`smoke/smoke-test.mjs`](tests-functional/smoke/smoke-test.mjs) espera hasta 60 s a que el servidor acepte conexiones y verifica 5 cosas: health (BD ok y secreto configurado), 401 sin sesión (middleware activo), login con cookie, catálogo sembrado y `/users/me`. Resultado: **SMOKE OK (5/5)** en 0.23 s. El proceso termina con código distinto de 0 si algo falla, para cortar el pipeline antes de las suites profundas.

---

## 4. Resultados de Rendimiento y Observabilidad (Dimensión 3)

### 4.1 Infraestructura

`tests-performance/docker-compose.yml` levanta la app (Next.js en producción, **limitada a 1 vCPU / 1 GiB**), **k6 0.54** con salida a **InfluxDB 1.8**, **Telegraf**, que lee CPU y memoria del contenedor de la app desde la API de Docker, y **Grafana 11.3** con datasources y un dashboard provisionados como código. Así, el tráfico inyectado se correlaciona en tiempo real con el consumo de recursos. Las capturas se generan con `grafana-image-renderer`.

**Volumen de datos** (`seed-perf.sql`, ~2 años de operación): 19 ítems de inventario, **20 000 lotes**, **400 000 movimientos** y 300 pedidos con 600 artículos.

### 4.2 Perfil operativo y escenarios

Mezcla de transacciones ([common.js](tests-performance/k6/common.js)), con pesos tomados de las pantallas de uso:

| Transacción | Peso |
|---|---|
| `lot_movements`: `GET /api/inventory/lots/:id/movements` | 30 % |
| `inventory_item`: `GET /api/inventory/items/:id` | 15 % |
| `products`: `GET /api/products` | 15 % |
| `orders`: `GET /api/orders` | 10 % |
| `pending_runs`: `GET /api/process-runs/pending` | 10 % |
| `units`: `GET /api/units` | 10 % |
| `health`: `GET /api/health` | 10 % |

En todos los escenarios, el login se hace una sola vez en `setup()` (bcrypt es costoso por diseño) y el token se comparte entre los VUs. El timeout de cada request es de 5 s (SLA).

| Escenario | Stages | Think time | Umbrales |
|---|---|---|---|
| **Carga** (`load_test.js`) | 0 → 30 VUs en 1 min · 30 VUs durante 3 min · → 0 en 30 s | 1 s | `p(95)<500` global y por endpoint, `http_req_failed<1%`, `non_2xx_rate<1%`, `checks>99%` |
| **Estrés** (`stress_test.js`) | escalones de 1 min: 50 → 100 → 200 → 300 → 400 VUs · → 0 en 30 s | 0.5 s | los mismos; se evalúan sin abortar, para observar el quiebre |

### 4.3 Línea base nominal vs. estrés (antes de la optimización)

| Métrica | Carga nominal (`load-before`) | Estrés (`stress-before`) |
|---|---|---|
| Peticiones / transacciones exitosas | 6 520 / 6 519 | 15 371 / 8 250 |
| Throughput R | 24.08 req/s | 24.62 req/s |
| P50 / P90 / **P95** / máx. | 29.1 / 88.1 / **122.5** / 314 ms | 4 417 / 5 001 / **5 001** / 5 028 ms |
| Tasa de error HTTP | **0 %** | **46.32 %** |
| Umbrales | Todos aprobados | No cumplen: P95 y tasa de error |

**Punto de quiebre** (`analyze-stages.mjs` → [stages-stress-before.json](tests-performance/results/stages-stress-before.json)):

| Escalón de VUs | 0→50 | 50→100 | 100→200 | 200→300 | 300→400 |
|---|---|---|---|---|---|
| R (req/s) | 34.9 | **45.5** | 41.2 | 16.0 | 0 |
| P95 (ms) | **786** | 2 459 | 4 747 | 5 001 | 5 002 |
| Error % | 0 | 0 | **2.79** | 66.1 | 100 |

- El SLA de P95 se rompe en el primer escalón (~**40–50 VUs**).
- La capacidad máxima es de ~**45 req/s**, y la tasa de error supera 1 % entre **100 y 200 VUs**.
- Con 300 VUs el sistema **colapsa**: el throughput efectivo cae a 0 porque todas las peticiones superan el timeout de 5 s.
- Telegraf muestra la **CPU de la app al 100 % de su vCPU** desde el minuto 1: el recurso saturado es la CPU, no la memoria (~250 MiB estables).

![Grafana — estrés antes](tests-performance/screenshots/grafana-stress-before.png)

![Grafana — carga antes](tests-performance/screenshots/grafana-load-before.png)

### 4.4 Modelado matemático

**1. Throughput operativo** — R = transacciones exitosas / tiempo total de observación

| Corrida | Exitosas | Tiempo (s) | **R (req/s)** |
|---|---|---|---|
| load-before | 6 519 | 270.7 | 6519 / 270.7 = **24.08** |
| load-after | 6 608 | 270.9 | 6608 / 270.9 = **24.39** |
| stress-before | 8 250 | 335.2 | 8250 / 335.2 = **24.61** |
| stress-after | 21 908 | 330.4 | 21908 / 330.4 = **66.31** |

(R incluye las rampas de subida y bajada. En la meseta de carga, el valor observado coincide con el esperado N / (T + t̄_resp) = 30 / (1 + 0.039) ≈ 28.9 req/s.)

**2. Carga teórica según el perfil operativo** — tasa de llegada = N / T

- Carga: N = 30 VUs y T = 1 s → **λ = 30 req/s**.
- Estrés: N = 400 VUs y T = 0.5 s → **λ_máx = 800 req/s**, es decir, **17.8 veces** la capacidad medida antes (45 req/s) y 10.4 veces la de después (77 req/s).
- D, el volumen medio por petición, es de **58.5 KB** en carga (383.5 MB recibidos en total). El mayor aporte viene de `inventory_item` (≈ 200 KB, 1 050 lotes sin paginar) y `orders` (≈ 266 KB, 300 pedidos sin paginar).

**Ley de utilización** (diagnóstico): con la demanda medida en serie, D_cpu ≈ Σ pᵢ·Sᵢ = 0.30·63.5 + 0.15·38.5 + 0.10·28.5 + 0.45·2.6 ≈ **28.8 ms/petición**, de modo que X_máx = 1 / D_cpu ≈ **35 req/s** en 1 vCPU. Esto es consistente con los 35–45 req/s observados. `lot_movements` aporta **0.30 · 63.5 / 28.8 = 66 %** de la demanda.

**3. Percentil 95 de latencia (L₉₅)** — el 95 % de las peticiones cumple tiempo de respuesta ≤ L₉₅:

| | Carga | Estrés |
|---|---|---|
| Antes | L₉₅ = 122.5 ms (cumple < 500) | L₉₅ = 5 001 ms (no cumple, saturado por timeout) |
| Después | L₉₅ = 91.4 ms (cumple < 500) | L₉₅ = 4 878 ms (no cumple) |

**4. Tasa de error HTTP** — (peticiones con código ≠ 2xx / total de peticiones) × 100 %

| | Carga | Estrés |
|---|---|---|
| Antes | 0 / 6 519 → **0 %** | **46.32 %** |
| Después | 0 / 6 608 → **0 %** | **4.18 %** |

**5. Porcentaje de mejora post-optimización** — Mejora = (inicial − optimizado) / inicial × 100 %

| Indicador | Inicial | Optimizado | **Mejora** |
|---|---|---|---|
| Latencia en serie de `lot_movements` | 63.45 ms | 4.0 ms | (63.45 − 4.0) / 63.45 = **93.7 %** |
| P95 de `lot_movements` bajo carga nominal | 131.2 ms | 67.8 ms | **48.3 %** |
| P95 global en carga | 122.5 ms | 91.4 ms | (122.5 − 91.4) / 122.5 = **25.4 %** |
| Latencia media en carga | 39.2 ms | 24.7 ms | **37.0 %** |
| Mediana (P50) en carga | 29.1 ms | 9.3 ms | **68.0 %** |
| Tasa de error en estrés | 46.32 % | 4.18 % | (46.32 − 4.18) / 46.32 = **91.0 %** |
| Throughput R en estrés (aumento deseado) | 24.62 req/s | 66.31 req/s | (66.31 − 24.62) / 24.62 = **+169.3 %** |
| Capacidad pico por escalón | 45.5 req/s | 76.9 req/s | **+69.0 %** |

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

**Validación cuantitativa (después).** Ver §4.4 punto 5. En el estrés, el punto de quiebre por errores se desplazó de **100–200 VUs a 300–400 VUs** ([stages-stress-after.json](tests-performance/results/stages-stress-after.json)):

| Escalón de VUs | 0→50 | 50→100 | 100→200 | 200→300 | 300→400 |
|---|---|---|---|---|---|
| R (req/s) | 45.8 | **76.9** | 72.2 | 72.8 | 67.0 |
| P95 (ms) | 214 | 1 072 | 2 688 | 4 010 | 5 001 |
| Error % | 0 | 0 | 0 | 0 | **12.8** |

![Grafana — estrés después](tests-performance/screenshots/grafana-stress-after.png)

![Grafana — carga después](tests-performance/screenshots/grafana-load-after.png)

**Cuellos de botella residuales** (siguiente iteración), medidos en serie después del cambio ([serial-latency-after.txt](tests-performance/results/serial-latency-after.txt)):
1. `GET /api/inventory/items/:id`: 42 ms y **200 KB**, porque devuelve todos los lotes del ítem (incluidos los agotados) sin paginar. Recomendación: filtrar `qtyOnHand > 0` y paginar.
2. `GET /api/orders`: 28 ms y **266 KB**, porque devuelve todo el historial no cancelado. Recomendación: paginar o filtrar por rango de fechas.
3. Con 1 vCPU, el costo fijo de Next.js por petición (~2.5 ms incluso en `/api/health`) limita la capacidad a ~80 req/s. Para crecer hace falta escalar horizontalmente; en ese escenario, SQLite (un solo escritor) deja de ser opción y conviene PostgreSQL, como en producción.

---

## 6. Matriz de Calidad del Producto (ISO/IEC 25010)

| Característica ISO 25010 | Evidencia / métrica en el portafolio | Resultado cuantitativo | Calificación (1 a 5) | Diagnóstico técnico |
|---|---|---|---|---|
| **Adecuación funcional** | Tasa de éxito de las pruebas unitarias y de Postman | 98/98 unitarias (100 %); **157/166 aserciones de Postman (94.58 %)**; 6 defectos funcionales (1 alto) | **3.5** | Las máquinas de estado de producción, el FIFO de inventario y la validación Zod se comportan correctamente en los caminos nominales y en la mayoría de las fronteras. Sin embargo, **DEF-01** (finalizar dos veces duplica inventario) y **DEF-02** (cantidades negativas) comprometen la corrección de los datos de inventario. |
| **Eficiencia de desempeño** | Latencia P95 y throughput en el perfil nominal; punto de quiebre | Nominal: **P95 = 91.4 ms**, 0 % de errores con 30 VUs (λ = 30 req/s); capacidad de **77 req/s** en 1 vCPU (2.6 veces la carga nominal) | **4.0** | Respuesta ágil bajo la carga nominal. Antes de la optimización, el margen sobre la carga nominal era de solo 1.5 veces; los índices lo ampliaron a 2.6 veces. La degradación bajo estrés es gradual (cola de CPU) y hay *payloads* grandes sin paginar. |
| **Fiabilidad** | Tasa de error y tolerancia a picos de tráfico | Estrés: errores de **46.3 % → 4.2 %**; colapso total (0 req/s) antes con ≥ 300 VUs; **0 % de errores** con 300 VUs después; 4 endpoints responden 500 ante entradas inválidas | **3.0** | Tolera hasta 4 veces la carga nominal sin errores, pero no tiene *backpressure*: al saturarse, la cola crece hasta el timeout en lugar de rechazar rápido (429/503). `process-runs/finish` hace 4 escrituras fuera de una transacción (riesgo de estado parcial). Requiere transacciones, límites de concurrencia y escalamiento ante picos. |
| **Mantenibilidad** | Complejidad ciclomática, acoplamiento, deuda técnica | V(G) promedio **4.91**, **V(G) máx = 42**; 15 funciones > 10 (10.7 %); duplicación **6.65 %**; CBO de `db.ts` = 39; 42 *code smells* en el backend | **3.0** | El 89 % de las funciones es simple, pero la lógica crítica del negocio se concentra en 3 *God functions* (V(G) 30–42) que mezclan HTTP, dominio y persistencia. No hay una capa de servicio o repositorio (acoplamiento directo a Prisma en 38 módulos). Requiere desacoplar los controladores y extraer servicios cohesivos. |
| **Seguridad** | Aserciones de autenticación y manejo defensivo | **100 % de las rutas `/api` protegidas** por el middleware (excepto health y auth, por diseño); JWT con firma verificada (token falsificado → 401); cookie `HttpOnly`; `passwordHash` nunca expuesto; **1 vulnerabilidad alta de revocación (SEC-01)**; fuga de errores internos en 40 handlers; 6 CVE en dependencias (1 crítica) | **3.0** | Autenticación robusta en el borde, pero autorización inconsistente: solo 21 de 39 archivos de rutas (32 de 54 operaciones) revalidan la cuenta contra la BD, por lo que **un usuario desactivado conserva acceso hasta 48 h**. Los mensajes de Prisma revelan el esquema. Faltan *rate limiting* en el login y la actualización de dependencias. |
| **Calificación global** | Promedio | (3.5 + 4.0 + 3.0 + 3.0 + 3.0) / 5 | **3.3 / 5** | |

---

## 7. Dictamen y Conclusiones de SQA

### ¿El software está listo para producción o clasifica como "suficientemente bueno" (*good enough software*)?

**Dictamen: suficientemente bueno para un piloto interno controlado, pero NO listo para producción abierta.**

A favor:
- La funcionalidad principal es correcta en los caminos nominales: 100 % de las pruebas unitarias y 94.6 % del contrato de API.
- El desempeño sobra para el perfil real de la cooperativa: P95 de 91 ms con 30 usuarios concurrentes y capacidad de 2.6 veces la carga esperada.

En contra, existen **cuatro bloqueadores de liberación**, cada uno respaldado por una prueba que falla de forma reproducible:
1. **DEF-01:** una corrida puede finalizarse varias veces y duplica el inventario. Es un defecto de integridad de datos en la operación principal.
2. **SEC-01:** las cuentas desactivadas conservan acceso a 22 operaciones de la API durante 48 h. Es crítico porque la app gestiona trabajadores *temporales* que se dan de baja.
3. **SEC-03:** dependencias con una CVE crítica.
4. **DEF-03/04 + SEC-02:** entradas inválidas provocan 500 y revelan el esquema de BD.

Su corrección es acotada: aproximadamente 1–2 días de trabajo, porque los cambios caben en `proxy.ts`, `responses.ts`, `schemas.ts`, `finish/route.ts` y `package.json`. Las pruebas ya escritas sirven como criterio de aceptación: al corregirlos, las 9 aserciones de Postman pasan a verde.

### ¿Qué deuda técnica y vicios de desarrollo previos se descubrieron al auditar el sistema?

1. **Handlers "gordos" sin capa de servicio.** La lógica de dominio vive dentro de los route handlers (V(G) 42, 40 y 30), y los 38 módulos se acoplan directamente a Prisma. Por eso fue necesario un doble de prueba del ORM para hacer pruebas unitarias, y el riesgo de regresión de cada cambio es alto.
2. **Esquema de BD sin índices en llaves foráneas.** Se asumió que el ORM o el motor los crean automáticamente, lo cual no ocurre en SQLite. Fue el cuello de botella dominante: 66 % de la CPU.
3. **Autorización dispersa e inconsistente.** Cada handler decide si llama a `verifySession()`, y la mitad no lo hace. La seguridad depende de la disciplina individual en lugar de estar centralizada.
4. **Manejo de errores genérico.** Un `catch` → 500 que serializa la excepción: confunde errores del cliente (400/404/409) con fallas del servidor y filtra información interna.
5. **Transacciones incompletas.** `process-runs/finish` y las ramas `pause`/`finish` de `step-executions` hacen varias escrituras sin `$transaction`, con riesgo de inconsistencia ante fallas parciales.
6. **Validación incompleta en las fronteras:** cantidades sin `.positive()` y duración que puede ser negativa.
7. **Endpoints sin paginación** que devuelven colecciones completas (200–266 KB por respuesta).
8. **Higiene de dependencias:** `bcrypt` y `bcryptjs` duplicados, CVE sin atender, 6.65 % de código duplicado y uso de `any` en filtros de consulta.
9. **Ausencia previa de pruebas automatizadas del backend:** el repositorio solo tenía pruebas E2E con Selenium sobre la UI.

### ¿Qué aprendizaje de arquitectura y aseguramiento de calidad se obtuvo de la experiencia?

- **Medir antes de optimizar.** La intuición apuntaba a bcrypt o al tamaño de `orders`. La combinación de la ley de utilización (demanda por endpoint × peso en el perfil) con el `EXPLAIN QUERY PLAN` señaló con precisión el SCAN de `InventoryMovement`. Un cambio de 14 líneas multiplicó la capacidad por 1.7 y redujo los errores bajo estrés en 91 %.
- **La complejidad ciclomática predice dónde están los defectos.** Los defectos de lógica DEF-01 y DEF-05 aparecieron justo en las dos funciones con mayor V(G). Además, V(G) dio un mínimo objetivo de casos de prueba (42) que guio el diseño de la suite de caja blanca.
- **Probar el contrato, no la implementación.** Las aserciones de Postman escritas contra el comportamiento *esperado* encontraron 6 defectos que el uso normal de la UI nunca habría provocado (re-finalizar, cantidades negativas, token de una cuenta desactivada).
- **La observabilidad debe correlacionar tráfico y recursos.** Ver la CPU al 100 % en el mismo eje de tiempo que la latencia permitió distinguir una saturación de cómputo de una contención de E/S o de memoria (estable en ~250 MiB). Sin Telegraf, el diagnóstico habría sido especulativo.
- **La seguridad debe estar centralizada por diseño.** Un middleware que solo valida firmas da una falsa sensación de protección. La autorización y la revocación deben vivir en un único punto obligatorio, no repetirse en cada handler.
- **La infraestructura de pruebas como código** (compose, dashboard provisionado, generador de colección, scripts de semilla) hace que la auditoría sea **reproducible**. Las mismas suites pueden ejecutarse en CI como *quality gate* después de cada cambio.

---

### Anexo A — Catálogo de defectos y recomendaciones

| ID | Severidad | Componente | Recomendación |
|---|---|---|---|
| DEF-01 | Alta | `process-runs/[id]/finish` | Rechazar con 409 si `status === COMPLETED` y envolver las 4 escrituras en `prisma.$transaction` |
| DEF-02 | Media | `lib/schemas.ts` | `quantity: z.number().positive()` |
| DEF-03 | Media | `orders`, `orders/[id]`, `auth/login` | Envolver `request.json()` en un `try` que devuelva 400 |
| DEF-04 | Media | Handlers con `create`/`update` | Mapear `P2002` → 409 y `P2025` → 404 en un *helper* común |
| DEF-05 | Baja | `step-executions` (finish) | Si `startedAt == null`, duración = `null` o 0 y no restar pausas |
| SEC-01 | Alta | `proxy.ts` | Llamar a `verifySession()` (o consultar `isActive` y expiración) en el middleware para todas las rutas `/api`; añadir revocación en el servidor (versión de sesión o lista de revocación) |
| SEC-02 | Media | `utils/responses.ts` | No serializar `error.message` al cliente; registrar el error en el servidor con un id de correlación |
| SEC-03 | Alta | `package.json` | Eliminar `bcrypt` (dejar `bcryptjs`, sin dependencias nativas) y actualizar `prisma` |
| SEC-04 | Media | `auth/login` | *Rate limiting* por IP y correo, con bloqueo progresivo |
| PERF-02 | Media | `inventory/items/:id`, `orders` | Paginación y filtrado de lotes agotados |
| MANT-01 | Media | Top-3 de V(G) | Extraer un servicio por acción (`StepExecutionService.start/pause/resume/finish`) con V(G) ≤ 10 |
