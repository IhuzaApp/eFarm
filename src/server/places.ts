import "server-only";

/**
 * Place search through Google Places (New). The key stays on the server: the browser asks /api/places, which asks Google.
 * Only Rwanda is searched, and the answer is just the text to show, never anything else Google knows about the place.
 */
const apiKey = (): string | undefined => process.env.GOOGLE_MAP_API ?? process.env.GOOGLE_MAPS_API_KEY;

export const placesConfigured = (): boolean => !!apiKey();

export interface PlaceSuggestion {
  /** The whole line, for example "Kimironko, Kigali, Rwanda". */
  text: string;
  /** The place itself, for example "Kimironko". */
  main: string;
  /** Where it is, for example "Kigali, Rwanda". */
  secondary: string;
}

interface AutocompleteResponse {
  suggestions?: { placePrediction?: { text?: { text?: string }; structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } } } }[];
  error?: { message?: string };
}

export const searchPlaces = async (input: string, scope: "area" | "address", sessionToken?: string): Promise<PlaceSuggestion[]> => {
  const key = apiKey();
  if (!key) return [];
  const res = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
    method: "POST",
    headers: { "content-type": "application/json", "X-Goog-Api-Key": key },
    body: JSON.stringify({
      input,
      languageCode: "en",
      includedRegionCodes: ["rw"],
      ...(scope === "area" ? { includedPrimaryTypes: ["(regions)"] } : {}),
      ...(sessionToken ? { sessionToken } : {}),
    }),
    signal: AbortSignal.timeout(6000),
  });
  const data = (await res.json().catch(() => ({}))) as AutocompleteResponse;
  if (!res.ok) throw new Error(data.error?.message ?? `Google answered ${res.status}`);
  return (data.suggestions ?? [])
    .flatMap((s) => {
      const p = s.placePrediction;
      const text = p?.text?.text;
      if (!p || !text) return [];
      return [{ text, main: p.structuredFormat?.mainText?.text ?? text, secondary: p.structuredFormat?.secondaryText?.text ?? "" }];
    })
    .slice(0, 6);
};
