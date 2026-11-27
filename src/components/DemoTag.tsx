export function DemoTag({ className = "" }: { className?: string }) {
  return <span className={`inline-block bg-white px-1.5 py-0.5 text-[10px] font-bold leading-none tracking-widest text-ink ${className}`}>DEMO</span>;
}
