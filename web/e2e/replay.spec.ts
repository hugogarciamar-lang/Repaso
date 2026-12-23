// The M1 check (go from step 1 to 318 with the keyboard, jump to any step) and
// the W1 check (the workspace at 1440 × 900, tried with the sample and the
// 12-step run that has no times, apps or elements).
import { expect, test, type Page } from "@playwright/test";

const details = (page: Page) => page.getByRole("complementary", { name: "Step details" });
const at = (page: Page, n: number) =>
  expect(details(page).locator(".panel-aside")).toHaveText(`Step ${n}`);
const box = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!;

test("goes from step 1 to 318 with the keyboard", async ({ page }) => {
  await page.goto("/runs/sample_run");
  await at(page, 1);
  for (let i = 0; i < 317; i++) await page.keyboard.press("ArrowRight");
  await at(page, 318);
  await page.keyboard.press("ArrowRight"); // stays on the last step
  await at(page, 318);
  await page.keyboard.press("Shift+ArrowLeft");
  await at(page, 308);
  await page.keyboard.press("ArrowLeft");
  await at(page, 307);
  await expect(page.locator(".step-row[aria-current=step]")).toContainText("307");
  await expect(page.locator(".frame[aria-current=step]")).toContainText("307");
  await expect(page.getByRole("slider", { name: "Steps" })).toHaveAttribute("aria-valuenow", "307");
});

test("jumps to any step", async ({ page }) => {
  await page.goto("/runs/sample_run");
  await at(page, 1);

  // By number, in find. Keys typed there don't move the player.
  await page.getByRole("button", { name: "Find a step" }).click();
  const find = page.getByRole("searchbox", { name: /Find a step/ });
  await find.fill("218");
  await find.press("ArrowRight");
  await at(page, 1);
  await find.press("Enter");
  await at(page, 218);
  await expect(page.getByRole("img", { name: "Screen before step 218" })).toBeVisible();

  // By clicking a row.
  await find.fill("");
  await page.locator(".step-row", { hasText: "Approve INV-2038" }).first().click();
  await at(page, 218);

  // By clicking a frame.
  await page.locator(".frame", { hasText: "217" }).click();
  await at(page, 217);

  // By clicking the timeline: its last bar is the last step.
  const track = page.getByRole("slider", { name: "Steps" });
  const t = (await track.boundingBox())!;
  await page.mouse.click(t.x + t.width - 1, t.y + t.height / 2);
  await at(page, 318);

  // By address, so a link or a reload lands on the same step.
  await page.goto("/runs/sample_run?step=62");
  await at(page, 62);
});

test("shows the screen after the action, and plays", async ({ page }) => {
  await page.goto("/runs/sample_run?step=218");
  await page.getByRole("button", { name: "After" }).click();
  await expect(page.getByRole("img", { name: "Screen after step 218" })).toBeVisible();
  await page.keyboard.press("Space");
  await at(page, 220);
  await page.keyboard.press("Space");
});

test("an unknown run says what to do", async ({ page }) => {
  await page.goto("/runs/nope");
  await expect(page.getByRole("alert")).toContainText("replay open");
});

test("lays the panels out as in the picture at 1440 × 900", async ({ page }) => {
  await page.goto("/runs/sample_run?step=218");
  await at(page, 218);
  expect(await box(page, ".topbar")).toMatchObject({ y: 0, height: 38 });
  expect(await box(page, "[data-panel=steps]")).toMatchObject({ x: 0, y: 40, width: 272, height: 512 });
  expect(await box(page, "[data-panel=screen]")).toMatchObject({ x: 274, y: 40, width: 876, height: 512 });
  expect(await box(page, "[data-panel=details]")).toMatchObject({ x: 1152, y: 40, width: 288, height: 512 });
  expect(await box(page, "[data-panel=frames]")).toMatchObject({ x: 0, y: 554, width: 272, height: 322 });
  expect(await box(page, "[data-panel=timeline]")).toMatchObject({ x: 274, y: 554, width: 1166, height: 322 });
  expect(await box(page, ".hint-line")).toMatchObject({ y: 876, height: 24 });
  for (const head of await page.locator(".panel-head").all())
    expect((await head.boundingBox())!.height).toBe(32);
  // Only the frames in view exist on the page.
  expect(await page.locator(".frame").count()).toBeLessThan(60);
});

test("remembers panel sizes, fills the window with a panel, and hides the left ones", async ({ page }) => {
  await page.goto("/runs/sample_run");
  const handle = await box(page, ".divider-left");
  await page.mouse.move(handle.x + 3, handle.y + 100);
  await page.mouse.down();
  await page.mouse.move(handle.x + 43, handle.y + 100, { steps: 4 });
  await page.mouse.up();
  expect((await box(page, "[data-panel=steps]")).width).toBe(312);
  await page.reload();
  expect((await box(page, "[data-panel=steps]")).width).toBe(312);

  await page.locator("[data-panel=screen] .panel-head").dblclick();
  expect(await box(page, "[data-panel=screen]")).toMatchObject({ x: 0, width: 1440 });
  await expect(page.locator("[data-panel=steps]")).toBeHidden();
  await page.locator("[data-panel=screen] .panel-head").dblclick();
  await expect(page.locator("[data-panel=steps]")).toBeVisible();

  await page.keyboard.press("\\");
  await expect(page.locator("[data-panel=steps]")).toBeHidden();
  expect((await box(page, "[data-panel=screen]")).x).toBe(0);
  await page.keyboard.press("\\");
  await expect(page.locator("[data-panel=frames]")).toBeVisible();
});

test("folds phases, opening the one that holds the current step", async ({ page }) => {
  await page.goto("/runs/sample_run?step=218");
  await at(page, 218);
  await page.locator(".step-scroller").evaluate((list) => (list.scrollTop = 0));
  const inbox = page.locator(".phase-row:not(.pinned)", { hasText: "Read the inbox" });
  await expect(inbox).toHaveAttribute("aria-expanded", "false");
  await inbox.click();
  await expect(inbox).toHaveAttribute("aria-expanded", "true");
  await page.goto("/runs/sample_run?step=5");
  await expect(page.locator(".phase-row", { hasText: "Read the inbox" }).first())
    .toHaveAttribute("aria-expanded", "true");
});

test("Map and Export say what they will hold", async ({ page }) => {
  await page.goto("/runs/sample_run");
  await page.getByRole("tab", { name: "Map" }).click();
  await expect(page.getByRole("region", { name: "Map" })).toContainText("It isn't built yet");
  await page.keyboard.press("1");
  await expect(page.getByRole("tab", { name: "Review" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: "Export" }).click();
  await expect(page.getByRole("region", { name: "Export" })).toContainText("It isn't built yet");
});

test("a run with no times, apps or elements explains itself", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("/runs/bare_run?step=5");
  await at(page, 5);
  await expect(page.getByRole("region", { name: "Apps" }))
    .toContainText("This run doesn't say which app each step used.");
  await expect(page.locator(".hint-line")).toContainText("This run has no element data");
  await expect(page.locator(".transport .time")).toHaveCount(0); // no clock without times
  await expect(page.locator(".step-row .dur").first()).toHaveText("");
  await expect(page.locator(".frame")).toHaveCount(12);
  await page.keyboard.press("]"); // no failure to go to: nothing happens
  await at(page, 5);
  expect(errors).toEqual([]);
});
