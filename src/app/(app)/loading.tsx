export default function Loading() {
  return (
    <div className="shell pt-6" role="status" aria-label="Loading">
      <div className="skeleton mb-6 h-10 w-1/2" />
      <div className="grid-releases">{Array.from({ length: 6 }, (_, i) => <div key={i}><div className="skeleton aspect-square" /><div className="skeleton mt-3 h-4 w-3/4" /><div className="skeleton mt-2 h-3 w-1/2" /></div>)}</div>
    </div>
  );
}
