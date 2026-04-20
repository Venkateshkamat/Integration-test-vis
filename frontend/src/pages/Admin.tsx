import { useEffect, useState } from "react";
import { CheckCircle2, XCircle, Trash2, ShieldCheck, Users, History, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  adminDeleteUser,
  adminFetchLoginEvents,
  adminFetchUsers,
  adminSetStatus,
  getErrorMessage,
  type LoginEvent,
  type PublicUser,
} from "../lib/api";
import { formatDate } from "../lib/format";
import { useAuthStore } from "../store/useAuthStore";

function UserStatusPill({ status, role }: { status: PublicUser["status"]; role: PublicUser["role"] }) {
  if (role === "admin") {
    return (
      <span className="pill bg-sky-500/10 text-sky-300 border border-sky-400/25">
        <ShieldCheck className="w-3 h-3" />
        admin
      </span>
    );
  }
  if (status === "approved") {
    return (
      <span className="pill-success">
        <CheckCircle2 className="w-3 h-3" />
        approved
      </span>
    );
  }
  if (status === "rejected") {
    return (
      <span className="pill-failure">
        <XCircle className="w-3 h-3" />
        rejected
      </span>
    );
  }
  return (
    <span className="pill bg-amber-500/10 text-amber-200 border border-amber-400/25">pending</span>
  );
}

function reasonLabel(e: LoginEvent): string {
  if (e.success) return "success";
  switch (e.reason) {
    case "bad_password":
      return "bad password";
    case "unknown_email":
      return "unknown email";
    case "not_approved":
      return "not approved";
    case "rejected":
      return "rejected account";
    default:
      return e.reason;
  }
}

export default function Admin() {
  const { user: me } = useAuthStore();
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [events, setEvents] = useState<LoginEvent[]>([]);
  const [loading, setLoading] = useState(false);

  async function refresh() {
    setLoading(true);
    try {
      const [u, e] = await Promise.all([adminFetchUsers(), adminFetchLoginEvents(200)]);
      setUsers(u);
      setEvents(e);
    } catch (err) {
      toast.error(getErrorMessage(err, "failed to load admin data"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function setStatus(u: PublicUser, status: "approved" | "rejected") {
    try {
      const updated = await adminSetStatus(u.id, status);
      setUsers((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      toast.success(`${updated.email} marked ${status}`);
    } catch (err) {
      toast.error(getErrorMessage(err, "failed to update user"));
    }
  }

  async function remove(u: PublicUser) {
    if (!confirm(`Delete ${u.email}? This cannot be undone.`)) return;
    try {
      await adminDeleteUser(u.id);
      setUsers((prev) => prev.filter((x) => x.id !== u.id));
      toast.success(`${u.email} deleted`);
    } catch (err) {
      toast.error(getErrorMessage(err, "failed to delete user"));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-sky-400" />
            Admin
          </h1>
          <p className="text-sm text-muted">Approve users and review login activity.</p>
        </div>
        <button className="btn" onClick={() => void refresh()} disabled={loading}>
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      <section className="card p-0 overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 flex items-center gap-2 text-sm text-muted">
          <Users className="w-4 h-4" />
          Users ({users.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-white/[0.03] text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-2">Email</th>
                <th className="px-4 py-2">Name</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Signed up</th>
                <th className="px-4 py-2">Approved</th>
                <th className="px-4 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const isSelf = me?.id === u.id;
                const isAdmin = u.role === "admin";
                return (
                  <tr key={u.id} className="border-t border-white/5 hover:bg-white/[0.04] transition">
                    <td className="px-4 py-2 font-mono text-xs">{u.email}</td>
                    <td className="px-4 py-2">{u.displayName}</td>
                    <td className="px-4 py-2">
                      <UserStatusPill status={u.status} role={u.role} />
                    </td>
                    <td className="px-4 py-2 text-xs text-muted">{formatDate(u.createdAt)}</td>
                    <td className="px-4 py-2 text-xs text-muted">
                      {u.approvedAt ? formatDate(u.approvedAt) : "—"}
                    </td>
                    <td className="px-4 py-2">
                      <div className="flex justify-end gap-2">
                        {!isAdmin && u.status !== "approved" && (
                          <button className="btn" onClick={() => void setStatus(u, "approved")}>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve
                          </button>
                        )}
                        {!isAdmin && u.status !== "rejected" && (
                          <button className="btn" onClick={() => void setStatus(u, "rejected")}>
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        )}
                        {!isSelf && (
                          <button
                            className="btn text-rose-300 hover:text-rose-200"
                            onClick={() => void remove(u)}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {users.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-muted">
                    No users yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card p-0 overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 flex items-center gap-2 text-sm text-muted">
          <History className="w-4 h-4" />
          Login events ({events.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-white/[0.03] text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-2">When</th>
                <th className="px-4 py-2">Email</th>
                <th className="px-4 py-2">Result</th>
                <th className="px-4 py-2">IP</th>
                <th className="px-4 py-2">User agent</th>
              </tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id} className="border-t border-white/5">
                  <td className="px-4 py-2 whitespace-nowrap text-xs">{formatDate(e.createdAt)}</td>
                  <td className="px-4 py-2 font-mono text-xs">{e.email}</td>
                  <td className="px-4 py-2">
                    {e.success ? (
                      <span className="pill-success">
                        <CheckCircle2 className="w-3 h-3" />
                        success
                      </span>
                    ) : (
                      <span className="pill-failure">
                        <XCircle className="w-3 h-3" />
                        {reasonLabel(e)}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2 font-mono text-xs text-muted">{e.ip}</td>
                  <td className="px-4 py-2 text-xs text-muted max-w-[300px] truncate" title={e.userAgent}>
                    {e.userAgent || "—"}
                  </td>
                </tr>
              ))}
              {events.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-muted">
                    No login events yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
