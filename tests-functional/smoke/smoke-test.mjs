#!/usr/bin/env node
// Smoke test: verificación rápida (< 30 s) de que el backend inicializó y responde
// antes de ejecutar las suites profundas (Postman/k6). Sale con código ≠ 0 si algo falla.
//   Uso: BASE_URL=http://localhost:3000 node smoke/smoke-test.mjs
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const EMAIL = process.env.SMOKE_EMAIL ?? "admin@xuchil.com";
const PASSWORD = process.env.SMOKE_PASSWORD ?? "Admin123";
const TIMEOUT_MS = 5000;

const results = [];
async function check(name, fn) {
  const t0 = performance.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: +(performance.now() - t0).toFixed(1) });
  } catch (e) {
    results.push({ name, ok: false, ms: +(performance.now() - t0).toFixed(1), error: e.message });
  }
}
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
const get = (path, init = {}) => fetch(BASE + path, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });

// Espera a que el servidor acepte conexiones (máx. 60 s)
for (let i = 0; i < 60; i++) {
  try { await get("/api/health"); break; } catch { await new Promise((r) => setTimeout(r, 1000)); }
}

let cookie = "";
await check("GET /api/health → 200, BD ok, secreto configurado", async () => {
  const r = await get("/api/health");
  assert(r.status === 200, `status ${r.status}`);
  const b = await r.json();
  assert(b.database === "ok", `database=${b.database}`);
  assert(b.sessionSecretConfigured === true, "SESSION_SECRET ausente");
});
await check("GET /api/orders sin sesión → 401 (middleware activo)", async () => {
  const r = await get("/api/orders");
  assert(r.status === 401, `status ${r.status}`);
});
await check("POST /api/auth/login → 200 + cookie de sesión", async () => {
  const r = await get("/api/auth/login", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  assert(r.status === 200, `status ${r.status}`);
  cookie = (r.headers.get("set-cookie") ?? "").split(";")[0];
  assert(cookie.startsWith("session="), "sin cookie session");
});
await check("GET /api/units autenticado → 200 y arreglo no vacío", async () => {
  const r = await get("/api/units", { headers: { cookie } });
  assert(r.status === 200, `status ${r.status}`);
  const b = await r.json();
  assert(Array.isArray(b) && b.length > 0, "catálogo de unidades vacío (¿falta seed?)");
});
await check("GET /api/users/me autenticado → 200", async () => {
  const r = await get("/api/users/me", { headers: { cookie } });
  assert(r.status === 200, `status ${r.status}`);
});

console.table(results);
const failed = results.filter((r) => !r.ok);
console.log(failed.length ? `SMOKE FAIL (${failed.length}/${results.length})` : `SMOKE OK (${results.length}/${results.length})`);
process.exit(failed.length ? 1 : 0);
