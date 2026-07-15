"use client";

import { useEffect, useRef } from "react";

interface WaveformCanvasProps {
  label?: string;
  samples: number[];
}

export function WaveformCanvas({ label = "Live waveform", samples }: WaveformCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      const width = Math.max(1, Math.floor(rect.width * ratio));
      const height = Math.max(1, Math.floor(rect.height * ratio));

      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      const context = canvas.getContext("2d");
      if (!context) return;

      context.fillStyle = "#171715";
      context.fillRect(0, 0, width, height);
      context.strokeStyle = "#373631";
      context.lineWidth = ratio;
      context.beginPath();
      context.moveTo(0, height / 2);
      context.lineTo(width, height / 2);
      context.stroke();

      if (samples.length < 2) return;

      let mean = 0;
      for (const value of samples) mean += value;
      mean /= samples.length;

      let peak = 1;
      for (const value of samples) peak = Math.max(peak, Math.abs(value - mean));

      const columns = Math.min(width, samples.length);
      const samplesPerColumn = samples.length / columns;
      const amplitude = height * 0.44;

      context.strokeStyle = "#f1f0ea";
      context.lineWidth = Math.max(1, ratio);
      context.beginPath();

      for (let x = 0; x < columns; x += 1) {
        const start = Math.floor(x * samplesPerColumn);
        const end = Math.max(start + 1, Math.floor((x + 1) * samplesPerColumn));
        let low = Infinity;
        let high = -Infinity;

        for (let index = start; index < end && index < samples.length; index += 1) {
          const normalized = (samples[index] - mean) / peak;
          low = Math.min(low, normalized);
          high = Math.max(high, normalized);
        }

        const px = x + 0.5;
        context.moveTo(px, height / 2 - high * amplitude);
        context.lineTo(px, height / 2 - low * amplitude);
      }

      context.stroke();
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [samples]);

  return <canvas ref={canvasRef} aria-label={label} data-testid="waveform" role="img" />;
}
