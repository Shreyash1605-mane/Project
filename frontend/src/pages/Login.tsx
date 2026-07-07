import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { usePageTitle } from "../components/ui";

const DEMO = [
  ["Manager", "manager@factory.ai"],
  ["Operator", "operator@factory.ai"],
  ["Maintenance", "maintenance@factory.ai"],
  ["Planner", "planner@factory.ai"],
  ["Executive", "exec@factory.ai"],
  ["Admin", "admin@factory.ai"],
];
const DEMO_PW = "Password123!";

export default function Login() {
  usePageTitle("Sign in");
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("manager@factory.ai");
  const [password, setPassword] = useState(DEMO_PW);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) {
    navigate("/");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(email, password);
      navigate("/");
    } catch {
      setError("Invalid credentials. Try a demo account below.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <div className="card login-card">
        <div className="brand" style={{ padding: "0 0 1rem" }}>
          <div className="logo">DT</div>
          <div className="name">
            AI Digital Twin
            <div className="small muted">for Factories</div>
          </div>
        </div>
        <p className="muted small mb">Sign in to the factory digital-twin platform.</p>
        <form onSubmit={submit}>
          <div className="field">
            <label>Email</label>
            <input value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
          </div>
          <div className="field">
            <label>Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </div>
          {error && <div className="error mb">{error}</div>}
          <button type="submit" disabled={busy} style={{ width: "100%" }}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <div className="muted small" style={{ marginTop: "1rem" }}>Quick demo logins (password auto-filled):</div>
        <div className="demo-users">
          {DEMO.map(([label, mail]) => (
            <button
              key={mail}
              type="button"
              onClick={() => {
                setEmail(mail);
                setPassword(DEMO_PW);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
