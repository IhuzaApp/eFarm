export default function Loading() {
  return (
    <div aria-busy="true" className="space-y-4">
      <div className="h-24 animate-pulse rounded-3xl bg-neutral-100" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><div className="h-28 animate-pulse rounded-3xl bg-neutral-100" /><div className="h-28 animate-pulse rounded-3xl bg-neutral-100" /><div className="hidden h-28 animate-pulse rounded-3xl bg-neutral-100 lg:block" /><div className="hidden h-28 animate-pulse rounded-3xl bg-neutral-100 lg:block" /></div>
      <div className="h-64 animate-pulse rounded-3xl bg-neutral-100" />
    </div>
  );
}
