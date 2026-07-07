import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { reportsApi } from "../api/client";
import type { Kpis } from "../api/types";
import { StatCard, usePageTitle } from "../components/ui";

interface Summary {
  generated_at: string;
  kpis: Kpis;
  worst_assets: { name: string; health: number; status: string; rul_days: number }[];
  recent_alerts: { title: string; severity: string; created_at: string }[];
}

export default function Reports() {
  usePageTitle("Reports & KPIs");
  const [summary, setSummary] = useState<Summary | null>(null);

  useEffect(() => {
    reportsApi.summary().then(setSummary).catch(() => {});
  }, []);

  if (!summary) return <div className="muted">Loading report…</div>;
  const k = summary.kpis;

  return (
    <>
      <div className="row spread mb">
        <p className="muted" style={{ margin: 0 }}>Executive KPI report · generated {new Date(summary.generated_at).toLocaleString()}</p>
        <button className="ghost sm" onClick={() => window.print()}>Print / Export PDF</button>
      </div>

      <div className="grid cols-4 mb">
        <StatCard label="OEE" value={`${k.oee}%`} />
        <StatCard label="Avg Health" value={`${k.avg_health}%`} />
        <StatCard label="Throughput" value={`${k.throughput_units_hour}/h`} />
        <StatCard label="Energy (24h)" value={`${k.energy_kwh_today.toLocaleString()} kWh`} />
      </div>

      <div className="grid cols-2">
        <div className="card">
          <h3 className="mb">Assets Needing Attention</h3>
          <table>
            <thead><tr><th>Machine</th><th>Health</th><th>RUL</th><th>Status</th></tr></thead>
            <tbody>
              {summary.worst_assets.map((a, i) => (
                <tr key={i}>
                  <td>{a.name}</td>
                  <td>{a.health.toFixed(0)}%</td>
                  <td className="muted">{a.rul_days.toFixed(0)}d</td>
                  <td><span className={`badge ${a.status}`}>{a.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <div className="spread mb">
            <h3>Recent Alerts</h3>
            <Link to="/alerts" className="tag">All alerts →</Link>
          </div>
          <table>
            <thead><tr><th>Severity</th><th>Title</th><th>Time</th></tr></thead>
            <tbody>
              {summary.recent_alerts.map((a, i) => (
                <tr key={i}>
                  <td><span className={`badge ${a.severity}`}>{a.severity}</span></td>
                  <td className="small">{a.title}</td>
                  <td className="small muted">{new Date(a.created_at).toLocaleTimeString()}</td>
                </tr>
              ))}
              {summary.recent_alerts.length === 0 && (
                <tr><td colSpan={3} className="muted small">No alerts.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
