import { Routes, Route, Link, useLocation } from "react-router-dom";
import { Activity } from "lucide-react";
import Dashboard from "./pages/Dashboard";
import RunDetail from "./pages/RunDetail";

export default function App() {
  const location = useLocation();
  return (
    <div className="min-h-full flex flex-col">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-black/40 backdrop-blur-xl backdrop-saturate-150">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-semibold text-slate-100 group">
            <span className="relative flex h-7 w-7 items-center justify-center rounded-lg bg-white/5 border border-white/10 shadow-glow">
              <Activity className="w-4 h-4 text-sky-400" />
            </span>
            <span className="tracking-tight">Integration Test Vis</span>
          </Link>
          <nav className="text-sm text-muted">
            {location.pathname !== "/" && (
              <Link to="/" className="hover:text-slate-100 transition">
                ← Dashboard
              </Link>
            )}
          </nav>
        </div>
      </header>
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/runs/:runId" element={<RunDetail />} />
          <Route path="*" element={<div className="card">Not found.</div>} />
        </Routes>
      </main>
    </div>
  );
}
