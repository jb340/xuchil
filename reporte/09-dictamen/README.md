# Auditoría de Calidad 360° — Xuchil

[← 8. Matriz de Calidad del Producto (ISO/IEC 25010)](../08-matriz-iso25010/README.md) · [Índice del reporte](../../README.md) · [Anexo A. Catálogo de defectos y recomendaciones →](../anexo-a-defectos/README.md)

---

## 9. Dictamen y Conclusiones de SQA

### ¿El software está listo para producción o clasifica como "suficientemente bueno" (*good enough software*)?

**Dictamen: suficientemente bueno para un piloto interno controlado, pero NO listo para producción abierta.**

A favor:
- La funcionalidad principal es correcta en los caminos nominales: 100 % de las pruebas unitarias y 94.6 % del contrato de API.
- El desempeño sobra para el perfil real de la cooperativa: P95 de 91 ms con 30 usuarios concurrentes y capacidad de 2.6 veces la carga esperada.

En contra, existen **cuatro bloqueadores de liberación**, cada uno respaldado por una prueba que falla de forma reproducible:
1. **DEF-01:** una corrida puede finalizarse varias veces y duplica el inventario. Es un defecto de integridad de datos en la operación principal.
2. **SEC-01:** las cuentas desactivadas conservan acceso a 22 operaciones de la API durante 48 h. Es crítico porque la app gestiona trabajadores *temporales* que se dan de baja.
3. **SEC-03:** dependencias con una CVE crítica.
4. **DEF-03/04 + SEC-02:** entradas inválidas provocan 500 y revelan el esquema de BD.

Su corrección es acotada: aproximadamente 1–2 días de trabajo, porque los cambios caben en `proxy.ts`, `responses.ts`, `schemas.ts`, `finish/route.ts` y `package.json`. Las pruebas ya escritas sirven como criterio de aceptación: al corregirlos, las 9 aserciones de Postman pasan a verde.

### ¿Qué deuda técnica y vicios de desarrollo previos se descubrieron al auditar el sistema?

1. **Handlers "gordos" sin capa de servicio.** La lógica de dominio vive dentro de los route handlers (V(G) 42, 40 y 30), y los 38 módulos se acoplan directamente a Prisma. Por eso fue necesario un doble de prueba del ORM para hacer pruebas unitarias, y el riesgo de regresión de cada cambio es alto.
2. **Esquema de BD sin índices en llaves foráneas.** Se asumió que el ORM o el motor los crean automáticamente, lo cual no ocurre en SQLite. Fue el cuello de botella dominante: 66 % de la CPU.
3. **Autorización dispersa e inconsistente.** Cada handler decide si llama a `verifySession()`, y la mitad no lo hace. La seguridad depende de la disciplina individual en lugar de estar centralizada.
4. **Manejo de errores genérico.** Un `catch` → 500 que serializa la excepción: confunde errores del cliente (400/404/409) con fallas del servidor y filtra información interna.
5. **Transacciones incompletas.** `process-runs/finish` y las ramas `pause`/`finish` de `step-executions` hacen varias escrituras sin `$transaction`, con riesgo de inconsistencia ante fallas parciales.
6. **Validación incompleta en las fronteras:** cantidades sin `.positive()` y duración que puede ser negativa.
7. **Endpoints sin paginación** que devuelven colecciones completas (200–266 KB por respuesta).
8. **Higiene de dependencias:** `bcrypt` y `bcryptjs` duplicados, CVE sin atender, 6.65 % de código duplicado y uso de `any` en filtros de consulta.
9. **Ausencia previa de pruebas automatizadas del backend:** el repositorio solo tenía pruebas E2E con Selenium sobre la UI.

### ¿Qué aprendizaje de arquitectura y aseguramiento de calidad se obtuvo de la experiencia?

- **Medir antes de optimizar.** La intuición apuntaba a bcrypt o al tamaño de `orders`. La combinación de la ley de utilización (demanda por endpoint × peso en el perfil) con el `EXPLAIN QUERY PLAN` señaló con precisión el SCAN de `InventoryMovement`. Un cambio de 14 líneas multiplicó la capacidad por 1.7 y redujo los errores bajo estrés en 91 %.
- **La complejidad ciclomática predice dónde están los defectos.** Los defectos de lógica DEF-01 y DEF-05 aparecieron justo en las dos funciones con mayor V(G). Además, V(G) dio un mínimo objetivo de casos de prueba (42) que guio el diseño de la suite de caja blanca.
- **Probar el contrato, no la implementación.** Las aserciones de Postman escritas contra el comportamiento *esperado* encontraron 6 defectos que el uso normal de la UI nunca habría provocado (re-finalizar, cantidades negativas, token de una cuenta desactivada).
- **La observabilidad debe correlacionar tráfico y recursos.** Ver la CPU al 100 % en el mismo eje de tiempo que la latencia permitió distinguir una saturación de cómputo de una contención de E/S o de memoria (estable en ~250 MiB). Sin Telegraf, el diagnóstico habría sido especulativo.
- **La seguridad debe estar centralizada por diseño.** Un middleware que solo valida firmas da una falsa sensación de protección. La autorización y la revocación deben vivir en un único punto obligatorio, no repetirse en cada handler.
- **La infraestructura de pruebas como código** (compose, dashboard provisionado, generador de colección, scripts de semilla) hace que la auditoría sea **reproducible**. Las mismas suites pueden ejecutarse en CI como *quality gate* después de cada cambio.

### ¿Qué impacto tuvieron las mejoras implementadas sobre la calidad del producto?

> La consigna anuncia cuatro preguntas de cierre y lista tres; esta cuarta responde al criterio de la rúbrica "impacto de las mejoras implementadas".

La mejora aplicada (commit `2221863`, índices en las llaves foráneas de inventario) es **un cambio de 14 líneas en el esquema, sin tocar código de aplicación**, y su impacto se midió con las mismas pruebas antes y después:

| Indicador | Antes | Después | Impacto |
|---|---|---|---|
| Latencia de `lot_movements` (en serie) | 63.45 ms | 4.0 ms | **−93.7 %** |
| P95 global en carga nominal (30 VUs) | 122.5 ms | 91.4 ms | **−25.4 %** |
| Capacidad máxima (1 vCPU) | 45.5 req/s | 76.9 req/s | **+69.0 %** |
| Margen sobre la carga nominal (λ = 30 req/s) | 1.5× | 2.6× | **+69 %** |
| Tasa de error bajo estrés (hasta 400 VUs) | 46.32 % | 4.18 % | **−91.0 %** |
| Escalón en que los errores superan 1 % | 100→200 VUs | 300→400 VUs | **≈ 2× usuarios** |
| Demanda de CPU por petición (ley de utilización, Σ pᵢ·Sᵢ) | ≈ 28.8 ms | ≈ 11.5 ms | **≈ −60 %** |

**Efecto sobre la matriz ISO 25010:** la *eficiencia de desempeño* pasa de una calificación estimada de 3.0 (margen de solo 1.5× sobre la carga esperada, colapso total con 300 VUs) a **4.0**. La *fiabilidad* mejora en tolerancia a picos (de colapso a 0 % de errores con 300 VUs), aunque sigue en 3.0 porque falta *backpressure* y quedan escrituras no transaccionales.

**Lo que la mejora no resolvió:** los defectos funcionales y de seguridad (DEF-01 a DEF-05, SEC-01 a SEC-04) **no se corrigieron en esta auditoría**; quedan documentados como plan de acción en el [Anexo A](../anexo-a-defectos/README.md). La auditoría deja preparado el criterio de aceptación de cada corrección: las 9 aserciones de Postman que hoy fallan y las pruebas unitarias que documentan los defectos (F12, C31, M7, R1) deben cambiar de resultado al corregirlos. Así, el impacto de cada mejora futura se puede verificar de la misma forma cuantitativa que la optimización de rendimiento.

---

[← 8. Matriz de Calidad del Producto (ISO/IEC 25010)](../08-matriz-iso25010/README.md) · [Índice del reporte](../../README.md) · [Anexo A. Catálogo de defectos y recomendaciones →](../anexo-a-defectos/README.md)
