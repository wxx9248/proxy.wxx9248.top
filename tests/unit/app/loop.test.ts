import { describe, expect, it } from "vitest";
import { createStepper } from "@/app/loop";

describe("createStepper", () => {
  it("runs whole steps at a fixed rate", () => {
    expect(createStepper(300).advance(1 / 60)).toBe(5);
  });

  it("carries the fraction of a step to the next frame", () => {
    const stepper = createStepper(300);
    expect([1 / 120, 1 / 120, 1 / 120].map((s) => stepper.advance(s))).toEqual([
      2, 3, 2
    ]);
  });

  it("stepper caps catch-up at a quarter second", () => {
    expect(createStepper(300).advance(600)).toBe(75);
  });

  it("runs nothing for no time", () => {
    expect(createStepper(300).advance(0)).toBe(0);
  });
});
