import { expect, test } from "@playwright/test";

test("/health reads the real database (OBS-02)", async ({ request }) => {
  const res = await request.get("/health");
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body).toMatchObject({ status: "ok", database: "ok" });
  // The daily jobs may not have run here, but the database must answer.
  expect(["ok", "attention"]).toContain(body.maintenance);
});
