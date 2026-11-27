const svg = (d: string) => function Icon({ className = "size-5" }: { className?: string }) {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}><path d={d} /></svg>;
};
export const PlayIcon = svg("M7 4.5v15L19.5 12z");
export const PauseIcon = svg("M6.5 5h4v14h-4zM13.5 5h4v14h-4z");
export const PrevIcon = svg("M6 5h2v14H6zM19 5v14L9 12z");
export const NextIcon = svg("M16 5h2v14h-2zM5 5v14l10-7z");
export const CloseIcon = svg("M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6l5.6-5.6L5 6.4z");
