import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
});

test("connects the admin and store demo from the landing page", async ({ page }) => {
  await expect(page.getByRole("link", { name: /Open YEW Admin/ })).toBeVisible();
  await page.getByRole("link", { name: /Open YEW Admin/ }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { name: /Good morning/ })).toBeVisible();
  await page.getByRole("link", { name: /Store preview/ }).click();
  await expect(page).toHaveURL(/\/store$/);
  await expect(page.getByRole("heading", { name: /Made for the moments/ })).toBeVisible();
});

test("creates a project and keeps it after reload", async ({ page }) => {
  await page.goto("/admin/projects");
  await page.getByRole("button", { name: /New project/ }).click();
  await page.getByLabel("Project name").fill("Prototype release plan");
  await page.getByLabel("Due date").fill("2027-04-18");
  await page.getByLabel("Description").fill("A local interaction test");
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByText("Prototype release plan")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Prototype release plan")).toBeVisible();
});

test("supports task board and status changes", async ({ page }) => {
  await page.goto("/admin/tasks");
  await page.getByRole("button", { name: "Board" }).click();
  await expect(page.getByText("Review mix notes — track 04")).toBeVisible();
  await page.getByRole("button", { name: "List" }).click();
  await page.getByLabel("Status for Approve final artwork").selectOption("Done");
  await page.reload();
  await expect(page.getByLabel("Status for Approve final artwork")).toHaveValue("Done");
});

test("keeps cart changes and blocks checkout submission", async ({ page }) => {
  await page.goto("/store/products/second-nature-tee");
  await page.getByRole("button", { name: "Add to bag" }).click();
  await page.getByRole("link", { name: /Bag/ }).click();
  await expect(page.getByText("Second Nature Tee")).toBeVisible();
  await page.getByRole("link", { name: /Continue to checkout/ }).click();
  await page.getByLabel("Full name").fill("Demo Customer");
  await page.getByLabel("Email").fill("demo@example.com");
  await page.getByLabel("Phone").fill("0810000000");
  await page.getByLabel("Address").fill("Bangkok");
  await page.getByLabel("District / City").fill("Bangkok");
  await page.getByLabel("Postal code").fill("10100");
  await page.getByRole("button", { name: "Review details" }).click();
  await expect(page.getByText(/Order submission is disabled/)).toBeVisible();
  await expect(page.getByText(/No payment is taken or order created/)).toBeVisible();
});

test("validates stock changes and shows the inventory history", async ({ page }) => {
  await page.goto("/admin/inventory");
  await page.getByRole("button", { name: /Adjust stock/ }).first().click();
  await page.getByLabel("Product variant").selectOption("v-tee-s");
  await page.getByLabel("Change (+ / − units)").fill("-99");
  await page.getByLabel("Reason").fill("Test negative stock guard");
  await page.getByRole("button", { name: "Record adjustment" }).click();
  await expect(page.getByText(/Adjustment rejected/)).toBeVisible();
  await page.getByLabel("Change (+ / − units)").fill("3");
  await page.getByLabel("Reason").fill("Test stock receipt");
  await page.getByRole("button", { name: "Record adjustment" }).click();
  await expect(page.getByText("Test stock receipt")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Test stock receipt")).toBeVisible();
});

test("shows the mobile admin navigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin");
  await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Projects" })).toBeVisible();
});
