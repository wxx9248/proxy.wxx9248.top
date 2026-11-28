import { builtFiles, readDistHtml } from "./helpers/dist";
import { describe, expect, it } from "vitest";
import { palette, rampColor, toHex } from "@/app/palette";

describe("dist/index.html", () => {
  it("builds a single file", () => {
    expect(builtFiles()).toEqual(["index.html"]);
  });

  it("references nothing on the host", () => {
    const html = readDistHtml();
    const urls = [...html.matchAll(/\s(?:src|href)=("[^"]*"|[^\s>]+)/gu)].map(
      ([, value]) => value.replace(/^"|"$/gu, "")
    );
    expect(
      urls.filter((url) => !url.startsWith("data:") && !url.startsWith("#"))
    ).toEqual([]);
  });

  it("has no external stylesheet or script", () => {
    const html = readDistHtml();
    expect(html).not.toMatch(/<link[^>]*rel="?stylesheet/u);
    expect(html).not.toMatch(/<script[^>]*\ssrc=/u);
    // A non-empty inline script (the bundle itself contains "<")
    expect(html).toMatch(/<script[^>]*>(?!<\/script>)/u);
  });

  it("sets the title and description", () => {
    const html = readDistHtml();
    expect(html).toContain("<title>Quantum tunneling</title>");
    expect(html).toMatch(
      /<meta name="?description"? content="A wave packet meets a barrier\.">/u
    );
  });

  it("inlines the still", () => {
    const html = readDistHtml();
    const svg = /<div id="?still"?[^>]*>\s*(<svg[\s\S]*?<\/svg>)/u.exec(
      html
    )?.[1];
    expect(svg).toBeDefined();
    expect(new TextEncoder().encode(svg).length).toBeLessThan(20_000);
    const farColours = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9].map((level) =>
      toHex(rampColor(palette.far, level))
    );
    const strokes = [...(svg ?? "").matchAll(/stroke="?(#[\da-f]{6})/gu)].map(
      ([, colour]) => colour
    );
    expect(strokes.some((colour) => farColours.includes(colour))).toBe(true);
  });
});
