import { test as base, expect, type Page } from "@playwright/test";
import { chapters, toolsList, books } from "../src/content";

const test = base.extend<{ checkErrors: void }>({
  checkErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      await use();
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });

async function ready(page: Page) {
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
}

test("chapter links, resume, completion and saved chapters persist", async ({
  page,
}) => {
  await page.goto("/");
  await ready(page);
  await button(page, "Bookmark " + chapters[0][1]).click();
  await page.getByText("Saved", { exact: true }).click();
  await page.getByText(chapters[0][1]).click();
  for (const [i, chapter] of chapters.entries()) {
    await expect(heading(page)).toHaveText(chapter[1]);
    await button(page, "Mark complete").click();
    if (i === 0) {
      await page.getByText("Fieldnotes").click();
      await page.reload();
      await page.getByText("Resume chapter 2").click();
    } else if (i < chapters.length - 1) {
      await page.getByText("Next chapter").click();
    }
  }
  await page.getByText("Reading list", { exact: true }).click();
  await expect(heading(page)).toHaveText("Reading list");
  await page.getByText("Fieldnotes").click();
  await expect(page.locator(".count")).toContainText("6 / 6");
  await button(page, "Remove bookmark for " + chapters[0][1]).click();
  await page.getByText("Saved", { exact: true }).click();
  await expect(page.getByText("Browse chapters")).toBeVisible();
});

test("profile validation, direct links, settings and an intentionally blank memo", async ({
  page,
}) => {
  await page.goto("/");
  await ready(page);
  await page.evaluate(() =>
    localStorage.setItem(
      "field",
      JSON.stringify({
        done: [1, 1, 45, null],
        saved: [3, 3, -1, 98],
        day: { x: false },
        last: 99,
        started: true,
        books: {},
        memo: "draft",
      }),
    ),
  );
  await page.goto("/#saved");
  await page.reload();
  await expect(page.locator(".chapter-row")).toHaveCount(1);
  await button(page, "Reading settings").click();
  await page.getByText("Larger reading text").click();
  await page.keyboard.press("Escape");
  await page.goto("/#tool1");
  const memo = page.getByRole("textbox", { name: "Decision memo" });
  await expect(memo).toHaveValue("draft");
  await memo.fill("");
  await page.reload();
  await expect(memo).toHaveValue("");
  await expect(page.locator("main")).toHaveClass("large");
  await page.getByText("Quick reference").click();
  for (const title of toolsList) {
    await page.getByText(title, { exact: true }).click();
    await expect(heading(page)).toHaveText(title);
    await page.getByText("Quick reference").click();
  }
  await page.goto("/#chapter923");
  await expect(page.locator(".count")).toContainText("1 / 6");
});

test("search finds individual titles and scrolls directly to a book", async ({
  page,
}) => {
  await page.goto("/");
  await ready(page);
  await page.keyboard.press("Control+k");
  const search = page.getByRole("textbox", { name: "Search" });
  await search.fill("not-in-the-handbook");
  await expect(page.getByText(/No matches/)).toBeVisible();
  await search.fill("  engineering executive's  ");
  await search.press("Enter");
  await expect(page).toHaveURL(/#book5$/);
  await expect(page.locator("#book5")).toBeInViewport();
  await expect(
    page.getByRole("navigation").getByText("Reading"),
  ).toHaveAttribute("aria-current", "page");
  await page.locator("#book5").getByRole("checkbox").check();
  await page.reload();
  await expect(page.locator("#book5").getByRole("checkbox")).toBeChecked();
});

test("chapter rehearsal, pause, resume, reset and midnight rollover", async ({
  page,
}) => {
  await page.clock.install({ time: new Date(2026, 10, 12, 23, 58, 0) });
  await page.goto("/#chapter2");
  await page.getByText("Practise this question").click();
  await expect(page.getByText(chapters[2][3])).toBeVisible();
  await page.clock.pauseAt(new Date(2026, 10, 12, 23, 59, 0));
  await button(page, "Start timer").click();
  await page.clock.fastForward(5000);
  await button(page, "Pause").click();
  await page.clock.fastForward(5000);
  await expect(page.getByRole("timer")).toHaveText("0:25");
  await button(page, "Resume").click();
  await page.clock.fastForward(25000);
  await expect(page.getByRole("timer")).toHaveText("0:00");
  await button(page, "Reset").click();
  await expect(page.getByRole("timer")).toHaveText("0:30");
  const task = page.getByRole("checkbox").first();
  await task.check();
  await expect(task).toBeChecked();
  await page.clock.fastForward(26000);
  await expect(task).not.toBeChecked();
});

test("phone navigation and offline reload work with query parameters", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/?from=home#practice");
  await ready(page);
  await context.setOffline(true);
  await page.reload();
  await expect(heading(page)).toHaveText("Daily practice");
  for (const name of ["Handbook", "Reading", "Saved", "Practice"]) {
    await page.getByRole("navigation").getByText(name).click();
    await expect(page.getByRole("navigation").getByText(name)).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
  }
});

test("PDF import, zoom, keyboard paging, separate positions, removal and invalid file", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/#reading");
  await ready(page);
  await context.setOffline(true);
  const book = page.locator("#book1");
  const file = book.locator('input[type="file"]');
  await file.setInputFiles({
    name: "broken.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("invalid"),
  });
  await expect(book.getByRole("status")).toContainText("valid, unlocked PDF");
  await file.setInputFiles({
    name: "test.pdf",
    mimeType: "application/pdf",
    buffer: tinyPdf(),
  });
  const dialog = page.getByRole("dialog");
  const position = "fieldnotes:page:" + books[1][0];
  const savedPage = () =>
    page.evaluate((key) => localStorage.getItem(key), position);
  await expect.poll(savedPage).toBe("1");
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => el.scrollWidth)).toBeLessThanOrEqual(
    320,
  );
  await page.keyboard.press("ArrowRight");
  await expect.poll(savedPage).toBe("2");
  const canvas = dialog.locator("canvas");
  const width = await canvas.evaluate((el) => el.clientWidth);
  await button(page, "Zoom in").click();
  await expect
    .poll(() => canvas.evaluate((el) => el.clientWidth))
    .toBeGreaterThan(width);
  await page.keyboard.press("Escape");
  await page.reload();
  await button(page, "Read PDF").click();
  await expect(page.getByLabel("Go to page")).toHaveValue("2");
  await page.keyboard.press("Escape");
  page.once("dialog", (dialog) => dialog.accept());
  await button(page, "Remove copy").click();
  await expect.poll(savedPage).toBeNull();
  await expect(button(page, "Read PDF")).toHaveCount(0);
});

// Two blank pages, generated locally so the deployment tests need no publisher files.
function tinyPdf() {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>",
    ...Array(2).fill(
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 300] /Resources << >> >>",
    ),
  ];
  let pdf = "%PDF-1.4\n";
  let xref = "xref\n0 5\n0000000000 65535 f \n";
  objects.forEach((obj, i) => {
    xref += String(pdf.length).padStart(10, "0") + " 00000 n \n";
    pdf += i + 1 + " 0 obj\n" + obj + "\nendobj\n";
  });
  return Buffer.from(
    pdf +
      xref +
      "trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n" +
      pdf.length +
      "\n%%EOF\n",
  );
}

test("all five samples have local readers or direct publisher links", async ({
  page,
  context,
}) => {
  await page.goto("/#reading");
  await ready(page);
  await context.setOffline(true);
  const local = page.getByRole("button", { name: /Read sample/ });
  const links = page.getByRole("link", { name: /Publisher sample/ });
  const count = await local.count();
  expect(count + (await links.count())).toBe(5);
  for (const link of await links.all())
    await expect(link).toHaveAttribute("href", /^https:\/\/.+pdf$/);
  for (let i = 0; i < count; i++) {
    await local.nth(i).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.locator("canvas")).toBeVisible();
    await button(page, "Next").click();
    await expect(page.getByLabel("Go to page")).toHaveValue("2");
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            Object.keys(localStorage).filter(
              (k) => k.endsWith(":sample") && localStorage[k] === "2",
            ).length,
        ),
      )
      .toBe(i + 1);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
});

test("progress stays in sync between tabs without overwriting the memo", async ({
  page,
  context,
}) => {
  await page.goto("/#tool1");
  const memo = page.getByRole("textbox", { name: "Decision memo" });
  await memo.fill("Release on Friday");
  const second = await context.newPage();
  await second.goto("/#chapter1");
  await button(second, "Mark complete").click();
  await page.getByText("Fieldnotes").click();
  await expect(page.locator(".count")).toContainText("1 / 6");
  await second.goto("/#tool1");
  await expect(
    second.getByRole("textbox", { name: "Decision memo" }),
  ).toHaveValue("Release on Friday");
  await second.close();
});

test("blocked storage still allows session progress", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("unavailable", "SecurityError");
      },
    });
  });
  await page.goto("/#chapter1");
  await expect(page.getByText(/Storage unavailable/)).toBeVisible();
  await button(page, "Mark complete").click();
  await page.getByText("Fieldnotes").click();
  await expect(page.locator(".count")).toContainText("1 / 6");
});

test("production serves HTML, install metadata and both workers", async ({
  request,
}) => {
  const root = await request.get("/");
  expect(root.headers()["x-robots-tag"]).toContain("noindex");
  expect(await root.text()).toContain(chapters[0][1]);
  const manifest = await request.get("/manifest.webmanifest");
  expect((await manifest.json()).display).toBe("standalone");
  const worker = await request.get("/sw.js");
  expect(worker.headers()["cache-control"]).toContain("no-cache");
  expect(await worker.text()).toContain("/_next/static/");
  const pdf = await request.get("/pdf.worker.min.mjs");
  expect(pdf.headers()["content-type"]).toContain("javascript");
});

test("personal examples stay in this tab and clear without resetting progress", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/#chapter0");
  await ready(page);
  await button(page, "Mark complete").click();
  await button(page, "Reading settings").click();
  const input = page.getByLabel("Personal examples file");
  const upload = (content: unknown) =>
    input.setInputFiles({
      name: "book.private.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(content)),
    });
  await upload({ version: 1 });
  await expect(page.getByRole("alert")).toContainText("valid Fieldnotes");
  const download = page.waitForEvent("download");
  await button(page, "Download editable template").click();
  const { readFile } = await import("node:fs/promises");
  const pack = JSON.parse(
    await readFile(await (await download).path(), "utf8"),
  );
  pack.chapters[0].body = "Local test chapter <img src=x>";
  pack.chapters[0].question = "Local test question";
  pack.intro[0] = "Local test intro";
  pack.exercises[2] = "Local test exercise";
  pack.prompts.fill("Local test prompt");
  const sent: string[] = [];
  page.on("request", (req) => sent.push(req.method() + " " + req.url()));
  await context.setOffline(true);
  await upload(pack);
  await expect(button(page, "Clear personal examples")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText(pack.chapters[0].body)).toBeVisible();
  await expect(page.locator("main img")).toHaveCount(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.getByText("Practise this question").click();
  await expect(page.getByText("Local test question")).toBeVisible();
  await page.goto("/#practice");
  await expect(page.getByText("Local test prompt")).toBeVisible();
  await page.goto("/#tool2");
  await expect(page.getByText("Local test intro")).toBeVisible();
  await page.keyboard.press("Control+k");
  const search = page.getByRole("textbox", { name: "Search" });
  await search.fill("Local test exercise");
  await search.press("Enter");
  await expect(page.getByText("Local test exercise")).toBeInViewport();
  expect(
    await page.evaluate(() => JSON.stringify([localStorage, sessionStorage])),
  ).not.toContain("Local test");
  expect(
    sent.filter(
      (request) => !request.startsWith("GET ") || /Local.*test/.test(request),
    ),
  ).toEqual([]);
  const other = await context.newPage();
  await other.goto("/#tool2");
  await expect(heading(other)).toHaveText("My intro");
  await expect(other.getByText("Local test intro")).toHaveCount(0);
  await other.close();
  await button(
    page,
    "Clear personal examples and return to the handbook",
  ).click();
  await expect(page.getByText("Local test exercise")).toHaveCount(0);
  await page.goto("/#home");
  await expect(page.locator(".count")).toContainText("1 / 6");
  await button(page, "Reading settings").click();
  await upload(pack);
  await expect(button(page, "Clear personal examples")).toBeVisible();
  await page.reload();
  await expect(page.locator(".count")).toContainText("1 / 6");
  await expect(page.getByText("Personal ×")).toHaveCount(0);
});
