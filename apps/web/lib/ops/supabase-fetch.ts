import { logEvent, safePath, summariseError } from "./log";

/**
 * A fetch for server-side Supabase clients that logs every failed call once (OBS-01): method,
 * API path without query string, HTTP status, the API's error code, duration and the request
 * ID. Error messages and bodies are not logged: they can contain the values a user sent.
 * 4xx is "warn" (often the reader's own mistake, such as an expired code), 5xx and network
 * failures are "error". Successful calls are not logged, nor 4xx answers with a code in "expected".
 */
export function loggingFetch(
  requestId: string | null | undefined,
  base: typeof fetch = fetch,
  expected: readonly string[] = [],
): typeof fetch {
  return async (input, init) => {
    const started = Date.now();
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const method = init?.method ?? (input instanceof Request ? input.method : "GET");
    const path = safePath(url);
    try {
      const res = await base(input, init);
      if (!res.ok) {
        let apiCode: string | undefined;
        try {
          const body = (await res.clone().json()) as { code?: unknown; error_code?: unknown };
          const c = body?.code ?? body?.error_code;
          if (typeof c === "string" || typeof c === "number") apiCode = String(c).slice(0, 40);
        } catch {
          apiCode = undefined;
        }
        if (res.status < 500 && apiCode !== undefined && expected.includes(apiCode)) return res;
        logEvent(res.status >= 500 ? "error" : "warn", "supabase_request_failed", {
          requestId,
          method,
          path,
          status: res.status,
          apiCode,
          ms: Date.now() - started,
        });
      }
      return res;
    } catch (error) {
      logEvent("error", "supabase_request_error", {
        requestId,
        method,
        path,
        error: summariseError(error),
        ms: Date.now() - started,
      });
      throw error;
    }
  };
}
