import { create } from "zustand";
import { toast } from "sonner";
import {
  fetchRun,
  fetchRuns,
  fetchStats,
  type Run,
  type RunFilters,
  type RunSummary,
  type Stats,
} from "../lib/api";

interface RunsState {
  runs: RunSummary[];
  total: number;
  loadingRuns: boolean;
  filters: RunFilters;
  selectedRun: Run | null;
  loadingSelected: boolean;
  stats: Stats | null;
  loadingStats: boolean;

  setFilters: (patch: Partial<RunFilters>) => void;
  resetFilters: () => void;
  loadRuns: () => Promise<void>;
  loadRun: (runId: string) => Promise<void>;
  loadStats: () => Promise<void>;
}

const initialFilters: RunFilters = { page: 1, limit: 25 };

export const useRunsStore = create<RunsState>((set, get) => ({
  runs: [],
  total: 0,
  loadingRuns: false,
  filters: { ...initialFilters },
  selectedRun: null,
  loadingSelected: false,
  stats: null,
  loadingStats: false,

  setFilters: (patch) =>
    set((s) => ({ filters: { ...s.filters, ...patch, page: patch.page ?? 1 } })),

  resetFilters: () => set({ filters: { ...initialFilters } }),

  loadRuns: async () => {
    set({ loadingRuns: true });
    try {
      const data = await fetchRuns(get().filters);
      set({ runs: data.items, total: data.total });
    } catch (err) {
      const message = err instanceof Error ? err.message : "failed to load runs";
      toast.error(message);
    } finally {
      set({ loadingRuns: false });
    }
  },

  loadRun: async (runId) => {
    set({ loadingSelected: true });
    try {
      const run = await fetchRun(runId);
      set({ selectedRun: run });
    } catch (err) {
      const message = err instanceof Error ? err.message : "failed to load run";
      toast.error(message);
    } finally {
      set({ loadingSelected: false });
    }
  },

  loadStats: async () => {
    set({ loadingStats: true });
    try {
      const stats = await fetchStats();
      set({ stats });
    } catch (err) {
      const message = err instanceof Error ? err.message : "failed to load stats";
      toast.error(message);
    } finally {
      set({ loadingStats: false });
    }
  },
}));
