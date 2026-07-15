"use client";

import { useMemo } from "react";
import { recent } from "./signal";

export function MappingOverlay({ sampleCount, sampleRate, samples }: { sampleCount: number; sampleRate: number; samples: number[] }) {
  const selected = useMemo(() => {
    const values = recent(samples, sampleRate, 120);
    if (values.length === 0) return null;
    const count = Math.max(1, Math.min(Math.round(sampleCount), values.length));
    return { start: (values.length - count) / values.length, width: count / values.length };
  }, [sampleCount, sampleRate, samples]);

  if (!selected) return null;
  return (
    <svg aria-hidden="true" className="instrument-overlay voice" preserveAspectRatio="none" viewBox="0 0 1000 100">
      <rect height="100" width={selected.width * 1000} x={selected.start * 1000} y="0" />
    </svg>
  );
}
