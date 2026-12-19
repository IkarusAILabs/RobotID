import { expect, test } from "@playwright/test";

test("/health reads the real database (OBS-02)", async ({ request }) => {
  const res = await request.get("/health");
  expect(res.status()).toBe(200);
  expect(await res.json()).toMatchObject({ status: "ok", database: "ok" });
});
