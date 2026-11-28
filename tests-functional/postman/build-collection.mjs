// Genera la colección Postman v2.1 (caja negra / contrato de API) de Xuchil.
//   node postman/build-collection.mjs  →  postman/xuchil-api.postman_collection.json
//
// Convenciones:
//  - El token JWT de sesión se extrae del Set-Cookie del login y se encadena en la variable
//    {{adminToken}} / {{operatorToken}} / {{tempToken}} (equivalente a un bearer token).
//  - Los IDs creados (productId, orderId, templateId, runId, stepId, userId) se encadenan.
//  - Las pruebas marcadas [DEF-xx]/[SEC-xx] afirman el CONTRATO ESPERADO; si fallan, el fallo
//    está justificado técnicamente en README.md §3 (defecto real detectado, no error de la prueba).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));

const S = {
  error: { type: "object", required: ["error"], properties: { error: { type: "string" } } },
  validation: {
    type: "object", required: ["error", "details"],
    properties: { error: { type: "string" }, details: { type: "object", required: ["fieldErrors"] } },
  },
  health: {
    type: "object", required: ["sessionSecretConfigured", "database", "nodeEnv"],
    properties: { sessionSecretConfigured: { type: "boolean" }, database: { enum: ["ok", "error", "unknown"] }, nodeEnv: { type: "string" } },
  },
  unitList: { type: "array", minItems: 1, items: { type: "object", required: ["id", "name", "factorToBase"], properties: { id: { type: "integer" }, name: { type: "string" } } } },
  product: {
    type: "object", required: ["id", "sku", "name", "categoryId", "isActive"],
    properties: { id: { type: "integer" }, sku: { type: "string", pattern: "^[A-Z]{3}\\d{3,}$" }, name: { type: "string" }, isActive: { type: "boolean" } },
  },
  order: {
    type: "object", required: ["id", "clientName", "deliveryDate", "status", "orderItems"],
    properties: {
      id: { type: "integer" }, clientName: { type: "string" }, status: { enum: ["SCHEDULED", "DELIVERED", "CANCELLED"] },
      orderItems: { type: "array", minItems: 1, items: { type: "object", required: ["productVariantId", "quantity"] } },
    },
  },
  run: {
    type: "object", required: ["id", "batchCode", "status", "stepExecutions"],
    properties: { id: { type: "integer" }, batchCode: { type: "string", pattern: "^BATCH-" }, stepExecutions: { type: "array", minItems: 1 } },
  },
  step: { type: "object", required: ["id", "status"], properties: { status: { enum: ["PENDING", "IN_PROGRESS", "DONE", "BLOCKED", "SKIPPED"] } } },
  userPublic: {
    type: "object", required: ["id", "email", "isActive", "worker"],
    not: { required: ["passwordHash"] },
    properties: { email: { type: "string", format: "email" } },
  },
};

const t = (name, code) => `pm.test(${JSON.stringify(name)}, function () {\n${code}\n});`;
const status = (code) => t(`HTTP ${code}`, `  pm.response.to.have.status(${code});`);
const schema = (name) => t(`Esquema JSON: ${name}`, `  pm.response.to.have.jsonSchema(${JSON.stringify(S[name])});`);
const fast = (ms = 1000) => t(`Tiempo de respuesta < ${ms} ms`, `  pm.expect(pm.response.responseTime).to.be.below(${ms});`);
const noLeak = t("Sin fuga de detalles internos (stack/SQL) en el error",
  `  const txt = pm.response.text();\n  pm.expect(txt).to.not.match(/prisma|SQLITE|at \\w+ \\(|\\.ts:\\d+/i);`);

function req(name, method, url, { body, token = "adminToken", tests = [], pre = "", raw } = {}) {
  const headers = [{ key: "Content-Type", value: "application/json" }];
  if (token) headers.push({ key: "Cookie", value: `session={{${token}}}` });
  return {
    name,
    event: [
      ...(pre ? [{ listen: "prerequest", script: { type: "text/javascript", exec: pre.split("\n") } }] : []),
      { listen: "test", script: { type: "text/javascript", exec: tests.join("\n").split("\n") } },
    ],
    request: {
      method,
      header: headers,
      url: { raw: `{{baseUrl}}${url}`, host: ["{{baseUrl}}"], path: url.replace(/^\//, "").split("?")[0].split("/"),
        ...(url.includes("?") ? { query: url.split("?")[1].split("&").map((kv) => ({ key: kv.split("=")[0], value: kv.split("=")[1] })) } : {}) },
      ...(body !== undefined || raw !== undefined
        ? { body: { mode: "raw", raw: raw ?? JSON.stringify(body, null, 2), options: { raw: { language: "json" } } } }
        : {}),
    },
  };
}
const saveToken = (varName) =>
  t(`Encadena token de sesión en {{${varName}}}`, `  const c = pm.response.headers.get("Set-Cookie") || "";
  const m = c.match(/session=([^;]+)/);
  pm.expect(m, "Set-Cookie session").to.not.be.null;
  pm.expect(c).to.match(/HttpOnly/i);
  pm.environment.set("${varName}", m[1]);`);

const folders = [
  {
    name: "01 · Salud y autenticación",
    item: [
      req("Health-check público", "GET", "/api/health", { token: null, tests: [status(200), schema("health"), t("BD operativa", `  pm.expect(pm.response.json().database).to.eql("ok");`), fast(500)] }),
      req("API protegida sin sesión → 401", "GET", "/api/orders", { token: null, tests: [status(401)] }),
      req("API protegida con token falsificado → 401", "GET", "/api/orders", {
        token: null, tests: [status(401)],
        pre: `pm.request.headers.upsert({ key: "Cookie", value: "session=eyJhbGciOiJIUzI1NiJ9.eyJhdXRoVXNlcklkIjoxLCJpc0FkbWluIjp0cnVlfQ.firmaInvalida" });`,
      }),
      req("Login sin contraseña → 400", "POST", "/api/auth/login", { token: null, body: { email: "admin@xuchil.com" }, tests: [status(400), schema("error")] }),
      req("Login con contraseña incorrecta → 401 (mensaje genérico)", "POST", "/api/auth/login", {
        token: null, body: { email: "admin@xuchil.com", password: "incorrecta" },
        tests: [status(401), t("No revela si el correo existe", `  pm.expect(pm.response.json().error).to.eql("Invalid email or password");`)],
      }),
      req("Login con JSON malformado → 400 [DEF-03]", "POST", "/api/auth/login", { token: null, raw: "{email:", tests: [status(400), noLeak] }),
      req("Login administrador → 200", "POST", "/api/auth/login", {
        token: null, body: { email: "{{adminEmail}}", password: "{{adminPassword}}" }, tests: [status(200), saveToken("adminToken"), fast(1500)],
      }),
      req("Login operador → 200", "POST", "/api/auth/login", {
        token: null, body: { email: "{{operatorEmail}}", password: "{{operatorPassword}}" }, tests: [status(200), saveToken("operatorToken")],
      }),
    ],
  },
  {
    name: "02 · Catálogos",
    item: [
      req("Unidades", "GET", "/api/units", { tests: [status(200), schema("unitList"), t("Encadena unitId (kg)", `  const kg = pm.response.json().find(u => u.name === "kg");\n  pm.environment.set("unitId", kg ? kg.id : pm.response.json()[0].id);`)] }),
      req("Variantes de producto", "GET", "/api/product-variants", {
        tests: [status(200), t("Arreglo con al menos una variante", `  const v = pm.response.json();\n  pm.expect(v).to.be.an("array").that.is.not.empty;\n  pm.environment.set("variantId", v[0].id);`)],
      }),
      req("Siguiente SKU de categoría", "GET", "/api/products/next-sku?category_id=1", {
        tests: [status(200), t("SKU con convención AAA###", `  const b = pm.response.json();\n  pm.expect(b.sku).to.match(/^[A-Z]{3}\\d{3}$/);\n  pm.environment.set("nextSku", b.sku);`)],
      }),
      req("Siguiente SKU — category_id no numérico → 400", "GET", "/api/products/next-sku?category_id=abc", { tests: [status(400), schema("error")] }),
      req("Siguiente SKU — categoría inexistente → 404", "GET", "/api/products/next-sku?category_id=999999", { tests: [status(404), schema("error")] }),
    ],
  },
  {
    name: "03 · Productos (autorización por rol)",
    item: [
      req("Crear producto como operador → 403", "POST", "/api/products", { token: "operatorToken", body: { categoryId: 1, sku: "XXX999", name: "No autorizado" }, tests: [status(403)] }),
      req("Crear producto sin sku → 400 + detalles", "POST", "/api/products", {
        body: { categoryId: 1, name: "Sin SKU" },
        tests: [status(400), schema("validation"), t("Señala el campo sku", `  pm.expect(pm.response.json().details.fieldErrors).to.have.property("sku");`)],
      }),
      req("Crear producto con campo extra → 400 (strictObject)", "POST", "/api/products", { body: { categoryId: 1, sku: "ZZZ001", name: "X", hack: true }, tests: [status(400)] }),
      req("Crear producto válido → 201", "POST", "/api/products", {
        body: { categoryId: 1, sku: "{{nextSku}}", name: "Harina QA {{$timestamp}}", defaultUnitId: 1 },
        tests: [status(201), schema("product"), t("Encadena productId", `  pm.environment.set("productId", pm.response.json().id);`)],
      }),
      req("Crear producto con SKU duplicado → 409 [DEF-04]", "POST", "/api/products", {
        body: { categoryId: 1, sku: "{{nextSku}}", name: "Duplicado" }, tests: [status(409), noLeak],
      }),
    ],
  },
  {
    name: "04 · Pedidos",
    item: [
      req("Crear pedido válido → 201", "POST", "/api/orders", {
        body: { clientName: "Cliente QA", addressText: "Av. Siempre Viva 123", deliveryDate: "2027-01-15T10:00:00.000Z", deliveryVariant: "PERSONAL",
          orderItems: [{ productVariantId: "{{variantId}}", quantity: 2, unitId: 5 }] },
        pre: `// el variantId encadenado se envía como número\nconst b = JSON.parse(pm.request.body.raw.replace('"{{variantId}}"', pm.environment.get("variantId")));\npm.request.body.raw = JSON.stringify(b);`,
        tests: [status(201), schema("order"), t("Estado inicial SCHEDULED y encadena orderId", `  const b = pm.response.json();\n  pm.expect(b.status).to.eql("SCHEDULED");\n  pm.environment.set("orderId", b.id);`)],
      }),
      req("Consultar pedido creado", "GET", "/api/orders/{{orderId}}", {
        tests: [status(200), schema("order"), t("Corresponde al ID encadenado", `  pm.expect(pm.response.json().id).to.eql(Number(pm.environment.get("orderId")));`)],
      }),
      req("Pedido sin artículos → 400 (frontera min=1)", "POST", "/api/orders", {
        body: { clientName: "QA", addressText: "X", deliveryDate: "2027-01-15T10:00:00.000Z", orderItems: [] }, tests: [status(400), schema("validation")],
      }),
      req("Pedido con fecha no ISO → 400", "POST", "/api/orders", {
        body: { clientName: "QA", addressText: "X", deliveryDate: "15/01/2027", orderItems: [{ productVariantId: 1, quantity: 1 }] }, tests: [status(400), schema("validation")],
      }),
      req("Pedido con cantidad negativa → 400 [DEF-02]", "POST", "/api/orders", {
        body: { clientName: "QA", addressText: "X", deliveryDate: "2027-01-15T10:00:00.000Z", orderItems: [{ productVariantId: 1, quantity: -5 }] }, tests: [status(400)],
      }),
      req("Pedido con JSON malformado → 400 [DEF-03]", "POST", "/api/orders", { raw: "{\"clientName\": ", tests: [status(400)] }),
      req("Marcar pedido como entregado → 200 + advertencias de stock", "PUT", "/api/orders/{{orderId}}/status", {
        body: "DELIVERED",
        tests: [status(200), t("Estado DELIVERED, deliveredAt y stockWarnings[]", `  const b = pm.response.json();\n  pm.expect(b.status).to.eql("DELIVERED");\n  pm.expect(b.deliveredAt).to.be.a("string");\n  pm.expect(b.stockWarnings).to.be.an("array");`)],
      }),
      req("Estado fuera de dominio → 400", "PUT", "/api/orders/{{orderId}}/status", { body: "SHIPPED", tests: [status(400), schema("validation")] }),
      req("Revertir a SCHEDULED → 200 y limpia deliveredAt", "PUT", "/api/orders/{{orderId}}/status", {
        body: "SCHEDULED", tests: [status(200), t("deliveredAt = null", `  pm.expect(pm.response.json().deliveredAt).to.be.null;`)],
      }),
      req("Pedido con ID no numérico → 400", "GET", "/api/orders/abc", { tests: [status(400), schema("error")] }),
      req("Pedido inexistente → 404", "GET", "/api/orders/999999", { tests: [status(404), schema("error")] }),
      req("Cancelar pedido como operador → 403", "DELETE", "/api/orders/{{orderId}}", { token: "operatorToken", tests: [status(403)] }),
      req("Cancelar pedido como admin → 204", "DELETE", "/api/orders/{{orderId}}", { tests: [status(204)] }),
      req("Pedido cancelado ya no es visible → 404", "GET", "/api/orders/{{orderId}}", { tests: [status(404)] }),
      req("Cancelar pedido inexistente → 404 [DEF-04]", "DELETE", "/api/orders/999999", { tests: [status(404), noLeak] }),
    ],
  },
  {
    name: "05 · Producción (plantilla → corrida → pasos)",
    item: [
      req("Crear plantilla de 1 paso (admin) → 201", "POST", "/api/process-templates/create-with-steps", {
        body: { productVariantId: 1, name: "Plantilla QA", steps: [{ name: "Mezclado", idealDurationMin: 10 }] },
        tests: [status(201), t("Encadena templateId", `  pm.environment.set("templateId", pm.response.json().id);`)],
      }),
      req("Plantilla sin pasos → 400 (frontera min=1)", "POST", "/api/process-templates/create-with-steps", {
        body: { productVariantId: 1, name: "Vacía", steps: [] }, tests: [status(400), schema("validation")],
      }),
      req("Iniciar corrida de producción → 201", "POST", "/api/process-runs", {
        token: "operatorToken",
        body: { productVariantId: 1, processTemplateId: "{{templateId}}", plannedQty: 10, plannedUnitId: 1 },
        pre: `pm.request.body.raw = pm.request.body.raw.replace('"{{templateId}}"', pm.environment.get("templateId"));`,
        tests: [status(201), schema("run"), t("Encadena runId y stepId; paso PENDING", `  const b = pm.response.json();\n  pm.environment.set("runId", b.id);\n  pm.environment.set("stepId", b.stepExecutions[0].id);\n  pm.expect(b.stepExecutions[0].status).to.eql("PENDING");`)],
      }),
      req("Finalizar corrida con pasos pendientes → 400", "POST", "/api/process-runs/{{runId}}/finish", { token: "operatorToken", body: {}, tests: [status(400), schema("error")] }),
      req("Acción de paso inválida → 400", "POST", "/api/step-executions/{{stepId}}/restart", { token: "operatorToken", tests: [status(400)] }),
      req("Paso inexistente → 404", "POST", "/api/step-executions/999999/start", { token: "operatorToken", tests: [status(404)] }),
      req("Pausar paso PENDING → 400 (transición inválida)", "POST", "/api/step-executions/{{stepId}}/pause", { token: "operatorToken", body: { reason: "x" }, tests: [status(400)] }),
      req("Iniciar paso → 200 IN_PROGRESS", "POST", "/api/step-executions/{{stepId}}/start", {
        token: "operatorToken", body: {}, tests: [status(200), schema("step"), t("IN_PROGRESS con startedAt", `  const b = pm.response.json();\n  pm.expect(b.status).to.eql("IN_PROGRESS");\n  pm.expect(b.startedAt).to.be.a("string");`)],
      }),
      req("Iniciar de nuevo → 400 (idempotencia)", "POST", "/api/step-executions/{{stepId}}/start", { token: "operatorToken", body: {}, tests: [status(400)] }),
      req("Pausar con motivo → 200 BLOCKED", "POST", "/api/step-executions/{{stepId}}/pause", {
        token: "operatorToken", body: { reason: "Falta de insumo" }, tests: [status(200), t("BLOCKED", `  pm.expect(pm.response.json().status).to.eql("BLOCKED");`)],
      }),
      req("Reanudar → 200 IN_PROGRESS", "POST", "/api/step-executions/{{stepId}}/resume", {
        token: "operatorToken", tests: [status(200), t("IN_PROGRESS", `  pm.expect(pm.response.json().status).to.eql("IN_PROGRESS");`)],
      }),
      req("Terminar paso → 200 DONE con duración", "POST", "/api/step-executions/{{stepId}}/finish", {
        token: "operatorToken", tests: [status(200), t("DONE y actualDurationMin ≥ 0", `  const b = pm.response.json();\n  pm.expect(b.status).to.eql("DONE");\n  pm.expect(b.actualDurationMin).to.be.at.least(0);`)],
      }),
      req("Finalizar corrida → 200 COMPLETED + lote", "POST", "/api/process-runs/{{runId}}/finish", {
        token: "operatorToken", body: { goodOutputQty: 9.5, scrapQty: 0.5, outputUnitId: 1 },
        tests: [status(200), t("COMPLETED con cantidades", `  const b = pm.response.json();\n  pm.expect(b.status).to.eql("COMPLETED");\n  pm.expect(Number(b.goodOutputQty)).to.eql(9.5);`)],
      }),
      req("Finalizar la misma corrida otra vez → 409 [DEF-01]", "POST", "/api/process-runs/{{runId}}/finish", {
        token: "operatorToken", body: { goodOutputQty: 9.5, outputUnitId: 1 }, tests: [status(409)],
      }),
    ],
  },
  {
    name: "06 · Usuarios y seguridad",
    item: [
      req("Listar usuarios como operador → 403", "GET", "/api/users", { token: "operatorToken", tests: [status(403)] }),
      req("Listar usuarios como admin → 200 sin passwordHash", "GET", "/api/users", {
        tests: [status(200), t("Ningún usuario expone passwordHash", `  pm.response.json().forEach(u => pm.expect(u).to.not.have.property("passwordHash"));`)],
      }),
      req("Alta con contraseña de 7 caracteres → 400 (frontera)", "POST", "/api/users", {
        body: { fullName: "QA Corto", email: "qa.corto.{{$timestamp}}@xuchil.com", password: "1234567" }, tests: [status(400), schema("error")],
      }),
      req("Alta de usuario con 8 caracteres → 201", "POST", "/api/users", {
        pre: `pm.environment.set("qaEmail", "qa." + Date.now() + "@xuchil.com");`,
        body: { fullName: "Usuario QA", email: "{{qaEmail}}", password: "Qa123456" },
        tests: [status(201), schema("userPublic"), t("Encadena userId", `  pm.environment.set("userId", pm.response.json().id);`)],
      }),
      req("Alta con correo duplicado (mayúsculas) → 409", "POST", "/api/users", {
        pre: `pm.environment.set("qaEmailUpper", pm.environment.get("qaEmail").toUpperCase());`,
        body: { fullName: "Dup", email: "{{qaEmailUpper}}", password: "Qa123456" }, tests: [status(409), schema("error")],
      }),
      req("Login del nuevo usuario → 200", "POST", "/api/auth/login", { token: null, body: { email: "{{qaEmail}}", password: "Qa123456" }, tests: [status(200), saveToken("tempToken")] }),
      req("Desactivar usuario (admin) → 200", "PUT", "/api/users", {
        body: { userId: "{{userId}}", isActive: false },
        pre: `pm.request.body.raw = pm.request.body.raw.replace('"{{userId}}"', pm.environment.get("userId"));`,
        tests: [status(200), t("isActive = false", `  pm.expect(pm.response.json().isActive).to.eql(false);`)],
      }),
      req("Login de usuario desactivado → 403", "POST", "/api/auth/login", { token: null, body: { email: "{{qaEmail}}", password: "Qa123456" }, tests: [status(403)] }),
      req("Token previo de usuario desactivado en /api/users/me → 401", "GET", "/api/users/me", { token: "tempToken", tests: [status(401)] }),
      req("Token previo de usuario desactivado en /api/orders → 401 [SEC-01]", "GET", "/api/orders", { token: "tempToken", tests: [status(401)] }),
      req("Logout → 200", "POST", "/api/auth/logout", { token: "operatorToken", tests: [status(200)] }),
    ],
  },
];

const collection = {
  info: {
    name: "Xuchil API — Pruebas de integración y contrato (SQA)",
    description: "Caja negra sobre el backend Next.js de Xuchil. Encadena el token de sesión (cookie JWT HS256) y los IDs creados. Ejecutar con newman (ver README).",
    schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
  },
  event: [{
    listen: "prerequest",
    script: { type: "text/javascript", exec: [
      "// Se usa exclusivamente el token encadenado en cabecera: se limpia el cookie jar",
      "try { pm.cookies.jar().clear(pm.environment.get('baseUrl'), function () {}); } catch (e) {}",
    ] },
  }, {
    listen: "test",
    script: { type: "text/javascript", exec: [
      "pm.test('Content-Type JSON cuando hay cuerpo', function () {",
      "  if (pm.response.code !== 204 && pm.response.text().length && pm.response.code !== 401 && pm.response.code !== 403) {",
      "    pm.expect(pm.response.headers.get('Content-Type') || '').to.include('application/json');",
      "  }",
      "});",
    ] },
  }],
  item: folders,
};

const env = {
  name: "Xuchil local",
  values: [
    ["baseUrl", "http://localhost:3000"], ["adminEmail", "admin@xuchil.com"], ["adminPassword", "Admin123"],
    ["operatorEmail", "operador1@xuchil.com"], ["operatorPassword", "User1234"],
  ].map(([key, value]) => ({ key, value, enabled: true })),
};

fs.writeFileSync(path.join(here, "xuchil-api.postman_collection.json"), JSON.stringify(collection, null, 2));
fs.writeFileSync(path.join(here, "xuchil-local.postman_environment.json"), JSON.stringify(env, null, 2));
const n = folders.reduce((s, f) => s + f.item.length, 0);
console.log(`Colección generada: ${folders.length} carpetas, ${n} requests`);
