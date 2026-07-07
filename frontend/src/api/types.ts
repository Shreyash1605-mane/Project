export type Role = "admin" | "manager" | "operator" | "maintenance" | "planner" | "executive";
export type MachineStatus = "healthy" | "degraded" | "critical" | "offline";
export type AlertSeverity = "info" | "warning" | "critical";

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: Role;
  created_at: string;
}

export interface Factory {
  id: number;
  name: string;
  location: string;
}

export interface Line {
  id: number;
  factory_id: number;
  name: string;
  target_throughput: number;
}

export interface Sensor {
  id: number;
  machine_id: number;
  name: string;
  metric: string;
  unit: string;
  nominal: number;
  warn_threshold: number;
  crit_threshold: number;
}

export interface Machine {
  id: number;
  line_id: number;
  name: string;
  asset_type: string;
  status: MachineStatus;
  health_score: number;
  rul_days: number;
}

export interface MachineDetail extends Machine {
  sensors: Sensor[];
}

export interface Prediction {
  machine_id: number;
  machine_name: string;
  health_score: number;
  rul_days: number;
  failure_probability: number;
  recommended_action: string;
}

export interface Alert {
  id: number;
  machine_id: number;
  severity: AlertSeverity;
  title: string;
  message: string;
  acknowledged: boolean;
  created_at: string;
}

export interface Maintenance {
  id: number;
  machine_id: number;
  kind: string;
  description: string;
  status: string;
  scheduled_for: string;
  created_at: string;
}

export interface Kpis {
  total_machines: number;
  healthy: number;
  degraded: number;
  critical: number;
  offline: number;
  active_alerts: number;
  avg_health: number;
  oee: number;
  energy_kwh_today: number;
  throughput_units_hour: number;
}

export interface SimulationResult {
  name: string;
  projected_throughput: number;
  baseline_throughput: number;
  utilization: number;
  bottleneck_machine: string | null;
  energy_kwh: number;
  notes: string[];
}

export interface TelemetryReading {
  sensor_id: number;
  metric: string;
  unit: string;
  value: number;
  warn: number;
  crit: number;
}

export interface MachineUpdate {
  machine_id: number;
  name: string;
  status: MachineStatus;
  health_score: number;
  rul_days: number;
  failure_probability: number;
  recommended_action: string;
  readings: TelemetryReading[];
}

export interface TelemetryBatch {
  type: "telemetry_batch";
  ts: string;
  machines: MachineUpdate[];
  alerts: { machine_id: number; severity: AlertSeverity; title: string; message: string }[];
}
