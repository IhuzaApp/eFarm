export default function Loading() {
  return (
    <div aria-busy="true" className="space-y-4">
      <div className="h-12 w-64 animate-pulse rounded-xl bg-neutral-200" />
      <div className="h-80 animate-pulse rounded-2xl bg-neutral-200" />
    </div>
  );
}
