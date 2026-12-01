# Auditoría de Calidad 360° — Xuchil

[← 5. Diagnóstico de Cuello de Botella y Refactorización](../05-cuello-de-botella/README.md) · [Índice del reporte](../../README.md) · [9. Dictamen y Conclusiones de SQA →](../09-dictamen/README.md)

---

## 8. Matriz de Calidad del Producto (ISO/IEC 25010)

| Característica ISO 25010 | Evidencia / métrica en el portafolio | Resultado cuantitativo | Calificación (1 a 5) | Diagnóstico técnico |
|---|---|---|---|---|
| **Adecuación funcional** | Tasa de éxito de las pruebas unitarias y de Postman | 98/98 unitarias (100 %); **157/166 aserciones de Postman (94.58 %)**; 6 defectos funcionales (1 alto) | **3.5** | Las máquinas de estado de producción, el FIFO de inventario y la validación Zod se comportan correctamente en los caminos nominales y en la mayoría de las fronteras. Sin embargo, **DEF-01** (finalizar dos veces duplica inventario) y **DEF-02** (cantidades negativas) comprometen la corrección de los datos de inventario. |
| **Eficiencia de desempeño** | Latencia P95 y throughput en el perfil nominal; punto de quiebre | Nominal: **P95 = 91.4 ms**, 0 % de errores con 30 VUs (λ = 30 req/s); capacidad de **77 req/s** en 1 vCPU (2.6 veces la carga nominal) | **4.0** | Respuesta ágil bajo la carga nominal. Antes de la optimización, el margen sobre la carga nominal era de solo 1.5 veces; los índices lo ampliaron a 2.6 veces. La degradación bajo estrés es gradual (cola de CPU) y hay *payloads* grandes sin paginar. |
| **Fiabilidad** | Tasa de error y tolerancia a picos de tráfico | Estrés: errores de **46.3 % → 4.2 %**; colapso total (0 req/s) antes con ≥ 300 VUs; **0 % de errores** con 300 VUs después; 4 endpoints responden 500 ante entradas inválidas | **3.0** | Tolera hasta 4 veces la carga nominal sin errores, pero no tiene *backpressure*: al saturarse, la cola crece hasta el timeout en lugar de rechazar rápido (429/503). `process-runs/finish` hace 4 escrituras fuera de una transacción (riesgo de estado parcial). Requiere transacciones, límites de concurrencia y escalamiento ante picos. |
| **Mantenibilidad** | Complejidad ciclomática, acoplamiento, deuda técnica | V(G) promedio **4.91**, **V(G) máx = 42**; 15 funciones > 10 (10.7 %); duplicación **6.65 %**; CBO de `db.ts` = 39; 42 *code smells* en el backend | **3.0** | El 89 % de las funciones es simple, pero la lógica crítica del negocio se concentra en 3 *God functions* (V(G) 30–42) que mezclan HTTP, dominio y persistencia. No hay una capa de servicio o repositorio (acoplamiento directo a Prisma en 38 módulos). Requiere desacoplar los controladores y extraer servicios cohesivos. |
| **Seguridad** | Aserciones de autenticación y manejo defensivo | **100 % de las rutas `/api` protegidas** por el middleware (excepto health y auth, por diseño); JWT con firma verificada (token falsificado → 401); cookie `HttpOnly`; `passwordHash` nunca expuesto; **1 vulnerabilidad alta de revocación (SEC-01)**; fuga de errores internos en 40 handlers; 6 CVE en dependencias (1 crítica) | **3.0** | Autenticación robusta en el borde, pero autorización inconsistente: solo 21 de 39 archivos de rutas (32 de 54 operaciones) revalidan la cuenta contra la BD, por lo que **un usuario desactivado conserva acceso hasta 48 h**. Los mensajes de Prisma revelan el esquema. Faltan *rate limiting* en el login y la actualización de dependencias. |
| **Calificación global** | Promedio | (3.5 + 4.0 + 3.0 + 3.0 + 3.0) / 5 | **3.3 / 5** | |


---

[← 5. Diagnóstico de Cuello de Botella y Refactorización](../05-cuello-de-botella/README.md) · [Índice del reporte](../../README.md) · [9. Dictamen y Conclusiones de SQA →](../09-dictamen/README.md)
