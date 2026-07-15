import { audioBufferPlan, prepareLoop, recent } from "./signal";

export interface SignalSource {
  sampleRate: number;
  samples: number[];
}

export interface VoiceControls {
  acceleration: number;
  cutoff: number;
  mode: "raw" | "voice";
  repeatsPerSecond: number;
  resonance: number;
  sampleCount: number;
}

export interface VoiceTelemetry {
  loopDuration: number;
  repeatsPerSecond: number;
  sampleCount: number;
}

export interface SeismicAudioEngine {
  measure: () => { frequency: number; rms: number };
  stop: () => Promise<void>;
}

function makeBuffer(context: AudioContext, values: number[], sourceRate: number, speed: number) {
  const normalized = prepareLoop(values);
  const { bufferRate, rateScale } = audioBufferPlan(sourceRate, speed);
  const buffer = context.createBuffer(1, normalized.length, bufferRate);
  buffer.copyToChannel(normalized, 0);
  return { buffer, rateScale };
}

export async function startSeismicAudio(
  getSignal: () => SignalSource,
  options: {
    getControls: () => VoiceControls;
    onTelemetry: (telemetry: VoiceTelemetry) => void;
  },
): Promise<SeismicAudioEngine> {
  const context = new AudioContext({ latencyHint: "interactive" });
  await context.resume();
  const controls = options.getControls();
  const current = getSignal();
  const analyser = context.createAnalyser();
  const compressor = context.createDynamicsCompressor();
  const master = context.createGain();
  analyser.fftSize = 4096;
  analyser.smoothingTimeConstant = 0.72;
  compressor.threshold.value = -12;
  compressor.knee.value = 8;
  compressor.ratio.value = 6;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.18;
  master.gain.value = controls.mode === "raw" ? 0.7 : 0.9;
  master.connect(compressor).connect(analyser).connect(context.destination);

  const source = context.createBufferSource();
  source.loop = true;
  let updateTimer = 0;

  if (controls.mode === "raw") {
    const values = recent(current.samples, current.sampleRate, 30);
    const rendered = makeBuffer(context, values, current.sampleRate, controls.acceleration);
    source.buffer = rendered.buffer;
    source.playbackRate.value = rendered.rateScale;
    source.connect(master);
    options.onTelemetry({ loopDuration: values.length / current.sampleRate, repeatsPerSecond: 0, sampleCount: values.length });
  } else {
    const values = recent(current.samples, current.sampleRate, 120);
    let sampleCount = Math.max(8, Math.min(Math.round(controls.sampleCount), values.length));
    const loop = values.slice(-sampleCount);
    const rendered = makeBuffer(context, loop, current.sampleRate, 1);
    const filter = context.createBiquadFilter();
    let naturalRepeatsPerSecond = current.sampleRate / sampleCount;
    source.buffer = rendered.buffer;
    source.playbackRate.value = controls.repeatsPerSecond / naturalRepeatsPerSecond;
    filter.type = "lowpass";
    filter.frequency.value = controls.cutoff;
    filter.Q.value = controls.resonance;
    let activeSource = source;
    let activeGain = context.createGain();
    let activeSignalSamples = current.samples;
    const phaseStartedAt = context.currentTime;
    activeSource.connect(activeGain).connect(filter).connect(master);
    options.onTelemetry({
      loopDuration: sampleCount / current.sampleRate,
      repeatsPerSecond: controls.repeatsPerSecond,
      sampleCount,
    });
    updateTimer = window.setInterval(() => {
      const next = options.getControls();
      const latest = getSignal();
      const latestValues = recent(latest.samples, latest.sampleRate, 120);
      const nextSampleCount = Math.max(8, Math.min(Math.round(next.sampleCount), latestValues.length));
      if (nextSampleCount !== sampleCount || latest.samples !== activeSignalSamples) {
        const nextLoop = latestValues.slice(-nextSampleCount);
        const nextRendered = makeBuffer(context, nextLoop, latest.sampleRate, 1);
        const nextNaturalRate = latest.sampleRate / nextSampleCount;
        const nextSource = context.createBufferSource();
        const nextGain = context.createGain();
        const now = context.currentTime;
        nextSource.loop = true;
        nextSource.buffer = nextRendered.buffer;
        nextSource.playbackRate.value = next.repeatsPerSecond / nextNaturalRate;
        nextGain.gain.setValueAtTime(0, now);
        nextGain.gain.linearRampToValueAtTime(1, now + 0.03);
        nextSource.connect(nextGain).connect(filter);
        const phase = ((now - phaseStartedAt) * next.repeatsPerSecond) % 1;
        nextSource.start(now, phase * nextRendered.buffer.duration);
        activeGain.gain.setValueAtTime(activeGain.gain.value, now);
        activeGain.gain.linearRampToValueAtTime(0, now + 0.03);
        activeSource.stop(now + 0.04);
        activeSource = nextSource;
        activeGain = nextGain;
        sampleCount = nextSampleCount;
        naturalRepeatsPerSecond = nextNaturalRate;
        activeSignalSamples = latest.samples;
      }
      activeSource.playbackRate.setTargetAtTime(next.repeatsPerSecond / naturalRepeatsPerSecond, context.currentTime, 0.01);
      filter.frequency.setTargetAtTime(next.cutoff, context.currentTime, 0.01);
      filter.Q.setTargetAtTime(next.resonance, context.currentTime, 0.01);
      options.onTelemetry({
        loopDuration: sampleCount / current.sampleRate,
        repeatsPerSecond: next.repeatsPerSecond,
        sampleCount,
      });
    }, 50);
  }

  source.start();
  const outputWaveform = new Float32Array(analyser.fftSize);
  const outputSpectrum = new Float32Array(analyser.frequencyBinCount);

  return {
    measure: () => {
      analyser.getFloatTimeDomainData(outputWaveform);
      analyser.getFloatFrequencyData(outputSpectrum);
      let energy = 0;
      for (const value of outputWaveform) energy += value * value;
      const rms = Math.sqrt(energy / outputWaveform.length);
      if (rms < 0.00001) return { frequency: 0, rms };
      let strongestBin = 1;
      for (let index = 2; index < outputSpectrum.length; index += 1) {
        if (outputSpectrum[index] > outputSpectrum[strongestBin]) strongestBin = index;
      }
      return { frequency: (strongestBin * context.sampleRate) / analyser.fftSize, rms };
    },
    stop: async () => {
      window.clearInterval(updateTimer);
      master.gain.setTargetAtTime(0, context.currentTime, 0.02);
      await new Promise((resolve) => window.setTimeout(resolve, 80));
      await context.close();
    },
  };
}
