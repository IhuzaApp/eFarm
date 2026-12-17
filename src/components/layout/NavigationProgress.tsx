"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * A thin bar at the top of the screen, and a small spinner, while the app is working: moving to another page, or sending something to the
 * server (saving, paying, uploading, approving). It waits a moment before showing so quick actions do not flicker.
 */
function Progress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const key = `${pathname}?${search}`;
  const keyRef = useRef(key);
  const [navFrom, setNavFrom] = useState<string | null>(null);
  const [sending, setSending] = useState(0);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    keyRef.current = key;
  }, [key]);

  // A click on a link to another page starts it. Arriving at the new address ends it, because the address no longer matches where it started.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (`${url.pathname}?${url.search.replace(/^\?/, "")}` === keyRef.current) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return;
      setNavFrom(keyRef.current);
    };
    const onBack = () => setNavFrom(keyRef.current);
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onBack);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onBack);
    };
  }, []);

  // Anything sent to the server counts while it is in flight: server actions and uploads are all POST requests.
  useEffect(() => {
    const original = window.fetch;
    window.fetch = async (...args: Parameters<typeof fetch>) => {
      const [input, init] = args;
      const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const counts = method !== "GET" && method !== "HEAD" && !url.includes("__nextjs");
      if (!counts) return original(...args);
      setSending((n) => n + 1);
      try {
        return await original(...args);
      } finally {
        setSending((n) => Math.max(0, n - 1));
      }
    };
    return () => {
      window.fetch = original;
    };
  }, []);

  // A page that never arrives must not leave the bar running forever.
  useEffect(() => {
    if (navFrom === null) return;
    const t = setTimeout(() => setNavFrom(null), 20_000);
    return () => clearTimeout(t);
  }, [navFrom]);

  const busy = navFrom === key || sending > 0;
  useEffect(() => {
    const t = setTimeout(() => setShown(busy), busy ? 120 : 0);
    return () => clearTimeout(t);
  }, [busy]);

  if (!shown) return null;
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-0 z-[100]">
      <span className="sr-only">Working</span>
      <div className="h-[3px] w-full overflow-hidden bg-primary-100">
        <div className="h-full w-2/5 bg-primary-600 animate-[nav-progress_1.1s_ease-in-out_infinite]" />
      </div>
      <div className="mx-auto mt-3 flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-lift ring-1 ring-neutral-200">
        <span aria-hidden className="h-5 w-5 animate-spin rounded-full border-2 border-primary-200 border-t-primary-600" />
      </div>
    </div>
  );
}

export default function NavigationProgress() {
  return (
    <Suspense fallback={null}>
      <Progress />
    </Suspense>
  );
}
