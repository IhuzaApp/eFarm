import Link from "next/link";
import { BookOpen } from "lucide-react";
import IdChip from "@/components/registry/IdChip";

/** The animal's permanent ID and a link to its full record book, shown on profile headers. */
export default function RegistryLink({ id }: { id?: string }) {
  if (!id) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <IdChip id={id} />
      <Link href={`/dashboard/my-animals/${id}`} className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-neutral-800 hover:bg-white">
        <BookOpen className="h-3.5 w-3.5" aria-hidden /> Record book
      </Link>
    </div>
  );
}
