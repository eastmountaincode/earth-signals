import { describe, expect, test } from "bun:test";
import { audioBufferPlan } from "../app/earthscope/signal";

describe("EarthScope audio rendering", () => {
  test("preserves requested acceleration across the browser sample-rate floor", () => {
    const clamped = audioBufferPlan(100, 10);
    expect(clamped.bufferRate).toBe(3000);
    expect(clamped.rateScale).toBeCloseTo(1 / 3);
    expect(clamped.bufferRate * clamped.rateScale).toBe(1000);

    const direct = audioBufferPlan(100, 32);
    expect(direct).toEqual({ bufferRate: 3200, rateScale: 1 });
  });
});
