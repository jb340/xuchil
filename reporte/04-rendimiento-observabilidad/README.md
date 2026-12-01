# Auditoría de Calidad 360° — Xuchil

[← 3. Resultados de Pruebas Funcionales](../03-pruebas-funcionales/README.md) · [Índice del reporte](../../README.md) · [5. Diagnóstico de Cuello de Botella y Refactorización →](../05-cuello-de-botella/README.md)

---

## 4. Resultados de Rendimiento y Observabilidad (Dimensión 3)

### 4.1 Infraestructura

`tests-performance/docker-compose.yml` levanta la app (Next.js en producción, **limitada a 1 vCPU / 1 GiB**), **k6 0.54** con salida a **InfluxDB 1.8**, **Telegraf**, que lee CPU y memoria del contenedor de la app desde la API de Docker, y **Grafana 11.3** con datasources y un dashboard provisionados como código. Así, el tráfico inyectado se correlaciona en tiempo real con el consumo de recursos. Las capturas se generan con `grafana-image-renderer`.

**Volumen de datos** (`seed-perf.sql`, ~2 años de operación): 19 ítems de inventario, **20 000 lotes**, **400 000 movimientos** y 300 pedidos con 600 artículos.

### 4.2 Perfil operativo y escenarios

Mezcla de transacciones ([common.js](../../tests-performance/k6/common.js)), con pesos tomados de las pantallas de uso:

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

**Punto de quiebre** (`analyze-stages.mjs` → [stages-stress-before.json](../../tests-performance/results/stages-stress-before.json)):

| Escalón de VUs | 0→50 | 50→100 | 100→200 | 200→300 | 300→400 |
|---|---|---|---|---|---|
| R (req/s) | 34.9 | **45.5** | 41.2 | 16.0 | 0 |
| P95 (ms) | **786** | 2 459 | 4 747 | 5 001 | 5 002 |
| Error % | 0 | 0 | **2.79** | 66.1 | 100 |

- El SLA de P95 se rompe en el primer escalón (~**40–50 VUs**).
- La capacidad máxima es de ~**45 req/s**, y la tasa de error supera 1 % entre **100 y 200 VUs**.
- Con 300 VUs el sistema **colapsa**: el throughput efectivo cae a 0 porque todas las peticiones superan el timeout de 5 s.
- Telegraf muestra la **CPU de la app al 100 % de su vCPU** desde el minuto 1: el recurso saturado es la CPU, no la memoria (~250 MiB estables).

![Grafana — estrés antes](../../tests-performance/screenshots/grafana-stress-before.png)

![Grafana — carga antes](../../tests-performance/screenshots/grafana-load-before.png)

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

[← 3. Resultados de Pruebas Funcionales](../03-pruebas-funcionales/README.md) · [Índice del reporte](../../README.md) · [5. Diagnóstico de Cuello de Botella y Refactorización →](../05-cuello-de-botella/README.md)
