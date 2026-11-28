import { test, expect, type Page } from "@playwright/test";

async function demoLogin(page: Page, role: "student" | "ukraine" | "admin") {
  await page.goto("/login?demo=1");
  const label = { student: "Enter as demo student", ukraine: "Enter as demo Ukrainian student", admin: "Enter as demo admin" }[role];
  await page.getByRole("button", { name: label }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

test("homepage communicates the after-arrival focus and has no Community section", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Everything you need to navigate student life in Austria.");
  await expect(page.getByText("For international students already living in Austria")).toBeVisible();
  await expect(page.getByRole("link", { name: /community/i })).toHaveCount(0);
  await expect(page.getByText(/Before Arrival/i)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /dedicated section for Ukrainian newcomers/i })).toBeVisible();
});

test("registration requires the university email domain, verification, then onboarding builds a checklist", async ({ page }) => {
  const id = Date.now();
  await page.goto("/register");
  await page.getByLabel("Your name").fill("Test Student");
  await page.getByLabel("University email").fill(`test${id}@gmail.com`);
  await page.getByLabel("Create an AustriaStart password").fill("a-long-password-123");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.locator("form [role=alert]")).toContainText("edu.aau.at");

  // Entered values survive the validation error (only the password must be retyped).
  await expect(page.getByLabel("Your name")).toHaveValue("Test Student");
  await page.getByLabel("University email").fill(`qa+${id}@edu.aau.at`);
  await page.getByLabel("Create an AustriaStart password").fill("a-long-password-123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/verify$/);
  await expect(page.getByRole("heading", { name: "Check your university inbox" })).toBeVisible();

  // Unverified users cannot reach the dashboard.
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/verify$/);

  await page.goto("/dev-mailbox");
  await page.getByRole("link", { name: /\/verify\// }).first().click();
  await expect(page).toHaveURL(/\/onboarding$/);

  await page.getByLabel("Citizenship", { exact: true }).selectOption("THIRD_COUNTRY");
  await page.getByLabel("Residence status").selectOption("STUDENT_PERMIT");
  await page.getByLabel("Do you work?").selectOption("PART_TIME");
  await page.getByRole("button", { name: "Create my dashboard" }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  await page.goto("/dashboard/checklist");
  await expect(page.getByRole("heading", { name: "Register your address (Meldezettel)" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Check student employment rules" })).toBeVisible();
  await expect(page.getByText("Legal deadline").first()).toBeVisible();

  // Mark done and reopen.
  await page.getByRole("button", { name: "Mark done: Register your address (Meldezettel)" }).click();
  await expect(page.getByRole("button", { name: "Reopen: Register your address (Meldezettel)" })).toBeVisible();
  await page.getByRole("button", { name: "Reopen: Register your address (Meldezettel)" }).click();
  await expect(page.getByRole("button", { name: "Mark done: Register your address (Meldezettel)" })).toBeVisible();
});

test("Scenario A: demo student dashboard, ECTS tracker and residence permit guide", async ({ page }) => {
  await demoLogin(page, "student");
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("DEMO DATA.").first()).toBeVisible();
  await expect(page.getByText("Academic progress")).toBeVisible();

  await page.goto("/dashboard/academic");
  await expect(page.getByRole("heading", { name: "By academic year" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Study success and residence permit renewal/ })).toBeVisible();
  await expect(page.getByText("AustriaStart does not decide whether you meet this requirement", { exact: false })).toBeVisible();
  await expect(page.getByText("DEMO", { exact: true }).first()).toBeVisible();

  await page.goto("/guides/residence-permit-renewal");
  await expect(page.getByRole("heading", { name: "How much time do you have?" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Official sources" })).toBeVisible();
  await expect(page.locator("section[aria-labelledby=sources-heading] ul a").first()).toHaveAttribute("href", /^https:\/\//);
});

test("Scenario B: part-time demo student sees tax opportunities, never a guarantee", async ({ page }) => {
  await demoLogin(page, "student");
  await page.goto("/benefits");
  const forYou = page.locator("section", { has: page.getByRole("heading", { name: "Potentially relevant for you" }) });
  await expect(forYou.getByText(/Arbeitnehmerveranlagung/i).first()).toBeVisible();
  await expect(forYou.getByText(/You told us you work part-time/).first()).toBeVisible();
  await expect(page.getByText(/you will receive|guaranteed/i)).toHaveCount(0);
});

test("assistant answers with cited sources (retrieval-only mode without API key)", async ({ page }) => {
  await demoLogin(page, "student");
  await page.goto("/assistant");
  await page.getByLabel("Your question").fill("Where can I register my address?");
  await page.getByRole("button", { name: "Ask" }).click();
  await expect(page.getByText("Official sources").last()).toBeVisible();
  await expect(page.locator("article").last().getByRole("link", { name: /Meldezettel|registration/i }).first()).toBeVisible();
});

test("access control: students cannot open admin pages or other users' conversations", async ({ page, browser }) => {
  await demoLogin(page, "student");
  await page.goto("/assistant");
  const secret = `Private question ${Date.now()} about my permit renewal`;
  await page.getByLabel("Your question").fill(secret);
  await page.getByRole("button", { name: "Ask" }).click();
  await expect(page).toHaveURL(/c=/);
  const convUrl = page.url().replace(/#.*$/, "");
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/dashboard$/);

  const other = await browser.newContext();
  const p2 = await other.newPage();
  await demoLogin(p2, "ukraine");
  await p2.goto(convUrl);
  await expect(p2.getByText(secret)).toHaveCount(0);
  await expect(p2.locator("article")).toHaveCount(0);
  const res = await p2.request.get("/api/me/export");
  const body = await res.text();
  expect(body).not.toContain("sofia.demo");
  await other.close();

  const anon = await browser.newContext();
  const r = await anon.request.get("/api/me/export");
  expect(r.status()).toBe(401);
  await anon.close();
});

test("access control: every admin page rejects students and anonymous visitors, also for RSC requests", async ({ page, browser }) => {
  const adminPages = ["/admin", "/admin/sources", "/admin/changes", "/admin/content", "/admin/answers", "/admin/history", "/admin/demo"];
  await demoLogin(page, "student");
  for (const p of adminPages) {
    await page.goto(p);
    await expect(page, p).toHaveURL(/\/dashboard$/);
    // A client-navigation (RSC) request for the page segment alone must not render admin data either.
    const rsc = await page.request.get(p, { headers: { RSC: "1" }, maxRedirects: 0 });
    const body = await rsc.text();
    expect(body, p).not.toContain("USER_LOGIN");
    expect(body, p).not.toContain("Update history");
  }
  const anon = await browser.newContext();
  const a = await anon.newPage();
  for (const p of adminPages) {
    await a.goto(p);
    await expect(a, p).toHaveURL(/\/login/);
  }
  await anon.close();
});

test("security headers: CSP and frame protection are sent", async ({ page }) => {
  const res = await page.request.get("/");
  const h = res.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["content-security-policy"]).toContain("object-src 'none'");
  expect(h["x-frame-options"]).toBe("DENY");
});

test("Scenario C: simulated change → analysis → admin approval → updated DEMO guide", async ({ page }) => {
  await demoLogin(page, "admin");
  await page.goto("/admin/demo");
  await page.getByRole("button", { name: "Reset all demo data" }).click();
  await expect(page.getByText("Demo data reset.")).toBeVisible();
  await page.getByRole("button", { name: "Run scenario C" }).click();
  await expect(page).toHaveURL(/\/admin\/changes\/.+/);
  await expect(page.getByText("This is a simulated change on a simulated page")).toBeVisible();
  await expect(page.getByText("+ Re-registration period: until 15 November.")).toBeVisible();

  // Guide shows "requires review" while pending.
  const changeUrl = page.url();
  await page.goto("/guides/demo-reregistration-deadline-example");
  await expect(page.getByText("Requires review.")).toBeVisible();

  await page.goto(changeUrl);
  await page.getByLabel("Review note").fill("Checked the simulated source (DEMO).");
  await page.getByRole("button", { name: "Approve & publish" }).click();
  await expect(page.getByText("Decision recorded: approved.")).toBeVisible();

  await page.goto("/guides/demo-reregistration-deadline-example");
  await expect(page.getByText(/now ends on 15 November/)).toBeVisible();
  await expect(page.getByText("Requires review.")).toHaveCount(0);
  await page.goto("/admin/history");
  await expect(page.getByText(/guide demo-reregistration-deadline-example/).first()).toBeVisible();
});

test("Scenario D: Ukrainian section with Ukrainian-language content and personalised tasks", async ({ page }) => {
  await demoLogin(page, "ukraine");
  await expect(page).toHaveURL(/\/ukraine$/);
  await expect(page.locator('[lang="uk"]').first()).toBeVisible();
  await expect(page.getByText("Personalised for you")).toBeVisible();
  await page.goto("/dashboard/checklist");
  await expect(page.getByRole("heading", { name: "Check your temporary protection status" })).toBeVisible();
  await expect(page.getByText(/Your date:/).first()).toBeVisible();
});

test("documents database search and global search", async ({ page }) => {
  await page.goto("/documents?q=Meldezettel");
  await expect(page.getByRole("link", { name: /Meldezettel/i }).first()).toBeVisible();
  await page.goto("/search?q=tax%20refund");
  await expect(page.getByRole("link", { name: /Arbeitnehmerveranlagung|tax/i }).first()).toBeVisible();
  await page.goto("/search?q=ECTS&type=guide");
  await expect(page.getByText("Guides & procedures").first()).toBeVisible();
});
