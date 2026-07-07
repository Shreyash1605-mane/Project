import { NavLink, useNavigate } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth } from "../auth/AuthContext";
import type { Role } from "../api/types";

interface NavItem {
  to: string;
  label: string;
  icon: string;
  roles?: Role[]; // undefined = all roles
}

const NAV: NavItem[] = [
  { to: "/", label: "Overview", icon: "▦" },
  { to: "/live", label: "Live Monitoring", icon: "◉" },
  { to: "/machines", label: "Assets", icon: "⚙" },
  { to: "/predictive", label: "Predictive Maint.", icon: "◔" },
  { to: "/alerts", label: "Alerts", icon: "▲" },
  { to: "/energy", label: "Energy", icon: "⚡" },
  { to: "/simulation", label: "What-if Sim", icon: "⇄", roles: ["planner", "manager", "executive", "admin"] },
  { to: "/reports", label: "Reports & KPIs", icon: "▤" },
  { to: "/assistant", label: "AI Assistant", icon: "✦" },
  { to: "/audit", label: "Audit Logs", icon: "⧉", roles: ["admin", "manager"] },
];

export default function Layout({ children, live }: { children: ReactNode; live?: { connected: boolean; lastTs: string | null } }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const visible = NAV.filter((n) => !n.roles || (user && n.roles.includes(user.role)));

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="logo">DT</div>
          <div className="name">
            Digital Twin
            <div className="small muted">Factory AI</div>
          </div>
        </div>
        <nav className="nav">
          {visible.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === "/"} className={({ isActive }) => (isActive ? "active" : "")}>
              <span className="icon">{n.icon}</span>
              <span className="label">{n.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="spacer" />
        <div className="user-card">
          <div className="avatar">{user?.full_name?.[0] ?? "?"}</div>
          <div className="info" style={{ flex: 1 }}>
            <div className="small" style={{ fontWeight: 600 }}>{user?.full_name}</div>
            <div className="tag">{user?.role}</div>
          </div>
          <button
            className="ghost sm"
            onClick={() => {
              logout();
              navigate("/login");
            }}
          >
            Exit
          </button>
        </div>
      </aside>

      <main className="main">
        <div className="topbar">
          <div>
            <h1>{document.title}</h1>
          </div>
          {live && (
            <div className="live">
              <span className={`dot ${live.connected ? "on" : ""}`} />
              <span className="muted">
                {live.connected ? "Live telemetry" : "Reconnecting…"}
                {live.lastTs ? ` · ${new Date(live.lastTs).toLocaleTimeString()}` : ""}
              </span>
            </div>
          )}
        </div>
        {children}
      </main>
    </div>
  );
}
