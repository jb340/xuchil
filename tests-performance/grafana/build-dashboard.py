"""Genera grafana/dashboards/xuchil-k6.json (dashboard provisionado)."""
import json, pathlib

TF = '"testid" =~ /^$testid$/ AND $timeFilter'
K6 = {"type": "influxdb", "uid": "k6influx"}
TG = {"type": "influxdb", "uid": "telegrafinflux"}
pid = 0

def tgt(q, alias, ds=K6, ref="A"):
    return {"datasource": ds, "query": q, "rawQuery": True, "resultFormat": "time_series", "alias": alias, "refId": ref}

def panel(title, targets, x, y, w=12, h=8, unit="short", kind="timeseries", thresholds=None, desc="", ds=K6, extra=None):
    global pid
    pid += 1
    p = {
        "id": pid, "title": title, "type": kind, "description": desc, "datasource": ds,
        "gridPos": {"x": x, "y": y, "w": w, "h": h},
        "targets": [tgt(q, a, ds, chr(65 + i)) for i, (q, a) in enumerate(targets)],
        "fieldConfig": {"defaults": {"unit": unit, "custom": {"lineWidth": 2, "fillOpacity": 8, "spanNulls": True},
                                     "thresholds": {"mode": "absolute", "steps": thresholds or [{"color": "green", "value": None}]}},
                        "overrides": []},
        "options": {"legend": {"displayMode": "table", "placement": "bottom", "calcs": ["mean", "max"]},
                    "tooltip": {"mode": "multi"}},
    }
    if thresholds and kind == "timeseries":
        p["fieldConfig"]["defaults"]["custom"]["thresholdsStyle"] = {"mode": "line+area"}
    if kind == "stat":
        p["options"] = {"reduceOptions": {"calcs": ["lastNotNull"], "fields": ""}, "colorMode": "background", "graphMode": "none", "textMode": "value_and_name"}
    if extra:
        p.update(extra)
    return p

SLA = [{"color": "green", "value": None}, {"color": "red", "value": 500}]
ERR = [{"color": "green", "value": None}, {"color": "red", "value": 1}]
panels = [
    panel("P95 global (ms)", [(f'SELECT percentile("value", 95) FROM "http_req_duration" WHERE {TF}', "P95")], 0, 0, 6, 4, "ms", "stat", SLA),
    panel("Tasa de error HTTP (%)", [(f'SELECT mean("value")*100 FROM "non_2xx_rate" WHERE {TF}', "Error %")], 6, 0, 6, 4, "percent", "stat", ERR),
    panel("Peticiones totales", [(f'SELECT count("value") FROM "http_reqs" WHERE {TF}', "Total")], 12, 0, 6, 4, "short", "stat"),
    panel("VUs máximos", [(f'SELECT max("value") FROM "vus" WHERE {TF}', "VUs")], 18, 0, 6, 4, "short", "stat"),
    panel("Usuarios virtuales (VUs) vs. throughput (req/s)", [
        (f'SELECT max("value") FROM "vus" WHERE {TF} GROUP BY time(5s) fill(null)', "VUs"),
        (f'SELECT sum("value")/5 FROM "http_reqs" WHERE {TF} GROUP BY time(5s) fill(0)', "Throughput req/s"),
    ], 0, 4, 12, 9, "short", desc="Carga inyectada y rendimiento efectivo R"),
    panel("Latencia http_req_duration — percentiles (ms)", [
        (f'SELECT percentile("value", 99) FROM "http_req_duration" WHERE {TF} GROUP BY time(5s) fill(null)', "P99"),
        (f'SELECT percentile("value", 95) FROM "http_req_duration" WHERE {TF} GROUP BY time(5s) fill(null)', "P95"),
        (f'SELECT percentile("value", 90) FROM "http_req_duration" WHERE {TF} GROUP BY time(5s) fill(null)', "P90"),
        (f'SELECT median("value") FROM "http_req_duration" WHERE {TF} GROUP BY time(5s) fill(null)', "P50"),
    ], 12, 4, 12, 9, "ms", thresholds=SLA, desc="Línea roja: umbral de aceptación P95 < 500 ms"),
    panel("P95 por endpoint (ms)", [
        (f'SELECT percentile("value", 95) FROM "http_req_duration" WHERE {TF} AND "name" != \'login\' GROUP BY time(10s), "name" fill(null)', "$tag_name"),
    ], 0, 13, 12, 9, "ms", thresholds=SLA),
    panel("Tasa de error HTTP (%) y respuestas por código", [
        (f'SELECT mean("value")*100 FROM "non_2xx_rate" WHERE {TF} GROUP BY time(5s) fill(null)', "Error %"),
        (f'SELECT count("value")/5 FROM "http_reqs" WHERE {TF} GROUP BY time(5s), "status" fill(0)', "HTTP $tag_status (req/s)"),
    ], 12, 13, 12, 9, "short", thresholds=ERR),
    panel("CPU del contenedor app (%) — límite 1 vCPU = 100 %", [
        ('SELECT mean("usage_percent") FROM "docker_container_cpu" WHERE "container_name" = \'xuchil-app\' AND "cpu" = \'cpu-total\' AND $timeFilter GROUP BY time(4s) fill(null)', "CPU app %"),
    ], 0, 22, 12, 8, "percent", ds=TG, thresholds=[{"color": "green", "value": None}, {"color": "orange", "value": 85}]),
    panel("Memoria del contenedor app", [
        ('SELECT mean("usage") - mean("cache") FROM "docker_container_mem" WHERE "container_name" = \'xuchil-app\' AND $timeFilter GROUP BY time(4s) fill(null)', "RSS app"),
    ], 12, 22, 12, 8, "bytes", ds=TG),
]

dash = {
    "uid": "xuchil-k6", "title": "Xuchil — Rendimiento y Observabilidad (k6 + Telegraf)",
    "tags": ["k6", "sqa", "xuchil"], "timezone": "browser", "schemaVersion": 39, "version": 1,
    "time": {"from": "now-15m", "to": "now"}, "refresh": "10s",
    "templating": {"list": [{
        "name": "testid", "label": "Prueba", "type": "query", "datasource": K6,
        "query": 'SHOW TAG VALUES FROM "http_reqs" WITH KEY = "testid"', "refresh": 2,
        "current": {}, "includeAll": False, "multi": False,
    }]},
    "panels": panels,
}
out = pathlib.Path(__file__).parent / "dashboards" / "xuchil-k6.json"
out.write_text(json.dumps(dash, indent=2, ensure_ascii=False))
print("dashboard:", out, "paneles:", len(panels))
