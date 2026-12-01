# Auditoría de Calidad 360° — Xuchil

[Índice del reporte](../../README.md) · [2. Resultados de Inspección Estática →](../02-inspeccion-estatica/README.md)

---

## 1. Descripción del Sistema Bajo Prueba (SUT)

| Aspecto | Detalle |
|---|---|
| **Sistema** | **Xuchil**: plataforma de gestión de producción, inventario y pedidos para una cooperativa productora de alimentos (harinas, galletas, frijol, sustituto de café). |
| **Materia previa** | *[Completar: materia en la que se desarrolló — p. ej. Programación Web / Bases de Datos]* (proyecto EPICS, rama `develop/uao-integration`). |
| **Arquitectura** | Monolito modular *full-stack* con Next.js App Router. El backend REST son **Route Handlers** (`src/app/api/**/route.ts`, 39 archivos, 54 operaciones HTTP). Un middleware (`src/proxy.ts`) valida la sesión en todas las rutas `/api/*` salvo `/api/auth/*` y `/api/health`. Capa de datos con Prisma ORM; lógica de dominio en `src/lib` (consumo FIFO de inventario, disponibilidad, secuencias de códigos, sesión). |
| **Lenguaje / framework** | TypeScript 5.8 · Next.js 16.4.5 (Turbopack) · React 19 · Node.js 24 |
| **Base de datos** | SQLite (desarrollo y pruebas) / PostgreSQL (producción en Heroku, seleccionado por `scripts/set-db-provider.mjs`) vía Prisma 6.19 — 22 modelos |
| **Seguridad** | JWT HS256 (`jose`) en cookie `httpOnly`/`sameSite=lax`, vigencia de 48 h; contraseñas con `bcrypt` (costo 10); validación de entrada con Zod 4 |
| **Entorno de pruebas** | Codespace de 2 vCPU / 7 GiB; app en contenedor limitado a **1 vCPU / 1 GiB** para que las mediciones sean deterministas |

**Endpoints evaluados**

| Grupo | Endpoints | Evaluación |
|---|---|---|
| Salud / autenticación | `GET /api/health`, `POST /api/auth/login`, `POST /api/auth/logout` | Unitarias, Postman, smoke, k6 |
| Producción | `POST /api/process-runs`, `POST /api/process-runs/:id/finish`, `POST /api/step-executions/:stepId/:action`, `POST /api/process-templates/create-with-steps`, `GET /api/process-runs/pending` | Unitarias (top-1 y top-2 de V(G)), Postman, k6 |
| Inventario | `GET /api/inventory/items/:id`, `GET /api/inventory/lots/:id/movements`, `lib/consumption`, `lib/availability` | Unitarias, k6 (cuello de botella) |
| Pedidos | `GET/POST /api/orders`, `GET/DELETE /api/orders/:id`, `PUT /api/orders/:id/status` | Unitarias (top-3 de V(G)), Postman, k6 |
| Catálogos | `GET /api/units`, `GET/POST /api/products`, `GET /api/products/next-sku`, `GET /api/product-variants` | Postman, k6 |
| Usuarios | `GET/POST/PUT /api/users`, `GET /api/users/me` | Unitarias, Postman |


---

[Índice del reporte](../../README.md) · [2. Resultados de Inspección Estática →](../02-inspeccion-estatica/README.md)
