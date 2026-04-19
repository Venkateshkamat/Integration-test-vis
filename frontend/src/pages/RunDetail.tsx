import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { ChevronDown, ChevronRight, Copy, Check } from "lucide-react";
import { toast } from "sonner";
import { useRunsStore } from "../store/useRunsStore";
import { StatusPill } from "../components/StatusPill";
import { formatDate, formatDuration } from "../lib/format";
import type { Step } from "../lib/api";

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success("copied");
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("copy failed");
    }
  }
  return (
    <button className="btn" onClick={copy}>
      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function Collapsible({
  title,
  content,
  tone,
}: {
  title: string;
  content: string;
  tone: "error" | "stdout";
}) {
  const [open, setOpen] = useState(tone === "error");
  if (!content) return null;
  const toneClass = tone === "error" ? "text-rose-300" : "text-slate-300";
  return (
    <div className="mt-2 border border-white/10 rounded-xl overflow-hidden">
      <button
        className={`w-full flex items-center justify-between px-3 py-1.5 text-xs uppercase tracking-wide ${toneClass} bg-white/[0.03] hover:bg-white/[0.06] transition`}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="flex items-center gap-2">
          {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          {title}
        </span>
        <span className="text-muted normal-case">{content.length.toLocaleString()} chars</span>
      </button>
      {open && (
        <div className="p-3 bg-black/40">
          <div className="flex justify-end mb-2">
            <CopyButton value={content} />
          </div>
          <pre className="text-xs text-slate-300 max-h-96 overflow-auto">{content}</pre>
        </div>
      )}
    </div>
  );
}

function StepCard({ step }: { step: Step }) {
  return (
    <div className="card">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <StatusPill status={step.status} />
          <span className="font-mono text-sm">{step.step}</span>
        </div>
        <div className="text-xs text-muted flex items-center gap-3">
          <span>{formatDate(step.timestamp)}</span>
          <span>{formatDuration(step.durationS)}</span>
        </div>
      </div>
      <Collapsible title="error" content={step.error ?? ""} tone="error" />
      <Collapsible title="stdout" content={step.stdout ?? ""} tone="stdout" />
    </div>
  );
}

export default function RunDetail() {
  const { runId } = useParams<{ runId: string }>();
  const { selectedRun, loadingSelected, loadRun } = useRunsStore();

  useEffect(() => {
    if (runId) void loadRun(runId);
  }, [runId, loadRun]);

  const grouped = useMemo(() => {
    const map = new Map<string, Step[]>();
    for (const s of selectedRun?.steps ?? []) {
      const key = s.chip ?? "global";
      const list = map.get(key);
      if (list) list.push(s);
      else map.set(key, [s]);
    }
    return Array.from(map.entries()).sort(([a], [b]) => {
      if (a === "global") return -1;
      if (b === "global") return 1;
      return a.localeCompare(b);
    });
  }, [selectedRun]);

  if (loadingSelected && !selectedRun) {
    return <div className="card">Loading run…</div>;
  }
  if (!selectedRun) {
    return <div className="card">Run not found.</div>;
  }

  return (
    <div className="space-y-4">
      <div className="card">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div>
            <div className="text-xs text-muted mb-1">Run</div>
            <div className="font-mono text-sm break-all">{selectedRun.runId}</div>
          </div>
          <div className="flex items-center gap-4 flex-wrap">
            <div className="text-xs text-muted">
              <div>Started</div>
              <div className="text-slate-200">{formatDate(selectedRun.startedAt)}</div>
            </div>
            <div className="text-xs text-muted">
              <div>Duration</div>
              <div className="text-slate-200">{formatDuration(selectedRun.totalDurationS)}</div>
            </div>
            <div className="text-xs text-muted">
              <div>Counts</div>
              <div className="text-slate-200">
                <span className="text-emerald-400">{selectedRun.counts.success}</span>
                {" / "}
                <span className="text-rose-400">{selectedRun.counts.failure}</span>
                {" / "}
                <span>{selectedRun.counts.total}</span>
              </div>
            </div>
            <StatusPill status={selectedRun.status} />
          </div>
        </div>
      </div>

      {grouped.map(([chip, steps]) => (
        <section key={chip} className="space-y-3">
          <h2 className="text-sm text-muted uppercase tracking-wide">
            {chip === "global" ? "Global steps" : `Chip: ${chip}`}
            <span className="ml-2 text-xs text-muted">({steps.length})</span>
          </h2>
          <div className="grid grid-cols-1 gap-3">
            {steps.map((s, idx) => (
              <StepCard key={`${s.timestamp}-${s.step}-${idx}`} step={s} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
