import type { CountryCode } from "libphonenumber-js/min";
import { countryRows } from "@/lib/country-data";

/** Every country with its name, calling code and flag. */
export interface Country {
  iso: CountryCode;
  name: string;
  /** Calling code without the plus, for example "250". */
  dial: string;
  /** Path to the flag image in /public/flags. */
  flag: string;
}

export const countries: Country[] = countryRows.map(([iso, name, dial]) => ({ iso: iso as CountryCode, name, dial, flag: `/flags/${iso.toLowerCase()}.svg` }));

export const countryByIso = (iso: string | undefined) => countries.find((c) => c.iso === iso);
export const countryByName = (name: string | undefined) => {
  const wanted = name?.trim().toLowerCase();
  return wanted ? countries.find((c) => c.name.toLowerCase() === wanted) : undefined;
};

export const DEFAULT_COUNTRY: CountryCode = "RW";
