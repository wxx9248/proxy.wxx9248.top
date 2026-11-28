import { type Page, expect } from "@playwright/test";
import { palette } from "@/app/palette";

export { expect };

export interface Clip {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Brightness {
  // Mean luminance, 0–1
  mean: number;
  // Fraction of pixels clearly brighter than the background
  lit: number;
}

const luminance = (r: number, g: number, b: number): number =>
  0.2126 * r + 0.7152 * g + 0.0722 * b;

export const backgroundLuminance = luminance(...palette.background);

/*
 * The WebGL canvas reads back blank (preserveDrawingBuffer is false), so this
 * measures a screenshot instead, decoded in the page.
 */
export const regionBrightness = async (
  page: Page,
  clip?: Clip
): Promise<Brightness> => {
  const png = (await page.screenshot({ clip })).toString("base64");
  return page.evaluate(
    async ({ data, threshold }) => {
      const bytes = Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
      const bitmap = await createImageBitmap(
        new Blob([bytes], { type: "image/png" })
      );
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d");
      if (context === null) {
        throw new Error("no 2D context");
      }
      context.drawImage(bitmap, 0, 0);
      const pixels = context.getImageData(
        0,
        0,
        bitmap.width,
        bitmap.height
      ).data;
      let total = 0;
      let lit = 0;
      for (let index = 0; index < pixels.length; index += 4) {
        const value =
          (0.2126 * pixels[index] +
            0.7152 * pixels[index + 1] +
            0.0722 * pixels[index + 2]) /
          255;
        total += value;
        if (value > threshold) {
          lit += 1;
        }
      }
      const count = pixels.length / 4;
      return { lit: lit / count, mean: total / count };
    },
    { data: png, threshold: backgroundLuminance + 0.1 }
  );
};

export const collectRequests = (page: Page): string[] => {
  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));
  return urls;
};

export const collectErrors = (page: Page): string[] => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    // WebGL reports misuse (such as an incomplete framebuffer) as warnings
    if (message.type() === "error" || message.text().includes("WebGL")) {
      errors.push(message.text());
    }
  });
  return errors;
};

// The viewport above the caption, whose light text would count as lit
export const sceneClip = async (page: Page): Promise<Clip> => {
  const viewport = page.viewportSize();
  if (viewport === null) {
    throw new Error("no viewport");
  }
  return { height: viewport.height * 0.75, width: viewport.width, x: 0, y: 0 };
};

export const waitForLive = async (page: Page): Promise<void> => {
  await expect(page.locator("html")).toHaveClass(/\blive\b/u);
};
