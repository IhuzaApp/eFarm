import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/min";
import { z } from "zod";
import { countryByIso, DEFAULT_COUNTRY } from "@/lib/countries";

/** Phone numbers are kept as an international number: a plus, the country calling code, then the number. */

export const phoneSchema = z
  .string()
  .trim()
  .refine((v) => parsePhoneNumberFromString(v)?.isPossible() === true, "Choose a country code and enter a phone number, for example +250 788 000 000");

/** Splits a saved number into its country and the rest, so the form can show the flag and the digits apart. */
export const splitPhone = (value: string, fallback: CountryCode = DEFAULT_COUNTRY): { iso: CountryCode; national: string } => {
  const parsed = value.trim() ? parsePhoneNumberFromString(value) : undefined;
  if (parsed) {
    // Shared codes such as +1 have no single country, so use the fallback when it shares the code.
    const iso = parsed.country ?? (countryByIso(fallback)?.dial === parsed.countryCallingCode ? fallback : undefined);
    if (iso) return { iso, national: parsed.formatNational() };
  }
  return { iso: fallback, national: value.replace(/^\+\s*\d*/, "").trim() };
};

/** Joins a country and what was typed into the number that is saved. Empty digits give an empty string. */
export const joinPhone = (iso: CountryCode, national: string): string => {
  const digits = national.replace(/[^\d]/g, "");
  if (!digits) return "";
  // Parsing with the country drops a leading trunk zero, as in 0788 000 000.
  const parsed = parsePhoneNumberFromString(digits, iso);
  if (parsed) return parsed.formatInternational();
  return `+${countryByIso(iso)?.dial ?? ""} ${digits}`;
};
