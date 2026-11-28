// stress_test.js — Prueba de ESTRÉS: incremento agresivo de VUs hasta el punto de quiebre.
// Escalones de 1 min: 50 → 100 → 200 → 300 → 400 VUs con think-time de 0.5 s
// (λ teórica máxima = 400 / 0.5 = 800 req/s). Los umbrales se evalúan pero NO abortan la
// prueba: se busca observar dónde P95 > 500 ms y la tasa de error > 1 % (punto de quiebre).
import { sleep } from "k6";
import { login, transaction, summary } from "./common.js";

const T = Number(__ENV.THINK || 0.5);

export const options = {
  tags: { testid: __ENV.TEST_ID || "stress" },
  stages: [
    { duration: "1m", target: 50 },
    { duration: "1m", target: 100 },
    { duration: "1m", target: 200 },
    { duration: "1m", target: 300 },
    { duration: "1m", target: 400 },
    { duration: "30s", target: 0 },
  ],
  thresholds: {
    http_req_duration: ["p(95)<500"],
    http_req_failed: ["rate<0.01"],
    non_2xx_rate: ["rate<0.01"],
    // sub-métricas por endpoint (para diagnóstico del cuello de botella)
    ...Object.fromEntries(["lot_movements", "inventory_item", "products", "orders", "pending_runs", "units", "health"]
      .map((n) => [`http_req_duration{name:${n}}`, ["p(95)<500"]])),
  },
  summaryTrendStats: ["avg", "min", "med", "max", "p(90)", "p(95)", "p(99)"],
};

export const setup = login;
export default function (data) {
  transaction(data);
  sleep(T);
}
export const handleSummary = (d) => summary(d, `/results/summary-${__ENV.TEST_ID || "stress"}.json`);
