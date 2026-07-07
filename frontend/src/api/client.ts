import axios from "axios";
import type {
  Alert,
  Factory,
  Kpis,
  Line,
  Machine,
  MachineDetail,
  Maintenance,
  Prediction,
  SimulationResult,
  User,
} from "./types";

const TOKEN_KEY = "dt_token";

export const api = axios.create({ baseURL: "/api" });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (error) => {
    if (error.response?.status === 401 && !window.location.pathname.includes("login")) {
      localStorage.removeItem(TOKEN_KEY);
      window.location.href = "/login";
    }
    return Promise.reject(error);
  },
);

export const auth = {
  async login(email: string, password: string): Promise<string> {
    const { data } = await api.post<{ access_token: string }>("/auth/login", { email, password });
    localStorage.setItem(TOKEN_KEY, data.access_token);
    return data.access_token;
  },
  logout() {
    localStorage.removeItem(TOKEN_KEY);
  },
  token() {
    return localStorage.getItem(TOKEN_KEY);
  },
  async me(): Promise<User> {
    const { data } = await api.get<User>("/auth/me");
    return data;
  },
};

export const factoriesApi = {
  list: () => api.get<Factory[]>("/factories").then((r) => r.data),
};

export const linesApi = {
  list: (factoryId?: number) =>
    api.get<Line[]>("/lines", { params: { factory_id: factoryId } }).then((r) => r.data),
};

export const machinesApi = {
  list: (lineId?: number) =>
    api.get<Machine[]>("/machines", { params: { line_id: lineId } }).then((r) => r.data),
  get: (id: number) => api.get<MachineDetail>(`/machines/${id}`).then((r) => r.data),
};

export const telemetryApi = {
  sensorHistory: (sensorId: number, limit = 100) =>
    api.get(`/telemetry/sensor/${sensorId}`, { params: { limit } }).then((r) => r.data),
  anomalies: (sensorId: number) =>
    api.get(`/telemetry/sensor/${sensorId}/anomalies`).then((r) => r.data),
  forecast: (sensorId: number, horizon = 12) =>
    api.get(`/telemetry/sensor/${sensorId}/forecast`, { params: { horizon } }).then((r) => r.data),
};

export const predictionsApi = {
  list: () => api.get<Prediction[]>("/predictions").then((r) => r.data),
};

export const alertsApi = {
  list: (acknowledged?: boolean) =>
    api.get<Alert[]>("/alerts", { params: { acknowledged } }).then((r) => r.data),
  ack: (id: number) => api.post<Alert>(`/alerts/${id}/ack`).then((r) => r.data),
};

export const maintenanceApi = {
  list: () => api.get<Maintenance[]>("/maintenance").then((r) => r.data),
  create: (body: { machine_id: number; kind: string; description: string }) =>
    api.post<Maintenance>("/maintenance", body).then((r) => r.data),
  approve: (id: number) => api.post<Maintenance>(`/maintenance/${id}/approve`).then((r) => r.data),
  complete: (id: number) => api.post<Maintenance>(`/maintenance/${id}/complete`).then((r) => r.data),
};

export const simulationApi = {
  run: (body: {
    name: string;
    line_id: number;
    throughput_multiplier: number;
    downtime_hours: number;
    added_machines: number;
  }) => api.post<SimulationResult>("/simulation/run", body).then((r) => r.data),
};

export const reportsApi = {
  kpis: () => api.get<Kpis>("/reports/kpis").then((r) => r.data),
  energy: () => api.get("/reports/energy").then((r) => r.data),
  summary: () => api.get("/reports/summary").then((r) => r.data),
};

export const auditApi = {
  list: () => api.get("/audit").then((r) => r.data),
};

export const assistantApi = {
  ask: (question: string) =>
    api.post<{ answer: string; data: Record<string, unknown> }>("/assistant/ask", { question }).then((r) => r.data),
};
