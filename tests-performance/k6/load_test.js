// load_test.js — Prueba de CARGA (línea base, perfil operativo nominal)
//
// Perfil operativo (Pressman cap. 20):  Tasa de llegada teórica λ = N / T
//   N = 30 usuarios concurrentes (operadores + administración en turno pico)
//   T = 1 s de think-time entre transacciones
//   λ = 30 / 1 = 30 peticiones/s (cota superior; la real es N / (T + R_resp))
// Umbrales de aceptación obligatorios: P95 < 500 ms y tasa de error HTTP < 1 %.
import { sleep } from "k6";
import { login, transaction, summary } from "./common.js";

const N = Number(__ENV.VUS || 30);
const T = Number(__ENV.THINK || 1);

export const options = {
  tags: { testid: __ENV.TEST_ID || "load" },
  stages: [
    { duration: "1m", target: N },   // rampa de subida
    { duration: "3m", target: N },   // meseta nominal
    { duration: "30s", target: 0 },  // rampa de bajada
  ],
  thresholds: {
    http_req_duration: ["p(95)<500"],
    http_req_failed: ["rate<0.01"],
    non_2xx_rate: ["rate<0.01"],
    checks: ["rate>0.99"],
    "http_req_duration{name:lot_movements}": ["p(95)<500"],
    "http_req_duration{name:inventory_item}": ["p(95)<500"],
    "http_req_duration{name:products}": ["p(95)<500"],
    "http_req_duration{name:orders}": ["p(95)<500"],
    "http_req_duration{name:pending_runs}": ["p(95)<500"],
    "http_req_duration{name:units}": ["p(95)<500"],
    "http_req_duration{name:health}": ["p(95)<500"],
  },
  summaryTrendStats: ["avg", "min", "med", "max", "p(90)", "p(95)", "p(99)"],
};

export const setup = login;
export default function (data) {
  transaction(data);
  sleep(T);
}
export const handleSummary = (d) => summary(d, `/results/summary-${__ENV.TEST_ID || "load"}.json`);
