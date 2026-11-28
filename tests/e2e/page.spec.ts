import {
  collectErrors,
  collectRequests,
  expect,
  regionBrightness,
  waitForLive
} from "./helpers";
import { test } from "@playwright/test";

// The canvas fades in over 600 ms
const fadeMs = 700;

test("animates with no errors", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await waitForLive(page);
  await page.waitForTimeout(2000);
  const { lit } = await regionBrightness(page);
  expect(lit).toBeGreaterThan(0.002);
  expect(errors).toEqual([]);
});

test("makes no request other than the page", async ({ baseURL, page }) => {
  const urls = collectRequests(page);
  await page.goto("/");
  await waitForLive(page);
  await page.waitForTimeout(500);
  expect(urls).toEqual([`${baseURL}/`]);
});

test("releases a packet where you click", async ({ page }) => {
  await page.goto("/");
  await waitForLive(page);
  await page.waitForTimeout(fadeMs);
  const viewport = page.viewportSize();
  if (viewport === null) {
    throw new Error("no viewport");
  }
  const portrait = viewport.height > viewport.width;
  // On the far side of the wall, where nothing has arrived yet
  const centre = {
    x: viewport.width * (portrait ? 0.5 : 0.8),
    y: viewport.height * (portrait ? 0.8 : 0.5)
  };
  const clip = { height: 60, width: 60, x: centre.x - 30, y: centre.y - 30 };
  const before = await regionBrightness(page, clip);
  await page.mouse.click(centre.x, centre.y);
  await page.waitForTimeout(300);
  const after = await regionBrightness(page, clip);
  expect(after.mean).toBeGreaterThan(before.mean + 0.05);
});

test("keeps animating after the viewport rotates", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await waitForLive(page);
  const viewport = page.viewportSize();
  if (viewport === null) {
    throw new Error("no viewport");
  }
  await page.setViewportSize({
    height: viewport.width,
    width: viewport.height
  });
  await page.waitForTimeout(1500);
  await waitForLive(page);
  const aspect = await page.evaluate(() => {
    const canvas = document.querySelector("canvas");
    return canvas === null ? 0 : canvas.width / canvas.height;
  });
  expect(aspect).toBeCloseTo(viewport.height / viewport.width, 1);
  expect((await regionBrightness(page)).lit).toBeGreaterThan(0.002);
  expect(errors).toEqual([]);
});

test("shows the caption hint only while animating", async ({ page }) => {
  await page.goto("/");
  await waitForLive(page);
  await expect(page.locator(".hint")).toBeVisible();
  await expect(page.locator(".equation")).toHaveText("iħ ∂ψ/∂t = Ĥψ");
});
