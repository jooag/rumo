/**
 * Auth guards against the real Postgres (compose). Needs migrations applied.
 * next/headers and next/navigation are mocked: guards read the request
 * cookie header through `headers()`.
 */
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const reqHeaders = { current: new Headers() };

vi.mock("next/headers", () => ({
  headers: async () => reqHeaders.current,
  cookies: async () => ({ get: () => undefined, getAll: () => [], set: () => {}, delete: () => {}, has: () => false }),
}));
vi.mock("next/navigation", () => ({
  unstable_rethrow: () => {},
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

const { auth } = await import("@/server/auth/auth");
const guards = await import("@/server/auth/guards");
const { db } = await import("@/server/db");
const { user } = await import("@/server/db/schema");

const suffix = Date.now().toString(36);
const STUDENT = { email: `guard.student.${suffix}@exemplo.com`, password: "senha-teste-123", name: "Aluno Teste" };
const ADMIN = { email: `guard.admin.${suffix}@exemplo.com`, password: "senha-teste-123", name: "Admin Teste" };
const cookieFor: Record<string, string> = {};

async function signIn(email: string, password: string): Promise<string> {
  const res = await auth.api.signInEmail({ body: { email, password }, asResponse: true });
  expect(res.status).toBe(200);
  const setCookie = res.headers.getSetCookie().find((c) => c.includes("session_token"));
  expect(setCookie).toBeTruthy();
  return setCookie!.split(";")[0];
}

function as(who: "anon" | "student" | "admin") {
  reqHeaders.current = new Headers(who === "anon" ? {} : { cookie: cookieFor[who] });
}

beforeAll(async () => {
  // Role injection on sign-up must be ignored.
  await auth.api.signUpEmail({ body: { ...STUDENT, role: "admin" } as typeof STUDENT });
  await auth.api.signUpEmail({ body: ADMIN });
  await db.update(user).set({ role: "admin" }).where(eq(user.email, ADMIN.email));
  cookieFor.student = await signIn(STUDENT.email, STUDENT.password);
  cookieFor.admin = await signIn(ADMIN.email, ADMIN.password);
});

afterAll(async () => {
  await db.delete(user).where(inArray(user.email, [STUDENT.email, ADMIN.email]));
});

beforeEach(() => as("anon"));

describe("sign-up", () => {
  it("never lets the client set the role", async () => {
    const [row] = await db.select({ role: user.role }).from(user).where(eq(user.email, STUDENT.email));
    expect(row.role).toBe("student");
  });
});

describe("route-handler guards", () => {
  it("requireUser → 401 without a session", async () => {
    await expect(guards.requireUser()).rejects.toMatchObject({ status: 401, code: "UNAUTHENTICATED" });
  });

  it("requireUser returns the session with role", async () => {
    as("student");
    const s = await guards.requireUser();
    expect(s.user.email).toBe(STUDENT.email);
    expect(s.user.role).toBe("student");
  });

  it("requireRole('admin') → 403 for a student, ok for an admin", async () => {
    as("student");
    await expect(guards.requireRole("admin")).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
    as("admin");
    await expect(guards.requireRole("admin")).resolves.toMatchObject({ user: { role: "admin" } });
  });

  it("withAuth maps errors to { error: { code, message } }", async () => {
    const handler = guards.withAuth(async () => Response.json({ ok: true }), { role: "admin" });
    const req = new Request("http://localhost/api/v1/admin/x");

    as("anon");
    let res = await handler(req, {});
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: { code: "UNAUTHENTICATED" } });

    as("student");
    res = await handler(req, {});
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: { code: "FORBIDDEN" } });

    as("admin");
    res = await handler(req, {});
    expect(res.status).toBe(200);
  });

  it("toErrorResponse hides unknown errors", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = guards.toErrorResponse(new Error("db password leaked"));
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("leaked");
  });
});

describe("page guards", () => {
  it("requirePageUser redirects to /login when anonymous", async () => {
    await expect(guards.requirePageUser()).rejects.toThrow("REDIRECT:/login");
  });

  it("requirePageRole('admin') redirects a student to /", async () => {
    as("student");
    await expect(guards.requirePageRole("admin")).rejects.toThrow("REDIRECT:/");
    as("admin");
    await expect(guards.requirePageRole("admin")).resolves.toBeTruthy();
  });
});
