import { test, expect } from "@playwright/test";

test("Show edition keeps both navigation layouts focused on shows", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/admin\/shows$/);
  await expect(page.getByRole("button", { name: "New show" })).toBeVisible();
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 840 });
    const nav = page.getByRole("navigation", { name: width === 390 ? "Mobile navigation" : "Admin navigation" });
    await expect(nav.getByRole("link")).toHaveCount(3);
    await nav.getByRole("link", { name: "Contact Database" }).click();
    await expect(page).toHaveURL(/\/admin\/contacts$/);
    await nav.getByRole("link", { name: "Settings" }).click();
    await expect(page).toHaveURL(/\/admin\/settings$/);
    await nav.getByRole("link", { name: "Shows & Events" }).click();
    await expect(page).toHaveURL(/\/admin\/shows$/);
  }
});

test("old bookmarks return to shows", async ({ page }) => {
  for (const path of ["/admin", "/admin/tasks", "/admin/projects/a", "/admin/resources/year-plan", "/admin/orders", "/admin/merch", "/admin/inventory", "/store/products/a", "/cart", "/checkout", "/order/a"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin\/shows$/);
  }
});
