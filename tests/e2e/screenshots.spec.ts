// Captures reference screenshots for design review: npx playwright test screenshots --project=desktop
import { test } from "@playwright/test";

const OUT = "docs/qa/screenshots";

test("capture key screens", async ({ page }) => {
  test.skip(!process.env.CAPTURE, "Set CAPTURE=1 to capture screenshots");
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const [name, path] of [["home", "/"], ["guide-meldezettel", "/guides/meldezettel"], ["benefits", "/benefits"], ["ukraine", "/ukraine"]] as const) {
    await page.goto(path);
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: name !== "home" ? false : true });
  }
  await page.goto("/login?demo=1");
  await page.getByRole("button", { name: "Enter as demo student" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  for (const [name, path] of [["dashboard", "/dashboard"], ["academic", "/dashboard/academic"], ["checklist", "/dashboard/checklist"]] as const) {
    await page.goto(path);
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });
  }
});
