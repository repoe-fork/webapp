import { expect, test } from "./fixtures";

test("SQL viewer uses versioned HTTP VFS range reads", async ({ page }) => {
  const databaseRequests: { url: string; method: string; range?: string }[] = [];
  let vfsLoaded = false;

  page.on("console", (message) => {
    if (message.text() === "VFS database loaded successfully") vfsLoaded = true;
  });
  page.context().on("request", (request) => {
    const url = new URL(request.url());
    if (/\/dat\.sqlite(?:\.\d+)?$/.test(url.pathname)) {
      databaseRequests.push({
        url: request.url(),
        method: request.method(),
        range: request.headers()["range"],
      });
    }
  });

  await page.goto("/webapp/?tab=sql&game=poe2");
  await expect.poll(() => vfsLoaded, { timeout: 60_000 }).toBe(true);

  const editor = page.getByTestId("sql-editor").locator(".cm-content");
  await editor.fill("SELECT COUNT(*) AS count FROM stats");
  await page.getByRole("button", { name: "Run Query" }).click();

  const countCell = page.locator("table tbody tr").first().locator("td").first();
  await expect(countCell).toHaveText(/^\d+$/, { timeout: 30_000 });
  expect(Number(await countCell.textContent())).toBeGreaterThan(0);

  const databaseGets = databaseRequests.filter(({ method }) => method === "GET");
  expect(databaseGets.length).toBeGreaterThan(0);
  expect(databaseGets.every(({ range }) => Boolean(range))).toBe(true);
  expect(databaseRequests.every(({ url }) => new URL(url).searchParams.has("v"))).toBe(true);
  expect(databaseRequests.some(({ url }) => /\/dat\.sqlite\.\d{2}(?:\?|$)/.test(url))).toBe(false);
});