import { useEffect, useState } from "react";
import { Line, LineChart, ResponsiveContainer, YAxis } from "recharts";
import { machinesApi } from "../api/client";
import type { Machine } from "../api/types";
import { HealthBar, StatusBadge, healthColor, usePageTitle } from "../components/ui";
import type { TelemetryState } from "../hooks/useTelemetry";

export default function LiveMonitoring({ telemetry }: { telemetry: TelemetryState }) {
  usePageTitle("Live Monitoring");
  const [machines, setMachines] = useState<Machine[]>([]);

  useEffect(() => {
    machinesApi.list().then(setMachines).catch(() => {});
  }, []);

  return (
    <>
      <p className="muted mb">
        Real-time telemetry streamed over WebSocket. Each card updates as the digital twin ingests new sensor readings.
      </p>
      <div className="grid cols-3">
        {machines.map((m) => {
          const live = telemetry.machines[m.id];
          const health = live?.health_score ?? m.health_score;
          const status = live?.status ?? m.status;
          const hist = (telemetry.history[m.id] ?? []).map((v, i) => ({ i, v }));
          return (
            <div key={m.id} className="card">
              <div className="spread mb">
                <div>
                  <h3 style={{ fontSize: "0.95rem" }}>{m.name}</h3>
                  <div className="tag">{m.asset_type}</div>
                </div>
                <StatusBadge status={status} />
              </div>

              <div style={{ height: 60 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={hist}>
                    <YAxis domain={[0, 100]} hide />
                    <Line type="monotone" dataKey="v" stroke={healthColor(health)} strokeWidth={2} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="row spread" style={{ margin: "0.4rem 0 0.6rem" }}>
                <span className="small muted">Health</span>
                <span style={{ fontWeight: 700, color: healthColor(health) }}>{health.toFixed(0)}%</span>
              </div>
              <HealthBar value={health} />

              <div className="grid cols-2" style={{ marginTop: "0.8rem", gap: "0.4rem" }}>
                {(live?.readings ?? []).map((r) => (
                  <div key={r.sensor_id} className="pill" style={{ display: "flex", justifyContent: "space-between" }}>
                    <span className="muted">{r.metric}</span>
                    <span style={{ color: r.value >= r.crit ? "var(--critical)" : r.value >= r.warn ? "var(--degraded)" : "var(--text)" }}>
                      {r.value}
                      {r.unit}
                    </span>
                  </div>
                ))}
                {!live && <span className="small muted">Awaiting first reading…</span>}
              </div>

              {live && (
                <div className="small muted" style={{ marginTop: "0.7rem" }}>
                  RUL ~{live.rul_days.toFixed(0)}d · failure risk {(live.failure_probability * 100).toFixed(0)}%
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
