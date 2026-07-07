import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { machinesApi, maintenanceApi, telemetryApi } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import type { MachineDetail as MD, Sensor } from "../api/types";
import { HealthBar, Loading, StatusBadge, usePageTitle } from "../components/ui";

interface Anomaly { ts: string; value: number; score: number; reason: string }

export default function MachineDetail() {
  const { id } = useParams();
  const machineId = Number(id);
  const { user } = useAuth();
  const [machine, setMachine] = useState<MD | null>(null);
  const [sensor, setSensor] = useState<Sensor | null>(null);
  const [series, setSeries] = useState<{ ts: string; value: number }[]>([]);
  const [forecast, setForecast] = useState<number[]>([]);
  const [anomalies, setAnomalies] = useState<Anomaly[]>([]);
  const [msg, setMsg] = useState("");

  usePageTitle(machine ? machine.name : "Asset");

  useEffect(() => {
    machinesApi.get(machineId).then((m) => {
      setMachine(m);
      if (m.sensors.length) setSensor(m.sensors[0]);
    });
  }, [machineId]);

  useEffect(() => {
    if (!sensor) return;
    const load = () => {
      telemetryApi.sensorHistory(sensor.id, 80).then((rows: any[]) => setSeries(rows.map((r) => ({ ts: r.ts, value: r.value }))));
      telemetryApi.forecast(sensor.id, 12).then((r: any) => setForecast(r.forecast));
      telemetryApi.anomalies(sensor.id).then((r: any) => setAnomalies(r.anomalies));
    };
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [sensor]);

  async function schedule(kind: string) {
    setMsg("");
    try {
      await maintenanceApi.create({ machine_id: machineId, kind, description: `${kind} triggered from asset view` });
      setMsg(`${kind} maintenance scheduled.`);
    } catch {
      setMsg("You do not have permission to schedule maintenance.");
    }
  }

  if (!machine) return <Loading />;

  const chartData = [
    ...series.map((s, i) => ({ i, actual: s.value })),
    ...forecast.map((v, i) => ({ i: series.length + i, forecast: v })),
  ];

  const canMaintain = user && ["maintenance", "manager", "planner", "admin"].includes(user.role);

  return (
    <>
      <div className="row spread mb">
        <Link to="/machines" className="tag">← Back to assets</Link>
        <StatusBadge status={machine.status} />
      </div>

      <div className="grid cols-4 mb">
        <div className="card stat">
          <div className="label">Health</div>
          <div className="value">{machine.health_score.toFixed(0)}%</div>
          <HealthBar value={machine.health_score} />
        </div>
        <div className="card stat">
          <div className="label">Remaining Useful Life</div>
          <div className="value">{machine.rul_days.toFixed(0)}d</div>
          <div className="sub">AI RUL estimate</div>
        </div>
        <div className="card stat">
          <div className="label">Asset Type</div>
          <div className="value" style={{ fontSize: "1.2rem" }}>{machine.asset_type}</div>
          <div className="sub">{machine.sensors.length} sensors</div>
        </div>
        <div className="card">
          <div className="label mb">Maintenance</div>
          {canMaintain ? (
            <div className="row" style={{ gap: "0.4rem", flexWrap: "wrap" }}>
              <button className="sm" onClick={() => schedule("preventive")}>Schedule preventive</button>
              <button className="sm ghost" onClick={() => schedule("corrective")}>Corrective</button>
            </div>
          ) : (
            <div className="muted small">Read-only for your role.</div>
          )}
          {msg && <div className="small" style={{ marginTop: 8, color: "var(--accent-2)" }}>{msg}</div>}
        </div>
      </div>

      <div className="card mb">
        <div className="spread mb">
          <h3>Sensor Telemetry & Forecast</h3>
          <select style={{ width: 200 }} value={sensor?.id} onChange={(e) => setSensor(machine.sensors.find((s) => s.id === Number(e.target.value)) ?? null)}>
            {machine.sensors.map((s) => (
              <option key={s.id} value={s.id}>{s.metric} ({s.unit})</option>
            ))}
          </select>
        </div>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData}>
            <CartesianGrid stroke="#26324f" strokeDasharray="3 3" />
            <XAxis dataKey="i" stroke="#8ea0c0" tick={{ fontSize: 11 }} />
            <YAxis stroke="#8ea0c0" tick={{ fontSize: 11 }} />
            <Tooltip contentStyle={{ background: "#16203a", border: "1px solid #26324f", borderRadius: 8 }} />
            {sensor && <ReferenceLine y={sensor.warn_threshold} stroke="#f59e0b" strokeDasharray="4 4" label={{ value: "warn", fill: "#f59e0b", fontSize: 10 }} />}
            {sensor && <ReferenceLine y={sensor.crit_threshold} stroke="#ef4444" strokeDasharray="4 4" label={{ value: "crit", fill: "#ef4444", fontSize: 10 }} />}
            <Line type="monotone" dataKey="actual" stroke="#3aa0ff" strokeWidth={2} dot={false} isAnimationActive={false} name="Actual" />
            <Line type="monotone" dataKey="forecast" stroke="#6ee7b7" strokeWidth={2} strokeDasharray="5 5" dot={false} isAnimationActive={false} name="Forecast" />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="card">
        <h3 className="mb">Detected Anomalies (Explainable AI)</h3>
        {anomalies.length === 0 && <div className="muted small">No anomalies detected in the recent window.</div>}
        {anomalies.length > 0 && (
          <table>
            <thead>
              <tr><th>Time</th><th>Value</th><th>Score</th><th>Explanation</th></tr>
            </thead>
            <tbody>
              {anomalies.slice(-8).reverse().map((a, i) => (
                <tr key={i}>
                  <td className="muted">{new Date(a.ts).toLocaleTimeString()}</td>
                  <td>{a.value}</td>
                  <td><span className="badge warning">{a.score.toFixed(2)}</span></td>
                  <td className="small">{a.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
