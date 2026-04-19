import { CheckCircle2, XCircle } from "lucide-react";

export function StatusPill({ status }: { status: "success" | "failure" }) {
  if (status === "success") {
    return (
      <span className="pill-success">
        <CheckCircle2 className="w-3 h-3" />
        success
      </span>
    );
  }
  return (
    <span className="pill-failure">
      <XCircle className="w-3 h-3" />
      failure
    </span>
  );
}
