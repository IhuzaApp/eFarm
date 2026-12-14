import { Tag } from "lucide-react";
import { cn } from "@/lib/utils";

/** An animal's permanent registry ID, for example PC-DOG-0201. Used everywhere an animal is shown. */
export default function IdChip({ id, className }: { id: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-md bg-neutral-100 px-2 py-1 font-mono text-xs font-semibold text-neutral-700 ring-1 ring-inset ring-neutral-200", className)}>
      <Tag className="h-3 w-3" aria-hidden />
      <span className="sr-only">Animal ID </span>
      {id}
    </span>
  );
}
