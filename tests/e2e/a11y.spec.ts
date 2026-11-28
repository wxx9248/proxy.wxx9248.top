import AxeBuilder from "@axe-core/playwright";
import { expect } from "./helpers";
import { test } from "@playwright/test";

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test.describe(`motion: ${reducedMotion}`, () => {
    test.use({ reducedMotion });

    test("has no accessibility violations", async ({ page }) => {
      await page.goto("/");
      await page.waitForTimeout(500);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(
        violations.map(({ id, nodes }) => ({
          id,
          targets: nodes.map(({ target }) => target.join(" "))
        }))
      ).toEqual([]);
    });
  });
}
