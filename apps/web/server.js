// Production entry for hosts that start a Node.js file rather than a script (Hostinger).
// `pnpm start` runs it too, so CI's end-to-end tests exercise exactly this file.
//
// Run from any working directory: Hostinger starts it from the repository root, but the
// build output (.next) and next.config.ts (which derives the monorepo root from cwd) both
// expect apps/web, so switch there before loading Next.
const path = require("node:path");

process.chdir(__dirname);
process.env.NODE_ENV = "production";

const http = require("node:http");
const { randomUUID } = require("node:crypto");
const next = require("next");

const port = Number(process.env.PORT) || 3000;
const REQUEST_ID = /^[A-Za-z0-9._-]{8,64}$/;
const hostname = process.env.HOSTNAME || "0.0.0.0";

const app = next({ dev: false, dir: path.resolve(__dirname), hostname, port });
const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    http
      .createServer((req, res) => {
        // OBS-01: a request ID for every request (kept if the host already set a sane one),
        // returned as x-request-id and attached to server logs, plus one JSON access line.
        // No IP address, user agent, cookies or query string is logged.
        const incoming = req.headers["x-request-id"];
        const requestId = typeof incoming === "string" && REQUEST_ID.test(incoming) ? incoming : randomUUID();
        req.headers["x-request-id"] = requestId;
        res.setHeader("x-request-id", requestId);
        const started = process.hrtime.bigint();
        res.on("finish", () => {
          const path = (req.url || "/").split("?")[0];
          if (path.startsWith("/_next/static/")) return;
          const line = JSON.stringify({
            ts: new Date().toISOString(),
            level: res.statusCode >= 500 ? "error" : "info",
            event: "http",
            requestId,
            method: req.method,
            path: path.length > 200 ? `${path.slice(0, 200)}…` : path,
            status: res.statusCode,
            ms: Number((process.hrtime.bigint() - started) / 1000000n),
          });
          if (res.statusCode >= 500) console.error(line);
          else console.log(line);
        });
        handle(req, res);
      })
      .listen(port, hostname, () => {
        console.log(`Web app ready on http://${hostname}:${port}`);
      });
  })
  .catch((error) => {
    console.error("Web app failed to start", error);
    process.exit(1);
  });
