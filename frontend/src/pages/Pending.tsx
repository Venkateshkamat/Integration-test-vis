import { Hourglass, XCircle, LogOut } from "lucide-react";
import { useAuthStore } from "../store/useAuthStore";
import { useNavigate } from "react-router-dom";

export default function Pending() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  async function onLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  const rejected = user?.status === "rejected";

  return (
    <div className="max-w-md mx-auto mt-16">
      <div className="card">
        <div className="flex items-center gap-3 mb-2">
          {rejected ? (
            <XCircle className="w-5 h-5 text-rose-400" />
          ) : (
            <Hourglass className="w-5 h-5 text-amber-300" />
          )}
          <h1 className="text-xl font-semibold">
            {rejected ? "Access denied" : "Awaiting approval"}
          </h1>
        </div>
        <p className="text-sm text-muted mb-4">
          {rejected
            ? "Your account has been rejected. Contact an administrator if you believe this is a mistake."
            : "Your account has been created but needs to be approved by an administrator before you can view data."}
        </p>
        <button className="btn" onClick={onLogout}>
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>
    </div>
  );
}
