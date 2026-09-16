import { STATUS_RU, STATUS_STYLE } from "@/lib/statuses";

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLE[status] ?? "bg-slate-200"}`}>
      {STATUS_RU[status] ?? status}
    </span>
  );
}