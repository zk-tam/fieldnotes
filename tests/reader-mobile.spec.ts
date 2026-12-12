import { test, expect, type Page } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
const prepared = existsSync("public/reading-cache/index.json")
  ? JSON.parse(readFileSync("public/reading-cache/index.json", "utf8"))
  : {};
const chapters = "designing-data-intensive-applications-chapters.pdf";
const local = existsSync("public/books/" + chapters);

test.use({
  hasTouch: true,
  isMobile: true,
  viewport: { width: 390, height: 590 },
  deviceScaleFactor: 2,
});
test.beforeEach(async ({ page }) => {
  test.skip(
    !local && !prepared[chapters],
    "Requires bundled or prepared chapters",
  );
  await page.goto("/#reading");
  await page.locator("#book4 .primary-reading").tap();
  await expect(page.locator(".reader-sheet")).toHaveAttribute("data-page", "1");
});

type Point = [number, number];
async function fingers(page: Page) {
  const area = page.getByRole("region", { name: "Reading area" });
  const rect = (await area.boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  const send = (
    type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel",
    points: Point[],
  ) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: points.map(([x, y], id) => ({
        id,
        x: x + rect.x,
        y: y + rect.y,
      })),
    });
  const drag = async (from: Point[], to: Point[], cancel = false) => {
    await send("touchStart", from);
    for (let n = 1; n <= 6; n++) {
      await send(
        "touchMove",
        from.map(([x, y], i) => [
          x + ((to[i][0] - x) * n) / 6,
          y + ((to[i][1] - y) * n) / 6,
        ]),
      );
    }
    await send(cancel ? "touchCancel" : "touchEnd", []);
  };
  const tap = (x: number, y: number) =>
    page.touchscreen.tap(x + rect.x, y + rect.y);
  return { area, drag, tap };
}

test("edge taps and swipes turn in both directions without stealing vertical scroll", async ({
  page,
}) => {
  const { area, drag, tap } = await fingers(page);
  const paper = page.locator(".reader-sheet");
  await drag([[60, 180]], [[290, 185]]);
  await expect(paper).toHaveAttribute("data-page", "1");
  await drag([[315, 200]], [[78, 220]]);
  await expect(paper).toHaveAttribute("data-page", "2");
  await drag([[100, 200]], [[310, 183]]);
  await expect(paper).toHaveAttribute("data-page", "1");
  await tap(359, 140);
  await expect(paper).toHaveAttribute("data-page", "2");
  await tap(31, 140);
  await expect(paper).toHaveAttribute("data-page", "1");
  await drag([[170, 310]], [[192, 70]]);
  await expect
    .poll(() => area.evaluate((e) => e.scrollTop))
    .toBeGreaterThan(10);
  await drag([[290, 170]], [[80, 175]], true);
  await expect(page.getByLabel("Go to page")).toHaveValue("1");
});

test("double tapping an edge zooms at the finger and zoomed pans never turn pages", async ({
  page,
}) => {
  const { area, drag, tap } = await fingers(page);
  const paper = page.locator(".reader-sheet");
  await tap(320, 155);
  await tap(322, 156);
  await expect(area).toHaveAttribute("data-zoomed", "true");
  await expect
    .poll(() => area.evaluate((e) => e.scrollLeft))
    .toBeGreaterThan(300);
  await drag([[90, 200]], [[300, 210]]);
  await expect.poll(() => area.evaluate((e) => e.scrollLeft)).toBeLessThan(230);
  await tap(355, 155);
  // A delayed edge turn would have fired by now.
  await page.waitForTimeout(350);
  await expect(page.getByLabel("Go to page")).toHaveValue("1");
  await tap(180, 120);
  await tap(183, 122);
  await expect(area).toHaveAttribute("data-zoomed", "false");
  await expect.poll(() => paper.evaluate((e) => e.clientWidth)).toBe(390);
  await expect(paper).toHaveAttribute("data-page", "1");
});

test("pinch stays inside the reader, clamps zoom and returns to page turning", async ({
  page,
}) => {
  const { area, drag } = await fingers(page);
  const sheet = page.locator(".reader-sheet");
  await drag(
    [
      [160, 160],
      [225, 160],
    ],
    [
      [40, 160],
      [345, 160],
    ],
  );
  await expect(area).toHaveAttribute("data-zoomed", "true");
  await expect(page.getByRole("button", { name: "Zoom in" })).toBeDisabled();
  await expect.poll(() => sheet.evaluate((el) => el.clientWidth)).toBe(1170);
  expect(await page.evaluate(() => visualViewport?.scale)).toBe(1);
  await drag(
    [
      [38, 170],
      [348, 170],
    ],
    [
      [165, 170],
      [220, 170],
    ],
  );
  await expect(area).toHaveAttribute("data-zoomed", "false");
  await expect(page.getByRole("button", { name: "Zoom out" })).toBeDisabled();
  await expect(sheet).toHaveAttribute("data-page", "1");
  await drag([[333, 200]], [[67, 180]]);
  await expect(sheet).toHaveAttribute("data-page", "2");
});

test("an out-of-order page load never removes the visible page or overwrites a later turn", async ({
  page,
}) => {
  test.skip(
    local || !prepared[chapters],
    "Controls the hosted page image responses",
  );
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const path = prepared[chapters].root + "/2.webp";
  await page.route("**" + path, async (route) => {
    await held;
    await route.continue().catch(() => {});
  });
  const { drag } = await fingers(page);
  const waiting = page.waitForRequest((r) => r.url().endsWith(path));
  try {
    await drag([[330, 200]], [[65, 185]]);
    await waiting;
    await expect(page.getByRole("img", { name: "Page 1" })).toBeVisible();
    await expect(page.getByRole("status")).toContainText("Loading page 2");
    await drag([[330, 200]], [[65, 185]]);
    await expect(page.getByRole("img", { name: "Page 3" })).toBeVisible();
  } finally {
    release();
  }
  await expect(page.getByLabel("Go to page")).toHaveValue("3");
  await expect(page.locator(".reader-sheet")).toHaveAttribute("data-page", "3");
  await expect(page.getByRole("alert")).toHaveCount(0);
});
