// common.js — Perfil operativo de Xuchil compartido por load_test.js y stress_test.js
import http from "k6/http";
import { check } from "k6";
import { Counter, Rate, Trend } from "k6/metrics";

export const BASE = __ENV.BASE_URL || "http://app:3000";
const LOT_MIN = Number(__ENV.LOT_MIN || 1), LOT_MAX = Number(__ENV.LOT_MAX || 20000);
const ITEM_MIN = Number(__ENV.ITEM_MIN || 1), ITEM_MAX = Number(__ENV.ITEM_MAX || 19);
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

export const successful = new Counter("successful_transactions");
export const non2xx = new Rate("non_2xx_rate");
export const payloadBytes = new Trend("payload_bytes"); // D: volumen de datos por petición

/** Mezcla de transacciones observada en el uso de la planta (pantallas de inventario,
 *  producción y pedidos). Los pesos suman 100. */
export const MIX = [
  { name: "lot_movements",   weight: 30, path: () => `/api/inventory/lots/${rnd(LOT_MIN, LOT_MAX)}/movements` },
  { name: "inventory_item",  weight: 15, path: () => `/api/inventory/items/${rnd(ITEM_MIN, ITEM_MAX)}` },
  { name: "products",        weight: 15, path: () => `/api/products` },
  { name: "orders",          weight: 10, path: () => `/api/orders` },
  { name: "pending_runs",    weight: 10, path: () => `/api/process-runs/pending` },
  { name: "units",           weight: 10, path: () => `/api/units` },
  { name: "health",          weight: 10, path: () => `/api/health` },
];
const CUM = MIX.reduce((acc, m) => [...acc, (acc.at(-1) ?? 0) + m.weight], []);

/** setup(): una sola autenticación (bcrypt es costoso por diseño); el token JWT se
 *  comparte con todos los VUs mediante la cabecera Cookie. */
export function login() {
  const res = http.post(`${BASE}/api/auth/login`, JSON.stringify({
    email: __ENV.K6_EMAIL || "admin@xuchil.com", password: __ENV.K6_PASSWORD || "Admin123",
  }), { headers: { "Content-Type": "application/json" }, tags: { name: "login" } });
  check(res, { "login 200": (r) => r.status === 200 });
  const token = res.cookies.session && res.cookies.session[0].value;
  if (!token) throw new Error(`login falló: ${res.status}`);
  return { token };
}

export function transaction(data) {
  const p = Math.random() * 100;
  const tx = MIX[CUM.findIndex((c) => p < c)];
  const res = http.get(`${BASE}${tx.path()}`, {
    headers: { Cookie: `session=${data.token}` },
    tags: { name: tx.name },
    timeout: "5s", // SLA máximo: más de 5 s se considera transacción fallida
  });
  const ok = check(res, {
    "status 2xx": (r) => r.status >= 200 && r.status < 300,
    "cuerpo JSON": (r) => (r.headers["Content-Type"] || "").includes("application/json"),
  });
  non2xx.add(!(res.status >= 200 && res.status < 300), { name: tx.name });
  if (ok) successful.add(1, { name: tx.name });
  payloadBytes.add(res.body ? res.body.length : 0, { name: tx.name });
}

/** Resumen JSON con las métricas que exige el modelado matemático del README. */
export function summary(data, file) {
  const m = data.metrics;
  const durS = data.state.testRunDurationMs / 1000;
  const total = m.http_reqs.values.count;
  const okTx = m.successful_transactions ? m.successful_transactions.values.count : 0;
  const out = {
    testid: __ENV.TEST_ID, duration_s: +durS.toFixed(1), total_requests: total,
    successful_transactions: okTx,
    throughput_R_req_s: +(okTx / durS).toFixed(2),
    error_rate_pct: +((m.non_2xx_rate ? m.non_2xx_rate.values.rate : 0) * 100).toFixed(3),
    http_req_failed_pct: +(m.http_req_failed.values.rate * 100).toFixed(3),
    p95_ms: +m.http_req_duration.values["p(95)"].toFixed(1),
    p90_ms: +m.http_req_duration.values["p(90)"].toFixed(1),
    avg_ms: +m.http_req_duration.values.avg.toFixed(1),
    med_ms: +m.http_req_duration.values.med.toFixed(1),
    max_ms: +m.http_req_duration.values.max.toFixed(1),
    max_vus: m.vus_max.values.max,
    avg_payload_bytes_D: +(m.payload_bytes ? m.payload_bytes.values.avg : 0).toFixed(0),
    data_received_MB: +(m.data_received.values.count / 1e6).toFixed(2),
    thresholds: Object.fromEntries(Object.entries(m).filter(([, v]) => v.thresholds)
      .map(([k, v]) => [k, Object.fromEntries(Object.entries(v.thresholds).map(([t, r]) => [t, r.ok ? "PASS" : "FAIL"]))])),
    per_endpoint_p95_ms: Object.fromEntries(Object.entries(m).filter(([k]) => k.startsWith("http_req_duration{name:"))
      .map(([k, v]) => [k.slice(23, -1), +v.values["p(95)"].toFixed(1)])),
  };
  return { [file]: JSON.stringify(out, null, 2), stdout: JSON.stringify(out, null, 2) + "\n" };
}
