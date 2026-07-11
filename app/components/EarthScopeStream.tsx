"use client";

import { useEffect, useState } from "react";
import { LiveTrace } from "./LiveTrace";

interface EarthScopeStreamProps {
  channel: string;
  matchPattern: string;
}

const MAX_SAMPLES = 12_000;

export function EarthScopeStream({ channel, matchPattern }: EarthScopeStreamProps) {
  const [samples, setSamples] = useState<number[]>([]);
  const [sampleRate, setSampleRate] = useState(0);
  const [latency, setLatency] = useState<number | null>(null);
  const [packets, setPackets] = useState(0);
  const [status, setStatus] = useState("connecting");

  useEffect(() => {
    let cancelled = false;
    let connection: { close: () => void; endStream: () => unknown } | null = null;

    const connect = async () => {
      try {
        const seismic = await import("seisplotjs");
        if (cancelled) return;

        const onPacket = (packet: { isMiniseed: () => boolean; asMiniseed: () => unknown }) => {
          if (cancelled || !packet.isMiniseed()) return;
          const segment = seismic.miniseed.createSeismogramSegment(
            packet.asMiniseed() as Parameters<typeof seismic.miniseed.createSeismogramSegment>[0],
          );
          const values = Array.from(segment.y);

          setSampleRate(segment.sampleRate);
          setLatency(Math.max(0, Date.now() - segment.end.toMillis()) / 1000);
          setPackets((value) => value + 1);
          setSamples((current) => current.concat(values).slice(-MAX_SAMPLES));
          setStatus("live");
        };

        const onError = (error: Error) => {
          if (!cancelled) setStatus(error.message || "connection error");
        };

        const liveConnection = new seismic.datalink.DataLinkConnection(
          "wss://rtserve.earthscope.org/datalink",
          onPacket,
          onError,
        );
        connection = liveConnection;

        await liveConnection.connect();
        await liveConnection.match(matchPattern);
        await liveConnection.positionAfter(seismic.luxon.DateTime.utc().minus({ seconds: 30 }));
        await liveConnection.stream();
      } catch (error) {
        if (!cancelled) {
          setStatus(error instanceof Error ? error.message : "connection error");
        }
      }
    };

    void connect();
    return () => {
      cancelled = true;
      try {
        connection?.endStream();
        connection?.close();
      } catch {
        // The socket may already be closed.
      }
    };
  }, [matchPattern]);

  return (
    <LiveTrace
      channel={channel}
      latency={latency}
      packets={packets}
      sampleRate={sampleRate}
      samples={samples}
      status={status}
    />
  );
}
