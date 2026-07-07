import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { reportsApi } from "../api/client";
import { StatCard, usePageTitle } from "../components/ui";

interface EnergyLine { line: string; energy_kwh: number; machines: number }

const COLORS = ["#3aa0ff", "#6ee7b7", "#f59e0b", "#a78bfa", "#f472b6"];

export default function Energy() {
  usePageTitle("Energy Analytics");
  const [lines, setLines] = useState<EnergyLine[]>([]);

  useEffect(() => {
    const load = () => reportsApi.energy().then((r: any) => setLines(r.lines)).catch(() => {});
    load();
    const t = setInterval(load, 6000);
    return () => clearInterval(t);
  }, []);

  const total = lines.reduce((s, l) => s + l.energy_kwh, 0);
  const machines = lines.reduce((s, l) => s + l.machines, 0);

  return (
    <>
      <p className="muted mb">Estimated energy consumption per production line over the last 24 hours.</p>
      <div className="grid cols-3 mb">
        <StatCard label="Total Energy (24h)" value={`${total.toLocaleString()} kWh`} sub={`${lines.length} lines`} />
        <StatCard label="Avg per Machine" value={machines ? `${(total / machines).toFixed(0)} kWh` : "—"} sub={`${machines} machines`} />
        <StatCard label="Est. CO₂" value={`${(total * 0.71).toFixed(0)} kg`} sub="@ 0.71 kg/kWh grid factor" />
      </div>

      <div className="card">
        <h3 className="mb">Consumption by Line</h3>
        <ResponsiveContainer width="100%" height={320}>
          <BarChart data={lines}>
            <CartesianGrid stroke="#26324f" strokeDasharray="3 3" />
            <XAxis dataKey="line" stroke="#8ea0c0" tick={{ fontSize: 12 }} />
            <YAxis stroke="#8ea0c0" tick={{ fontSize: 12 }} unit=" kWh" />
            <Tooltip contentStyle={{ background: "#16203a", border: "1px solid #26324f", borderRadius: 8 }} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
            <Bar dataKey="energy_kwh" radius={[6, 6, 0, 0]}>
              {lines.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}
