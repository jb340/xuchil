/**
 * Caja blanca — POST /api/process-runs/[id]/finish   ·   V(G) = 40 (top-2, ver reports/cfg/top2.md)
 * Énfasis en valores frontera de la conversión a unidades de empaque (Math.floor).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPrismaMock, jsonReq, params, type PrismaMock } from "./prisma-mock";

let prisma: PrismaMock;
vi.mock("@/lib/db", () => ({ get default() { return prisma; } }));
const { POST } = await import("@/app/api/process-runs/[id]/finish/route");

const run = (over: Record<string, unknown> = {}) => ({
  id: 10,
  batchCode: "BATCH-1",
  stepExecutions: [{ status: "DONE" }, { status: "DONE" }],
  productVariant: { id: 2, contentUnitId: 4, defaultUnitId: 1, netContent: null, contentUnit: { factorToBase: 1 } },
  ...over,
});
const call = (body?: unknown, id = "10", raw?: string) => POST(jsonReq(body, raw), params({ id }));
const units: Record<number, { name: string; factorToBase: number }> = {
  1: { name: "pieza", factorToBase: 1 },
  4: { name: "g", factorToBase: 1 },
  5: { name: "kg", factorToBase: 1000 },
};

beforeEach(() => {
  prisma = createPrismaMock();
  prisma.processRun.update.mockImplementation(async ({ data }) => ({ id: 10, ...data }));
  prisma.unit.findUnique.mockImplementation(async ({ where }) => units[where.id] ?? null);
  prisma.inventoryItem.findFirst.mockResolvedValue({ id: 99 });
  prisma.inventoryLot.create.mockImplementation(async ({ data }) => ({ id: 500, ...data }));
});

describe("Validaciones y estados", () => {
  it("F1 · id no entero → 400", async () => expect((await call({}, "x")).status).toBe(400));
  it("F2 · corrida inexistente → 404", async () => {
    prisma.processRun.findUnique.mockResolvedValue(null);
    expect((await call({})).status).toBe(404);
  });
  it("F3 · algún paso incompleto → 400", async () => {
    prisma.processRun.findUnique.mockResolvedValue(run({ stepExecutions: [{ status: "DONE" }, { status: "IN_PROGRESS" }] }));
    expect((await call({})).status).toBe(400);
  });
  it("F4 · body ausente/JSON inválido es opcional; goodOutputQty=0 → no crea inventario", async () => {
    prisma.processRun.findUnique.mockResolvedValue(run());
    const res = await call(undefined, "10", "{oops");
    expect(res.status).toBe(200);
    expect(prisma.inventoryLot.create).not.toHaveBeenCalled();
    expect((await res.json()).notes).toBe("Empaque: No.");
  });
  it("F5 · excepción de BD → 500", async () => {
    prisma.processRun.findUnique.mockRejectedValue(new Error("db down"));
    expect((await call({})).status).toBe(500);
  });
});

describe("Ingreso a inventario de producto terminado", () => {
  it("F6 · sin empaque: crea ítem si no existe, lote y movimiento IN con la cantidad tal cual", async () => {
    prisma.processRun.findUnique.mockResolvedValue(run());
    prisma.inventoryItem.findFirst.mockResolvedValue(null);
    prisma.inventoryItem.create.mockResolvedValue({ id: 77 });
    await call({ goodOutputQty: 1500, scrapQty: 3, notes: "  ok  " });
    expect(prisma.inventoryItem.create).toHaveBeenCalledOnce();
    expect(prisma.inventoryLot.create.mock.calls[0][0].data).toMatchObject({ inventoryItemId: 77, qtyOnHand: 1500, unitId: 4 });
    expect(prisma.inventoryMovement.create.mock.calls[0][0].data).toMatchObject({ direction: "IN", reason: "COMPLETION_RUN", qty: 1500 });
    expect(prisma.processRun.update.mock.calls[0][0].data.notes).toBe("ok\nEmpaque: No.");
  });
  it("F7 · con empaque: 1500 g en paquetes de 0.5 kg → floor(1500/500) = 3 piezas", async () => {
    prisma.processRun.findUnique.mockResolvedValue(run());
    await call({ goodOutputQty: 1500, wasPackaged: true, packageType: "Bolsa", contentPerPackage: 0.5, packageContentUnitId: 5 });
    expect(prisma.inventoryLot.create.mock.calls[0][0].data).toMatchObject({ qtyOnHand: 3, unitId: 1 });
  });
  it("F8 · frontera: 1499 g en paquetes de 500 g → 2 (se trunca, se pierde el remanente)", async () => {
    prisma.processRun.findUnique.mockResolvedValue(run());
    await call({ goodOutputQty: 1499, wasPackaged: true, contentPerPackage: 500, packageContentUnitId: 4 });
    expect(prisma.inventoryLot.create.mock.calls[0][0].data.qtyOnHand).toBe(2);
  });
  it("F9 · frontera: contentPerPackage = 0 se ignora y usa netContent de la variante", async () => {
    prisma.processRun.findUnique.mockResolvedValue(
      run({ productVariant: { id: 2, contentUnitId: 4, defaultUnitId: 1, netContent: 250, contentUnit: { factorToBase: 1 } } })
    );
    await call({ goodOutputQty: 1000, wasPackaged: true, contentPerPackage: 0, packageContentUnitId: 0 });
    expect(prisma.inventoryLot.create.mock.calls[0][0].data.qtyOnHand).toBe(4);
    expect(prisma.processRun.update.mock.calls[0][0].data.notes).toContain("Sin tipo");
  });
  it("F10 · con empaque pero sin contenido ni netContent → se guarda la cantidad sin convertir", async () => {
    prisma.processRun.findUnique.mockResolvedValue(run());
    await call({ goodOutputQty: 12, wasPackaged: true });
    expect(prisma.inventoryLot.create.mock.calls[0][0].data).toMatchObject({ qtyOnHand: 12, unitId: 4 });
  });
  it("F11 · sin unidad de salida disponible no se registra inventario", async () => {
    prisma.processRun.findUnique.mockResolvedValue(
      run({ productVariant: { id: 2, contentUnitId: null, defaultUnitId: null, netContent: null, contentUnit: null } })
    );
    await call({ goodOutputQty: 5 });
    expect(prisma.inventoryLot.create).not.toHaveBeenCalled();
  });
  it("F12 · DEFECTO DEF-01: una corrida COMPLETED puede finalizarse otra vez y duplica inventario", async () => {
    prisma.processRun.findUnique.mockResolvedValue(run({ status: "COMPLETED" }));
    const res = await call({ goodOutputQty: 10 });
    // Comportamiento esperado: 409 Conflict. Comportamiento real: 200 + nuevo lote.
    expect(res.status).toBe(200);
    expect(prisma.inventoryLot.create).toHaveBeenCalledOnce();
  });
});
