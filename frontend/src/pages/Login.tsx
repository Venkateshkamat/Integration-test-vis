import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { toast } from "sonner";
import { useAuthStore } from "../store/useAuthStore";
import { getErrorMessage } from "../lib/api";

interface LocationState {
  from?: string;
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, submitting } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const user = await login(email.trim(), password);
      const from = (location.state as LocationState | null)?.from;
      if (user.role !== "admin" && user.status !== "approved") {
        navigate("/pending", { replace: true });
      } else {
        navigate(from ?? "/", { replace: true });
      }
    } catch (err) {
      toast.error(getErrorMessage(err, "login failed"));
    }
  }

  return (
    <div className="max-w-md mx-auto mt-16">
      <div className="card">
        <h1 className="text-xl font-semibold mb-1">Sign in</h1>
        <p className="text-sm text-muted mb-4">Enter your credentials to continue.</p>
        <form onSubmit={onSubmit} className="space-y-3">
          <label className="block text-xs text-muted">
            Email
            <input
              type="email"
              required
              autoComplete="email"
              autoFocus
              placeholder="you@example.com"
              className="input mt-1"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="block text-xs text-muted">
            Password
            <div className="relative mt-1">
              <input
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                placeholder="At least 8 characters"
                className="input pr-10"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-100 transition"
                tabIndex={0}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </label>
          <button type="submit" className="btn w-full justify-center" disabled={submitting}>
            <LogIn className="w-4 h-4" />
            {submitting ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <div className="text-xs text-muted mt-4">
          Don't have an account?{" "}
          <Link to="/signup" className="text-sky-300 hover:text-sky-200 transition">
            Sign up
          </Link>
        </div>
      </div>
    </div>
  );
}
