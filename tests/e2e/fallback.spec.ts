import {
  collectErrors,
  expect,
  regionBrightness,
  sceneClip,
  waitForLive
} from "./helpers";
import { test } from "@playwright/test";

const expectStillOnly = async (
  page: import("@playwright/test").Page
): Promise<void> => {
  await expect(page.locator("#still svg")).toBeVisible();
  await expect(page.locator(".equation")).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.locator("html")).not.toHaveClass(/\blive\b/u);
  await expect(page.locator(".hint")).toBeHidden();
};

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("shows only the still with reduced motion", async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      Object.assign(window, { contextCalls: 0 });
      HTMLCanvasElement.prototype.getContext = function getContext(
        this: HTMLCanvasElement,
        ...args: Parameters<typeof original>
      ) {
        Object.assign(window, {
          contextCalls:
            (window as unknown as { contextCalls: number }).contextCalls + 1
        });
        return original.apply(this, args);
      } as typeof original;
    });
    await page.goto("/");
    await expectStillOnly(page);
    expect(
      await page.evaluate(
        () => (window as unknown as { contextCalls: number }).contextCalls
      )
    ).toBe(0);
  });
});

test("shows the still without WebGL2", async ({ page }) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Reflect.deleteProperty(window, "WebGL2RenderingContext");
    HTMLCanvasElement.prototype.getContext = function getContext(
      this: HTMLCanvasElement,
      ...args: Parameters<typeof original>
    ) {
      return args[0] === "webgl2" ? null : original.apply(this, args);
    } as typeof original;
  });
  await page.goto("/");
  await expectStillOnly(page);
  expect(errors).toEqual([]);
});

test("falls back to the still when the context is lost", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await waitForLive(page);
  await page.evaluate(() => {
    const gl = document.querySelector("canvas")?.getContext("webgl2");
    const extension = gl?.getExtension("WEBGL_lose_context");
    Object.assign(window, { loseContext: extension });
    extension?.loseContext();
  });
  await expect(page.locator("html")).not.toHaveClass(/\blive\b/u);
  await expect(page.locator("#still svg")).toBeVisible();
  await page.evaluate(() => {
    (
      window as unknown as { loseContext: { restoreContext(): void } }
    ).loseContext.restoreContext();
  });
  await expect(page.locator("html")).toHaveClass(/\blive\b/u, {
    timeout: 2000
  });
  // Animating again, not an empty canvas over the still
  await page.waitForTimeout(1500);
  expect(
    (await regionBrightness(page, await sceneClip(page))).lit
  ).toBeGreaterThan(0.002);
  expect(errors).toEqual([]);
});
