import { expect, test } from "@playwright/test";
import { seedState } from "../../src/features/demo/seed";
import { saveShowLedger } from "../../src/features/workspace/save-show-ledger";
import { calculateFinance, initialLedger, normalizePaymentStatus } from "../../src/features/workspace/show-finance";

test("splits cents once per artist and reconciles roster roles against saved lines", () => {
  const show = seedState.shows.find(s => s.id === "s-cat")!;
  const contacts = seedState.contacts;
  expect(normalizePaymentStatus("รอมัดจำ")).toBe("ยังไม่มัดจำ");
  expect(normalizePaymentStatus("รอทำจ่าย")).toBeUndefined();
  const ledger = initialLedger({ ...show, expenses: 0 });
  ledger.food = 1000000;
  ledger.travelIncome = 500000;
  const calc = calculateFinance(show, contacts, ledger, 50000);
  expect([calc.income, calc.deduction, calc.expenses, calc.balance]).toEqual([5500000, 500000, 5500000, 0]);
  expect(calc.artists.map(a => a.cents)).toEqual(Array(4).fill(1000000));
  const crew = calc.rows.find(row => row.role === "Admin")!;
  ledger.rows = [{ ...crew, cents: 1 }, { id: "extra", category: "other", name: "Laundry", personId: null, role: "", cents: 2 }];
  const split = calculateFinance(show, contacts, ledger, 50000);
  expect(split.artists.map(a => a.cents)).toEqual([1000000,999999,999999,999999]);
  const empty = calculateFinance({ ...show, members: [] }, contacts, ledger, 50000);
  expect(empty.balance).toBe(3999998);
  expect(empty.rows.map(row => row.id)).toEqual(["extra"]);
  expect(calculateFinance(show, contacts, ledger, 0).balance).toBe(-500003);
  const driver = { ...contacts[0], roles: ["Band", "Van", "Engineer"] };
  const changed = calculateFinance(show, [driver, ...contacts.slice(1)], ledger);
  expect(changed.rows.filter(row => row.category === "van").map(row => row.name)).toEqual([driver.name]);
  expect(changed.rows.find(row => row.role === "Engineer")?.cents).toBe(0);
});

test("saves one show's ledger and restores the shared fee and legacy expense", async ({ page }) => {
  await page.goto("/admin/shows/s-cat");
  const overview = page.getByRole("region", { name: "สรุปบัญชีโชว์" });
  await expect(overview).toContainText("Income฿80,000");
  await expect(overview).toContainText("Expense-฿20,500");
  const date = page.locator(".show-title-line time:visible");
  const dateBox = (await date.boundingBox())!;
  const overviewBox = (await overview.boundingBox())!;
  expect(overviewBox.x).toBeGreaterThan(dateBox.x + dateBox.width);
  expect(overviewBox.y).toBeCloseTo(dateBox.y);
  expect(overviewBox.height).toBeCloseTo(dateBox.height);
  await page.getByRole("link", { name: "แก้ไขบัญชีโชว์" }).click();
  const paymentStatus = page.getByRole("combobox", { name: "สถานะการชำระเงิน" });
  const statusValue = page.locator(".finance-payment-value:visible");
  await expect(paymentStatus).toHaveCSS("font-size", "11px");
  const incomeValue = page.locator(".finance-summary:visible dd").first();
  const incomeStyle = await incomeValue.evaluate(value => {
    const { fontSize, fontWeight } = getComputedStyle(value);
    return { fontSize, fontWeight };
  });
  await expect(statusValue).toHaveCSS("font-size", incomeStyle.fontSize);
  await expect(statusValue).toHaveCSS("font-weight", incomeStyle.fontWeight);
  await expect(page.getByRole("spinbutton", { name: "ค่าเดินทางที่ได้รับ" })).toHaveAttribute("placeholder", "0");
  for (const [status, color] of [
    ["ยังไม่มัดจำ", "rgb(252, 165, 165)"],
    ["ทำจ่ายแล้ว", "rgb(142, 203, 255)"],
    ["ชำระครบ 100%", "rgb(215, 245, 140)"],
    ["มัดจำ 50%", "rgb(253, 186, 116)"],
  ]) {
    await paymentStatus.selectOption(status);
    await expect(statusValue).toHaveText(status);
    await expect(statusValue).toHaveCSS("color", color);
  }
  await page.getByRole("spinbutton", { name: "ค่าตัว", exact: true }).fill("50000");
  await page.getByRole("spinbutton", { name: "ค่าเดินทางที่ได้รับ" }).fill("5000");
  await page.getByRole("spinbutton", { name: "จำนวนเงิน", exact: true }).fill("10000");
  const sections = page.locator(".finance-sections:visible");
  await expect(sections.getByRole("table")).toHaveCount(6);
  const other = sections.getByRole("table", { name: "ค่าใช้จ่ายอื่น ๆ" });
  await expect(other.getByRole("row", { name: /รวมหมวดนี้/ })).toContainText("฿10,000");
  const income = sections.getByRole("table", { name: "รายรับ", exact: true });
  const deduction = sections.getByRole("table", { name: "หักเข้าวง", exact: true });
  await expect(income).toBeVisible();
  const incomeDesktop = (await income.boundingBox())!;
  const deductionDesktop = (await deduction.boundingBox())!;
  expect(deductionDesktop.x).toBeGreaterThan(incomeDesktop.x + incomeDesktop.width);
  expect(deductionDesktop.y).toBeCloseTo(incomeDesktop.y);
  await expect(page.locator(".finance-summary:visible")).toContainText("รายจ่ายก่อนแบ่งศิลปิน฿15,000");
  await expect(page.locator(".finance-summary:visible")).toContainText("ยอดคงเหลือสำหรับศิลปิน฿40,000");
  await expect(page.locator(".finance-artist:visible")).toHaveCount(4);
  await expect(page.locator(".finance-artist:visible strong").first()).toHaveText("฿10,000");
  await page.getByRole("button", { name: "บันทึกบัญชี" }).click();
  await expect(page.getByText("บันทึกบัญชีแล้ว")).toBeVisible();
  await page.reload();
  await expect(paymentStatus).toHaveValue("มัดจำ 50%");
  await expect(page.getByLabel("ชื่อรายการ")).toHaveValue("ค่าใช้จ่ายเดิม");
  await expect(page.getByRole("spinbutton", { name: "จำนวนเงิน", exact: true })).toHaveValue("10000");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(income).toBeVisible();
  const incomeMobile = (await income.boundingBox())!;
  const deductionMobile = (await deduction.boundingBox())!;
  expect(incomeMobile.x + incomeMobile.width).toBeLessThanOrEqual(390);
  expect(deductionMobile.x).toBeCloseTo(incomeMobile.x);
  expect(deductionMobile.y).toBeGreaterThan(incomeMobile.y + incomeMobile.height);
  await page.getByRole("link", { name: /กลับไปที่โชว์/ }).click();
  await expect(overview).toContainText("Income฿50,000");
  await expect(overview).toContainText("Expense-฿15,000");
  await expect(overview).toContainText("สถานะการชำระเงินมัดจำ 50%");
  await expect(overview.getByText("มัดจำ 50%", { exact: true })).toHaveCSS("color", "rgb(253, 186, 116)");
  await page.getByRole("button", { name: "Edit show", exact: true }).click();
  await expect(page.getByLabel("Performance fee (THB)")).toHaveValue("50000");
  await expect(page.locator("output:visible")).toHaveText("฿15,000");
});

test("automatically lists assigned Van contacts and retains individual amounts after reopening", async ({ page }) => {
  await page.addInitScript(({ contacts, shows }) => {
    if (localStorage.getItem("yew-os-demo-v1")) return;
    localStorage.setItem("yew-os-demo-v1", JSON.stringify({ contacts, shows }));
  }, {
    contacts: seedState.contacts.map((contact, index) => index === 0
      ? { ...contact, roles: [...contact.roles, "Van"] }
      : contact),
    shows: seedState.shows,
  });
  await page.goto("/admin/shows/s-cat");
  await page.getByRole("link", { name: "แก้ไขบัญชีโชว์" }).click();
  const driver = page.getByRole("spinbutton", { name: "จำนวนเงิน · Dan N. · Van" });
  const crew = page.getByRole("spinbutton", { name: "จำนวนเงิน · Dan N. · Admin" });
  await expect(driver).toBeVisible();
  const driverRow = page.getByRole("row").filter({ has: driver });
  const position = driverRow.getByText("Van", { exact: true });
  const name = driverRow.getByText("Dan N.", { exact: true });
  await expect(position).toHaveCSS("font-size", "13px");
  await expect(position).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(name).toHaveCSS("font-size", "11px");
  expect((await position.boundingBox())!.x).toBeLessThan((await name.boundingBox())!.x);
  await expect(page.getByRole("combobox", { name: "คนขับรถ" })).toHaveCount(0);
  await driver.fill("850.25");
  await crew.fill("1234.50");
  await page.getByRole("button", { name: "เพิ่มทีมงานเอง" }).click();
  await page.getByRole("textbox", { name: "ชื่อทีมงาน" }).fill("Guest");
  await page.getByRole("textbox", { name: "ตำแหน่ง" }).fill("Stagehand");
  const custom = page.getByRole("table", { name: "ค่าใช้จ่ายทีมงาน" }).getByRole("spinbutton", { name: "จำนวนเงิน", exact: true });
  await custom.fill("450");
  await page.getByRole("button", { name: "บันทึกบัญชี" }).click();
  await expect(page.getByText("บันทึกบัญชีแล้ว")).toBeVisible();
  await page.getByRole("link", { name: "กลับไปที่โชว์" }).click();
  await page.getByRole("link", { name: "แก้ไขบัญชีโชว์" }).click();
  await expect(page).toHaveURL(/\/admin\/shows\/s-cat\/finance$/);
  await expect(driver).toHaveValue("850.25");
  await page.reload();
  await expect(driver).toHaveValue("850.25");
  await expect(crew).toHaveValue("1234.5");
  await expect(custom).toHaveValue("450");
});


test("retries a disconnected ledger write once and preserves database validation errors", async () => {
  let attempts = 0;
  const saved = { expenses: 20500 };
  const reset = new TypeError("fetch failed", { cause: { code: "ECONNRESET" } });
  await expect(saveShowLedger(async () => {
    attempts += 1;
    if (attempts === 1) throw reset;
    return saved;
  })).resolves.toEqual(saved);
  expect(attempts).toBe(2);

  attempts = 0;
  await expect(saveShowLedger(async () => {
    attempts += 1;
    throw reset;
  })).rejects.toBe(reset);
  expect(attempts).toBe(2);

  attempts = 0;
  const rejected = { code: "23514" };
  await expect(saveShowLedger(async () => {
    attempts += 1;
    throw rejected;
  })).rejects.toBe(rejected);
  expect(attempts).toBe(1);
});
