import axios from "axios";

const baseURL = import.meta.env.VITE_API_URL ?? "/api";

export const api = axios.create({
  baseURL,
  timeout: 30_000,
});

export interface Step {
  timestamp: string;
  chip: string | null;
  step: string;
  status: "success" | "failure";
  error: string | null;
  stdout: string;
  durationS: number;
}

export interface RunSummary {
  runId: string;
  startedAt: string;
  finishedAt: string;
  totalDurationS: number;
  chips: string[];
  counts: { success: number; failure: number; total: number };
  status: "success" | "failure";
  steps?: Omit<Step, "stdout" | "error">[];
}

export interface Run extends RunSummary {
  steps: Step[];
}

export interface RunsResponse {
  items: RunSummary[];
  total: number;
  page: number;
  limit: number;
}

export interface Stats {
  runsOverTime: { date: string; success: number; failure: number }[];
  failureRateByChip: { chip: string; total: number; failures: number; failureRate: number }[];
  avgDurationByStep: { step: string; avgDurationS: number; runs: number }[];
}

export interface RunFilters {
  chip?: string;
  status?: "success" | "failure";
  step?: string;
  from?: string;
  to?: string;
  q?: string;
  page?: number;
  limit?: number;
}

export async function fetchRuns(filters: RunFilters = {}): Promise<RunsResponse> {
  const params: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(filters)) {
    if (v !== undefined && v !== null && v !== "") params[k] = v as string | number;
  }
  const { data } = await api.get<RunsResponse>("/runs", { params });
  return data;
}

export async function fetchRun(runId: string): Promise<Run> {
  const { data } = await api.get<Run>(`/runs/${encodeURIComponent(runId)}`);
  return data;
}

export async function fetchStats(): Promise<Stats> {
  const { data } = await api.get<Stats>("/stats");
  return data;
}
