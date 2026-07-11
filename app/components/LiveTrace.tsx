"use client";

import { AudifyButton } from "./AudifyButton";
import { WaveformCanvas } from "./WaveformCanvas";

interface LiveTraceProps {
  channel: string;
  latency: number | null;
  packets: number;
  sampleRate: number;
  samples: number[];
  status: string;
}

export function LiveTrace({
  channel,
  latency,
  packets,
  sampleRate,
  samples,
  status,
}: LiveTraceProps) {
  return (
    <>
      <div className="trace-frame">
        {samples.length > 0 ? (
          <WaveformCanvas samples={samples} />
        ) : (
          <div className="empty-trace">{status}</div>
        )}
      </div>
      <div className="trace-footer" aria-live="polite">
        <span className="status">{status}</span>
        <span>{channel}</span>
        <span>{sampleRate > 0 ? `${sampleRate} Hz` : "— Hz"}</span>
        <span>{latency === null ? "— s" : `${latency.toFixed(1)} s latency`}</span>
        <span>{packets} packets</span>
        <AudifyButton sampleRate={sampleRate} samples={samples} />
      </div>
    </>
  );
}
