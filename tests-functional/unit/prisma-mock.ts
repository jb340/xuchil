import { vi } from "vitest";

/** Crea un doble de prueba de PrismaClient: cada modelo expone métodos vi.fn()
 *  y $transaction soporta tanto la forma interactiva (callback) como la de arreglo. */
const MODELS = [
  "stepExecution", "processRun", "processPause", "materialReservation", "unit", "inventoryItem",
  "inventoryLot", "inventoryMovement", "stepMaterialUsage", "order", "authUser", "role", "worker",
  "codeSequence", "rawMaterial",
];
const METHODS = ["findUnique", "findFirst", "findMany", "create", "update", "delete", "deleteMany", "upsert", "count"];

export type PrismaMock = Record<string, Record<string, ReturnType<typeof vi.fn>>> & {
  $transaction: ReturnType<typeof vi.fn>;
  $queryRaw: ReturnType<typeof vi.fn>;
};

export function createPrismaMock(): PrismaMock {
  const m: Record<string, unknown> = {};
  for (const model of MODELS) {
    m[model] = Object.fromEntries(METHODS.map((k) => [k, vi.fn()]));
  }
  m.$queryRaw = vi.fn();
  m.$transaction = vi.fn(async (arg: unknown) =>
    typeof arg === "function" ? (arg as (tx: unknown) => unknown)(m) : Promise.all(arg as Promise<unknown>[])
  );
  return m as PrismaMock;
}

export const jsonReq = (body?: unknown, raw?: string) =>
  new Request("http://localhost/api/test", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
  });

export const params = <T extends Record<string, string>>(p: T) => ({ params: Promise.resolve(p) });
