/**
 * Caja blanca — POST /api/step-executions/[stepId]/[action]
 * Función con mayor complejidad del backend: V(G) = 42 (ver metrics-static/reports/cfg/top1.md).
 * Cada caso indica los nodos predicado (P#) cuyo resultado fuerza; en conjunto cubren
 * ambas salidas de los 41 predicados (base de caminos linealmente independientes).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPrismaMock, jsonReq, params, type PrismaMock } from "./prisma-mock";

let prisma: PrismaMock;
const session = { verifySession: vi.fn() };
const consumption = vi.hoisted(() => ({ consumeForStep: vi.fn() }));

vi.mock("@/lib/db", () => ({ get default() { return prisma; } }));
vi.mock("@/lib/session", () => session);
vi.mock("@/lib/consumption", async () => {
  const real = await vi.importActual<typeof import("@/lib/consumption")>("@/lib/consumption");
  return { ...real, consumeForStep: consumption.consumeForStep };
});

const { POST } = await import("@/app/api/step-executions/[stepId]/[action]/route");
const { InsufficientStockError } = await import("@/lib/consumption");

const T0 = new Date("2026-01-01T10:00:00Z");
const step = (over: Record<string, unknown> = {}) => ({
  status: "PENDING",
  startedAt: null,
  processRunId: 7,
  templateStepId: 3,
  workerId: null,
  processRun: { status: "PLANNED", createdByWorkerId: null },
  ...over,
});
const call = (action: string, body?: unknown, stepId = "1", raw?: string) =>
  POST(jsonReq(body, raw), params({ stepId, action }));

beforeEach(() => {
  prisma = createPrismaMock();
  session.verifySession.mockResolvedValue({ authUserId: 1, workerId: 5, isAdmin: false });
  consumption.consumeForStep.mockReset().mockResolvedValue(undefined);
  prisma.stepExecution.update.mockImplementation(async ({ data }) => ({ id: 1, ...data }));
});

describe("Validación de entrada (P1, P2, P5)", () => {
  it("C1 · stepId no numérico → 400 (P1=V)", async () => {
    const res = await call("start", undefined, "abc");
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Invalid step execution id: not an integer" });
  });
  it("C2 · acción fuera del dominio {start,pause,resume,finish} → 400 (P2=V)", async () => {
    const res = await call("restart");
    expect(res.status).toBe(400);
  });
  it("C3 · paso inexistente → 404 (P5=V)", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(null);
    expect((await call("start")).status).toBe(404);
  });
  it("C4 · sin sesión: workerId = null por ?. y ?? (P3=null, P4=corto)", async () => {
    session.verifySession.mockResolvedValue(null);
    prisma.stepExecution.findUnique.mockResolvedValue(step());
    const res = await call("start");
    expect(res.status).toBe(200);
    const data = prisma.stepExecution.update.mock.calls[0][0].data;
    expect(data.workerId).toBeUndefined();
  });
  it("C5 · error inesperado de BD → 500 con detalle (P41=excepción)", async () => {
    prisma.stepExecution.findUnique.mockRejectedValue(new Error("SQLITE_BUSY"));
    const res = await call("start");
    expect(res.status).toBe(500);
    // Hallazgo de seguridad documentado (SEC-02): se filtra el mensaje interno de la BD.
    expect((await res.json()).details.message).toBe("SQLITE_BUSY");
  });
});

describe("Acción start (P6–P19)", () => {
  it("C6 · paso no PENDING → 400 (P7=V)", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(step({ status: "DONE" }));
    expect((await call("start")).status).toBe(400);
  });
  it("C7 · corrida PLANNED: pasa a IN_PROGRESS, asigna startedAt y creador", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(step());
    const res = await call("start");
    expect(res.status).toBe(200);
    expect(prisma.processRun.update).toHaveBeenCalledWith({
      where: { id: 7 },
      data: expect.objectContaining({ status: "IN_PROGRESS", createdByWorkerId: 5, startedAt: expect.any(Date) }),
    });
    expect(consumption.consumeForStep).toHaveBeenCalledOnce();
    expect((await res.json()).status).toBe("IN_PROGRESS");
  });
  it("C8 · corrida PAUSED con pausa abierta: cierra la pausa, no reasigna startedAt del run", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(
      step({ processRun: { status: "PAUSED", createdByWorkerId: 9 }, startedAt: T0 })
    );
    prisma.processPause.findFirst.mockResolvedValue({ id: 44 });
    await call("start");
    const runData = prisma.processRun.update.mock.calls[0][0].data;
    expect(runData).toEqual({ status: "IN_PROGRESS" });
    expect(prisma.processPause.update).toHaveBeenCalledWith({ where: { id: 44 }, data: { endedAt: expect.any(Date) } });
    // startedAt del paso ya existía → no se sobreescribe
    expect(prisma.stepExecution.update.mock.calls[0][0].data.startedAt).toBeUndefined();
  });
  it("C9 · corrida PAUSED sin pausa abierta: no intenta cerrar ninguna", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(step({ processRun: { status: "PAUSED", createdByWorkerId: null } }));
    prisma.processPause.findFirst.mockResolvedValue(null);
    await call("start");
    expect(prisma.processPause.update).not.toHaveBeenCalled();
  });
  it("C10 · corrida ya IN_PROGRESS: no se actualiza la corrida", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(step({ processRun: { status: "IN_PROGRESS", createdByWorkerId: 1 } }));
    await call("start");
    expect(prisma.processRun.update).not.toHaveBeenCalled();
  });
  it("C11 · body con materiales: solo se aceptan entradas con los 3 campos numéricos (P8–P16)", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(step());
    await call("start", {
      materials: [
        { rawMaterialId: 1, qty: 2.5, unitId: 3 },      // válido
        { rawMaterialId: 2, qty: "2", unitId: 3 },      // qty string → descartado
        { rawMaterialId: 3, qty: 1 },                   // falta unitId → descartado
        null,                                           // m?. → null
      ],
    });
    const map = consumption.consumeForStep.mock.calls[0][1].actualByMaterial as Map<number, unknown>;
    expect([...map.keys()]).toEqual([1]);
    expect(map.get(1)).toEqual({ qty: 2.5, unitId: 3 });
  });
  it("C12 · body sin arreglo materials → actualByMaterial indefinido (P9=F)", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(step());
    await call("start", { materials: "x" });
    expect(consumption.consumeForStep.mock.calls[0][1].actualByMaterial).toBeUndefined();
  });
  it("C13 · body JSON inválido es opcional → se ignora (P17=excepción)", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(step());
    const res = await call("start", undefined, "1", "{not-json");
    expect(res.status).toBe(200);
  });
  it("C14 · stock insuficiente → 409 con detalle (P18=excepción, P19=V)", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(step());
    consumption.consumeForStep.mockRejectedValue(new InsufficientStockError(4, 10, 2));
    const res = await call("start");
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ rawMaterialId: 4, neededBase: 10, availableBase: 2 });
  });
  it("C15 · otro error dentro de la transacción se relanza → 500 (P19=F)", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(step());
    consumption.consumeForStep.mockRejectedValue(new Error("boom"));
    expect((await call("start")).status).toBe(500);
  });
});

describe("Acción resume (P20–P23)", () => {
  it("C16 · corrida no PAUSED → 400 (P21=V)", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(step({ processRun: { status: "IN_PROGRESS" } }));
    expect((await call("resume")).status).toBe(400);
  });
  it("C17 · paso no BLOCKED → 400 (P22=V)", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(step({ status: "IN_PROGRESS", processRun: { status: "PAUSED" } }));
    expect((await call("resume")).status).toBe(400);
  });
  it("C18 · sin pausa activa → 404 (P23=V)", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(step({ status: "BLOCKED", processRun: { status: "PAUSED" } }));
    prisma.processPause.findFirst.mockResolvedValue(null);
    expect((await call("resume")).status).toBe(404);
  });
  it("C19 · reanudación correcta → IN_PROGRESS y pausa cerrada", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(step({ status: "BLOCKED", processRun: { status: "PAUSED" } }));
    prisma.processPause.findFirst.mockResolvedValue({ id: 3 });
    const res = await call("resume");
    expect(res.status).toBe(200);
    expect((await res.json()).status).toBe("IN_PROGRESS");
    expect(prisma.processPause.update).toHaveBeenCalledWith({ where: { id: 3 }, data: { endedAt: expect.any(Date) } });
  });
});

describe("Acción pause (P24–P28)", () => {
  const inProgress = (runStatus = "IN_PROGRESS") => step({ status: "IN_PROGRESS", processRun: { status: runStatus } });
  it("C20 · paso no IN_PROGRESS → 400 (P25=V)", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(step());
    expect((await call("pause", { reason: "x" })).status).toBe(400);
  });
  it("C21 · JSON inválido → 400 (P26=excepción)", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(inProgress());
    const res = await call("pause", undefined, "1", "{bad");
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Invalid JSON body");
  });
  it("C22 · body que viola el esquema (reason numérico) → 400 (P27=V)", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(inProgress());
    const res = await call("pause", { reason: 123 });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Invalid request body");
  });
  it("C23 · corrida IN_PROGRESS → la pausa también pausa la corrida (P28=V)", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(inProgress());
    const res = await call("pause", { reason: "Falta insumo" });
    expect(res.status).toBe(200);
    expect(prisma.processRun.update).toHaveBeenCalledWith({ where: { id: 7 }, data: { status: "PAUSED" } });
    expect(prisma.processPause.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ processRunId: 7, reason: "Falta insumo" }),
    });
    expect((await res.json()).status).toBe("BLOCKED");
  });
  it("C24 · corrida ya PAUSED → solo registra la pausa (P28=F)", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(inProgress("PAUSED"));
    await call("pause", {});
    expect(prisma.processRun.update).not.toHaveBeenCalled();
    expect(prisma.processPause.create).toHaveBeenCalledOnce();
  });
});

describe("Acción finish (P29–P40) — cálculo de duración neta", () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date("2026-01-01T11:00:00Z"), toFake: ["Date"] }));
  afterEach(() => vi.useRealTimers());

  it("C25 · estado PENDING no se puede finalizar → 400 (P31=V)", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(step());
    expect((await call("finish")).status).toBe(400);
  });
  it("C26 · IN_PROGRESS sin pausas: duración = 60 min (P32=F, P35 sin iteraciones)", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(step({ status: "IN_PROGRESS", startedAt: T0, processRun: { status: "IN_PROGRESS" } }));
    prisma.processPause.findMany.mockResolvedValue([]);
    const body = await (await call("finish")).json();
    expect(body).toMatchObject({ status: "DONE", actualDurationMin: 60 });
  });
  it("C27 · pausas: solapada (15 min), fuera de rango y sin endedAt → solo descuenta el solape (P36–P39)", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(step({ status: "IN_PROGRESS", startedAt: T0, processRun: { status: "IN_PROGRESS" } }));
    prisma.processPause.findMany.mockResolvedValue([
      { startedAt: new Date("2026-01-01T10:10:00Z"), endedAt: new Date("2026-01-01T10:25:00Z") }, // 15 min
      { startedAt: new Date("2026-01-01T09:00:00Z"), endedAt: new Date("2026-01-01T09:30:00Z") }, // antes del inicio
      { startedAt: new Date("2026-01-01T10:30:00Z"), endedAt: null },                             // abierta
    ]);
    const body = await (await call("finish")).json();
    expect(body.actualDurationMin).toBe(45);
  });
  it("C28 · valor frontera: pausa que termina exactamente al iniciar (solape = 0) no descuenta (P39=F)", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(step({ status: "IN_PROGRESS", startedAt: T0, processRun: { status: "IN_PROGRESS" } }));
    prisma.processPause.findMany.mockResolvedValue([{ startedAt: new Date("2026-01-01T09:50:00Z"), endedAt: T0 }]);
    expect((await (await call("finish")).json()).actualDurationMin).toBe(60);
  });
  it("C29 · finalizar desde BLOCKED cierra la pausa abierta y reanuda la corrida (P32=V, P33=V, P34=V)", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(step({ status: "BLOCKED", startedAt: T0, processRun: { status: "PAUSED" } }));
    prisma.processPause.findFirst.mockResolvedValue({ id: 8 });
    prisma.processPause.findMany.mockResolvedValue([]);
    const res = await call("finish");
    expect(res.status).toBe(200);
    expect(prisma.processPause.update).toHaveBeenCalledWith({ where: { id: 8 }, data: { endedAt: expect.any(Date) } });
    expect(prisma.processRun.update).toHaveBeenCalledWith({ where: { id: 7 }, data: { status: "IN_PROGRESS" } });
  });
  it("C30 · BLOCKED sin pausa abierta y corrida no pausada (P33=F, P34=F)", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(step({ status: "BLOCKED", startedAt: T0, processRun: { status: "IN_PROGRESS" } }));
    prisma.processPause.findFirst.mockResolvedValue(null);
    prisma.processPause.findMany.mockResolvedValue([]);
    await call("finish");
    expect(prisma.processPause.update).not.toHaveBeenCalled();
    expect(prisma.processRun.update).not.toHaveBeenCalled();
  });
  it("C31 · paso sin startedAt: duración 0 (P38=F, P40=F)", async () => {
    prisma.stepExecution.findUnique.mockResolvedValue(step({ status: "IN_PROGRESS", startedAt: null, processRun: { status: "IN_PROGRESS" } }));
    prisma.processPause.findMany.mockResolvedValue([{ startedAt: T0, endedAt: new Date("2026-01-01T10:05:00Z") }]);
    // Sin startedAt el solape se mide desde epoch → descuenta la pausa completa: -5 min.
    // DEFECTO DEF-05: la duración puede ser negativa cuando el paso no registró inicio.
    expect((await (await call("finish")).json()).actualDurationMin).toBe(-5);
  });
});

