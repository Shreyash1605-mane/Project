import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { linesApi, machinesApi } from "../api/client";
import type { Line, Machine } from "../api/types";
import { HealthBar, StatusBadge, usePageTitle } from "../components/ui";
import type { TelemetryState } from "../hooks/useTelemetry";

export default function Machines({ telemetry }: { telemetry: TelemetryState }) {
  usePageTitle("Assets");
  const [machines, setMachines] = useState<Machine[]>([]);
  const [lines, setLines] = useState<Line[]>([]);
  const [lineFilter, setLineFilter] = useState<number | "all">("all");

  useEffect(() => {
    machinesApi.list().then(setMachines).catch(() => {});
    linesApi.list().then(setLines).catch(() => {});
  }, []);

  const lineName = (id: number) => lines.find((l) => l.id === id)?.name ?? `Line ${id}`;
  const filtered = machines.filter((m) => lineFilter === "all" || m.line_id === lineFilter);

  return (
    <>
      <div className="row spread mb">
        <p className="muted" style={{ margin: 0 }}>Digital-twin asset registry across all production lines.</p>
        <div style={{ width: 200 }}>
          <select value={lineFilter} onChange={(e) => setLineFilter(e.target.value === "all" ? "all" : Number(e.target.value))}>
            <option value="all">All lines</option>
            {lines.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Machine</th>
              <th>Type</th>
              <th>Line</th>
              <th>Status</th>
              <th style={{ width: "22%" }}>Health</th>
              <th>RUL</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((m) => {
              const live = telemetry.machines[m.id];
              const health = live?.health_score ?? m.health_score;
              const status = live?.status ?? m.status;
              const rul = live?.rul_days ?? m.rul_days;
              return (
                <tr key={m.id}>
                  <td><Link to={`/machines/${m.id}`}>{m.name}</Link></td>
                  <td className="muted">{m.asset_type}</td>
                  <td className="muted">{lineName(m.line_id)}</td>
                  <td><StatusBadge status={status} /></td>
                  <td>
                    <div className="row">
                      <div style={{ flex: 1 }}><HealthBar value={health} /></div>
                      <span className="small muted" style={{ width: 34 }}>{health.toFixed(0)}%</span>
                    </div>
                  </td>
                  <td className="muted">{rul.toFixed(0)}d</td>
                  <td><Link className="tag" to={`/machines/${m.id}`}>Details →</Link></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
