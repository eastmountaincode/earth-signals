"use client";

interface AudifyButtonProps {
  samples: number[];
  sampleRate: number;
}

export function AudifyButton({ samples, sampleRate }: AudifyButtonProps) {
  const play = async () => {
    if (samples.length < 2 || sampleRate <= 0) return;

    const AudioContextClass = window.AudioContext;
    const context = new AudioContextClass();
    await context.resume();

    const windowLength = Math.min(samples.length, Math.round(sampleRate * 30));
    const selection = samples.slice(-windowLength);
    const mean = selection.reduce((sum, value) => sum + value, 0) / selection.length;
    const centered = selection.map((value) => value - mean);
    const peak = centered.reduce((maximum, value) => Math.max(maximum, Math.abs(value)), 1);
    const playbackRate = Math.max(3000, sampleRate * 32);
    const buffer = context.createBuffer(1, centered.length, playbackRate);
    const channel = buffer.getChannelData(0);
    const fadeLength = Math.min(128, Math.floor(channel.length / 4));

    for (let index = 0; index < channel.length; index += 1) {
      let fade = 1;
      if (index < fadeLength) fade = index / fadeLength;
      if (index >= channel.length - fadeLength) fade = (channel.length - index - 1) / fadeLength;
      channel[index] = (centered[index] / peak) * 0.55 * Math.max(0, fade);
    }

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.addEventListener("ended", () => void context.close(), { once: true });
    source.start();
  };

  return (
    <button disabled={sampleRate <= 0 || samples.length < sampleRate} onClick={play} type="button">
      hear 30 s ×32
    </button>
  );
}
