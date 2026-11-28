/**
 * Caja blanca — seguridad: /api/auth/login, lib/session.ts (JWT), proxy.ts (middleware),
 * /api/users (alta y edición por administrador) y utils/responses.ts.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createPrismaMock, type PrismaMock } from "./prisma-mock";

let prisma: PrismaMock;
const cookieJar = new Map<string, string>();
const cookieStore = {
  get: (k: string) => (cookieJar.has(k) ? { value: cookieJar.get(k) } : undefined),
  set: vi.fn((k: string, v: string) => cookieJar.set(k, v)),
  delete: vi.fn((k: string) => cookieJar.delete(k)),
};
vi.mock("@/lib/db", () => ({ get default() { return prisma; } }));
vi.mock("next/headers", () => ({ cookies: async () => cookieStore }));
vi.mock("react", async () => ({ ...(await vi.importActual<object>("react")), cache: <T>(fn: T) => fn }));
vi.mock("bcrypt", () => ({
  default: {
    compare: vi.fn(async (plain: string, hash: string) => hash === `hash:${plain}`),
    hash: vi.fn(async (plain: string) => `hash:${plain}`),
  },
}));

const session = await import("@/lib/session");
const { POST: login } = await import("@/app/api/auth/login/route");
const users = await import("@/app/api/users/route");
const proxy = (await import("@/proxy")).default;
const responses = await import("@/utils/responses");

const jsonPost = (url: string, body: unknown, method = "POST") =>
  new NextRequest(`http://localhost${url}`, { method, body: JSON.stringify(body), headers: { "content-type": "application/json" } });

const loginAs = async (payload = { authUserId: 1, workerId: 1, isAdmin: true }) => {
  cookieJar.set("session", await session.encrypt(payload, new Date(Date.now() + 60_000)));
  prisma.authUser.findUnique.mockResolvedValueOnce({ isActive: true, worker: { isActive: true, expiresAt: null } });
};

beforeEach(() => {
  prisma = createPrismaMock();
  cookieJar.clear();
});

describe("POST /api/auth/login", () => {
  const user = (over: Record<string, unknown> = {}) => ({
    id: 1, workerId: 2, isAdmin: false, isActive: true, passwordHash: "hash:Secreta123", worker: { isActive: true, expiresAt: null }, ...over,
  });
  it("L1 · faltan credenciales → 400", async () => expect((await login(jsonPost("/api/auth/login", { email: "a@b.c" }))).status).toBe(400));
  it("L2 · usuario inexistente → 401 genérico (no revela existencia)", async () => {
    prisma.authUser.findUnique.mockResolvedValue(null);
    const res = await login(jsonPost("/api/auth/login", { email: "x@y.z", password: "p" }));
    expect(res.status).toBe(401);
    expect((await res.json()).error).toBe("Invalid email or password");
  });
  it("L3 · cuenta inactiva → 403", async () => {
    prisma.authUser.findUnique.mockResolvedValue(user({ isActive: false }));
    expect((await login(jsonPost("/api/auth/login", { email: "a", password: "Secreta123" }))).status).toBe(403);
  });
  it("L4 · frontera: trabajador temporal expirado hace 1 ms → 403", async () => {
    prisma.authUser.findUnique.mockResolvedValue(user({ worker: { isActive: true, expiresAt: new Date(Date.now() - 1) } }));
    expect((await login(jsonPost("/api/auth/login", { email: "a", password: "Secreta123" }))).status).toBe(403);
  });
  it("L5 · frontera: temporal que expira en 1 min aún puede entrar → 200 y cookie httpOnly", async () => {
    prisma.authUser.findUnique.mockResolvedValue(user({ worker: { isActive: true, expiresAt: new Date(Date.now() + 60_000) } }));
    const res = await login(jsonPost("/api/auth/login", { email: "a", password: "Secreta123" }));
    expect(res.status).toBe(200);
    expect(cookieStore.set).toHaveBeenCalledWith("session", expect.any(String), expect.objectContaining({ httpOnly: true, sameSite: "lax" }));
  });
  it("L6 · contraseña incorrecta → 401", async () => {
    prisma.authUser.findUnique.mockResolvedValue(user());
    expect((await login(jsonPost("/api/auth/login", { email: "a", password: "otra" }))).status).toBe(401);
  });
  it("L7 · body no JSON → 500 controlado (debería ser 400: DEF-03)", async () => {
    const res = await login(new NextRequest("http://localhost/api/auth/login", { method: "POST", body: "x" }));
    expect(res.status).toBe(500);
  });
});

describe("lib/session (JWT HS256)", () => {
  it("J1 · encrypt/decrypt ida y vuelta conserva el payload", async () => {
    const t = await session.encrypt({ authUserId: 3, workerId: null, isAdmin: false }, new Date(Date.now() + 10_000));
    expect(await session.decrypt(t)).toMatchObject({ authUserId: 3, isAdmin: false });
  });
  it("J2 · token manipulado (isAdmin:true sin firma válida) → null", async () => {
    const t = await session.encrypt({ authUserId: 3, workerId: null, isAdmin: false }, new Date(Date.now() + 10_000));
    const [h, , s] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ authUserId: 3, isAdmin: true, exp: 9e9 })).toString("base64url");
    expect(await session.decrypt(`${h}.${forged}.${s}`)).toBeNull();
  });
  it("J3 · token expirado → null; cookie vacía → null", async () => {
    const t = await session.encrypt({ authUserId: 3, workerId: null, isAdmin: false }, new Date(Date.now() - 1000));
    expect(await session.decrypt(t)).toBeNull();
    expect(await session.decrypt()).toBeNull();
  });
  it("J4 · verifySession revoca si la cuenta o el trabajador fueron desactivados/expirados", async () => {
    cookieJar.set("session", await session.encrypt({ authUserId: 1, workerId: 1, isAdmin: false }, new Date(Date.now() + 60_000)));
    prisma.authUser.findUnique.mockResolvedValueOnce({ isActive: true, worker: { isActive: false } });
    expect(await session.verifySession()).toBeNull();
    prisma.authUser.findUnique.mockResolvedValueOnce({ isActive: true, worker: { isActive: true, expiresAt: new Date(0) } });
    expect(await session.verifySession()).toBeNull();
    prisma.authUser.findUnique.mockRejectedValueOnce(new Error("db"));
    expect(await session.verifySession()).toBeNull();
    prisma.authUser.findUnique.mockResolvedValueOnce({ isActive: true, worker: null });
    expect(await session.verifySession()).toMatchObject({ authUserId: 1 });
  });
  it("J5 · getUser omite passwordHash y updateSession/deleteSession manejan la cookie", async () => {
    await loginAs();
    prisma.authUser.findUnique.mockResolvedValueOnce({ id: 1, email: "a@b.c" });
    expect(await session.getUser()).toEqual({ id: 1, email: "a@b.c" });
    expect(prisma.authUser.findUnique.mock.calls[1][0].omit).toEqual({ passwordHash: true });
    await session.updateSession();
    expect(cookieStore.set).toHaveBeenCalled();
    await session.deleteSession();
    expect(await session.updateSession()).toBeNull();
    expect(await session.getUser()).toBeNull();
  });
});

describe("proxy.ts (middleware de autorización)", () => {
  const req = (path: string, cookie?: string, method = "GET", origin?: string) =>
    new NextRequest(`http://localhost${path}`, {
      method,
      headers: { ...(cookie ? { cookie: `session=${cookie}` } : {}), ...(origin ? { origin } : {}) },
    });
  it("M1 · API protegida sin cookie → 401", async () => expect((await proxy(req("/api/orders"))).status).toBe(401));
  it("M2 · rutas públicas /api/health y /api/auth/* pasan sin cookie", async () => {
    expect((await proxy(req("/api/health"))).headers.get("x-middleware-next")).toBe("1");
    expect((await proxy(req("/api/auth/login", undefined, "POST"))).headers.get("x-middleware-next")).toBe("1");
  });
  it("M3 · cookie con firma inválida → 401", async () => expect((await proxy(req("/api/orders", "a.b.c"))).status).toBe(401));
  it("M4 · cookie válida → continúa", async () => {
    const t = await session.encrypt({ authUserId: 1, workerId: 1, isAdmin: false }, new Date(Date.now() + 60_000));
    expect((await proxy(req("/api/orders", t))).headers.get("x-middleware-next")).toBe("1");
  });
  it("M5 · página sin sesión → redirección a /login; /login es pública", async () => {
    const r = await proxy(req("/inventory"));
    expect(r.status).toBe(307);
    expect(r.headers.get("location")).toBe("http://localhost/login");
    expect((await proxy(req("/login"))).headers.get("x-middleware-next")).toBe("1");
  });
  it("M6 · preflight OPTIONS → 204; CORS solo para orígenes en allowlist", async () => {
    expect((await proxy(req("/api/orders", undefined, "OPTIONS", "https://evil.test"))).status).toBe(204);
    process.env.CORS_ALLOWED_ORIGINS = "https://app.test";
    const ok = await proxy(req("/api/orders", undefined, "OPTIONS", "https://app.test"));
    expect(ok.headers.get("access-control-allow-origin")).toBe("https://app.test");
    const denied = await proxy(req("/api/orders", undefined, "OPTIONS", "https://evil.test"));
    expect(denied.headers.get("access-control-allow-origin")).toBeNull();
    delete process.env.CORS_ALLOWED_ORIGINS;
  });
  it("M7 · HALLAZGO SEC-01: el proxy no consulta isActive — un token de usuario desactivado sigue pasando", async () => {
    // El middleware solo verifica la firma; las 22 operaciones que no invocan verifySession()
    // (p. ej. /api/orders, /api/inventory/*) quedan accesibles hasta que el JWT expire (48 h).
    const t = await session.encrypt({ authUserId: 99, workerId: 99, isAdmin: false }, new Date(Date.now() + 60_000));
    expect((await proxy(req("/api/orders", t))).headers.get("x-middleware-next")).toBe("1");
  });
});

describe("/api/users (administración)", () => {
  const post = (body: unknown) => users.POST(jsonPost("/api/users", body));
  const valid = { fullName: " Ana Pérez ", email: " ANA@Xuchil.MX ", password: "12345678" };

  it("U1 · sin sesión de admin → 403 en GET/POST/PUT", async () => {
    expect((await users.GET()).status).toBe(403);
    expect((await post(valid)).status).toBe(403);
    expect((await users.PUT(jsonPost("/api/users", {}, "PUT"))).status).toBe(403);
  });
  it("U2 · nombre o correo vacío → 400", async () => {
    await loginAs();
    expect((await post({ ...valid, fullName: "   " })).status).toBe(400);
  });
  it("U3 · correo duplicado (normalizado a minúsculas) → 409", async () => {
    await loginAs();
    prisma.authUser.findUnique.mockResolvedValueOnce({ id: 5 });
    expect((await post(valid)).status).toBe(409);
    expect(prisma.authUser.findUnique.mock.calls.at(-1)?.[0]).toEqual({ where: { email: "ana@xuchil.mx" } });
  });
  it("U4 · frontera: contraseña de 7 caracteres → 400", async () => {
    await loginAs();
    prisma.authUser.findUnique.mockResolvedValueOnce(null);
    expect((await post({ ...valid, password: "1234567" })).status).toBe(400);
  });
  it("U5 · frontera: contraseña de 8 caracteres → 201 con rol Producción por defecto", async () => {
    await loginAs();
    prisma.authUser.findUnique.mockResolvedValueOnce(null);
    prisma.role.findFirst.mockResolvedValueOnce({ id: 1 });
    prisma.authUser.create.mockImplementation(async ({ data }) => ({ id: 9, email: data.email, worker: data.worker.create }));
    const res = await post(valid);
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body).toMatchObject({ email: "ana@xuchil.mx", temporaryPassword: null, expiresAt: null });
    expect(body.worker).toMatchObject({ fullName: "Ana Pérez", roleId: 1 });
  });
  it("U6 · sin contraseña y días = 0 → 400; días = 1 → temporal con contraseña generada", async () => {
    await loginAs();
    prisma.authUser.findUnique.mockResolvedValueOnce(null);
    expect((await post({ fullName: "T", email: "t@x.mx", temporaryDurationDays: 0 })).status).toBe(400);
    await loginAs();
    prisma.authUser.findUnique.mockResolvedValueOnce(null);
    prisma.authUser.create.mockImplementation(async ({ data }) => ({ id: 9, worker: data.worker.create }));
    const body = await (await post({ fullName: "T", email: "t@x.mx", temporaryDurationDays: "1" })).json();
    expect(body.temporaryPassword).toMatch(/^Temp-[0-9a-f]{10}$/);
    expect(body.worker.roleId).toBeNull();
  });
  it("U7 · PUT: convierte a temporal sumando días a la expiración vigente", async () => {
    await loginAs();
    const future = new Date(Date.now() + 2 * 86_400_000);
    prisma.authUser.findUnique.mockResolvedValueOnce({ id: 4, worker: { roleId: 1, expiresAt: future } });
    prisma.authUser.update.mockImplementation(async ({ data }) => data);
    const res = await users.PUT(jsonPost("/api/users", { userId: 4, isActive: true, role: "temporal", additionalDays: 3 }, "PUT"));
    const exp = new Date((await res.json()).worker.update.expiresAt).getTime();
    expect(exp - future.getTime()).toBe(3 * 86_400_000);
  });
  it("U8 · PUT: reactivar temporal expirado sin días → +7 días; a empleado limpia expiración", async () => {
    await loginAs();
    prisma.authUser.findUnique.mockResolvedValueOnce({ id: 4, worker: { roleId: null, expiresAt: new Date(0) } });
    prisma.authUser.update.mockImplementation(async ({ data }) => data);
    const r1 = await (await users.PUT(jsonPost("/api/users", { userId: 4, isActive: true, role: "temporal" }, "PUT"))).json();
    const days = (new Date(r1.worker.update.expiresAt).getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(6.99);
    await loginAs();
    prisma.authUser.findUnique.mockResolvedValueOnce({ id: 4, worker: { roleId: null, expiresAt: new Date(0) } });
    prisma.role.findFirst.mockResolvedValueOnce({ id: 1 });
    const r2 = await (await users.PUT(jsonPost("/api/users", { userId: 4, isActive: true, role: "empleado" }, "PUT"))).json();
    expect(r2.worker.update).toMatchObject({ expiresAt: null, roleId: 1 });
  });
  it("U9 · PUT: userId ausente → 400; perfil inexistente → 404", async () => {
    await loginAs();
    expect((await users.PUT(jsonPost("/api/users", {}, "PUT"))).status).toBe(400);
    await loginAs();
    prisma.authUser.findUnique.mockResolvedValueOnce(null);
    expect((await users.PUT(jsonPost("/api/users", { userId: 1 }, "PUT"))).status).toBe(404);
  });
  it("U10 · GET admin lista usuarios sin passwordHash; error de BD → 500", async () => {
    await loginAs();
    prisma.authUser.findMany.mockResolvedValueOnce([{ id: 1 }]);
    expect((await users.GET()).status).toBe(200);
    expect(prisma.authUser.findMany.mock.calls[0][0].omit).toEqual({ passwordHash: true });
    await loginAs();
    prisma.authUser.findMany.mockRejectedValueOnce(new Error("x"));
    expect((await users.GET()).status).toBe(500);
  });
});

describe("utils/responses", () => {
  it("R1 · serverError expone name/message de Error (SEC-02) y pasa otros valores tal cual", async () => {
    expect(await responses.serverError("x", "get", new TypeError("secreto")).json()).toEqual({
      error: "Failed to get x", details: { name: "TypeError", message: "secreto" },
    });
    expect((await responses.serverError("x", "get", null).json()).details).toBeNull();
    expect(responses.notFoundError("Order").status).toBe(404);
    expect(responses.idError("order").status).toBe(400);
  });
});
