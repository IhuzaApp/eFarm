import { formatDate } from "@/lib/farm";

/** Current time as an ISO string. Lives outside components so React's purity rules don't flag handlers that call it. */
export const timestampNow = (): string => new Date().toISOString();

/** "Dec 14, 2026 · 08:42 UTC". Built from plain parts so server and client render identical text. */
export const formatDateTime = (iso: string): string => `${formatDate(iso.slice(0, 10))} · ${iso.slice(11, 16)} UTC`;
