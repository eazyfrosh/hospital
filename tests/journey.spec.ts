import { test, expect } from "@playwright/test";
for (const width of [375, 768, 1280, 1536])
  test("homepage and directory " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 880 });
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Exceptional care/ }),
    ).toBeVisible();
    await page.screenshot({ path: "test-results/home-" + width + ".png" });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.goto("/doctors");
    await page
      .getByPlaceholder("Search by name, specialty or location")
      .fill("Okafor");
    await expect(page.locator("article")).toHaveCount(1);
    await page.getByText("View profile").click();
    await expect(
      page.getByRole("heading", { name: "Dr. Daniel Okafor" }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
test("patient books, moves and cancels a fictional visit", async ({ page }) => {
  await page.goto("/appointment?doctor=d0");
  await page.getByRole("button", { name: /Choose date/ }).click();
  await page.locator("select").first().selectOption({ index: 9 });
  await page.locator(".times button").first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: /Ayo Lawson/ }).click();
  await page.getByLabel("Contact number").fill("555 0100");
  await page.getByRole("checkbox").check();
  await page.getByText("Review appointment").click();
  await expect(page.getByText("$20.00", { exact: true })).toBeVisible();
  await page.getByText("Confirm appointment").click();
  await expect(page.getByText("Appointment confirmed")).toBeVisible();
  const ref = await page.locator(".login strong").innerText();
  await page.getByText("My appointments").click();
  await page
    .locator(".item")
    .filter({ hasText: ref })
    .getByText("Reschedule")
    .click();
  await page.getByRole("button", { name: /Choose date/ }).click();
  await page.locator("select").first().selectOption({ index: 12 });
  await page.locator(".times button").last().click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("checkbox").check();
  await page.getByText("Review appointment").click();
  await page.getByText("Confirm new time").click();
  await expect(page.getByText("Appointment confirmed")).toBeVisible();
  const next = await page.locator(".login strong").innerText();
  await page.getByText("My appointments").click();
  page.on("dialog", (d) => d.accept());
  const row = page.locator(".item").filter({ hasText: next });
  await row.getByText("Cancel", { exact: true }).click();
  await expect(row).toContainText("Cancelled");
});
for (const role of ["Super Administrator", "Doctor", "Patient"])
  test("portal " + role, async ({ page }) => {
    await page.goto("/portal");
    await page
      .getByRole("button", { name: new RegExp("^" + role + " ") })
      .first()
      .click();
    await expect(page.locator(".desk h1")).toBeVisible({ timeout: 20000 });
    await page.screenshot({ path: "test-results/" + role + ".png" });
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByText("Explore the portal")).toBeVisible();
  });

test("admin overview, billing and site settings show US dollars", async ({
  page,
}) => {
  await page.goto("/portal");
  await page.getByRole("button", { name: /^Super Administrator / }).click();
  await expect(page.locator(".desk")).toContainText(/\$[\d,]+\.00/);
  await page.goto("/portal/billing");
  await expect(page.getByLabel("Amount (USD)")).toBeVisible();
  await expect(page.locator(".desk")).toContainText("$20.00");
  await page.goto("/portal/cms");
  await page.getByText("Appointment policy", { exact: true }).click();
  await expect(page.getByLabel("Currency")).toHaveValue("US Dollar (USD)");
});
