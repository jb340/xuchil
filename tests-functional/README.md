# /tests-functional — Dimensión 2: Arnés de pruebas funcionales

[Índice del reporte](../README.md) · Resultados e interpretación: [Punto 3 — Pruebas funcionales](../reporte/03-pruebas-funcionales/README.md)

## Contenido

| Ruta | Tipo de prueba | Descripción |
|---|---|---|
| [`unit/`](unit/) | Unitarias de caja blanca (Vitest 3.2) | 98 casos sobre los módulos de mayor V(G) y los de seguridad, con base de caminos independientes y valores frontera |
| [`unit/prisma-mock.ts`](unit/prisma-mock.ts) | Doble de prueba | Sustituto de `PrismaClient` con transacciones interactivas y de arreglo |
| [`postman/xuchil-api.postman_collection.json`](postman/xuchil-api.postman_collection.json) | Integración y contrato de API (caja negra) | 58 requests, 166 aserciones: códigos HTTP, esquemas JSON y encadenamiento del token de sesión y de los IDs |
| [`postman/xuchil-local.postman_environment.json`](postman/xuchil-local.postman_environment.json) | Entorno | `baseUrl` y credenciales del seed demo |
| [`postman/build-collection.mjs`](postman/build-collection.mjs) | Generador | Produce la colección a partir de código mantenible |
| [`smoke/smoke-test.mjs`](smoke/smoke-test.mjs) | Prueba de humo | 5 verificaciones (health, middleware, login, catálogo, sesión) previas a las suites profundas |
| [`vitest.config.ts`](vitest.config.ts) | Configuración | Cobertura V8 de los 11 módulos críticos, reportes JUnit y JSON |

### Casos unitarios por archivo

| Archivo | Módulo | Casos |
|---|---|---|
| [`step-executions.test.ts`](unit/step-executions.test.ts) | `POST /api/step-executions/:stepId/:action` (V(G) = 42) | 31 |
| [`process-run-finish.test.ts`](unit/process-run-finish.test.ts) | `POST /api/process-runs/:id/finish` (V(G) = 40) | 12 |
| [`order-status.test.ts`](unit/order-status.test.ts) | `PUT /api/orders/:id/status` (V(G) = 30) | 12 |
| [`consumption.test.ts`](unit/consumption.test.ts) | `lib/consumption`, `lib/availability`, `lib/code-sequences` | 13 |
| [`auth-security.test.ts`](unit/auth-security.test.ts) | Login, JWT, middleware, `/api/users`, respuestas de error | 30 |

## Reportes ([`reports/`](reports/))

[`junit-unit.xml`](reports/junit-unit.xml) · [`unit-results.json`](reports/unit-results.json) · [`coverage/coverage-summary.json`](reports/coverage/coverage-summary.json) · [`newman-report.html`](reports/newman-report.html) · [`newman-report.json`](reports/newman-report.json) · [`smoke-result.txt`](reports/smoke-result.txt)

## Ejecución

```bash
cd tests-functional && npm install
npm run test:unit        # Vitest + cobertura (no requiere servidor)
# con el servidor en http://localhost:3000 (npx next start en la raíz, BD demo sembrada):
npm run test:smoke
npm run test:api         # Newman
```

## Resultados clave

| Suite | Resultado |
|---|---|
| Unitarias | **98/98 (100 %)** · cobertura 97.78 % sentencias / 90.14 % ramas |
| Postman | **157/166 aserciones (94.58 %)**; las 9 fallas corresponden a defectos reales documentados (DEF-01 a DEF-04, SEC-01, SEC-02) |
| Smoke | **5/5** |
