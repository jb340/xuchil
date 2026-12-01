# /metrics-static — Dimensión 1: Inspección estática y métricas de producto

[Índice del reporte](../README.md) · Resultados e interpretación: [Punto 2 — Inspección estática](../reporte/02-inspeccion-estatica/README.md)

Análisis del código fuente del backend (`src/app/api`, `src/lib`, `src/utils`, `src/proxy.ts`) sin ejecutarlo.

## Contenido

| Archivo | Qué hace |
|---|---|
| [`cfg-metrics.mjs`](cfg-metrics.mjs) | Construye el grafo de flujo de control (CFG) de cada función con la API del compilador de TypeScript y calcula V(G) con las dos fórmulas: E − N + 2P y π + 1 (verifica que coincidan). |
| [`coupling-metrics.mjs`](coupling-metrics.mjs) | Calcula Ca, Ce, CBO, acoplamiento a entidades Prisma, inestabilidad y LCOM4 por módulo (Chidamber & Kemerer adaptado a un backend funcional). |
| [`eslint.sonar.config.mjs`](eslint.sonar.config.mjs) | ESLint 9 + `eslint-plugin-sonarjs` (motor de reglas de SonarCloud) con umbral de complejidad 10 y de complejidad cognitiva 15. |
| [`package.json`](package.json) | Herramientas usadas (`eslint-plugin-sonarjs`, `jscpd`, `typescript`). |

## Reportes generados ([`reports/`](reports/))

| Reporte | Contenido |
|---|---|
| [`complexity.md`](reports/complexity.md) / [`.json`](reports/complexity.json) | V(G), N, E y π de las 140 funciones del backend, ordenadas por complejidad |
| [`cfg/top1.md`](reports/cfg/top1.md), [`top2.md`](reports/cfg/top2.md), [`top3.md`](reports/cfg/top3.md) | Las 3 funciones más densas: nodos predicado con número de línea, cálculo formal y grafo Mermaid |
| [`coupling.md`](reports/coupling.md) / [`.json`](reports/coupling.json) | CBO y LCOM4 por módulo |
| [`eslint-sonar.json`](reports/eslint-sonar.json) | 180 *code smells* (ESLint + SonarJS) |
| [`jscpd/jscpd-report.json`](reports/jscpd/jscpd-report.json) | Duplicación de código (6.65 %) |
| [`npm-audit.json`](reports/npm-audit.json) | Vulnerabilidades de dependencias (1 crítica, 5 altas) |

## Ejecución

Desde la raíz del repositorio:

```bash
(cd metrics-static && npm install)
metrics-static/node_modules/.bin/eslint -c metrics-static/eslint.sonar.config.mjs --format json -o metrics-static/reports/eslint-sonar.json src
(cd metrics-static && node cfg-metrics.mjs && node coupling-metrics.mjs && npm run dup)
npm audit --omit=dev --json > metrics-static/reports/npm-audit.json
```

## Resultados clave

- V(G) promedio **4.91**, máximo **42** (`step-executions` POST); 15 de 140 funciones con V(G) > 10.
- Hubs de acoplamiento: `lib/db.ts` (CBO 39), `utils/responses.ts` (CBO 38, LCOM4 = 4), `lib/session.ts` (CBO 27).
- Deuda técnica: 180 *code smells* (42 en el backend), 6.65 % de duplicación y 6 vulnerabilidades en dependencias.
