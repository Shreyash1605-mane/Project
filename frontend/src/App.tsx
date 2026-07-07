import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth } from "./auth/AuthContext";
import Layout from "./components/Layout";
import { Loading } from "./components/ui";
import { useTelemetry } from "./hooks/useTelemetry";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import LiveMonitoring from "./pages/LiveMonitoring";
import Machines from "./pages/Machines";
import MachineDetail from "./pages/MachineDetail";
import Predictive from "./pages/Predictive";
import Alerts from "./pages/Alerts";
import Energy from "./pages/Energy";
import Simulation from "./pages/Simulation";
import Reports from "./pages/Reports";
import Audit from "./pages/Audit";
import Assistant from "./pages/Assistant";

function Protected({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return <>{children}</>;
}

function Shell() {
  // Single shared telemetry socket for the whole authenticated app.
  const telemetry = useTelemetry();
  return (
    <Layout live={{ connected: telemetry.connected, lastTs: telemetry.lastTs }}>
      <Routes>
        <Route path="/" element={<Dashboard telemetry={telemetry} />} />
        <Route path="/live" element={<LiveMonitoring telemetry={telemetry} />} />
        <Route path="/machines" element={<Machines telemetry={telemetry} />} />
        <Route path="/machines/:id" element={<MachineDetail />} />
        <Route path="/predictive" element={<Predictive />} />
        <Route path="/alerts" element={<Alerts />} />
        <Route path="/energy" element={<Energy />} />
        <Route path="/simulation" element={<Simulation />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/assistant" element={<Assistant />} />
        <Route path="/audit" element={<Audit />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/*"
        element={
          <Protected>
            <Shell />
          </Protected>
        }
      />
    </Routes>
  );
}
