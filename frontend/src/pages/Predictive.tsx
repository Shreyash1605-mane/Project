import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { maintenanceApi, predictionsApi } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import type { Maintenance, Prediction } from "../api/types";
import { HealthBar, usePageTitle } from "../components/ui";

function riskBadge(p: number) {
  if (p >= 0.6) return <span className="badge critical">high</span>;
  if (p >= 0.3) return <span className="badge warning">medium</span>;
  return <span className="badge healthy">low</span>;
}

export default function Predictive() {
  usePageTitle("Predictive Maintenance");
  const { user } = useAuth();
  const [preds, setPreds] = useState<Prediction[]>([]);
  const [records, setRecords] = useState<Maintenance[]>([]);

  const canAct = user && ["maintenance", "manager", "planner", "admin"].includes(user.role);

  const load = () => {
    predictionsApi.list().then(setPreds).catch(() => {});
    maintenanceApi.list().then(setRecords).catch(() => {});
  };
  useEffect(() => {
    load();
    const t = setInterval(() => predictionsApi.list().then(setPreds).catch(() => {}), 6000);
    return () => clearInterval(t);
  }, []);

  async function act(id: number, kind: "approve" | "complete") {
    if (kind === "approve") await maintenanceApi.approve(id);
    else await maintenanceApi.complete(id);
    load();
  }

  return (
    <>
      <p className="muted mb">AI-ranked failure risk per asset with Remaining-Useful-Life (RUL) and recommended actions.</p>

      <div className="card mb">
        <h3 className="mb">Failure Risk Ranking</h3>
        <table>
          <thead>
            <tr>
              <th>Machine</th>
              <th style={{ width: "16%" }}>Health</th>
              <th>RUL</th>
              <th>30-day Risk</th>
              <th></th>
              <th>Recommended Action</th>
            </tr>
          </thead>
          <tbody>
            {preds.map((p) => (
              <tr key={p.machine_id}>
                <td><Link to={`/machines/${p.machine_id}`}>{p.machine_name}</Link></td>
                <td>
                  <div className="row">
                    <div style={{ flex: 1 }}><HealthBar value={p.health_score} /></div>
                    <span className="small muted" style={{ width: 32 }}>{p.health_score.toFixed(0)}%</span>
                  </div>
                </td>
                <td className="muted">{p.rul_days.toFixed(0)}d</td>
                <td>{(p.failure_probability * 100).toFixed(0)}%</td>
                <td>{riskBadge(p.failure_probability)}</td>
                <td className="small muted">{p.recommended_action}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3 className="mb">Maintenance Work Orders</h3>
        {records.length === 0 && <div className="muted small">No maintenance scheduled. Schedule from an asset's detail page.</div>}
        {records.length > 0 && (
          <table>
            <thead>
              <tr><th>#</th><th>Machine</th><th>Kind</th><th>Status</th><th>Scheduled</th><th></th></tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.id}>
                  <td className="muted">{r.id}</td>
                  <td><Link to={`/machines/${r.machine_id}`}>#{r.machine_id}</Link></td>
                  <td className="muted">{r.kind}</td>
                  <td>
                    <span className={`badge ${r.status === "completed" ? "healthy" : r.status === "approved" ? "info" : "warning"}`}>{r.status}</span>
                  </td>
                  <td className="muted small">{new Date(r.scheduled_for).toLocaleDateString()}</td>
                  <td>
                    {canAct && r.status === "scheduled" && <button className="sm" onClick={() => act(r.id, "approve")}>Approve</button>}
                    {canAct && r.status === "approved" && <button className="sm ghost" onClick={() => act(r.id, "complete")}>Complete</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
