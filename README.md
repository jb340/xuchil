# Auditoría de Calidad del Software 360° — Xuchil

**Portafolio Integral de SQA · Verificación y Validación (V&V) bajo ISO/IEC 25010**

Reporte técnico formal de la auditoría del backend REST de **Xuchil** (Next.js 16 + Prisma + SQLite). Este documento es el índice: cada punto del reporte se presenta en su propio README dentro de [`reporte/`](reporte/), en el orden que pide la consigna.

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
| **Dictamen** | Calificación ISO 25010 ponderada | **3.3 / 5 — "suficientemente bueno" para piloto interno, NO listo para producción** ([ver §9](reporte/09-dictamen/README.md)) |

## Índice del reporte

| Punto | Sección | Contenido | Resultado clave |
|---|---|---|---|
| 1 | [Descripción del Sistema Bajo Prueba (SUT)](reporte/01-sistema-bajo-prueba/README.md) | Materia previa, arquitectura, stack tecnológico, endpoints evaluados | Next.js 16 · Prisma 6 · SQLite/PostgreSQL · 54 operaciones HTTP |
| 2 | [Resultados de Inspección Estática](reporte/02-inspeccion-estatica/README.md) | V(G) de McCabe (E − N + 2P y π + 1) con CFG explícito, CBO/LCOM, deuda técnica (ESLint + SonarJS, jscpd, npm audit) | Top-3: V(G) = 42, 40, 30 · `db.ts` con CBO 39 |
| 3 | [Resultados de Pruebas Funcionales](reporte/03-pruebas-funcionales/README.md) | Caja blanca con base de caminos y valores frontera, contrato de API en Postman, smoke test | 100 % unitarias · 97.8 % cobertura · 94.6 % Postman |
| 4 | [Resultados de Rendimiento y Observabilidad](reporte/04-rendimiento-observabilidad/README.md) | Perfil operativo, carga vs. estrés, punto de quiebre, capturas de Grafana, modelado matemático | Quiebre en 100–200 VUs (antes) → 300–400 VUs (después) |
| 5 | [Diagnóstico de Cuello de Botella y Refactorización](reporte/05-cuello-de-botella/README.md) | Causa raíz (plan de ejecución SQLite), commit de mejora, validación antes/después | `SCAN` → `SEARCH USING INDEX`; capacidad +69 % |
| 8 | [Matriz de Calidad del Producto (ISO/IEC 25010)](reporte/08-matriz-iso25010/README.md) | 5 características con evidencia, resultado cuantitativo, calificación y diagnóstico | 3.5 · 4.0 · 3.0 · 3.0 · 3.0 → **3.3 / 5** |
| 9 | [Dictamen y Conclusiones de SQA](reporte/09-dictamen/README.md) | Respuesta a las preguntas de cierre (incluye el impacto de las mejoras) | Piloto interno sí; producción no (4 bloqueadores) |
| Anexo A | [Catálogo de defectos y recomendaciones](reporte/anexo-a-defectos/README.md) | 5 defectos funcionales, 4 de seguridad, 2 de rendimiento/mantenibilidad | 2 de severidad alta (DEF-01, SEC-01) |

> La numeración sigue la de la consigna (los puntos 6 y 7 del enunciado corresponden a la rúbrica, no al contenido del README).

---

## Estructura del repositorio

```
/metrics-static/          Dimensión 1 — análisis estático            (ver su README)
  eslint.sonar.config.mjs   ESLint + eslint-plugin-sonarjs (motor de reglas de SonarCloud, local)
  cfg-metrics.mjs           Construye el CFG de cada función (API del compilador TS) → V(G)
  coupling-metrics.mjs      CBO, Ca/Ce, inestabilidad, LCOM4 (Chidamber & Kemerer adaptado)
  reports/                  complexity.md|json, cfg/top1-3.md (grafos Mermaid), coupling.md|json,
                            eslint-sonar.json, jscpd/, npm-audit.json
/tests-functional/        Dimensión 2 — arnés de pruebas             (ver su README)
  unit/                     98 pruebas de caja blanca (Vitest) + doble de prueba de Prisma
  postman/                  colección v2.1 + entorno (+ generador build-collection.mjs)
  smoke/smoke-test.mjs      verificación rápida previa a las suites profundas
  reports/                  JUnit, cobertura, reporte Newman (JSON + HTML), salida del smoke
/tests-performance/       Dimensión 3 — rendimiento y observabilidad (ver su README)
  docker-compose.yml        app · InfluxDB · Telegraf · Grafana · image-renderer · k6
  k6/                       common.js (perfil operativo), load_test.js, stress_test.js
  seed-perf.sql             volumen de datos representativo (20 mil lotes, 400 mil movimientos)
  grafana/                  datasources y dashboard provisionados
  run-perf.sh, analyze-stages.mjs
  results/                  resúmenes JSON por corrida, análisis por escalón, latencia en serie
  screenshots/              capturas de Grafana (antes/después, carga/estrés)
/reporte/                 Reporte técnico segmentado (un README por punto)
README.md                 este índice y resumen ejecutivo
```

## Reproducción

```bash
# 0) Requisitos: Node 24, Docker. En la raíz: .env con SESSION_SECRET y DATABASE_URL="file:./dev.db"
npm install && npx prisma db push && npm run prisma:seed:demo && npx next build

# 1) Inspección estática
(cd metrics-static && npm install)
metrics-static/node_modules/.bin/eslint -c metrics-static/eslint.sonar.config.mjs --format json -o metrics-static/reports/eslint-sonar.json src
(cd metrics-static && node cfg-metrics.mjs && node coupling-metrics.mjs && npm run dup)
npm audit --omit=dev --json > metrics-static/reports/npm-audit.json

# 2) Pruebas funcionales
cd tests-functional && npm install
npm run test:unit                                           # Vitest + cobertura
(cd .. && npx next start &) && npm run test:smoke && npm run test:api   # servidor en :3000
cd ..

# 3) Rendimiento (BD de rendimiento independiente: prisma/perf.db)
DATABASE_URL=file:./perf.db npx prisma db push && (seeds demo) && sqlite3 prisma/perf.db < tests-performance/seed-perf.sql
cd tests-performance && docker compose up -d app influxdb telegraf grafana renderer
./run-perf.sh load load-before && ./run-perf.sh stress stress-before
#   → aplicar commit 2221863 (índices) + prisma db push → reiniciar app
./run-perf.sh load load-after && ./run-perf.sh stress stress-after
node analyze-stages.mjs stress-before stress-after   # Grafana: http://localhost:3001
```
