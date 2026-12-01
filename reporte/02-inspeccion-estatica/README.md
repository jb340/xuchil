# Auditoría de Calidad 360° — Xuchil

[← 1. Descripción del Sistema Bajo Prueba (SUT)](../01-sistema-bajo-prueba/README.md) · [Índice del reporte](../../README.md) · [3. Resultados de Pruebas Funcionales →](../03-pruebas-funcionales/README.md)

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
| 1 | `POST` — `api/step-executions/[stepId]/[action]/route.ts` | 127 | 167 | 41 | 167 − 127 + 2 = **42** | 41 + 1 = **42** | [CFG y predicados](../../metrics-static/reports/cfg/top1.md) |
| 2 | `POST` — `api/process-runs/[id]/finish/route.ts` | 128 | 166 | 39 | 166 − 128 + 2 = **40** | 39 + 1 = **40** | [CFG y predicados](../../metrics-static/reports/cfg/top2.md) |
| 3 | callback de `prisma.$transaction` en `PUT` — `api/orders/[id]/status/route.ts` | 90 | 118 | 29 | 118 − 90 + 2 = **30** | 29 + 1 = **30** | [CFG y predicados](../../metrics-static/reports/cfg/top3.md) |

**Trazado de los nodos predicado de la función #1** (`step-executions`, 41 predicados). La tabla completa con número de línea y el grafo Mermaid están en [top1.md](../../metrics-static/reports/cfg/top1.md).

| Bloque | Predicados | Decisiones |
|---|---|---|
| Validación de entrada | P1–P5 | `isNaN(stepId)`, acción ∉ {start, pause, resume, finish}, `payload?.workerId ?? null`, `!currentStep` |
| `case "start"` | P6–P19 | estado ≠ PENDING; body opcional (try/catch); `for…of materials` con 3 validaciones de tipo encadenadas con `&&` y `?.`; try/catch de la transacción; `instanceof InsufficientStockError` |
| `case "resume"` | P20–P23 | corrida ≠ PAUSED; paso ≠ BLOCKED; sin pausa activa |
| `case "pause"` | P24–P28 | paso ≠ IN_PROGRESS; JSON inválido (try/catch); esquema Zod; la corrida ya estaba pausada |
| `case "finish"` | P29–P40 | estado válido (`&&`); paso BLOCKED; pausa abierta; corrida PAUSED; `for…of` de pausas con solapamiento de intervalos (`&&`, 2 ternarios, `overlapEnd > overlapStart`) |
| Manejo global | P41 | `try/catch` externo → 500 |

**Interpretación.** Con V(G) = 42, esta función necesita al menos 42 casos para cubrir una base de caminos independientes; en la escala del SEI eso es **riesgo alto o muy alto** (> 40 = "no testeable"). La función es un *dispatcher* de 4 acciones en un solo `switch`, y cada rama es una máquina de estados con su propia persistencia: un candidato claro a dividirse en 4 funciones con V(G) ≤ 12. Las funciones #2 y #3 mezclan reglas de negocio (conversión a empaques, FIFO) con orquestación de E/S.

**Distribución global** ([complexity.md](../../metrics-static/reports/complexity.md)): 125 funciones (89.3 %) tienen riesgo bajo (≤ 10); 12 tienen riesgo moderado (11–20); 2, alto (21–40); y 1, muy alto (> 40).

### 2.2 Métricas orientadas a objetos: CBO y LCOM

El backend casi no tiene clases (solo `InsufficientStockError`), así que las métricas de Chidamber & Kemerer se aplican usando **el módulo como unidad**: cada `route.ts` encapsula estado (imports) y operaciones (GET/POST…). Además de CBO, se calculan el acoplamiento aferente (Ca), el eferente (Ce), la inestabilidad I = Ce / (Ca + Ce), el número de entidades Prisma manipuladas (acoplamiento a datos) y **LCOM4** (componentes conexos del grafo de funciones del módulo). Datos completos en [coupling.md](../../metrics-static/reports/coupling.md).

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

Herramientas: **ESLint 9 + `eslint-plugin-sonarjs` 3.0** (el mismo motor de reglas SonarJS que usa SonarCloud, ejecutado localmente), **jscpd** para duplicación y **npm audit** para vulnerabilidades. Reportes crudos en [metrics-static/reports/](../../metrics-static/reports/).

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

**Vulnerabilidades de código (revisión manual, confirmadas con pruebas en [§3](../03-pruebas-funcionales/README.md)):**

| ID | Severidad | Hallazgo |
|---|---|---|
| SEC-01 | **Alta** | El middleware `proxy.ts` solo verifica la firma del JWT. **22 operaciones** (`/api/orders`, `/api/inventory/*`, `/api/process-runs/*`, entre otros) no llaman a `verifySession()`, así que un usuario **desactivado o temporal expirado** sigue accediendo durante las 48 h de vigencia del token. El logout solo borra la cookie del cliente: no hay revocación en el servidor. |
| SEC-02 | Media | `serverError()` devuelve `error.name` y `error.message` al cliente. Los 40 handlers que le pasan la excepción **filtran el texto interno de Prisma** (modelo, campos, restricción violada). |
| SEC-03 | Alta | Dependencias con CVE (crítica en `tar`). |
| SEC-04 | Media | No hay *rate limiting* ni bloqueo por intentos en `/api/auth/login` (fuerza bruta). |


---

[← 1. Descripción del Sistema Bajo Prueba (SUT)](../01-sistema-bajo-prueba/README.md) · [Índice del reporte](../../README.md) · [3. Resultados de Pruebas Funcionales →](../03-pruebas-funcionales/README.md)
