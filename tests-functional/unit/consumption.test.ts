/**
 * Caja blanca — lib/consumption.ts (consumeForStep), lib/availability.ts, lib/code-sequences.ts
 * Lógica de inventario: FIFO entre lotes, conversión a unidades base y tolerancia EPS.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPrismaMock, type PrismaMock } from "./prisma-mock";

let prisma: PrismaMock;
vi.mock("@/lib/db", () => ({ get default() { return prisma; } }));
const { consumeForStep, InsufficientStockError } = await import("@/lib/consumption");
const { getRawMaterialAvailability, EPS } = await import("@/lib/availability");
const { reserveNextSequence } = await import("@/lib/code-sequences");

const now = new Date("2026-01-01T00:00:00Z");
const base = { stepExecutionId: 1, processRunId: 2, templateStepId: 3, now };

beforeEach(() => {
  prisma = createPrismaMock();
  prisma.unit.findMany.mockResolvedValue([{ id: 1, factorToBase: 1 }, { id: 2, factorToBase: 1000 }]);
  prisma.inventoryItem.findMany.mockResolvedValue([{ id: 50 }]);
  prisma.materialReservation.findMany.mockResolvedValue([]);
});

const reservation = (qty: number, unitId = 2) => ({ id: 9, rawMaterialId: 4, qty, unitId });
const withReservation = (r: unknown, others: unknown[] = []) =>
  prisma.materialReservation.findMany.mockResolvedValueOnce([r]).mockResolvedValueOnce(others);

describe("consumeForStep", () => {
  it("U1 · sin reservas → no-op (no consulta unidades)", async () => {
    await consumeForStep(prisma as never, base);
    expect(prisma.unit.findMany).not.toHaveBeenCalled();
  });
  it("U2 · consume 1.5 kg (=1500 g) FIFO: 1000 g del lote 1 + 500 g del lote 2", async () => {
    withReservation(reservation(1.5));
    prisma.inventoryLot.findMany.mockResolvedValue([
      { id: 1, qtyOnHand: 1000, unitId: 1 },
      { id: 2, qtyOnHand: 2, unitId: 2 }, // 2 kg
    ]);
    await consumeForStep(prisma as never, base);
    const updates = prisma.inventoryLot.update.mock.calls.map((c) => c[0]);
    expect(updates).toEqual([
      { where: { id: 1 }, data: { qtyOnHand: 0 } },
      { where: { id: 2 }, data: { qtyOnHand: 1.5 } },
    ]);
    expect(prisma.materialReservation.update).toHaveBeenCalledWith({
      where: { id: 9 },
      data: { status: "CONSUMED", consumedAt: now, qty: 1.5 },
    });
  });
  it("U3 · cantidad real distinta a la reservada (300 g) se convierte a la unidad de la reserva (0.3 kg)", async () => {
    withReservation(reservation(1));
    prisma.inventoryLot.findMany.mockResolvedValue([{ id: 1, qtyOnHand: 5000, unitId: 1 }]);
    await consumeForStep(prisma as never, { ...base, actualByMaterial: new Map([[4, { qty: 300, unitId: 1 }]]) });
    expect(prisma.materialReservation.update.mock.calls[0][0].data.qty).toBeCloseTo(0.3);
  });
  it("U4 · frontera: requerido = libre + EPS/2 → se permite (tolerancia de punto flotante)", async () => {
    withReservation(reservation(1000 + EPS / 2, 1));
    prisma.inventoryLot.findMany.mockResolvedValue([{ id: 1, qtyOnHand: 1000, unitId: 1 }]);
    await expect(consumeForStep(prisma as never, base)).resolves.toBeUndefined();
  });
  it("U5 · frontera: requerido = libre + 1 g → InsufficientStockError con cifras en base", async () => {
    withReservation(reservation(1001, 1));
    prisma.inventoryLot.findMany.mockResolvedValue([{ id: 1, qtyOnHand: 1000, unitId: 1 }]);
    await expect(consumeForStep(prisma as never, base)).rejects.toMatchObject({
      name: "InsufficientStockError", rawMaterialId: 4, neededBase: 1001, availableBase: 1000,
    });
  });
  it("U6 · reservas de OTRAS corridas protegen stock: 1000 g en mano, 600 g apartados → 500 g falla", async () => {
    withReservation(reservation(500, 1), [{ id: 10, qty: 0.6, unitId: 2 }]);
    prisma.inventoryLot.findMany.mockResolvedValue([{ id: 1, qtyOnHand: 1000, unitId: 1 }]);
    await expect(consumeForStep(prisma as never, base)).rejects.toBeInstanceOf(InsufficientStockError);
  });
  it("U7 · lotes sin unidad o en cero se omiten al descontar", async () => {
    withReservation(reservation(100, 1));
    prisma.inventoryLot.findMany.mockResolvedValue([
      { id: 1, qtyOnHand: 999, unitId: null },
      { id: 2, qtyOnHand: 0, unitId: 1 },
      { id: 3, qtyOnHand: 500, unitId: 1 },
    ]);
    await consumeForStep(prisma as never, base);
    expect(prisma.inventoryLot.update.mock.calls.map((c) => c[0].where.id)).toEqual([3]);
  });
  it("U8 · valores no numéricos (NaN/null) se normalizan a 0 por toNumber", async () => {
    withReservation({ id: 9, rawMaterialId: 4, qty: "abc", unitId: null });
    prisma.inventoryLot.findMany.mockResolvedValue([]);
    await consumeForStep(prisma as never, base);
    expect(prisma.materialReservation.update.mock.calls[0][0].data.qty).toBe(0);
  });
});

describe("getRawMaterialAvailability", () => {
  it("A1 · normaliza existencias y reservas a unidad base y calcula disponible", async () => {
    prisma.rawMaterial.findMany.mockResolvedValue([{
      id: 4, name: "Cera", defaultUnitId: 2, defaultUnit: { factorToBase: 1000 },
      inventoryItems: [{ inventoryLots: [
        { unitId: 2, qtyOnHand: 2, unit: { factorToBase: 1000 } },
        { unitId: null, qtyOnHand: 99, unit: null },            // ignorado
        { unitId: 1, qtyOnHand: 500, unit: { factorToBase: 1 } },
      ] }],
      materialReservations: [{ qty: 0.5, unit: { factorToBase: 1000 } }],
    }]);
    const map = await getRawMaterialAvailability([4]);
    expect(map.get(4)).toMatchObject({ totalOnHandBase: 2500, reservedBase: 500, availableBase: 2000, availableInDefaultUnit: 2 });
    expect(prisma.rawMaterial.findMany.mock.calls[0][0].where).toEqual({ id: { in: [4] } });
  });
  it("A2 · sin ids filtra materiales activos; factor 0 no divide", async () => {
    prisma.rawMaterial.findMany.mockResolvedValue([{
      id: 1, name: "X", defaultUnitId: null, defaultUnit: { factorToBase: 0 }, inventoryItems: [], materialReservations: [],
    }]);
    const map = await getRawMaterialAvailability();
    expect(prisma.rawMaterial.findMany.mock.calls[0][0].where).toEqual({ isActive: true });
    expect(map.get(1)?.availableInDefaultUnit).toBe(0);
  });
});

describe("reserveNextSequence", () => {
  it("S1 · secuencia nueva → crea con initial+1 y devuelve initial", async () => {
    prisma.codeSequence.findUnique.mockResolvedValue(null);
    expect(await reserveNextSequence(prisma as never, "k", 7)).toBe(7);
    expect(prisma.codeSequence.create).toHaveBeenCalledWith({ data: { key: "k", nextValue: 8 } });
  });
  it("S2 · secuencia existente adelantada → usa nextValue", async () => {
    prisma.codeSequence.findUnique.mockResolvedValue({ nextValue: 12 });
    expect(await reserveNextSequence(prisma as never, "k", 3)).toBe(12);
  });
  it("S3 · frontera: initial > nextValue (SKUs creados a mano) → salta a initial", async () => {
    prisma.codeSequence.findUnique.mockResolvedValue({ nextValue: 2 });
    expect(await reserveNextSequence(prisma as never, "k", 5)).toBe(5);
    expect(prisma.codeSequence.update).toHaveBeenCalledWith({ where: { key: "k" }, data: { nextValue: 6 } });
  });
});
