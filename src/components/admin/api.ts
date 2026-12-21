/**
 * Tiny client for /api/v1/admin/*: JSON in/out, throws ApiError with the server's pt-BR message.
 * The message is the gettext source text: components display it as `t(err.message)`
 * (English entries live in src/i18n/catalog/en-server.ts).
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function adminApi<T = unknown>(
  path: string,
  init: { method?: "GET" | "POST" | "PATCH" | "DELETE"; body?: unknown } = {},
): Promise<T> {
  const res = await fetch(`/api/v1/admin${path}`, {
    method: init.method ?? "GET",
    headers: init.body !== undefined ? { "content-type": "application/json" } : undefined,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string } } | null)?.error;
    throw new ApiError(
      res.status,
      err?.code ?? "ERROR",
      res.status === 401
        ? "Sua sessão expirou. Entre novamente."
        : (err?.message ?? "Não foi possível concluir a ação. Tente novamente."),
    );
  }
  return data as T;
}
