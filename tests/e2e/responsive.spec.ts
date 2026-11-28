import { test, expect } from "@playwright/test";

const PAGES = ["/", "/guides", "/guides/meldezettel", "/documents", "/benefits", "/ukraine", "/places", "/search?q=permit", "/login", "/register", "/sources"];

for (const path of PAGES) {
  test(`no horizontal scroll at 360px: ${path}`, async ({ page }) => {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

test("demo student dashboard and ECTS tracker fit on mobile", async ({ page }) => {
  await page.goto("/login?demo=1");
  await page.getByRole("button", { name: "Enter as demo student" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  for (const path of ["/dashboard", "/dashboard/academic", "/dashboard/checklist", "/assistant"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(1);
  }
});
