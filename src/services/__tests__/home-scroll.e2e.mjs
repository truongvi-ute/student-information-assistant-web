import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright");
const baseUrl = process.env.WEB_URL || "http://localhost:3000";

async function openHome(t, width, height, hasTouch = false) {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width, height }, hasTouch });
  await page.goto(baseUrl);
  await page.waitForFunction(() => window.next?.router?.isReady);
  return page;
}

async function openDesktop(t) {
  const page = await openHome(t, 1366, 768);
  await page.locator('div.h-dvh[aria-hidden="false"]').waitFor();
  await page.mouse.move(380, 440);
  return page;
}

test("Home combines small trackpad deltas and accepts continuous wheel input", async (t) => {
  const page = await openDesktop(t);
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 8);
  await page.waitForURL("**/#kiem-chung", { timeout: 3000 });

  for (let i = 0; i < 40 && page.url().endsWith("#kiem-chung"); i++) {
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(35);
  }
  assert.equal(new URL(page.url()).hash, "#quy-trinh");
});

test("The visible section matches the URL after each transition", async (t) => {
  const page = await openDesktop(t);
  for (const [id, delta] of [
    ["kiem-chung", 120], ["quy-trinh", 120], ["lien-he", 120],
    ["quy-trinh", -120], ["kiem-chung", -120], ["top", -120],
  ]) {
    await page.mouse.wheel(0, delta);
    await page.waitForURL((url) => url.hash === (id === "top" ? "" : "#" + id), { timeout: 3000 });
    await page.waitForTimeout(1000);
    const slide = page.locator('div.h-dvh[aria-hidden="false"]');
    const visible = await slide.evaluate((el, sectionId) => {
      if (sectionId !== "top" && !el.querySelector("#" + sectionId)) return false;
      return Math.abs(el.getBoundingClientRect().top) < 1 &&
        el.contains(document.elementFromPoint(innerWidth / 2, innerHeight / 2));
    }, id);
    assert.ok(visible, id);
  }
});

for (const deltas of [[8], [7, 8]]) {
  test(`Light scrolling (${deltas}) continues past the first section`, async (t) => {
    const page = await openDesktop(t);
    await page.evaluate(async (values) => {
      for (let i = 0; i < 40 && location.hash !== "#quy-trinh"; i++) {
        const deltaY = values[i % values.length];
        document.elementFromPoint(380, 440).dispatchEvent(
          new WheelEvent("wheel", { deltaY, bubbles: true, cancelable: true })
        );
        await new Promise((resolve) => setTimeout(resolve, 40));
      }
    }, deltas);
    assert.equal(new URL(page.url()).hash, "#quy-trinh");
  });
}

test("Decaying trackpad momentum stops at the first section", async (t) => {
  const page = await openDesktop(t);
  const deltas = [48, 45, 42, 39, 36, 33, 30, 27, 24, 22, 20, 18, 16, 14, 12, 10,
    9, 9, 8, 8, 7, 7, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1];
  for (const delta of deltas) {
    await page.mouse.wheel(0, delta);
    await page.waitForTimeout(30);
  }
  assert.equal(new URL(page.url()).hash, "#kiem-chung");
});

for (const [width, height] of [[390, 844], [1180, 820]]) {
  test(`Home allows native touch scrolling at ${width}px`, async (t) => {
    const page = await openHome(t, width, height, true);
    const session = await page.context().newCDPSession(page);
    for (let y = 630; y >= 150; y -= 40) {
      await session.send("Input.dispatchTouchEvent", {
        type: y === 630 ? "touchStart" : "touchMove",
        touchPoints: [{ x: 120, y }],
      });
    }
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForFunction(() => scrollY > 100, null, { timeout: 3000 });
    assert.equal(new URL(page.url()).hash, "");
  });
}
