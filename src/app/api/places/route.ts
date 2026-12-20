import { NextResponse, type NextRequest } from "next/server";
import { placesConfigured, searchPlaces } from "@/server/places";

// A small per-address limit, so the key cannot be used as a free search engine. Each server keeps its own count.
const hits = new Map<string, number[]>();
const WINDOW_MS = 10_000;
const MAX_HITS = 12;

const tooMany = (ip: string): boolean => {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) for (const [key, times] of hits) if (times.every((t) => now - t >= WINDOW_MS)) hits.delete(key);
  return recent.length > MAX_HITS;
};

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const q = (params.get("q") ?? "").trim();
  const scope = params.get("scope") === "area" ? "area" : "address";
  const token = params.get("t") ?? undefined;

  if (q.length < 3 || q.length > 100) return NextResponse.json({ places: [] });
  if (token && !/^[A-Za-z0-9-]{8,64}$/.test(token)) return NextResponse.json({ places: [] }, { status: 400 });
  if (!placesConfigured()) return NextResponse.json({ places: [], configured: false });

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  if (tooMany(ip)) return NextResponse.json({ places: [] }, { status: 429 });

  try {
    return NextResponse.json({ places: await searchPlaces(q, scope, token), configured: true }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error("Place search failed", error instanceof Error ? error.message : error);
    return NextResponse.json({ places: [], configured: true, failed: true });
  }
}
