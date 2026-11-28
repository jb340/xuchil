/**
 * Caja blanca — PUT /api/orders/[id]/status   ·   callback de transacción con V(G) = 30 (top-3)
 * Cubre la salida FIFO de inventario al entregar y la restauración al revertir.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createPrismaMock, params, type PrismaMock } from "./prisma-mock";

let prisma: PrismaMock;
vi.mock("@/lib/db", () => ({ get default() { return prisma; } }));
const { PUT } = await import("@/app/api/orders/[id]/status/route");

const req = (body: unknown, raw?: string) =>
  new NextRequest("http://localhost/api/orders/1/status", { method: "PUT", body: raw ?? JSON.stringify(body) });
const call = (body: unknown, id = "1", raw?: string) => PUT(req(body, raw), params({ id }));

const order = (over: Record<string, unknown> = {}) => ({
  id: 1,
  status: "SCHEDULED",
  deliveredAt: null,
  orderItems: [
    { productVariantId: 2, quantity: 5, unitId: null, productVariant: { name: "500 g", defaultUnitId: 1, product: { name: "Miel" } } },
  ],
  ...over,
});

beforeEach(() => {
  prisma = createPrismaMock();
  prisma.unit.findFirst.mockResolvedValue({ id: 1 });
  prisma.order.update.mockImplementation(async ({ data }) => ({ id: 1, ...data }));
});

describe("Validación", () => {
  it("O1 · id no numérico → 400", async () => expect((await call("DELIVERED", "abc")).status).toBe(400));
  it("O2 · JSON malformado → 400", async () => expect((await call(null, "1", "{x")).status).toBe(400));
  it("O3 · estado fuera del enum → 400 con detalles", async () => {
    const res = await call("SHIPPED");
    expect(res.status).toBe(400);
    expect((await res.json()).details).toBeDefined();
  });
  it("O4 · pedido inexistente → 404", async () => {
    prisma.order.findUnique.mockResolvedValue(null);
    expect((await call("DELIVERED")).status).toBe(404);
  });
  it("O5 · pedido CANCELLED se trata como inexistente → 404", async () => {
    prisma.order.findUnique.mockResolvedValue(order({ status: "CANCELLED" }));
    expect((await call("DELIVERED")).status).toBe(404);
  });
  it("O6 · error en transacción → 500 sin filtrar detalles", async () => {
    prisma.order.findUnique.mockResolvedValue(order());
    prisma.$transaction.mockRejectedValue(new Error("deadlock"));
    const res = await call("DELIVERED");
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Failed to update order status" });
  });
});

describe("Entrega: descuento FIFO de lotes", () => {
  it("O7 · descuenta 3 del lote más antiguo y 2 del siguiente; registra movimientos OUT", async () => {
    prisma.order.findUnique.mockResolvedValue(order());
    prisma.inventoryLot.findMany.mockResolvedValue([
      { id: 11, qtyOnHand: 3, unitId: 1 },
      { id: 12, qtyOnHand: 10, unitId: null },
    ]);
    const res = await call("DELIVERED");
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.stockWarnings).toEqual([]);
    expect(body.deliveredAt).toBeTruthy();
    expect(prisma.inventoryLot.update.mock.calls.map((c) => c[0])).toEqual([
      { where: { id: 11 }, data: { qtyOnHand: 0 } },
      { where: { id: 12 }, data: { qtyOnHand: 8 } },
    ]);
    // el segundo lote no tiene unidad → usa defaultUnitId de la variante
    expect(prisma.inventoryMovement.create.mock.calls[1][0].data).toMatchObject({ qty: 2, unitId: 1, reason: "OUTBOUND_ORDER" });
  });
  it("O8 · stock insuficiente: entrega parcial con advertencia (frontera: faltante = 1)", async () => {
    prisma.order.findUnique.mockResolvedValue(order());
    prisma.inventoryLot.findMany.mockResolvedValue([{ id: 11, qtyOnHand: 4, unitId: 1 }]);
    const body = await (await call("DELIVERED")).json();
    expect(body.stockWarnings).toEqual(["Miel (500 g): se descontaron 4 de 5 unidades (faltaron 1 en inventario)."]);
  });
  it("O9 · cantidad 0 o lote vacío se omiten; etiqueta de respaldo con id de variante", async () => {
    prisma.order.findUnique.mockResolvedValue(order({
      orderItems: [
        { productVariantId: 2, quantity: 0, productVariant: null },
        { productVariantId: 3, quantity: 1, unitId: null, productVariant: null },
      ],
    }));
    prisma.inventoryLot.findMany.mockResolvedValue([{ id: 20, qtyOnHand: 0, unitId: 1 }]);
    const body = await (await call("DELIVERED")).json();
    expect(prisma.inventoryLot.findMany).toHaveBeenCalledOnce();
    expect(body.stockWarnings[0]).toMatch(/^Producto #3/);
  });
  it("O10 · re-entregar un pedido ya DELIVERED no descuenta de nuevo (idempotencia)", async () => {
    prisma.order.findUnique.mockResolvedValue(order({ status: "DELIVERED", deliveredAt: new Date() }));
    await call("DELIVERED");
    expect(prisma.inventoryLot.findMany).not.toHaveBeenCalled();
  });
});

describe("Reversión: DELIVERED → SCHEDULED restaura inventario", () => {
  it("O11 · suma de vuelta cada movimiento OUT y los elimina; limpia deliveredAt", async () => {
    prisma.order.findUnique.mockResolvedValue(order({ status: "DELIVERED", deliveredAt: new Date() }));
    prisma.inventoryMovement.findMany.mockResolvedValue([
      { id: 1, inventoryLotId: 11, qty: 3 },
      { id: 2, inventoryLotId: 99, qty: 2 }, // lote borrado → se omite
    ]);
    prisma.inventoryLot.findUnique.mockImplementation(async ({ where }) => (where.id === 11 ? { id: 11, qtyOnHand: 1 } : null));
    const body = await (await call("SCHEDULED")).json();
    expect(prisma.inventoryLot.update).toHaveBeenCalledWith({ where: { id: 11 }, data: { qtyOnHand: 4 } });
    expect(prisma.inventoryMovement.deleteMany).toHaveBeenCalledWith({ where: { id: { in: [1, 2] } } });
    expect(body.deliveredAt).toBeNull();
  });
  it("O12 · sin movimientos previos no ejecuta deleteMany", async () => {
    prisma.order.findUnique.mockResolvedValue(order({ status: "DELIVERED", deliveredAt: new Date() }));
    prisma.inventoryMovement.findMany.mockResolvedValue([]);
    await call("SCHEDULED");
    expect(prisma.inventoryMovement.deleteMany).not.toHaveBeenCalled();
  });
});
