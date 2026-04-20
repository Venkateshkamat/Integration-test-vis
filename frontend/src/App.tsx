import { useEffect } from "react";
import { Routes, Route, Link, useLocation, useNavigate } from "react-router-dom";
import { Activity, LogOut, Moon, ShieldCheck, Sun, User } from "lucide-react";
import Dashboard from "./pages/Dashboard";
import RunDetail from "./pages/RunDetail";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Pending from "./pages/Pending";
import Admin from "./pages/Admin";
import { RequireApproved, RequireAdmin } from "./components/RequireApproved";
import { useAuthStore } from "./store/useAuthStore";
import { useThemeStore } from "./store/useThemeStore";

function ThemeToggle() {
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const isLight = theme === "light";
  const label = isLight ? "Switch to dark theme" : "Switch to light theme";

  return (
    <div className="fixed inset-x-0 bottom-6 z-30 flex justify-center pointer-events-none">
      <button
        type="button"
        role="switch"
        aria-checked={isLight}
        aria-label={label}
        title={label}
        onClick={toggleTheme}
        className={`pointer-events-auto relative inline-flex h-8 w-14 items-center rounded-full
          border transition-colors duration-300 ease-out
          focus:outline-none focus:ring-2 focus:ring-sky-400/40
          ${
            isLight
              ? "bg-amber-300/90 border-amber-500/50 shadow-[0_0_16px_-2px_rgba(251,191,36,0.6)]"
              : "bg-slate-800 border-white/15 shadow-[0_0_16px_-4px_rgba(56,189,248,0.45)]"
          }`}
      >
        <Sun
          className={`absolute left-1.5 w-3.5 h-3.5 transition-opacity duration-300 ${
            isLight ? "opacity-100 text-amber-700" : "opacity-40 text-amber-300"
          }`}
        />
        <Moon
          className={`absolute right-1.5 w-3.5 h-3.5 transition-opacity duration-300 ${
            isLight ? "opacity-40 text-slate-500" : "opacity-100 text-sky-200"
          }`}
        />
        <span
          className={`inline-block h-6 w-6 rounded-full bg-white shadow-md transform
            transition-transform duration-300 ease-out
            ${isLight ? "translate-x-7" : "translate-x-1"}`}
        />
      </button>
    </div>
  );
}

function HeaderNav() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  async function onLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  if (!user) {
    return (
      <nav className="text-sm text-muted flex items-center gap-3">
        {location.pathname !== "/login" && (
          <Link to="/login" className="hover:text-slate-100 transition">
            Sign in
          </Link>
        )}
        {location.pathname !== "/signup" && (
          <Link to="/signup" className="hover:text-slate-100 transition">
            Sign up
          </Link>
        )}
      </nav>
    );
  }

  return (
    <nav className="text-sm text-muted flex items-center gap-4">
      {user.role === "admin" && (
        <Link
          to="/admin"
          className={`flex items-center gap-1.5 transition ${
            location.pathname.startsWith("/admin") ? "text-sky-300" : "hover:text-slate-100"
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          Admin
        </Link>
      )}
      <Link
        to="/"
        className={`transition ${location.pathname === "/" ? "text-sky-300" : "hover:text-slate-100"}`}
      >
        Dashboard
      </Link>
      <div className="flex items-center gap-1.5 pl-3 border-l border-white/10 text-slate-300">
        <User className="w-4 h-4" />
        <span className="text-xs">{user.displayName}</span>
      </div>
      <button className="btn" onClick={onLogout}>
        <LogOut className="w-3.5 h-3.5" />
        Sign out
      </button>
    </nav>
  );
}

export default function App() {
  const { initialize, initializing } = useAuthStore();
  const initTheme = useThemeStore((s) => s.initTheme);

  useEffect(() => {
    initTheme();
  }, [initTheme]);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  return (
    <div className="min-h-full flex flex-col">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-black/40 backdrop-blur-xl backdrop-saturate-150">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-semibold text-slate-100">
            <span className="relative flex h-7 w-7 items-center justify-center rounded-lg bg-white/5 border border-white/10 shadow-glow">
              <Activity className="w-4 h-4 text-sky-400" />
            </span>
            <span className="tracking-tight">Integration tests</span>
          </Link>
          <HeaderNav />
        </div>
      </header>
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 pb-24">
        {initializing ? (
          <div className="card">Loading session…</div>
        ) : (
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/pending" element={<Pending />} />
            <Route
              path="/"
              element={
                <RequireApproved>
                  <Dashboard />
                </RequireApproved>
              }
            />
            <Route
              path="/runs/:runId"
              element={
                <RequireApproved>
                  <RunDetail />
                </RequireApproved>
              }
            />
            <Route
              path="/admin"
              element={
                <RequireAdmin>
                  <Admin />
                </RequireAdmin>
              }
            />
            <Route path="*" element={<div className="card">Not found.</div>} />
          </Routes>
        )}
      </main>
      <ThemeToggle />
    </div>
  );
}
