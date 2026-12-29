import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(async () => {
    localStorage.clear();
    await new Promise<void>((resolve) => {
      const request = indexedDB.deleteDatabase("yew-os-show-photos-v1");
      request.onsuccess = () => resolve();
      request.onerror = () => resolve();
      request.onblocked = () => resolve();
    });
  });
});

test("shows a mobile Maps name and lets optional names override it", async ({ page }) => {
  const shortLink = "https://maps.app.goo.gl/example123";
  await page.route("**/api/map-location?*", async (route) => {
    expect(new URL(route.request().url()).searchParams.get("url")).toBe(shortLink);
    await route.fulfill({ json: { name: "Thunder Dome Official", source: "google-places" } });
  });
  await page.goto("/admin/shows/s-cat");
  await page.getByRole("button", { name: "Edit show", exact: true }).click();
  await page.getByLabel("Venue name").fill("");
  await page.getByLabel("Venue location Map URL").fill(`${shortLink}?g_st=ac`);
  await page.getByLabel("Hotel location Map URL").fill("https://maps.google.com/?q=Original+Hotel");
  await page.getByRole("button", { name: "Save show" }).click();
  await expect(page.getByRole("link", { name: /Thunder Dome Official/ })).toHaveAttribute("href", `${shortLink}?g_st=ac`);
  await expect(page.getByText("Google Maps", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit show", exact: true }).click();
  await page.getByLabel("Venue name (optional)").fill("Main stage");
  await page.getByLabel("Hotel name (optional)").fill("Crew hotel");
  await page.getByRole("button", { name: "Save show" }).click();
  await page.reload();
  await expect(page.getByRole("link", { name: "Main stage" })).toHaveAttribute("href", `${shortLink}?g_st=ac`);
  await expect(page.getByRole("link", { name: "Crew hotel" })).toBeVisible();
  await expect(page.getByText("Google Maps", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Edit show", exact: true }).click();
  await page.getByLabel("Venue name (optional)").clear();
  await page.getByRole("button", { name: "Save show" }).click();
  await expect(page.getByRole("link", { name: /Thunder Dome Official/ })).toBeVisible();
});

test("rejects non Google Maps URLs in the location resolver", async ({ request }) => {
  const response = await request.get("/api/map-location", { params: { url: "https://example.com/private" } });
  expect(response.status()).toBe(400);
  expect(await response.json()).toEqual({ name: null });
});

test("connects the admin and store demo from the landing page", async ({ page }) => {
  await expect(page.getByRole("link", { name: /Open YEW Admin/ })).toBeVisible();
  await page.getByRole("link", { name: /Open YEW Admin/ }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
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

test("deletes project, show and task while keeping linked tasks until explicitly deleted", async ({ page }) => {
  await page.goto("/admin/projects/p-live");
  const projectDelete = page.getByRole("button", { name: "Delete project" });
  await expect(projectDelete).toBeVisible();
  const projectTitle = await page.getByRole("main").getByRole("heading", { level: 1 }).innerText();
  page.once("dialog", (dialog) => dialog.dismiss());
  await projectDelete.click();
  await expect(projectDelete).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await projectDelete.click();
  await expect(page).toHaveURL(/\/admin\/projects$/);
  await expect(page.getByRole("link", { name: projectTitle, exact: true })).toHaveCount(0);

  await page.goto("/admin/tasks/t-stage");
  await expect(page.getByRole("heading", { name: "Send stage plot to organizer" })).toBeVisible();
  await expect(page.getByText("No project · Assigned to Dan")).toBeVisible();
  await page.getByRole("link", { name: "Open show" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete show" }).click();
  await expect(page).toHaveURL(/\/admin\/shows$/);
  await page.reload();
  await expect(page.getByRole("link", { name: "Cat Expo Thailand" })).toHaveCount(0);

  await page.goto("/admin/tasks/t-stage");
  await expect(page.getByRole("heading", { name: "Send stage plot to organizer" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open show" })).toHaveCount(0);
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete task" }).click();
  await expect(page).toHaveURL(/\/admin\/tasks$/);
  await page.reload();
  await expect(page.getByRole("link", { name: "Send stage plot to organizer" })).toHaveCount(0);
});

test("quick add task opens a working form and saves the task", async ({ page }) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "Quick add task" }).click();
  await expect(page.getByRole("dialog", { name: "New task" })).toBeVisible();
  await page.getByLabel("Task name").fill("Check stage lighting");
  await page.getByLabel("Due date").fill("2027-01-08");
  await page.getByLabel("Project", { exact: true }).selectOption("p-live");
  await page.getByRole("button", { name: "Create task" }).click();
  await expect(page.getByRole("status")).toHaveText("Task added to this demo.");
  await page.goto("/admin/tasks");
  await expect(page.getByText("Check stage lighting")).toBeVisible();
});

test("supports task board and status changes", async ({ page }) => {
  await page.goto("/admin/tasks");
  await page.getByRole("button", { name: "Board" }).click();
  await expect(page.getByRole("button", { name: "Board" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Review mix notes — track 04")).toBeVisible();
  await page.getByRole("button", { name: "List" }).click();
  await page.getByLabel("Status for Approve final artwork").selectOption("Done");
  await page.reload();
  await expect(page.getByLabel("Status for Approve final artwork")).toHaveValue("Done");
});

test("creates a show with structured details, filters by month, then edits it", async ({ page }) => {
  await page.goto("/admin/shows");
  await page.getByRole("button", { name: "New show" }).click();
  await expect(page.getByRole("dialog", { name: "New show" })).toBeVisible();
  await page.getByLabel("Show name").fill("Riverfront Session");
  await page.getByLabel("Date", { exact: true }).fill("2027-01-22");
  await page.getByRole("combobox", { name: "City", exact: true }).selectOption("Chiang Mai");
  await page.getByLabel("Venue location Map URL").fill("https://maps.google.com/?q=Riverfront+Hall");
  await page.getByRole("combobox", { name: "Show type", exact: true }).selectOption("Festival");
  await page.getByRole("combobox", { name: "Show duration", exact: true }).selectOption("45");
  const showStart = page.getByLabel("Show time start", { exact: true });
  await showStart.pressSequentially("21");
  await expect(showStart).toHaveValue("21:");
  await showStart.pressSequentially("159");
  await expect(showStart).toHaveValue("21:15");
  const showEnd = page.getByLabel("Show time end", { exact: true });
  await page.getByRole("button", { name: "Create show" }).click();
  await expect(showEnd).toBeFocused();
  await showEnd.pressSequentially("2200");
  await page.getByLabel("S/C start", { exact: true }).pressSequentially("1830");
  await page.getByLabel("S/C end", { exact: true }).pressSequentially("1900");
  await page.getByLabel("Hotel location Map URL").fill("https://maps.google.com/?q=Riverfront+Hotel");
  await page.getByLabel("Notes").fill("Outdoor set · bring the acoustic setup");
  await page.getByLabel("Performance fee (THB)").fill("52000");
  await page.getByRole("button", { name: "Create show" }).click();
  await expect(page.getByText("Riverfront Session")).toBeVisible();
  await expect(page.getByText("21:15-22:00 ICT", { exact: true })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "Riverfront Session" }).getByRole("link", { name: /Riverfront Hall/ })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "Riverfront Session" })).toContainText(/52,000/);

  await page.getByLabel("Filter show month").selectOption("2027-01");
  await expect(page.getByText("Bud Live House")).toBeVisible();
  await expect(page.getByText("Riverfront Session")).toBeVisible();
  await expect(page.getByText("Cat Expo Thailand")).toHaveCount(0);
  await expect(page.locator(".show-list-title")).toHaveText(["Bud Live House", "Riverfront Session"]);
  await expect(page.getByRole("row").filter({ hasText: "Riverfront Session" }).locator(".show-type-and-duration")).toContainText("Festival45min");
  const showRow = page.getByRole("row").filter({ hasText: "Riverfront Session" });
  const venue = showRow.locator(".show-list-venue");
  const fee = showRow.locator(".show-list-fee");
  await expect(page.getByRole("columnheader")).toHaveText(["Date", "Show", "City", "Location", "Fee"]);
  const desktopVenue = (await venue.boundingBox())!;
  const city = showRow.locator(".show-list-city");
  const desktopCity = (await city.boundingBox())!;
  const desktopFee = (await fee.boundingBox())!;
  expect(desktopCity.x).toBeLessThan(desktopVenue.x);
  expect(desktopVenue.x).toBeLessThan(desktopFee.x);

  for (const viewport of [{ width: 390, height: 844 }, { width: 1024, height: 1366 }]) {
    await page.setViewportSize(viewport);
    const titleBox = (await showRow.locator(".show-list-title").boundingBox())!;
    const venueBox = (await venue.boundingBox())!;
    const feeBox = (await fee.boundingBox())!;
    expect(venueBox.y).toBe(titleBox.y);
    expect(venueBox.x).toBeGreaterThan(titleBox.x);
    expect(feeBox.x).toBe(venueBox.x);
    expect(feeBox.y).toBeGreaterThanOrEqual(venueBox.y + venueBox.height);
  }
  await page.setViewportSize({ width: 1280, height: 720 });

  await page.getByRole("link", { name: "Riverfront Session" }).click();
  await expect(page.getByText("Outdoor set · bring the acoustic setup").first()).toBeVisible();
  await page.getByRole("button", { name: "Edit show", exact: true }).click();
  await page.getByLabel("Show time start", { exact: true }).fill("2145");
  await expect(page.getByLabel("Show time end", { exact: true })).toHaveValue("22:00");
  await page.getByLabel("Hotel location Map URL").fill("https://maps.google.com/?q=Hotel+Updated");
  await page.getByRole("button", { name: "Save show" }).click();
  await expect(page.getByRole("main").getByText("21:45–22:00", { exact: true })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Hotel Updated" })).toBeVisible();
  const noteSurface = page.getByRole("button", { name: "Edit show notes" });
  await noteSurface.click();
  await expect(page.getByRole("textbox", { name: "Show notes" })).toHaveCount(0);
  await noteSurface.dblclick({ position: { x: 10, y: 45 } });
  await expect(page.getByRole("textbox", { name: "Show notes" })).toBeFocused();
  await page.getByRole("textbox", { name: "Show notes" }).fill("Updated stage plan and acoustic setup");
  await page.getByRole("button", { name: "Save notes" }).click();
  await expect(page.getByRole("main").getByText("Updated stage plan and acoustic setup", { exact: true })).toBeVisible();
  await expect(page.getByRole("main").getByText("18:30–19:00", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Updated stage plan and acoustic setup").first()).toBeVisible();
});

test("orders older and upcoming shows by one ascending date sequence", async ({ page }) => {
  await page.goto("/admin/shows");
  await expect(page.locator("main")).toHaveAttribute("data-demo-ready", "true");
  await page.evaluate(() => {
    const key = "yew-os-demo-v1";
    const value = JSON.parse(localStorage.getItem(key)!);
    value.shows[0].date = "2030-01-01";
    value.shows[1].date = "2020-01-02";
    value.shows[2].date = "2020-01-01";
    localStorage.setItem(key, JSON.stringify(value));
  });
  await page.reload();
  const dates = page.locator(".show-list-date time");
  await expect(dates).toHaveCount(3);
  expect(await dates.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("datetime"))))
    .toEqual(["2020-01-01", "2020-01-02", "2030-01-01"]);
});

test("customizes show table fields across viewports and reloads", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/admin/shows");
  const columns = page.getByText("Columns", { exact: true });
  await columns.click();
  const choices = page.getByRole("group", { name: "Show table fields" });
  for (const field of ["Location", "City", "Fee", "Status", "Show type", "Show duration", "Show time", "S/C"]) {
    await choices.getByRole("checkbox", { name: field, exact: true }).uncheck();
  }
  const row = page.getByRole("row").filter({ hasText: "Cat Expo Thailand" });
  await expect(row.getByRole("cell")).toHaveCount(2);
  await expect(row.locator(".show-list-badges, .show-list-time")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(columns).toBeFocused();
  await expect(choices).toBeHidden();
  expect(await page.locator("html").evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(320);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.reload();
  await expect(page.getByRole("columnheader")).toHaveText(["Date", "Show"]);
  await columns.click();
  await choices.getByRole("checkbox", { name: "City", exact: true }).check();
  await expect(page.getByRole("columnheader")).toHaveText(["Date", "Show", "City"]);
  await expect(row.locator(".show-list-city")).toHaveText("Nonthaburi");
  await choices.getByRole("button", { name: "Reset columns" }).click();
  await expect(page.getByRole("columnheader")).toHaveText(["Date", "Show", "City", "Location", "Fee"]);
  await expect(row.locator(".show-list-time").first()).toBeVisible();
  await expect(row.locator(".show-list-time").first()).toHaveCSS("font-size", "11px");
  await expect(row.locator(".show-list-date .admin-date")).toHaveCSS("border-inline-start-width", "3px");
  await expect(row.locator(".show-list-soundcheck")).toHaveText("S/C 16:30 ICT");
  await choices.getByRole("checkbox", { name: "S/C", exact: true }).uncheck();
  await expect(row.locator(".show-list-soundcheck")).toHaveCount(0);
});

test("organizes Resources and manages tagged contacts for a show team", async ({ page }) => {
  await page.goto("/admin/resources/year-plan");
  await expect(page.getByRole("heading", { name: "Year Plan" })).toBeVisible();
  await page.getByRole("button", { name: "Add link" }).click();
  await page.getByLabel("Name").fill("Tour calendar");
  await page.getByLabel("URL").fill("https://example.org/tour");
  await page.getByLabel("Notes").fill("Updated tour plan");
  await page.getByRole("button", { name: "Save link" }).click();
  await expect(page.getByText("https://example.org/tour")).toBeVisible();
  await page.getByRole("navigation", { name: "Resources navigation" }).getByRole("link", { name: "Technical Rider" }).click();
  await expect(page.getByText("YEW Technical Rider").first()).toBeVisible();

  await page.goto("/admin/contacts");
  await page.getByRole("button", { name: "New contact" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Mina Tour");
  await page.getByLabel("Phone").fill("0891234567");
  await page.getByRole("checkbox", { name: "Tour manager" }).check();
  await page.getByRole("checkbox", { name: "Guitar tech" }).check();
  await page.getByLabel("Account name").fill("Mina Tour");
  await page.getByLabel("Account number").fill("1234567890");
  await page.getByRole("button", { name: "Save contact" }).click();
  await expect(page.getByText("Guitar tech")).toBeVisible();
  await expect(page.getByText("123-4-56789-0")).toBeVisible();
  await expect(page.getByText("089-123-4567")).toBeVisible();

  await page.goto("/admin/shows/s-cat");
  await page.getByRole("button", { name: "Edit team" }).click();
  const tourManagers = page.getByRole("group", { name: "Tour manager", exact: true });
  await expect(tourManagers.locator("legend")).toHaveCSS("background-color", /rgb/);
  await tourManagers.getByRole("checkbox", { name: "Mina Tour" }).check();
  await page.getByRole("button", { name: "Save team" }).click();
  await expect(page.getByText("Mina Tour").first()).toBeVisible();
  await expect(page.getByRole("group", { name: "Tour manager", exact: true })).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
});

test("sorts contacts by position and removes confirmed deletions from show teams", async ({ page }) => {
  await page.goto("/admin/contacts");
  for (const [name, role] of [["Ada Manager", "Manager"], ["Ari Crew", ""]]) {
    await page.getByRole("button", { name: "New contact" }).click();
    await page.getByLabel("Name", { exact: true }).fill(name);
    await page.getByLabel("Phone").fill("0812345678");
    if (role) await page.getByRole("checkbox", { name: role, exact: true }).check();
    await page.getByRole("button", { name: "Save contact" }).click();
  }
  await expect(page.locator("tbody td:first-child")).toHaveText(["Dan N.", "Pee", "Thiw", "Tsup", "Ada Manager", "Ari Crew"]);
  const remove = page.getByRole("button", { name: "Delete Dan N." });
  page.once("dialog", (dialog) => dialog.dismiss());
  await remove.click();
  await expect(remove).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await remove.click();
  await expect(remove).toHaveCount(0);
  await page.reload();
  await expect(page.locator("tbody td:first-child")).toHaveText(["Pee", "Thiw", "Tsup", "Ada Manager", "Ari Crew"]);
  await page.goto("/admin/shows/s-cat");
  const team = page.locator(".show-team");
  await expect(team).toContainText("Pee");
  await expect(team).not.toContainText("Dan N.");
  await page.goto("/admin/settings");
  const defaults = page.locator("summary").filter({ has: page.getByRole("heading", { name: "Default show team" }) });
  await defaults.click();
  await expect(page.getByRole("checkbox", { name: /Dan N\./ })).toHaveCount(0);
});

test("customizes city, position, and bank options in Settings", async ({ page }) => {
  await page.goto("/admin/settings");
  await page.locator("summary").filter({ has: page.getByRole("heading", { name: "Cities", exact: true }) }).click();
  await page.getByLabel("Add City").fill("Custom City");
  await page.locator(".settings-options-grid").getByRole("button", { name: "Add", exact: true }).first().click();
  await page.locator("summary").filter({ has: page.getByRole("heading", { name: "Positions", exact: true }) }).click();
  await page.getByLabel("Add Position").fill("Stage Manager");
  await page.getByRole("button", { name: "Choose color for new position", exact: true }).click();
  const colors = page.getByRole("dialog", { name: /Choose color/ });
  await expect(colors.locator(".option-palette-choice")).toHaveCount(12);
  await colors.getByRole("button", { name: "Teal", exact: true }).click();
  await page.locator(".settings-options-grid").getByRole("button", { name: "Add", exact: true }).nth(1).click();
  await page.locator("summary").filter({ has: page.getByRole("heading", { name: "Banks", exact: true }) }).click();
  await page.getByLabel("Add Bank").fill("YB");
  await page.locator(".settings-options-grid").getByRole("button", { name: "Add", exact: true }).nth(2).click();
  async function rename(label: string, name: string, numeric = false) {
    await page.getByRole("button", { name: `Edit ${label}`, exact: true }).click();
    const input = page.getByRole(numeric ? "spinbutton" : "textbox", { name: `Edit ${label}`, exact: true });
    await input.fill(name);
    await input.press("Enter");
  }

  await rename("Custom City", "River City");
  await rename("Nonthaburi", "Nonthaburi City");
  await rename("Stage Manager", "Stage Lead");
  await rename("Band member", "Performer");
  await rename("BBL", "Bangkok Bank");
  await page.locator("summary").filter({ has: page.getByRole("heading", { name: "Show types", exact: true }) }).click();
  await rename("show type Festival", "Music Festival");
  await page.locator("summary").filter({ has: page.getByRole("heading", { name: "Show durations", exact: true }) }).click();
  await rename("show duration 45 minutes", "47", true);
  await page.reload();
  await page.goto("/admin/shows");
  await page.getByRole("button", { name: "New show" }).click();
  await expect(page.getByRole("combobox", { name: "City", exact: true })).toContainText("River City");
  await expect(page.getByRole("combobox", { name: "Show type", exact: true })).toContainText("Music Festival");
  await expect(page.getByRole("combobox", { name: "Show duration", exact: true })).toContainText("47min");
  await expect(page.getByRole("combobox", { name: "Show duration", exact: true })).not.toContainText("45min");
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.goto("/admin/shows/s-cat");
  await expect(page.getByText("Music Festival", { exact: true })).toBeVisible();
  await expect(page.getByText("Performer", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit show", exact: true }).click();
  await expect(page.getByRole("combobox", { name: "City", exact: true })).toHaveValue("Nonthaburi City");
  await expect(page.getByLabel("Show time start")).toHaveValue("19:30");
  await expect(page.getByLabel("Show time end")).toHaveValue("");
  await page.getByRole("button", { name: "Save show" }).click();
  await expect(page.getByRole("dialog", { name: "Edit show" })).toHaveCount(0);
  await page.goto("/admin/contacts");
  await expect(page.getByText(/Bangkok Bank · Dan N\./)).toBeVisible();
  await page.getByRole("button", { name: "New contact" }).click();
  await expect(page.getByRole("checkbox", { name: "Stage Lead" })).toBeVisible();
  await expect(page.getByText("Stage Lead", { exact: true })).toHaveCSS("background-color", "rgb(39, 104, 93)");
  await expect(page.getByLabel("Bank")).toContainText("YB");
});

test("migrates legacy Pending show status and description into the new fields", async ({ page }) => {
  await page.goto("/admin/shows");
  await page.evaluate(() => {
    const key = "yew-os-demo-v1";
    const data = JSON.parse(localStorage.getItem(key) ?? "{}");
    const show = data.shows.find((item: { id: string }) => item.id === "s-bud");
    show.status = "Pending";
    show.description = "Legacy show briefing";
    delete show.notes;
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload();
  await page.getByRole("link", { name: "Bud Live House" }).click();
  await expect(page.getByLabel("Show status", { exact: true })).toHaveValue("To Be Confirmed");
  await expect(page.getByText("Legacy show briefing").first()).toBeVisible();
});

test("persists up to 10 show images and rejects extra or unsupported files", async ({ page }) => {
  await page.goto("/admin/shows/s-cat");
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/pZ8AAAAASUVORK5CYII=", "base64");
  const files = Array.from({ length: 10 }, (_, index) => ({ name: `show-${index + 1}.png`, mimeType: "image/png", buffer: png }));
  await page.getByLabel("Add show images").setInputFiles(files);
  await expect(page.getByText("10 of 10")).toBeVisible();
  await expect(page.getByRole("img", { name: "show-1.png" })).toHaveCSS("object-fit", "cover");
  await page.getByRole("button", { name: "Preview show-2.png" }).click();
  await page.getByRole("button", { name: "Open show-2.png" }).click();
  const viewer = page.getByRole("dialog", { name: "show-2.png" });
  await expect(viewer.getByRole("img")).toHaveCSS("object-fit", "contain");
  const downloadPromise = page.waitForEvent("download");
  await viewer.getByRole("link", { name: "Save image" }).click();
  expect((await downloadPromise).suggestedFilename()).toBe("show-2.png");
  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();
  await page.reload();
  await expect(page.getByText("10 of 10")).toBeVisible();
  await expect(page.getByLabel("Add show images")).toBeDisabled();
  await page.getByRole("button", { name: "Remove show-1.png" }).click();
  await expect(page.getByText("9 of 10")).toBeVisible();
  await page.getByLabel("Add show images").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not an image") });
  await expect(page.locator(".notice-error")).toContainText("Use a JPG, PNG, or WebP");
  await page.getByLabel("Add show images").setInputFiles({ name: "too-large.png", mimeType: "image/png", buffer: Buffer.alloc(10 * 1024 * 1024 + 1) });
  await expect(page.locator(".notice-error")).toContainText("smaller than 10 MB");
});

test("shows only tasks related to the selected show", async ({ page }) => {
  await page.goto("/admin/shows/s-cat");
  await expect(page.getByRole("heading", { name: "Related tasks" })).toHaveCount(0);
  await page.goto("/admin/tasks?show=s-cat");
  await expect(page).toHaveURL(/\/admin\/tasks\?show=s-cat/);
  await expect(page.getByRole("link", { name: "Send stage plot to organizer" })).toBeVisible();
  await expect(page.getByText("Review mix notes — track 04")).toHaveCount(0);
  await page.getByRole("link", { name: "Clear filter" }).click();
  await expect(page.getByText("Review mix notes — track 04").first()).toBeVisible();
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

test("floats the five mobile Admin controls and keeps secondary navigation under More", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin");
  const navigation = page.getByRole("navigation", { name: "Mobile navigation" });
  const more = navigation.getByRole("button", { name: "More" });
  const shows = navigation.getByRole("link", { name: "Shows & Events" });
  const desktop = page.getByRole("navigation", { name: "Admin navigation" });

  await expect(navigation).toBeVisible();
  await expect(desktop).toBeHidden();
  await expect(navigation.getByRole("link")).toHaveCount(4);
  await expect(navigation.getByRole("button")).toHaveCount(1);
  await expect(navigation.locator(".admin-dock-track")).toHaveText("");
  await expect(navigation.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
  const originalDock = await navigation.elementHandle();

  await more.click();
  await expect(more).toHaveAttribute("aria-expanded", "true");
  await expect(navigation.getByRole("group", { name: "Store" }).getByRole("link")).toHaveCount(4);
  const resources = navigation.getByRole("group", { name: "Resources" });
  await expect(resources.getByRole("link")).toHaveCount(4);
  await resources.getByRole("link", { name: "Contact Database" }).focus();
  await page.keyboard.press("Escape");
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await expect(more).toBeFocused();
  await expect(resources).toBeHidden();

  await more.click();
  await page.getByRole("link", { name: "YEW OS" }).last().click();
  await expect(more).toHaveAttribute("aria-expanded", "false");

  await shows.click();
  await expect(page).toHaveURL(/\/admin\/shows$/);
  await expect(shows).toHaveAttribute("aria-current", "page");
  expect(await navigation.evaluate((element, original) => element === original, originalDock)).toBe(true);

  await page.goto("/admin/shows/s-cat/finance");
  await expect(shows).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "บัญชีโชว์" })).toBeVisible();
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const tabs = [...await navigation.getByRole("link").all(), more];
    for (const tab of tabs) {
      const box = (await tab.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const lastRow = page.getByRole("table", { name: "ส่วนแบ่งศิลปิน" }).getByRole("row").last();
    const rowBox = (await lastRow.boundingBox())!;
    expect(rowBox.y + rowBox.height).toBeLessThan((await navigation.boundingBox())!.y);
  }

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(navigation.locator(".admin-dock-highlight")).toHaveCSS("transition-duration", "0s");
  await more.click();
  await navigation.getByRole("link", { name: "Settings" }).click();
  await expect(page).toHaveURL(/\/admin\/settings$/);
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await expect(more).toHaveAttribute("data-active", "true");

  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(navigation).toBeHidden();
  await expect(desktop).toBeVisible();
});

test("groups Merch, Orders, and Inventory in the Store sidebar section", async ({ page }) => {
  await page.goto("/admin");
  const storeNav = page.getByRole("navigation", { name: "Store navigation" });
  await expect(storeNav.getByRole("link", { name: "Store preview" })).toBeVisible();
  await expect(storeNav.getByRole("link", { name: "Merch" })).toBeVisible();
  await expect(storeNav.getByRole("link", { name: "Orders" })).toBeVisible();
  await expect(storeNav.getByRole("link", { name: "Inventory" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Admin navigation" }).getByRole("link", { name: "Merch" })).toHaveCount(0);
});

test("uses a dark background throughout Admin and Store", async ({ page }) => {
  await page.goto("/admin");
  await expect.poll(() => page.locator("body").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(11, 11, 12)");
  await page.goto("/store");
  await expect.poll(() => page.locator("body").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(11, 11, 12)");
});

test("uses configured types, default crew, and song durations when planning a show", async ({ page }) => {
  await page.goto("/admin/settings");
  await expect(page.locator("main")).toHaveAttribute("data-demo-ready", "true");
  const types = page.locator("section").filter({ has: page.getByRole("heading", { name: "Show types" }) });
  await types.locator("summary").click();
  await expect(types.locator(".show-type-label .option-color-dot")).toHaveCount(6);
  await types.getByRole("button", { name: "Choose color for show type Festival", exact: true }).click();
  await page.getByRole("dialog", { name: /Choose color/ }).getByRole("button", { name: "Plum", exact: true }).click();
  await expect(types.locator(".show-type-label").filter({ hasText: /^Festival$/ }).locator(".option-color-dot")).toHaveCSS("background-color", "rgb(117, 74, 135)");
  await types.getByRole("button", { name: "Remove show type Bar" }).click();
  await types.getByLabel("New show type", { exact: true }).fill("Private party");
  await types.getByRole("button", { name: "Add", exact: true }).click();

  const team = page.locator("section").filter({ has: page.getByRole("heading", { name: "Default show team" }) });
  await team.locator("summary").click();
  await team.getByRole("checkbox", { name: /Dan N\./ }).uncheck();
  await team.getByRole("checkbox", { name: /Pee/ }).check();
  await team.getByRole("checkbox", { name: /Thiw/ }).check();
  await team.getByRole("button", { name: "Save default team" }).click();

  const durations = page.locator("section").filter({ has: page.getByRole("heading", { name: "Show durations" }) });
  await durations.locator("summary").click();
  await expect(durations.locator(".settings-option > span")).toHaveText(["30min", "40min", "45min", "50min", "55min", "60min"]);
  await expect(durations.getByRole("button", { name: /Choose color/ })).toHaveCount(0);
  await durations.getByLabel("New show duration in minutes").fill("8");
  await durations.getByRole("button", { name: "Add", exact: true }).click();
  await durations.getByRole("button", { name: "Remove show duration 30 minutes" }).click();

  for (const [name, minutes, seconds] of [["Song A", "03", "32"], ["Song B", "04", "00"]]) {
    await page.getByRole("button", { name: "New song" }).click();
    await expect(page.locator("#song-library").getByRole("button", { name: /Choose color/ })).toHaveCount(0);
    await page.getByLabel("Song name", { exact: true }).fill(name);
    const duration = page.getByLabel("Duration (mm:ss)", { exact: true });
    await duration.pressSequentially(minutes);
    await expect(duration).toHaveValue(`${minutes}:`);
    await duration.pressSequentially(`${seconds}9`);
    await expect(duration).toHaveValue(`${minutes}:${seconds}`);
    await page.getByRole("button", { name: "Save song", exact: true }).click();
  }

  await page.goto("/admin/shows");
  await page.getByRole("button", { name: "New show" }).click();
  await page.getByLabel("Show name").fill("Setlist preview");
  await page.getByLabel("Notes", { exact: true }).fill("Show notes typography sample.");
  await page.getByLabel("Date", { exact: true }).fill("2027-01-31");
  const typePicker = page.getByRole("combobox", { name: "Show type", exact: true });
  await expect(typePicker.getByRole("option", { name: "Bar", exact: true })).toHaveCount(0);
  await typePicker.selectOption("Private party");
  await page.getByRole("combobox", { name: "Show duration", exact: true }).selectOption("8");
  await page.getByRole("button", { name: "Create show" }).click();
  const showLink = page.getByRole("link", { name: "Setlist preview" });
  const showUrl = await showLink.getAttribute("href");
  await showLink.click();

  const main = page.getByRole("main");
  const band = main.locator(".show-team-group").filter({ hasText: "Band member" });
  await expect(band.getByRole("listitem")).toHaveText(["Pee", "Thiw"]);
  await expect(main.locator(".show-heading-actions .show-type-label")).toHaveText("Private party");
  await expect(main.locator(".show-title-duration .option-color-dot")).toHaveCount(0);
  const setlist = main.locator(".show-setlist");
  await expect(setlist).toContainText("Setlist preview · 8min");
  await expect(setlist.getByRole("button", { name: "Add song" })).toHaveCount(0);
  await setlist.getByRole("button", { name: "Edit", exact: true }).click();
  for (const song of ["Song A · 03:32", "Song B · 04:00"]) {
    await setlist.getByRole("button", { name: "Add song", exact: true }).click();
    await setlist.getByRole("combobox", { name: "Song", exact: true }).selectOption({ label: song });
  }
  await expect(setlist).toContainText("Total time 07:32");
  await expect(setlist.getByRole("listitem").first()).toHaveCSS("border-bottom-width", "0px");
  await expect(setlist).toContainText("00:28 under show duration");
  const grip = setlist.getByRole("button", { name: /Reorder track 2/ });
  await grip.scrollIntoViewIfNeeded();
  const handle = (await grip.boundingBox())!;
  const destination = (await setlist.getByRole("listitem").first().boundingBox())!;
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(destination.x + 20, destination.y + destination.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(setlist.getByRole("listitem").first()).toContainText("Song B");
  await setlist.getByRole("button", { name: "Add space", exact: true }).click();
  await setlist.getByRole("button", { name: "Reorder space", exact: true }).press("ArrowUp");
  await expect(setlist.getByRole("listitem")).toHaveText(["1.Song B04:00", "Space", "2.Song A03:32"]);
  await expect(setlist).toContainText("Total time 07:32");
  await expect(setlist.getByRole("button", { name: "Edit song 2" })).toHaveCount(0);
  await setlist.getByRole("button", { name: "Save", exact: true }).click();
  await expect(setlist.getByRole("button", { name: "Remove song 2" })).toHaveCount(0);
  await expect(setlist.getByRole("listitem").first()).toHaveCSS("border-bottom-width", "0px");
  await expect(setlist.getByRole("listitem").first()).toContainText("Song B");
  const note = main.locator(".show-description-text");
  const noteStyle = await note.evaluate((element) => {
    const style = getComputedStyle(element);
    return { size: style.fontSize, lineHeight: style.lineHeight };
  });
  const title = setlist.locator(".setlist-track-name").first();
  await expect(title).toHaveCSS("font-size", noteStyle.size);
  await expect(title).toHaveCSS("line-height", noteStyle.lineHeight);
  await expect(title).toHaveCSS("font-weight", "400");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await setlist.getByRole("button", { name: "Copy song list" }).click();
  await expect(main.getByRole("status")).toHaveText("Song list copied.");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("Setlist preview - 8min\n\n1. Song B\n\n2. Song A");

  await page.goto("/admin/settings");
  await page.getByRole("button", { name: "Edit Song B", exact: true }).click();
  await page.getByLabel("Song name", { exact: true }).fill("Song B revised");
  await page.getByLabel("Duration (mm:ss)", { exact: true }).fill("05:00");
  await page.getByRole("button", { name: "Save song", exact: true }).click();
  await page.goto(showUrl!);
  await expect(setlist).toContainText("Song B revised");
  await expect(setlist).toContainText("00:32 over show duration");
  await setlist.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(setlist.getByRole("button", { name: "Remove space" })).toBeVisible();
  await setlist.getByRole("button", { name: "Remove space" }).click();
  await setlist.getByRole("button", { name: "Remove song 2" }).click();
  await setlist.getByRole("button", { name: "Save", exact: true }).click();
  await page.reload();
  await expect(setlist).toContainText("03:00 under show duration");
  await expect(setlist.getByRole("listitem")).toHaveCount(1);
});


test("positions the show list beside the detail cards on desktop and stacks the page in portrait", async ({ page, browser }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/admin/shows/s-cat");
  const main = page.getByRole("main");
  const schedule = main.locator(".show-schedule");
  const locations = main.locator('[aria-label="Show locations"]');
  const songs = main.locator(".show-setlist");
  const status = main.getByRole("combobox", { name: "Show status" });
  const edit = main.getByRole("button", { name: "Edit show", exact: true });
  await status.selectOption("To Be Confirmed");
  expect(await status.boundingBox()).toMatchObject({
    height: (await edit.boundingBox())?.height,
  });
  const [scheduleBox, locationBox, songsBox, factsBox, team, images] = await Promise.all([
    schedule.boundingBox(), locations.boundingBox(), songs.boundingBox(), main.locator(".show-fact-pair").boundingBox(),
    main.locator(".show-team").boundingBox(), main.locator(".show-photos").boundingBox(),
  ]);
  expect(factsBox!.y).toBe(songsBox!.y);
  expect(scheduleBox!.y).toBe(locationBox!.y);
  expect(locationBox!.x + locationBox!.width).toBeLessThan(songsBox!.x);
  expect(images!.y).toBeGreaterThan(team!.y + team!.height);

  await expect(locations.locator("dd").last()).toHaveText("-");
  await expect(songs.locator(".card-meta").first()).toHaveText("Cat Expo Thailand · -");

  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await edit.click();
    const dialog = page.getByRole("dialog", { name: "Edit show" });
    const [name, showType, venueUrl, venueName, start, end] = await Promise.all([
      dialog.getByLabel("Show name").boundingBox(),
      dialog.getByLabel("Show type", { exact: true }).boundingBox(),
      dialog.getByLabel("Venue location Map URL").boundingBox(),
      dialog.getByLabel("Venue name (optional)").boundingBox(),
      dialog.getByLabel("Show time start").boundingBox(),
      dialog.getByLabel("Show time end").boundingBox(),
    ]);
    expect(showType!.height).toBe(name!.height);
    expect(venueUrl!.y).toBe(venueName!.y);
    expect(venueUrl!.x).toBeLessThan(venueName!.x);
    expect(start!.y).toBe(end!.y);
    expect(start!.x).toBeLessThan(end!.x);
    expect(await dialog.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(await dialog.evaluate((element) => element.clientWidth));
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  }

  for (const viewport of [{ width: 320, height: 740 }, { width: 1024, height: 1366 }]) {
    await page.setViewportSize(viewport);
    const facts = (await main.locator(".show-fact-pair").boundingBox())!;
    const list = (await songs.boundingBox())!;
    const timeCard = (await schedule.boundingBox())!;
    const locationCard = (await locations.boundingBox())!;
    expect(timeCard.y).toBe(locationCard.y);
    expect(timeCard.x + timeCard.width).toBeLessThanOrEqual(locationCard.x);
    expect(list.x).toBe(facts.x);
    expect(list.y).toBeGreaterThan(facts.y);
    expect(await page.locator("html").evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(viewport.width);
  }

  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  try {
    const mobile = await phone.newPage();
    await mobile.goto(page.url());
    await mobile.getByRole("button", { name: "Edit show notes" }).tap();
    await expect(mobile.getByRole("textbox", { name: "Show notes" })).toBeFocused();
  } finally {
    await phone.close();
  }
});
