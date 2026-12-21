import { z } from "zod";
import { getRequestLocale, getRequestT } from "@/i18n/server";
import { auth } from "@/server/auth/auth";
import { errorResponse, homePathFor, toErrorResponse } from "@/server/auth/guards";
import { rateLimit } from "@/server/cache/rate-limit";
import { createGuest } from "@/server/services/demo-guest";

const body = z.object({ role: z.enum(["student", "admin"]) });

/** Guest accounts per IP: enough for a reviewer to try both roles a few times. */
const GUEST_LIMIT = { limit: 6, windowSeconds: 60 * 60 };

/**
 * POST /api/v1/demo/guest { role } → creates a throwaway guest account
 * (src/server/services/demo-guest.ts), signs it in through Better Auth (so the
 * session cookie is issued exactly like a normal login) and answers with the
 * page to open.
 */
export async function POST(req: Request): Promise<Response> {
  const t = await getRequestT();
  try {
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return errorResponse(400, "VALIDATION_ERROR", t("Dados inválidos."));

    const ip = req.headers.get("x-real-ip")?.trim() || "local";
    // Fails closed: without Redis we can't bound account creation.
    const rl = await rateLimit({ key: `demo:guest:${ip}`, ...GUEST_LIMIT, failMode: "closed" });
    if (!rl.allowed) {
      return Response.json(
        { error: { code: "RATE_LIMITED", message: t("Muitas contas de demonstração criadas. Tente novamente mais tarde.") } },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
      );
    }

    const guest = await createGuest(parsed.data.role, await getRequestLocale());
    const signIn = await auth.api.signInEmail({
      body: { email: guest.email, password: guest.password },
      headers: req.headers,
      asResponse: true,
    });
    if (!signIn.ok) {
      console.error("[demo] guest sign-in failed", signIn.status);
      return errorResponse(500, "INTERNAL_ERROR", t("Erro interno."));
    }

    const res = Response.json({ redirect: homePathFor(guest.role) }, { headers: { "Cache-Control": "no-store" } });
    for (const cookie of signIn.headers.getSetCookie()) res.headers.append("Set-Cookie", cookie);
    return res;
  } catch (err) {
    return toErrorResponse(err);
  }
}
