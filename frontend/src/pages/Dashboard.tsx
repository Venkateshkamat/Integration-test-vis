import { useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { useRunsStore } from "../store/useRunsStore";
import { FilterBar } from "../components/FilterBar";
import { StatsPanels } from "../components/StatsPanels";
import { StatusPill } from "../components/StatusPill";
import { formatDate, formatDuration, shortRunId } from "../lib/format";

const POLL_MS = 15_000;

export default function Dashboard() {
  const { runs, total, filters, loadingRuns, setFilters, loadRuns, stats, loadingStats, loadStats } =
    useRunsStore();

  useEffect(() => {
    void loadRuns();
  }, [filters, loadRuns]);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  useEffect(() => {
    const id = window.setInterval(() => {
      void loadRuns();
      void loadStats();
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [loadRuns, loadStats]);

  const pages = useMemo(
    () => Math.max(1, Math.ceil(total / (filters.limit ?? 25))),
    [total, filters.limit],
  );
  const page = filters.page ?? 1;

  return (
    <div className="space-y-4">
      <StatsPanels stats={stats} loading={loadingStats} />

      <FilterBar />

      <div className="card p-0 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div className="text-sm text-muted">
            {total} run{total === 1 ? "" : "s"} • page {page} / {pages}
          </div>
          <button
            className="btn"
            onClick={() => {
              void loadRuns();
              void loadStats();
            }}
            disabled={loadingRuns || loadingStats}
          >
            <RefreshCw className={`w-4 h-4 ${loadingRuns ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-white/[0.03] text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-2">Started</th>
                <th className="px-4 py-2">Run</th>
                <th className="px-4 py-2">Chips</th>
                <th className="px-4 py-2">Pass</th>
                <th className="px-4 py-2">Fail</th>
                <th className="px-4 py-2">Duration</th>
                <th className="px-4 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {runs.length === 0 && !loadingRuns && (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-muted">
                    No runs match the current filters.
                  </td>
                </tr>
              )}
              {runs.map((r) => (
                <tr
                  key={r.runId}
                  className="border-t border-white/5 hover:bg-white/[0.04] transition cursor-pointer"
                >
                  <td className="px-4 py-2 whitespace-nowrap">
                    <Link to={`/runs/${encodeURIComponent(r.runId)}`} className="block">
                      {formatDate(r.startedAt)}
                    </Link>
                  </td>
                  <td className="px-4 py-2 font-mono text-xs">
                    <Link to={`/runs/${encodeURIComponent(r.runId)}`}>{shortRunId(r.runId)}</Link>
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex flex-wrap gap-1">
                      {r.chips.length === 0 ? (
                        <span className="text-muted">—</span>
                      ) : (
                        r.chips.map((c) => (
                          <span
                            key={c}
                            className="pill bg-sky-500/10 text-sky-300 border border-sky-500/20"
                          >
                            {c}
                          </span>
                        ))
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-2 text-emerald-400">{r.counts.success}</td>
                  <td className="px-4 py-2 text-rose-400">{r.counts.failure}</td>
                  <td className="px-4 py-2">{formatDuration(r.totalDurationS)}</td>
                  <td className="px-4 py-2">
                    <StatusPill status={r.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-white/10 text-xs">
          <button
            className="btn"
            disabled={page <= 1}
            onClick={() => setFilters({ page: page - 1 })}
          >
            Previous
          </button>
          <div className="text-muted">
            Page {page} of {pages}
          </div>
          <button
            className="btn"
            disabled={page >= pages}
            onClick={() => setFilters({ page: page + 1 })}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
