"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { WaveformCanvas } from "../components/WaveformCanvas";
import { useEarthScope } from "../lib/useDataLink";
import { MappingOverlay } from "./MappingOverlay";
import { startSeismicAudio, type SeismicAudioEngine, type VoiceControls, type VoiceTelemetry } from "./audioEngine";
import { analyze, recent } from "./signal";

function Info({ children, label }: { children: React.ReactNode; label: string }) {
  return <span className="info-tip"><button aria-label={`About ${label}`} type="button">i</button><span role="tooltip">{children}</span></span>;
}

export function SeismicInstrument() {
  const signal = useEarthScope();
  const [audioError, setAudioError] = useState<string | null>(null);
  const [controls, setControls] = useState<VoiceControls>({ acceleration: 1, cutoff: 420, mode: "voice", repeatsPerSecond: 4, resonance: 3, sampleCount: 100 });
  const [midiStatus, setMidiStatus] = useState("MIDI disconnected");
  const [output, setOutput] = useState({ frequency: 0, rms: 0 });
  const [playing, setPlaying] = useState(false);
  const [telemetry, setTelemetry] = useState<VoiceTelemetry>({ loopDuration: 0, repeatsPerSecond: 4, sampleCount: 0 });
  const audioRef = useRef<SeismicAudioEngine | null>(null);
  const controlsRef = useRef(controls);
  const meterTimerRef = useRef(0);
  const midiAccessRef = useRef<MIDIAccess | null>(null);
  const midiControllersRef = useRef<number[]>([]);
  const relativeControllersRef = useRef(new Set<number>());
  const rateRef = useRef(signal.sampleRate);
  const runRef = useRef(0);
  const samplesRef = useRef(signal.samples);
  const displayedSignal = signal;

  useEffect(() => { samplesRef.current = signal.samples; rateRef.current = signal.sampleRate; }, [signal.sampleRate, signal.samples]);
  useEffect(() => { controlsRef.current = controls; }, [controls]);

  const values = useMemo(() => recent(displayedSignal.samples, displayedSignal.sampleRate, 120), [displayedSignal.sampleRate, displayedSignal.samples]);
  const features = useMemo(() => analyze(values), [values]);
  const maximumSampleCount = Math.max(8, Math.min(12_000, values.length));
  const outputDecibels = 20 * Math.log10(Math.max(output.rms, 0.000001));
  const outputMeter = Math.max(0, Math.min(1, (outputDecibels + 60) / 54));

  const stop = async () => {
    runRef.current += 1;
    const audio = audioRef.current;
    audioRef.current = null;
    window.clearInterval(meterTimerRef.current);
    setOutput({ frequency: 0, rms: 0 });
    setPlaying(false);
    await audio?.stop();
  };

  const connectMidi = async () => {
    if (!("requestMIDIAccess" in navigator)) {
      setMidiStatus("Web MIDI is unavailable in this browser");
      return;
    }
    try {
      const access = await navigator.requestMIDIAccess();
      midiAccessRef.current = access;
      midiControllersRef.current = [];
      relativeControllersRef.current.clear();
      const inputs = [...access.inputs.values()];
      if (inputs.length === 0) {
        setMidiStatus("No MIDI input found");
        return;
      }
      const attach = async (input: MIDIInput) => {
        await input.open();
        input.onmidimessage = (event) => {
          if (!event.data) return;
          const [status, controller, rawValue] = event.data;
          if ((status & 0xf0) !== 0xb0 || rawValue === undefined) {
            setMidiStatus(`${input.name ?? "MIDI input"} is sending MIDI, but the last message was not a knob CC`);
            return;
          }
          let knob = midiControllersRef.current.indexOf(controller);
          if (knob === -1 && midiControllersRef.current.length < 4) {
            midiControllersRef.current.push(controller);
            knob = midiControllersRef.current.length - 1;
          }
          if (knob === -1) return;
          if (rawValue === 1 || rawValue === 127) relativeControllersRef.current.add(controller);
          const relative = relativeControllersRef.current.has(controller);
          const delta = rawValue < 64 ? rawValue : rawValue - 128;
          const amount = rawValue / 127;
          setControls((current) => {
            if (relative) {
              if (knob === 0) return { ...current, sampleCount: Math.round(Math.max(8, Math.min(maximumSampleCount, current.sampleCount + delta * Math.max(1, maximumSampleCount / 256)))) };
              if (knob === 1) return { ...current, repeatsPerSecond: Math.max(0.01, Math.min(40, current.repeatsPerSecond * Math.pow(1.05, delta))) };
              if (knob === 2) return { ...current, cutoff: Math.round(Math.max(80, Math.min(2400, current.cutoff * Math.pow(1.04, delta)))) };
              if (knob === 3) return { ...current, resonance: Math.max(0.5, Math.min(18, current.resonance + delta * 0.1)) };
            }
            if (knob === 0) return { ...current, sampleCount: Math.round(8 + amount * (maximumSampleCount - 8)) };
            if (knob === 1) return { ...current, repeatsPerSecond: 0.01 * Math.pow(4000, amount) };
            if (knob === 2) return { ...current, cutoff: Math.round(80 * Math.pow(30, amount)) };
            if (knob === 3) return { ...current, resonance: 0.5 + amount * 17.5 };
            return current;
          });
          const learned = midiControllersRef.current.map((cc, index) => `K${index + 1}=CC${cc}`).join(" · ");
          setMidiStatus(`${input.name ?? "MIDI input"} · ${learned}${relative ? " · relative" : " · absolute"}${midiControllersRef.current.length < 4 ? " · move next knob" : ""}`);
        };
      };
      await Promise.all(inputs.map(attach));
      access.onstatechange = (event) => {
        if (event.port?.type === "input" && event.port.state === "connected") void attach(event.port as MIDIInput);
      };
      setMidiStatus(`${inputs.length} MIDI input${inputs.length === 1 ? "" : "s"} connected · move knobs 1–4 once, in order`);
    } catch (error) {
      setMidiStatus(error instanceof Error ? error.message : "MIDI connection failed");
    }
  };

  const start = async () => {
    if (playing) return stop();
    if (displayedSignal.sampleRate <= 0 || displayedSignal.samples.length < displayedSignal.sampleRate * 2) return;
    const run = ++runRef.current;
    setAudioError(null);
    setPlaying(true);
    try {
      const audio = await startSeismicAudio(() => ({ sampleRate: rateRef.current, samples: samplesRef.current }), {
        getControls: () => controlsRef.current,
        onTelemetry: setTelemetry,
      });
      if (run !== runRef.current) return void audio.stop();
      audioRef.current = audio;
      meterTimerRef.current = window.setInterval(() => setOutput(audio.measure()), 400);
    } catch (error) {
      if (run === runRef.current) { setPlaying(false); setAudioError(error instanceof Error ? error.message : "audio could not start"); }
    }
  };

  useEffect(() => () => {
    runRef.current += 1;
    window.clearInterval(meterTimerRef.current);
    if (midiAccessRef.current) midiAccessRef.current.onstatechange = null;
    for (const input of midiAccessRef.current?.inputs.values() ?? []) input.onmidimessage = null;
    void audioRef.current?.stop();
  }, []);

  return (
    <main className="instrument-page">
      <header className="instrument-header">
        <div>
          <span className="instrument-kicker">EarthScope · CO.BIRD.00.HHZ</span>
          <h1>Seismic Bass</h1>
          <p>Continuously loop the newest block of live seismic samples at a controllable repetition rate. The loop crossfades forward whenever new EarthScope data arrives.</p>
        </div>
        <div className="instrument-actions">
          <div className="instrument-output"><meter aria-label="Output level" max="1" min="0" value={outputMeter} /><span>{playing && output.frequency > 0 ? `peak ${Math.round(output.frequency)} Hz` : "peak —"}</span></div>
          <button onClick={connectMidi} type="button">connect MPK Mini</button>
          <button aria-pressed={playing} disabled={displayedSignal.samples.length < displayedSignal.sampleRate * 2} onClick={start} type="button">{playing ? "stop" : "play"}</button>
        </div>
      </header>
      {audioError ? <p className="instrument-error" role="alert">{audioError}</p> : null}
      <p aria-live="polite" className="midi-status">{midiStatus}</p>
      <div className="instrument-trace">
        {displayedSignal.samples.length > 0 ? <><WaveformCanvas label="Live waveform" samples={displayedSignal.samples} /><MappingOverlay sampleCount={controls.sampleCount} sampleRate={displayedSignal.sampleRate} samples={displayedSignal.samples} /></> : <span>{signal.status}</span>}
      </div>
      <section className="audition-mode" aria-label="Audition mode">
        <div><strong>source</strong><Info label="source mode">Sample loop repeats the highlighted block of recent seismic samples. Raw window loops the latest 30 seconds at its original timing.</Info></div>
        <button aria-pressed={controls.mode === "voice"} disabled={playing} onClick={() => setControls((value) => ({ ...value, mode: "voice" }))} type="button">sample loop</button>
        <button aria-pressed={controls.mode === "raw"} disabled={playing} onClick={() => setControls((value) => ({ ...value, mode: "raw" }))} type="button">raw 30s window</button>
      </section>
      <section className="instrument-controls" aria-label="Bass voice controls">
        {controls.mode === "voice" ? <>
          <label><span>samples in loop <Info label="samples in loop">The number of consecutive 100 Hz EarthScope samples in the active loop. At this station, 100 samples represent one second of ground motion. While playing, each incoming packet replaces this block with the newest samples using a short crossfade.</Info></span><output>{Math.min(controls.sampleCount, maximumSampleCount)} samples · {(Math.min(controls.sampleCount, maximumSampleCount) / Math.max(1, displayedSignal.sampleRate)).toFixed(2)} s</output><input max={maximumSampleCount} min="8" step="1" type="range" value={Math.min(controls.sampleCount, maximumSampleCount)} onChange={(event) => setControls((value) => ({ ...value, sampleCount: Number(event.target.value) }))} /></label>
          <label><span>repeats per second <Info label="repeats per second">In Internal mode, this continuously controls how many times the highlighted seismic block plays each second. The minimum 0.01 repeats once every 100 seconds. A future MIDI Clock mode will replace this with note divisions synchronized to clock tempo and phase.</Info></span><output>{controls.repeatsPerSecond.toFixed(2)} / s</output><input max="40" min="0.01" step="any" type="range" value={controls.repeatsPerSecond} onChange={(event) => setControls((value) => ({ ...value, repeatsPerSecond: Number(event.target.value) }))} /></label>
          <label><span>low-pass <Info label="low-pass filter">Reduces harmonics above this frequency. It shapes the seismic waveform but does not create the tone.</Info></span><output>{controls.cutoff} Hz</output><input max="2400" min="80" step="10" type="range" value={controls.cutoff} onChange={(event) => setControls((value) => ({ ...value, cutoff: Number(event.target.value) }))} /></label>
          <label><span>resonance <Info label="filter resonance">Emphasizes frequencies near the low-pass cutoff.</Info></span><output>{controls.resonance.toFixed(1)}</output><input max="18" min="0.5" step="0.5" type="range" value={controls.resonance} onChange={(event) => setControls((value) => ({ ...value, resonance: Number(event.target.value) }))} /></label>
        </> : <label><span>acceleration <Info label="raw acceleration">Playback speed for the untouched 30-second source window. ×1 preserves its original timing.</Info></span><output>×{controls.acceleration}</output><input max="96" min="1" step="1" type="range" value={controls.acceleration} onChange={(event) => setControls((value) => ({ ...value, acceleration: Number(event.target.value) }))} /></label>}
      </section>
      <details className="method-note" open><summary>What is—and is not—being generated</summary><p>The highlighted block contains the exact number of newest seismic samples shown above. It is centered, normalized, and repeated at the selected rate. As live packets arrive, the sound crossfades to the new block without stopping. Low-pass and resonance shape it; there is no synthesized oscillator or prerecorded bass sample.</p></details>
      <dl className="instrument-readout">
        <div><dt>stream</dt><dd>{signal.status}</dd></div><div><dt>station</dt><dd>CO.BIRD.00.HHZ · counts</dd></div><div><dt>latency</dt><dd>{displayedSignal.latency === null ? "—" : `${displayedSignal.latency.toFixed(1)} s`}</dd></div><div><dt>energy</dt><dd>{features.energy.toExponential(2)}</dd></div><div><dt>loop</dt><dd>{telemetry.sampleCount} samples · {telemetry.loopDuration.toFixed(2)} s source</dd></div><div><dt>playback</dt><dd>{controls.mode === "voice" ? `${telemetry.repeatsPerSecond.toFixed(2)} repeats/s` : `raw ×${controls.acceleration}`}</dd></div>
      </dl>
    </main>
  );
}
