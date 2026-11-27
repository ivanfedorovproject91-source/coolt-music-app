export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-medium">{title}</h1><div className="flex flex-wrap items-center gap-2">{children}</div></div>;
}
export function Label({ text, error, hint, children }: { text: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-mute">{text}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-[#777]">{hint}</span>}
      {error && <span className="mt-1 block text-sm text-danger">{error}</span>}
    </label>
  );
}
const COLORS: Record<string, string> = { DRAFT: "border-[#555] text-mute", SCHEDULED: "border-acid text-acid", RELEASED: "border-acid bg-acid text-ink", ARCHIVED: "border-line text-[#666]" };
export const STATUS_NAMES: Record<string, string> = { DRAFT: "Draft", SCHEDULED: "Scheduled", RELEASED: "Released", ARCHIVED: "Archived" };
export function StatusBadge({ status }: { status: string }) {
  return <span className={`inline-block border px-2 py-0.5 text-xs font-semibold ${COLORS[status] ?? "border-line"}`}>{STATUS_NAMES[status] ?? status}</span>;
}
