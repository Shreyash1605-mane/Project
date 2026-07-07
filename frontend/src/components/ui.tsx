import { useEffect } from "react";
import type { MachineStatus } from "../api/types";

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title;
  }, [title]);
}

export function StatusBadge({ status }: { status: MachineStatus | string }) {
  return <span className={`badge ${status}`}>{status}</span>;
}

export function SeverityBadge({ severity }: { severity: string }) {
  return <span className={`badge ${severity}`}>{severity}</span>;
}

export function healthColor(v: number): string {
  if (v >= 80) return "var(--healthy)";
  if (v >= 55) return "var(--degraded)";
  return "var(--critical)";
}

export function HealthBar({ value }: { value: number }) {
  return (
    <div className="hbar" title={`${value.toFixed(0)}%`}>
      <span style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: healthColor(value) }} />
    </div>
  );
}

export function StatCard({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="card stat">
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      {sub && <div className="sub">{sub}</div>}
    </div>
  );
}

export function Loading() {
  return <div className="muted" style={{ padding: "2rem" }}>Loading…</div>;
}
