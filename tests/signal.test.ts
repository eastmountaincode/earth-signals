import { describe, expect, test } from "bun:test";
import { mergeTimedSamples } from "../app/lib/dataContinuity";
import { analyze, centerAndScale, periodicity, prepareLoop, recent, stepSliceLength, strongestSlices } from "../app/earthscope/signal";

describe("EarthScope signal analysis", () => {
  test("selects the requested recent signal window", () => {
    expect(recent([1, 2, 3, 4, 5], 2, 1)).toEqual([4, 5]);
    expect(recent([1, 2, 3], 0)).toEqual([2, 3]);
  });

  test("centers and peak-normalizes a waveform", () => {
    const output = centerAndScale([10, 20, 30]);
    expect(Array.from(output)).toEqual([-1, 0, 1]);
  });

  test("removes the artificial discontinuity at a loop boundary", () => {
    const output = prepareLoop([2, 8, -3, 5]);
    expect(output[0]).toBeCloseTo(0, 10);
    expect(output.at(-1)).toBeCloseTo(0, 10);
    expect(Math.max(...Array.from(output).map(Math.abs))).toBeCloseTo(1, 10);
  });

  test("finds the repeating lag of a synthetic signal", () => {
    const values = Array.from({ length: 1000 }, (_, index) => Math.sin((index / 20) * Math.PI * 2));
    const result = periodicity(values, 16, 24);
    expect(result.lag).toBe(20);
    expect(result.coherence).toBeGreaterThan(0.99);
    expect(periodicity(Array(1500).fill(0))).toEqual({ coherence: 0, lag: 12 });
  });

  test("measures waveform energy, movement, crossings, and crest", () => {
    expect(analyze([])).toEqual({ crossings: 0, crest: 0, energy: 0, movement: 0 });
    const square = analyze([-1, 1, -1, 1]);
    expect(square.energy).toBe(1);
    expect(square.crest).toBe(1);
    expect(square.crossings).toBe(1);
    expect(square.movement).toBe(2);
  });

  test("trims overlap and resets across a timestamp gap", () => {
    const overlap = mergeTimedSamples({
      endMillis: 50,
      existing: [1, 2, 3],
      incoming: [3, 4, 5],
      lastEndMillis: 20,
      lastSampleRate: 100,
      maxSamples: 10,
      sampleRate: 100,
      startMillis: 20,
    });
    expect(overlap.samples).toEqual([1, 2, 3, 4, 5]);
    const duplicate = mergeTimedSamples({
      endMillis: 50,
      existing: overlap.samples,
      incoming: [4, 5],
      lastEndMillis: overlap.lastEndMillis,
      lastSampleRate: 100,
      maxSamples: 10,
      sampleRate: 100,
      startMillis: 40,
    });
    expect(duplicate.accepted).toBe(false);
    expect(duplicate.samples).toEqual(overlap.samples);
    const gap = mergeTimedSamples({
      endMillis: 110,
      existing: overlap.samples,
      incoming: [8, 9],
      lastEndMillis: overlap.lastEndMillis,
      lastSampleRate: 100,
      maxSamples: 10,
      sampleRate: 100,
      startMillis: 100,
    });
    expect(gap.samples).toEqual([8, 9]);
    const rateChange = mergeTimedSamples({
      endMillis: 90,
      existing: overlap.samples,
      incoming: [6, 7, 8],
      lastEndMillis: overlap.lastEndMillis,
      lastSampleRate: 100,
      maxSamples: 10,
      sampleRate: 50,
      startMillis: 50,
    });
    expect(rateChange.samples).toEqual([6, 7, 8]);
  });

  test("selects the region with the strongest internal movement", () => {
    const values = [...Array(40).fill(0), ...Array.from({ length: 40 }, (_, index) => index % 2), ...Array(40).fill(0)];
    const starts = strongestSlices(values, 1, 20);
    expect(starts[0]).toBeGreaterThanOrEqual(30);
    expect(starts[0]).toBeLessThanOrEqual(70);
  });

  test("lets salient movement determine sequence length", () => {
    const values = Array.from({ length: 1600 }, (_, index) => Math.sin(index / 20) * 0.1);
    for (const [start, end] of [[220, 300], [720, 820], [1200, 1340]]) {
      for (let index = start; index < end; index += 1) values[index] += (index % 2) * ((end - start) / 40);
    }
    const starts = strongestSlices(values, 16, 100);
    expect(starts.length).toBeGreaterThanOrEqual(4);
    expect(starts.length).toBeLessThan(16);
    expect(starts.some((start) => start >= 200 && start <= 300)).toBe(true);
    expect(starts.some((start) => start >= 700 && start <= 820)).toBe(true);
    expect(starts.some((start) => start >= 1200 && start <= 1340)).toBe(true);
    expect(strongestSlices(Array(1600).fill(0), 16, 100)).toHaveLength(4);
    expect(stepSliceLength(1600)).toBe(100);
    expect(stepSliceLength(200)).toBe(32);
  });
});
