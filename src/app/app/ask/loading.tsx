export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading…">
      <div className="h-12 w-56 animate-pulse rounded-[var(--r-control)] bg-surface-2 motion-reduce:animate-none" />
      <div className="mt-4 h-5 w-80 max-w-full animate-pulse rounded-full bg-surface-2 motion-reduce:animate-none" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-36 animate-pulse rounded-[var(--r-card)] bg-surface-2 motion-reduce:animate-none" />
        ))}
      </div>
    </div>
  );
}
