import axios from "axios";

const baseURL = import.meta.env.VITE_API_URL ?? "/api";

export const api = axios.create({
  baseURL,
  timeout: 30_000,
  withCredentials: true,
});

export type UserRole = "user" | "admin";
export type UserStatus = "pending" | "approved" | "rejected";

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  approvedAt: string | null;
  createdAt: string;
}

export type LoginFailureReason =
  | "ok"
  | "bad_password"
  | "unknown_email"
  | "not_approved"
  | "rejected";

export interface LoginEvent {
  id: string;
  userId: string | null;
  email: string;
  success: boolean;
  reason: LoginFailureReason;
  ip: string;
  userAgent: string;
  createdAt: string;
}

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

export function getErrorMessage(err: unknown, fallback = "request failed"): string {
  if (axios.isAxiosError(err)) {
    const msg = err.response?.data?.error;
    if (typeof msg === "string" && msg.length > 0) return msg;
    return err.message || fallback;
  }
  if (err instanceof Error) return err.message;
  return fallback;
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

export async function authLogin(email: string, password: string): Promise<PublicUser> {
  const { data } = await api.post<{ user: PublicUser }>("/auth/login", { email, password });
  return data.user;
}

export async function authSignup(
  email: string,
  password: string,
  displayName: string,
): Promise<PublicUser> {
  const { data } = await api.post<{ user: PublicUser }>("/auth/signup", {
    email,
    password,
    displayName,
  });
  return data.user;
}

export async function authLogout(): Promise<void> {
  await api.post("/auth/logout");
}

export async function authMe(): Promise<PublicUser | null> {
  try {
    const { data } = await api.get<{ user: PublicUser }>("/auth/me");
    return data.user;
  } catch (err) {
    if (axios.isAxiosError(err) && err.response?.status === 401) return null;
    throw err;
  }
}

export async function adminFetchUsers(): Promise<PublicUser[]> {
  const { data } = await api.get<{ users: PublicUser[] }>("/admin/users");
  return data.users;
}

export async function adminSetStatus(userId: string, status: "approved" | "rejected"): Promise<PublicUser> {
  const { data } = await api.patch<{ user: PublicUser }>(`/admin/users/${userId}`, { status });
  return data.user;
}

export async function adminDeleteUser(userId: string): Promise<void> {
  await api.delete(`/admin/users/${userId}`);
}

export async function adminFetchLoginEvents(limit = 200): Promise<LoginEvent[]> {
  const { data } = await api.get<{ events: LoginEvent[] }>(`/admin/login-events`, { params: { limit } });
  return data.events;
}
