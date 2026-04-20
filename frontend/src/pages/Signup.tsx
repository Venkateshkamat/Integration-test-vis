import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useAuthStore } from "../store/useAuthStore";
import { getErrorMessage } from "../lib/api";

export default function Signup() {
  const navigate = useNavigate();
  const { signup, submitting } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("password must be at least 8 characters");
      return;
    }
    try {
      await signup(email.trim(), password, displayName.trim());
      toast.success("account created — pending admin approval");
      navigate("/login", { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err, "signup failed"));
    }
  }

  return (
    <div className="max-w-md mx-auto mt-16">
      <div className="card">
        <h1 className="text-xl font-semibold mb-1">Create account</h1>
        <p className="text-sm text-muted mb-4">
          New accounts must be approved by an administrator before they can view data.
        </p>
        <form onSubmit={onSubmit} className="space-y-3">
          <label className="block text-xs text-muted">
            Display name
            <input
              type="text"
              required
              autoFocus
              maxLength={120}
              className="input mt-1"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </label>
          <label className="block text-xs text-muted">
            Email
            <input
              type="email"
              required
              autoComplete="email"
              className="input mt-1"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="block text-xs text-muted">
            Password
            <input
              type="password"
              required
              autoComplete="new-password"
              minLength={8}
              maxLength={200}
              className="input mt-1"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <span className="text-[11px] text-muted">At least 8 characters.</span>
          </label>
          <button type="submit" className="btn w-full justify-center" disabled={submitting}>
            <UserPlus className="w-4 h-4" />
            {submitting ? "Creating account…" : "Create account"}
          </button>
        </form>
        <div className="text-xs text-muted mt-4">
          Already have an account?{" "}
          <Link to="/login" className="text-sky-300 hover:text-sky-200 transition">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
