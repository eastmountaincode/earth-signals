export function recent(samples: number[], sampleRate: number, seconds = 30) {
  return samples.slice(-Math.max(2, Math.round(sampleRate * seconds)));
}

export function audioBufferPlan(sourceRate: number, speed: number) {
  const targetRate = sourceRate * speed;
  const bufferRate = Math.max(3000, targetRate);
  return { bufferRate, rateScale: targetRate / bufferRate };
}

export function centerAndScale(samples: number[]) {
  if (samples.length === 0) return new Float32Array();
  let mean = 0;
  for (const value of samples) mean += value;
  mean /= samples.length;
  let peak = 1;
  for (const value of samples) peak = Math.max(peak, Math.abs(value - mean));
  const output = new Float32Array(samples.length);
  for (let index = 0; index < samples.length; index += 1) {
    output[index] = (samples[index] - mean) / peak;
  }
  return output;
}

export function prepareLoop(samples: number[]) {
  const centered = centerAndScale(samples);
  if (centered.length < 2) return centered;
  const start = centered[0];
  const difference = centered.at(-1)! - start;
  let peak = Number.EPSILON;
  for (let index = 0; index < centered.length; index += 1) {
    const baseline = start + difference * (index / (centered.length - 1));
    centered[index] -= baseline;
    peak = Math.max(peak, Math.abs(centered[index]));
  }
  for (let index = 0; index < centered.length; index += 1) centered[index] /= peak;
  return centered;
}

export interface SignalFeatures {
  crossings: number;
  crest: number;
  energy: number;
  movement: number;
}

export function analyze(samples: number[]): SignalFeatures {
  if (samples.length < 2) return { crossings: 0, crest: 0, energy: 0, movement: 0 };
  let mean = 0;
  for (const value of samples) mean += value;
  mean /= samples.length;
  let energy = 0;
  let movement = 0;
  let peak = 0;
  let crossings = 0;
  let previous = samples[0] - mean;
  for (let index = 0; index < samples.length; index += 1) {
    const value = samples[index] - mean;
    energy += value * value;
    peak = Math.max(peak, Math.abs(value));
    if (index > 0) {
      movement += Math.abs(value - previous);
      if ((value >= 0) !== (previous >= 0)) crossings += 1;
    }
    previous = value;
  }
  const rms = Math.sqrt(energy / samples.length);
  return {
    crossings: crossings / Math.max(1, samples.length - 1),
    crest: peak / Math.max(rms, Number.EPSILON),
    energy: rms,
    movement: movement / Math.max(1, samples.length - 1) / Math.max(rms, Number.EPSILON),
  };
}

export function stepSliceLength(sampleCount: number, stepCount = 16) {
  return Math.max(32, Math.floor(sampleCount / Math.max(1, stepCount)));
}

export function strongestSlices(samples: number[], count: number, sliceLength: number) {
  const candidates: Array<{ energy: number; start: number }> = [];
  const stride = Math.max(1, Math.floor(sliceLength / 2));
  for (let start = 0; start + sliceLength <= samples.length; start += stride) {
    let movement = 0;
    for (let index = start + 1; index < start + sliceLength; index += 1) {
      movement += Math.abs(samples[index] - samples[index - 1]);
    }
    candidates.push({ energy: movement, start });
  }
  const sortedEnergies = candidates.map((candidate) => candidate.energy).sort((a, b) => a - b);
  const median = sortedEnergies[Math.floor(sortedEnergies.length / 2)] ?? 0;
  const deviations = sortedEnergies.map((energy) => Math.abs(energy - median)).sort((a, b) => a - b);
  const deviation = deviations[Math.floor(deviations.length / 2)] ?? 0;
  const threshold = median + Math.max(deviation, median * 0.05, Number.EPSILON);
  candidates.sort((a, b) => b.energy - a.energy);
  const selected: number[] = [];
  const minimumCount = Math.min(count, 4);
  const minimumDistance = Math.max(1, Math.floor(sliceLength * 0.6));
  for (const candidate of candidates) {
    if (selected.length >= minimumCount && candidate.energy < threshold) continue;
    if (selected.every((start) => Math.abs(start - candidate.start) >= minimumDistance)) {
      selected.push(candidate.start);
      if (selected.length === count) break;
    }
  }
  return selected.sort((a, b) => a - b);
}

export function seismicCycleSpans(samples: number[], limit = 32) {
  if (samples.length < 8) return [];
  let mean = 0;
  for (const value of samples) mean += value;
  mean /= samples.length;
  const crossings: number[] = [];
  for (let index = 1; index < samples.length; index += 1) {
    if (samples[index - 1] < mean && samples[index] >= mean) crossings.push(index);
  }
  const cycles: Array<{ end: number; start: number; values: number[] }> = [];
  for (let index = 1; index < crossings.length; index += 1) {
    const length = crossings[index] - crossings[index - 1];
    if (length >= 8 && length <= 100) {
      const start = crossings[index - 1];
      const end = crossings[index];
      cycles.push({ end, start, values: samples.slice(start, end) });
    }
  }
  return cycles.slice(-limit);
}

export function periodicity(samples: number[], minLag = 12, maxLag = 100) {
  const input = samples.slice(-1500);
  const smoothed: number[] = [];
  const smoothing = 10;
  let sum = 0;
  for (let index = 0; index < input.length; index += 1) {
    sum += input[index];
    if (index >= smoothing) sum -= input[index - smoothing];
    if (index >= smoothing - 1) smoothed.push(sum / smoothing);
  }
  const values = centerAndScale(smoothed);
  if (values.length <= maxLag) return { coherence: 0, lag: minLag };
  const correlations = new Array(maxLag + 1).fill(0);
  for (let lag = minLag; lag <= maxLag; lag += 1) {
    let correlation = 0;
    let leftEnergy = 0;
    let rightEnergy = 0;
    for (let index = lag; index < values.length; index += 1) {
      const left = values[index];
      const right = values[index - lag];
      correlation += left * right;
      leftEnergy += left * left;
      rightEnergy += right * right;
    }
    correlations[lag] = correlation / Math.max(Number.EPSILON, Math.sqrt(leftEnergy * rightEnergy));
  }
  const peaks: number[] = [];
  for (let lag = minLag + 1; lag < maxLag; lag += 1) {
    if (correlations[lag] > correlations[lag - 1] && correlations[lag] >= correlations[lag + 1]) peaks.push(lag);
  }
  let bestLag = peaks[0] ?? minLag;
  for (const lag of peaks) {
    if (correlations[lag] > correlations[bestLag]) bestLag = lag;
  }
  if (peaks.length === 0) {
    for (let lag = minLag + 1; lag <= maxLag; lag += 1) {
      const score = correlations[lag] * Math.pow(lag / maxLag, 0.2);
      const bestScore = correlations[bestLag] * Math.pow(bestLag / maxLag, 0.2);
      if (score > bestScore) bestLag = lag;
    }
  }
  return { coherence: Math.max(0, correlations[bestLag]), lag: bestLag };
}
