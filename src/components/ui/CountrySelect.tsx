import { countries, countryByName } from "@/lib/countries";

/** A country drop-down. The saved value is the country's name. A value that is not in the list is kept so nothing is lost. */
export default function CountrySelect({ saved, ...props }: React.SelectHTMLAttributes<HTMLSelectElement> & { saved?: string }) {
  const extra = saved && !countryByName(saved) ? saved : undefined;
  return (
    <select {...props}>
      <option value="" disabled>Choose your country</option>
      {extra && <option value={extra}>{extra}</option>}
      {countries.map((c) => <option key={c.iso} value={c.name}>{c.name}</option>)}
    </select>
  );
}
