// analyze-stages.mjs — Métricas por escalón de la prueba de estrés desde InfluxDB:
// VUs, throughput R, P95 y tasa de error por minuto → localiza el punto de quiebre
// (primer escalón con P95 ≥ 500 ms o error ≥ 1 %). Salida: results/stages-<testid>.json
import fs from "node:fs";
const INFLUX = process.env.INFLUX ?? "http://localhost:8086";
const q = async (query) => {
  const r = await fetch(`${INFLUX}/query?db=k6&epoch=ms&q=${encodeURIComponent(query)}`);
  const j = await r.json();
  return j.results[0].series?.[0]?.values ?? [];
};
const labels = ["0→50", "50→100", "100→200", "200→300", "300→400", "400→0"];
for (const id of process.argv.slice(2)) {
  // Inicio real = primera muestra de VUs del escenario (evita el desfase de arranque de docker)
  // (acotado por results/<id>.start para ignorar corridas previas interrumpidas con el mismo id)
  const launched = Date.parse(fs.readFileSync(`results/${id}.start`, "utf8").trim());
  const [[start]] = await q(`SELECT first("value") FROM "vus" WHERE "testid" = '${id}' AND time >= ${launched}ms`);
  const rows = [];
  for (let i = 0; i < 6; i++) {
    const a = start + i * 60_000, b = a + (i === 5 ? 30_000 : 60_000);
    const w = `"testid" = '${id}' AND time >= ${a}ms AND time < ${b}ms`;
    const [[, vus] = []] = await q(`SELECT max("value") FROM "vus" WHERE ${w}`);
    const [[, cnt] = []] = await q(`SELECT count("value") FROM "http_reqs" WHERE ${w}`);
    const [[, ok] = []] = await q(`SELECT sum("value") FROM "successful_transactions" WHERE ${w}`);
    const [[, p95] = []] = await q(`SELECT percentile("value", 95) FROM "http_req_duration" WHERE ${w}`);
    const [[, err] = []] = await q(`SELECT mean("value") FROM "non_2xx_rate" WHERE ${w}`);
    const secs = (b - a) / 1000;
    rows.push({ escalon: labels[i], vus_max: vus ?? 0, peticiones: cnt ?? 0, R_req_s: +((ok ?? 0) / secs).toFixed(1),
      p95_ms: +(p95 ?? 0).toFixed(0), error_pct: +((err ?? 0) * 100).toFixed(2) });
  }
  const brk = rows.find((r) => r.p95_ms >= 500 || r.error_pct >= 1);
  fs.writeFileSync(`results/stages-${id}.json`, JSON.stringify({ testid: id, stages: rows, breaking_point: brk ?? null }, null, 2));
  console.log(`\n== ${id}  (punto de quiebre: ${brk ? brk.escalon + " VUs" : "no alcanzado"})`);
  console.table(rows);
}
