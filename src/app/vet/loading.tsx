export default function Loading() {
  return (
    <div aria-busy="true" className="space-y-4">
      <div className="h-16 animate-pulse rounded-3xl bg-neutral-100" />
      <div className="h-40 animate-pulse rounded-3xl bg-neutral-100" />
      <div className="h-64 animate-pulse rounded-3xl bg-neutral-100" />
    </div>
  );
}
