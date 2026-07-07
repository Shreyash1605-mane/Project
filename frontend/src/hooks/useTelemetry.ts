import { useEffect, useRef, useState } from "react";
import type { MachineUpdate, TelemetryBatch } from "../api/types";

/**
 * Subscribes to the backend WebSocket telemetry stream and keeps the latest
 * per-machine update plus a small rolling history for sparklines.
 */
export function useTelemetry(historyLen = 30) {
  const [machines, setMachines] = useState<Record<number, MachineUpdate>>({});
  const [history, setHistory] = useState<Record<number, number[]>>({});
  const [connected, setConnected] = useState(false);
  const [lastTs, setLastTs] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const proto = window.location.protocol === "https:" ? "wss" : "ws";
    const ws = new WebSocket(`${proto}://${window.location.host}/ws/telemetry`);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      ws.send("hello");
    };
    ws.onclose = () => setConnected(false);
    ws.onmessage = (evt) => {
      const batch: TelemetryBatch = JSON.parse(evt.data);
      if (batch.type !== "telemetry_batch") return;
      setLastTs(batch.ts);
      setMachines((prev) => {
        const next = { ...prev };
        for (const m of batch.machines) next[m.machine_id] = m;
        return next;
      });
      setHistory((prev) => {
        const next = { ...prev };
        for (const m of batch.machines) {
          const arr = next[m.machine_id] ? [...next[m.machine_id]] : [];
          arr.push(m.health_score);
          if (arr.length > historyLen) arr.shift();
          next[m.machine_id] = arr;
        }
        return next;
      });
    };

    return () => ws.close();
  }, [historyLen]);

  return { machines, history, connected, lastTs };
}

export type TelemetryState = ReturnType<typeof useTelemetry>;
