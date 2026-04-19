import { useMemo } from "react";
import { useRunsStore } from "../store/useRunsStore";
import { Search, RotateCcw } from "lucide-react";

export function FilterBar() {
  const { filters, setFilters, resetFilters, runs } = useRunsStore();

  const chipOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of runs) for (const c of r.chips) set.add(c);
    return Array.from(set).sort();
  }, [runs]);

  return (
    <div className="card flex flex-wrap gap-3 items-end">
      <label className="flex flex-col text-xs text-muted gap-1 w-48">
        <span>Search run id</span>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-2 top-1/2 -translate-y-1/2 text-muted" />
          <input
            className="input pl-8"
            placeholder="uuid fragment"
            value={filters.q ?? ""}
            onChange={(e) => setFilters({ q: e.target.value })}
          />
        </div>
      </label>

      <label className="flex flex-col text-xs text-muted gap-1 w-40">
        <span>Chip</span>
        <select
          className="input"
          value={filters.chip ?? ""}
          onChange={(e) => setFilters({ chip: e.target.value || undefined })}
        >
          <option value="">All</option>
          {chipOptions.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col text-xs text-muted gap-1 w-40">
        <span>Status</span>
        <select
          className="input"
          value={filters.status ?? ""}
          onChange={(e) =>
            setFilters({ status: (e.target.value || undefined) as "success" | "failure" | undefined })
          }
        >
          <option value="">All</option>
          <option value="success">success</option>
          <option value="failure">failure</option>
        </select>
      </label>

      <label className="flex flex-col text-xs text-muted gap-1 w-48">
        <span>Step name</span>
        <input
          className="input"
          placeholder="e.g. integration_tests_QS127s"
          value={filters.step ?? ""}
          onChange={(e) => setFilters({ step: e.target.value || undefined })}
        />
      </label>

      <label className="flex flex-col text-xs text-muted gap-1">
        <span>From</span>
        <input
          type="date"
          className="input"
          value={filters.from ?? ""}
          onChange={(e) => setFilters({ from: e.target.value || undefined })}
        />
      </label>
      <label className="flex flex-col text-xs text-muted gap-1">
        <span>To</span>
        <input
          type="date"
          className="input"
          value={filters.to ?? ""}
          onChange={(e) => setFilters({ to: e.target.value || undefined })}
        />
      </label>

      <button className="btn" onClick={() => resetFilters()}>
        <RotateCcw className="w-4 h-4" />
        Reset
      </button>
    </div>
  );
}
