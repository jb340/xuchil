# /tests-performance — Dimensión 3: Eficiencia de desempeño y observabilidad

[Índice del reporte](../README.md) · Resultados: [Punto 4 — Rendimiento y observabilidad](../reporte/04-rendimiento-observabilidad/README.md) · [Punto 5 — Cuello de botella](../reporte/05-cuello-de-botella/README.md)

## Contenido

| Archivo | Descripción |
|---|---|
| [`docker-compose.yml`](docker-compose.yml) | App (Next.js en producción, limitada a 1 vCPU / 1 GiB), InfluxDB 1.8, Telegraf (CPU y memoria del contenedor), Grafana 11.3, grafana-image-renderer y k6 0.54 |
| [`k6/common.js`](k6/common.js) | Perfil operativo: mezcla ponderada de 7 transacciones, login único en `setup()`, métricas personalizadas y resumen JSON |
| [`k6/load_test.js`](k6/load_test.js) | Prueba de **carga**: 0 → 30 VUs (1 min), 30 VUs (3 min), → 0 (30 s); think time 1 s; *thresholds* P95 < 500 ms y errores < 1 % (global y por endpoint) |
| [`k6/stress_test.js`](k6/stress_test.js) | Prueba de **estrés**: escalones de 50 → 100 → 200 → 300 → 400 VUs; think time 0.5 s; los umbrales se evalúan sin abortar, para observar el punto de quiebre |
| [`seed-perf.sql`](seed-perf.sql) | Volumen de datos representativo: 20 mil lotes, 400 mil movimientos y 300 pedidos |
| [`grafana/`](grafana/) | Datasources y dashboard provisionados como código ([`build-dashboard.py`](grafana/build-dashboard.py)) |
| [`telegraf/telegraf.conf`](telegraf/telegraf.conf) | Recolección de CPU y memoria del contenedor de la app cada 2 s |
| [`run-perf.sh`](run-perf.sh) | Ejecuta un escenario y guarda su resumen |
| [`analyze-stages.mjs`](analyze-stages.mjs) | Calcula las métricas por escalón de VUs desde InfluxDB y localiza el punto de quiebre |

## Evidencia

**Capturas de Grafana** ([`screenshots/`](screenshots/)):

| Corrida | Antes de la optimización | Después de la optimización |
|---|---|---|
| Carga nominal | [grafana-load-before.png](screenshots/grafana-load-before.png) | [grafana-load-after.png](screenshots/grafana-load-after.png) |
| Estrés | [grafana-stress-before.png](screenshots/grafana-stress-before.png) | [grafana-stress-after.png](screenshots/grafana-stress-after.png) |

**Resultados** ([`results/`](results/)):
- Resumen por corrida: `summary-load-before.json`, `summary-load-after.json`, `summary-stress-before.json`, `summary-stress-after.json` (R, P95, tasa de error, D).
- Análisis por escalón: `stages-stress-before.json`, `stages-stress-after.json`.
- Latencia en serie por endpoint: `serial-latency-before.txt`, `serial-latency-after.txt`.

## Ejecución

```bash
# BD de rendimiento (desde la raíz)
DATABASE_URL=file:./perf.db npx prisma db push   # + seeds demo
sqlite3 prisma/perf.db < tests-performance/seed-perf.sql

cd tests-performance
docker compose up -d app influxdb telegraf grafana renderer
./run-perf.sh load load-before
./run-perf.sh stress stress-before
node analyze-stages.mjs stress-before
# Grafana: http://localhost:3001 → dashboard "Xuchil — Rendimiento y Observabilidad"
```

## Resultados clave

| Métrica | Antes | Después |
|---|---|---|
| P95 en carga nominal | 122.5 ms | 91.4 ms |
| Capacidad máxima | 45.5 req/s | 76.9 req/s |
| Tasa de error en estrés | 46.32 % | 4.18 % |
| Escalón en que los errores superan 1 % | 100→200 VUs | 300→400 VUs |
