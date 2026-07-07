import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { alertsApi, machinesApi, reportsApi } from "../api/client";
import type { Alert, Kpis, Machine } from "../api/types";
import { HealthBar, StatCard, StatusBadge, usePageTitle } from "../components/ui";
import type { TelemetryState } from "../hooks/useTelemetry";

const STATUS_COLORS: Record<string, string> = {
  healthy: "#22c55e",
  degraded: "#f59e0b",
  critical: "#ef4444",
  offline: "#64748b",
};

export default function Dashboard({ telemetry }: { telemetry: TelemetryState }) {
  usePageTitle("Factory Overview");
  const [kpis, setKpis] = useState<Kpis | null>(null);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);

  useEffect(() => {
    const load = () => {
      reportsApi.kpis().then(setKpis).catch(() => {});
      machinesApi.list().then(setMachines).catch(() => {});
      alertsApi.list().then((a) => setAlerts(a.slice(0, 6))).catch(() => {});
    };
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);

  // Merge live health scores from the websocket over the REST snapshot.
  const merged = machines.map((m) => {
    const live = telemetry.machines[m.id];
    return live ? { ...m, health_score: live.health_score, status: live.status } : m;
  });

  const pieData = kpis
    ? [
        { name: "Healthy", value: kpis.healthy, key: "healthy" },
        { name: "Degraded", value: kpis.degraded, key: "degraded" },
        { name: "Critical", value: kpis.critical, key: "critical" },
        { name: "Offline", value: kpis.offline, key: "offline" },
      ].filter((d) => d.value > 0)
    : [];

  return (
    <>
      <div className="grid cols-4 mb">
        <StatCard label="Overall OEE" value={kpis ? `${kpis.oee}%` : "—"} sub="Availability × Perf × Quality" />
        <StatCard label="Avg Health" value={kpis ? `${kpis.avg_health}%` : "—"} sub={`${kpis?.total_machines ?? 0} assets monitored`} />
        <StatCard label="Throughput" value={kpis ? `${kpis.throughput_units_hour}` : "—"} sub="units / hour" />
        <StatCard label="Active Alerts" value={kpis?.active_alerts ?? "—"} sub="unacknowledged" />
      </div>

      <div className="grid cols-3 mb">
        <div className="card">
          <div className="spread mb">
            <h3>Asset Health</h3>
            <Link to="/machines" className="tag">View all →</Link>
          </div>
          <table>
            <thead>
              <tr>
                <th>Machine</th>
                <th>Status</th>
                <th style={{ width: "35%" }}>Health</th>
              </tr>
            </thead>
            <tbody>
              {merged.slice(0, 8).map((m) => (
                <tr key={m.id}>
                  <td>
                    <Link to={`/machines/${m.id}`}>{m.name}</Link>
                  </td>
                  <td><StatusBadge status={m.status} /></td>
                  <td>
                    <div className="row">
                      <div style={{ flex: 1 }}><HealthBar value={m.health_score} /></div>
                      <span className="small muted" style={{ width: 34 }}>{m.health_score.toFixed(0)}%</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <h3 className="mb">Fleet Status</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3}>
                {pieData.map((d) => (
                  <Cell key={d.key} fill={STATUS_COLORS[d.key]} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ background: "#16203a", border: "1px solid #26324f", borderRadius: 8 }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="row" style={{ flexWrap: "wrap", gap: "0.6rem", justifyContent: "center" }}>
            {pieData.map((d) => (
              <span key={d.key} className="small muted">
                <span style={{ color: STATUS_COLORS[d.key] }}>●</span> {d.name}: {d.value}
              </span>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="spread mb">
            <h3>Recent Alerts</h3>
            <Link to="/alerts" className="tag">View all →</Link>
          </div>
          {alerts.length === 0 && <div className="muted small">No alerts yet — telemetry is nominal.</div>}
          {alerts.map((a) => (
            <div key={a.id} className="mb" style={{ borderBottom: "1px solid var(--border)", paddingBottom: "0.5rem" }}>
              <div className="row spread">
                <span className={`badge ${a.severity}`}>{a.severity}</span>
                <span className="tag">{new Date(a.created_at).toLocaleTimeString()}</span>
              </div>
              <div className="small" style={{ marginTop: 4 }}>{a.title}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="spread mb">
          <h3>Energy Today</h3>
          <Link to="/energy" className="tag">Energy analytics →</Link>
        </div>
        <div className="value" style={{ fontSize: "2rem", fontWeight: 750 }}>
          {kpis ? `${kpis.energy_kwh_today.toLocaleString()} kWh` : "—"}
        </div>
        <div className="muted small">Estimated consumption across all lines in the last 24h.</div>
      </div>
    </>
  );
}
