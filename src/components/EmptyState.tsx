import { Mark } from "./Mark";

export function EmptyState({ title, text, children }: { title: string; text?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start border-y border-line py-12">
      <Mark className="w-20 text-acid" />
      <h2 className="h-section mt-5">{title}</h2>
      {text && <p className="mt-1 max-w-sm text-mute">{text}</p>}
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}
