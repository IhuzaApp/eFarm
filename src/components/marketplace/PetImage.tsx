"use client";

import { useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface Props {
  src?: string;
  alt: string;
  emoji: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}

// Fills its (relative) parent. Falls back to an animal placeholder when there is no photo or it fails to load.
export default function PetImage({ src, alt, emoji, sizes, priority, className }: Props) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div role="img" aria-label={alt} className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-primary-100 via-white to-accent-100">
        <span className="text-7xl sm:text-8xl drop-shadow-sm">{emoji}</span>
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      // Our own photo route needs the browser's cookie, so the optimizer (which has none) is skipped for it.
      unoptimized={src.startsWith("/media/")}
      onError={() => setFailed(true)}
      className={cn("object-cover", className)}
    />
  );
}
