import type { Instrumentation } from "next";
import { logEvent, safePath, summariseError } from "./lib/ops/log";

/**
 * OBS-01: unexpected errors while rendering a page, running a server action or a route handler,
 * as one scrubbed JSON line with the request ID. The digest matches the code a reader sees on
 * the error page, so a report can be traced without asking for personal details.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  const header = request.headers["x-request-id"];
  logEvent("error", "request_error", {
    requestId: typeof header === "string" ? header : null,
    method: request.method,
    path: safePath(request.path),
    routePath: context.routePath,
    routeType: context.routeType,
    digest:
      typeof (error as { digest?: unknown }).digest === "string"
        ? (error as { digest: string }).digest
        : null,
    error: summariseError(error),
  });
};
