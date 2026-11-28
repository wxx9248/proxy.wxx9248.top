/// <reference types="vitest/config" />
import { getViteConfig } from "astro/config";
import { playwright } from "@vitest/browser-playwright";

// Software WebGL2, so the browser tests run on machines without a GPU
const swiftshader = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];

export default getViteConfig({
  test: {
    projects: [
      {
        extends: true,
        test: {
          environment: "node",
          include: ["tests/unit/**/*.test.ts"],
          name: "unit"
        }
      },
      {
        extends: true,
        test: {
          browser: {
            enabled: true,
            headless: true,
            instances: [{ browser: "chromium" }],
            provider: playwright({ launchOptions: { args: swiftshader } })
          },
          include: ["tests/browser/**/*.test.ts"],
          name: "browser"
        }
      }
    ]
  }
});
