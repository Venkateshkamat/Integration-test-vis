import {
  Line,
  LineChart,
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from "recharts";
import type { Stats } from "../lib/api";

const gridColor = "rgba(255, 255, 255, 0.06)";
const axisColor = "#94a3b8";
const chartHeight = 220;

const tooltipStyle = {
  background: "rgba(10, 10, 12, 0.85)",
  border: "1px solid rgba(255, 255, 255, 0.12)",
  borderRadius: 12,
  backdropFilter: "blur(12px)",
  WebkitBackdropFilter: "blur(12px)",
  boxShadow: "0 20px 40px -20px rgba(0,0,0,0.8)",
};

function emptyMessage(loading: boolean): JSX.Element {
  return (
    <div className="h-[220px] flex items-center justify-center text-sm text-muted">
      {loading ? "Loading…" : "No data yet"}
    </div>
  );
}

export function StatsPanels({ stats, loading }: { stats: Stats | null; loading: boolean }) {
  const runsOverTime = stats?.runsOverTime ?? [];
  const failureRate = stats?.failureRateByChip ?? [];
  const avgDuration = stats?.avgDurationByStep ?? [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="card">
        <h3 className="text-sm font-medium mb-2 text-slate-200">Runs over time (30d)</h3>
        {runsOverTime.length === 0 ? (
          emptyMessage(loading)
        ) : (
          <ResponsiveContainer width="100%" height={chartHeight}>
            <LineChart data={runsOverTime} margin={{ top: 4, right: 8, bottom: 0, left: -16 }}>
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
              <XAxis dataKey="date" stroke={axisColor} fontSize={11} />
              <YAxis stroke={axisColor} fontSize={11} allowDecimals={false} />
              <Tooltip
                contentStyle={tooltipStyle}
                labelStyle={{ color: "#f1f5f9" }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="success" stroke="#34d399" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="failure" stroke="#f87171" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="card">
        <h3 className="text-sm font-medium mb-2 text-slate-200">Failure rate per chip</h3>
        {failureRate.length === 0 ? (
          emptyMessage(loading)
        ) : (
          <ResponsiveContainer width="100%" height={chartHeight}>
            <BarChart data={failureRate} margin={{ top: 4, right: 8, bottom: 0, left: -16 }}>
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
              <XAxis dataKey="chip" stroke={axisColor} fontSize={11} />
              <YAxis
                stroke={axisColor}
                fontSize={11}
                domain={[0, 1]}
                tickFormatter={(v) => `${Math.round(v * 100)}%`}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                labelStyle={{ color: "#f1f5f9" }}
                formatter={(v: number) => `${(v * 100).toFixed(1)}%`}
              />
              <Bar dataKey="failureRate" fill="#f87171" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="card">
        <h3 className="text-sm font-medium mb-2 text-slate-200">Avg duration per step (s)</h3>
        {avgDuration.length === 0 ? (
          emptyMessage(loading)
        ) : (
          <ResponsiveContainer width="100%" height={chartHeight}>
            <BarChart
              data={avgDuration}
              margin={{ top: 4, right: 8, bottom: 40, left: -16 }}
            >
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
              <XAxis
                dataKey="step"
                stroke={axisColor}
                fontSize={10}
                angle={-30}
                textAnchor="end"
                interval={0}
                height={60}
              />
              <YAxis stroke={axisColor} fontSize={11} />
              <Tooltip
                contentStyle={tooltipStyle}
                labelStyle={{ color: "#f1f5f9" }}
              />
              <Bar dataKey="avgDurationS" fill="#38bdf8" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
