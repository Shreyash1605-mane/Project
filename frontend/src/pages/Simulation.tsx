import { useEffect, useState } from "react";
import { linesApi, simulationApi } from "../api/client";
import type { Line, SimulationResult } from "../api/types";
import { StatCard, usePageTitle } from "../components/ui";

export default function Simulation() {
  usePageTitle("What-if Simulation");
  const [lines, setLines] = useState<Line[]>([]);
  const [lineId, setLineId] = useState<number | null>(null);
  const [multiplier, setMultiplier] = useState(1.2);
  const [downtime, setDowntime] = useState(0);
  const [added, setAdded] = useState(0);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    linesApi.list().then((l) => {
      setLines(l);
      if (l.length) setLineId(l[0].id);
    });
  }, []);

  async function run() {
    if (!lineId) return;
    setBusy(true);
    setErr("");
    try {
      const r = await simulationApi.run({
        name: "scenario",
        line_id: lineId,
        throughput_multiplier: multiplier,
        downtime_hours: downtime,
        added_machines: added,
      });
      setResult(r);
    } catch {
      setErr("Simulation failed or you lack permission (planner/manager/executive).");
    } finally {
      setBusy(false);
    }
  }

  const delta = result ? result.projected_throughput - result.baseline_throughput : 0;

  return (
    <>
      <p className="muted mb">Model production scenarios against the digital twin — adjust demand, downtime, and capacity to predict throughput, bottlenecks, and energy.</p>
      <div className="grid cols-3">
        <div className="card">
          <h3 className="mb">Scenario Inputs</h3>
          <div className="field">
            <label>Production line</label>
            <select value={lineId ?? ""} onChange={(e) => setLineId(Number(e.target.value))}>
              {lines.map((l) => (
                <option key={l.id} value={l.id}>{l.name} (target {l.target_throughput}/h)</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Demand multiplier: {multiplier.toFixed(2)}×</label>
            <input type="range" min={0.5} max={2} step={0.05} value={multiplier} onChange={(e) => setMultiplier(Number(e.target.value))} />
          </div>
          <div className="field">
            <label>Planned downtime: {downtime}h</label>
            <input type="range" min={0} max={12} step={1} value={downtime} onChange={(e) => setDowntime(Number(e.target.value))} />
          </div>
          <div className="field">
            <label>Additional machines: {added}</label>
            <input type="range" min={0} max={5} step={1} value={added} onChange={(e) => setAdded(Number(e.target.value))} />
          </div>
          <button onClick={run} disabled={busy} style={{ width: "100%" }}>{busy ? "Simulating…" : "Run simulation"}</button>
          {err && <div className="error" style={{ marginTop: 8 }}>{err}</div>}
        </div>

        <div style={{ gridColumn: "span 2" }}>
          {!result && <div className="card muted">Configure a scenario and run it to see projected outcomes.</div>}
          {result && (
            <>
              <div className="grid cols-3 mb">
                <StatCard
                  label="Projected Throughput"
                  value={`${result.projected_throughput}/h`}
                  sub={`${delta >= 0 ? "+" : ""}${delta.toFixed(1)} vs target ${result.baseline_throughput}`}
                />
                <StatCard label="Utilization" value={`${(result.utilization * 100).toFixed(0)}%`} />
                <StatCard label="Energy (24h)" value={`${result.energy_kwh} kWh`} />
              </div>
              <div className="card">
                <h3 className="mb">Analysis</h3>
                <div className="mb">
                  <span className="muted small">Predicted bottleneck: </span>
                  <span className="badge critical">{result.bottleneck_machine ?? "none"}</span>
                </div>
                <ul style={{ margin: 0, paddingLeft: "1.1rem", lineHeight: 1.7 }}>
                  {result.notes.map((n, i) => (
                    <li key={i} className="small">{n}</li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
