// The M1 check: you can go from step 1 to 318 with the keyboard and jump to any step.
import { expect, test, type Page } from "@playwright/test";

const position = (page: Page) => page.getByRole("complementary", { name: "Step details" });
const at = (page: Page, n: number) => expect(position(page)).toContainText(`Step ${n} of 318`);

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
  await expect(page.getByRole("slider", { name: "Steps" })).toHaveAttribute("aria-valuenow", "307");
});

test("jumps to any step", async ({ page }) => {
  await page.goto("/runs/sample_run");
  await at(page, 1);

  // By number, in Find a step. Keys typed there don't move the player.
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

  // By clicking the timeline: its last bar is the last step.
  const track = page.getByRole("slider", { name: "Steps" });
  const box = (await track.boundingBox())!;
  await page.mouse.click(box.x + box.width - 1, box.y + box.height / 2);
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
