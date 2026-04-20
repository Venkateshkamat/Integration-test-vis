import { Navigate, useLocation } from "react-router-dom";
import type { JSX } from "react";
import { useAuthStore } from "../store/useAuthStore";

export function RequireApproved({ children }: { children: JSX.Element }) {
  const { user, initializing } = useAuthStore();
  const location = useLocation();
  if (initializing) return <div className="card">Loading…</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== "admin" && user.status !== "approved") {
    return <Navigate to="/pending" replace />;
  }
  return children;
}

export function RequireAdmin({ children }: { children: JSX.Element }) {
  const { user, initializing } = useAuthStore();
  if (initializing) return <div className="card">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "admin") return <Navigate to="/" replace />;
  return children;
}
