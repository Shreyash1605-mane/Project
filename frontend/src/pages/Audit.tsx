import { useEffect, useState } from "react";
import { auditApi } from "../api/client";
import { usePageTitle } from "../components/ui";

interface Entry { id: number; actor: string; action: string; detail: string; created_at: string }

export default function Audit() {
  usePageTitle("Audit Logs");
  const [rows, setRows] = useState<Entry[]>([]);
  const [err, setErr] = useState("");

  useEffect(() => {
    auditApi.list().then(setRows).catch(() => setErr("Audit logs require admin or manager role."));
  }, []);

  return (
    <>
      <p className="muted mb">Immutable trail of security- and operations-relevant actions.</p>
      {err && <div className="card error">{err}</div>}
      {!err && (
        <div className="card">
          <table>
            <thead><tr><th>#</th><th>Actor</th><th>Action</th><th>Detail</th><th>Time</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="muted">{r.id}</td>
                  <td>{r.actor}</td>
                  <td><span className="pill">{r.action}</span></td>
                  <td className="small muted">{r.detail}</td>
                  <td className="small muted">{new Date(r.created_at).toLocaleString()}</td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={5} className="muted small">No audit entries yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
