# Auditoría de Calidad 360° — Xuchil

[← 9. Dictamen y Conclusiones de SQA](../09-dictamen/README.md) · [Índice del reporte](../../README.md)

---

## Anexo A — Catálogo de defectos y recomendaciones

| ID | Severidad | Componente | Recomendación |
|---|---|---|---|
| DEF-01 | Alta | `process-runs/[id]/finish` | Rechazar con 409 si `status === COMPLETED` y envolver las 4 escrituras en `prisma.$transaction` |
| DEF-02 | Media | `lib/schemas.ts` | `quantity: z.number().positive()` |
| DEF-03 | Media | `orders`, `orders/[id]`, `auth/login` | Envolver `request.json()` en un `try` que devuelva 400 |
| DEF-04 | Media | Handlers con `create`/`update` | Mapear `P2002` → 409 y `P2025` → 404 en un *helper* común |
| DEF-05 | Baja | `step-executions` (finish) | Si `startedAt == null`, duración = `null` o 0 y no restar pausas |
| SEC-01 | Alta | `proxy.ts` | Llamar a `verifySession()` (o consultar `isActive` y expiración) en el middleware para todas las rutas `/api`; añadir revocación en el servidor (versión de sesión o lista de revocación) |
| SEC-02 | Media | `utils/responses.ts` | No serializar `error.message` al cliente; registrar el error en el servidor con un id de correlación |
| SEC-03 | Alta | `package.json` | Eliminar `bcrypt` (dejar `bcryptjs`, sin dependencias nativas) y actualizar `prisma` |
| SEC-04 | Media | `auth/login` | *Rate limiting* por IP y correo, con bloqueo progresivo |
| PERF-02 | Media | `inventory/items/:id`, `orders` | Paginación y filtrado de lotes agotados |
| MANT-01 | Media | Top-3 de V(G) | Extraer un servicio por acción (`StepExecutionService.start/pause/resume/finish`) con V(G) ≤ 10 |

---

[← 9. Dictamen y Conclusiones de SQA](../09-dictamen/README.md) · [Índice del reporte](../../README.md)
