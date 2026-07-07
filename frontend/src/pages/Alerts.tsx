import { useEffect, useState } from "react";
import { alertsApi } from "../api/client";
import type { Alert } from "../api/types";
import { SeverityBadge, usePageTitle } from "../components/ui";

export default function Alerts() {
  usePageTitle("Alerts");
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [filter, setFilter] = useState<"all" | "open">("open");

  const load = () => {
    alertsApi.list(filter === "open" ? false : undefined).then(setAlerts).catch(() => {});
  };
  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  async function ack(id: number) {
    await alertsApi.ack(id);
    load();
  }

  return (
    <>
      <div className="row spread mb">
        <p className="muted" style={{ margin: 0 }}>Threshold and anomaly-based alerts (Email / SMS / Web channels in production).</p>
        <div style={{ width: 180 }}>
          <select value={filter} onChange={(e) => setFilter(e.target.value as "all" | "open")}>
            <option value="open">Unacknowledged</option>
            <option value="all">All alerts</option>
          </select>
        </div>
      </div>

      <div className="card">
        <table>
          <thead>
            <tr><th>Severity</th><th>Title</th><th>Detail</th><th>Time</th><th></th></tr>
          </thead>
          <tbody>
            {alerts.map((a) => (
              <tr key={a.id}>
                <td><SeverityBadge severity={a.severity} /></td>
                <td>{a.title}</td>
                <td className="small muted">{a.message}</td>
                <td className="small muted">{new Date(a.created_at).toLocaleTimeString()}</td>
                <td>{!a.acknowledged && <button className="sm ghost" onClick={() => ack(a.id)}>Ack</button>}</td>
              </tr>
            ))}
            {alerts.length === 0 && (
              <tr><td colSpan={5} className="muted small" style={{ textAlign: "center", padding: "1.5rem" }}>No alerts to show.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
