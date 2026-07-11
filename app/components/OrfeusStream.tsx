"use client";

import { useEffect, useState } from "react";
import { LiveTrace } from "./LiveTrace";

interface OrfeusMessage {
  data?: number[];
  end?: number;
  id?: string;
  sampleRate?: number;
  stations?: string[];
}

const STATION = "NL.HGN";
const MAX_SAMPLES = 12_000;

export function OrfeusStream() {
  const [samples, setSamples] = useState<number[]>([]);
  const [sampleRate, setSampleRate] = useState(0);
  const [latency, setLatency] = useState<number | null>(null);
  const [packets, setPackets] = useState(0);
  const [channel, setChannel] = useState(`${STATION} · vertical`);
  const [status, setStatus] = useState("connecting");

  useEffect(() => {
    let cancelled = false;
    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;

    const connect = () => {
      socket = new WebSocket("wss://www.orfeus-eu.org/websocket/");

      socket.addEventListener("message", (event) => {
        const message = JSON.parse(String(event.data)) as OrfeusMessage;

        if (message.stations?.includes(STATION)) {
          socket?.send(JSON.stringify({ subscribe: STATION }));
          return;
        }

        if (!message.id || !message.data || !message.id.endsWith("Z")) return;

        setChannel(message.id);
        setSampleRate(message.sampleRate ?? 0);
        setLatency(message.end ? Math.max(0, Date.now() - message.end) / 1000 : null);
        setPackets((value) => value + 1);
        setSamples((current) => current.concat(message.data ?? []).slice(-MAX_SAMPLES));
        setStatus("live");
      });

      socket.addEventListener("error", () => setStatus("connection error"));
      socket.addEventListener("close", () => {
        if (cancelled) return;
        setStatus("reconnecting");
        reconnectTimer = window.setTimeout(connect, 2000);
      });
    };

    connect();
    return () => {
      cancelled = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ unsubscribe: STATION }));
      }
      socket?.close();
    };
  }, []);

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
